// Stiknex CSS Classes API + CDN, mounted inside api/auth.js (Vercel Hobby = max 12 functions).
// vercel.json:  /class-api/:path*  ->  /api/auth?__cl=:path*
//   GET|POST /class-api/css?c=flex,p-4,md:bg-teal-500   CSS for exactly those classes (cached 1 year at the edge: output is deterministic)
//   GET      /class-api/info?c=bg-teal-500/50            declarations + parsed variants
//   GET      /class-api/search?q=teal&limit=60&page=1    search the catalogue (served from the classes DB when published, else the engine)
//   GET      /class-api/stats | /health
//   GET      /class-api/sx-classes.js | sx-classes.full.js | sx-classes.css
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import * as E from '../../../packages/sx-classes/engine.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const IMMUTABLE = 'public, max-age=31536000, s-maxage=31536000, immutable';
const SHORT = 'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400';
const MAX_CLASSES = 1500;

export function restoreClassesUrl(req) {
  const u = new URL(req.url || '/', 'http://x');
  const direct = u.pathname.startsWith('/class-api');
  const p = direct ? u.pathname.replace(/^\/class-api\/?/, '') : u.searchParams.get('__cl') || '';
  u.searchParams.delete('__cl');
  return { path: p.replace(/^\/+/, ''), query: Object.fromEntries(u.searchParams) };
}
const send = (res, code, body, type, cache = 'no-store') => { res.statusCode = code; res.setHeader('Content-Type', type); res.setHeader('Cache-Control', cache); res.end(body); };
const json = (res, code, body, cache = SHORT) => send(res, code, JSON.stringify(body), 'application/json; charset=utf-8', cache);

const splitList = (s) => String(s || '').split(',').map((x) => x.trim()).filter(Boolean);
/** class names are normalised (trimmed, de-duplicated, capped) so identical requests share one cache entry */
export const normalise = (list) => [...new Set(list)].filter((c) => c.length < 160).sort().slice(0, MAX_CLASSES);

// ---------- catalogue (database copy of the generated classes) ----------
// scripts/classes/publish.mjs stores the catalogue in the storage pool (purpose "classes") as 24 gzip buckets.
const BUCKETS = 24;
export const bucketOf = (cls) => { let h = 5381; for (let i = 0; i < cls.length; i++) h = ((h << 5) + h + cls.charCodeAt(i)) >>> 0; return h % BUCKETS; };
let cat = null; let catAt = 0;
async function catalogue() {
  if (cat && Date.now() - catAt < 600_000) return cat;
  let names = null; let source = 'engine';
  try {
    const pool = await import('../storage/pool.js');
    const parts = [];
    for (let b = 0; b < BUCKETS; b++) {
      const c = await pool.conn('classes', `catalog:b${String(b).padStart(2, '0')}`);
      if (!c) { parts.length = 0; break; }
      const doc = await c.h.conn.collection('catalog').findOne({ _id: `v${E.VERSION}:b${b}` });
      if (!doc) { parts.length = 0; break; }
      parts.push(...JSON.parse(zlib.gunzipSync(doc.gz.buffer ? Buffer.from(doc.gz.buffer) : doc.gz).toString('utf8')));
    }
    if (parts.length) { names = parts; source = 'database'; }
  } catch { /* no pool / DB not reachable: use the engine */ }
  if (!names) names = E.base();
  cat = { names: names.sort(), source }; catAt = Date.now();
  return cat;
}

const CLASS_CONTEXT = {
  center: ['items-center', 'justify-center', 'text-center', 'mx-auto', 'place-items-center'],
  spacing: ['p-', 'm-', 'gap-', 'space-'],
  padding: ['p-', 'px-', 'py-', 'pt-', 'pr-', 'pb-', 'pl-'],
  margin: ['m-', 'mx-', 'my-', 'mt-', 'mr-', 'mb-', 'ml-'],
  round: ['rounded-'],
  circle: ['rounded-full'],
  shadow: ['shadow-'],
  hide: ['hidden', 'invisible', 'opacity-0'],
  border: ['border-', 'ring-', 'outline-'],
  color: ['bg-', 'text-', 'border-'],
  background: ['bg-'],
  font: ['font-', 'text-'],
  bold: ['font-bold', 'font-700', 'font-extrabold'],
  animation: ['animate-', 'transition-'],
  responsive: ['sm:', 'md:', 'lg:', 'xl:'],
};

