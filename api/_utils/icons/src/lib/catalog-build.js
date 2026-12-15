import zlib from 'node:zlib';
import { db, iconNodes } from '../db/mongo.js';
import { buildCatalog, writeSnapshot } from './catalog.js';

/** MongoDB -> compact columnar snapshot (data/catalog.json.gz) -> in-memory catalog. No SVG bodies are read. */
export async function buildSnapshotFromMongo({ save = true } = {}) {
  const setDocs = await db.IconSet.find({}).sort({ rank: 1, total: -1 }).lean();
  const sets = setDocs.map((s) => ({
    id: s._id, name: s.name, total: s.total, style: s.style || 'classic', dim: s.dim || '2d', kind: s.kind || 'icons',
    palette: !!s.palette, rank: s.rank ?? 100, licenseClass: s.licenseClass, license: s.license || {}, author: s.author || {},
    animCount: s.animCount || 0, category: s.category || '', sourceName: s.sourceName || '', source: s.source || s._id, sample: s.sampleSvg || '',
  }));
  const setIdx = new Map(sets.map((s, i) => [s.id, i]));
  const names = []; const set = []; const catIdx = []; const col = []; const tags = []; const mo = [];
  const cats = []; const catMap = new Map();
  const proj = { set: 1, name: 1, cat: 1, style: 1, mo: 1, tags: 1, aliases: 1 };
  const fetchSet = async (id, tries = 3) => {
    for (let t = 1; t <= tries; t++) {
      try { return await db.Icon.find({ set: id }, proj).lean(); }
      catch (e) { if (t === tries) throw e; await new Promise((r) => setTimeout(r, 1000 * t)); }
    }
    return [];
  };
  const CONC = 2;
  for (let off = 0; off < sets.length; off += CONC) {
    const chunk = sets.slice(off, off + CONC);
    const docsList = await Promise.all(chunk.map((s) => fetchSet(s.id)));
    for (const docs of docsList) {
      for (const d of docs) {
        const si = setIdx.get(d.set);
        if (si == null) continue;
        const c = d.cat || 'Other';
        if (!catMap.has(c)) { catMap.set(c, cats.length); cats.push(c); }
        names.push(d.name); set.push(si); catIdx.push(catMap.get(c)); col.push(d.style === 'color' ? 1 : 0); mo.push(d.mo || 0);
        tags.push([...new Set([...(d.tags || []), ...(d.aliases || [])])].join(' '));
      }
    }
  }
  const snap = { v: 1, builtAt: Date.now(), sets, cats, names, set, catIdx, col, mo, tags };
  if (save) { try { writeSnapshot(snap); } catch { /* read-only disk on serverless */ } await saveSnapshotToPool(snap).catch(() => {}); }
  buildCatalog(snap);
  return snap;
}

// The compact snapshot is also kept in the pool (first icons node, collection "snapshots"). A cold serverless instance then
// loads ONE document instead of scanning every icon, so the first search after a deploy is fast as well.
const SNAP_ID = 'catalog-v1';
export async function saveSnapshotToPool(snap) {
  const gz = zlib.gzipSync(Buffer.from(JSON.stringify(snap)), { level: 6 });
  if (gz.length > 15 * 1024 * 1024) return false; // BSON document limit - disk copy still works
  const nodes = await iconNodes(); if (!nodes.length) return false;
  for (const n of nodes) {
    try {
      const c = n.Icon.db.collection('snapshots');
      await c.replaceOne({ _id: SNAP_ID }, { _id: SNAP_ID, at: new Date(), gz }, { upsert: true });
      return true;
    } catch (e) {
      console.warn('[snapshot] save skipped on node:', e.message);
    }
  }
  return false;
}
export async function loadSnapshotFromPool() {
  let latest = null;
  for (const n of await iconNodes()) {
    try {
      const d = await n.Icon.db.collection('snapshots').findOne({ _id: SNAP_ID });
      if (d?.gz && (!latest || new Date(d.at || 0) > new Date(latest.at || 0))) latest = d;
    } catch { /* ignore */ }
  }
  return latest?.gz ? JSON.parse(zlib.gunzipSync(Buffer.from(latest.gz.buffer || latest.gz)).toString('utf8')) : null;
}
