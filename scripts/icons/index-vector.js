/** MongoDB (icons) -> Upstash Vector node(s) of the pool (semantic search).  npm run icons:index-vector */
import 'dotenv/config';
import { config } from '../../api/_utils/icons/src/config.js';
import { db, initMongo } from '../../api/_utils/icons/src/db/mongo.js';
import { vec } from '../../api/_utils/icons/src/db/vector.js';

await initMongo();
if (!(await vec.prime())) throw new Error('No vector database yet. Add one (purpose: icons, kind: vector) in Admin -> Storage.');

let totalUpserted = 0;
const skippedSets = [];

for (const setSlug of config.vector.sets) {
  const cursor = db.Icon.find({ set: setSlug }, { body: 0, viewBox: 0, w: 0, h: 0 }).lean().cursor();
  let batch = [];
  let setCount = 0;
  let limitHit = false;

  const flush = async () => {
    if (!batch.length) return;
    try {
      await vec.upsert(batch);
      setCount += batch.length;
      totalUpserted += batch.length;
      batch = [];
      if (totalUpserted % 2000 === 0) console.log(`  ... ${totalUpserted}`);
    } catch (e) {
      if (/daily write limit|rate limit|429/i.test(String(e?.message))) {
        limitHit = true;
        batch = [];
        return;
      }
      throw e;
    }
  };

  for await (const d of cursor) {
    const text = [d.name.replace(/[-_]/g, ' '), ...(d.tags || []), d.category || '', d.set.replace(/-/g, ' ')].join(' ').trim();
    batch.push({ id: d._id, data: text, metadata: { set: d.set, name: d.name } });
    if (batch.length >= 100) {
      await flush();
      if (limitHit) break;
    }
  }
  if (!limitHit) await flush();
  if (limitHit) {
    skippedSets.push(setSlug);
    console.warn(`! "${setSlug}" paused after ${setCount} vectors (daily write limit reached on its Vector DB); continuing other sets...`);
  } else if (setCount > 0) {
    console.log(`+ "${setSlug}": ${setCount} vectors`);
  }
}

console.log(`Vectors upserted: ${totalUpserted}${skippedSets.length ? ` (limit reached on: ${skippedSets.join(', ')})` : ''}`);
process.exit(0);
