import mongoose from 'mongoose';
import * as pool from '../../../storage/pool.js';

const iconSchema = new mongoose.Schema(
  {
    _id: { type: String }, // "line:home"
    set: { type: String, index: true },
    name: { type: String, index: true },
    body: String, // sanitized svg inner markup (iconify body)
    viewBox: String,
    w: Number,
    h: Number,
    style: { type: String, enum: ['mono', 'color'], index: true },
    tags: [String],
    aliases: [String],
    category: String,
    cat: { type: String, index: true }, // universal Stiknex category
    st: String, // set style: line | solid | duotone ...
    dim: String, // 2d | 3d
    mo: { type: Number, default: 0 }, // motion: 0 static, 1 animated svg, 2 lottie
    lottie: String, // lottie json (mo=2 only)
    cp: String, // unicode codepoint(s) for emoji icons, e.g. 1F60A
    rank: { type: Number, default: 100 },
  },
  { versionKey: false, timestamps: false },
);
iconSchema.index({ set: 1, name: 1 }, { unique: true });
iconSchema.index({ name: 'text', tags: 'text', aliases: 'text' });

const setSchema = new mongoose.Schema(
  {
    _id: { type: String }, // public slug, e.g. "line"
    name: String, // public Stiknex name
    source: String, // original iconify prefix (credits only)
    sourceName: String, // original set name (credits only)
    total: Number,
    author: { name: String, url: String },
    license: { title: String, spdx: String, url: String },
    licenseClass: String, // permissive | attribution
    kind: { type: String, default: 'icons' }, // icons | brand
    category: String,
    palette: Boolean,
    style: String,
    dim: String,
    animCount: { type: Number, default: 0 },
    sampleSvg: String,
    rank: { type: Number, default: 100 },
    updatedAt: Date,
  },
  { versionKey: false },
);

const usageSchema = new mongoose.Schema(
  { _id: String, n: { type: Number, default: 0 }, last: Date },
  { versionKey: false },
);

// Every removal (takedown) is recorded here; ingest never re-adds a blocked icon/set.
const takedownSchema = new mongoose.Schema(
  { _id: String, type: { type: String, enum: ['icon', 'set'] }, target: String, reason: String, requester: String, at: Date },
  { versionKey: false },
);


// ---------------------------------------------------------------------------------------------------------
// Storage: icons live in the pool (purpose "icons"). One icon SET = one routing unit, so a set is never split
// across databases. Takedown list + usage counters are tiny control data and live in the main DB (MONGODB_URI).
// `db.Icon` / `db.IconSet` keep the small mongoose-like surface the rest of the code already uses, but route
// every call to the right node(s): by set when the filter names one, otherwise fan-out across all icon nodes.
// ---------------------------------------------------------------------------------------------------------
const PURPOSE = 'icons';
const modelCache = new Map(); // nodeId -> { Icon, IconSet }
const modelsOf = ({ node, h }) => {
  let m = modelCache.get(node._id);
  if (!m) {
    const c = h.conn;
    m = { node, Icon: c.models.Icon || c.model('Icon', iconSchema), IconSet: c.models.IconSet || c.model('IconSet', setSchema) };
    modelCache.set(node._id, m);
  }
  return m;
};
const allNodes = async () => (await pool.everyHandle(PURPOSE, 'mongo')).map(modelsOf);
const nodeFor = async (set, { write = false, bytes = 0 } = {}) => { const c = await pool.conn(PURPOSE, set, { write, bytes }); return c ? modelsOf(c) : null; };
const uniq = (a) => [...new Set(a)];

function setsOf(kind, f) {
  if (!f) return null;
  const pick = (id) => (kind === 'Icon' ? String(id).split(':')[0] : String(id));
  if (typeof f._id === 'string') return [pick(f._id)];
  if (f._id?.$in) return uniq(f._id.$in.map(pick));
  if (typeof f.set === 'string') return [f.set];
  if (f.set?.$in) return uniq(f.set.$in);
  return null;
}
async function targets(kind, f) {
  const sets = setsOf(kind, f);
  if (!sets) return allNodes();
  const found = await Promise.all(sets.map((s) => nodeFor(s)));
  return uniq(found.filter(Boolean).map((m) => m.node._id)).map((id) => modelCache.get(id));
}
const cmp = (sort) => (a, b) => { for (const [k, d] of Object.entries(sort || {})) { if (a[k] < b[k]) return -d; if (a[k] > b[k]) return d; } return 0; };

