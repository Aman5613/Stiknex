/** node scripts/fonts/takedown.mjs --family=some-font --reason="owner request"  ; then run publish.mjs (removes it from DB + snapshot + blocks re-ingest) */
import fs from 'node:fs';
import path from 'node:path';
import { DATA_DIR, argv, readJson } from './common.mjs';
if (!argv.family) { console.error('usage: --family=<slug> --reason="..."'); process.exit(1); }
const p = path.join(DATA_DIR, 'blocklist.json');
const list = readJson(p, []);
if (!list.some((b) => b.slug === argv.family)) list.push({ slug: argv.family, reason: argv.reason || '', at: new Date().toISOString() });
fs.mkdirSync(DATA_DIR, { recursive: true }); fs.writeFileSync(p, JSON.stringify(list, null, 1));
fs.rmSync(path.join(DATA_DIR, 'families', argv.family), { recursive: true, force: true });
console.log(`blocked "${argv.family}". Now run: node scripts/fonts/publish.mjs`);
