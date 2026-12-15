// Stiknex Storage Pool
// -------------------------------------------------------------------------------------------------
// The only database the app is configured with is MONGODB_URI (the "main" DB = control plane).
// Everything else (icons / fonts / css classes data, vector indexes, caches) lives in "nodes" that the admin
// adds at runtime. Rules:
//   * one node = one KIND (mongo | vector | redis) and one PURPOSE (classes | icons | fonts). Never mixed.
//   * unlimited nodes per purpose. Each has a manual capacity limit (limitBytes) the admin can raise/lower.
//   * Placement: data is written in "units" (an icon set, a font family, a class chunk). A unit is routed to ONE node:
//     the writable node of that purpose with the most free space (worst-fit => new nodes fill first, nothing hits the ceiling).
//     The decision is stored as a route ({purpose,kind,unit} -> node) with an atomic insert-if-absent, so concurrent
//     serverless instances always agree. Reads follow the route (O(1), cached in memory).
//   * Vector reads fan out to every vector node of the purpose and merge by score; Redis (cache) uses rendezvous hashing.
//   * Draining a node moves its units to the other nodes before it can be removed.
import crypto from 'node:crypto';
import { hint, seal, unseal } from './crypto.js';
import { memoryMeta, mongoMeta } from './meta.js';

export const PURPOSES = ['classes', 'icons', 'fonts', 'realtime'];
export const KINDS = ['mongo', 'vector', 'redis'];
const SAFETY = 0.92; // never plan to use more than 92% of the limit the admin typed
const NODE_TTL = 20_000; const ROUTE_TTL = 300_000; const USAGE_TTL = 60_000;

export class StorageFullError extends Error {
  constructor(purpose, kind) { super(`No ${kind} database with free space for "${purpose}". Add one in Admin -> Storage.`); this.code = 'STORAGE_FULL'; this.purpose = purpose; this.kind = kind; }
}

let meta = null;
let driverFactory = null; // tests replace it
const state = { nodes: null, nodesAt: 0, routes: new Map(), handles: new Map(), adapters: new Map() };

export function configure({ metaStore, drivers } = {}) { if (metaStore) meta = metaStore; if (drivers) driverFactory = drivers; invalidate(true); }
const M = () => (meta ||= mongoMeta());
export const invalidate = (all = false) => { state.nodes = null; state.nodesAt = 0; if (all) { state.routes.clear(); for (const h of state.handles.values()) h.then?.((x) => x.close?.()).catch?.(() => {}); state.handles.clear(); } };

async function driver(kind, secret) {
  if (driverFactory) return driverFactory(kind, secret);
  const mod = await import(`./drivers/${kind}.js`);
  return mod.connect(secret);
}

// ---------- nodes ----------
export async function nodes() {
  if (state.nodes && Date.now() - state.nodesAt < NODE_TTL) return state.nodes;
  state.nodes = await M().listNodes(); state.nodesAt = Date.now();
  return state.nodes;
}
export const nodeById = async (id) => (await nodes()).find((n) => n._id === id) || null;
export const nodeByName = async (name) => (await nodes()).find((n) => n.name === name) || null;
export async function nodesFor(purpose, kind = 'mongo') { return (await nodes()).filter((n) => n.purpose === purpose && n.kind === kind && n.status !== 'offline'); }

export async function handle(node) {
  const n = typeof node === 'string' ? await nodeById(node) : node;
  if (!n) throw new Error('storage node not found');
  let p = state.handles.get(n._id);
  if (!p) {
    p = driver(n.kind, unseal(n.secret));
    state.handles.set(n._id, p);
    p.catch(() => state.handles.delete(n._id));
  }
  return p;
}

