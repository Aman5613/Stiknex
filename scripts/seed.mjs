/**
 * One-command data seeding for the Storage pool.
 *   npm run seed            run once now and exit
 *   (npm run dev starts this in the background automatically - set SEED=0 to disable)
 *
 * For every purpose that has a writable MongoDB node in Admin -> Storage and no data yet:
 *   classes -> publishes the generated class catalogue (seconds, offline)
 *   icons   -> ingests the allowed Iconify sets, then rebuilds the search snapshot   (first run needs internet, installs scripts/icons deps)
 *   fonts   -> downloads the open-licence font catalogue, then uploads it            (first run needs internet, installs scripts/fonts deps)
 * Everything is resumable: if a database fills up it stops with a clear message; add a database in Admin -> Storage and run again.
 */
import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import * as pool from '../api/_utils/storage/pool.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const log = (m) => console.log(`[seed] ${m}`);
const run = (cmd, args, cwd = root) => new Promise((res) => { const p = spawn(cmd, args, { cwd, stdio: 'inherit', shell: process.platform === 'win32' }); p.on('exit', (c) => res(c === 0)); p.on('error', () => res(false)); });
const hasMongo = async (purpose) => (await pool.nodesFor(purpose, 'mongo')).some((n) => n.status === 'active' && !n.readOnly);
const state = { running: false, failed: new Set() };

export async function seedOnce() {
  if (state.running) return; state.running = true;
  try {
    pool.invalidate();
    if (await hasMongo('classes') && !(await pool.locate('classes', 'catalog:b00')) && !state.failed.has('classes')) {
      try { const { publishCatalog } = await import('./classes/publish.mjs'); await publishCatalog(log); } catch (e) { state.failed.add('classes'); log(`classes: ${e.message}`); }
    }
    if (await hasMongo('icons') && !(await pool.units('icons')).length && !state.failed.has('icons')) {
      log('icons: first fill - installing ingest tools (one time) and importing sets...');
      const ok = (fs.existsSync(path.join(root, 'scripts/icons/node_modules')) || await run('npm', ['i', '--no-audit', '--no-fund'], path.join(root, 'scripts/icons'))) && await run(process.execPath, ['scripts/icons/ingest.js']) && await run(process.execPath, ['scripts/icons/build-catalog.js']);
      if (!ok) { state.failed.add('icons'); log('icons: stopped (see messages above). Fix and run "npm run seed" again.'); }
    }
    if (await hasMongo('fonts') && !state.failed.has('fonts')) {
      const snap = path.join(root, 'api/_utils/fonts/data/fonts.json.gz'); const have = (await pool.units('fonts')).length;
      if (!have) {
        log('fonts: first fill - downloading the open-licence catalogue (one time, large)...');
        const ok = (fs.existsSync(path.join(root, 'scripts/fonts/node_modules')) || await run('npm', ['i', '--no-audit', '--no-fund'], path.join(root, 'scripts/fonts'))) && await run(process.execPath, ['scripts/fonts/fetch.mjs', '--all']) && await run(process.execPath, ['scripts/fonts/publish.mjs']);
        if (!ok) { state.failed.add('fonts'); log(`fonts: stopped. ${fs.existsSync(snap) ? '' : 'No snapshot yet. '}Run "npm run seed" again after fixing.`); }
      }
    }
  } finally { state.running = false; }
}

/** background loop for `npm run dev`: picks up databases the admin adds later */
export function seedWatch(everyMs = 30_000) {
  const tick = () => seedOnce().catch((e) => log(e.message)).finally(() => setTimeout(tick, everyMs).unref?.());
  setTimeout(tick, 8000).unref?.();
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (!process.env.MONGODB_URI) { console.error('MONGODB_URI is not set in .env'); process.exit(1); }
  await seedOnce(); log('done'); process.exit(0);
}
