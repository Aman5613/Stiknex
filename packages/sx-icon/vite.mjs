// Vite plugin: zero-runtime icons. Finds every `sx-<name>` class used in your source and inlines only those icons
// into your CSS at build time (fetched once from the CDN, then cached in node_modules/.cache => works offline afterwards).
//
//   vite.config.js:  import stiknexIcons from 'stiknex-icon/vite';  plugins: [react(), stiknexIcons()]
//   index.css:       @import "stiknex-icon";
import fs from 'node:fs';
import path from 'node:path';

const RESERVED = /^(sm|lg|xl|2x|3x|spin|flip-h|flip-v)$|^(anim|rotate|flip|bg|ring)-/;
const EXT = /\.(jsx?|tsx?|vue|svelte|astro|html?|php|blade\.php|erb|ejs|hbs|twig|mdx?|cshtml|jsp|py|java|cs)$/i;
const SKIP = new Set(['node_modules', '.git', 'dist', 'build', '.next', '.nuxt', '.cache', '.vite']);
const IMPORT_RE = /@import\s+(?:url\()?\s*["'](?:stiknex-icon|sx-icon)(?:\/stiknex\.css)?["']\s*\)?\s*;?/;

function walk(dir, out, depth = 0) {
  if (depth > 12) return;
  let list = [];
  try { list = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
  for (const e of list) {
    if (SKIP.has(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out, depth + 1);
    else if (EXT.test(e.name)) out.push(p);
  }
}

export function findIconNames(root, extraDirs = []) {
  const files = [];
  walk(root, files);
  for (const d of extraDirs) walk(path.resolve(root, d), files);
  const names = new Set();
  const re = /(?<![\w-])sx-([a-z0-9]+(?:[a-z0-9._-]*[a-z0-9])?)(?![\w-]*\()/gi;
  for (const f of files) {
    let t = '';
    try { if (fs.statSync(f).size > 2_000_000) continue; t = fs.readFileSync(f, 'utf8'); } catch { continue; }
    for (const m of t.matchAll(re)) {
      const n = m[1].toLowerCase();
      if (!RESERVED.test(n) && n !== 'icon' && !/-[1-9]00(-italic)?$/.test(n)) names.add(n);
    }
  }
  return [...names].sort();
}

export default function stiknexIcons(opts = {}) {
  const cdn = String(opts.cdn || process.env.STIKNEX_CDN || 'https://stiknex.site/icon-api').replace(/\/$/, '');
  let root = process.cwd();
  let cacheFile = '';
  let built = null;

  async function build(log) {
    if (built) return built;
    const names = [...new Set([...(opts.include || []), ...findIconNames(root, opts.dirs || [])])];
    let cache = {};
    try { cache = JSON.parse(fs.readFileSync(cacheFile, 'utf8')); } catch { /* first run */ }
    const missing = names.filter((n) => !(n in cache));
    for (let i = 0; i < missing.length; i += 150) {
      const chunk = missing.slice(i, i + 150);
      try {
        const r = await fetch(`${cdn}/css/bundle.css?icons=${chunk.join(',')}`);
        if (!r.ok) throw new Error(`CDN ${r.status}`);
        const css = await r.text();
        // one rule per line; remember which names were found so unknown classes are not re-requested every build
        for (const n of chunk) cache[n] = css.split('\n').filter((l) => l.includes(`.sx-${n}`) || l.includes(`-${n}{`) || l.includes(`-${n},`)).join('\n');
      } catch (e) { log?.(`[sx-icon] could not reach ${cdn} (${e.message}) - using cache${missing.length ? ', runtime loader still works' : ''}`); break; }
    }
    try { fs.mkdirSync(path.dirname(cacheFile), { recursive: true }); fs.writeFileSync(cacheFile, JSON.stringify(cache)); } catch { /* read-only fs */ }
    const rules = new Set();
    for (const n of names) if (cache[n]) cache[n].split('\n').filter(Boolean).forEach((l) => rules.add(l));
    built = `/* sx-icon: ${names.length} icon class(es) found in your source */\n${[...rules].join('\n')}\n`;
    return built;
  }

  return {
    name: 'sx-icon',
    enforce: 'pre',
    configResolved(c) { root = c.root; cacheFile = path.join(c.cacheDir || path.join(root, 'node_modules', '.vite'), 'sx-icon.json'); },
    buildStart() { built = null; },
    async transform(code, id) {
      if (!/\.(css|scss|sass|less|styl|pcss)(\?|$)/.test(id) || !IMPORT_RE.test(code)) return null;
      const css = await build((m) => this.warn(m));
      return { code: `${code.replace(IMPORT_RE, '@import "stiknex-icon/stiknex.css";')}\n${css}`, map: null };
    },
  };
}
