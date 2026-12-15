/**
 * Downloads Google Noto Animated Emoji Lottie JSONs (Apache-2.0) into .cache/noto-lottie,
 * ready for `ingest-folder.js --type=lottie`. Resumable: skips existing files.
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const REPO = 'googlefonts/noto-emoji-animation';
const BRANCH = 'main';
const arg = (k, d = '') => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) || d;
const OUT = path.resolve(arg('out', '.cache/noto-lottie'));
const LIMIT = Number(arg('limit', 0)) || Infinity;
const CONCURRENCY = Number(arg('jobs', 8)) || 8;
const headers = { 'User-Agent': 'stiknex-icons-ingest', Accept: 'application/vnd.github+json', ...(process.env.GITHUB_TOKEN ? { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {}) };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function get(url, tries = 4) {
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url, { headers });
      if (r.ok) return r;
      if (r.status === 403 || r.status === 429) await sleep(2000 * (i + 1));
      else if (r.status === 404) throw Object.assign(new Error(`404 ${url}`), { notFound: true });
      else await sleep(500 * (i + 1));
    } catch (e) { if (e.notFound || i === tries - 1) throw e; await sleep(500 * (i + 1)); }
  }
  throw new Error(`failed ${url}`);
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const top = await (await get(`https://api.github.com/repos/${REPO}/git/trees/${BRANCH}?recursive=1`)).json();
  const paths = top.tree.filter((t) => t.type === 'blob' && /\.json$/i.test(t.path) && /lottie/i.test(t.path)).map((t) => t.path).slice(0, LIMIT);
  console.log(`${paths.length} Noto animated Lottie files found`);
  let done = 0, skipped = 0, failed = 0, next = 0;
  await Promise.all(Array.from({ length: CONCURRENCY }, async () => {
    while (next < paths.length) {
      const p = paths[next++];
      const name = path.basename(p, '.json').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      const file = path.join(OUT, `${name || 'emoji-' + next}.json`);
      if (fs.existsSync(file)) { skipped++; continue; }
      try {
        const url = `https://raw.githubusercontent.com/${REPO}/${BRANCH}/${p.split('/').map(encodeURIComponent).join('/')}`;
        const txt = await (await get(url)).text();
        fs.writeFileSync(file, txt); done++;
      } catch { failed++; }
    }
  }));
  console.log(`done: ${done} new, ${skipped} skipped, ${failed} failed -> ${OUT}`);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main().catch((e) => { console.error(e.message); process.exit(1); });
