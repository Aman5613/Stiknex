import * as pool from '../../../storage/pool.js';

// Two-level cache: L1 = in-process memory (always on, instant), L2 = Upstash Redis nodes of purpose "icons"
// (chosen per key by rendezvous hashing, so adding a cache node only remaps ~1/N of the keys).
// No Redis node configured -> memory only. A slow/unreachable node can never hang a request (700 ms cap, fail-open).
const PURPOSE = 'icons';
const NS = 'sxi:';
const mem = new Map();
const MEM_MAX = 6000;
const L1_TTL = 120;
let l2 = false; let at = 0;
const refresh = () => { if (Date.now() - at < 15000) return; at = Date.now(); pool.nodesFor(PURPOSE, 'redis').then((l) => { l2 = l.length > 0; }).catch(() => {}); };
const timeout = (p, ms = 700) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);
const redisFor = async (k) => { try { return (await pool.cacheHandle(PURPOSE, k))?.redis || null; } catch { return null; } };

function memSet(k, v, ttl) {
  if (mem.size > MEM_MAX) for (const key of [...mem.keys()].slice(0, MEM_MAX / 4)) mem.delete(key);
  mem.set(k, { v, x: Date.now() + ttl * 1000 });
}

export const cache = {
  get enabled() { refresh(); return l2; },
  async get(k) {
    const e = mem.get(k);
    if (e) { if (e.x > Date.now()) return e.v; mem.delete(k); }
    const r = await redisFor(k); if (!r) return null;
    try { const v = await timeout(r.get(NS + k)); if (v != null) memSet(k, v, L1_TTL); return v; } catch { return null; }
  },
  async set(k, v, ttl = 60) {
    memSet(k, v, Math.min(ttl, 600));
    try {
      const r = await redisFor(k);
      if (r) await r.set(NS + k, v, { ex: ttl });
    } catch {}
  },
  async del(...keys) {
    for (const k of keys) mem.delete(k);
    await Promise.all(keys.map(async (k) => { const r = await redisFor(k); if (r) await timeout(r.del(NS + k), 1500).catch(() => {}); }));
  },
  async incr(k, ttl = 60) {
    const r = await redisFor(k);
    if (r) { try { const n = await timeout(r.incr(NS + k)); if (n === 1) r.expire(NS + k, ttl).catch(() => {}); return n; } catch { return 0; } }
    const e = mem.get(k);
    if (!e || e.x < Date.now()) { memSet(k, 1, ttl); return 1; }
    e.v += 1; return e.v;
  },
};
