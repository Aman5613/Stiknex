// Storage Manager: placement, routing, capacity, drain, delete guards, TOTP gating. Runs without any real database.
import assert from 'node:assert/strict';
import speakeasy from 'speakeasy';
import jwt from 'jsonwebtoken';
process.env.JWT_SECRET = 'x'.repeat(48);
const pool = await import('../api/_utils/storage/pool.js');
const { seal, unseal } = await import('../api/_utils/storage/crypto.js');
const { default: handleStorage, setAdminFinder } = await import('../api/_utils/storage/handler.js');
const { JWT_SECRET } = await import('../api/_utils/secret.js');

let pass = 0; const t = async (n, f) => { await f(); pass++; console.log('ok -', n); };

// fake drivers: each "database" is a Map keyed by uri/url, limited only by what the test sets
const dbs = new Map();
const drivers = async (kind, secret) => {
  const key = secret.uri || secret.url; if (key.includes('bad')) throw new Error('auth failed');
  const d = dbs.get(key) || { data: new Map(), extra: 0 }; dbs.set(key, d);
  return { kind, d, async ping() { return true; }, async usage() { return { usedBytes: d.extra + [...d.data.values()].reduce((s, v) => s + v, 0), items: d.data.size }; }, async isEmpty() { return d.data.size === 0; }, async close() {} };
};
pool.configure({ metaStore: pool.memoryMeta(), drivers });
const MB = 1048576;
const add = (name, purpose, limitMB, kind = 'mongo', uri) => pool.addNode({ name, kind, purpose, limitMB, secret: kind === 'mongo' ? { uri: uri || `mongodb+srv://u:p@${name}.mongodb.net/db` } : { url: `https://${name}.upstash.io`, token: 't' } });

await t('credentials are encrypted and round-trip', () => { const s = seal({ uri: 'mongodb://a:secret@h/x' }); assert.ok(!s.includes('secret')); assert.equal(unseal(s).uri, 'mongodb://a:secret@h/x'); assert.throws(() => unseal(s.slice(0, -3) + 'AAA')); });

await t('name / secret validation', async () => {
  await assert.rejects(add('A', 'icons', 10), /Name/);
  await assert.rejects(pool.addNode({ name: 'bad-one', kind: 'mongo', purpose: 'icons', secret: { uri: 'http://x' } }), /MongoDB connection string/);
  await assert.rejects(pool.addNode({ name: 'bad-two', kind: 'mongo', purpose: 'oops', secret: { uri: 'mongodb://aaaaaaa' } }), /purpose/);
  await assert.rejects(pool.addNode({ name: 'bad-three', kind: 'mongo', purpose: 'icons', secret: { uri: 'mongodb+srv://u:p@bad.example/db' } }), /Could not connect/);
});

await t('same database cannot be added twice (one DB = one data type)', async () => {
  await add('icons-1', 'icons', 100);
  await assert.rejects(add('fonts-x', 'fonts', 100, 'mongo', 'mongodb+srv://other:pw@icons-1.mongodb.net/db'), /already added as "icons-1"/);
  await assert.rejects(add('icons-1', 'icons', 5, 'mongo', 'mongodb+srv://u:p@zzz.mongodb.net/db'), /already exists/);
});

await t('choose(): most free space, skips full / read-only / draining', () => {
  const n = (name, limit, used, extra = {}) => ({ _id: name, name, limitBytes: limit * MB, usedBytes: used * MB, status: 'active', readOnly: false, createdAt: '1', ...extra });
  assert.equal(pool.choose([n('a', 100, 80), n('b', 100, 10), n('c', 100, 50)], MB).name, 'b');
  assert.equal(pool.choose([n('a', 100, 91), n('b', 100, 0, { readOnly: true }), n('c', 100, 0, { status: 'draining' })], 5 * MB), null); // a only has 1 MB left under the 92% rule
  assert.equal(pool.choose([n('a', 100, 50), n('u', 0, 9999)], MB).name, 'u'); // unlimited node always has the most room
});