export function validateNodeInput({ name, kind, purpose, secret, limitMB }) {
  if (!/^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/.test(String(name || ''))) throw badRequest('Name: 3-40 chars, small letters, digits and "-" only (example: icons-mongo-1).');
  if (!KINDS.includes(kind)) throw badRequest('kind must be mongo, vector or redis.');
  if (!PURPOSES.includes(purpose)) throw badRequest('purpose must be classes, icons or fonts.');
  if (kind === 'mongo') { if (!/^mongodb(\+srv)?:\/\/.{6,}/.test(String(secret?.uri || ''))) throw badRequest('A valid MongoDB connection string (mongodb:// or mongodb+srv://) is required.'); }
  else if (!/^https:\/\/.{4,}/.test(String(secret?.url || '')) || !String(secret?.token || '').length) throw badRequest('REST URL (https://...) and token are required.');
  const lim = Number(limitMB); if (!Number.isFinite(lim) || lim < 0 || lim > 50_000_000) throw badRequest('Capacity limit must be a number of MB (0 = unlimited).');
}
const badRequest = (m) => Object.assign(new Error(m), { status: 400 });

/** Connect, ping and make sure the node is usable and not already used by another purpose/kind. */
export async function testSecret(kind, secret) {
  const h = await driver(kind, secret);
  try { await h.ping(); const u = await h.usage(); return { ok: true, usage: u, empty: await h.isEmpty() }; } finally { await h.close?.(); }
}

export async function addNode({ name, kind, purpose, secret, limitMB = 0, createdBy = 'admin' }) {
  validateNodeInput({ name, kind, purpose, secret, limitMB });
  if (await nodeByName(name)) throw badRequest(`A node named "${name}" already exists.`);
  // the same database must never be registered twice (it would mix two purposes in one DB)
  const fp = fingerprint(kind, secret);
  for (const n of await nodes()) if (n.kind === kind && fingerprint(n.kind, unseal(n.secret)) === fp) throw badRequest(`This database is already added as "${n.name}" (${n.purpose}). One database can hold only one type of data.`);
  const t = await testSecret(kind, secret).catch((e) => { throw badRequest(`Could not connect: ${String(e.message).slice(0, 160)}`); });
  const node = { _id: crypto.randomUUID(), name, kind, purpose, secret: seal(secret), hint: hint(kind, secret), limitBytes: Math.round(Number(limitMB) * 1048576), readOnly: false, status: 'active', usedBytes: t.usage.usedBytes, items: t.usage.items, usageAt: new Date(), createdBy };
  await M().insertNode(node); invalidate();
  return { ...publicNode(node), empty: t.empty };
}

const fingerprint = (kind, s) => crypto.createHash('sha256').update(kind === 'mongo' ? String(s.uri).replace(/\/\/[^@]*@/, '//').split('?')[0].toLowerCase() : String(s.url).toLowerCase()).digest('hex');

export async function updateNode(id, { limitMB, readOnly, name } = {}) {
  const patch = {};
  if (limitMB !== undefined) { const v = Number(limitMB); if (!Number.isFinite(v) || v < 0) throw badRequest('Invalid capacity.'); patch.limitBytes = Math.round(v * 1048576); }
  if (readOnly !== undefined) patch.readOnly = !!readOnly;
  if (name !== undefined) { if (!/^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/.test(name)) throw badRequest('Invalid name.'); if ((await nodes()).some((n) => n.name === name && n._id !== id)) throw badRequest('Name already used.'); patch.name = name; }
  await M().updateNode(id, patch); invalidate();
}

export const publicNode = (n) => ({ id: n._id, name: n.name, kind: n.kind, purpose: n.purpose, hint: n.hint, status: n.status, readOnly: !!n.readOnly, limitMB: Math.round((n.limitBytes || 0) / 1048576), usedMB: +((n.usedBytes || 0) / 1048576).toFixed(2), items: n.items || 0, usageAt: n.usageAt, createdAt: n.createdAt, percent: n.limitBytes ? Math.min(100, Math.round((n.usedBytes / n.limitBytes) * 100)) : null });

