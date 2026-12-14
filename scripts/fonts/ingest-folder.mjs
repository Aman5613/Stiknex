// Add YOUR OWN / custom / logo fonts (or any font whose licence lets you redistribute it) to fonts-data.
//   node scripts/fonts/ingest-folder.mjs <folder> --name="Stiknex Display" --license=own --copyright="(c) 2026 Stiknex" [--category=display] [--weight=400] [--italic]
// <folder> contains .ttf/.otf/.woff/.woff2 (one file per weight; name them like Foo-700.ttf or Foo-Bold.ttf, or use --weight for a single file).
// --license: "own" (you created it / you hold the rights) or one of OFL-1.1, Apache-2.0, MIT, CC0-1.0, ISC, BSD-3-Clause.
// Then run: node scripts/fonts/publish.mjs   (uploads to the fonts MongoDB + rebuilds the snapshot)
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { ALLOWED_LICENSES, DATA_DIR, argv, normLicense, slugify } from './common.mjs';

const require = createRequire(import.meta.url);
const a = argv;
const dir = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : null;
if (!dir || !a.name || !a.license || !a.copyright) { console.error('usage: ingest-folder.mjs <folder> --name="Font Name" --license=own|OFL-1.1|... --copyright="(c) ..." [--category=sans-serif|serif|monospace|display|handwriting]'); process.exit(1); }
const lic = a.license === 'own' ? 'Stiknex-Original' : normLicense(a.license);
if (lic !== 'Stiknex-Original' && !ALLOWED_LICENSES.includes(lic)) { console.error(`Licence "${a.license}" is not redistributable. Allowed: own, ${ALLOWED_LICENSES.join(', ')}`); process.exit(1); }
const WORDS = { thin: 100, extralight: 200, ultralight: 200, light: 300, regular: 400, normal: 400, medium: 500, semibold: 600, demibold: 600, bold: 700, extrabold: 800, ultrabold: 800, black: 900, heavy: 900 };
const slug = slugify(a.name);
const out = path.join(DATA_DIR, 'families', slug, 'files');
fs.mkdirSync(out, { recursive: true });
const files = fs.readdirSync(dir).filter((f) => /\.(ttf|otf|woff2?|)$/i.test(f) && /\./.test(f));
if (!files.length) { console.error('no font files found'); process.exit(1); }
const weights = new Set(); const styles = new Set(); const filesMeta = [];
const { compress } = require(path.join(path.dirname(new URL(import.meta.url).pathname), 'node_modules', 'wawoff2'));
for (const f of files) {
  const base = path.basename(f, path.extname(f)).toLowerCase();
  const italic = /italic|oblique/.test(base) || !!a.italic;
  const wNum = /(?<!\d)([1-9]00)(?!\d)/.exec(base)?.[1];
  const wWord = Object.keys(WORDS).sort((x, y) => y.length - x.length).find((k) => base.includes(k));
  const weight = Number(a.weight) || (wNum ? +wNum : wWord ? WORDS[wWord] : 400);
  const buf = fs.readFileSync(path.join(dir, f));
  const woff2 = /\.woff2$/i.test(f) ? buf : /\.woff$/i.test(f) ? null : Buffer.from(await compress(buf));
  if (!woff2) { console.error(`skip ${f}: convert .woff to .woff2 or use ttf/otf`); continue; }
  const style = italic ? 'italic' : 'normal';
  fs.writeFileSync(path.join(out, `latin-${weight}-${style}.woff2`), woff2);
  weights.add(weight); styles.add(style); filesMeta.push({ file: `latin-${weight}-${style}.woff2`, subset: 'latin', weight, style, bytes: woff2.length });
  console.log(`+ ${f} -> latin-${weight}-${style}.woff2`);
}
const meta = { slug, name: a.name, version: '1.0.0', license: lic, copyright: a.copyright, category: a.category || 'display', weights: [...weights].sort((x, y) => x - y), styles: [...styles].sort(),
  subsets: ['latin'], ranges: { latin: 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD' }, custom: true, files: filesMeta };
fs.writeFileSync(path.join(DATA_DIR, 'families', slug, 'meta.json'), JSON.stringify(meta, null, 1));
fs.writeFileSync(path.join(DATA_DIR, 'families', slug, 'LICENSE.txt'), `${a.name}\n${a.copyright}\nLicence: ${lic === 'Stiknex-Original' ? 'Original Stiknex font - all rights reserved by Stiknex; free to use through sx-fonts.' : lic}\n`);
console.log(`Family "${a.name}" ready: classes ${meta.weights.map((w) => `sx-${slug}-${w}`).join(' ')}`);
