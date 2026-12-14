/**
 * Generated class catalogue -> storage pool (purpose "classes"), 24 gzip buckets.
 *   npm run classes:publish        (needs only MONGODB_URI + at least one classes database in Admin -> Storage)
 * The runtime does not need this (the engine generates CSS itself); the API's search/browse reads it from the DB when present.
 */
import 'dotenv/config';
import zlib from 'node:zlib';
import * as E from '../../packages/sx-classes/engine.mjs';
import { bucketOf } from '../../api/_utils/classes/handler.js';
import * as pool from '../../api/_utils/storage/pool.js';

export async function publishCatalog(log = console.log) {
  const names = E.base(); const B = 24; const buckets = Array.from({ length: B }, () => []);
  for (const n of names) buckets[bucketOf(n)].push(n);
  const gz = buckets.map((b) => zlib.gzipSync(Buffer.from(JSON.stringify(b)), { level: 9 }));
  const total = gz.reduce((s, b) => s + b.length, 0);
  log(`${names.length} classes -> ${B} buckets, ${(total / 1048576).toFixed(2)} MB compressed`);
  for (let b = 0; b < B; b++) {
    const unit = `catalog:b${String(b).padStart(2, '0')}`;
    const node = await pool.assign('classes', unit, { bytes: Math.ceil(gz[b].length * 1.3) });
    const h = await pool.handle(node); const col = h.conn.collection('catalog');
    await col.replaceOne({ _id: `v${E.VERSION}:b${b}` }, { _id: `v${E.VERSION}:b${b}`, v: E.VERSION, n: buckets[b].length, gz: gz[b], at: new Date() }, { upsert: true });
    await col.deleteMany({ _id: { $regex: `:b${b}$`, $ne: `v${E.VERSION}:b${b}` } }); // old versions
    await pool.setBytes('classes', unit, gz[b].length);
  }
  log('published');
  return { classes: names.length, bytes: total };
}
if (import.meta.url === `file://${process.argv[1]}`) {
  try { await publishCatalog(); process.exit(0); } catch (e) { console.error(e.code === 'STORAGE_FULL' ? e.message : e); process.exit(1); }
}
