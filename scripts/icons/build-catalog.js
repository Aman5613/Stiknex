/** MongoDB -> data/catalog.json.gz (the in-memory search index).  npm run build:catalog   (run after every ingest / takedown) */
import 'dotenv/config';
import { initMongo } from '../../api/_utils/icons/src/db/mongo.js';
import { buildSnapshotFromMongo } from '../../api/_utils/icons/src/lib/catalog-build.js';

await initMongo();
const t0 = Date.now();
const s = await buildSnapshotFromMongo({ save: true });
console.log(`Catalog: ${s.names.length} icons, ${s.sets.length} sets, ${s.cats.length} categories -> server/data/catalog.json.gz (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
process.exit(0);
