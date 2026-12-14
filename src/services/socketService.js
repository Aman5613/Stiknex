import { io } from "socket.io-client";
import { db } from "../db/localDb";
import { applyTextPatch } from "./liveMerge";
import { startPresence } from "./aiService";

// Per-page-load id: BroadcastChannel tabs of the SAME browser share a deviceId, so filter echoes by tab instead.
const TAB_ID = "tab_" + Math.random().toString(36).slice(2, 10);
import { openStream, emitMesh, hasRealtimeCreds, resetRealtime } from "./vercelRealtime";

let socket = null;
let broadcastChannel = null;
let meshStop = null;
let meshConnected = false;
const listeners = new Set();

function getOrCreateDeviceId() {
  try {
    let deviceId = localStorage.getItem("stiknex_device_id");
    if (!deviceId) {
      deviceId = `dev_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
      localStorage.setItem("stiknex_device_id", deviceId);
    }
    return deviceId;
  } catch {
    return "unknown-device";
  }
}

function getDeviceName() {
  try {
    const stored = localStorage.getItem("stiknex_device_name");
    if (stored) return stored;
  } catch {}

  const ua = typeof navigator !== "undefined" ? navigator.userAgent : "";
  if (/android/i.test(ua)) return "Android Device";
  if (/iPhone|iPad|iPod/i.test(ua)) return "iPhone / iPad";
  if (/Mac/i.test(ua)) return "Mac";
  if (/Win/i.test(ua)) return "Windows PC";
  if (/Linux/i.test(ua)) return "Linux Device";
  return "Unknown Device";
}

function getSyncIdentity() {
  try {
    const raw = localStorage.getItem("stiknex_sync_identity");
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

// Determine socket server target
function getSocketUrl() {
  if (typeof window === "undefined") return null;

  const rawEnv = import.meta.env.VITE_SOCKET_URL;
  const currentOrigin = window.location.origin;

  const getSafeRelayUrl = (value) => {
    if (typeof value !== "string") return null;
    const candidate = value.trim();
    if (!/^https?:\/\//i.test(candidate)) return null;
    if (candidate.includes("5173")) return null;

    try {
      const relayUrl = new URL(candidate);
      if (relayUrl.origin === currentOrigin) return null;
      if (/^(.*\.)?vercel\.app$/i.test(relayUrl.hostname)) return null;
      if (/^(localhost|127\.0\.0\.1)$/i.test(relayUrl.hostname)) return null;
      return relayUrl.origin;
    } catch {
      return null;
    }
  };

  const envRelay = getSafeRelayUrl(rawEnv);
  if (envRelay) return envRelay;

  try {
    const custom = getSafeRelayUrl(localStorage.getItem("stiknex_custom_socket_url"));
    if (custom) return custom;
    localStorage.removeItem("stiknex_custom_socket_url");
  } catch {}

  // On production serverless hosting (Vercel) without an external socket relay,
  // return null so it falls back cleanly to native BroadcastChannel and adaptive cloud sync.
  return null;
}


// ---- Vercel-only transport (no socket server): SSE stream + HTTP emit ------------------
const REMOTE_HANDLERS = {
  note_change: (d) => handleIncomingNoteChange(d),
  whiteboard_change: (d) => handleIncomingWhiteboardChange(d),
  notebook_change: (d) => handleIncomingNotebookChange(d),
  yjs_update: (d) => handleIncomingYjsUpdate(d),
  note_patch: (d) => handleIncomingNotePatch(d),
  wb_live: (d) => handleIncomingWbLive(d),
  wb_cursor: (d) => handleIncomingWbCursor(d),
  request_sync_pulse: () => window.dispatchEvent(new CustomEvent("stiknex_realtime_catchup")),
};

export function startVercelMesh() {
  if (typeof window === "undefined" || meshStop || !hasRealtimeCreds()) return;
  meshStop = openStream({
    onOpen: () => {
      meshConnected = true;
      window.dispatchEvent(new CustomEvent("stiknex_realtime_status", { detail: { connected: true } }));
      window.dispatchEvent(new CustomEvent("stiknex_realtime_catchup"));
    },
    onClose: () => {
      meshConnected = false;
      window.dispatchEvent(new CustomEvent("stiknex_realtime_status", { detail: { connected: false } }));
    },
    onMessage: (m) => REMOTE_HANDLERS[m.e]?.(m.d),
  });
}

let meshWatcher = null;
/** Starts/stops the mesh as credentials appear (login, pairing) or vanish (logout). */
function watchVercelMesh() {
  if (meshWatcher) return;
  const tick = () => {
    if (hasRealtimeCreds()) startVercelMesh();
    else if (meshStop) stopVercelMesh();
  };
  tick();
  meshWatcher = setInterval(tick, 2000);
}

export function stopVercelMesh() {
  if (meshStop) meshStop();
  meshStop = null;
  meshConnected = false;
  resetRealtime();
}

/** Send to other devices: socket.io when available, otherwise Vercel HTTP+Redis. */
function sendRealtime(event, data) {
  if (socket && socket.connected) return socket.emit(event, data);
  if (meshStop) emitMesh(event, data).catch(() => {});
}

function buildSocketAuth() {
  let token = null;
  try { token = localStorage.getItem("stiknex_token"); } catch {}
  const identity = getSyncIdentity();
  return {
    token,
    deviceId: getOrCreateDeviceId(),
    deviceName: getDeviceName(),
    syncGroupId: identity?.syncGroupId || null,
    deviceToken: identity?.deviceToken || null,
  };
}

/** True while the realtime socket is connected (other modules use this to relax REST polling). */
export function isRealtimeConnected() {
  return !!(socket && socket.connected) || meshConnected;
}

/** Reconnect with fresh credentials, e.g. after login/logout or pairing. */
export function reconnectSocketWithAuth() {
  if (!socket) { stopVercelMesh(); return initSocketService(); }
  socket.disconnect();
  socket.connect();
  return socket;
}

/** Measure round-trip to the realtime server in ms (null if offline). */
export function measureLatency() {
  return new Promise((resolve) => {
    if (!isRealtimeConnected()) return resolve(null);
    const t = performance.now();
    const timer = setTimeout(() => resolve(null), 3000);
    socket.emit("ping_latency", t, () => {
      clearTimeout(timer);
      resolve(Math.round(performance.now() - t));
    });
  });
}

/**
 * Initialize Socket.io client and multi-tab BroadcastChannel
 */
export function initSocketService() {
  // Phase 5: heartbeat so every device can see which of my devices are online (Redis, 120 s TTL)
  startPresence(() => getDeviceName(), (devices) => window.dispatchEvent(new CustomEvent("stiknex_presence", { detail: devices })));
  if (typeof window === "undefined") return null;
  if (socket) return socket;

  // Initialize native local multi-tab mesh
  try {
    if (typeof BroadcastChannel !== "undefined") {
      broadcastChannel = new BroadcastChannel("stiknex_mesh_channel");
      broadcastChannel.onmessage = (event) => {
        handleIncomingMeshMessage(event.data, true);
      };
    }
  } catch (err) {
    console.warn("[BroadcastChannel] Not supported:", err);
  }

  const socketUrl = getSocketUrl();
  if (!socketUrl) {
    // In production on Vercel without an external socket relay, native BroadcastChannel
    // and adaptive cloud polling handle sync without throwing WebSocket connection errors.
    watchVercelMesh();
    return null;
  }

  console.log("[Socket.io] Connecting to realtime mesh at:", socketUrl);

  let warnedConnectionError = false;
  let connectionFailures = 0;

  try {
    socket = io(socketUrl, {
      // websocket first for speed; long-polling only as a fallback behind proxies/firewalls
      transports: ["websocket", "polling"],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 300,
      reconnectionDelayMax: 5000,
      randomizationFactor: 0.3,
      timeout: 8000,
      autoConnect: true,
      // function form: re-evaluated on every (re)connect so fresh tokens are always used
      auth: (cb) => cb(buildSocketAuth()),
    });
  } catch (err) {
    console.warn("[Socket.io] Init warning:", err);
    return null;
  }

  socket.on("connect", () => {
    warnedConnectionError = false;
    connectionFailures = 0;
    console.log("[Socket.io] Connected to realtime mesh with id:", socket.id);
    joinCurrentMesh();
    window.dispatchEvent(new CustomEvent("stiknex_realtime_status", { detail: { connected: true } }));
    // catch up on anything missed while offline/asleep
    window.dispatchEvent(new CustomEvent("stiknex_realtime_catchup"));
  });

  socket.on("disconnect", () => {
    window.dispatchEvent(new CustomEvent("stiknex_realtime_status", { detail: { connected: false } }));
  });

  socket.on("device_revoked", () => {
    window.dispatchEvent(new CustomEvent("stiknex_device_revoked"));
  });

  socket.on("connect_error", (error) => {
    connectionFailures++;
    if (!warnedConnectionError) {
      console.info("[Socket.io] Realtime server offline. Using local BroadcastChannel & Cloud sync fallback.");
      warnedConnectionError = true;
    }
    // keep retrying with backoff (Render free tier may need ~30s to wake up)
  });

  // Listen to remote changes
  socket.on("remote_note_change", (data) => {
    handleIncomingNoteChange(data);
  });

  socket.on("remote_whiteboard_change", (data) => {
    handleIncomingWhiteboardChange(data);
  });

  socket.on("remote_notebook_change", (data) => {
    handleIncomingNotebookChange(data);
  });

  socket.on("remote_yjs_update", (data) => {
    handleIncomingYjsUpdate(data);
  });

  socket.on("remote_feedback_received", (data) => {
    handleIncomingFeedback(data);
  });

  socket.on("devices_updated", (data) => {
    if (data?.devices && typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("stiknex_devices_updated", { detail: data }));
    }
  });

  return socket;
}

/**
 * Join current user and sync group rooms
 */
export function joinCurrentMesh() {
  if (!socket || !socket.connected) return;

  let user = null;
  try {
    const raw = localStorage.getItem("stiknex_user");
    if (raw) user = JSON.parse(raw);
  } catch {}

  const syncIdentity = getSyncIdentity();
  const deviceId = getOrCreateDeviceId();
  const deviceName = getDeviceName();

  const userId = user?.id || user?._id || null;
  const syncGroupId = syncIdentity?.syncGroupId || user?.syncGroupId || null;

  if (userId || syncGroupId) {
    socket.emit("join_mesh", {
      userId,
      syncGroupId,
      deviceId,
      deviceName,
    });
  }
}

/**
 * Handle incoming note change (from Socket or BroadcastChannel)
 */
async function handleIncomingNoteChange(data) {
  if (!data || !data.note) return;
  const currentDeviceId = getOrCreateDeviceId();
  if (data.originDeviceId === currentDeviceId) return;

  const { note, action } = data;
  try {
    if (action === "DELETE" || note.isDeleted) {
      await db.notes.put({ ...note, isDeleted: true });
    } else {
      await db.notes.put({ ...note, isDeleted: false });
    }

    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("stiknex_realtime_note", { detail: { note, action } }));
    }
  } catch (err) {
    console.warn("[Socket.io] Error applying note change:", err);
  }
}

/**
 * Handle incoming whiteboard change
 */
async function handleIncomingWhiteboardChange(data) {
  if (!data || !data.whiteboard) return;
  const currentDeviceId = getOrCreateDeviceId();
  if (data.originDeviceId === currentDeviceId) return;

  const { whiteboard, action } = data;
  try {
    if (action === "DELETE" || whiteboard.isDeleted) {
      await db.whiteboards.put({ ...whiteboard, isDeleted: true });
    } else {
      await db.whiteboards.put({ ...whiteboard, isDeleted: false });
    }

    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("stiknex_realtime_whiteboard", { detail: { whiteboard, action } }));
    }
  } catch (err) {
    console.warn("[Socket.io] Error applying whiteboard change:", err);
  }
}

/**
 * Handle incoming notebook change
 */
function handleIncomingNotebookChange(data) {
  if (!data) return;
  const currentDeviceId = getOrCreateDeviceId();
  if (data.originDeviceId === currentDeviceId || data.deviceId === currentDeviceId) return;

  const { notebook, notebooks, comments } = data;
  if (notebook?.id && notebook?.content) {
    try {
      localStorage.setItem(`nb_content_${notebook.id}`, notebook.content);
    } catch {}
  }

  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent("stiknex_notebook_synced", {
        detail: {
          remotePayload: {
            notebooks: Array.isArray(notebooks) ? notebooks : (notebook ? [notebook] : []),
            comments: comments || {},
          },
        },
      })
    );
  }
}

function handleIncomingMeshMessage(message, isLocalBroadcast = false) {
  if (!message || typeof message !== "object") return;
  if (message.type === "NOTE_CHANGE") {
    handleIncomingNoteChange(message.data);
  } else if (message.type === "WHITEBOARD_CHANGE") {
    handleIncomingWhiteboardChange(message.data);
  } else if (message.type === "NOTEBOOK_CHANGE") {
    handleIncomingNotebookChange(message.data);
  } else if (message.type === "NOTE_PATCH") {
    handleIncomingNotePatch(message.data);
  } else if (message.type === "WB_LIVE") {
    handleIncomingWbLive(message.data);
  } else if (message.type === "WB_CURSOR") {
    handleIncomingWbCursor(message.data);
  } else if (message.type === "YJS_UPDATE") {
    handleIncomingYjsUpdate(message.data);
  } else if (message.type === "FEEDBACK_SUBMITTED") {
    handleIncomingFeedback(message.data);
  }
}

/**
 * Handle incoming feedback or direct message broadcast
 */
function handleIncomingFeedback(data) {
  if (!data) return;
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent("stiknex_remote_feedback", {
        detail: data,
      })
    );
  }
}

/**
 * Handle incoming real-time Yjs CRDT delta update (< 0.02s)
 */
function handleIncomingYjsUpdate(data) {
  if (!data || !data.update) return;
  const currentDeviceId = getOrCreateDeviceId();
  if (data.originDeviceId === currentDeviceId || data.deviceId === currentDeviceId) return;

  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent("stiknex_remote_yjs_update", {
        detail: data,
      })
    );
  }
}


/**
 * Phase 4: field-level sticky-note patch. Only the changed fields travel, each with its own timestamp,
 * so "A moved the note" and "B edited the text" both survive. Text edits are replayed (applyTextPatch)
 * instead of overwriting the whole text, so two people typing in the same note keep both edits.
 */
async function handleIncomingNotePatch(data) {
  if (!data || !data.id || !data.fields) return;
  if (data.tabId === TAB_ID) return;
  try {
    let note = await db.notes.where("clientId").equals(data.id).first();
    if (!note) note = await db.notes.where("id").equals(data.id).first();
    if (!note) {
      // unknown note (created while we were offline): ask for a full pull instead of guessing
      window.dispatchEvent(new CustomEvent("stiknex_realtime_catchup"));
      return;
    }
    const ft = { ...(note._ft || {}) };
    const next = { ...note };
    for (const [field, value] of Object.entries(data.fields)) {
      const ts = (data.ft && data.ft[field]) || data.ts || 0;
      if (ts < (ft[field] || 0)) continue; // we already have a newer value for this field
      if ((field === "text" || field === "content") && data.prev && typeof data.prev[field] === "string" && typeof note[field] === "string") {
        next[field] = applyTextPatch(note[field], data.prev[field], value);
      } else {
        next[field] = value;
      }
      ft[field] = ts;
    }
    next._ft = ft;
    next.updatedAt = Math.max(note.updatedAt || 0, data.ts || 0);
    await db.notes.put(next);
    window.dispatchEvent(new CustomEvent("stiknex_realtime_note", { detail: { note: next, action: "PATCH" } }));
  } catch (err) {
    console.warn("[realtime] note patch failed:", err);
  }
}

function handleIncomingWbLive(data) {
  if (!data || !data.wbId) return;
  if (data.tabId === TAB_ID) return;
  window.dispatchEvent(new CustomEvent("stiknex_wb_live", { detail: data }));
}

function handleIncomingWbCursor(data) {
  if (!data || !data.wbId) return;
  if (data.tabId === TAB_ID) return;
  window.dispatchEvent(new CustomEvent("stiknex_wb_cursor", { detail: data }));
}

function mkEnvelope(extra) {
  const syncIdentity = getSyncIdentity();
  let user = null;
  try { const raw = localStorage.getItem("stiknex_user"); if (raw) user = JSON.parse(raw); } catch {}
  return {
    userId: user?.id || user?._id || null,
    syncGroupId: syncIdentity?.syncGroupId || user?.syncGroupId || null,
    deviceId: getOrCreateDeviceId(),
    deviceName: getDeviceName(),
    tabId: TAB_ID,
    ...extra,
  };
}

/** Send a field-level sticky-note patch: {id, fields, ft, prev, ts}. */
export function emitRealtimeNotePatch(patch) {
  const data = mkEnvelope(patch);
  if (broadcastChannel) { try { broadcastChannel.postMessage({ type: "NOTE_PATCH", data }); } catch {} }
  sendRealtime("note_patch", data);
}

/** Send changed whiteboard elements (+ small new files) to the other devices immediately. */
export function emitWhiteboardLive(payload) {
  const data = mkEnvelope(payload);
  if (broadcastChannel) { try { broadcastChannel.postMessage({ type: "WB_LIVE", data }); } catch {} }
  sendRealtime("wb_live", data);
}

/** Send this device's pointer for live cursors (ephemeral, never stored). */
export function emitWhiteboardCursor(payload) {
  const data = mkEnvelope(payload);
  if (broadcastChannel) { try { broadcastChannel.postMessage({ type: "WB_CURSOR", data }); } catch {} }
  sendRealtime("wb_cursor", data);
}

/**
 * Emit Sticky Note change to Socket.io and local BroadcastChannel
 */
export function emitRealtimeNoteChange(note, action = "UPSERT") {
  const currentDeviceId = getOrCreateDeviceId();
  const syncIdentity = getSyncIdentity();
  let user = null;
  try {
    const raw = localStorage.getItem("stiknex_user");
    if (raw) user = JSON.parse(raw);
  } catch {}

  const data = {
    userId: user?.id || user?._id || null,
    syncGroupId: syncIdentity?.syncGroupId || user?.syncGroupId || null,
    note,
    action,
    deviceId: currentDeviceId,
  };

  // 1. Broadcast to other tabs on same machine (0.001s)
  if (broadcastChannel) {
    try {
      broadcastChannel.postMessage({ type: "NOTE_CHANGE", data });
    } catch {}
  }

  // 2. Broadcast via Socket.io to all other devices (< 0.05s)
  sendRealtime("note_change", data);
}

/**
 * Emit Whiteboard change to Socket.io and local BroadcastChannel
 */
export function emitRealtimeWhiteboardChange(whiteboard, action = "UPSERT") {
  const currentDeviceId = getOrCreateDeviceId();
  const syncIdentity = getSyncIdentity();
  let user = null;
  try {
    const raw = localStorage.getItem("stiknex_user");
    if (raw) user = JSON.parse(raw);
  } catch {}

  const data = {
    userId: user?.id || user?._id || null,
    syncGroupId: syncIdentity?.syncGroupId || user?.syncGroupId || null,
    whiteboard,
    action,
    deviceId: currentDeviceId,
  };

  if (broadcastChannel) {
    try {
      broadcastChannel.postMessage({ type: "WHITEBOARD_CHANGE", data });
    } catch {}
  }

  sendRealtime("whiteboard_change", data);
}

/**
 * Emit Notebook change to Socket.io and local BroadcastChannel
 */
export function emitRealtimeNotebookChange(notebookData) {
  const currentDeviceId = getOrCreateDeviceId();
  const syncIdentity = getSyncIdentity();
  let user = null;
  try {
    const raw = localStorage.getItem("stiknex_user");
    if (raw) user = JSON.parse(raw);
  } catch {}

  const data = {
    userId: user?.id || user?._id || null,
    syncGroupId: syncIdentity?.syncGroupId || user?.syncGroupId || null,
    ...notebookData,
    deviceId: currentDeviceId,
    originDeviceId: currentDeviceId,
  };

  if (broadcastChannel) {
    try {
      broadcastChannel.postMessage({ type: "NOTEBOOK_CHANGE", data });
    } catch {}
  }

  sendRealtime("notebook_change", data);
}

/**
 * Emit Yjs CRDT delta update to Socket.io and local BroadcastChannel (< 0.02s latency)
 */
export function emitRealtimeYjsUpdate({ notebookId, update }) {
  const currentDeviceId = getOrCreateDeviceId();
  const syncIdentity = getSyncIdentity();
  let user = null;
  try {
    const raw = localStorage.getItem("stiknex_user");
    if (raw) user = JSON.parse(raw);
  } catch {}

  const data = {
    userId: user?.id || user?._id || null,
    syncGroupId: syncIdentity?.syncGroupId || user?.syncGroupId || null,
    notebookId,
    update,
    deviceId: currentDeviceId,
    originDeviceId: currentDeviceId,
  };

  // 1. BroadcastChannel: instant (< 1ms) to other tabs/windows on same device
  if (broadcastChannel) {
    try {
      broadcastChannel.postMessage({ type: "YJS_UPDATE", data });
    } catch {}
  }

  // 2. Socket.io: ultra-fast (< 20ms) to phone, tablet, and remote laptops
  sendRealtime("yjs_update", data);
}

/**
 * Emit Feedback or User Direct Message via Socket.io and local BroadcastChannel (< 20ms)
 */
export function emitRealtimeFeedback(feedbackPayload) {
  const currentDeviceId = getOrCreateDeviceId();
  const data = {
    ...feedbackPayload,
    originDeviceId: currentDeviceId,
    timestamp: Date.now(),
  };

  // 1. BroadcastChannel: instant (< 1ms)
  if (broadcastChannel) {
    try {
      broadcastChannel.postMessage({ type: "FEEDBACK_SUBMITTED", data });
    } catch {}
  }

  // 2. Socket.io: instant (< 20ms)
  const activeSocket = getSocket();
  if (activeSocket && activeSocket.connected) {
    activeSocket.emit("user_feedback", data);
  } else {
    initSocketService();
    if (socket) {
      socket.emit("user_feedback", data);
    }
  }

  // 3. Local UI notification event
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent("stiknex_remote_feedback", {
        detail: data,
      })
    );
  }
}
