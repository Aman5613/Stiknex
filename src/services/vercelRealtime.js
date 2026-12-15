// Vercel-only realtime client: HTTP push + Server-Sent Events (see api/rt.js).
import * as Y from "yjs";

const API = "/api/rt";
export const clientId = `c_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;

export const toB64 = (u8) => {
  let s = "";
  for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
  return btoa(s);
};
export const fromB64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

function readCreds() {
  let token = null, identity = null, deviceId = null;
  try { token = localStorage.getItem("stiknex_token"); } catch {}
  try { identity = JSON.parse(localStorage.getItem("stiknex_sync_identity") || "null"); } catch {}
  try { deviceId = localStorage.getItem("stiknex_device_id"); } catch {}
  return { token, identity, deviceId };
}

export function hasRealtimeCreds() {
  const { token, identity } = readCreds();
  return !!(token || (identity?.syncGroupId && identity?.deviceToken));
}

let session = null; // { value, exp }
let sessionPromise = null;
let rtDisabled = false;

export function resetSession() { session = null; rtDisabled = false; }

export async function getSession(force = false) {
  if (rtDisabled) throw new Error("session_503");
  if (!force && session && session.exp > Date.now() + 60_000) return session.value;
  if (sessionPromise) return sessionPromise;
  sessionPromise = (async () => {
    const { token, identity, deviceId } = readCreds();
    const res = await fetch(`${API}?action=session`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify({
        syncGroupId: identity?.syncGroupId, deviceId: identity?.deviceId || deviceId, deviceToken: identity?.deviceToken,
      }),
    });
    if (res.status === 503) {
      rtDisabled = true;
      throw new Error("session_503");
    }
    if (!res.ok) throw new Error(`session_${res.status}`);
    const j = await res.json();
    session = { value: j.session, exp: Date.now() + (j.expiresIn || 3600) * 1000 };
    return session.value;
  })().finally(() => { sessionPromise = null; });
  return sessionPromise;
}

async function authedPost(action, payload, opts = {}) {
  for (let attempt = 0; attempt < 2; attempt++) {
    const s = await getSession(attempt > 0);
    const res = await fetch(`${API}?action=${action}`, {
      method: "POST",
      keepalive: !!opts.keepalive,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${s}` },
      body: JSON.stringify(payload),
    });
    if (res.status === 401 && attempt === 0) { resetSession(); continue; }
    if (!res.ok) throw new Error(`${action}_${res.status}`);
    return res.json();
  }
  throw new Error(`${action}_auth`);
}

export const syncRoom = (room, sv) => authedPost("sync", { room, sv: sv ? toB64(sv) : "" });

/**
 * Self-healing SSE subscription. Re-tickets on every reconnect (tickets live 30s),
 * reconnects at once when the server ends the stream (every ~4.5 min) or the network drops.
 */
function openSseStream({ room = null, onMessage, onOpen, onClose }) {
  let es = null, stopped = false, backoff = 250, timer = null;

  const connect = async () => {
    if (stopped) return;
    try {
      const { ticket } = await authedPost("ticket", {});
      if (stopped) return;
      const qs = `action=stream&t=${encodeURIComponent(ticket)}${room ? `&room=${encodeURIComponent(room)}` : ""}`;
      es = new EventSource(`${API}?${qs}`);
      es.onopen = () => { backoff = 250; onOpen && onOpen(); };
      es.onmessage = (ev) => {
        try { const m = JSON.parse(ev.data); if (m.c !== clientId) onMessage(m); } catch {}
      };
      es.addEventListener("bye", () => { es.close(); onClose && onClose(); schedule(0); });
      es.onerror = () => { es.close(); onClose && onClose(); schedule(backoff); backoff = Math.min(backoff * 2, 4000); };
    } catch (e) {
      if (rtDisabled || /session_503/.test(String(e?.message))) {
        onOpen && onOpen();
        return;
      }
      onClose && onClose();
      schedule(backoff); backoff = Math.min(backoff * 2, 4000);
    }
  };
  const schedule = (ms) => { if (!stopped) { clearTimeout(timer); timer = setTimeout(connect, ms); } };
  const onVisible = () => { if (document.visibilityState === "visible" && (!es || es.readyState === 2)) schedule(0); };
  const onOnline = () => schedule(0);
  document.addEventListener("visibilitychange", onVisible);
  window.addEventListener("online", onOnline);
  connect();

  return () => {
    stopped = true; clearTimeout(timer);
    document.removeEventListener("visibilitychange", onVisible);
    window.removeEventListener("online", onOnline);
    try { es && es.close(); } catch {}
  };
}


