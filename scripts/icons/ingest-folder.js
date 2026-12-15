/**
 * Import your own folder of SVG or Lottie (.json) files as a new collection.
 * Use this for open-licensed sources that are not in Iconify (CC0 clipart, your own designs, Lottie files you may redistribute).
 *
 *   npm run ingest:folder -- --dir=./openclipart --name="Clipart" --license=CC0-1.0 --author="Openclipart" --author-url=https://openclipart.org --style=flat
 *   npm run ingest:folder -- --dir=./lottie --type=lottie --name="Motion" --license=CC-BY-4.0 --author="Google" --license-url=https://creativecommons.org/licenses/by/4.0/
 *
 * Flags: --dir (required) --name (required) --license (SPDX, required) --type=svg|lottie (default svg) --style=flat|color|3d|duotone|line|solid|...
 *        --dim=2d|3d  --author  --author-url  --license-url  --slug  --max-kb=80
 * The licence must be in INGEST_LICENSES (permissive / attribution by default). Anything else is refused.
 */
import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { db, initMongo } from '../../api/_utils/icons/src/db/mongo.js';
import { detectStyle, sanitizeBody, buildSvg } from '../../api/_utils/icons/src/lib/svg.js';
import { allowedClasses, licenseClass } from '../../api/_utils/icons/src/lib/licenses.js';
import { categorize } from '../../api/_utils/icons/src/lib/categories.js';
import { rankOf } from '../../api/_utils/icons/src/config.js';

const arg = (k, d = '') => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) || d;
const dir = arg('dir'); const name = arg('name'); const spdx = arg('license');
const type = arg('type', 'svg'); const style = arg('style', type === 'lottie' ? 'animated' : 'flat');
const dim = arg('dim', style === '3d' ? '3d' : '2d');
const maxKb = Number(arg('max-kb', type === 'lottie' ? 400 : 80));
if (!dir || !name || !spdx) { console.error('required: --dir --name --license (see the header of scripts/ingest-folder.js)'); process.exit(1); }
const cls = licenseClass(spdx);
if (!allowedClasses().has(cls)) { console.error(`Refused: licence "${spdx}" is "${cls}" - only ${[...allowedClasses()].join(', ')} are allowed (INGEST_LICENSES).`); process.exit(1); }

const slug = (arg('slug') || name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const tokens = (s) => s.split(/[-_./\s]+/).map((t) => t.toLowerCase()).filter((t) => t.length > 1);
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const ext = type === 'lottie' ? '.json' : '.svg';
const files = walk(dir).filter((f) => f.toLowerCase().endsWith(ext));
if (!files.length) { console.error(`no ${ext} files in ${dir}`); process.exit(1); }

await initMongo();
const td = await db.Takedown.find({}).lean();
const blockedSet = td.some((t) => t.type === 'set' && t.target === slug);
if (blockedSet) { console.error(`set ${slug} was taken down - not re-adding`); process.exit(1); }
const blocked = new Set(td.filter((t) => t.type === 'icon').map((t) => t.target));

const seen = new Set(); let docs = []; let docsBytes = 0; let skipped = 0; let animated = 0; let uploaded = 0;
const flush = async () => {
  if (!docs.length) return;
  const batch = docs;
  const bytes = Math.ceil(docsBytes * 1.35);
  docs = []; docsBytes = 0;
  await db.Icon.reserve(slug, bytes).catch((e) => { console.error('[ingest-folder] reserve failed:', e.message); process.exit(1); });
  await db.Icon.bulkWrite(batch.map((d) => ({ replaceOne: { filter: { _id: d._id }, replacement: d, upsert: true } })), { ordered: false });
  uploaded += batch.length;
  console.log(`  [${slug}] uploaded ${uploaded}/${files.length}...`);
};
for (const f of files) {
  try {
    if (fs.statSync(f).size > maxKb * 1024) { skipped++; continue; }
    let n = path.basename(f, ext).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
    if (!n) { skipped++; continue; }
    if (seen.has(n)) n = `${n}-${seen.size}`;
    seen.add(n);
    if (blocked.has(`${slug}:${n}`)) continue;
    const raw = fs.readFileSync(f, 'utf8');
    const base = tokens(n);
    const cat = categorize({ name: n, tags: base });
    const common = { _id: `${slug}:${n}`, set: slug, name: n, tags: [...new Set([...base, ...tokens(cat), style, dim])], aliases: [], cat, st: style, dim, rank: rankOf(slug) };
    if (type === 'lottie') {
      const j = JSON.parse(raw);
      if (!j.layers || !j.w || !j.h) { skipped++; continue; }
      const d = { ...common, body: '', viewBox: `0 0 ${j.w} ${j.h}`, w: j.w, h: j.h, style: 'color', mo: 2, lottie: JSON.stringify(j) };
      docs.push(d); docsBytes += d.lottie.length + 256;
      animated++;
    } else {
      const m = /<svg\b([^>]*)>([\s\S]*)<\/svg>/i.exec(raw);
      if (!m) { skipped++; continue; }
      const vb = /viewBox="([^"]+)"/i.exec(m[1])?.[1] || (() => { const w = parseFloat(/width="([\d.]+)/.exec(m[1])?.[1]); const h = parseFloat(/height="([\d.]+)/.exec(m[1])?.[1]); return w && h ? `0 0 ${w} ${h}` : null; })();
      if (!vb) { skipped++; continue; }
      const body = sanitizeBody(m[2].replace(/<(metadata|title|desc)[\s\S]*?<\/\1>/gi, '').replace(/<!--[\s\S]*?-->/g, '').trim());
      const [, , w, h] = vb.split(/[\s,]+/).map(Number);
      const mo = /<animate|<animateTransform|<set\s|@keyframes/i.test(body) ? 1 : 0;
      if (mo) animated++;
      const d = { ...common, body, viewBox: vb.replace(/,/g, ' '), w: w || 24, h: h || 24, style: /<image\b/i.test(body) ? 'color' : detectStyle(body), mo }; // embedded bitmaps (3D icons) are full-colour, never masks
      docs.push(d); docsBytes += body.length + 256;
    }
    if (docs.length >= 150 || docsBytes >= 3 * 1024 * 1024) await flush();
  } catch { skipped++; }
}
await flush();

const total = await db.Icon.countDocuments({ set: slug });
const sample = await db.Icon.findOne({ set: slug, mo: { $ne: 2 } }).lean();
await db.IconSet.replaceOne({ _id: slug }, {
  _id: slug, name, source: `custom:${slug}`, sourceName: name, total, author: { name: arg('author'), url: arg('author-url') },
  license: { title: spdx, spdx, url: arg('license-url') }, category: '', palette: style !== 'line' && style !== 'solid', style, dim,
  licenseClass: cls, kind: 'icons', animCount: animated, sampleSvg: sample ? buildSvg(sample, { inline: true }) : '', rank: rankOf(slug), updatedAt: new Date(),
}, { upsert: true });
console.log(`Imported ${total} ${type} files into "${name}" (${slug}); skipped ${skipped}. Next: npm run build:catalog`);
process.exit(0);
