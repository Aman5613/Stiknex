/**
 * Vercel-only realtime transport (no WebSocket server needed).
 *   push  : client -> POST -> Redis list (durable log) + PUBLISH
 *   stream: Server-Sent Events fed by Upstash Redis SUBSCRIBE
 *   sync  : Yjs state-vector handshake (catch-up after offline / reconnect)
 * One function file on purpose (Vercel Hobby = 12 functions max).
 */
import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';
import * as Y from 'yjs';
import * as Ably from 'ably';
import { Redis } from '@upstash/redis';
import connectToDatabase from './_utils/db.js';
import NotebookSync from './_models/NotebookSync.js';

import { JWT_SECRET } from './_utils/secret.js';
import { rateLimit } from './_utils/limits.js';
import { applyCors } from './_utils/cors.js';
const SESSION_TTL = 60 * 60; // 1h; short so a revoked device loses access quickly
const STREAM_MS = 270_000; // end stream just before maxDuration; client reconnects instantly
const MAX_B64 = 1_500_000;
const COMPACT_AT = 120;

let redis =
  process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN
    ? new Redis({ url: process.env.UPSTASH_REDIS_REST_URL, token: process.env.UPSTASH_REDIS_REST_TOKEN })
    : null;

async function getRedis() {
  if (redis) return redis;
  try {
    const pool = await import('./_utils/storage/pool.js');
    for (const purpose of ['realtime', 'icons', 'fonts']) {
      const nodes = await pool.nodesFor(purpose, 'redis');
      const active = nodes.find((n) => n.status === 'active');
      if (active) {
        const h = await pool.handle(active);
        if (h?.redis) return (redis = h.redis);
      }
    }
  } catch { /* ignore */ }
  return null;
}

// Ably = low-latency fan-out. Optional: without ABLY_API_KEY everything falls back to Redis + SSE.
const ablyRest = process.env.ABLY_API_KEY ? new Ably.Rest({ key: process.env.ABLY_API_KEY }) : null;
const docChannel = (room) => {
  const m = /^(user|sync)_([^_]+)_note_(.+)$/.exec(room);
  return `stiknex:${m[1]}:${m[2]}:doc:${m[3]}`;
};
const ablyMeshChannels = (c) => [c.u && `stiknex:user:${c.u}:mesh`, c.g && `stiknex:sync:${c.g}:mesh`].filter(Boolean);

const sha256 = (s) => crypto.createHash('sha256').update(s || '').digest('hex');
const b64 = (u8) => Buffer.from(u8).toString('base64');
const unb64 = (s) => new Uint8Array(Buffer.from(s, 'base64'));
const parseRoom = (room) => {
  const m = /^(user|sync)_([^_]+)_note_(.+)$/.exec(room || '');
  return m ? { scope: m[1], owner: m[2] } : null;
};
const roomAllowed = (claims, room) => {
  const p = parseRoom(room);
  if (!p) return false;
  return p.scope === 'user' ? claims.u === p.owner : claims.g === p.owner;
};
const meshChannels = (c) => [c.u && `rt:mesh:user:${c.u}`, c.g && `rt:mesh:sync:${c.g}`].filter(Boolean);

async function issueSession(req, body) {
  let u = null;
  let g = null;
  const bearer = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (bearer) {
    try {
      const d = jwt.verify(bearer, JWT_SECRET);
      u = String(d.userId || d.id || d._id || '') || null;
    } catch { /* fall through to device auth */ }
  }
  if (body?.syncGroupId && body?.deviceId && body?.deviceToken) {
    await connectToDatabase();
    const rec = await NotebookSync.findOne({ syncGroupId: body.syncGroupId }, { devices: 1 }).lean();
    const h = sha256(body.deviceToken);
    if (rec?.devices?.some((d) => d.deviceId === body.deviceId && d.tokenHash === h)) g = body.syncGroupId;
  }
  if (!u && !g) return null;
  return jwt.sign({ typ: 'rt', u, g, d: body?.deviceId || null }, JWT_SECRET, { expiresIn: SESSION_TTL });
}

function readClaims(token, typ) {
  try {
    const c = jwt.verify(token, JWT_SECRET);
    return c.typ === typ ? c : null;
  } catch {
    return null;
  }
}

async function compact(key) {
  try {
    const items = await redis.lrange(key, 0, -1);
    if (!items || items.length < COMPACT_AT) return;
    const merged = Y.mergeUpdates(items.map(unb64));
    // Yjs updates commute, so only the items we read are replaced; concurrent pushes survive.
    const p = redis.multi();
    p.ltrim(key, items.length, -1);
    p.lpush(key, b64(merged));
    await p.exec();
  } catch (e) {
    console.warn('[rt] compact:', e.message);
  }
}

export const config = { maxDuration: 300 };

