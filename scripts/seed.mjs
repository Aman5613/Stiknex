/**
 * One-command data seeding for the Storage pool.
 *   npm run seed            run once now and exit
 *   (npm run dev starts this in the background automatically - set SEED=0 to disable)
 *
 * For every purpose that has a writable MongoDB node in Admin -> Storage and is not yet complete:
 *   classes -> publishes the generated class catalogue (seconds, offline)
 *   icons   -> ingests the allowed Iconify sets, then rebuilds the search snapshot   (first run needs internet, installs scripts/icons deps)
 *   fonts   -> downloads the open-licence font catalogue, then uploads it            (first run needs internet, installs scripts/fonts deps)
 * Everything is resumable: if a database fills up it stops with a clear message;
 * as soon as a new database or more space is added in Admin -> Storage, seedWatch auto-resumes.
 */
import 'dotenv/config';
import dns from 'node:dns';
if (process.platform === 'win32') { try { dns.setServers(['8.8.8.8', '1.1.1.1']); } catch { /* ignore */ } }
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as pool from '../api/_utils/storage/pool.js';
import { StorageJob } from '../api/_models/Storage.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const log = (m) => console.log(`[seed] ${m}`);
const run = (cmd, args, cwd = root) => new Promise((res) => {
  const isWinNpm = process.platform === 'win32' && cmd === 'npm';
  const p = spawn(isWinNpm ? 'npm.cmd' : cmd, args, { cwd, stdio: 'inherit', shell: isWinNpm });
  p.on('exit', (c) => res(c === 0));
  p.on('error', () => res(false));
});
const writableNodes = async (purpose) => (await pool.nodesFor(purpose, 'mongo')).filter((n) => n.status === 'active' && !n.readOnly && (!n.limitMB || (n.usedMB || 0) < n.limitMB));
const hasMongo = async (purpose) => (await writableNodes(purpose)).length > 0;
const state = { running: false, failed: new Set(), lastSig: '' };

async function poolSignature() {
  const all = await Promise.all(['classes', 'icons', 'fonts'].map((p) => writableNodes(p)));
  return all.flat().map((n) => `${n._id}:${n.limitMB || 0}:${n.readOnly ? 1 : 0}:${n.status}`).sort().join('|');
}

async function isJobDone(id) {
  try {
    const job = await StorageJob.findById(id).lean();
    return job?.state === 'done';
  } catch { return false; }
}

async function markJob(id, jobState, message = '') {
  try {
    await StorageJob.findByIdAndUpdate(
      id,
      { $set: { state: jobState, progress: jobState === 'done' ? 100 : 0, message, updatedAt: new Date() } },
      { upsert: true }
    );
  } catch { /* non-fatal */ }
}

