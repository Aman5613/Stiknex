// Phase 5 client: AI tasks, semantic search, background indexing, Blob uploads, presence, backups.
// Works for logged-in accounts (JWT) and for paired devices (sync identity). Nothing here changes the UI.

const API = "/api/auth";

function readCreds() {
  let token = null;
  let identity = null;
  try { token = localStorage.getItem("stiknex_token"); } catch { /* private mode */ }
  try { identity = JSON.parse(localStorage.getItem("stiknex_sync_identity") || "null"); } catch { /* ignore */ }
  return { token, identity };
}

export function hasAiAccess() {
  const { token, identity } = readCreds();
  return !!(token || (identity?.syncGroupId && identity?.deviceToken));
}

/** Sending note text to our server (Gemini + Vector) is only done for signed-in accounts or after explicit consent. */
export function aiIndexingAllowed() {
  const { token } = readCreds();
  let consent = false;
  try { consent = localStorage.getItem("stiknex_ai_consent") === "1"; } catch { /* ignore */ }
  return !!token || consent;
}
export function setAiConsent(on) {
  try { localStorage.setItem("stiknex_ai_consent", on ? "1" : "0"); } catch { /* ignore */ }
}

async function post(action, body = {}, timeoutMs = 25000) {
  const { token, identity } = readCreds();
  const payload = { ...body };
  if (identity?.syncGroupId && identity?.deviceToken) {
    payload.syncGroupId = identity.syncGroupId;
    payload.deviceId = identity.deviceId;
    payload.deviceToken = identity.deviceToken;
  }
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(`${API}?action=${action}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify(payload),
      signal: ctrl.signal,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.success === false) {
      const err = new Error(data.error || `Request failed (${res.status})`);
      err.status = res.status;
      throw err;
    }
    return data;
  } catch (e) {
    if (e.name === "AbortError") throw new Error("The AI took too long. Please try again.");
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

// ---------- AI tasks ----------
// task: summarize | rewrite | fix | expand | shorten | translate | explain-code | fix-code | title | tags | todos
export const aiRun = (task, text, options = {}) => post("ai-run", { task, text, options }).then((d) => d.result);
export const aiWhiteboardToText = (pngDataUrl) => post("ai-run", { task: "whiteboard-to-text", image: pngDataUrl }).then((d) => d.result);
export const aiParseTimeline = (text) => {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const weekday = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"][now.getDay()];
  return post("ai-run", { task: "timeline", text, options: { today, weekday } }, 20000).then((d) => d.result || []);
};
export const aiAsk = (question) => post("ai-ask", { question }).then((d) => d.result);

// ---------- Semantic search ----------
export const semanticSearch = (query, { kind, topK = 8 } = {}) =>
  post("vec-search", { query, kind, topK }, 12000).then((d) => d.results || []);

const stripHtml = (h = "") =>
  String(h).replace(/<style[\s\S]*?<\/style>|<script[\s\S]*?<\/script>/gi, " ").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();

const pendingIndex = new Map();
const pendingDelete = new Set();
let indexTimer = null;

async function flushIndex() {
  indexTimer = null;
  if (!hasAiAccess() || !aiIndexingAllowed()) { pendingIndex.clear(); pendingDelete.clear(); return; }
  const items = [...pendingIndex.values()].slice(0, 20);
  items.forEach((i) => pendingIndex.delete(i.id));
  const del = [...pendingDelete].slice(0, 100);
  del.forEach((i) => pendingDelete.delete(i));
  try {
    if (items.length) await post("vec-upsert", { items }, 30000);
    if (del.length) await post("vec-delete", { ids: del }, 15000);
  } catch (e) {
    // 503 = vector not configured on the server; anything else: retry later once
    if (e.status !== 503 && e.status !== 401) items.forEach((i) => pendingIndex.set(i.id, i));
  }
  if ((pendingIndex.size || pendingDelete.size) && !indexTimer) indexTimer = setTimeout(flushIndex, 8000);
}

/** Debounced, batched, invisible. id must match the command-palette ids: "sticky:<id>" / "notebook:<id>". */
export function queueIndex({ id, title, html, text, kind }) {
  if (!id || !hasAiAccess() || !aiIndexingAllowed()) return;
  const body = text != null ? String(text) : stripHtml(html);
  if ((body + (title || "")).trim().length < 3) { pendingDelete.add(id); }
  else { pendingDelete.delete(id); pendingIndex.set(id, { id, title: title || "", text: body.slice(0, 6000), kind, updatedAt: Date.now() }); }
  if (!indexTimer) indexTimer = setTimeout(flushIndex, 3500);
}
export function queueUnindex(id) {
  if (!id || !hasAiAccess() || !aiIndexingAllowed()) return;
  pendingIndex.delete(id);
  pendingDelete.add(id);
  if (!indexTimer) indexTimer = setTimeout(flushIndex, 3500);
}

// ---------- Blob uploads ----------
export function blobFromDataUrl(dataUrl, name = "file") {
  return post("blob-upload", { dataUrl, name }, 45000).then((d) => d.url);
}

// ---------- Version history (encrypted snapshots) ----------
export const listBackups = () => post("backup-list", {}).then((d) => d.backups || []);

// ---------- Presence: which of my devices are online ----------
let presenceTimer = null;
export function startPresence(getName, onDevices) {
  stopPresence();
  const beat = async () => {
    if (document.hidden || !hasAiAccess()) return;
    try {
      const d = await post("presence-ping", { deviceName: getName?.() }, 8000);
      onDevices?.(d.devices || []);
    } catch { /* offline: try again next tick */ }
  };
  beat();
  presenceTimer = setInterval(beat, 30000);
  document.addEventListener("visibilitychange", beat);
  return stopPresence;
}
export function stopPresence() {
  if (presenceTimer) clearInterval(presenceTimer);
  presenceTimer = null;
}

// Console/dev hook so features can be tried (and wired to buttons later) without touching the UI:
//   await window.stiknexAI.run("summarize", "long text...")
if (typeof window !== "undefined") {
  window.stiknexAI = { run: aiRun, ask: aiAsk, search: semanticSearch, whiteboardToText: aiWhiteboardToText, backups: listBackups, setConsent: setAiConsent };
}

// Generic authenticated POST to /api/auth (used by other services, e.g. cloneService).
export { post as apiPost };
