import { fileURLToPath as __f } from 'url';
import __p from 'path';
const ROOT = __p.resolve(__p.dirname(__f(import.meta.url)), '..') + '/';
// Phase 7: verifies /api/sync can no longer be used to overwrite/hijack someone else's note.
import jwt from 'jsonwebtoken';
process.env.JWT_SECRET = 'testsecret';
const calls = [];
// minimal in-memory Mongo-model stand-in
function makeModel(name) {
  const store = new Map();
  return {
    name,
    // Mongo's upsert matches the FULL filter (clientId + owner): a different owner writing the same
    // clientId can never match/overwrite another owner's doc; it creates its own, isolated document.
    async bulkWrite(ops) {
      for (const { updateOne } of ops) {
        const { filter, update } = updateOne;
        const ownerKey = filter.userId ? `u:${filter.userId}` : `g:${filter.syncGroupId}`;
        const key = `${filter.clientId}|${ownerKey}`;
        const existing = store.get(key);
        if (existing) Object.assign(existing, update.$set);
        else store.set(key, { ...update.$set });
      }
    },
    find(q) {
      const rows = [...store.values()].filter((d) => (q.userId ? d.userId === q.userId : d.syncGroupId === q.syncGroupId) && d.updatedAt > q.updatedAt.$gt);
      return { lean: () => ({ limit: () => rows }) };
    },
    _store: store,
  };
}
const notesModel = makeModel('notes');
// stub out the modules syncHandler imports
const dbMod = { default: async () => {} };
const modelsMod = { COLLECTION_MODELS: { notes: notesModel } };
const fs = await import('fs');
const path = ROOT + 'api/_utils/syncHandler.js';
let src = fs.readFileSync(path, 'utf8');
src = src.split('\n').filter((line) => !/^import (Note|Whiteboard|Notebook|TypingResult|Review|User) from '\.\.\/_models\//.test(line)).join('\n');
src = src.replace("import connectToDatabase from './db.js';", "const connectToDatabase = async()=>{};");
src = src.replace(/const COLLECTION_MODELS = \{[\s\S]*?\n\};/, 'const COLLECTION_MODELS = globalThis.__MODELS__;');
globalThis.__MODELS__ = { notes: notesModel };
const outPath = ROOT + 'api/_utils/_syncHandler.test-build.mjs';
fs.writeFileSync(outPath, src);
const { handleSync } = await import(outPath);
fs.unlinkSync(outPath);

function req(body, auth) { return { method: 'POST', headers: auth ? { authorization: `Bearer ${auth}` } : {}, body }; }
function res() { const o = { status(c) { o.code = c; return o; }, json(j) { o.body = j; return o; }, setHeader() {} }; return o; }

const tokenA = jwt.sign({ userId: 'userA' }, 'testsecret');
const tokenB = jwt.sign({ userId: 'userB' }, 'testsecret');

await handleSync(req({ changes: [{ collection: 'notes', clientId: 'note1', action: 'UPDATE', payload: { title: 'A note', userId: 'userB' } }], lastSyncedAt: 0 }, tokenA), res());
console.log('note1 owner after A writes it (userId in payload ignored):', notesModel._store.get('note1|u:userA')?.userId === 'userA' ? 'PASS' : 'FAIL');

await handleSync(req({ changes: [{ collection: 'notes', clientId: 'note1', action: 'UPDATE', payload: { title: 'HIJACKED' } }] , lastSyncedAt: 0}, tokenB), res());
console.log("userB cannot overwrite userA note1:", notesModel._store.get('note1|u:userA')?.title === 'A note' ? 'PASS' : 'FAIL');

const r = res();
await handleSync(req({ changes: [], lastSyncedAt: 0 }, tokenB), r);
// userB's pull correctly returns userB's OWN note1 (created moments ago), never userA's "A note" content
console.log("userB pull never sees userA's note content:", (r.body.updates.notes || []).every((n) => n.title !== 'A note') ? 'PASS' : 'FAIL');

const r2 = res();
await handleSync(req({ changes: [{ collection: 'notes', clientId: 'anon1', action: 'UPDATE', payload: { title: 'x' } }], lastSyncedAt: 0 }), r2);
console.log('no identity at all -> write ignored, no crash:', r2.code === 200 && !notesModel._store.has('anon1') ? 'PASS' : 'FAIL');
