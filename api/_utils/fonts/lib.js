// Stiknex Fonts - catalog (in-memory snapshot), class-name parsing and CSS builder. No database needed for any of this.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
export const SNAPSHOT = path.join(here, 'data', 'fonts.json.gz');

let C = null;
export function setCatalog(snap) {
  const families = snap.families || [];
  C = { builtAt: snap.builtAt || 0, families, by: new Map(families.map((f) => [f.s, f])), slugs: families.map((f) => f.s).sort((a, b) => b.length - a.length) };
  return C;
}
export function loadCatalog() {
  if (C) return C;
  try { return setCatalog(JSON.parse(zlib.gunzipSync(fs.readFileSync(SNAPSHOT)).toString('utf8'))); } catch { return setCatalog({ families: [] }); }
}

const STACK = { 'sans-serif': 'system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif', serif: 'Georgia,"Times New Roman",serif', monospace: 'ui-monospace,SFMono-Regular,Menlo,Consolas,monospace', display: 'system-ui,sans-serif', handwriting: 'cursive' };

/** "sx-open-sans-700" | "sx-inter-400-italic"  ->  { slug:'open-sans', weight:700, italic:false } (null if not a font class) */
export function parseClass(cls, cat = loadCatalog()) {
  const m = /^sx-([a-z0-9-]+?)-([1-9]00)(-italic)?$/.exec(String(cls));
  if (!m) return null;
  const slug = m[1];
  if (!cat.by.has(slug)) return null;
  return { slug, weight: +m[2], italic: !!m[3], cls: String(cls) };
}

const nearest = (list, w) => list.reduce((a, b) => (Math.abs(b - w) < Math.abs(a - w) || (Math.abs(b - w) === Math.abs(a - w) && b < a) ? b : a));

export function buildCss(classes, { base = '/font-api' } = {}) {
  const cat = loadCatalog();
  const faces = new Set();
  const rules = [];
  const seen = new Set();
  for (const raw of classes.slice(0, 300)) {
    const p = parseClass(raw, cat);
    if (!p || seen.has(p.cls)) continue;
    seen.add(p.cls);
    const f = cat.by.get(p.slug);
    const style = p.italic && f.st.includes('italic') ? 'italic' : 'normal';
    const w = nearest(f.w, p.weight);
    for (const [subset, weight, st] of f.f) {
      if (weight !== w || st !== style) continue;
      const key = `${p.slug}|${w}|${style}|${subset}`;
      if (faces.has(key)) continue;
      faces.add(key);
      const ur = f.r?.[subset] ? `unicode-range:${f.r[subset]};` : '';
      rules.push(`@font-face{font-family:"${f.n}";font-style:${style};font-weight:${w};font-display:swap;src:url(${base}/f/${p.slug}/${subset}-${w}-${style}.woff2) format("woff2");${ur}}`);
    }
    rules.push(`.${p.cls}{font-family:"${f.n}",${STACK[f.c] || STACK['sans-serif']};font-weight:${w};font-style:${style}}`);
  }
  return `/* Stiknex Fonts - ${seen.size} class(es). Fonts keep their original licences: https://stiknex.site/fonts/licenses */\n${rules.join('\n')}\n`;
}

const LANGS = { devanagari: 'hindi', 'latin-ext': 'latin-ext', latin: 'latin', cyrillic: 'cyrillic', greek: 'greek', vietnamese: 'vietnamese' };
export function searchFamilies({ q = '', cat = '', lang = '', lic = '', page = 1, limit = 60 } = {}) {
  const c = loadCatalog();
  const t = String(q).toLowerCase().trim().replace(/[^a-z0-9 -]/g, '');
  let list = c.families.filter((f) => (!cat || f.c === cat) && (!lang || f.sub.some((s) => s === lang || LANGS[s] === lang)) && (!lic || f.l === lic));
  if (t) {
    const slugT = t.replace(/\s+/g, '-');
    const score = (f) => (f.s === slugT ? 0 : f.s.startsWith(slugT) ? 1 : f.n.toLowerCase().includes(t) ? 2 : f.c === t ? 3 : 9);
    list = list.map((f) => [score(f), f]).filter(([s]) => s < 9).sort((a, b) => a[0] - b[0] || a[1].n.localeCompare(b[1].n)).map(([, f]) => f);
  }
  const total = list.length;
  const lim = Math.min(200, Math.max(1, Number(limit) || 60));
  const items = list.slice((Math.max(1, Number(page) || 1) - 1) * lim, (Math.max(1, Number(page) || 1)) * lim).map(compact);
  return { total, page: Number(page) || 1, limit: lim, items };
}
export const compact = (f) => ({ slug: f.s, name: f.n, category: f.c, license: f.l, author: f.by, weights: f.w, styles: f.st, subsets: f.sub, classes: f.w.map((w) => `sx-${f.s}-${w}`) });
export const facets = () => {
  const c = loadCatalog(); const cats = {}; const langs = {}; const lics = {};
  for (const f of c.families) { cats[f.c] = (cats[f.c] || 0) + 1; lics[f.l] = (lics[f.l] || 0) + 1; for (const s of f.sub) langs[s] = (langs[s] || 0) + 1; }
  return { total: c.families.length, categories: cats, subsets: langs, licenses: lics };
};
