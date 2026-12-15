/**
 * Downloads the free, open-source 3D icon pack "Fluent Emoji 3D" (Microsoft, MIT licence, ~3,100 icons incl. skin tones)
 * and writes every icon as a small SVG file (the PNG is embedded as a data URI) into .cache/3d-fluent,
 * ready for `ingest-folder.js`. Resumable: files that already exist are skipped.
 *
 *   node scripts/icons/fetch-3d.mjs                 # everything
 *   node scripts/icons/fetch-3d.mjs --limit=50      # quick test
 *   node scripts/icons/fetch-3d.mjs --out=.cache/x  # other folder
 *
 * Needs internet. Set GITHUB_TOKEN to avoid GitHub API rate limits (GitHub Actions provides it automatically).
 * Optional: `npm i sharp` converts the PNGs to WebP first (about 3x smaller database).
 * Next step (done for you by `npm run icons:3d`): ingest-folder.js --style=3d --dim=3d, then build:catalog.
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const PACKS = {
  fluent: { repo: 'microsoft/fluentui-emoji', branch: 'main', out: '.cache/3d-fluent', match: (p) => /^assets\/.+\/3D\/[^/]+\.png$/i.test(p) },
  '3dicons': { repo: 'realvjy/3dicons', branch: 'main', out: '.cache/3d-icons', match: (p) => /\.png$/i.test(p) && !/preview|banner|thumb/i.test(p) },
};
const arg = (k, d = '') => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) || d;
const PACK = PACKS[arg('pack', 'fluent')] || PACKS.fluent;
const REPO = PACK.repo;
const BRANCH = PACK.branch;
const OUT = path.resolve(arg('out', PACK.out));
const LIMIT = Number(arg('limit', 0)) || Infinity;
const CONCURRENCY = Number(arg('jobs', 8)) || 8;

const headers = { 'User-Agent': 'stiknex-icons-ingest', Accept: 'application/vnd.github+json', ...(process.env.GITHUB_TOKEN ? { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {}) };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function get(url, opts = {}, tries = 4) {
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url, { headers, ...opts });
      if (r.ok) return r;
      if (r.status === 403 || r.status === 429) await sleep(2000 * (i + 1));
      else if (r.status === 404) throw Object.assign(new Error(`404 ${url}`), { notFound: true });
      else await sleep(500 * (i + 1));
    } catch (e) { if (e.notFound || i === tries - 1) throw e; await sleep(500 * (i + 1)); }
  }
  throw new Error(`failed ${url}`);
}
const json = async (url) => (await get(url)).json();

/** "assets/Waving hand/Light/3D/waving_hand_3d_light.png" -> { name: "waving-hand-light" } */
export function iconNameFromPath(p) {
  const file = p.split('/').pop().replace(/\.png$/i, '');
  const n = file.toLowerCase().replace(/_3d(?=_|$)/, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return n || null;
}
export const is3dPng = (p) => PACK.match(p);

export function wrapPng(buf, mime = 'image/png', size = 256) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}"><image width="${size}" height="${size}" href="data:${mime};base64,${buf.toString('base64')}"/></svg>`;
}

async function listPaths() {
  const top = await json(`https://api.github.com/repos/${REPO}/git/trees/${BRANCH}?recursive=1`);
  if (!top.truncated) return top.tree.filter((t) => t.type === 'blob' && is3dPng(t.path)).map((t) => t.path);
  console.log('repo listing truncated - walking assets/ folder by folder (slower)');
  const root = await json(`https://api.github.com/repos/${REPO}/git/trees/${BRANCH}`);
  const assets = root.tree.find((t) => t.path === 'assets');
  const dirs = (await json(`https://api.github.com/repos/${REPO}/git/trees/${assets.sha}`)).tree.filter((t) => t.type === 'tree');
  const out = []; let next = 0;
  await Promise.all(Array.from({ length: 6 }, async () => {
    while (next < dirs.length) {
      const d = dirs[next++];
      try { const t = await json(`https://api.github.com/repos/${REPO}/git/trees/${d.sha}?recursive=1`); for (const f of t.tree) if (f.type === 'blob') { const p = `assets/${d.path}/${f.path}`; if (is3dPng(p)) out.push(p); } }
      catch (e) { console.warn(`! ${d.path}: ${e.message}`); }
    }
  }));
  return out;
}

async function main() {
  let sharp = null; try { sharp = (await import('sharp')).default; console.log('sharp found: converting to WebP'); } catch { console.log('sharp not installed: keeping PNG (npm i sharp for ~3x smaller)'); }
  fs.mkdirSync(OUT, { recursive: true });
  const paths = (await listPaths()).sort().slice(0, LIMIT);
  console.log(`${paths.length} 3D icons found`);
  const used = new Set(); const jobs = [];
  for (const p of paths) { let n = iconNameFromPath(p); if (!n) continue; if (used.has(n)) n = `${n}-${used.size}`; used.add(n); jobs.push({ p, n }); }
  let done = 0, skipped = 0, failed = 0, next = 0;
  await Promise.all(Array.from({ length: CONCURRENCY }, async () => {
    while (next < jobs.length) {
      const { p, n } = jobs[next++]; const file = path.join(OUT, `${n}.svg`);
      if (fs.existsSync(file)) { skipped++; continue; }
      try {
        const url = `https://raw.githubusercontent.com/${REPO}/${BRANCH}/${p.split('/').map(encodeURIComponent).join('/')}`;
        let buf = Buffer.from(await (await get(url, { headers: { 'User-Agent': headers['User-Agent'] } })).arrayBuffer()); let mime = 'image/png';
        if (sharp) { buf = await sharp(buf).resize(256, 256, { fit: 'inside' }).webp({ quality: 85, effort: 4 }).toBuffer(); mime = 'image/webp'; }
        fs.writeFileSync(file, wrapPng(buf, mime)); done++;
        if (done % 200 === 0) console.log(`  ${done}/${jobs.length - skipped}`);
      } catch (e) { failed++; console.warn(`! ${p}: ${e.message}`); }
    }
  }));
  console.log(`done: ${done} new, ${skipped} already there, ${failed} failed -> ${OUT}`);
  if (failed && !done && !skipped) process.exit(1);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main().catch((e) => { console.error(e.message); process.exit(1); });
