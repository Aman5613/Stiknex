// In-memory catalog: every icon's name/tags/set/category as typed arrays + an inverted index.
// Search, filtering and facet counts run inside the Node process (no network hop), so results take ~1-10 ms
// even for 300k icons. MongoDB is only used to fetch the SVG bodies of the ~80 icons on screen.
//
//   - inverted index: token -> Int32Array of doc ids (name tokens and tag tokens kept apart, name weighs 3x)
//   - sorted token array + binary search -> prefix ("arr" -> arrow, arrows, arrow-left ...)
//   - bounded edit-distance-1 fuzzy fallback for typos ("hom" / "hoem" -> home)
//   - one pass over candidates computes the result list AND the facet counts for every filter at once
//   - LRU cache for finished results
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { CATEGORIES } from './categories.js';

const here = path.dirname(fileURLToPath(import.meta.url));
export const SNAPSHOT = path.join(here, '..', '..', 'data', 'catalog.json.gz');

let C = null; // loaded catalog

const tok = (s) => String(s || '').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
const toInt32 = (m) => { const o = new Map(); for (const [k, v] of m) o.set(k, Int32Array.from(v)); return o; };

export function writeSnapshot(snap) {
  fs.mkdirSync(path.dirname(SNAPSHOT), { recursive: true });
  fs.writeFileSync(SNAPSHOT, zlib.gzipSync(Buffer.from(JSON.stringify(snap)), { level: 9 }));
}

export function loadSnapshot() {
  if (!fs.existsSync(SNAPSHOT)) return null;
  return JSON.parse(zlib.gunzipSync(fs.readFileSync(SNAPSHOT)).toString('utf8'));
}

export const catalogReady = () => !!C;

export function buildCatalog(snap) {
  const t0 = Date.now();
  const n = snap.names.length;
  const sets = snap.sets;
  const setIdx = new Map(sets.map((s, i) => [s.id, i]));
  const catNames = CATEGORIES.filter((c) => snap.cats.includes(c)).concat(snap.cats.filter((c) => !CATEGORIES.includes(c)));
  const catIdx = new Map(catNames.map((c, i) => [c, i]));
  const styleNames = [...new Set(sets.map((s) => s.style))];
  const styleIdx = new Map(styleNames.map((c, i) => [c, i]));

  const names = snap.names;
  const set = Uint16Array.from(snap.set);
  const cat = new Uint8Array(n);
  const col = Uint8Array.from(snap.col);
  const mo = snap.mo ? Uint8Array.from(snap.mo) : new Uint8Array(n);
  const catMap = snap.cats.map((c) => catIdx.get(c));
  for (let i = 0; i < n; i++) cat[i] = catMap[snap.catIdx[i]];

  const sStyle = Uint8Array.from(sets.map((s) => styleIdx.get(s.style)));
  const sDim = Uint8Array.from(sets.map((s) => (s.dim === '3d' ? 1 : 0)));
  const sBrand = Uint8Array.from(sets.map((s) => (s.kind === 'brand' ? 1 : 0)));
  const licNames = ['permissive', 'attribution', 'sharealike'];
  const sLic = Uint8Array.from(sets.map((s) => Math.max(0, licNames.indexOf(s.licenseClass))));
  const sRank = Float32Array.from(sets.map((s) => s.rank ?? 100));
  // type: 0 mono icon, 1 multicolor, 2 brand logo
  const typeOf = (i) => (sBrand[set[i]] ? 2 : col[i] ? 1 : 0);

  const nameP = new Map();
  const tagP = new Map();
  const push = (m, t, i) => { const a = m.get(t); if (a) { if (a[a.length - 1] !== i) a.push(i); } else m.set(t, [i]); };
  for (let i = 0; i < n; i++) {
    const nt = tok(names[i]);
    for (const t of nt) push(nameP, t, i);
    for (const t of tok(snap.tags[i])) if (!nt.includes(t)) push(tagP, t, i);
    for (const t of tok(catNames[cat[i]])) if (!nt.includes(t)) push(tagP, t, i);
  }
  const nameI = toInt32(nameP);
  const tagI = toInt32(tagP);
  const tokens = [...new Set([...nameI.keys(), ...tagI.keys()])].sort();

  // default order: set rank, then name
  const order = Int32Array.from({ length: n }, (_, i) => i).sort((a, b) => sRank[set[a]] - sRank[set[b]] || (names[a] < names[b] ? -1 : names[a] > names[b] ? 1 : 0));
  const byName = new Map();
  for (let k = 0; k < n; k++) { const i = order[k]; if (!byName.has(names[i])) byName.set(names[i], i); }

  C = {
    n, names, set, cat, col, mo, sets, setIdx, catNames, styleNames, sStyle, sDim, sBrand, sLic, sRank, licNames,
    nameI, tagI, tokens, order, byName, typeOf,
    mark: new Uint32Array(n), cg: new Uint32Array(n), cnt: new Uint8Array(n), acc: new Float32Array(n), gen: 0,
    cache: new Map(), builtAt: Date.now(),
  };
  console.log(`catalog ready: ${n} icons, ${sets.length} sets, ${tokens.length} tokens (${Date.now() - t0} ms)`);
  return C;
}

