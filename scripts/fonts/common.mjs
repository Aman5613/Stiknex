import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const DATA_DIR = path.join(ROOT, 'fonts-data');
export const SNAPSHOT = path.join(ROOT, 'api', '_utils', 'fonts', 'data', 'fonts.json.gz');

// Only licences that explicitly allow free redistribution/self-hosting by a third party.
// (Fonts that are merely "free for commercial use" but NOT redistributable are never accepted.)
export const ALLOWED_LICENSES = ['OFL-1.1', 'Apache-2.0', 'MIT', 'CC0-1.0', 'ISC', 'BSD-3-Clause', 'Stiknex-Original'];
export const LICENSE_URLS = {
  'OFL-1.1': 'https://openfontlicense.org', 'Apache-2.0': 'https://www.apache.org/licenses/LICENSE-2.0', MIT: 'https://opensource.org/license/mit',
  'CC0-1.0': 'https://creativecommons.org/publicdomain/zero/1.0/', ISC: 'https://opensource.org/license/isc-license-txt', 'BSD-3-Clause': 'https://opensource.org/license/bsd-3-clause',
};

export const slugify = (s) => String(s).toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
export const normLicense = (l) => {
  const s = String(l || '').trim();
  if (/^ofl/i.test(s) || /open font licen[cs]e/i.test(s)) return 'OFL-1.1';
  if (/^apache/i.test(s)) return 'Apache-2.0';
  if (/^cc0/i.test(s)) return 'CC0-1.0';
  return s;
};

export function guessCategory(slug) {
  if (/(^|-)(mono|code|courier|console|typewriter)(-|$)/.test(slug)) return 'monospace';
  if (/(script|hand|brush|marker|cursive|calligraph|signature|dancing|pacifico|caveat|satisfy|kalam|yellowtail|sacramento|allura|parisienne|great-vibes|lobster|permanent|shadows-into|indie-flower|patrick|gloria|amatic|handlee)/.test(slug)) return 'handwriting';
  if (/(bungee|anton|bebas|oswald|archivo-black|lilita|titan|fredoka|righteous|monoton|orbitron|press-start|cinzel|poiret|limelight|shrikhand|chango|bangers|luckiest|creepster|special-elite|staatliches|teko|black-ops|bowlby|fugaz|russo|rubik-(glitch|wet|maze|mono)|display|rampart|sigmar|modak|gloock|climate|bigshot|fascinate|faster|kumar)/.test(slug)) return 'display';
  if ((/serif/.test(slug) && !/sans/.test(slug)) || /(playfair|lora|merriweather|garamond|baskerville|bodoni|crimson|cormorant|caslon|roboto-slab|zilla|domine|bitter|vollkorn|spectral|cardo|gelasio|newsreader|fraunces|abril|old-standard|slab|prata|rufina|taviraj)/.test(slug)) return 'serif';
  return 'sans-serif';
}

export function parseFontFaceCss(css) {
  // -> { family, ranges: {subset: unicodeRange}, faces: [{subset, weight, style}] }
  const out = { family: '', ranges: {}, faces: [] };
  const re = /\/\*\s*[a-z0-9-]*?-([a-z0-9-]+?)-(\d{3})-(normal|italic)\s*\*\/\s*@font-face\s*\{([^}]*)\}/gi;
  for (const m of css.matchAll(re)) {
    const [, subset, weight, style, body] = m;
    const fam = /font-family:\s*['"]?([^'";]+)['"]?/i.exec(body);
    const ur = /unicode-range:\s*([^;]+);/i.exec(body);
    if (fam && !out.family) out.family = fam[1].trim();
    if (ur) out.ranges[subset] = ur[1].trim();
    out.faces.push({ subset, weight: +weight, style });
  }
  return out;
}

export const argv = Object.fromEntries(process.argv.slice(2).filter((a) => a.startsWith('--')).map((a) => { const [k, ...v] = a.slice(2).split('='); return [k, v.length ? v.join('=') : true]; }));
export const readJson = (p, d = null) => { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return d; } };
