/**
 * Downloads Google Noto Animated Emoji Lottie JSONs (Apache-2.0) into .cache/noto-lottie,
 * ready for `ingest-folder.js --type=lottie`. Resumable: skips existing files.
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const API_URL = 'https://googlefonts.github.io/noto-emoji-animation/data/api.json';
const arg = (k, d = '') => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) || d;
const OUT = path.resolve(arg('out', '.cache/noto-lottie'));
const LIMIT = Number(arg('limit', 0)) || Infinity;
const CONCURRENCY = Number(arg('jobs', 12)) || 12;
const headers = { 'User-Agent': 'stiknex-icons-ingest' };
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
  const data = await (await get(API_URL)).json();
  const icons = (data.icons || []).slice(0, LIMIT);
  console.log(`${icons.length} Noto animated Lottie files found`);
  const seen = new Set();
  let done = 0, skipped = 0, failed = 0, next = 0;
  await Promise.all(Array.from({ length: CONCURRENCY }, async () => {
    while (next < icons.length) {
      const it = icons[next++];
      const rawTag = (it.tags?.[0] || it.name || it.codepoint).replace(/[:_]+/g, '-');
      let name = rawTag.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || `emoji-${it.codepoint}`;
      if (seen.has(name)) name = `${name}-${it.codepoint}`;
      seen.add(name);
      const file = path.join(OUT, `${name}.json`);
      if (fs.existsSync(file)) { skipped++; continue; }
      try {
        const url = `https://fonts.gstatic.com/s/e/notoemoji/latest/${it.codepoint}/lottie.json`;
        const txt = await (await get(url)).text();
        fs.writeFileSync(file, txt); done++;
      } catch { failed++; }
    }
  }));
  console.log(`done: ${done} new, ${skipped} skipped, ${failed} failed -> ${OUT}`);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main().catch((e) => { console.error(e.message); process.exit(1); });