export function initCatalogFromDisk() {
  const snap = loadSnapshot();
  if (!snap) return false;
  buildCatalog(snap);
  return true;
}

export const idOf = (i) => `${C.sets[C.set[i]].id}:${C.names[i]}`;
export const setsMeta = () => C?.sets || [];
export const catalogTotal = () => C?.n || 0;

/** `sx-apple` style lookups: best-ranked icon with that name (any set). */
export function resolveName(name) {
  if (!C) return null;
  const i = C.byName.get(name);
  if (i != null) return { set: C.sets[C.set[i]].id, name };
  // full form  sx-<set>-<name>  (set ids may contain dashes -> try the longest first)
  const ids = C.sets.map((x) => x.id).sort((a, b) => b.length - a.length);
  for (const id of ids) {
    if (name.startsWith(`${id}-`) && C.setIdx.has(id)) return { set: id, name: name.slice(id.length + 1) };
  }
  return null;
}

// ---------- token expansion
function lowerBound(arr, x) { let lo = 0; let hi = arr.length; while (lo < hi) { const m = (lo + hi) >> 1; if (arr[m] < x) lo = m + 1; else hi = m; } return lo; }
function prefixTokens(p, limit = 60) {
  const out = [];
  for (let i = lowerBound(C.tokens, p); i < C.tokens.length && out.length < limit; i++) { if (!C.tokens[i].startsWith(p)) break; out.push(C.tokens[i]); }
  return out;
}
function withinDist(a, b, maxD = 1) {
  if (a === b) return 0;
  const la = a.length; const lb = b.length;
  if (Math.abs(la - lb) > maxD) return maxD + 1;
  let prev = Array.from({ length: lb + 1 }, (_, j) => j);
  for (let i = 1; i <= la; i++) {
    const curr = [i]; let min = i;
    for (let j = 1; j <= lb; j++) {
      const c = a[i - 1] === b[j - 1] ? 0 : 1;
      const v = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + c);
      curr.push(v); if (v < min) min = v;
    }
    if (min > maxD) return maxD + 1;
    prev = curr;
  }
  return prev[lb];
}

const CONTEXT_SYNONYMS = {
  chat: ['message', 'bubble', 'comment', 'whatsapp', 'mail'],
  money: ['wallet', 'dollar', 'rupee', 'coin', 'bank', 'cash', 'currency'],
  pay: ['payment', 'card', 'credit', 'wallet', 'checkout'],
  profile: ['user', 'person', 'account', 'avatar'],
  delete: ['trash', 'bin', 'remove', 'garbage'],
  settings: ['gear', 'cog', 'sliders', 'preferences', 'config'],
  time: ['clock', 'timer', 'watch', 'schedule', 'calendar'],
  food: ['restaurant', 'pizza', 'burger', 'coffee', 'dining'],
  music: ['audio', 'song', 'note', 'headphones', 'speaker'],
  code: ['terminal', 'brackets', 'developer', 'git', 'bug'],
  security: ['lock', 'shield', 'key', 'password', 'privacy'],
  location: ['map', 'pin', 'marker', 'gps', 'navigation'],
  social: ['share', 'heart', 'like', 'follow', 'network'],
  error: ['alert', 'warning', 'danger', 'bug', 'close'],
  success: ['check', 'verified', 'done', 'tick'],
  download: ['save', 'export', 'arrow', 'cloud'],
  upload: ['import', 'share', 'cloud'],
  dark: ['moon', 'night', 'theme'],
  light: ['sun', 'day', 'brightness'],
  login: ['user', 'lock', 'key', 'door', 'enter'],
  home: ['house', 'dashboard', 'main'],
};

