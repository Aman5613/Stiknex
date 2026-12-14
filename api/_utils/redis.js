import { Redis } from '@upstash/redis';

// Upstash REST client: works on Vercel serverless (the old ioredis + in-memory Map did not).
// automaticDeserialization:false keeps the previous contract (callers JSON.parse strings themselves).
let redisClient;

if (process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN) {
    const r = new Redis({
        url: process.env.UPSTASH_REDIS_REST_URL,
        token: process.env.UPSTASH_REDIS_REST_TOKEN,
        automaticDeserialization: false,
    });
    redisClient = {
        get: (key) => r.get(key),
        setex: (key, seconds, value) => r.set(key, value, { ex: seconds }),
        del: (key) => r.del(key),
        raw: r,
    };
} else {
    // Local dev without Redis: per-process cache only.
    const localCache = new Map();
    redisClient = {
        get: async (key) => localCache.get(key) || null,
        setex: async (key, seconds, value) => {
            localCache.set(key, value);
            setTimeout(() => localCache.delete(key), seconds * 1000);
        },
        del: async (key) => localCache.delete(key),
    };
}

export default redisClient;