await t('assign(): same unit -> same node, even for parallel writers', async () => {
  await add('icons-2', 'icons', 100);
  const r = await Promise.all(Array.from({ length: 12 }, () => pool.assign('icons', 'lucide', { bytes: MB })));
  assert.equal(new Set(r.map((x) => x.name)).size, 1);
  assert.equal((await pool.resolve('icons', 'lucide')).name, r[0].name);
  assert.equal(await pool.resolve('icons', 'never-written'), null);
});

await t('data of one purpose never lands in another purpose\'s node', async () => {
  await add('fonts-1', 'fonts', 50);
  assert.equal((await pool.assign('fonts', 'inter', { bytes: MB })).purpose, 'fonts');
  await assert.rejects(pool.assign('classes', 'chunk-0', { bytes: 1 }), (e) => e.code === 'STORAGE_FULL'); // no classes node yet -> clear error, no fallback into icons
});

await t('fills the emptiest node, spills to a new one when the old one is full, adding a node raises capacity', async () => {
  await add('classes-1', 'classes', 10);
  const where = {}; let full = null;
  for (let i = 0; i < 20; i++) { try { const n = await pool.assign('classes', `c${i}`, { bytes: 2 * MB }); where[n.name] = (where[n.name] || 0) + 1; } catch (e) { full = e; break; } }
  assert.equal(where['classes-1'], 4); // 10 MB * 0.92 = 9.2 MB -> 4 units of 2 MB
  assert.equal(full.code, 'STORAGE_FULL');
  await add('classes-2', 'classes', 50);
  const n = await pool.assign('classes', 'c-new', { bytes: 2 * MB });
  assert.equal(n.name, 'classes-2');
  assert.equal((await pool.resolve('classes', 'c0')).name, 'classes-1'); // old data stays where it was
});

await t('delete is refused while the node holds data; drain moves it; then delete works', async () => {
  // fake adapter: moves a unit between fake DBs
  pool.registerAdapter('classes', 'mongo', {
    async copyUnit(src, dst, unit) { dst.d.data.set(unit, src.d.data.get(unit) || 0); },
    async dropUnit(src, unit) { src.d.data.delete(unit); },
  });
  const c1 = await pool.nodeByName('classes-1');
  for (const r of await pool.units('classes')) if (r.nodeId === c1._id) (await pool.handle(c1)).d.data.set(r.unit, 1000);
  await assert.rejects(pool.removeNode(c1._id), (e) => e.code === 'NOT_EMPTY' && /Move data out/.test(e.message));
  const r = await pool.drain(c1._id);
  assert.equal(r.moved, 4); assert.equal(r.left, 0);
  assert.equal((await pool.resolve('classes', 'c0')).name, 'classes-2');
  assert.equal((await pool.handle(await pool.nodeByName('classes-2'))).d.data.get('c0'), 1000);
  assert.equal((await pool.handle(c1)).d.data.size, 0);
  assert.equal(await pool.removeNode(c1._id), true);
  assert.equal(await pool.nodeByName('classes-1'), null);
});

await t('vector + redis nodes are separate pools of the same purpose', async () => {
  await add('icons-vec', 'icons', 100, 'vector'); await add('icons-cache-a', 'icons', 100, 'redis'); await add('icons-cache-b', 'icons', 100, 'redis');
  assert.equal((await pool.assign('icons', 'lucide', { kind: 'vector', bytes: 10 })).kind, 'vector');
  assert.equal((await pool.nodesFor('icons', 'mongo')).every((n) => n.kind === 'mongo'), true);
  assert.ok(await pool.cacheHandle('icons', 'k1'));
  assert.equal(await pool.cacheHandle('fonts', 'k1'), null); // no redis node for fonts -> caller falls back to memory
});

await t('rendezvous hashing: adding a cache node moves only ~1/N of the keys', () => {
  const mk = (k) => Array.from({ length: k }, (_, i) => ({ _id: `n${i}` }));
  const keys = Array.from({ length: 5000 }, (_, i) => `k${i}`);
  const before = keys.map((k) => pool.rendezvous(mk(4), k)._id), after = keys.map((k) => pool.rendezvous(mk(5), k)._id);
  const moved = keys.filter((_, i) => before[i] !== after[i]).length / keys.length;
  assert.ok(moved > 0.15 && moved < 0.26, `moved ${moved}`); // ideal 0.20
  assert.ok(keys.every((_, i) => after[i] === before[i] || after[i] === 'n4')); // keys only ever move TO the new node
});

