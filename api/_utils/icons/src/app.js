import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import compression from 'compression';
import { config } from './config.js';
import { initMongo } from './db/mongo.js';
import { initCatalogFromDisk } from './lib/catalog.js';
import { buildSnapshotFromMongo, loadSnapshotFromPool } from './lib/catalog-build.js';
import { buildCatalog } from './lib/catalog.js';
import apiRoutes from './routes/api.js';
import cdnRoutes from './routes/cdn.js';

const here = path.dirname(fileURLToPath(import.meta.url));
export const app = express();

app.set('trust proxy', 1);
app.disable('x-powered-by');
// CSP is left off because this server also serves the React app + a public CDN
app.use(helmet({ crossOriginResourcePolicy: false, contentSecurityPolicy: false }));
app.use(cors({ origin: config.corsOrigin === '*' ? '*' : config.corsOrigin.split(','), exposedHeaders: ['X-SX-Style'] }));
app.use(compression());

let booted = null;
let catalogErr = null;
export const getCatalogErr = () => catalogErr;
export const ready = () => (booted ||= initMongo().then(async () => {
  // in-memory search index: load the snapshot (fast); if it does not exist yet, build it from MongoDB once
  if (!initCatalogFromDisk()) {
    const fromPool = await loadSnapshotFromPool().catch((e) => { catalogErr = `pool: ${e.message}`; return null; });
    if (fromPool) { catalogErr = null; buildCatalog(fromPool); return; }
    console.log('No data/catalog.json.gz yet - building from MongoDB (run "npm run build:catalog" once to skip this)...');
    await buildSnapshotFromMongo().catch((e) => { catalogErr = `${catalogErr ? catalogErr + ' | ' : ''}build: ${e.message}`; console.warn('catalog build failed, using fallback search:', e.message); });
  }
}));
app.use(async (_req, _res, next) => {
  try { await ready(); next(); } catch (e) { next(e); }
});

// stiknex.js + stiknex.css (copied from packages/sx-icon via `npm run sync:cdn`)
app.use(express.static(path.join(here, '..', 'public'), { maxAge: '1h', setHeaders: (res) => res.set('Access-Control-Allow-Origin', '*') }));

app.use('/api', apiRoutes);
app.use('/', cdnRoutes);

// Serve the built React website too (single deploy). Optional.
const webDist = path.join(here, '..', '..', 'web', 'dist');
if (fs.existsSync(webDist)) {
  app.use(express.static(webDist, { maxAge: '1h' }));
  app.get('*', (_req, res) => res.sendFile(path.join(webDist, 'index.html')));
}

// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: 'Internal error', detail: String(err?.message || err) });
});
