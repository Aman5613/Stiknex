import { cache } from '../db/redis.js';

export function rateLimit({ name, limit, windowSec = 60 }) {
  return async (req, res, next) => {
    const ip = (req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'x').toString().split(',')[0].trim();
    const n = await cache.incr(`rl:${name}:${ip}`, windowSec);
    res.setHeader('X-RateLimit-Limit', limit);
    if (n > limit) return res.status(429).json({ error: 'Too many requests, slow down.' });
    next();
  };
}
