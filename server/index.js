import "dotenv/config";
import http from "node:http";
import express from "express";
import cors from "cors";
import { Server } from "socket.io";
import mongoose from "mongoose";
import paymentRoutes from "./routes/payment.js";
import { attachYjsWebSocketServer, flushAllRooms } from "./wsServer.js";
import { authenticateHandshake, forgetDevice } from "./lib/auth.js";
import { presenceSet, presenceRemove } from "./lib/redis.js";

const app = express();

// ---- CORS allow-list (no more "allow everything") -------------------------
const envOrigins = (process.env.ALLOWED_ORIGINS || "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);
const staticOrigins = [
  "https://stiknex.site",
  "https://www.stiknex.site",
  "https://stiknex.vercel.app",
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  ...envOrigins,
];
const originRegexes = [/^https:\/\/stiknex[a-z0-9-]*\.vercel\.app$/i];

function isAllowedOrigin(origin) {
  if (!origin) return true; // non-browser clients, health checks
  return staticOrigins.includes(origin) || originRegexes.some((r) => r.test(origin));
}

const corsOrigin = (origin, cb) => cb(null, isAllowedOrigin(origin));

app.use(cors({ origin: corsOrigin, credentials: true }));
app.use(express.json({ limit: "1mb" }));
app.use("/api", paymentRoutes);

const startedAt = Date.now();
app.get("/api/health", (_req, res) => {
  res.json({
    status: "ok",
    service: "stiknex-realtime-server",
    socketIo: true,
    yjs: true,
    uptimeSec: Math.round((Date.now() - startedAt) / 1000),
    mongo: mongoose.connection.readyState === 1,
    redis: !!process.env.UPSTASH_REDIS_REST_URL,
  });
});

const server = http.createServer(app);

const io = new Server(server, {
  cors: { origin: corsOrigin, methods: ["GET", "POST"], credentials: true },
  pingInterval: 10000,
  pingTimeout: 20000,
  maxHttpBufferSize: 2e6, // 2 MB per event
  transports: ["websocket", "polling"],
  connectionStateRecovery: { maxDisconnectionDuration: 2 * 60 * 1000, skipMiddlewares: false },
});

// Optional multi-instance fan-out: needs the Upstash *TCP* url (rediss://...), not the REST url.
if (process.env.REDIS_TCP_URL) {
  try {
    const [{ createAdapter }, { default: IORedis }] = await Promise.all([
      import("@socket.io/redis-adapter"),
      import("ioredis"),
    ]);
    const pub = new IORedis(process.env.REDIS_TCP_URL, { maxRetriesPerRequest: null });
    const sub = pub.duplicate();
    io.adapter(createAdapter(pub, sub));
    console.log("[realtime] Redis adapter enabled (multi-instance fan-out)");
  } catch (e) {
    console.warn("[realtime] Redis adapter not enabled:", e.message);
  }
}

// ---- Auth middleware: identity comes from verified credentials only --------
io.use(async (socket, next) => {
  try {
    const identity = await authenticateHandshake({
      ...(socket.handshake.auth || {}),
      token: socket.handshake.auth?.token || socket.handshake.headers.authorization?.replace(/^Bearer\s+/i, ""),
    });
    if (!identity) return next(new Error("unauthorized"));
    socket.data.identity = identity;
    next();
  } catch {
    next(new Error("unauthorized"));
  }
});

// Per-socket token bucket: ~60 events/s burst 120. Cheap, in-memory.
function makeLimiter(rate = 60, burst = 120) {
  let tokens = burst;
  let last = Date.now();
  return () => {
    const now = Date.now();
    tokens = Math.min(burst, tokens + ((now - last) / 1000) * rate);
    last = now;
    if (tokens < 1) return false;
    tokens -= 1;
    return true;
  };
}

// syncGroupId -> Map(deviceId -> info). Mirrored to Redis for dashboards / other instances.
const registry = new Map();

function broadcastDevices(syncGroupId) {
  const devices = Array.from(registry.get(syncGroupId)?.values() || []).map(({ socketIds, ...d }) => d);
  io.to(`sync:${syncGroupId}`).emit("devices_updated", { syncGroupId, devices });
}

io.on("connection", (socket) => {
  const { userId, syncGroupId } = socket.data.identity;
  const deviceId = socket.handshake.auth?.deviceId || socket.id;
  const deviceName = String(socket.handshake.auth?.deviceName || "Connected Device").slice(0, 60);
  const allow = makeLimiter();

  // Rooms are derived from the verified identity, never from client-sent ids.
  if (userId) socket.join(`user:${userId}`);
  if (syncGroupId) {
    socket.join(`sync:${syncGroupId}`);
    if (!registry.has(syncGroupId)) registry.set(syncGroupId, new Map());
    const group = registry.get(syncGroupId);
    const entry = group.get(deviceId) || { deviceId, deviceName, socketIds: new Set() };
    entry.deviceName = deviceName;
    entry.lastActiveAt = new Date().toISOString();
    entry.socketIds.add(socket.id);
    group.set(deviceId, entry);
    presenceSet("sync", syncGroupId, { deviceId, deviceName, lastActiveAt: entry.lastActiveAt });
    broadcastDevices(syncGroupId);
  }
  if (userId) presenceSet("user", userId, { deviceId, deviceName, lastActiveAt: new Date().toISOString() });

  socket.emit("mesh_ready", { userId, syncGroupId, recovered: socket.recovered });

  // Legacy client emits join_mesh after connect; rooms are already joined, so just ack.
  socket.on("join_mesh", (_payload, ack) => {
    if (typeof ack === "function") ack({ ok: true });
  });

  // Generic relay: client payload is forwarded to *its own* rooms only.
  const relay = (inEvent, outEvent, pick) => {
    socket.on(inEvent, (data, ack) => {
      if (!allow()) return typeof ack === "function" && ack({ ok: false, error: "rate_limited" });
      if (!data || typeof data !== "object") return;
      const payload = { ...pick(data), originDeviceId: data.deviceId || deviceId, timestamp: Date.now() };
      if (userId) socket.to(`user:${userId}`).emit(outEvent, payload);
      if (syncGroupId) socket.to(`sync:${syncGroupId}`).emit(outEvent, payload);
      if (typeof ack === "function") ack({ ok: true, t: payload.timestamp });
    });
  };

  relay("note_change", "remote_note_change", (d) => ({ note: d.note, action: d.action }));
  relay("whiteboard_change", "remote_whiteboard_change", (d) => ({ whiteboard: d.whiteboard, action: d.action }));
  relay("notebook_change", "remote_notebook_change", (d) => ({
    notebook: d.notebook,
    notebooks: d.notebooks,
    comments: d.comments,
  }));
  relay("yjs_update", "remote_yjs_update", (d) => ({ notebookId: d.notebookId, update: d.update }));

  socket.on("request_sync_pulse", () => {
    if (!allow()) return;
    if (userId) socket.to(`user:${userId}`).emit("sync_pulse_received");
    if (syncGroupId) socket.to(`sync:${syncGroupId}`).emit("sync_pulse_received");
  });

  // Device revoked by another device -> kick its sockets immediately.
  socket.on("revoke_device", async ({ targetDeviceId } = {}) => {
    if (!syncGroupId || !targetDeviceId) return;
    const entry = registry.get(syncGroupId)?.get(targetDeviceId);
    forgetDevice(syncGroupId, targetDeviceId);
    entry?.socketIds.forEach((sid) => {
      io.to(sid).emit("device_revoked", { syncGroupId });
      io.sockets.sockets.get(sid)?.disconnect(true);
    });
  });

  // Lightweight latency probe for the UI ("synced · 42 ms")
  socket.on("ping_latency", (t, ack) => typeof ack === "function" && ack(t));

  // Heartbeat keeps Redis presence alive
  const hb = setInterval(() => {
    if (syncGroupId) presenceSet("sync", syncGroupId, { deviceId, deviceName, lastActiveAt: new Date().toISOString() });
  }, 45000);

  socket.on("disconnect", () => {
    clearInterval(hb);
    if (!syncGroupId) return;
    const group = registry.get(syncGroupId);
    const entry = group?.get(deviceId);
    if (entry) {
      entry.socketIds.delete(socket.id);
      if (entry.socketIds.size === 0) {
        group.delete(deviceId);
        presenceRemove("sync", syncGroupId, deviceId);
      }
      if (group.size === 0) registry.delete(syncGroupId);
      broadcastDevices(syncGroupId);
    }
  });
});

// user_feedback broadcast to *everyone* was an info-leak; admin feed now needs ADMIN_ROOM_KEY.
// (Event removed from the open namespace.)

const PORT = process.env.PORT || 5000;

if (!process.env.JWT_SECRET) {
  console.warn("[realtime] JWT_SECRET is not set - all authenticated connections will be rejected. Use the SAME value as Vercel.");
}

if (process.env.MONGODB_URI) {
  mongoose
    .connect(process.env.MONGODB_URI)
    .then(() => console.log("Connected to MongoDB (Yjs persistence + device auth)"))
    .catch((err) => console.warn("MongoDB connection warning:", err.message));
}

attachYjsWebSocketServer(server);

server.listen(PORT, () => {
  console.log(`Stiknex realtime (Socket.io + Yjs) listening on :${PORT}`);
});

const shutdown = async () => {
  console.log("[realtime] shutting down, flushing rooms...");
  setTimeout(() => process.exit(0), 8000).unref();
  try { await flushAllRooms(); } catch {}
  server.close(() => process.exit(0));
};
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
