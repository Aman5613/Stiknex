/**
 * Downloads open-licence web fonts from the npm registry (fontsource packages) into ./fonts-data.
 *   node scripts/fonts/fetch.mjs --only=inter,poppins,noto-sans-devanagari
 *   node scripts/fonts/fetch.mjs --all --subsets=latin,latin-ext,devanagari --max-mb=380
 * Only licences in ALLOWED_LICENSES are kept. Nothing from non-redistributable sources is ever fetched.
 */
import fs from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import os from 'node:os';
import * as tar from 'tar';
import { ALLOWED_LICENSES, DATA_DIR, argv, guessCategory, normLicense, parseFontFaceCss, readJson, slugify } from './common.mjs';

const REG = 'https://registry.npmjs.org';
const subsets = String(argv.subsets || 'latin,latin-ext,devanagari').split(',');
const maxBytes = Number(argv['max-mb'] || 380) * 1024 * 1024;
const only = argv.only ? String(argv.only).split(',').map((s) => s.trim()) : null;
const blocked = new Set(readJson(path.join(DATA_DIR, 'blocklist.json'), []).map((b) => b.slug)); // takedowns are never re-ingested
const overrides = readJson(path.join(path.dirname(new URL(import.meta.url).pathname), 'category-overrides.json'), {});

async function listPackages() {
  if (only) return only.map((s) => `@fontsource/${s}`);
  const names = new Set();
  for (let from = 0; from < 3200; from += 250) {
    const r = await fetch(`${REG}/-/v1/search?text=keywords:fontsource&size=250&from=${from}`);
    if (!r.ok) break;
    const j = await r.json();
    if (!j.objects?.length) break;
    j.objects.forEach((o) => { if (/^@fontsource\/[a-z0-9-]+$/.test(o.package.name)) names.add(o.package.name); });
  }
  return [...names].sort();
}

function dirSize(d) { let t = 0; for (const f of fs.existsSync(d) ? fs.readdirSync(d, { recursive: true }) : []) { try { const s = fs.statSync(path.join(d, f)); if (s.isFile()) t += s.size; } catch { /* */ } } return t; }

async function fetchOne(pkg) {
  const slug = pkg.split('/')[1];
  if (blocked.has(slug)) return { slug, skip: 'blocked (takedown)' };
  const meta = await (await fetch(`${REG}/${pkg.replace('/', '%2f')}/latest`)).json();
  const lic = normLicense(meta.license);
  if (!ALLOWED_LICENSES.includes(lic)) return { slug, skip: `licence ${meta.license}` };
  const dest = path.join(DATA_DIR, 'families', slug);
  const existing = readJson(path.join(dest, 'meta.json'));
  if (existing?.version === meta.version && !argv.force) return { slug, skip: 'up to date' };

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sxf-'));
  try {
    const tgz = path.join(tmp, 'p.tgz');
    const res = await fetch(meta.dist.tarball);
    if (!res.ok) throw new Error(`download ${res.status}`);
    await pipeline(Readable.fromWeb(res.body), fs.createWriteStream(tgz));
    const ex = path.join(tmp, 'x'); fs.mkdirSync(ex);
    await tar.x({ file: tgz, cwd: ex, filter: (p) => /^package\/(LICENSE|package\.json|\d{3}\.css|files\/.*\.woff2)$/.test(p) });
    const pk = path.join(ex, 'package');
    const css = fs.existsSync(path.join(pk, '400.css')) ? fs.readFileSync(path.join(pk, '400.css'), 'utf8') : fs.readFileSync(path.join(pk, fs.readdirSync(pk).find((f) => /^\d{3}\.css$/.test(f))), 'utf8');
    const info = parseFontFaceCss(css);
    const family = info.family || slug.split('-').map((w) => w[0].toUpperCase() + w.slice(1)).join(' ');
    const filesDir = path.join(pk, 'files');
    const keep = [];
    fs.rmSync(dest, { recursive: true, force: true });
    fs.mkdirSync(path.join(dest, 'files'), { recursive: true });
    for (const f of fs.existsSync(filesDir) ? fs.readdirSync(filesDir) : []) {
      const m = /^(.+)-(\d{3})-(normal|italic)\.woff2$/.exec(f);
      if (!m) continue;
      const sub = [...subsets].sort((a, b) => b.length - a.length).find((x) => m[1].endsWith('-' + x));
      if (!sub) continue;
      m.splice(1, 3, m[1], sub, m[2], m[3]); // -> [_, base, subset, weight, style]
      fs.copyFileSync(path.join(filesDir, f), path.join(dest, 'files', `${m[2]}-${m[3]}-${m[4]}.woff2`));
      keep.push({ subset: m[2], weight: +m[3], style: m[4] });
    }
    if (!keep.length) { fs.rmSync(dest, { recursive: true, force: true }); return { slug, skip: 'no files for requested subsets' }; }
    const licText = fs.existsSync(path.join(pk, 'LICENSE')) ? fs.readFileSync(path.join(pk, 'LICENSE'), 'utf8') : '';
    fs.writeFileSync(path.join(dest, 'LICENSE.txt'), licText);
    const copyright = (licText.split('\n').find((l) => /copyright/i.test(l)) || '').trim().slice(0, 300);
    const ranges = {}; for (const s of subsets) if (info.ranges[s]) ranges[s] = info.ranges[s];
    const out = {
      slug: slugify(slug), name: family, version: meta.version, license: lic, copyright,
      category: overrides[slug] || guessCategory(slug),
      weights: [...new Set(keep.map((k) => k.weight))].sort((a, b) => a - b),
      styles: [...new Set(keep.map((k) => k.style))], subsets: [...new Set(keep.map((k) => k.subset))], ranges,
      files: keep.map((k) => ({ file: `${k.subset}-${k.weight}-${k.style}.woff2`, ...k, bytes: fs.statSync(path.join(dest, 'files', `${k.subset}-${k.weight}-${k.style}.woff2`)).size })),
      source: 'npm:' + pkg,
    };
    fs.writeFileSync(path.join(dest, 'meta.json'), JSON.stringify(out, null, 1));
    return { slug, ok: out };
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}

const pkgs = await listPackages();
console.log(`${pkgs.length} package(s) to look at; subsets=${subsets.join(',')}; licences=${ALLOWED_LICENSES.join(',')}`);
fs.mkdirSync(DATA_DIR, { recursive: true });
let ok = 0, skipped = 0, failed = 0, idx = 0;
async function worker() {
  while (idx < pkgs.length) {
    const p = pkgs[idx++];
    if (dirSize(DATA_DIR) > maxBytes) { console.log(`size cap ${argv['max-mb'] || 380} MB reached - stopping (raise --max-mb or use a bigger DB)`); idx = pkgs.length; break; }
    try {
      const r = await fetchOne(p);
      if (r.ok) { ok++; console.log(`+ ${r.slug}  ${r.ok.weights.join('/')}  [${r.ok.subsets.join(',')}]  ${r.ok.license}`); }
      else { skipped++; if (r.skip !== 'up to date') console.log(`- ${r.slug}: ${r.skip}`); }
    } catch (e) { failed++; console.log(`! ${p}: ${e.message}`); }
  }
}
await Promise.all(Array.from({ length: Number(argv.jobs || 4) }, worker));
console.log(`done: ${ok} added, ${skipped} skipped, ${failed} failed. Next: node scripts/fonts/publish.mjs`);
