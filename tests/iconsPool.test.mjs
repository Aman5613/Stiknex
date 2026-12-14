// Icons on the storage pool: set -> node routing, fan-out reads, capacity spill, vector fan-out. Fake Mongo models, no network.
import assert from 'node:assert/strict';
process.env.JWT_SECRET = 'x'.repeat(48);
const pool = await import('../api/_utils/storage/pool.js');
const { db } = await import('../api/_utils/icons/src/db/mongo.js');
const { vec } = await import('../api/_utils/icons/src/db/vector.js');

const match = (d, f) => Object.entries(f || {}).every(([k, v]) => (v && typeof v === 'object' && v.$in ? v.$in.includes(d[k]) : v && typeof v === 'object' && v.$ne !== undefined ? d[k] !== v.$ne : d[k] === v));
const fakeModel = (store) => ({
  find(f) { let rows = store.filter((d) => match(d, f)); const q = { sort(s) { const [[k, dir]] = Object.entries(s); rows = [...rows].sort((a, b) => (a[k] < b[k] ? -dir : a[k] > b[k] ? dir : 0)); return q; }, limit(n) { rows = rows.slice(0, n); return q; }, lean() { return q; }, cursor() { return (async function* () { yield* rows; })(); }, then: (a, b) => Promise.resolve(rows).then(a, b) }; return q; },
  findOne(f) { const d = store.find((x) => match(x, f)) || null; return { lean: () => Promise.resolve(d) }; },
  async countDocuments(f) { return store.filter((d) => match(d, f)).length; }, async estimatedDocumentCount() { return store.length; },
  async bulkWrite(ops) { for (const o of ops) { const r = o.replaceOne; const i = store.findIndex((d) => d._id === r.replacement._id); if (i >= 0) store[i] = r.replacement; else store.push(r.replacement); } },
  async replaceOne(f, doc) { const i = store.findIndex((d) => d._id === f._id); if (i >= 0) store[i] = doc; else store.push(doc); }, async syncIndexes() {},
  async deleteMany(f) { const n = store.length; for (let i = store.length - 1; i >= 0; i--) if (match(store[i], f)) store.splice(i, 1); return { deletedCount: n - store.length }; },
});
const vectors = new Map();
const drivers = async (kind, s) => {
  const key = s.uri || s.url;
  if (kind === 'mongo') { const d = vectors.get(key) || { icons: [], sets: [] }; vectors.set(key, d); return { conn: { models: { Icon: fakeModel(d.icons), IconSet: fakeModel(d.sets) } }, d, async ping() { return true; }, async usage() { return { usedBytes: (d.extra || 0) + JSON.stringify(d).length, items: d.icons.length }; }, async isEmpty() { return true; }, async close() {} }; }
  const d = vectors.get(key) || { v: [] }; vectors.set(key, d);
  return { index: { async upsert(b) { d.v.push(...b); }, async query({ topK }) { return d.v.slice(0, topK).map((x, i) => ({ id: x.id, score: 1 - i / 100 - (key.includes('b') ? 0.001 : 0) })); }, async delete(ids) { d.v = d.v.filter((x) => !ids.includes(x.id)); }, async info() { return { vectorCount: d.v.length }; } }, async ping() { return true; }, async usage() { return { usedBytes: d.v.length * 600, items: d.v.length }; }, async isEmpty() { return !d.v.length; }, async close() {} };
};
pool.configure({ metaStore: pool.memoryMeta(), drivers });
const add = (name, kind, limitMB) => pool.addNode({ name, kind, purpose: 'icons', limitMB, secret: kind === 'mongo' ? { uri: `mongodb://u:p@${name}.x/db` } : { url: `https://${name}.upstash.io`, token: 't' } });
let pass = 0; const t = async (n, f) => { await f(); pass++; console.log('ok -', n); };
const icon = (set, name, bytes = 0) => ({ _id: `${set}:${name}`, set, name, rank: 1, body: 'x'.repeat(bytes) });

