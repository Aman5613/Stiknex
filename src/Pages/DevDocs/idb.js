// Tiny local-first cache: memory -> IndexedDB (stale-while-revalidate) -> network.
const mem = new Map();
const open = () => new Promise((res, rej) => {
  if (typeof indexedDB === 'undefined') return rej(new Error('no idb'));
  const r = indexedDB.open('stiknex-devdocs', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('kv');
  r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
});
const idbGet = (k) => open().then((db) => new Promise((res) => { const q = db.transaction('kv').objectStore('kv').get(k); q.onsuccess = () => res(q.result); q.onerror = () => res(undefined); })).catch(() => undefined);
const idbSet = (k, v) => open().then((db) => { db.transaction('kv', 'readwrite').objectStore('kv').put(v, k); }).catch(() => {});

/** onData(data) is called with cached data immediately (if any) and again with fresh data. */
export async function cached(key, fetcher, onData) {
  if (mem.has(key)) onData(mem.get(key));
  else { const old = await idbGet(key); if (old) { mem.set(key, old); onData(old); } }
  try { const fresh = await fetcher(); mem.set(key, fresh); idbSet(key, fresh); onData(fresh); } catch (e) { if (!mem.has(key)) throw e; }
}
