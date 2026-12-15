// Vite plugin for stiknex-fonts: finds every font class (sx-inter-700 ...) in your source and puts only those @font-face rules in your CSS.
//   vite.config.js:  import sxFonts from 'stiknex-fonts/vite';  plugins: [react(), sxFonts()]            // fonts load from the CDN
//                    plugins: [react(), sxFonts({ selfHost: true })]                                 // woff2 files are copied into your own project
//   index.css:       @import "stiknex-fonts";
import fs from 'node:fs';
import path from 'node:path';

const EXT = /\.(jsx?|tsx?|vue|svelte|astro|html?|php|blade\.php|erb|ejs|hbs|twig|mdx?|cshtml|jsp|py|java|cs|css)$/i;
const SKIP = new Set(['node_modules', '.git', 'dist', 'build', '.next', '.nuxt', '.cache', '.vite']);
const IMPORT_RE = /@import\s+(?:url\()?\s*["'](?:stiknex-fonts|sx-fonts)(?:\/stiknex-fonts\.css)?["']\s*\)?\s*;?/;
export const CLASS_RE = /(?<![\w-])(sx-[a-z0-9]+(?:-[a-z0-9]+)*-[1-9]00(?:-italic)?)(?![\w-])/g;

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

/** All font-class candidates used in a source tree (unknown ones are simply ignored by the CDN). */
export function findFontClasses(root, extraDirs = []) {
  const files = [];
  walk(root, files);
  for (const d of extraDirs) walk(path.resolve(root, d), files);
  const set = new Set();
  for (const f of files) {
    let t = '';
    try { if (fs.statSync(f).size > 2_000_000) continue; t = fs.readFileSync(f, 'utf8'); } catch { continue; }
    for (const m of t.matchAll(CLASS_RE)) set.add(m[1].toLowerCase());
  }
  return [...set].sort();
}

export default function sxFonts(opts = {}) {
  const cdn = String(opts.cdn || process.env.SX_FONTS_CDN || 'https://stiknex.site/font-api').replace(/\/$/, '');
  const selfHost = !!opts.selfHost;
  const outDir = opts.outDir || 'public/fonts/sx-fonts';
  const publicPath = String(opts.publicPath || '/fonts/sx-fonts').replace(/\/$/, '');
  let root = process.cwd();
  let cacheFile = '';
  let built = null;

  async function build(log) {
    if (built) return built;
    const classes = [...new Set([...(opts.include || []), ...findFontClasses(root, opts.dirs || [])])];
    let cache = {};
    try { cache = JSON.parse(fs.readFileSync(cacheFile, 'utf8')); } catch { /* first run */ }
    const key = `${cdn}|${selfHost}|${classes.join(',')}`;
    let css = cache[key];
    if (!css && classes.length) {
      try {
        const parts = [];
        for (let i = 0; i < classes.length; i += 100) {
          const r = await fetch(`${cdn}/css?c=${classes.slice(i, i + 100).join(',')}`);
          if (!r.ok) throw new Error(`CDN ${r.status}`);
          parts.push(await r.text());
        }
        css = parts.join('\n');
        // woff2 URLs in the CSS are relative to the CDN host when it serves them
        const origin = new URL(cdn).origin;
        css = css.replace(/url\((\/[^)]+)\)/g, (_, p) => `url(${origin}${p})`);
        if (selfHost) {
          const dir = path.resolve(root, outDir);
          const urls = [...new Set([...css.matchAll(/url\(([^)]+\.woff2)\)/g)].map((m) => m[1]))];
          for (const u of urls) {
            const rel = u.split('/f/')[1];
            if (!rel) continue;
            const dest = path.join(dir, rel);
            if (!fs.existsSync(dest)) {
              const r = await fetch(u);
              if (!r.ok) throw new Error(`font ${r.status}`);
              fs.mkdirSync(path.dirname(dest), { recursive: true });
              fs.writeFileSync(dest, Buffer.from(await r.arrayBuffer()));
            }
            css = css.split(`url(${u})`).join(`url(${publicPath}/${rel})`);
          }
        }
        cache[key] = css;
        try { fs.mkdirSync(path.dirname(cacheFile), { recursive: true }); fs.writeFileSync(cacheFile, JSON.stringify(cache)); } catch { /* read-only fs */ }
      } catch (e) { log?.(`[sx-fonts] could not reach ${cdn} (${e.message}) - the runtime loader will still try in the browser`); css = ''; }
    }
    built = `/* sx-fonts: ${classes.length} font class candidate(s) found in your source${selfHost ? ' (self-hosted)' : ''} */\n${css || ''}\n`;
    return built;
  }

  return {
    name: 'sx-fonts',
    enforce: 'pre',
    configResolved(c) { root = c.root; cacheFile = path.join(c.cacheDir || path.join(root, 'node_modules', '.vite'), 'sx-fonts.json'); },
    buildStart() { built = null; },
    async transform(code, id) {
      if (!/\.(css|scss|sass|less|styl|pcss)(\?|$)/.test(id) || !IMPORT_RE.test(code)) return null;
      const css = await build((m) => this.warn(m));
      return { code: `${code.replace(IMPORT_RE, '@import "stiknex-fonts/stiknex-fonts.css";')}\n${css}`, map: null };
    },
  };
}
