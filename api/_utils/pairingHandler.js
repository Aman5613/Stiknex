// QR pairing (Phase 2). State lives in Upstash Redis (TTL 300s) so there is NO Mongo round-trip
// while the QR is shown. Mongo is only touched at "transfer" (authorising the new device).
// Falls back to the old Mongo DevicePairing collection when Redis is not configured (local dev).
import crypto from 'crypto';
import redisClient from './redis.js';
import connectToDatabase from './db.js';
import NotebookSync from '../_models/NotebookSync.js';
import DevicePairing from '../_models/DevicePairing.js';

const TTL = 300;
const sha = (s) => crypto.createHash('sha256').update(String(s || '')).digest('hex');
const R = redisClient.raw; // undefined when Redis env vars are missing
const key = (id) => `stiknex:pair:${id}`;
const validId = (id) => typeof id === 'string' && /^[A-Za-z0-9_-]{16,80}$/.test(id);
const bodyOf = (req) => (typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {});

async function rateLimited(req, bucket, max) {
  if (!R) return false;
  const ip = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'ip').split(',')[0].trim();
  const k = `stiknex:rl:${bucket}:${ip}`;
  try {
    const n = await R.incr(k);
    if (n === 1) await R.expire(k, 60);
    return n > max;
  } catch { return false; }
}

// ---- store -------------------------------------------------
async function load(id) {
  if (R) {
    const raw = await R.get(key(id));
    if (!raw) return null;
    return typeof raw === 'string' ? JSON.parse(raw) : raw;
  }
  await connectToDatabase();
  const d = await DevicePairing.findOne({ pairingId: id }).lean();
  return d ? { ...d, hostHash: d.hostHash, hostGroup: d.hostGroup } : null;
}
async function save(id, rec) {
  if (R) return R.set(key(id), JSON.stringify(rec), { ex: TTL });
  await connectToDatabase();
  await DevicePairing.findOneAndUpdate({ pairingId: id }, { $set: rec }, { upsert: true });
}
async function drop(id) {
  if (R) return R.del(key(id));
  await connectToDatabase();
  await DevicePairing.deleteOne({ pairingId: id });
}

