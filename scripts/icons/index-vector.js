/** MongoDB (icons) -> Upstash Vector node(s) of the pool (semantic search).  npm run index:vector */
import { config } from '../../api/_utils/icons/src/config.js';
import { db, initMongo } from '../../api/_utils/icons/src/db/mongo.js';
import { vec } from '../../api/_utils/icons/src/db/vector.js';

await initMongo();
if (!(await vec.prime())) throw new Error('No vector database yet. Add one (purpose: icons, kind: vector) in Admin -> Storage.');

const cursor = db.Icon.find({ set: { $in: config.vector.sets } }, { body: 0, viewBox: 0, w: 0, h: 0 }).lean().cursor();
let batch = [];
let n = 0;
const flush = async () => {
  if (!batch.length) return;
  await vec.upsert(batch);
  n += batch.length;
  batch = [];
  if (n % 2000 === 0) console.log(`  ... ${n}`);
};
for await (const d of cursor) {
  const text = [d.name.replace(/[-_]/g, ' '), ...(d.tags || []), d.category || '', d.set.replace(/-/g, ' ')].join(' ').trim();
  batch.push({ id: d._id, data: text, metadata: { set: d.set, name: d.name } });
  if (batch.length >= 100) await flush();
}
await flush();
console.log(`Vectors upserted: ${n}`);
process.exit(0);
