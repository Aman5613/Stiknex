// Stiknex Fonts API + CDN, mounted inside api/auth.js (Vercel Hobby = max 12 functions).
// vercel.json:  /font-api/:path*  ->  /api/auth?__fn=:path*
//   /font-api/css?c=sx-inter-400,sx-poppins-700-italic   @font-face + class rules for exactly those classes
//   /font-api/f/<slug>/<subset>-<weight>-<style>.woff2   the font file (MongoDB GridFS, cached for 1 year at the edge)
//   /font-api/families?q=&cat=&lang=&page=               search      /font-api/family/<slug>   details
//   /font-api/stiknex-fonts.css|.js                      runtime for plain <link>/<script> usage
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as pool from '../storage/pool.js';
import { buildCss, compact, facets, loadCatalog, searchFamilies } from './lib.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const IMMUTABLE = 'public, max-age=31536000, s-maxage=31536000, immutable';
const SHORT = 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=86400';
const SLUG = /^[a-z0-9][a-z0-9-]{0,80}$/;
const FILE = /^[a-z0-9-]+-[1-9]00-(normal|italic)\.woff2$/;

export function restoreFontsUrl(req) {
  const u = new URL(req.url || '/', 'http://x');
  const direct = u.pathname.startsWith('/font-api');
  const p = direct ? u.pathname.replace(/^\/font-api\/?/, '') : u.searchParams.get('__fn') || '';
  u.searchParams.delete('__fn');
  return { path: p.replace(/^\/+/, ''), query: Object.fromEntries(u.searchParams) };
}

// Font files live in the storage pool (purpose "fonts"): one family = one routing unit = one GridFS bucket on one node.
const buckets = new Map();
async function bucketFor(slug, { write = false, bytes = 0 } = {}) {
  const c = await pool.conn('fonts', slug, { write, bytes });
  if (!c) return null;
  let b = buckets.get(c.node._id);
  if (!b) { b = new c.h.mongoose.mongo.GridFSBucket(c.h.conn.db, { bucketName: 'fonts' }); buckets.set(c.node._id, b); }
  return b;
}
export { bucketFor };

const json = (res, code, body, cache = SHORT) => { res.statusCode = code; res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.setHeader('Cache-Control', cache); res.end(JSON.stringify(body)); };
const text = (res, code, body, type = 'text/plain; charset=utf-8', cache = 'no-store') => { res.statusCode = code; res.setHeader('Content-Type', type); res.setHeader('Cache-Control', cache); res.end(body); };

async function sendFile(res, slug, file) {
  const local = process.env.FONTS_LOCAL_DIR; // dev/test: read from ./fonts-data without MongoDB
  res.setHeader('Content-Type', 'font/woff2');
  res.setHeader('Cache-Control', IMMUTABLE);
  if (local) {
    const fp = path.join(local, 'families', slug, 'files', file);
    if (!fs.existsSync(fp)) return text(res, 404, 'font not found');
    return fs.createReadStream(fp).pipe(res);
  }
  const b = await bucketFor(slug);
  if (!b) return text(res, 404, 'font not found');
  const stream = b.openDownloadStreamByName(`${slug}/${file}`);
  await new Promise((resolve) => {
    stream.on('error', () => { if (!res.headersSent) text(res, 404, 'font not found'); else res.end(); resolve(); });
    stream.on('end', resolve);
    stream.pipe(res);
  });
}

export default async function fontsHandler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  if (req.method === 'OPTIONS') { res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS'); return text(res, 204, ''); }
  if (req.method !== 'GET' && req.method !== 'HEAD') return text(res, 405, 'method not allowed');
  const { path: p, query: q } = restoreFontsUrl(req);
  const base = process.env.FONTS_PUBLIC_URL ? process.env.FONTS_PUBLIC_URL.replace(/\/$/, '') : '/font-api';
  try {
    if (p === 'health' || p === '') { const c = loadCatalog(); return json(res, 200, { ok: true, families: c.families.length, builtAt: c.builtAt, storage: process.env.FONTS_LOCAL_DIR ? 'local' : 'pool' }, 'no-store'); }
    if (p === 'css') {
      const classes = String(q.c || '').split(',').map((s) => s.trim()).filter(Boolean);
      if (!classes.length) return text(res, 400, '/* use ?c=sx-inter-400,sx-poppins-700 */', 'text/css; charset=utf-8');
      return text(res, 200, buildCss(classes, { base }), 'text/css; charset=utf-8', 'public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400');
    }
    if (p === 'families') return json(res, 200, q.all ? { ...facets(), items: loadCatalog().families.map(compact) } : { ...searchFamilies(q), facets: facets() });
    if (p.startsWith('family/')) {
      const slug = p.slice(7);
      const f = SLUG.test(slug) && loadCatalog().by.get(slug);
      return f ? json(res, 200, { ...compact(f), version: f.v, copyright: f.by, licenseUrl: undefined, ranges: f.r }) : json(res, 404, { error: 'not found' });
    }
    if (p === 'licenses') return json(res, 200, { families: loadCatalog().families.map((f) => ({ slug: f.s, name: f.n, license: f.l, copyright: f.by })) });
    if (p.startsWith('f/')) {
      const [, slug, file] = p.split('/');
      if (!SLUG.test(slug || '') || !FILE.test(file || '')) return text(res, 400, 'bad font path');
      return await sendFile(res, slug, file);
    }
    if (p === 'stiknex-fonts.css' || p === 'stiknex-fonts.js') {
      const fp = path.join(here, 'public', p);
      if (!fs.existsSync(fp)) return text(res, 404, 'not found');
      return text(res, 200, fs.readFileSync(fp), p.endsWith('.css') ? 'text/css; charset=utf-8' : 'text/javascript; charset=utf-8', 'public, max-age=3600, s-maxage=86400');
    }
    return text(res, 404, 'not found');
  } catch (e) {
    console.error('[fonts]', e.message);
    return text(res, 500, 'fonts service error');
  }
}