export async function refreshUsage(id, { force = false } = {}) {
  const n = await nodeById(id); if (!n) return null;
  if (!force && n.usageAt && Date.now() - new Date(n.usageAt) < USAGE_TTL) return n;
  try {
    const u = await Promise.race([(await handle(n)).usage(), new Promise((_, r) => setTimeout(() => r(new Error('usage timeout')), 6000))]);
    const patch = { usedBytes: u.usedBytes, items: u.items, usageAt: new Date(), status: n.status === 'offline' ? 'active' : n.status };
    await M().updateNode(id, patch); Object.assign(n, patch);
  } catch { /* keep the last known numbers */ }
  return n;
}

// ---------- placement ----------
export function freeBytes(n) { return n.limitBytes ? Math.max(0, n.limitBytes * SAFETY - (n.usedBytes || 0)) : Number.MAX_SAFE_INTEGER / 2; }

/** Pure function (unit-tested): best node for `bytes` more data = writable node with the most free space. */
export function choose(list, bytes = 0) {
  const ok = list.filter((n) => n.status === 'active' && !n.readOnly && freeBytes(n) >= bytes);
  if (!ok.length) return null;
  return ok.sort((a, b) => freeBytes(b) - freeBytes(a) || String(a.createdAt) .localeCompare(String(b.createdAt)) || a.name.localeCompare(b.name))[0];
}

const rkey = (purpose, kind, unit) => `${purpose}:${kind}:${unit}`;

/** Where does this unit live? (null if it was never written) */
export async function locate(purpose, unit, kind = 'mongo') {
  const k = rkey(purpose, kind, unit);
  const c = state.routes.get(k);
  if (c && c.x > Date.now()) return c.nodeId;
  const r = await M().getRoute(k);
  if (!r) return null;
  state.routes.set(k, { nodeId: r.nodeId, x: Date.now() + ROUTE_TTL });
  return r.nodeId;
}

/** Route a unit to a node (existing route wins). `bytes` = estimated size of what is about to be written. */
export async function assign(purpose, unit, { kind = 'mongo', bytes = 0 } = {}) {
  const existing = await locate(purpose, unit, kind);
  if (existing) { const n = await nodeById(existing); if (n && n.status !== 'offline') return n; }
  let cands = await nodesFor(purpose, kind);
  await Promise.all(cands.map((n) => refreshUsage(n._id)));
  cands = await nodesFor(purpose, kind);
  const pick = choose(cands, bytes);
  if (!pick) throw new StorageFullError(purpose, kind);
  const k = rkey(purpose, kind, unit);
  const r = await M().upsertRouteIfAbsent({ _id: k, purpose, kind, unit, nodeId: pick._id, bytes });
  state.routes.set(k, { nodeId: r.nodeId, x: Date.now() + ROUTE_TTL });
  const node = await nodeById(r.nodeId);
  if (node && bytes) node.usedBytes = (node.usedBytes || 0) + bytes; // optimistic, real value arrives with the next refresh
  return node;
}

/** optimistic usage bump after a write; the real number arrives with the next usage refresh */
export function bump(nodeId, bytes) { const n = state.nodes?.find((x) => x._id === nodeId); if (n) n.usedBytes = (n.usedBytes || 0) + bytes; }
export async function resolve(purpose, unit, kind = 'mongo') { const id = await locate(purpose, unit, kind); return id ? nodeById(id) : null; }
export async function conn(purpose, unit, { kind = 'mongo', write = false, bytes = 0 } = {}) {
  const n = write ? await assign(purpose, unit, { kind, bytes }) : await resolve(purpose, unit, kind);
  return n ? { node: n, h: await handle(n) } : null;
}
export async function everyHandle(purpose, kind = 'mongo') { return Promise.all((await nodesFor(purpose, kind)).map(async (n) => ({ node: n, h: await handle(n) }))); }
export async function setBytes(purpose, unit, bytes, kind = 'mongo') { const k = rkey(purpose, kind, unit); const r = await M().getRoute(k); if (r) await M().setRoute({ ...r, bytes }); }
export async function dropRoute(purpose, unit, kind = 'mongo') { const k = rkey(purpose, kind, unit); state.routes.delete(k); await M().deleteRoute(k); }
export async function units(purpose, kind = 'mongo') { return M().routesOfPurpose(purpose, kind); }