class Query {
  constructor(kind, f, proj) { this.kind = kind; this.f = f || {}; this.proj = proj; this.opt = {}; }
  sort(s) { this.opt.sort = s; return this; } skip(n) { this.opt.skip = n; return this; } limit(n) { this.opt.limit = n; return this; } lean() { return this; }
  async exec() {
    const ts = await targets(this.kind, this.f);
    const { sort, skip = 0, limit } = this.opt;
    const per = limit ? skip + limit : 0;
    const parts = await Promise.all(ts.map((t) => { let q = t[this.kind].find(this.f, this.proj); if (sort) q = q.sort(sort); if (per) q = q.limit(per); return q.lean(); }));
    let rows = parts.flat();
    if (ts.length > 1 && sort) rows.sort(cmp(sort));
    if (skip || limit) rows = rows.slice(skip, limit ? skip + limit : undefined);
    return rows;
  }
  then(a, b) { return this.exec().then(a, b); }
  async *iterate() { for (const t of await targets(this.kind, this.f)) { const cur = t[this.kind].find(this.f, this.proj).lean().cursor(); for await (const d of cur) yield d; } }
  cursor() { const it = this.iterate(); return { [Symbol.asyncIterator]: () => it }; }
}
class One { constructor(kind, f, proj) { this.kind = kind; this.f = f; this.proj = proj; } lean() { return this; } async exec() { for (const t of await targets(this.kind, this.f)) { const d = await t[this.kind].findOne(this.f, this.proj).lean(); if (d) return d; } return null; } then(a, b) { return this.exec().then(a, b); } }

const bytesOf = (docs) => Math.ceil(JSON.stringify(docs).length * 1.35); // data + index overhead
function facade(kind) {
  return {
    find: (f, p) => new Query(kind, f, p),
    findOne: (f, p) => new One(kind, f, p),
    findById: (id, p) => new One(kind, { _id: id }, p),
    async countDocuments(f = {}) { return (await Promise.all((await targets(kind, f)).map((t) => t[kind].countDocuments(f)))).reduce((a, b) => a + b, 0); },
    async estimatedDocumentCount() { return (await Promise.all((await allNodes()).map((t) => t[kind].estimatedDocumentCount()))).reduce((a, b) => a + b, 0); },
    /** Reserve room for `bytes` of a set before a big write (throws STORAGE_FULL with a clear message if no node has room). */
    async reserve(set, bytes) { return pool.assign(PURPOSE, set, { bytes }); },
    async bulkWrite(ops, o) {
      const by = new Map();
      for (const op of ops) {
        const r = op.replaceOne || op.updateOne || op.deleteOne || op.insertOne;
        const set = r?.replacement?.set || r?.document?.set || setsOf(kind, r?.filter)?.[0] || (kind === 'IconSet' ? r?.replacement?._id : null);
        if (!set) throw new Error('bulkWrite op without a set - cannot route');
        (by.get(set) || by.set(set, []).get(set)).push(op);
      }
      for (const [set, list] of by) { const m = await nodeFor(set, { write: true, bytes: bytesOf(list.slice(0, 50)) * Math.ceil(list.length / 50) }); await m[kind].bulkWrite(list, o); pool.bump(m.node._id, bytesOf(list.slice(0, 20)) * list.length / Math.min(20, list.length)); }
    },
    async replaceOne(f, doc, o) { const set = kind === 'Icon' ? doc.set : doc._id; const m = await nodeFor(set, { write: true, bytes: bytesOf(doc) }); return m[kind].replaceOne(f, doc, o); },
    async deleteMany(f = {}) { let n = 0; for (const t of await targets(kind, f)) n += (await t[kind].deleteMany(f)).deletedCount || 0; if (!setsOf(kind, f)) for (const r of await pool.units(PURPOSE)) await pool.dropRoute(PURPOSE, r.unit); return { deletedCount: n }; },
    async deleteOne(f) { let n = 0; for (const t of await targets(kind, f)) { n += (await t[kind].deleteOne(f)).deletedCount || 0; if (n) break; } return { deletedCount: n }; },
    async syncIndexes() { await Promise.all((await allNodes()).map((t) => t[kind].syncIndexes().catch(() => {}))); },
  };
}

// ---- main DB: takedown list + usage counters
const mainModels = {};
async function main() {
  if (mainModels.Takedown) return mainModels;
  const { default: connect } = await import('../../../db.js');
  const { default: mongoose } = await import('mongoose');
  await connect();
  mainModels.Takedown = mongoose.models.IconTakedown || mongoose.model('IconTakedown', takedownSchema, 'icon_takedowns');
  mainModels.Usage = mongoose.models.IconUsage || mongoose.model('IconUsage', usageSchema, 'icon_usage');
  return mainModels;
}
const lazy = (name) => new Proxy({}, { get: (_t, m) => (...a) => { const run = main().then((x) => x[name][m](...a)); // chainable .sort().limit().lean() is awaited by the caller
  const chain = { sort: () => chain, limit: () => chain, lean: () => chain, then: (res, rej) => run.then(res, rej) }; return chain; } });

export const db = { Icon: facade('Icon'), IconSet: facade('IconSet'), Takedown: lazy('Takedown'), Usage: lazy('Usage'), main: true };
let ready = null;
export function initMongo() { return (ready ||= main().then(() => true).catch((e) => { ready = null; throw e; })); }
export const iconNodes = allNodes;
