import * as pool from '../../../storage/pool.js';

// Semantic search over every Upstash Vector node of purpose "icons". One icon set lives in exactly one vector node
// (routing unit = set); queries fan out to all nodes in parallel and results are merged by score.
// `vec.on` is a cheap sync flag (true when at least one vector node exists) refreshed in the background.
const PURPOSE = 'icons';
let on = false; let at = 0;
const refresh = () => { if (Date.now() - at < 15000) return; at = Date.now(); pool.nodesFor(PURPOSE, 'vector').then((l) => { on = l.some((n) => n.status === 'active'); }).catch(() => {}); };
const all = async () => (await pool.everyHandle(PURPOSE, 'vector')).map((x) => x.h.index);
const T = (p, ms = 2500) => Promise.race([p, new Promise((_, r) => setTimeout(() => r(new Error('vector timeout')), ms))]);

export const vec = {
  get on() { refresh(); return on; },
  async prime() { at = 0; refresh(); await pool.nodesFor(PURPOSE, 'vector').then((l) => { on = l.length > 0; }); return on; },
  async query({ data, topK = 20, filter }) {
    const parts = await Promise.all((await all()).map((ix) => T(ix.query({ data, topK, includeMetadata: false, filter })).catch(() => [])));
    return parts.flat().sort((a, b) => b.score - a.score).slice(0, topK);
  },
  async upsert(batch) { // batch items carry metadata.set -> routed per set
    const by = new Map(); for (const v of batch) { const s = v.metadata?.set || String(v.id).split(':')[0]; (by.get(s) || by.set(s, []).get(s)).push(v); }
    for (const [set, list] of by) { const c = await pool.conn(PURPOSE, set, { kind: 'vector', write: true, bytes: list.length * 600 }); await c.h.index.upsert(list); pool.bump(c.node._id, list.length * 600); }
  },
  async delete(ids) { await Promise.all((await all()).map((ix) => ix.delete(ids).catch(() => {}))); },
  async info() { const l = await all(); return Promise.all(l.map((ix) => ix.info())); },
};
