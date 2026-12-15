import { db } from '../db/mongo.js';
import { cache } from '../db/redis.js';
import { buildSvg, iconClass, iconClassFull } from './svg.js';

// L0: icon documents kept in memory (hot icons never hit MongoDB twice)
const docs0 = new Map();
const DOC_MAX = 30000;
const remember = (d) => {
  if (docs0.size >= DOC_MAX) for (const k of [...docs0.keys()].slice(0, DOC_MAX / 5)) docs0.delete(k);
  docs0.set(d._id, { d, x: Date.now() + 10 * 60 * 1000 }); // 10 min, so takedowns reach a running server quickly
};
const fromMem = (id) => {
  const e = docs0.get(id);
  if (!e) return null;
  if (e.x < Date.now()) { docs0.delete(id); return null; }
  return e.d;
};
export const forget = (...ids) => ids.forEach((i) => docs0.delete(i));

export async function getIcon(set, name) {
  const id = `${set}:${name}`;
  const key = `icon:${id}`;
  const m = fromMem(id);
  if (m && m.aliases) return m; // list docs are partial (no aliases)
  const hit = await cache.get(key);
  if (hit) { remember(hit); return hit; }
  const doc = set === '_'
    ? await db.Icon.findOne({ name }).sort({ rank: 1 }).lean()
    : await db.Icon.findById(id).lean();
  if (!doc) return null;
  remember(doc);
  cache.set(key, doc, 86400);
  return doc;
}

export async function getMany(ids) {
  if (!ids.length) return [];
  const missing = ids.filter((i) => !fromMem(i));
  if (missing.length) {
    const found = await db.Icon.find(
      { _id: { $in: missing } },
      { body: 1, viewBox: 1, w: 1, h: 1, style: 1, set: 1, name: 1, tags: 1, cat: 1, st: 1, dim: 1, cp: 1, mo: 1 },
    ).lean();
    found.forEach(remember);
  }
  return ids.map(fromMem).filter(Boolean);
}

export const toItem = (d) => ({
  id: d._id,
  set: d.set,
  name: d.name,
  style: d.style, // mono | color
  cat: d.cat || null,
  st: d.st || null,
  dim: d.dim || '2d',
  cp: d.cp || null,
  mo: d.mo || 0,
  tags: (d.tags || []).slice(0, 10),
  class: iconClass(d.set, d.name),
  classFull: iconClassFull(d.set, d.name),
  svg: buildSvg(d, { inline: true }),
});
