import { Router } from 'express';
import { db } from '../db/mongo.js';
import { cache } from '../db/redis.js';
import { SET_RE } from '../config.js';
import { getIcon, getMany } from '../lib/icons.js';
import { buildSvg, clampInt, iconClass, iconClassFull, safeColor, toDataUri } from '../lib/svg.js';
import { resolveName, setsMeta } from '../lib/catalog.js';
import { rateLimit } from '../lib/ratelimit.js';
import { track } from '../lib/usage.js';

const r = Router();
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const CACHE = 'public, max-age=86400, s-maxage=2592000, stale-while-revalidate=86400';
const NAME_RE = /^[a-z0-9][a-z0-9._-]*$/i;

function parse(req) {
  const { set, file } = req.params;
  const name = file.replace(/\.(svg|png)$/i, '');
  if (!NAME_RE.test(name)) return null;
  if (set === '_') { const r = resolveName(name); return r || { set: '_', name }; } // /svg/_/apple.svg -> best set that has "apple"
  if (!SET_RE.test(set)) return null;
  return { set, name };
}

// ---------- SVG: /svg/lucide/home.svg?size=32&color=%23ff0000&stroke=1.5
r.get('/svg/:set/:file', wrap(async (req, res) => {
  const p = parse(req);
  if (!p) return res.status(400).type('text').send('bad icon path');
  const doc = await getIcon(p.set, p.name);
  if (!doc) return res.status(404).type('text').send('icon not found');
  const svg = buildSvg(doc, {
    size: req.query.size ? clampInt(req.query.size, 8, 2048) : undefined,
    color: safeColor(req.query.color),
    strokeWidth: req.query.stroke ? Number(req.query.stroke) || undefined : undefined,
  });
  track(`icon:${doc._id}`);
  res.set({
    'Content-Type': 'image/svg+xml; charset=utf-8',
    'Cache-Control': CACHE,
    'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox",
    'X-SX-Style': doc.style,
  });
  res.send(svg);
}));

// ---------- PNG: /png/lucide/home.png?size=256&color=%23000&bg=%23ffffff
r.get('/png/:set/:file', rateLimit({ name: 'png', limit: 240 }), wrap(async (req, res) => {
  const p = parse(req);
  if (!p) return res.status(400).type('text').send('bad icon path');
  const doc = await getIcon(p.set, p.name);
  if (!doc) return res.status(404).type('text').send('icon not found');

  const size = clampInt(req.query.size, 16, 2048, 256);
  const color = safeColor(req.query.color) || '#000000';
  const bg = safeColor(req.query.bg);
  const key = `png:${doc._id}:${size}:${color}:${bg || ''}`;

  let b64 = await cache.get(key);
  if (!b64) {
    const { default: sharp } = await import('sharp');
    const svg = buildSvg(doc, { size, color });
    let img = sharp(Buffer.from(svg), { density: 96 });
    if (bg) img = img.flatten({ background: bg });
    b64 = (await img.png({ compressionLevel: 9 }).toBuffer()).toString('base64');
    await cache.set(key, b64, 86400);
  }
  track(`icon:${doc._id}`);
  res.set({ 'Content-Type': 'image/png', 'Cache-Control': CACHE });
  res.send(Buffer.from(b64, 'base64'));
}));

// ---------- CSS bundle (pure class usage, no JS): /css/bundle.css?icons=lucide:home,tabler:heart
const BASE_CSS =
  '.sx{display:inline-block;width:1em;height:1em;flex:none;vertical-align:-.125em;background-color:currentColor;' +
  '-webkit-mask-image:var(--sx,linear-gradient(transparent,transparent));mask-image:var(--sx,linear-gradient(transparent,transparent));' +
  '-webkit-mask-repeat:no-repeat;mask-repeat:no-repeat;-webkit-mask-position:center;mask-position:center;' +
  '-webkit-mask-size:100% 100%;mask-size:100% 100%}';

r.get('/css/bundle.css', wrap(async (req, res) => {
  const ids = String(req.query.icons || '')
    .split(',')
    .map((s) => s.trim().replace(/^_:/, ''))
    .map((s) => {
      // bare names ("home", "github") or the class form ("line-home") are resolved to "set:name" like <i class="sx sx-home">
      if (/^[a-z0-9-]+:[a-z0-9._-]+$/i.test(s)) return s;
      const hit = /^[a-z0-9][a-z0-9._-]*$/i.test(s) ? resolveName(s.toLowerCase()) : null;
      return hit ? `${hit.set}:${hit.name}` : null;
    })
    .filter(Boolean)
    .slice(0, 500);
  if (!ids.length) return res.status(400).type('text/css').send('/* use ?icons=home,github or ?icons=line:home,brand:github (max 500) */');
  const docs = await getMany(ids);
  let css = BASE_CSS + '\n';
  const seenShort = new Set();
  for (const d of docs) {
    const uri = toDataUri(buildSvg(d));
    const sel = [`.${iconClassFull(d.set, d.name)}`];
    if (!seenShort.has(d.name)) { seenShort.add(d.name); sel.unshift(`.${iconClass(d.set, d.name)}`); }
    css += d.style === 'color'
      ? `${sel.join(',')}{background:url("${uri}") center/100% 100% no-repeat;-webkit-mask:none;mask:none}\n`
      : `${sel.join(',')}{--sx:url("${uri}")}\n`;
  }
  res.set({ 'Content-Type': 'text/css; charset=utf-8', 'Cache-Control': CACHE });
  res.send(css);
}));

// ---------- list of set prefixes (used by stiknex.js to resolve class names)
r.get('/sets.json', wrap(async (_req, res) => {
  let sets = setsMeta().length ? setsMeta().map((s) => s.id) : await cache.get('sets:prefixes');
  if (!sets) {
    sets = (await db.IconSet.find({}, { _id: 1 }).sort({ rank: 1, _id: 1 }).lean()).map((s) => s._id);
    await cache.set('sets:prefixes', sets, 600);
  }
  res.set('Cache-Control', 'public, max-age=600, s-maxage=3600');
  res.json({ sets });
}));

export default r;
