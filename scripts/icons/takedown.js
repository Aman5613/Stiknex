/**
 * Remove an icon or a whole set everywhere (Mongo, Vector, Redis, Cloudflare) and block re-ingest.
 *
 *   npm run takedown -- icon line:home --reason="owner request" --requester="name@company.com"
 *   npm run takedown -- set  some-prefix --reason="licence issue"
 *   npm run takedown -- restore icon line:home     (removes the block; run ingest again to re-add)
 *   npm run takedown -- list
 */
import { config } from '../../api/_utils/icons/src/config.js';
import { db, initMongo } from '../../api/_utils/icons/src/db/mongo.js';
import { vec } from '../../api/_utils/icons/src/db/vector.js';
import { cache } from '../../api/_utils/icons/src/db/redis.js';
import { buildSnapshotFromMongo } from '../../api/_utils/icons/src/lib/catalog-build.js';

const [cmd, a, b] = process.argv.slice(2).filter((x) => !x.startsWith('--'));
const flag = (k) => process.argv.find((x) => x.startsWith(`--${k}=`))?.slice(k.length + 3) || '';

await initMongo();

async function purgeCloudflare() {
  const { zoneId, token } = config.cloudflare;
  if (!zoneId || !token) return console.log('  cloudflare: CF_ZONE_ID / CF_API_TOKEN not set - purge the CDN cache manually');
  const r = await fetch(`https://api.cloudflare.com/client/v4/zones/${zoneId}/purge_cache`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ purge_everything: true }),
  });
  console.log(`  cloudflare: purge ${r.ok ? 'ok' : `failed (${r.status})`}`);
}

async function removeIds(ids) {
  for (let i = 0; i < ids.length; i += 1000) await db.Icon.deleteMany({ _id: { $in: ids.slice(i, i + 1000) } });
  console.log(`  mongo: ${ids.length} icon(s) deleted`);
  if (vec.on) {
    for (let i = 0; i < ids.length; i += 500) await vec.delete(ids.slice(i, i + 500)).catch(() => {});
    console.log('  vector: removed');
  }
  await cache.del(...ids.map((id) => `icon:${id}`), 'sets:full', 'sets:prefixes', 'stats');
  console.log('  redis: cleared');
  await buildSnapshotFromMongo().then((x) => console.log(`  catalog: rebuilt (${x.names.length} icons) - restart / redeploy the server`)).catch((e) => console.log('  catalog: rebuild failed, run npm run build:catalog', e.message));
  await purgeCloudflare();
}

if (cmd === 'icon' && a) {
  const doc = await db.Icon.findById(a, { _id: 1 }).lean();
  await db.Takedown.replaceOne({ _id: `icon:${a}` }, { _id: `icon:${a}`, type: 'icon', target: a, reason: flag('reason'), requester: flag('requester'), at: new Date() }, { upsert: true });
  console.log(`Takedown icon ${a}${doc ? '' : ' (was not in DB - blocked for future ingests)'}`);
  await removeIds([a]);
} else if (cmd === 'set' && a) {
  const ids = (await db.Icon.find({ set: a }, { _id: 1 }).lean()).map((d) => d._id);
  await db.Takedown.replaceOne({ _id: `set:${a}` }, { _id: `set:${a}`, type: 'set', target: a, reason: flag('reason'), requester: flag('requester'), at: new Date() }, { upsert: true });
  await db.IconSet.deleteOne({ _id: a });
  console.log(`Takedown set ${a} (${ids.length} icons)`);
  await removeIds(ids);
} else if (cmd === 'restore' && a && b) {
  const r = await db.Takedown.deleteOne({ _id: `${a}:${b}` });
  console.log(r.deletedCount ? `Unblocked ${a} ${b}. Run "npm run ingest" to add it back.` : 'Nothing to restore.');
} else if (cmd === 'list') {
  const rows = await db.Takedown.find({}).sort({ at: -1 }).lean();
  console.table(rows.map((t) => ({ type: t.type, target: t.target, reason: t.reason, requester: t.requester, at: t.at?.toISOString() })));
} else {
  console.log('usage: npm run takedown -- icon <set:name> | set <prefix> | restore <icon|set> <target> | list   [--reason=".." --requester=".."]');
}
process.exit(0);