function fuzzyTokens(t, limit = 16) {
  const out = [];
  if (t.length < 3) return out;
  const maxD = t.length >= 6 ? 2 : 1;
  for (let i = lowerBound(C.tokens, t[0]); i < C.tokens.length && out.length < limit; i++) {
    const x = C.tokens[i];
    if (x[0] !== t[0]) break;
    if (withinDist(t, x, maxD) <= maxD) out.push(x);
  }
  // If first character itself had a typo (e.g. "hwatapp", "ehart"), scan tokens of similar length
  if (!out.length) {
    for (let i = 0; i < C.tokens.length && out.length < limit; i++) {
      const x = C.tokens[i];
      if (Math.abs(x.length - t.length) <= 1 && withinDist(t, x, 1) <= 1) out.push(x);
    }
  }
  return out;
}

function expand(t, last) {
  const list = [];
  const seen = new Set();
  const add = (x, w) => { if (!seen.has(x)) { seen.add(x); list.push([x, w]); } };
  if (C.nameI.has(t) || C.tagI.has(t)) add(t, 1);
  if (last || t.length >= 3) for (const x of prefixTokens(t, last ? 60 : 12)) add(x, x === t ? 1 : 0.55);
  const syns = CONTEXT_SYNONYMS[t];
  if (syns) for (const s of syns) if (C.nameI.has(s) || C.tagI.has(s)) add(s, 0.45);
  if (!list.length) for (const x of fuzzyTokens(t)) add(x, 0.4);
  return list;
}

const LRU = 400;
const FACETS = ['set', 'cat', 'style', 'type', 'dim', 'lic', 'motion'];

/**
 * params: q, set, cat, style, type, dim, lic, from, size.  Returns { ids, total, facets }.
 * Filter values: set = set id, cat = category name, style = set style id, type = mono|color|brand, dim = 2d|3d, lic = permissive|attribution|sharealike
 */
