/**
 * fonts-data  ->  (1) snapshot api/_utils/fonts/data/fonts.json.gz (used by the API, no DB needed)
 *                 (2) font files -> storage pool (purpose "fonts", Admin -> Storage)   [skip with --no-db]
 *   node scripts/fonts/publish.mjs            (needs only MONGODB_URI in .env + at least one fonts DB in the pool)
 *   node scripts/fonts/publish.mjs --no-db    (snapshot only)
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import 'dotenv/config';
import { ALLOWED_LICENSES, DATA_DIR, SNAPSHOT, argv, readJson } from './common.mjs';

const blocked = new Set(readJson(path.join(DATA_DIR, 'blocklist.json'), []).map((b) => b.slug));
const famDir = path.join(DATA_DIR, 'families');
const metas = (fs.existsSync(famDir) ? fs.readdirSync(famDir) : []).map((d) => readJson(path.join(famDir, d, 'meta.json'))).filter(Boolean);
const families = metas.filter((m) => !blocked.has(m.slug) && ALLOWED_LICENSES.includes(m.license)).sort((a, b) => a.name.localeCompare(b.name))
  .map((m) => ({ s: m.slug, n: m.name, c: m.category, l: m.license, by: m.copyright, v: m.version, w: m.weights, st: m.styles, sub: m.subsets, r: m.ranges, f: m.files.map((f) => [f.subset, f.weight, f.style, f.bytes]) }));
fs.mkdirSync(path.dirname(SNAPSHOT), { recursive: true });
fs.writeFileSync(SNAPSHOT, zlib.gzipSync(Buffer.from(JSON.stringify({ v: 1, builtAt: Date.now(), families })), { level: 9 }));
console.log(`snapshot: ${families.length} families -> ${path.relative(process.cwd(), SNAPSHOT)} (${(fs.statSync(SNAPSHOT).size / 1024).toFixed(0)} KB)`);

if (!argv['no-db']) {
  // Font files go to the storage pool: each family is routed to the "fonts" database with the most free space.
  const pool = await import('../../api/_utils/storage/pool.js');
  const { bucketFor } = await import('../../api/_utils/fonts/handler.js');
  let up = 0, same = 0, bytes = 0, full = 0;
  for (const m of families) {
    const famBytes = m.f.reduce((s2, f) => s2 + f[3], 0);
    let node;
    try { node = await pool.assign('fonts', m.s, { bytes: Math.ceil(famBytes * 1.05) }); }
    catch (e) { if (e.code === 'STORAGE_FULL') { console.error(`\n${e.message}\nStopped at "${m.s}". Add a fonts database (or raise a limit) in Admin -> Storage, then run this command again - finished families are skipped.`); full = 1; break; } throw e; }
    const bucket = await bucketFor(m.s); const h = await pool.handle(node); const files = h.conn.db.collection('fonts.files');
    for (const [subset, weight, style, size] of m.f) {
      const file = `${subset}-${weight}-${style}.woff2`, name = `${m.s}/${file}`;
      if (await files.findOne({ filename: name, length: size }, { projection: { _id: 1 } })) { same++; continue; }
      for (const old of await files.find({ filename: name }).toArray()) await bucket.delete(old._id);
      await new Promise((res, rej) => fs.createReadStream(path.join(famDir, m.s, 'files', file)).pipe(bucket.openUploadStream(name, { contentType: 'font/woff2' })).on('finish', res).on('error', rej));
      up++; bytes += size;
    }
    await h.conn.db.collection('families').updateOne({ _id: m.s }, { $set: { name: m.n, category: m.c, license: m.l, copyright: m.by, version: m.v, updatedAt: new Date() } }, { upsert: true });
    await pool.setBytes('fonts', m.s, famBytes);
  }
  for (const slug of blocked) { // takedowns: remove from whichever node holds it
    const c = await pool.conn('fonts', slug); if (!c) continue;
    const bucket = await bucketFor(slug);
    for (const f of await c.h.conn.db.collection('fonts.files').find({ filename: new RegExp(`^${slug}/`) }).toArray()) await bucket.delete(f._id);
    await c.h.conn.db.collection('families').deleteOne({ _id: slug }); await pool.dropRoute('fonts', slug);
  }
  console.log(`uploaded ${up} file(s) (${(bytes / 1048576).toFixed(1)} MB), ${same} already there`);
  process.exit(full);
}