// ---------- cache (redis) : rendezvous hashing ----------
const score = (nodeId, key) => crypto.createHash('md5').update(nodeId + '|' + key).digest().readUInt32BE(0);
export function rendezvous(list, key) { let best = null; let bs = -1; for (const n of list) { const s = score(n._id, key); if (s > bs) { bs = s; best = n; } } return best; }
export async function cacheHandle(purpose, key) {
  const list = (await nodesFor(purpose, 'redis')).filter((n) => n.status === 'active');
  const n = rendezvous(list, key);
  return n ? handle(n) : null;
}

// ---------- drain + delete ----------
export function registerAdapter(purpose, kind, adapter) { state.adapters.set(`${purpose}:${kind}`, adapter); }

/** Move every unit of `nodeId` to other nodes of the same purpose+kind. Resumable: each unit is committed separately. */
export async function drain(nodeId, { onProgress } = {}) {
  const n = await nodeById(nodeId); if (!n) throw badRequest('Node not found.');
  if (n.kind === 'redis') return { moved: 0, left: 0 }; // cache: nothing to move
  const ad = state.adapters.get(`${n.purpose}:${n.kind}`);
  if (!ad) throw badRequest(`Moving ${n.purpose}/${n.kind} data is not supported yet.`);
  await M().updateNode(n._id, { status: 'draining' }); invalidate();
  const rs = await M().routesOfNode(n._id); let moved = 0;
  for (const r of rs) {
    const cands = (await nodesFor(n.purpose, n.kind)).filter((x) => x._id !== n._id);
    await Promise.all(cands.map((x) => refreshUsage(x._id)));
    const dest = choose(await nodesFor(n.purpose, n.kind).then((l) => l.filter((x) => x._id !== n._id)), r.bytes || 0);
    if (!dest) throw new StorageFullError(n.purpose, n.kind);
    await ad.copyUnit(await handle(n), await handle(dest), r.unit);
    await M().setRoute({ ...r, nodeId: dest._id }); state.routes.delete(r._id);
    await ad.dropUnit(await handle(n), r.unit).catch(() => {});
    moved++; onProgress?.({ moved, total: rs.length, unit: r.unit });
  }
  invalidate();
  return { moved, left: await M().countRoutes(n._id) };
}

export async function removeNode(id) {
  const n = await nodeById(id); if (!n) throw badRequest('Node not found.');
  const left = n.kind === 'redis' ? 0 : await M().countRoutes(id);
  if (left) throw Object.assign(new Error(`"${n.name}" still holds ${left} unit(s) of ${n.purpose} data. Run "Move data out" first (the data is never deleted silently).`), { status: 409, code: 'NOT_EMPTY' });
  const h = state.handles.get(id); if (h) (await h.catch(() => null))?.close?.();
  state.handles.delete(id); await M().deleteNode(id); invalidate();
  return true;
}

export const audit = (a) => M().addAudit(a).catch(() => {});
export const listAudit = (n) => M().listAudit(n);
export { memoryMeta, mongoMeta };
export async function overview() {
  const list = await nodes();
  await Promise.all(list.map((n) => refreshUsage(n._id)));
  const fresh = await nodes();
  const by = {};
  for (const p of PURPOSES) {
    const ns = fresh.filter((n) => n.purpose === p);
    const lim = ns.filter((n) => n.limitBytes);
    by[p] = { nodes: ns.length, usedMB: +(ns.reduce((s, n) => s + (n.usedBytes || 0), 0) / 1048576).toFixed(1), limitMB: Math.round(lim.reduce((s, n) => s + n.limitBytes, 0) / 1048576), unlimited: ns.some((n) => !n.limitBytes), hasMongo: ns.some((n) => n.kind === 'mongo' && n.status === 'active' && !n.readOnly) };
  }
  return { nodes: fresh.map(publicNode), purposes: by };
}
