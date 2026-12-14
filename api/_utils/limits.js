// Fixed-window rate limiting on Upstash Redis (shared across all serverless instances).
import redisClient from './redis.js';

/** Returns { ok, remaining, retryAfter }. Fails OPEN if Redis is unavailable. */
export async function rateLimit(id, bucket, max, windowSec) {
  const R = redisClient.raw;
  if (!R) return { ok: true, remaining: max, retryAfter: 0 };
  const win = Math.floor(Date.now() / 1000 / windowSec);
  const key = `stiknex:rl:${bucket}:${id}:${win}`;
  try {
    const n = await R.incr(key);
    if (n === 1) await R.expire(key, windowSec + 2);
    return { ok: n <= max, remaining: Math.max(0, max - n), retryAfter: windowSec - (Math.floor(Date.now() / 1000) % windowSec) };
  } catch {
    return { ok: true, remaining: max, retryAfter: 0 };
  }
}
