/**
 * Iconify JSON  ->  MongoDB (icons DB)
 *
 *   npm run ingest                         # INGEST_SETS from .env (core sets, see INGEST_SETS)
 *   npm run ingest -- --sets=lucide,mdi    # custom list
 *   npm run ingest -- --all                # EVERY Iconify set (200k+ icons, 150+ sets)
 *
 * @iconify/json already bundles Lucide, Tabler, Heroicons, Simple Icons and core sets,
 * so one npm package = all sources, no scraping.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { getIconData, iconToSVG } from '@iconify/utils';
import { config, rankOf } from '../../api/_utils/icons/src/config.js';
import { db, initMongo } from '../../api/_utils/icons/src/db/mongo.js';
import { buildSvg, detectStyle, sanitizeBody } from '../../api/_utils/icons/src/lib/svg.js';
import { ensureRegistry, publicSet, publicSlug } from '../../api/_utils/icons/src/lib/sets.js';
import { categorize } from '../../api/_utils/icons/src/lib/categories.js';
import { allowedClasses, isBrand, licenseClass } from '../../api/_utils/icons/src/lib/licenses.js';

const require = createRequire(import.meta.url);
const { locate } = require('@iconify/json');
const root = path.dirname(path.dirname(locate('lucide'))); // .../@iconify/json
const collections = JSON.parse(fs.readFileSync(path.join(root, 'collections.json'), 'utf8'));

const arg = (k) => process.argv.find((a) => a.startsWith(`--${k}=`))?.split('=')[1];
let prefixes;
if (process.argv.includes('--all')) prefixes = Object.keys(collections);
else prefixes = (arg('sets') || config.ingestSets).split(',').map((s) => s.trim()).filter(Boolean);
prefixes = prefixes.filter((p) => {
  if (collections[p]) return true;
  console.warn(`! unknown iconify prefix "${p}" - skipped`);
  return false;
});

// ---- licence gate: only permissive / attribution sets are ever stored
const allowed = allowedClasses();
const setClass = {};
prefixes = prefixes.filter((p) => {
  const c = licenseClass(collections[p]?.license?.spdx);
  setClass[p] = c;
  if (allowed.has(c)) return true;
  console.warn(`- skipped ${p.padEnd(22)} licence: ${collections[p]?.license?.title || 'unknown'} (${collections[p]?.license?.spdx || 'n/a'})`);
  return false;
});

ensureRegistry(isBrand); // assigns stable friendly names to every set (data/sets-registry.json)

// optional: emoji unicode lookup (npm i emojibase-data) so emoji icons can show &#128522; / the character
let emojiMap = {};
try {
  const eb = path.join(path.dirname(require.resolve('emojibase-data/package.json')), 'en', 'data.json');
  for (const e of JSON.parse(fs.readFileSync(eb, 'utf8'))) emojiMap[String(e.label).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')] = e.hexcode;
  console.log(`emoji lookup: ${Object.keys(emojiMap).length} entries`);
} catch { console.log('emoji lookup: skipped (optional: npm i emojibase-data)'); }
const ANIM_RE = /<animate|<animateTransform|<animateMotion|<set\s|@keyframes|animation\s*:/i;
const hexName = /^[0-9a-f]{4,6}(-[0-9a-f]{4,6})*$/i;

const tokens = (s) => s.split(/[-_./\s]+/).map((t) => t.toLowerCase()).filter((t) => t.length > 1);

let blockedSets = new Set();
let blockedIcons = new Set();

async function ingestSet(prefix) {
  const pub = publicSet(prefix);
  const slug = pub.slug;
  const data = JSON.parse(fs.readFileSync(locate(prefix), 'utf8'));
  const names = Object.keys(data.icons || {});
  const info0 = data.info || collections[prefix] || {};
  const brand = isBrand(prefix, info0);

  // alias -> root parent
  const aliasOf = {};
  for (const [alias, a] of Object.entries(data.aliases || {})) {
    let p = a.parent;
    for (let i = 0; i < 6 && data.aliases?.[p]; i++) p = data.aliases[p].parent;
    (aliasOf[p] ||= []).push(alias);
  }
  const catOf = {};
  for (const [cat, list] of Object.entries(data.categories || {})) for (const n of list) catOf[n] ||= cat;

  const docs = [];
  for (const name of names) {
    if (blockedIcons.has(`${slug}:${name}`)) continue;
    const icon = getIconData(data, name, true);
    if (!icon) continue;
    const built = iconToSVG(icon, { height: 'unset' });
    const body = sanitizeBody(built.body);
    const viewBox = built.attributes.viewBox || `${icon.left || 0} ${icon.top || 0} ${icon.width} ${icon.height}`;
    const [, , w, h] = viewBox.split(/\s+/).map(Number);
    const aliases = Object.hasOwn(aliasOf, name) && Array.isArray(aliasOf[name]) ? aliasOf[name] : [];
    const setCategory = Object.hasOwn(catOf, name) && typeof catOf[name] === 'string' ? catOf[name] : null;
    const baseTags = [...new Set([...tokens(name), ...aliases.flatMap(tokens), ...(setCategory ? tokens(setCategory) : [])])];
    const cat = categorize({ name, tags: baseTags, setCategory: setCategory || info0.category || '', brand, emoji: pub.style === 'emoji', flags: /flag/i.test(prefix) });
    const hex = emojiMap[name] || (hexName.test(name) ? name.toUpperCase() : null);
    const tags = [...new Set([...baseTags, ...tokens(cat), pub.style, pub.dim])];
    docs.push({
      _id: `${slug}:${name}`, set: slug, name, body, viewBox, w: w || 24, h: h || 24,
      style: detectStyle(body), mo: ANIM_RE.test(body) ? 1 : 0, tags, aliases, category: setCategory, cat, st: pub.style, dim: pub.dim, cp: hex || undefined, rank: rankOf(slug),
    });
  }

  if (docs.length) await db.Icon.reserve(slug, Math.ceil(JSON.stringify(docs).length * 1.35)); // picks the DB with the most free space (clear error if none)
  for (let i = 0; i < docs.length; i += 2000) {
    const ops = docs.slice(i, i + 2000).map((d) => ({ replaceOne: { filter: { _id: d._id }, replacement: d, upsert: true } }));
    await db.Icon.bulkWrite(ops, { ordered: false });
  }

  const info = data.info || collections[prefix] || {};
  const sampleName = (info.samples || []).find((s) => data.icons[s]) || names[0];
  const sampleDoc = docs.find((d) => d.name === sampleName) || docs[0];
  await db.IconSet.replaceOne(
    { _id: slug },
    {
      _id: slug,
      name: pub.name,
      source: prefix,
      sourceName: info.name || prefix,
      total: docs.length,
      author: info.author || {},
      license: info.license || {},
      category: info.category || '',
      palette: !!info.palette,
      style: pub.style,
      dim: pub.dim,
      licenseClass: setClass[prefix],
      kind: isBrand(prefix, info) ? 'brand' : 'icons',
      sampleSvg: sampleDoc ? buildSvg(sampleDoc, { inline: true }) : '',
      rank: rankOf(slug),
      updatedAt: new Date(),
    },
    { upsert: true },
  );
  return docs.length;
}

await initMongo();
await db.Icon.syncIndexes().catch(() => {});
const td = await db.Takedown.find({}).lean();
blockedSets = new Set(td.filter((t) => t.type === 'set').map((t) => t.target));
blockedIcons = new Set(td.filter((t) => t.type === 'icon').map((t) => t.target));
if (process.argv.includes('--reset')) {
  console.log('--reset: clearing icons + iconsets collections');
  await db.Icon.deleteMany({});
  await db.IconSet.deleteMany({});
}
prefixes = prefixes.filter((p) => !blockedSets.has(publicSlug(p)) || (console.warn(`- skipped ${p} (taken down)`), false));
let total = 0;
for (const [i, p] of prefixes.entries()) {
  const t0 = Date.now();
  const n = await ingestSet(p);
  total += n;
  console.log(`[${i + 1}/${prefixes.length}] ${p.padEnd(22)} ${String(n).padStart(6)} icons  (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
}
console.log(`\nDone: ${total} icons in ${prefixes.length} sets.\nNext: npm run icons:catalog   (and npm run icons:index-vector for semantic search)`);
process.exit(0);
