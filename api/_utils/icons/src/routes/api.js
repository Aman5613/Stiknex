import { Router } from 'express';
import { db } from '../db/mongo.js';
import { cache } from '../db/redis.js';
import { vec } from '../db/vector.js';
import { config, SET_RE } from '../config.js';
import { searchIcons } from '../lib/search.js';
import { getIcon, getMany, toItem } from '../lib/icons.js';
import { buildSvg, iconClass, iconClassFull, clampInt } from '../lib/svg.js';
import { catalogReady, catalogSearch, catalogTotal, setsMeta } from '../lib/catalog.js';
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

r.get('/packs', wrap(async (req, res) => {
  const q = String(req.query.q || '').trim().toLowerCase().slice(0, 80);
  const cat = String(req.query.cat || '').slice(0, 40);
  const style = /^[a-z0-9-]{1,20}$/.test(req.query.style || '') ? req.query.style : '';
  const type = ['mono', 'color', 'brand'].includes(req.query.type) ? req.query.type : '';
  const dim = ['2d', '3d'].includes(req.query.dim) ? req.query.dim : '';
  const lic = ['permissive', 'attribution', 'sharealike'].includes(req.query.lic) ? req.query.lic : '';
  const motion = ['static', 'animated', 'lottie'].includes(req.query.motion) ? req.query.motion : '';
  const sort = ['recent', 'trending'].includes(req.query.sort) ? req.query.sort : '';
  const page = clampInt(req.query.page, 1, 200, 1);
  const limit = clampInt(req.query.limit, 1, 48, 24);
  const from = (page - 1) * limit;

  if (catalogReady()) {
    const allSets = setsMeta();
    const byId = new Map(allSets.map((s, idx) => [s.id, { ...s, _idx: idx }]));
    const base = catalogSearch({ q, cat, style, type, dim, lic, motion, sort, from: 0, size: 1 });
    const countMap = new Map((base?.facets?.sets || []).map((x) => [x.id, x.count]));
    const qNameMatches = q ? catalogSearch({ q: '', cat, style, type, dim, lic, motion, sort, from: 0, size: 1 }) : null;
    const baseCountMap = qNameMatches ? new Map((qNameMatches.facets?.sets || []).map((x) => [x.id, x.count])) : countMap;

    let matched = allSets.filter((s) => {
      if (countMap.has(s.id)) return true;
      if (q && (s.name?.toLowerCase().includes(q) || s.id.toLowerCase().includes(q))) return baseCountMap.has(s.id);
      return false;
    });

    if (sort === 'recent') matched = [...matched].sort((a, b) => (byId.get(b.id)?._idx || 0) - (byId.get(a.id)?._idx || 0));
    else if (sort === 'trending') matched = [...matched].sort((a, b) => ((b.animCount || 0) + (b.dim === '3d' ? 500 : 0) + (b.total || 0) * 0.01) - ((a.animCount || 0) + (a.dim === '3d' ? 500 : 0) + (a.total || 0) * 0.01));
    else matched = [...matched].sort((a, b) => (a.rank ?? 100) - (b.rank ?? 100) || (b.total || 0) - (a.total || 0));

    const slice = matched.slice(from, from + limit);
    const previewPlans = slice.map((s) => {
      const nameHit = q && (s.name?.toLowerCase().includes(q) || s.id.toLowerCase().includes(q));
      const r = catalogSearch({ q: nameHit ? '' : q, set: s.id, cat, style, type, dim, lic, motion, sort, from: 0, size: 6 });
      return { s, ids: r?.ids || [], matchTotal: r?.total || countMap.get(s.id) || s.total };
    });
    const docs = await getMany([...new Set(previewPlans.flatMap((p) => p.ids))]);
    const docMap = new Map(docs.map((d) => [d._id, toItem(d)]));
    const packs = previewPlans.map(({ s, ids, matchTotal }) => ({
      ...shapeSet(s),
      matchTotal,
      previews: ids.map((id) => docMap.get(id)).filter(Boolean),
    }));
    res.set('Cache-Control', 'public, max-age=120, s-maxage=600, stale-while-revalidate=1200');
    return res.json({ total: matched.length, page, limit, packs });
  }

  const all = (await db.IconSet.find({}).sort({ rank: 1, total: -1 }).lean()).map((s) => shapeSet({ id: s._id, ...s, sample: s.sampleSvg }));
  const filtered = all.filter((s) => (!q || s.name?.toLowerCase().includes(q)) && (!style || s.style === style) && (!dim || (s.dim || '2d') === dim) && (!lic || s.licenseClass === lic));
  const packs = filtered.slice(from, from + limit).map((s) => ({ ...s, matchTotal: s.total, previews: [] }));
  res.set('Cache-Control', 'public, max-age=120, s-maxage=600');
  res.json({ total: filtered.length, page, limit, packs });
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