// ---------- admin API gating ----------
const secret = speakeasy.generateSecret({ length: 20 }).base32;
const admin = { email: 'a@x.io', twoFactorSecret: secret, failedLoginAttempts: 0, lastStorageTotp: undefined, async save() {} };
setAdminFinder(async (e) => (e === admin.email ? admin : null));
const bearer = (role = 'admin') => 'Bearer ' + jwt.sign({ id: '1', email: admin.email, role }, JWT_SECRET, { expiresIn: '5m' });
const call = async (action, data = {}, { method = 'POST', auth = bearer() } = {}) => {
  let out; const res = { statusCode: 200, status(c) { this.statusCode = c; return this; }, json(b) { out = { code: this.statusCode, ...b }; return this; } };
  await handleStorage(action, { method, headers: auth ? { authorization: auth } : {}, body: data }, res); return out;
};
const code = (off = 0) => speakeasy.totp({ secret, encoding: 'base32', time: Date.now() / 1000 + off * 30 });

await t('API: no token / non-admin token rejected', async () => {
  assert.equal((await call('storage-overview', {}, { method: 'GET', auth: '' })).code, 401);
  assert.equal((await call('storage-overview', {}, { method: 'GET', auth: bearer('user') })).code, 401);
});
await t('API: overview never leaks credentials', async () => {
  const r = await call('storage-overview', {}, { method: 'GET' });
  assert.equal(r.code, 200); assert.ok(r.nodes.length >= 5);
  assert.ok(!/mongodb\+srv:\/\/|secret|token|"p@/.test(JSON.stringify(r)), 'no secrets in the response');
});
const newDb = { name: 'fonts-2', kind: 'mongo', purpose: 'fonts', limitMB: 300, secret: { uri: 'mongodb+srv://u:p@fonts-2.mongodb.net/f' } };
await t('API: add needs a valid authenticator code', async () => {
  assert.equal((await call('storage-add', newDb)).code, 401);
  assert.equal((await call('storage-add', { ...newDb, totp: '000000' })).code, 401);
  const ok = await call('storage-add', { ...newDb, totp: code() });
  assert.equal(ok.code, 200); assert.equal(ok.node.name, 'fonts-2'); assert.equal(ok.node.limitMB, 300);
});
await t('API: an authenticator code works only once', async () => {
  const c = code(1); // next window is accepted (window:1) but only once
  const r1 = await call('storage-update', { id: (await pool.nodeByName('fonts-2'))._id, limitMB: 500, totp: c });
  assert.equal(r1.code, 200);
  const r2 = await call('storage-update', { id: (await pool.nodeByName('fonts-2'))._id, limitMB: 600, totp: c });
  assert.equal(r2.code, 401);
  assert.equal((await pool.nodeByName('fonts-2')).limitBytes, 500 * MB);
});
await t('API: delete needs the exact DB name; read-only after repeated bad codes -> lock', async () => {
  const id = (await pool.nodeByName('fonts-2'))._id;
  const wrong = await call('storage-delete', { id, confirmName: 'fonts-3', totp: code(-1) });
  assert.equal(wrong.code, 400); assert.match(wrong.message, /exactly/);
  assert.ok(await pool.nodeByName('fonts-2'));
  const ok = await call('storage-delete', { id, confirmName: 'fonts-2', totp: code(-1) === admin.lastStorageTotp ? code() : code(-1) });
  assert.equal(ok.code, 200); assert.equal(await pool.nodeByName('fonts-2'), null);
  for (let i = 0; i < 5; i++) await call('storage-add', { ...newDb, name: 'fonts-9', totp: '111111' });
  const locked = await call('storage-add', { ...newDb, name: 'fonts-9', totp: code(0) });
  assert.equal(locked.code, 429);
});
await t('API: audit trail records bad attempts without secrets', async () => {
  const r = await call('storage-audit', {}, { method: 'GET' });
  assert.ok(r.items.some((i) => i.ok === false) && r.items.some((i) => i.action === 'storage-add' && i.ok));
  assert.ok(!JSON.stringify(r).includes('mongodb+srv'));
});
console.log(`\n${pass} storage tests passed`);
