import { fileURLToPath as __f } from 'url';
import __p from 'path';
const ROOT = __p.resolve(__p.dirname(__f(import.meta.url)), '..') + '/';
// Phase 7: simulates "device B is offline while A edits, then B reconnects" using the real Yjs
// encode/merge/diff logic from api/rt.js (push + sync actions), against an in-memory Redis mock.
import * as Y from 'yjs';
import jwt from 'jsonwebtoken';
process.env.JWT_SECRET = 'testsecret';
process.env.UPSTASH_REDIS_REST_URL = 'http://unused';
process.env.UPSTASH_REDIS_REST_TOKEN = 'x';

// ---- fake Upstash Redis client matching the subset rt.js uses ----
const lists = new Map();
function FakeRedis() {
  return {
    lrange: async (k) => lists.get(k) || [],
    rpush: async (k, v) => { const a = lists.get(k) || []; a.push(v); lists.set(k, a); return a.length; },
    llen: async (k) => (lists.get(k) || []).length,
    pipeline() {
      const ops = [];
      return {
        publish: () => ops.push('pub'),
        rpush: (k, v) => ops.push(['rpush', k, v]),
        llen: (k) => ops.push(['llen', k]),
        async exec() {
          const res2 = [];
          for (const op of ops) {
            if (op === 'pub') res2.push(1);
            else if (op[0] === 'rpush') { const a = lists.get(op[1]) || []; a.push(op[2]); lists.set(op[1], a); res2.push(a.length); }
            else if (op[0] === 'llen') res2.push((lists.get(op[1]) || []).length);
          }
          return res2;
        },
      };
    },
  };
}

// ---- import rt.js internals via a lightly patched copy (swap the real @upstash/redis for the fake) ----
const fs = await import('fs');
let src = fs.readFileSync(ROOT + 'api/rt.js', 'utf8');
src = src.replace("import { Redis } from '@upstash/redis';", "");
src = src.replace(
  /const redis =[\s\S]*?: null;/,
  'const redis = globalThis.__FAKE_REDIS__;'
);
src = src.replace("import * as Ably from 'ably';", "");
src = src.replace(/const ablyRest = [\s\S]*?: null;/, 'const ablyRest = null;');
src = src.replace("import connectToDatabase from './_utils/db.js';", "const connectToDatabase = async () => {};");
src = src.replace("import NotebookSync from './_models/NotebookSync.js';", "const NotebookSync = { findOne: async () => null };");
const outPath = ROOT + 'api/_rt.test-build.mjs';
globalThis.__FAKE_REDIS__ = FakeRedis();
fs.writeFileSync(outPath, src);
const rtMod = await import(outPath);
fs.unlinkSync(outPath);
const handler = rtMod.default;

function mkReqRes(body, auth) {
  const out = { status(c) { out.code = c; return out; }, json(j) { out.body = j; return out; }, setHeader() {} };
  return [{ method: 'POST', headers: auth ? { authorization: `Bearer ${auth}` } : {}, query: { action: body.__action }, body }, out];
}
async function call(action, body, token) {
  const [req, res] = mkReqRes({ ...body, __action: action }, token);
  await handler(req, res);
  return res.body;
}

// --- set up: a device session for a paired sync group "g1" ---
const sessionToken = jwt.sign({ typ: 'rt', u: null, g: 'g1', d: 'deviceA' }, 'testsecret', { expiresIn: 3600 });

// A's doc: starts with "Hello"
const docA = new Y.Doc();
docA.getText('t').insert(0, 'Hello');
const b64 = (u) => Buffer.from(u).toString('base64');
const unb64 = (s) => new Uint8Array(Buffer.from(s, 'base64'));

// B goes offline right here, with the same starting content
const docB = new Y.Doc();
Y.applyUpdate(docB, Y.encodeStateAsUpdate(docA));
const svB_atDisconnect = Y.encodeStateVectorFromUpdate(Y.encodeStateAsUpdate(docB));

// --- A keeps editing and PUSHing to the server while B is offline ---
for (const word of [' World', '!', ' (edited by A)']) {
  const before = Y.encodeStateVectorFromUpdate(Y.encodeStateAsUpdate(docA));
  docA.getText('t').insert(docA.getText('t').length, word);
  const update = Y.diffUpdate(Y.encodeStateAsUpdate(docA), before);
  const r = await call('push', { room: 'sync_g1_note_1', update: b64(update), clientId: 'A' }, sessionToken);
  if (!r.success) throw new Error('push failed: ' + JSON.stringify(r));
}

console.log('A content before B reconnects:', JSON.stringify(docA.getText('t').toString()));

// --- B reconnects: asks the server for a catch-up diff from its last known state vector ---
const syncResult = await call('sync', { room: 'sync_g1_note_1', sv: b64(svB_atDisconnect) }, sessionToken);
if (syncResult.update) Y.applyUpdate(docB, unb64(syncResult.update));

const caughtUp = docB.getText('t').toString() === docA.getText('t').toString();
console.log(caughtUp ? 'PASS' : 'FAIL', 'B catches up to exactly what A wrote while offline:', JSON.stringify(docB.getText('t').toString()));

// --- B, now online, makes its own edit; both converge via another push+sync (concurrent edit merge) ---
const beforeB = Y.encodeStateVectorFromUpdate(Y.encodeStateAsUpdate(docB));
docB.getText('t').insert(0, '[B] ');
const updateB = Y.diffUpdate(Y.encodeStateAsUpdate(docB), beforeB);
await call('push', { room: 'sync_g1_note_1', update: b64(updateB), clientId: 'B' }, sessionToken);

const svA = Y.encodeStateVectorFromUpdate(Y.encodeStateAsUpdate(docA));
const syncA = await call('sync', { room: 'sync_g1_note_1', sv: b64(svA) }, sessionToken);
if (syncA.update) Y.applyUpdate(docA, unb64(syncA.update));
const converged = docA.getText('t').toString() === docB.getText('t').toString();
console.log(converged ? 'PASS' : 'FAIL', "A pulls B's edit too (both devices converge):", JSON.stringify(docA.getText('t').toString()));

// --- wrong session (different sync group) cannot read/catch-up on this room ---
const strangerToken = jwt.sign({ typ: 'rt', u: null, g: 'g2', d: 'deviceX' }, 'testsecret', { expiresIn: 3600 });
const blocked = await call('sync', { room: 'sync_g1_note_1', sv: '' }, strangerToken);
console.log(blocked.success === false ? 'PASS' : 'FAIL', 'a different sync group cannot read this room:', JSON.stringify(blocked));
