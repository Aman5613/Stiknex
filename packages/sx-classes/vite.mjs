// Vite plugin for sx-classes: scans your source for class names and puts CSS for exactly those classes where you write
//   @import "sx-classes";
// Works offline (the engine runs inside Vite), supports dev-server HMR, and `include` / `dirs` options.
//   vite.config.js:  import sxClasses from 'sx-classes/vite';  export default { plugins: [sxClasses()] };
import fs from 'node:fs';
import path from 'node:path';
import { generate, extractCandidates, parse } from './engine.mjs';

const EXT = /\.(jsx?|tsx?|vue|svelte|astro|html?|php|blade\.php|erb|ejs|hbs|twig|mdx?|cshtml|jsp|py|java|cs|rb|go|dart)$/i;
const SKIP = new Set(['node_modules', '.git', 'dist', 'build', '.next', '.nuxt', '.cache', '.vite', 'vendor']);
const IMPORT_RE = /@import\s+(?:url\()?\s*["'](?:stiknex-classes|sx-classes)(?:\/sx-classes\.css)?["']\s*\)?\s*;?/;

function walk(dir, out, depth = 0) {
  if (depth > 12) return;
  let list = []; try { list = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
  for (const e of list) { if (SKIP.has(e.name)) continue; const p = path.join(dir, e.name); if (e.isDirectory()) walk(p, out, depth + 1); else if (EXT.test(e.name)) out.push(p); }
}
/** Every valid sx-classes class used in a folder. */
export function findClasses(root, extraDirs = []) {
  const files = []; walk(root, files); for (const d of extraDirs) walk(path.resolve(root, d), files);
  const set = new Set();
  for (const f of files) { let t = ''; try { if (fs.statSync(f).size > 2_000_000) continue; t = fs.readFileSync(f, 'utf8'); } catch { continue; } for (const c of extractCandidates(t)) if (parse(c)) set.add(c); }
  return set;
}

export default function sxClasses(opts = {}) {
  let root = process.cwd(); let used = null; let css = ''; let server = null;
  const rebuild = () => { used ||= findClasses(root, opts.dirs || []); for (const c of opts.include || []) used.add(c); css = generate(used, { preflight: opts.preflight !== false }); };
  return {
    name: 'sx-classes',
    enforce: 'pre',
    configResolved(c) { root = c.root || root; },
    buildStart() { used = null; rebuild(); },
    configureServer(s) { server = s; },
    transform(code, id) {
      if (!/\.(css|scss|sass|less|pcss|postcss)(\?|$)/.test(id) || !IMPORT_RE.test(code)) return null;
      if (!used) rebuild();
      return { code: code.replace(IMPORT_RE, css), map: null };
    },
    handleHotUpdate(ctx) { // a changed source file may use new classes -> regenerate and reload the CSS importers
      if (!EXT.test(ctx.file) || !used) return;
      let add = false; for (const c of extractCandidates(ctx.read ? fs.readFileSync(ctx.file, 'utf8') : '')) if (!used.has(c) && parse(c)) { used.add(c); add = true; }
      if (!add) return;
      rebuild();
      const mods = [...server.moduleGraph.urlToModuleMap.values()].filter((m) => /\.(css|scss|sass|less|pcss)(\?|$)/.test(m.url));
      mods.forEach((m) => server.moduleGraph.invalidateModule(m));
      return [...ctx.modules, ...mods];
    },
  };
}