export function catalogSearch(p) {
  if (!C) return null;
  const sort = p.sort === 'recent' || p.sort === 'trending' ? p.sort : '';
  const key = JSON.stringify([p.q, p.set, p.cat, p.style, p.type, p.dim, p.lic, p.motion, sort, p.from, p.size]);
  const hit = C.cache.get(key);
  if (hit) { C.cache.delete(key); C.cache.set(key, hit); return hit; }

  const f = {
    set: p.set ? (C.setIdx.get(p.set) ?? -2) : -1,
    cat: p.cat ? C.catNames.indexOf(p.cat) : -1,
    style: p.style ? C.styleNames.indexOf(p.style) : -1,
    type: p.type ? ['mono', 'color', 'brand'].indexOf(p.type) : -1,
    dim: p.dim ? (p.dim === '3d' ? 1 : 0) : -1,
    lic: p.lic ? C.licNames.indexOf(p.lic) : -1,
    motion: p.motion ? ['static', 'animated', 'lottie'].indexOf(p.motion) : -1,
  };
  for (const k of FACETS) if (p[k] && f[k] === -1) f[k] = -2; // unknown value -> matches nothing
  const fv = [f.set, f.cat, f.style, f.type, f.dim, f.lic, f.motion]; // active filter values (-1 = off)
  const cnt = [new Int32Array(C.sets.length), new Int32Array(C.catNames.length), new Int32Array(C.styleNames.length), new Int32Array(3), new Int32Array(2), new Int32Array(3), new Int32Array(3)];
  const vals = new Int32Array(7);

  const q = String(p.q || '').trim().toLowerCase();
  const qt = tok(q).slice(0, 8);
  const from = p.from || 0;
  const want = from + p.size;
  const picked = []; // doc ids in result order (only the window we need, see below)
  let total = 0;

  // one pass: a doc failing no filter is a result and counts in every facet; a doc failing exactly one filter
  // only counts in that filter's facet (what you would get by switching that filter)
  const visit = (i) => {
    const s = C.set[i];
    vals[0] = s; vals[1] = C.cat[i]; vals[2] = C.sStyle[s]; vals[3] = C.typeOf(i); vals[4] = C.sDim[s]; vals[5] = C.sLic[s]; vals[6] = C.mo[i];
    let m = 0;
    for (let k = 0; k < 7; k++) if (fv[k] !== -1 && fv[k] !== vals[k]) m |= 1 << k;
    if (m === 0) { for (let k = 0; k < 7; k++) cnt[k][vals[k]]++; total++; return true; }
    if ((m & (m - 1)) === 0) { const k = 31 - Math.clz32(m); cnt[k][vals[k]]++; }
    return false;
  };

  if (!qt.length) {
    if (sort === 'recent') {
      for (let k = C.n - 1; k >= 0; k--) { const i = C.order[k]; if (visit(i) && picked.length < want) picked.push(i); }
    } else if (sort === 'trending') {
      const hi = []; const lo = [];
      for (let k = 0; k < C.n; k++) {
        const i = C.order[k];
        if (!visit(i)) continue;
        const s = C.set[i];
        if (C.mo[i] > 0 || C.sDim[s] || C.sRank[s] <= 10) { if (hi.length < want) hi.push(i); }
        else if (hi.length + lo.length < want) lo.push(i);
      }
      picked.push(...hi, ...lo);
      if (picked.length > want) picked.length = want;
    } else {
      for (let k = 0; k < C.n; k++) { const i = C.order[k]; if (visit(i) && picked.length < want) picked.push(i); }
    }
  } else {
    const gen = ++C.gen * 16;
    const touched = [];
    const K = qt.length;
    for (let k = 0; k < K; k++) {
      for (const [x, w] of expand(qt[k], k === K - 1)) {
        const a = C.nameI.get(x); const b = C.tagI.get(x);
        for (let pass = 0; pass < 2; pass++) {
          const list = pass ? b : a; if (!list) continue;
          const base = (pass ? 1 : 3) * w;
          for (let j = 0; j < list.length; j++) {
            const i = list[j];
            if (C.cg[i] !== C.gen) { C.cg[i] = C.gen; C.cnt[i] = 0; C.acc[i] = 0; C.mark[i] = 0; touched.push(i); }
            if (C.mark[i] !== gen + k + 1) { C.mark[i] = gen + k + 1; C.cnt[i]++; C.acc[i] += base; }
          }
        }
      }
    }
    const qn = qt.join('-');
    const cand = [];
    for (const i of touched) {
      if (C.cnt[i] !== K) continue;
      if (visit(i)) {
        const nm = C.names[i];
        let sc = C.acc[i] - nm.length * 0.05 - C.sRank[C.set[i]] * 0.02;
        if (sort === 'recent') sc += (i / C.n) * 20;
        else if (sort === 'trending') sc += (C.mo[i] ? 18 : 0) + (C.sDim[C.set[i]] ? 12 : 0);
        if (nm === qn) sc += 100; else if (nm.startsWith(qn)) sc += 25; else if (nm.includes(qn)) sc += 8;
        cand.push([sc, i]);
      }
    }
    cand.sort((a, b) => b[0] - a[0] || a[1] - b[1]);
    for (let k = 0; k < cand.length && picked.length < want; k++) picked.push(cand[k][1]);
  }

  const out = (arr, names, fn = (x) => x) => Array.from(arr).map((c, i) => ({ id: fn(names[i], i), count: c })).filter((x) => x.count > 0);
  const result = {
    ids: picked.slice(from, want).map(idOf),
    total,
    facets: {
      sets: out(cnt[0], C.sets.map((s) => s.id)),
      cats: out(cnt[1], C.catNames),
      styles: out(cnt[2], C.styleNames),
      types: out(cnt[3], ['mono', 'color', 'brand']),
      dims: out(cnt[4], ['2d', '3d']),
      lics: out(cnt[5], C.licNames),
      motions: out(cnt[6], ['static', 'animated', 'lottie']),
    },
  };
  C.cache.set(key, result);
  if (C.cache.size > LRU) C.cache.delete(C.cache.keys().next().value);
  return result;
}
