import { Redis } from "@upstash/redis";

// Upstash REST client (works from any host, no TCP needed). Optional: server still runs without it.
export const redis =
  process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN
    ? new Redis({
        url: process.env.UPSTASH_REDIS_REST_URL,
        token: process.env.UPSTASH_REDIS_REST_TOKEN,
      })
    : null;

const PRESENCE_TTL = 90; // seconds; refreshed by heartbeat

/** Presence: hash per sync group / user. Fire-and-forget so it never blocks realtime path. */
export function presenceKey(scope, id) {
  return `presence:${scope}:${id}`;
}

export async function presenceSet(scope, id, device) {
  if (!redis) return;
  try {
    const k = presenceKey(scope, id);
    await redis.hset(k, { [device.deviceId]: JSON.stringify(device) });
    await redis.expire(k, PRESENCE_TTL);
  } catch (e) {
    console.warn("[redis] presenceSet:", e.message);
  }
}

export async function presenceRemove(scope, id, deviceId) {
  if (!redis) return;
  try {
    await redis.hdel(presenceKey(scope, id), deviceId);
  } catch (e) {
    console.warn("[redis] presenceRemove:", e.message);
  }
}

export async function presenceList(scope, id) {
  if (!redis) return null;
  try {
    const all = await redis.hgetall(presenceKey(scope, id));
    return all ? Object.values(all).map((v) => (typeof v === "string" ? JSON.parse(v) : v)) : [];
  } catch {
    return null;
  }
}

/** Fixed-window rate limit. Returns true if allowed. */
export async function rateLimit(key, limit, windowSec) {
  if (!redis) return true;
  try {
    const k = `rl:${key}`;
    const n = await redis.incr(k);
    if (n === 1) await redis.expire(k, windowSec);
    return n <= limit;
  } catch {
    return true; // fail open
  }
}