export default async function handler(req, res) {
  if (applyCors(req, res)) return;
  res.setHeader('Cache-Control', 'no-store');
  if (!(await getRedis())) return res.status(503).json({ success: false, error: 'redis_not_configured' });
  const action = req.query.action;
  const body = typeof req.body === 'string' ? safeJson(req.body) : req.body || {};

  try {
    // ---- session --------------------------------------------------------
    if (action === 'session' && req.method === 'POST') {
      const session = await issueSession(req, body);
      if (!session) return res.status(401).json({ success: false, error: 'unauthorized' });
      return res.json({ success: true, session, expiresIn: SESSION_TTL });
    }

    // ---- stream (SSE) -----------------------------------------------------
    if (action === 'stream' && req.method === 'GET') {
      const c = readClaims(String(req.query.t || ''), 'rt-stream');
      if (!c) return res.status(401).end();
      const room = req.query.room ? String(req.query.room) : null;
      if (room && !roomAllowed(c, room)) return res.status(403).end();
      const channels = room ? [`rt:doc:${room}`] : meshChannels(c);
      if (!channels.length) return res.status(400).end();

      res.writeHead(200, {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
        'X-Accel-Buffering': 'no',
      });
      res.write('retry: 300\n: open\n\n');
      const sub = redis.subscribe(channels);
      sub.on('message', ({ message }) => {
        res.write(`data: ${typeof message === 'string' ? message : JSON.stringify(message)}\n\n`);
      });
      sub.on('error', () => {});
      const hb = setInterval(() => res.write(': hb\n\n'), 15_000);
      const done = async () => {
        clearInterval(hb);
        clearTimeout(end);
        try { await sub.unsubscribe(); } catch { /* ignore */ }
        try { res.end(); } catch { /* ignore */ }
      };
      const end = setTimeout(() => { res.write('event: bye\ndata: {}\n\n'); done(); }, STREAM_MS);
      req.on('close', done);
      return;
    }

    // everything below needs a session
    const claims = readClaims((req.headers.authorization || '').replace(/^Bearer\s+/i, ''), 'rt');
    if (!claims) return res.status(401).json({ success: false, error: 'session_expired' });

    if (action === 'ably-token' && req.method === 'POST') {
      if (!ablyRest) return res.status(503).json({ success: false, error: 'ably_not_configured' });
      // Browser never sees the root key: it gets a 1h token limited to *this identity's* channels.
      const caps = ['publish', 'subscribe', 'presence', 'history'];
      const capability = {};
      if (claims.u) capability[`stiknex:user:${claims.u}:*`] = caps;
      if (claims.g) capability[`stiknex:sync:${claims.g}:*`] = caps;
      const tokenRequest = await ablyRest.auth.createTokenRequest({
        clientId: String(claims.d || claims.u || claims.g),
        capability,
        ttl: 60 * 60 * 1000,
      });
      return res.json({ success: true, tokenRequest, u: claims.u, g: claims.g });
    }

    if (action === 'ticket' && req.method === 'POST') {
      const ticket = jwt.sign({ typ: 'rt-stream', u: claims.u, g: claims.g, d: claims.d }, JWT_SECRET, { expiresIn: 30 });
      return res.json({ success: true, ticket });
    }

    // Phase 7: per-identity flood protection (generous: typing batches at ~15 ms)
    if (['push', 'emit', 'sync', 'ably-token', 'ticket'].includes(action)) {
      const who = String(claims.u || claims.g || claims.d);
      const lim = action === 'push' || action === 'emit' ? [3000, 60] : [120, 60];
      const rl = await rateLimit(who, `rt-${action}`, lim[0], lim[1]);
      if (!rl.ok) {
        res.setHeader('Retry-After', String(rl.retryAfter));
        return res.status(429).json({ success: false, error: 'rate_limited' });
      }
    }

    if (action === 'push' && req.method === 'POST') {
      const { room, update, clientId, ablyDone } = body;
      if (!roomAllowed(claims, room) || typeof update !== 'string' || update.length > MAX_B64) {
        return res.status(400).json({ success: false, error: 'bad_request' });
      }
      const key = `rt:log:${room}`;
      const msg = JSON.stringify({ t: 'u', u: update, c: clientId || '' });
      // publish first = lowest latency; log write runs in the same pipeline
      const p = redis.pipeline();
      if (!ablyRest) p.publish(`rt:doc:${room}`, msg);
      p.rpush(key, update);
      p.llen(key);
      const jobs = [p.exec()];
      if (ablyRest && !ablyDone) jobs.push(ablyRest.channels.get(docChannel(room)).publish('m', msg));
      const [out] = await Promise.all(jobs);
      if (Number(out[Math.max(0, out.length - 1)]) >= COMPACT_AT) await compact(key);
      return res.json({ success: true });
    }

    if (action === 'sync' && req.method === 'POST') {
      const { room, sv } = body;
      if (!roomAllowed(claims, room)) return res.status(400).json({ success: false, error: 'bad_request' });
      const items = await redis.lrange(`rt:log:${room}`, 0, -1);
      if (!items || items.length === 0) return res.json({ success: true, update: '', sv: '' });
      const merged = Y.mergeUpdates(items.map(unb64));
      const diff = Y.diffUpdate(merged, sv ? unb64(sv) : new Uint8Array([0]));
      return res.json({
        success: true,
        update: b64(diff),
        sv: b64(Y.encodeStateVectorFromUpdate(merged)),
      });
    }

    // generic mesh event (sticky notes, whiteboard, notebook list...) -> user's other devices
    if (action === 'emit' && req.method === 'POST') {
      const { event, data, clientId } = body;
      const allowed = ['note_change', 'note_patch', 'whiteboard_change', 'wb_live', 'wb_cursor', 'notebook_change', 'yjs_update', 'request_sync_pulse'];
      if (!allowed.includes(event)) return res.status(400).json({ success: false, error: 'bad_event' });
      const msg = JSON.stringify({ e: event, d: { ...(data || {}), originDeviceId: data?.deviceId || claims.d }, c: clientId || '' });
      if (msg.length > 3_000_000) return res.status(413).json({ success: false, error: 'too_large' });
      if (ablyRest) {
        await Promise.all(ablyMeshChannels(claims).map((ch) => ablyRest.channels.get(ch).publish('m', msg)));
      } else {
        await Promise.all(meshChannels(claims).map((ch) => redis.publish(ch, msg)));
      }
      return res.json({ success: true });
    }

    return res.status(404).json({ success: false, error: 'unknown_action' });
  } catch (e) {
    console.error('[rt]', action, e);
    if (!res.headersSent) res.status(500).json({ success: false, error: 'server_error' });
  }
}

function safeJson(s) {
  try { return JSON.parse(s); } catch { return {}; }
}
