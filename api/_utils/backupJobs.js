// Background version history (QStash -> snapshot -> Vercel Blob). Only ENCRYPTED payloads are stored.
import redisClient from './redis.js';
import connectToDatabase from './db.js';
import NotebookSync from '../_models/NotebookSync.js';

const KEEP = 10;
const baseUrl = () => process.env.APP_URL || 'https://stiknex.site';

/** Called after a successful cloud push. At most one snapshot job per sync group per 15 minutes. */
export async function enqueueSnapshot(syncGroupId) {
  const R = redisClient.raw;
  if (!R || !process.env.QSTASH_TOKEN || !process.env.BLOB_READ_WRITE_TOKEN) return false;
  try {
    const first = await R.set(`stiknex:snaplock:${syncGroupId}`, '1', { nx: true, ex: 900 });
    if (!first) return false;
    const { Client } = await import('@upstash/qstash');
    const q = new Client({ token: process.env.QSTASH_TOKEN, ...(process.env.QSTASH_URL ? { baseUrl: process.env.QSTASH_URL } : {}) });
    await q.publish({
      url: `${baseUrl()}/api/auth?action=job-snapshot&g=${encodeURIComponent(syncGroupId)}`,
      method: 'POST',
      delay: 120,
      retries: 2,
    });
    return true;
  } catch (e) {
    console.warn('[backup] enqueue failed:', e.message);
    return false;
  }
}

/** QStash calls this. Signature is verified against the raw (empty) body + signing keys. */
export async function verifyQstash(req) {
  const signature = req.headers['upstash-signature'];
  if (!signature || !process.env.QSTASH_CURRENT_SIGNING_KEY) return false;
  try {
    const { Receiver } = await import('@upstash/qstash');
    const r = new Receiver({
      currentSigningKey: process.env.QSTASH_CURRENT_SIGNING_KEY,
      nextSigningKey: process.env.QSTASH_NEXT_SIGNING_KEY || process.env.QSTASH_CURRENT_SIGNING_KEY,
    });
    return await r.verify({ signature, body: '' });
  } catch {
    return false;
  }
}

export async function runSnapshot(syncGroupId) {
  const R = redisClient.raw;
  await connectToDatabase();
  const rec = await NotebookSync.findOne({ syncGroupId }, { ciphertext: 1, iv: 1, version: 1 }).lean();
  if (!rec || !rec.ciphertext || rec.ciphertext === 'init') return { skipped: true };
  const key = `stiknex:backups:${syncGroupId}`;
  const lastRaw = R ? await R.lindex(key, 0) : null;
  const last = lastRaw ? (typeof lastRaw === 'string' ? JSON.parse(lastRaw) : lastRaw) : null;
  if (last && last.version === rec.version) return { skipped: true, reason: 'unchanged' };

  const { put, del } = await import('@vercel/blob');
  const ts = Date.now();
  const body = JSON.stringify({ ciphertext: rec.ciphertext, iv: rec.iv, version: rec.version, ts });
  const blob = await put(`backups/${syncGroupId}/${ts}-v${rec.version}.json`, body, {
    access: 'public',
    contentType: 'application/json',
    addRandomSuffix: true,
    token: process.env.BLOB_READ_WRITE_TOKEN,
  });
  const entry = { url: blob.url, ts, version: rec.version, size: body.length };
  if (R) {
    await R.lpush(key, JSON.stringify(entry));
    const old = await R.lrange(key, KEEP, -1);
    if (old?.length) {
      await R.ltrim(key, 0, KEEP - 1);
      for (const o of old) {
        try { await del((typeof o === 'string' ? JSON.parse(o) : o).url, { token: process.env.BLOB_READ_WRITE_TOKEN }); } catch { /* best effort */ }
      }
    }
  }
  return { saved: true, ...entry };
}

export async function listBackups(syncGroupId) {
  const R = redisClient.raw;
  if (!R) return [];
  const items = await R.lrange(`stiknex:backups:${syncGroupId}`, 0, KEEP - 1);
  return (items || []).map((o) => (typeof o === 'string' ? JSON.parse(o) : o));
}