export async function seedOnce() {
  if (state.running) return;
  state.running = true;
  try {
    pool.invalidate();
    const sig = await poolSignature();
    if (sig && sig !== state.lastSig) {
      if (state.lastSig && state.failed.size > 0) log('storage pool updated with new space - resuming seeding...');
      state.failed.clear();
      state.lastSig = sig;
    }

    if (await hasMongo('classes') && !(await pool.locate('classes', 'catalog:b00')) && !state.failed.has('classes')) {
      try { const { publishCatalog } = await import('./classes/publish.mjs'); await publishCatalog(log); } catch (e) { state.failed.add('classes'); log(`classes: ${e.message}`); }
    }

    if (await hasMongo('icons') && !(await isJobDone('seed:icons')) && !state.failed.has('icons')) {
      log('icons: installing ingest tools (if needed) and importing sets...');
      await markJob('seed:icons', 'running', 'Seeding icons');
      const ok = (fs.existsSync(path.join(root, 'scripts/icons/node_modules')) || await run('npm', ['i', '--no-audit', '--no-fund'], path.join(root, 'scripts/icons')))
        && await run(process.execPath, ['scripts/icons/ingest.js', '--all'])
        && await run(process.execPath, ['scripts/icons/build-catalog.js']);
      if (ok) await markJob('seed:icons', 'done', 'All icon sets seeded');
      else {
        state.failed.add('icons');
        await markJob('seed:icons', 'paused', 'Stopped (storage full or error); will auto-resume when new DB/space is added');
        log('icons: paused (will auto-resume when a new DB or space is added, or run "npm run seed").');
      }
    }

    if (await hasMongo('icons') && await isJobDone('seed:icons') && !(await isJobDone('seed:icons3d')) && !state.failed.has('icons3d')) {
      log('icons 3D & animated: downloading Fluent 3D + 3dicons (CC0) + Noto Animated Lottie...');
      await markJob('seed:icons3d', 'running', 'Seeding 3D & animated icons');
      const ok = await run(process.execPath, ['scripts/icons/fetch-3d.mjs', '--pack=fluent'])
        && await run(process.execPath, [
          'scripts/icons/ingest-folder.js',
          '--dir=.cache/3d-fluent', '--name=Fluent 3D', '--slug=fluent-3d', '--license=MIT',
          '--author=Microsoft', '--author-url=https://github.com/microsoft/fluentui-emoji',
          '--license-url=https://github.com/microsoft/fluentui-emoji/blob/main/LICENSE',
          '--style=3d', '--dim=3d', '--max-kb=160',
        ])
        && await run(process.execPath, ['scripts/icons/fetch-3d.mjs', '--pack=3dicons'])
        && await run(process.execPath, [
          'scripts/icons/ingest-folder.js',
          '--dir=.cache/3d-icons', '--name=3D Icons', '--slug=3dicons', '--license=CC0-1.0',
          '--author=Vijay Verma', '--author-url=https://github.com/realvjy/3dicons',
          '--style=3d', '--dim=3d', '--max-kb=240',
        ])
        && await run(process.execPath, ['scripts/icons/fetch-lottie.mjs'])
        && await run(process.execPath, [
          'scripts/icons/ingest-folder.js',
          '--dir=.cache/noto-lottie', '--type=lottie', '--name=Noto Animated', '--slug=noto-animated',
          '--license=Apache-2.0', '--author=Google', '--author-url=https://github.com/googlefonts/noto-emoji-animation',
          '--style=animated', '--dim=2d', '--max-kb=400',
        ])
        && await run(process.execPath, ['scripts/icons/build-catalog.js']);
      if (ok) await markJob('seed:icons3d', 'done', 'Fluent 3D, 3dicons & Noto Animated seeded');
      else {
        state.failed.add('icons3d');
        await markJob('seed:icons3d', 'paused', 'Stopped (storage full or error); will auto-resume when new DB/space is added');
        log('icons 3D: paused (will retry when storage changes or on the next "npm run seed").');
      }
    }

    if (await hasMongo('fonts') && !(await isJobDone('seed:fonts')) && !state.failed.has('fonts')) {
      const snap = path.join(root, 'api/_utils/fonts/data/fonts.json.gz');
      log('fonts: downloading/uploading open-licence catalogue...');
      await markJob('seed:fonts', 'running', 'Seeding fonts');
      const ok = (fs.existsSync(path.join(root, 'scripts/fonts/node_modules')) || await run('npm', ['i', '--no-audit', '--no-fund'], path.join(root, 'scripts/fonts')))
        && await run(process.execPath, ['scripts/fonts/fetch.mjs', '--all'])
        && await run(process.execPath, ['scripts/fonts/publish.mjs']);
      if (ok) await markJob('seed:fonts', 'done', 'All font families seeded');
      else {
        state.failed.add('fonts');
        await markJob('seed:fonts', 'paused', 'Stopped (storage full or error); will auto-resume when new DB/space is added');
        log(`fonts: paused. ${fs.existsSync(snap) ? '' : 'No snapshot yet. '}Will auto-resume when a new DB or space is added.`);
      }
    }
  } finally { state.running = false; }
}

/** background loop for `npm run dev`: picks up databases/space the admin adds later */
export function seedWatch(everyMs = 30_000) {
  const tick = () => seedOnce().catch((e) => log(e.message)).finally(() => setTimeout(tick, everyMs).unref?.());
  setTimeout(tick, 8000).unref?.();
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (!process.env.MONGODB_URI) { console.error('MONGODB_URI is not set in .env'); process.exit(1); }
  await seedOnce(); log('done'); process.exit(0);
}
