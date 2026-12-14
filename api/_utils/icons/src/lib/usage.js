import { db } from '../db/mongo.js';

const buf = new Map();
export function track(key) {
  buf.set(key, (buf.get(key) || 0) + 1);
}

export async function flushUsage() {
  if (!db.Usage || buf.size === 0) return;
  const ops = [...buf.entries()].map(([id, n]) => ({
    updateOne: { filter: { _id: id }, update: { $inc: { n }, $set: { last: new Date() } }, upsert: true },
  }));
  buf.clear();
  try { await db.Usage.bulkWrite(ops, { ordered: false }); } catch (e) { console.error('usage flush failed', e.message); }
}

export function startUsageFlush() {
  setInterval(flushUsage, 5 * 60 * 1000).unref();
  for (const sig of ['SIGTERM', 'SIGINT']) process.once(sig, async () => { await flushUsage(); process.exit(0); });
}
