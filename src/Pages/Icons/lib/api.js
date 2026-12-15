// Local-first API client: memory -> IndexedDB (stale-while-revalidate) -> network.
// A repeat visit paints instantly from IndexedDB, then refreshes in the background. Works offline for anything seen before.
const BASE = (import.meta.env.VITE_ICONS_API || '/icon-api').replace(/\/$/, '');
export const CDN = (import.meta.env.VITE_CDN_URL || (typeof window !== 'undefined' ? window.location.origin : 'https://stiknex.site') + '/icon-api').replace(/\/$/, '');
export const MAIN_SITE = 'https://stiknex.site';

const mem = new Map(); // url -> Promise (dedupes parallel requests)
const LS = 'sx3:';
const DB = 'sx-icon-cache', STORE = 'kv', VERSION = 2;

const build = (path, params = {}) => {
  const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== '' && v != null)).toString();
  return `${BASE}${path}${qs ? `?${qs}` : ''}`;
};
const ttlFor = (path) => (path.startsWith('/api/icon/') || path.startsWith('/api/lottie/') ? 7 * 864e5 : path === '/api/sets' || path === '/api/licenses' ? 864e5 : 10 * 6e4);
const persistable = (path, params) => path === '/api/sets' || ((path === '/api/search' || path === '/api/packs') && Number(params.page || 1) === 1 && !params.q && !params.cat);
const lsGet = (k) => { try { const r = localStorage.getItem(LS + k); return r ? JSON.parse(r) : null; } catch { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(LS + k, JSON.stringify(v)); } catch { /* quota */ } };

let dbp = null;
const openDb = () => (dbp ||= new Promise((res) => {
  if (typeof indexedDB === 'undefined') return res(null);
  const r = indexedDB.open(DB, VERSION);
  r.onupgradeneeded = (e) => {
    const db = r.result;
    if (db.objectStoreNames.contains(STORE)) db.deleteObjectStore(STORE);
    db.createObjectStore(STORE);
  };
  r.onsuccess = () => res(r.result);
  r.onerror = () => res(null);
}));
const idb = async (mode, fn) => {
  const db = await openDb();
  if (!db) return null;
  return new Promise((res) => { try { const t = db.transaction(STORE, mode); const rq = fn(t.objectStore(STORE)); t.oncomplete = () => res(rq?.result ?? null); t.onerror = () => res(null); } catch { res(null); } });
};
const idbGet = (k) => idb('readonly', (s) => s.get(k));
const idbSet = (k, v) => idb('readwrite', (s) => s.put(v, k));

function fetchJson(url, ms = 15000) {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), ms);
  return fetch(url, { signal: c.signal })
    .then((r) => { if (!r.ok) throw new Error(`API ${r.status}`); return r.json(); })
    .finally(() => clearTimeout(t));
}

function get(path, params = {}) {
  const url = build(path, params);
  if (mem.has(url)) return mem.get(url);
  const net = () => fetchJson(url).then((j) => {
    const empty = (path === '/api/search' && !j?.items?.length) || (path === '/api/packs' && !j?.packs?.length);
    if (!empty) { idbSet(url, { v: j, t: Date.now() }); if (persistable(path, params)) lsSet(url, j); }
    return j;
  });
  const p = idbGet(url).then((hit) => {
    if (hit && hit.v) {
      if (Date.now() - hit.t > ttlFor(path)) net().catch(() => {}); // stale: refresh quietly for the next visit
      return hit.v;
    }
    return net();
  }).catch(() => net());
  if (mem.size > 400) mem.delete(mem.keys().next().value);
  mem.set(url, p);
  p.catch(() => mem.delete(url));
  return p;
}

const peek = (path, params) => lsGet(build(path, params));

export const api = {
  search: (p) => get('/api/search', p),
  packs: (p) => get('/api/packs', p),
  sets: () => get('/api/sets'),
  stats: () => get('/api/stats'),
  licenses: () => get('/api/licenses'),
  lottie: (set, name) => get(`/api/lottie/${set}/${name}`),
  icon: (set, name) => get(`/api/icon/${set}/${name}`),
  peekSearch: (p) => peek('/api/search', p),
  peekPacks: (p) => peek('/api/packs', p),
  peekSets: () => peek('/api/sets'),
};
export const fmt = (n) => (n == null ? '–' : new Intl.NumberFormat('en').format(n));
