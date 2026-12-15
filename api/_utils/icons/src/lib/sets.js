// Public (Stiknex) names for icon sets. Class names, CDN URLs, imports, API and UI only ever use these.
// The original author/licence is credited on /licenses, in NOTICE.md and in each set's licence data (required by the licences).
//
// Names are stable: the first time a set is seen it gets a name, which is saved in data/sets-registry.json.
// Keep that file (commit it) so CDN URLs never change between ingests.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { isBrand as defaultIsBrand } from './licenses.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const REG_FILE = path.join(here, '..', '..', 'data', 'sets-registry.json');

const CURATED = {
  lucide: { slug: 'line', name: 'Line', style: 'line' },
  tabler: { slug: 'stroke', name: 'Stroke', style: 'line' },
  heroicons: { slug: 'clean', name: 'Clean', style: 'line' },
  'heroicons-outline': { slug: 'clean-outline', name: 'Clean Outline', style: 'line' },
  'heroicons-solid': { slug: 'clean-solid', name: 'Clean Solid', style: 'solid' },
  'simple-icons': { slug: 'brand', name: 'Brand', style: 'brand' },
  logos: { slug: 'logo', name: 'Logos', style: 'logo' },
  'gilbarbara-logos': { slug: 'logo', name: 'Logos', style: 'logo' },
};

export const STYLE_LABEL = {
  line: 'Line', solid: 'Solid', duotone: 'Duotone', sharp: 'Sharp', rounded: 'Rounded', color: 'Color', flat: 'Flat',
  '3d': '3D', animated: 'Animated', lottie: 'Lottie', emoji: 'Emoji', brand: 'Brand', logo: 'Logos', pixel: 'Pixel', sketch: 'Sketch', classic: 'Classics',
};
const BASE = { ...STYLE_LABEL };
const SUFFIX = ['', 'Plus', 'Neo', 'Pro', 'Lite', 'Air', 'Max', 'Zen', 'Edge', 'Core', 'Pure', 'Bold', 'Soft', 'Prime', 'Nova', 'Peak', 'Wave', 'Spark', 'Orbit', 'Delta'];

const slugify = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export function detectSetStyle(prefix, info = {}, brand = false) {
  const t = `${prefix} ${info.name || ''}`.toLowerCase();
  if (brand) return /logo/.test(t) && !/brand/.test(t) ? 'logo' : 'brand';
  if (/duotone|two-?tone|bicolor/.test(t)) return 'duotone';
  if (/emoji|twemoji|noto|openmoji|emojione|fxemoji/.test(t)) return 'emoji';
  if (/pixel|8-?bit/.test(t)) return 'pixel';
  if (/hand|sketch|doodle|scribble/.test(t)) return 'sketch';
  if (/sharp/.test(t)) return 'sharp';
  if (/round/.test(t)) return 'rounded';
  if (/3d|isometric/.test(t)) return '3d';
  if (info.palette) return /flat/.test(t) ? 'flat' : 'color';
  if (/flat/.test(t)) return 'flat';
  if (/solid|fill|bold|black|glyph|mask|heavy/.test(t)) return 'solid';
  if (/outline|line|stroke|thin|light|linear|regular|hairline|\bo$|-o$/.test(t)) return 'line';
  return 'classic';
}
export const detectDim = (prefix, info = {}) => (/3d|isometric/i.test(`${prefix} ${info.name || ''}`) || prefix === 'fluent-emoji' ? '3d' : '2d');

let collections = null;
function loadCollections() {
  if (collections) return collections;
  let locate;
  try {
    locate = createRequire(import.meta.url)('@iconify/json').locate;
  } catch {
    try {
      locate = createRequire(new URL('../../../../../scripts/icons/package.json', import.meta.url))('@iconify/json').locate;
    } catch {
      return (collections = {});
    }
  }
  const root = path.dirname(path.dirname(locate('lucide')));
  collections = JSON.parse(fs.readFileSync(path.join(root, 'collections.json'), 'utf8'));
  return collections;
}

let registry = null;
function readRegistry() {
  if (registry) return registry;
  try { registry = JSON.parse(fs.readFileSync(REG_FILE, 'utf8')); } catch { registry = {}; }
  return registry;
}

/** Assign (once) a friendly public name to every Iconify set. Returns the registry. */
export function ensureRegistry(isBrand = defaultIsBrand) {
  const reg = readRegistry();
  const cols = loadCollections();
  const used = new Set(Object.values(reg).map((r) => r.slug));
  for (const c of Object.values(CURATED)) used.add(c.slug);
  const perStyle = {};
  for (const r of Object.values(reg)) perStyle[r.style] = Math.max(perStyle[r.style] || 0, r.n || 0);
  let dirty = false;
  for (const prefix of Object.keys(cols).sort()) {
    if (reg[prefix]) continue;
    dirty = true;
    const info = cols[prefix];
    if (CURATED[prefix]) { reg[prefix] = { ...CURATED[prefix], dim: '2d', n: 0 }; continue; }
    const style = detectSetStyle(prefix, info, isBrand(prefix, info));
    let n = perStyle[style] || 0;
    let slug;
    let name;
    do {
      const suf = SUFFIX[n] ?? `${n + 1}`;
      name = suf ? `${BASE[style]} ${suf}` : BASE[style];
      slug = slugify(name);
      n += 1;
    } while (used.has(slug));
    perStyle[style] = n;
    used.add(slug);
    reg[prefix] = { slug, name, style, dim: detectDim(prefix, info), n };
  }
  if (dirty) {
    fs.mkdirSync(path.dirname(REG_FILE), { recursive: true });
    fs.writeFileSync(REG_FILE, JSON.stringify(reg, null, 1));
  }
  return reg;
}

/** source iconify prefix -> { slug, name, style, dim } */
export function publicSet(prefix) {
  const reg = readRegistry();
  if (!reg[prefix]) ensureRegistry();
  const r = readRegistry()[prefix];
  if (r) return r;
  return { slug: slugify(`x-${prefix}`), name: prefix, style: 'classic', dim: '2d' };
}

/** accepts a source prefix OR an already-public slug */
export function publicSlug(v) {
  const reg = readRegistry();
  if (Object.values(reg).some((r) => r.slug === v) || Object.values(CURATED).some((c) => c.slug === v)) return v;
  return publicSet(v).slug;
}
