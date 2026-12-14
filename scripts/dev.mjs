// `npm run dev`: frontend + API (Vite serves /api/* in-process, same handlers Vercel runs) + background seeding of the storage pool.
import 'dotenv/config';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const viteBin = path.join(path.dirname(require.resolve('vite/package.json')), 'bin', 'vite.js');
const child = spawn(process.execPath, [viteBin, ...process.argv.slice(2)], { stdio: 'inherit' });
child.on('exit', (c) => process.exit(c ?? 0));
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => child.kill(s));
if (process.env.SEED !== '0' && process.env.MONGODB_URI) {
  const { seedWatch } = await import('./seed.mjs');
  seedWatch();
  console.log('[seed] watching the storage pool: databases you add in Admin -> Storage are filled automatically (SEED=0 disables).');
} else if (!process.env.MONGODB_URI) console.log('[dev] MONGODB_URI is not set in .env - API features that need the database will not work.');
