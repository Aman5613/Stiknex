import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import NotebookSync from "../models/NotebookSync.js";

export function hashToken(token) {
  return crypto.createHash("sha256").update(token || "").digest("hex");
}

export function verifyJwt(token) {
  const secret = process.env.JWT_SECRET;
  if (!token || !secret) return null;
  try {
    const d = jwt.verify(token, secret);
    const userId = String(d.userId || d.id || d._id || "");
    return userId ? { userId, decoded: d } : null;
  } catch {
    return null;
  }
}

/**
 * Verify a paired device (syncGroupId + deviceId + deviceToken) against Mongo.
 * Small in-memory cache avoids a DB hit on every reconnect.
 */
const deviceCache = new Map(); // key -> expiresAt
export async function verifyDevice({ syncGroupId, deviceId, deviceToken }) {
  if (!syncGroupId || !deviceId || !deviceToken) return false;
  const tokenHash = hashToken(deviceToken);
  const key = `${syncGroupId}:${deviceId}:${tokenHash}`;
  const hit = deviceCache.get(key);
  if (hit && hit > Date.now()) return true;
  if (mongoose.connection.readyState !== 1) return false;
  try {
    const rec = await NotebookSync.findOne({ syncGroupId }, { devices: 1 }).lean();
    const ok = !!rec?.devices?.some((d) => d.deviceId === deviceId && d.tokenHash === tokenHash);
    if (ok) deviceCache.set(key, Date.now() + 60_000);
    return ok;
  } catch {
    return false;
  }
}

/** Drop cached approval (used when a device is revoked). */
export function forgetDevice(syncGroupId, deviceId) {
  for (const k of deviceCache.keys()) {
    if (k.startsWith(`${syncGroupId}:${deviceId}:`)) deviceCache.delete(k);
  }
}

/** Resolve identity from a socket.io handshake `auth` object or query/header. */
export async function authenticateHandshake(auth = {}) {
  const jwtAuth = verifyJwt(auth.token);
  const identity = { userId: jwtAuth?.userId || null, syncGroupId: null, deviceId: auth.deviceId || null };
  if (auth.syncGroupId && auth.deviceToken) {
    const ok = await verifyDevice({
      syncGroupId: auth.syncGroupId,
      deviceId: auth.deviceId,
      deviceToken: auth.deviceToken,
    });
    if (ok) identity.syncGroupId = auth.syncGroupId;
  }
  return identity.userId || identity.syncGroupId ? identity : null;
}
