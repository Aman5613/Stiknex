import { db } from '../db/mongo.js';
import { cache } from '../db/redis.js';
import { vec } from '../db/vector.js';
import { getMany, toItem } from './icons.js';
import { catalogReady, catalogSearch, setsMeta } from './catalog.js';
import { clampInt } from './svg.js';
import { SET_RE } from '../config.js';
import { track } from './usage.js';

const withTimeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('search timeout')), ms))]);
const inflight = new Map();
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// ---- fallback: MongoDB (only while the in-memory catalog is not built yet)
async function viaMongo({ q, set, cat, style, from, size }) {
  const f = {};
  if (set) f.set = set;
  if (cat) f.cat = cat;
  if (style) f.st = style;
  if (q) { const re = new RegExp(esc(q), 'i'); f.$or = [{ name: re }, { tags: re }, { aliases: re }]; }
  const [rows, total] = await Promise.all([
    db.Icon.find(f, { _id: 1 }).sort({ rank: 1, name: 1 }).skip(from).limit(size).lean(),
    Object.keys(f).length ? db.Icon.countDocuments(f) : db.Icon.estimatedDocumentCount(),
  ]);
  return { ids: rows.map((r) => r._id), total };
}

async function viaVector({ q, set, topK }) {
  const filter = set && SET_RE.test(set) ? `set = '${set}'` : undefined;
  const r = await vec.query({ data: q, topK, includeMetadata: false, filter });
  return r.map((x) => String(x.id));
}

function rrf(lists, k = 60) {
  const score = new Map();
  for (const list of lists) list.forEach((id, i) => score.set(id, (score.get(id) || 0) + 1 / (k + i + 1)));
  return [...score.entries()].sort((a, b) => b[1] - a[1]).map(([id]) => id);
}

export async function searchIcons(params) {
  const k = JSON.stringify(params);
  if (inflight.has(k)) return inflight.get(k); // identical simultaneous requests share one lookup
  const p = searchIconsRaw(params).finally(() => inflight.delete(k));
  inflight.set(k, p);
  return p;
}

const pick = (v, ok) => (ok.includes(v) ? v : '');

async function searchIconsRaw(params) {
  const q = String(params.q || '').trim().slice(0, 80);
  const known = new Set(setsMeta().map((s) => s.id));
  const set = params.set && SET_RE.test(params.set) && (!known.size || known.has(params.set)) ? params.set : '';
  const cat = String(params.cat || '').slice(0, 40);
  const style = /^[a-z0-9-]{1,20}$/.test(params.style || '') ? params.style : '';
  const type = pick(params.type, ['mono', 'color', 'brand']);
  const dim = pick(params.dim, ['2d', '3d']);
  const lic = pick(params.lic, ['permissive', 'attribution', 'sharealike']);
  const motion = pick(params.motion, ['static', 'animated', 'lottie']);
  const sort = pick(params.sort, ['recent', 'trending']);
  const page = clampInt(params.page, 1, 500, 1);
  const limit = clampInt(params.limit, 1, 160, 60);
  const mode = pick(params.mode, ['keyword', 'semantic', 'hybrid']) || 'keyword';
  const from = (page - 1) * limit;

  let ids; let total; let facets = null; let engine = 'catalog';

  if (catalogReady() && mode === 'keyword') {
    const r = catalogSearch({ q, set, cat, style, type, dim, lic, motion, sort, from, size: limit });
    ids = r.ids; total = r.total; facets = r.facets;
    // nothing found (odd typo / a concept rather than a word): let the vector index suggest, if configured
    if (!total && q && vec.on && page === 1) {
      const v = await withTimeout(viaVector({ q, set, topK: limit }), 1800).catch(() => []);
      if (v.length) { ids = v; total = v.length; engine = 'catalog+vector'; }
    }
  } else if (q && vec.on && mode === 'semantic') {
    ids = (await viaVector({ q, set, topK: page * limit })).slice(from, from + limit);
    total = ids.length < limit ? from + ids.length : from + limit + 1;
    engine = 'vector';
  } else if (q && vec.on && mode === 'hybrid' && page === 1) {
    const kw = catalogReady() ? catalogSearch({ q, set, cat, style, type, dim, lic, motion, from: 0, size: limit }) : await viaMongo({ q, set, cat, style, from, size: limit });
    const b = await withTimeout(viaVector({ q, set, topK: limit }), 1800).catch(() => []);
    ids = rrf([kw.ids, b]).slice(0, limit); total = kw.total; facets = kw.facets || null; engine = 'catalog+vector';
  } else {
    ({ ids, total } = await viaMongo({ q, set, cat, style, from, size: limit }));
    engine = 'mongodb';
  }

  const docs = await getMany(ids);
  const out = { q, page, limit, total, engine, facets, items: docs.map(toItem) };
  if (q && page === 1) track(`q:${q.toLowerCase()}`);
  return out;
}
