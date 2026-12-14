import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import Blog from '../api/_models/Blog.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

dotenv.config({ path: path.join(rootDir, '.env') });
dotenv.config({ path: path.join(rootDir, '.env.local') });

const TARGET_SLUGS = [
  'virat-kohli-centuries-masterclass-part-1',
  'titans-vs-giants-masterclass-part-1',
  'springbok-rugby-masterclass-part-1',
  'seahawks-vs-commanders-masterclass-part-1',
  'ryan-rickelton-south-africa-cricket-rising-star',
  'panthers-vs-browns-history-and-matchup-guide',
  'jets-vs-lions-nfl-rivalry-history',
  'chargers-vs-bills-rivalry-analysis',
  'japao-x-equador-futebol-cultura',
  'wow-forever-patch-notes-masterclass-part-1',
  'daily-tea-drinking-and-heart-health-masterclass-part-1',
  'kencana-agri-subsidiary-fire-inquiry',
  'lodosa-toro-con-soga-guide',
  'kal-ka-mausam-weather-forecast-guide',
  'sverige-nordic-nexus-innovation-society-governance',
  'uses-of-crm-masterclass-part-1',
  'architecture-of-command-masterclass-taskmaster'
];

const isApply = process.argv.includes('--apply');

async function run() {
  const mongoUri = process.env.MONGODB_URI || process.env.MONGO_URI;
  if (!mongoUri) {
    console.error('Error: MONGODB_URI / MONGO_URI is not set in .env or .env.local.');
    process.exit(1);
  }

  await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 8000 });
  const dbName = mongoose.connection.name;
  const dbHost = mongoose.connection.host;
  console.log(`Connected to database: "${dbName}" on host: "${dbHost}"`);

  const docs = await Blog.find({ slug: { $in: TARGET_SLUGS } }).lean();
  const foundSlugs = new Set(docs.map((d) => d.slug));
  const missingSlugs = TARGET_SLUGS.filter((s) => !foundSlugs.has(s));

  console.log(`\nMatched ${docs.length} of ${TARGET_SLUGS.length} target slugs:`);
  for (const d of docs) {
    console.log(
      `- ${d.slug} | title="${d.title}" | noIndex=${Boolean(d.noIndex)} | published=${Boolean(d.published)}`
    );
  }

  if (docs.length !== TARGET_SLUGS.length) {
    console.error(`\nExpected ${TARGET_SLUGS.length} documents, found ${docs.length}.`);
    console.error(`Missing slugs: ${missingSlugs.join(', ')}`);
    await mongoose.disconnect();
    process.exit(1);
  }

  // Backup full matching documents before any write
  const backupDir = path.join(rootDir, 'backups');
  fs.mkdirSync(backupDir, { recursive: true });
  const backupPath = path.join(backupDir, 'blogs-noindex-backup.json');
  fs.writeFileSync(backupPath, JSON.stringify(docs, null, 2), 'utf8');
  console.log(`\nBackup written: ${backupPath} (${docs.length} documents)`);

  if (!isApply) {
    console.log('\nDRY RUN complete. No database writes were made. Re-run with --apply to set noIndex=true.');
    await mongoose.disconnect();
    return;
  }

  const result = await Blog.updateMany(
    { slug: { $in: TARGET_SLUGS } },
    { $set: { noIndex: true } }
  );
  console.log(`\nAPPLY complete: matchedCount=${result.matchedCount}, modifiedCount=${result.modifiedCount}`);
  await mongoose.disconnect();
}

run().catch(async (err) => {
  console.error('Script failed:', err.message);
  try { await mongoose.disconnect(); } catch (_) {}
  process.exit(1);
});
