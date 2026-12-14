// Ticket endpoint for the website-copy service (api/_utils/cloneHandler.js)
process.env.CLONE_SERVICE_URL = 'https://clone.example.com/';
process.env.CLONE_TOKEN_SECRET = 's'.repeat(40);
process.env.JWT_SECRET = 'j'.repeat(40);
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
const handler = (await import('../api/_utils/cloneHandler.js')).default;
const mk = (method, body, auth) => {
  const res = { headers: {} };
  res.status = (c) => { res.code = c; return res; }; res.json = (j) => { res.body = j; return res; };
  res.setHeader = (k, v) => { res.headers[k] = v; }; res.end = () => res;
  return [{ method, headers: auth ? { authorization: 'Bearer ' + auth } : {}, body }, res];
};
let n = 0; const t = async (name, fn) => { await fn(); n++; console.log('ok', name); };
const user = jwt.sign({ userId: 'u1' }, process.env.JWT_SECRET);

await t('anonymous -> 401', async () => { const [q, s] = mk('POST', {}); await handler('clone-ticket', q, s); assert.equal(s.code, 401); });
await t('signed-in -> 10 min token for the clone service only', async () => {
  const [q, s] = mk('POST', {}, user); await handler('clone-ticket', q, s);
  assert.equal(s.code, 200); assert.equal(s.body.serviceUrl, 'https://clone.example.com');
  const d = jwt.verify(s.body.token, process.env.CLONE_TOKEN_SECRET); assert.equal(d.typ, 'clone'); assert.equal(d.exp - d.iat, 600);
  assert.throws(() => jwt.verify(s.body.token, process.env.JWT_SECRET)); // not valid as a Stiknex login token
  assert.match(s.body.notice, /copyright/i); assert.match(s.body.policy, /never bypassed|refused/i);
});
await t('GET is rejected', async () => { const [q, s] = mk('GET', {}, user); await handler('clone-ticket', q, s); assert.equal(s.code, 405); });
await t('status reports configured', async () => { const [q, s] = mk('GET', {}); await handler('clone-status', q, s); assert.equal(s.body.configured, true); });
console.log(`\n${n} tests passed`);
