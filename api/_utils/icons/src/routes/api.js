import { Router } from 'express';
import { db } from '../db/mongo.js';
import { cache } from '../db/redis.js';
import { vec } from '../db/vector.js';
import { config, SET_RE } from '../config.js';
import { searchIcons } from '../lib/search.js';
import { getIcon } from '../lib/icons.js';
import { buildSvg, iconClass, iconClassFull } from '../lib/svg.js';
import { catalogReady, catalogTotal, setsMeta } from '../lib/catalog.js';
import { CATEGORIES } from '../lib/categories.js';
import { STYLE_LABEL } from '../lib/sets.js';
import { rateLimit } from '../lib/ratelimit.js';

const r = Router();
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

r.use(rateLimit({ name: 'api', limit: 600 }));

r.get('/health', (_req, res) =>
  res.json({ ok: true, catalog: catalogReady() ? catalogTotal() : false, redis: cache.enabled ? 'upstash' : 'memory', vector: vec.on, mainDb: !!db.main }),
);

r.get('/search', wrap(async (req, res) => {
  const out = await searchIcons(req.query);
  res.set('Cache-Control', 'public, max-age=60, s-maxage=300, stale-while-revalidate=600');
  res.json(out);
}));

r.get('/icon/:set/:name', wrap(async (req, res) => {
  const { set, name } = req.params;
  if (!SET_RE.test(set)) return res.status(400).json({ error: 'bad set' });
  const doc = await getIcon(set, name);
  if (!doc) return res.status(404).json({ error: 'not found' });
  const info = await db.IconSet.findById(set, { sampleSvg: 0 }).lean();
  const base = config.publicUrl;
  const id = doc._id;
  res.set('Cache-Control', 'public, max-age=300, s-maxage=3600');
  res.json({
    id,
    set,
    name,
    style: doc.style,
    category: doc.category || null,
    cat: doc.cat || null,
    st: doc.st || null,
    dim: doc.dim || '2d',
    cp: doc.cp || null,
    tags: doc.tags || [],
    aliases: doc.aliases || [],
    class: iconClass(set, name),
    classFull: iconClassFull(set, name),
    svg: buildSvg(doc, { inline: true }),
    urls: { svg: `${base}/svg/${set}/${name}.svg`, png: `${base}/png/${set}/${name}.png`, css: `${base}/css/bundle.css?icons=${id}` },
    set_info: info ? { name: info.name, author: info.author, license: info.license, total: info.total } : null,
  });
}));

const shapeSet = (s) => ({ id: s.id, name: s.name, total: s.total, style: s.style, dim: s.dim, kind: s.kind, palette: s.palette, author: s.author, license: s.license, category: s.category, licenseClass: s.licenseClass, animCount: s.animCount || 0, sample: s.sample });

r.get('/lottie/:set/:name', wrap(async (req, res) => {
  const { set, name } = req.params;
  if (!SET_RE.test(set)) return res.status(400).json({ error: 'bad set' });
  const d = await db.Icon.findById(`${set}:${name}`, { lottie: 1 }).lean();
  if (!d?.lottie) return res.status(404).json({ error: 'not found' });
  res.set({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=86400, s-maxage=2592000' });
  res.send(d.lottie);
}));

r.get('/sets', wrap(async (_req, res) => {
  let sets;
  if (catalogReady()) sets = setsMeta().map(shapeSet); // served from memory
  else {
    sets = (await db.IconSet.find({}).sort({ rank: 1, total: -1 }).lean()).map((s) => shapeSet({ id: s._id, ...s, sample: s.sampleSvg }));
  }
  res.set('Cache-Control', 'public, max-age=600, s-maxage=3600, stale-while-revalidate=86400');
  res.json({ sets, categories: CATEGORIES, styles: STYLE_LABEL });
}));

r.get('/licenses', wrap(async (_req, res) => {
  const sets = await db.IconSet.find({}, { sampleSvg: 0 }).sort({ rank: 1, total: -1 }).lean();
  res.set('Cache-Control', 'public, max-age=300, s-maxage=600');
  res.json({
    contact: config.contactEmail,
    sets: sets.map((s) => ({
      id: s._id, name: s.name, total: s.total, author: s.author, license: s.license,
      licenseClass: s.licenseClass, kind: s.kind, basedOn: s.sourceName, source: `https://icon-sets.iconify.design/${s.source || s._id}/`,
    })),
  });
}));

r.get('/stats', wrap(async (_req, res) => {
  let stats = await cache.get('stats');
  if (!stats) {
    const [icons, sets] = await Promise.all([db.Icon.estimatedDocumentCount(), db.IconSet.countDocuments()]);
    let topIcons = [];
    let topQueries = [];
    if (db.Usage) {
      const [i, q] = await Promise.all([
        db.Usage.find({ _id: /^icon:/ }).sort({ n: -1 }).limit(10).lean(),
        db.Usage.find({ _id: /^q:/ }).sort({ n: -1 }).limit(10).lean(),
      ]);
      topIcons = i.map((x) => ({ id: x._id.slice(5), n: x.n }));
      topQueries = q.map((x) => ({ q: x._id.slice(2), n: x.n }));
    }
    stats = { icons, sets, topIcons, topQueries };
    await cache.set('stats', stats, 300);
  }
  res.json(stats);
}));

export default r;
