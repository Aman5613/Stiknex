// Who is calling? Account JWT (user) or a paired device (sync group). Returns { u, g, key } or null.
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import redisClient from './redis.js';
import connectToDatabase from './db.js';
import NotebookSync from '../_models/NotebookSync.js';
import { JWT_SECRET } from './secret.js';

const sha = (s) => crypto.createHash('sha256').update(String(s || '')).digest('hex');

export async function resolveOwner(req, body = {}) {
  let u = null;
  let g = null;
  const bearer = (req.headers?.authorization || '').replace(/^Bearer\s+/i, '') || (typeof body.token === 'string' ? body.token : '');
  if (bearer) {
    try {
      const d = jwt.verify(bearer, JWT_SECRET);
      if (d.typ !== 'rt') u = String(d.userId || d.id || d._id || '') || null;
    } catch { /* maybe device auth */ }
  }
  if (body.syncGroupId && body.deviceId && body.deviceToken) {
    const h = sha(body.deviceToken);
    const ck = `stiknex:devok:${sha(body.syncGroupId + body.deviceId)}`;
    const R = redisClient.raw;
    let ok = false;
    try { ok = R ? (await R.get(ck)) === h : false; } catch { /* ignore */ }
    if (!ok) {
      await connectToDatabase();
      const rec = await NotebookSync.findOne({ syncGroupId: body.syncGroupId }, { devices: 1 }).lean();
      ok = !!rec?.devices?.some((d) => d.deviceId === body.deviceId && d.tokenHash === h);
      if (ok && R) { try { await R.set(ck, h, { ex: 120 }); } catch { /* ignore */ } }
    }
    if (ok) g = String(body.syncGroupId);
  }
  if (!u && !g) return null;
  return { u, g, deviceId: body.deviceId || null, key: u ? `u_${u}` : `g_${g}` };
}