// ---------------------------------------------------------------------------------------
// Ably transport (preferred). Falls back to Redis+SSE automatically when ABLY_API_KEY is not
// configured on the server or Ably is unreachable. Browser only ever holds a 1h scoped token.
// ---------------------------------------------------------------------------------------
let ablyClientPromise = null;
let ablyInfo = null; // { u, g } identity the token was issued for
let ablyDisabled = false;

const ROOM_RE = /^(user|sync)_([^_]+)_note_(.+)$/;
const docChannelName = (room) => {
  const m = ROOM_RE.exec(room);
  return m ? `stiknex:${m[1]}:${m[2]}:doc:${m[3]}` : null;
};
const meshChannelNames = () =>
  [ablyInfo?.u && `stiknex:user:${ablyInfo.u}:mesh`, ablyInfo?.g && `stiknex:sync:${ablyInfo.g}:mesh`].filter(Boolean);

function getAbly() {
  if (ablyDisabled) return Promise.reject(new Error("ably_disabled"));
  if (ablyClientPromise) return ablyClientPromise;
  ablyClientPromise = (async () => {
    const first = await authedPost("ably-token", {}); // 503 -> not configured
    const Ably = await import("ably");
    ablyInfo = { u: first.u, g: first.g };
    let usedFirst = false;
    return new Ably.Realtime({
      authCallback: (_params, cb) => {
        if (!usedFirst) { usedFirst = true; return cb(null, first.tokenRequest); }
        authedPost("ably-token", {}).then((r) => cb(null, r.tokenRequest)).catch((e) => cb(e));
      },
      echoMessages: false, // never receive our own publishes
      autoConnect: true,
    });
  })().catch((e) => {
    ablyClientPromise = null;
    if (/ably_not_configured|503/.test(String(e.message))) ablyDisabled = true; // permanent: use SSE
    throw e;
  });
  return ablyClientPromise;
}

/** Call on logout / identity change so the next login gets a fresh, correctly scoped token. */
export function resetRealtime() {
  session = null;
  if (ablyClientPromise) ablyClientPromise.then((c) => c.close()).catch(() => {});
  ablyClientPromise = null;
  ablyInfo = null;
}

export function openStream(opts) {
  let stop = null, cancelled = false;
  (async () => {
    try {
      const client = await getAbly();
      if (cancelled) return;
      const names = opts.room ? [docChannelName(opts.room)].filter(Boolean) : meshChannelNames();
      if (!names.length) throw new Error("no_channels");
      const subs = names.map((name) => {
        const ch = client.channels.get(name);
        const listener = (msg) => {
          try { const m = JSON.parse(msg.data); if (m.c !== clientId) opts.onMessage(m); } catch {}
        };
        const onState = (change) => {
          if (change.current === "attached") { if (!change.resumed) opts.onOpen && opts.onOpen(); }
          else if (["suspended", "detached", "failed"].includes(change.current)) opts.onClose && opts.onClose();
        };
        ch.on(onState);
        ch.subscribe(listener);
        return { ch, listener, onState };
      });
      const onConn = (c) => { if (["disconnected", "suspended"].includes(c.current)) opts.onClose && opts.onClose(); };
      client.connection.on(onConn);
      stop = () => {
        client.connection.off(onConn);
        subs.forEach(({ ch, listener, onState }) => { ch.unsubscribe(listener); ch.off(onState); });
      };
    } catch {
      if (!cancelled) stop = openSseStream(opts); // fallback keeps everything working
    }
  })();
  return () => { cancelled = true; stop && stop(); };
}

async function ablyPublish(name, payload) {
  const client = await getAbly();
  await client.channels.get(name).publish("m", JSON.stringify(payload));
}

const MAX_DIRECT = 40_000; // Ably free message limit is 64 KiB; bigger updates go via the server