export default async function handlePairing(action, req, res) {
  try {
    if (await rateLimited(req, 'pair', 90)) {
      return res.status(429).json({ success: false, error: 'Too many requests. Please try again shortly.' });
    }
    const q = req.query || {};

    if (action === 'notebook-pair-create') {
      if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
      const { pairingId, syncGroupId, deviceId, deviceToken } = bodyOf(req);
      if (!validId(pairingId)) return res.status(400).json({ success: false, error: 'Invalid pairingId' });
      if (!syncGroupId || !deviceId || !deviceToken) {
        return res.status(400).json({ success: false, error: 'Missing host credentials' });
      }
      await save(pairingId, {
        pairingId, status: 'pending', hostGroup: String(syncGroupId), hostDeviceId: String(deviceId),
        hostHash: sha(deviceToken), createdAt: Date.now(),
      });
      return res.status(200).json({ success: true, pairingId, ttl: TTL });
    }

    if (action === 'notebook-pair-claim') {
      if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
      const { pairingId, deviceId, deviceName } = bodyOf(req);
      if (!validId(pairingId) || !deviceId) return res.status(400).json({ success: false, error: 'Missing pairingId or deviceId' });
      const rec = await load(pairingId);
      if (!rec || rec.status !== 'pending') {
        return res.status(404).json({ success: false, error: 'Pairing session expired or not found' });
      }
      if (R) { // first claimer wins, atomically
        const ok = await R.set(`${key(pairingId)}:claim`, String(deviceId), { nx: true, ex: TTL });
        if (!ok) return res.status(409).json({ success: false, error: 'This QR code was already scanned.' });
      }
      rec.status = 'claimed';
      rec.claimedDevice = { deviceId: String(deviceId), deviceName: String(deviceName || 'New Device').slice(0, 60) };
      await save(pairingId, rec);
      return res.status(200).json({ success: true, message: 'Pairing claimed. Awaiting key transfer.' });
    }

    if (action === 'notebook-pair-check') {
      const id = q.pairingId;
      if (!validId(id)) return res.status(400).json({ success: false, error: 'Missing pairingId' });
      const rec = await load(id);
      if (!rec) return res.status(404).json({ success: false, error: 'Pairing session expired' });
      return res.status(200).json({ success: true, status: rec.status, claimedDevice: rec.claimedDevice || null });
    }

    if (action === 'notebook-pair-transfer') {
      if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
      const b = bodyOf(req);
      const { pairingId, encryptedPayload, iv, syncGroupId, deviceId, deviceName, deviceTokenHash, hostDeviceId, hostToken } = b;
      if (!validId(pairingId) || !encryptedPayload || !iv || !syncGroupId || !deviceId || !deviceTokenHash || !hostToken) {
        return res.status(400).json({ success: false, error: 'Missing pairing transfer parameters' });
      }
      const rec = await load(pairingId);
      if (!rec || rec.status !== 'claimed') {
        return res.status(404).json({ success: false, error: 'Pairing session is no longer claimed or has expired' });
      }
      // Only the device that created the QR may transfer, and only for the group it declared.
      if (rec.hostHash !== sha(hostToken) || rec.hostGroup !== String(syncGroupId)) {
        return res.status(403).json({ success: false, error: 'Not authorised to complete this pairing' });
      }
      if (rec.claimedDevice?.deviceId !== String(deviceId)) {
        return res.status(409).json({ success: false, error: 'Device does not match the one that scanned the QR' });
      }
      await connectToDatabase();
      let record = await NotebookSync.findOne({ syncGroupId });
      const hostHash = sha(hostToken);
      if (!record) {
        record = new NotebookSync({
          syncGroupId, ciphertext: 'init', iv: 'init', version: 1,
          devices: [{ deviceId: rec.hostDeviceId || hostDeviceId, deviceName: 'Primary Device', tokenHash: hostHash, lastActiveAt: new Date() }],
        });
      } else {
        const host = record.devices.find((d) => d.deviceId === (rec.hostDeviceId || hostDeviceId));
        if (!host || host.tokenHash !== hostHash) {
          return res.status(403).json({ success: false, error: 'Host device is not part of this sync group' });
        }
      }
      const existing = record.devices.find((d) => d.deviceId === deviceId);
      if (existing && existing.tokenHash !== deviceTokenHash) {
        return res.status(409).json({ success: false, error: 'Device is already registered with different credentials' });
      }
      if (!existing) {
        record.devices.push({ deviceId, deviceName: deviceName || 'Connected Device', tokenHash: deviceTokenHash, lastActiveAt: new Date() });
      }
      await record.save();
      rec.status = 'transferred';
      rec.encryptedPayload = encryptedPayload;
      rec.iv = iv;
      await save(pairingId, rec);
      return res.status(200).json({ success: true, message: 'Key payload transferred' });
    }

    if (action === 'notebook-pair-fetch') {
      const id = q.pairingId;
      if (!validId(id)) return res.status(400).json({ success: false, error: 'Missing pairingId' });
      const rec = await load(id);
      if (!rec) return res.status(404).json({ success: false, error: 'Pairing session not found or expired' });
      if (rec.status !== 'transferred' || !rec.encryptedPayload) {
        return res.status(202).json({ success: false, status: rec.status, message: 'Awaiting host transfer' });
      }
      await drop(id); // burn after one read
      if (R) await R.del(`${key(id)}:claim`);
      return res.status(200).json({ success: true, encryptedPayload: rec.encryptedPayload, iv: rec.iv });
    }

    return res.status(400).json({ success: false, error: `Unknown pairing action: ${action}` });
  } catch (err) {
    console.error('Pairing handler error:', err);
    return res.status(500).json({ success: false, error: 'Pairing service error. Please retry.' });
  }
}