function editDist1(a, b) {
  const la = a.length; const lb = b.length;
  if (Math.abs(la - lb) > 1) return false;
  let i = 0; while (i < la && i < lb && a[i] === b[i]) i++;
  if (la === lb) return a.slice(i + 1) === b.slice(i + 1) || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
  return la > lb ? a.slice(i + 1) === b.slice(i) : b.slice(i + 1) === a.slice(i);
}

export function search(names, { q = '', limit = 60, page = 1 } = {}) {
  const t = String(q).toLowerCase().trim().slice(0, 60);
  const lim = Math.min(200, Math.max(1, Number(limit) || 60)); const pg = Math.max(1, Number(page) || 1);
  let hits;
  if (!t) hits = names; else {
    const terms = [t, ...(CLASS_CONTEXT[t] || [])];
    const pre = []; const inc = [];
    for (const n of names) {
      if (terms.some((x) => n.startsWith(x))) pre.push(n);
      else if (terms.some((x) => n.includes(x))) inc.push(n);
      if (pre.length + inc.length > 20000) break;
    }
    if (!pre.length && !inc.length && t.length >= 3) {
      for (const n of names) {
        const seg = n.split('-')[0];
        if (editDist1(t, n) || (seg.length >= 3 && editDist1(t.split('-')[0], seg))) inc.push(n);
        if (inc.length > 2000) break;
      }
    }
    pre.sort((a, b) => a.length - b.length || (a < b ? -1 : 1)); hits = pre.concat(inc);
  }
  return { total: hits.length, page: pg, limit: lim, items: hits.slice((pg - 1) * lim, pg * lim).map((n) => ({ class: n, css: E.resolve(n) })) };
}

const asset = (name) => { const fp = path.join(here, 'public', name); return fs.existsSync(fp) ? fs.readFileSync(fp) : null; };

export default async function classesHandler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  if (req.method === 'OPTIONS') { res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS'); res.setHeader('Access-Control-Allow-Headers', 'Content-Type'); return send(res, 204, '', 'text/plain'); }
  const { path: p, query: q } = restoreClassesUrl(req);
  try {
    if (p === 'css') {
      let list;
      if (req.method === 'POST') { const b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {}; list = Array.isArray(b.c) ? b.c.map(String) : splitList(b.c); }
      else if (req.method === 'GET' || req.method === 'HEAD') list = splitList(q.c);
      else return send(res, 405, 'method not allowed', 'text/plain');
      const classes = normalise(list);
      if (!classes.length) return send(res, 400, '/* use /css?c=flex,p-4,md:bg-teal-500 */', 'text/css; charset=utf-8');
      const css = E.generate(classes, { preflight: q.preflight !== '0' });
      return send(res, 200, `/* sx-classes ${E.VERSION} - ${classes.length} class(es) requested */\n${css}\n`, 'text/css; charset=utf-8', req.method === 'POST' ? 'no-store' : IMMUTABLE);
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'method not allowed', 'text/plain');
    if (p === 'info') {
      const cls = String(q.c || '').slice(0, 200); const parsed = E.parse(cls);
      const decl = parsed && E.resolve(parsed.base);
      if (!decl) return json(res, 404, { error: 'not a valid class', class: cls });
      return json(res, 200, { class: cls, ...parsed, declarations: decl, css: E.generate([cls], { preflight: false, minify: false }) });
    }
    if (p === 'search') { const c = await catalogue(); return json(res, 200, { ...search(c.names, q), source: c.source }); }
    if (p === 'stats') { const c = await catalogue(); return json(res, 200, { version: E.VERSION, ...E.stats(), source: c.source, variantNames: E.variants() }); }
    if (p === 'health' || p === '') return json(res, 200, { ok: true, version: E.VERSION, ...E.stats() }, 'no-store');
    if (p === 'sx-classes.js' || p === 'sx-classes.full.js' || p === 'sx-classes.css') {
      const buf = asset(p); if (!buf) return send(res, 404, 'not found', 'text/plain');
      return send(res, 200, buf, p.endsWith('.css') ? 'text/css; charset=utf-8' : 'text/javascript; charset=utf-8', 'public, max-age=3600, s-maxage=86400');
    }
    return send(res, 404, 'not found', 'text/plain');
  } catch (e) {
    console.error('[classes]', e.message);
    return send(res, 500, 'classes service error', 'text/plain');
  }
}