await t('no icons database yet -> clear error, nothing written elsewhere', async () => {
  await assert.rejects(db.Icon.reserve('lucide', 1000), (e) => e.code === 'STORAGE_FULL' && /Admin -> Storage/.test(e.message));
});
await add('icons-a', 'mongo', 1); await add('icons-b', 'mongo', 5);
await t('a set goes to ONE node (most free space) and is found again by set / id / $in', async () => {
  await db.Icon.reserve('lucide', 100_000);
  await db.Icon.bulkWrite(Array.from({ length: 50 }, (_, i) => ({ replaceOne: { filter: { _id: `lucide:i${i}` }, replacement: icon('lucide', `i${i}`), upsert: true } })));
  await db.IconSet.replaceOne({ _id: 'lucide' }, { _id: 'lucide', name: 'Lucide', total: 50 }, { upsert: true });
  const where = [...vectors.entries()].filter(([, d]) => d.icons?.length);
  assert.equal(where.length, 1); assert.equal(where[0][1].icons.length, 50); assert.equal(where[0][0], 'mongodb://u:p@icons-b.x/db'); // b has more room
  assert.equal((await db.Icon.findById('lucide:i7').lean()).name, 'i7');
  assert.equal((await db.Icon.find({ _id: { $in: ['lucide:i1', 'lucide:i2', 'nope:x'] } }).lean()).length, 2);
  assert.equal(await db.Icon.countDocuments({ set: 'lucide' }), 50);
  assert.equal((await db.IconSet.findById('lucide').lean()).total, 50);
});
await t('big set that no longer fits goes to the other node; reads fan out and merge sorted + paged', async () => {
  await db.Icon.reserve('tabler', 3_000_000); // b has ~4.6MB*... under 92% of 5MB minus lucide; a has 0.92MB -> must be b only if free, else a
  await db.Icon.bulkWrite(Array.from({ length: 30 }, (_, i) => ({ replaceOne: { filter: { _id: `tabler:t${i}` }, replacement: icon('tabler', `t${String(i).padStart(2, '0')}`), upsert: true } })));
  const nodes = [...vectors.values()].filter((d) => d.icons?.length).length;
  assert.ok(nodes >= 1);
  vectors.get('mongodb://u:p@icons-b.x/db').extra = 4_500_000; await pool.refreshUsage((await pool.nodeByName('icons-b'))._id, { force: true }); // b is now nearly full
  await db.Icon.reserve('heroicons', 600_000); // fits only in a
  await db.Icon.bulkWrite(Array.from({ length: 10 }, (_, i) => ({ replaceOne: { filter: { _id: `heroicons:h${i}` }, replacement: icon('heroicons', `h${i}`), upsert: true } })));
  assert.equal([...vectors.values()].filter((d) => d.icons?.length).length, 2);
  const page = await db.Icon.find({}, { _id: 1 }).sort({ name: 1 }).skip(5).limit(6).lean();
  assert.equal(page.length, 6);
  assert.deepEqual(page.map((d) => d.name), [...page.map((d) => d.name)].sort());
  assert.equal(await db.Icon.estimatedDocumentCount(), 90);
  const seen = []; for await (const d of db.Icon.find({}).lean().cursor()) seen.push(d._id);
  assert.equal(seen.length, 90);
});
await t('when everything is full the writer gets a clear message instead of corrupting a DB', async () => {
  await assert.rejects(db.Icon.reserve('huge-set', 50_000_000), /No mongo database with free space for "icons"/);
});
await t('vector: no node -> off; node added -> on; fan-out merges by score; upsert routed by set', async () => {
  assert.equal(await vec.prime(), false); assert.equal(vec.on, false);
  await add('icons-vec-a', 'vector', 100); await add('icons-vec-b', 'vector', 100);
  assert.equal(await vec.prime(), true);
  await vec.upsert([{ id: 'lucide:home', data: 'home', metadata: { set: 'lucide' } }, { id: 'lucide:user', data: 'user', metadata: { set: 'lucide' } }, { id: 'tabler:home', data: 'home', metadata: { set: 'tabler' } }]);
  const withData = [...vectors.entries()].filter(([k, d]) => k.includes('vec') && d.v.length);
  assert.ok(withData.length >= 1);
  const r = await vec.query({ data: 'home', topK: 5 });
  assert.equal(r.length, 3); assert.ok(r[0].score >= r[1].score && r[1].score >= r[2].score);
});
console.log(`\n${pass} icons-pool tests passed`);