/** Fast path: publish straight to Ably (no Vercel hop) while the server stores it durably. */
export async function pushUpdate(room, update) {
  const b = toB64(update);
  const name = docChannelName(room);
  let direct = false;
  const fast =
    !ablyDisabled && name && b.length < MAX_DIRECT
      ? ablyPublish(name, { t: "u", u: b, c: clientId }).then(() => { direct = true; }).catch(() => {})
      : Promise.resolve();
  // durable log runs in parallel; server fans out via Ably itself if our direct publish failed
  const store = authedPost("push", { room, update: b, clientId, ablyDone: !ablyDisabled && !!name && b.length < MAX_DIRECT }, { keepalive: true });
  store.catch(() => {}); // avoid transient unhandled-rejection noise; caller still receives it below
  await fast;
  if (!direct && !ablyDisabled && name && b.length < MAX_DIRECT) {
    // direct publish failed but server was told ablyDone -> ask server to fan out
    await authedPost("push", { room, update: b, clientId, ablyDone: false }, { keepalive: true });
  }
  return store;
}

export async function emitMesh(event, data) {
  if (!ablyDisabled) {
    try {
      await getAbly();
      const msg = { e: event, d: { ...(data || {}), originDeviceId: data?.deviceId }, c: clientId };
      const names = meshChannelNames();
      if (names.length) {
        await Promise.all(names.map((n) => ablyPublish(n, msg)));
        return { success: true };
      }
    } catch { /* fall through to server relay */ }
  }
  return authedPost("emit", { event, data, clientId });
}

/** Yjs provider over push/SSE. Same role as y-websocket's WebsocketProvider. */
export class VercelYjsProvider {
  constructor(ydoc, room, { onStatus } = {}) {
    this.doc = ydoc; this.room = room; this.onStatus = onStatus || (() => {});
    this.pending = []; this.flushTimer = null; this.flushing = false; this.destroyed = false; this.ready = false;

    this._onUpdate = (update, origin) => {
      if (origin === this) return;
      this.pending.push(update);
      if (!this.flushTimer) this.flushTimer = setTimeout(() => this.flush(), 15); // ~1 frame batching
    };
    ydoc.on("update", this._onUpdate);

    this.stop = openStream({
      room,
      onOpen: () => this.resync(),
      onClose: () => { this.ready = false; this.onStatus(navigator.onLine ? "syncing" : "offline"); },
      onMessage: (m) => { if (m.t === "u") Y.applyUpdate(ydoc, fromB64(m.u), this); },
    });
  }

  async flush() {
    this.flushTimer = null;
    if (this.flushing || this.destroyed || this.pending.length === 0) return;
    this.flushing = true;
    const merged = Y.mergeUpdates(this.pending);
    this.pending = [];
    try {
      await pushUpdate(this.room, merged);
    try {
      await pushUpdate(this.room, merged);
    } catch (e) {
      if (rtDisabled || /session_503/.test(String(e?.message))) {
        this.onStatus("synced");
        return;
      }
      this.pending.unshift(merged); // keep for retry; resync() also heals this
      this.onStatus(navigator.onLine ? "syncing" : "offline");
      this.flushTimer = setTimeout(() => this.flush(), 1500);
    } finally {
      this.flushing = false;
      if (this.pending.length && !this.flushTimer) this.flushTimer = setTimeout(() => this.flush(), 15);
    }
  }

  async resync() {
    if (rtDisabled) {
      this.ready = true;
      this.onStatus("synced");
      return;
    }
    try {
      const r = await syncRoom(this.room, Y.encodeStateVector(this.doc));
      if (r.update) Y.applyUpdate(this.doc, fromB64(r.update), this);
      // send whatever the server lacks (offline edits, failed pushes)
      const mine = Y.encodeStateAsUpdate(this.doc, r.sv ? fromB64(r.sv) : undefined);
      if (mine.length > 2) await pushUpdate(this.room, mine);
      this.ready = true;
      this.onStatus("synced");
    } catch (e) {
      if (rtDisabled || /session_503/.test(String(e?.message))) {
        this.ready = true;
        this.onStatus("synced");
        return;
      }
      this.onStatus(navigator.onLine ? "syncing" : "offline");
    }
  }

  connect() {} // reconnection is automatic (see openStream)

  destroy() {
    this.destroyed = true; clearTimeout(this.flushTimer);
    this.doc.off("update", this._onUpdate);
    this.stop && this.stop();
  }
}
