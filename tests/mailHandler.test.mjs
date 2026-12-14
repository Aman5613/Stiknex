// Mail merge handler: no network. Run: node tests/mailHandler.test.mjs
process.env.JWT_SECRET = 'j'.repeat(40);
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
const redisClient = (await import('../api/_utils/redis.js')).default;
const M = await import('../api/_utils/mailHandler.js');
const handler = M.default;
M.__setConfig({ delayMs: 0 });

const mk = (method, body, auth) => {
  const res = { headers: {}, code: 200 };
  res.status = (c) => { res.code = c; return res; }; res.json = (j) => { res.body = j; return res; };
  res.setHeader = (k, v) => { res.headers[k] = v; }; res.end = () => res;
  return [{ method, headers: auth ? { authorization: 'Bearer ' + auth } : {}, body }, res];
};
let n = 0; const t = async (name, fn) => { await fn(); n++; console.log('ok', name); };
const tok = (id) => jwt.sign({ userId: id }, process.env.JWT_SECRET);
const PASS = 'abcd efgh ijkl mnop';
const smtp = { user: 'me@gmail.com', pass: PASS };

let sentMail = []; let opts = null; let closed = 0; let behaviour = null; let verifyErr = null;
M.__setTransportFactory((o) => { opts = o; return {
  async sendMail(m) { if (behaviour) await behaviour(m); sentMail.push(m); return {}; },
  async verify() { if (verifyErr) throw verifyErr; return true; },
  close() { closed++; },
}; });
const reset = () => { sentMail = []; behaviour = null; verifyErr = null; closed = 0; };
const send = async (over, user = 'u1') => {
  const [q, s] = mk('POST', { smtp, subject: 'Hi {{Name}}', html: '<p>Hello {{ name }}</p>', recipients: [{ email: 'a@x.com', fields: { Name: 'Asha' } }], mergeMode: true, ...over }, tok(user));
  await handler('mail-send', q, s); return s;
};

await t('anonymous -> 401, GET -> 405', async () => {
  let [q, s] = mk('POST', {}); await handler('mail-send', q, s); assert.equal(s.code, 401);
  [q, s] = mk('GET', {}, tok('u1')); await handler('mail-send', q, s); assert.equal(s.code, 405);
});
await t('merge: case-insensitive, trimmed, escaped, missing -> empty + warning', async () => {
  reset();
  const s = await send({ subject: 'Hi {{ NAME }} & {{Gone}}', html: '<p>{{name}} {{missing}}</p>', recipients: [{ email: 'a@x.com', fields: { name: '<b>"A&B"</b>' } }] });
  assert.equal(s.code, 200); assert.equal(s.body.sent, 1); assert.equal(s.body.failed, 0);
  const m = sentMail[0];
  assert.equal(m.subject, 'Hi <b>"A&B"</b> &');   // subject is plain text, not HTML-escaped
  assert.equal(m.html, '<p>&lt;b&gt;&quot;A&amp;B&quot;&lt;/b&gt; </p>');
  assert.match(m.text, /^<b>"A&B"<\/b>$/);          // auto text from html, entities decoded
  assert.ok(s.body.warnings.some((w) => /missing/.test(w)));
  assert.equal(m.from.address, 'me@gmail.com'); assert.equal(closed, 1);
  assert.equal(opts.host, 'smtp.gmail.com'); assert.equal(opts.port, 465); assert.equal(opts.secure, true);
});
await t('mergeMode false leaves placeholders; text template merged raw', async () => {
  reset();
  await send({ mergeMode: false });
  assert.equal(sentMail[0].subject, 'Hi {{Name}}');
  reset();
  await send({ text: 'Dear {{name}}' });
  assert.equal(sentMail[0].text, 'Dear Asha');
});
await t('dedupe (case-insensitive) and invalid addresses reported', async () => {
  reset();
  const s = await send({ recipients: [{ email: 'a@x.com' }, { email: 'A@X.com' }, { email: 'b@x.com' }, { email: 'nope' }] });
  assert.equal(sentMail.length, 2); assert.equal(s.body.sent, 2); assert.equal(s.body.failed, 1);
  assert.equal(s.body.results.length, 3);
});
await t('header injection rejected everywhere', async () => {
  for (const over of [
    { subject: 'x\r\nBcc: evil@x.com' }, { fromName: 'A\nBcc: e@x.com' }, { replyTo: 'a@x.com\r\nBcc: e@x.com' },
    { recipients: [{ email: 'a@x.com\r\nBcc: e@x.com' }] }, { cc: ['a@x.com\n'] }, { bcc: 'a@x.com\r\nX: y' },
  ]) { reset(); const s = await send(over); assert.equal(s.code, 400, JSON.stringify(over)); assert.equal(sentMail.length, 0); }
  // newline inside a merged field value cannot break the subject header
  reset(); await send({ recipients: [{ email: 'a@x.com', fields: { Name: 'A\r\nBcc: e@x.com' } }] });
  assert.ok(!/[\r\n]/.test(sentMail[0].subject));
});
await t('limits: subject, html size, recipient count', async () => {
  assert.equal((await send({ subject: 'x'.repeat(201) })).code, 400);
  assert.equal((await send({ html: 'x'.repeat(500 * 1024 + 1) })).code, 413);
  assert.equal((await send({ recipients: Array.from({ length: 101 }, (_, i) => ({ email: `u${i}@x.com` })) })).code, 400);
  assert.equal((await send({ recipients: [] })).code, 400);
});
await t('EAUTH -> friendly App Password message, rest skipped, password never returned', async () => {
  reset();
  behaviour = async () => { const e = new Error(`Invalid login: 535 ${PASS} rejected`); e.code = 'EAUTH'; throw e; };
  const s = await send({ recipients: [{ email: 'a@x.com' }, { email: 'b@x.com' }] });
  assert.equal(s.code, 400); assert.equal(s.body.code, 'smtp_auth');
  assert.match(s.body.error, /App Password/); assert.match(s.body.error, /2-Step/);
  assert.equal(s.body.skipped, 1); assert.ok(!JSON.stringify(s.body).includes(PASS));
});
await t('password scrubbed from other errors (plain, base64, AUTH line)', async () => {
  reset();
  const b64 = Buffer.from(`\u0000me@gmail.com\u0000${PASS}`).toString('base64');
  behaviour = async () => { throw new Error(`boom ${PASS} AUTH PLAIN ${b64} ${b64}`); };
  const s = await send({});
  const j = JSON.stringify(s.body);
  assert.equal(s.body.failed, 1); assert.ok(!j.includes(PASS)); assert.ok(!j.includes(b64));
  assert.equal(M.scrubError(new Error('x ' + PASS), PASS, 'me@gmail.com').includes(PASS), false);
});
await t('verify: ok, EAUTH, 401, never echoes password', async () => {
  reset();
  let [q, s] = mk('POST', { smtp }, tok('u1')); await handler('mail-verify', q, s);
  assert.equal(s.body.success, true); assert.equal(sentMail.length, 0); assert.equal(closed, 1);
  verifyErr = Object.assign(new Error('535 ' + PASS), { code: 'EAUTH' });
  [q, s] = mk('POST', { smtp }, tok('u1')); await handler('mail-verify', q, s);
  assert.equal(s.code, 400); assert.match(s.body.error, /App Password/); assert.ok(!JSON.stringify(s.body).includes(PASS));
  [q, s] = mk('POST', { smtp }); await handler('mail-verify', q, s); assert.equal(s.code, 401);
});
await t('smtp config: custom host validation, private hosts blocked', async () => {
  assert.equal(M.resolveSmtp({ ...smtp, service: 'custom', host: 'localhost' }).error !== undefined, true);
  assert.equal(M.resolveSmtp({ ...smtp, service: 'custom', host: '10.0.0.5' }).error !== undefined, true);
  assert.equal(M.resolveSmtp({ ...smtp, service: 'custom', host: 'mail.example.com', port: 22 }).error !== undefined, true);
  assert.deepEqual(M.resolveSmtp({ ...smtp, service: 'custom', host: 'mail.example.com', port: 587 }).config, { host: 'mail.example.com', port: 587, secure: false });
  assert.equal(M.resolveSmtp({ ...smtp, service: 'nope' }).error !== undefined, true);
  assert.equal(M.resolveSmtp({ user: 'a@b.com' }).error !== undefined, true);
});
await t('time budget: remaining recipients reported as skipped', async () => {
  reset(); M.__setConfig({ budgetMs: 9000 + 30 });
  behaviour = () => new Promise((r) => setTimeout(r, 60));
  const s = await send({ recipients: [{ email: 'a@x.com' }, { email: 'b@x.com' }, { email: 'c@x.com' }] });
  M.__setConfig({ budgetMs: 25000 });
  assert.equal(s.body.sent, 1); assert.equal(s.body.skipped, 2); assert.equal(s.body.results[2].skipped, true);
});
await t('rate limits: 5/min per owner (429) and 100 recipients/day', async () => {
  reset();
  const store = new Map();
  redisClient.raw = {
    async incr(k) { const v = (store.get(k) || 0) + 1; store.set(k, v); return v; },
    async incrby(k, d) { const v = (store.get(k) || 0) + d; store.set(k, v); return v; },
    async decrby(k, d) { store.set(k, (store.get(k) || 0) - d); }, async expire() {},
  };
  for (let i = 0; i < 5; i++) assert.equal((await send({}, 'rl')).code, 200);
  const s = await send({}, 'rl'); assert.equal(s.code, 429); assert.ok(s.headers['Retry-After']);
  assert.equal((await send({}, 'other')).code, 200); // other owners unaffected
  const big = (n, p) => Array.from({ length: n }, (_, i) => ({ email: `${p}${i}@x.com` }));
  assert.equal((await send({ recipients: big(60, 'a') }, 'day')).code, 200);
  assert.equal((await send({ recipients: big(60, 'b') }, 'day')).code, 429); // 120 > 100
  assert.equal((await send({ recipients: big(40, 'c') }, 'day')).code, 200); // rolled back, 100 total fits
  redisClient.raw = undefined;
});
await t('sanitizeHtml: strips active content, keeps formatting', async () => {
  const S = M.sanitizeHtml;
  const bad = [
    '<script>alert(1)</script>x', '<SCRIPT >alert(1)</ScRiPt>x', '<iframe src="//e"></iframe>', '<object data=x></object>', '<embed src=x>',
    '<form action=x><input></form>', '<img src=x onerror=alert(1)>', '<a href="javascript:alert(1)">x</a>', '<a href="JaVa\nScRiPt:alert(1)">x</a>',
    '<a href="&#106;avascript:alert(1)">x</a>', '<a href="jav&#x09;ascript:alert(1)">x</a>', '<a href=" data:text/html,x">x</a>',
    '<p style="background:url(javascript:alert(1))">x</p>', '<p style="width:expression(alert(1))">x</p>', '<svg onload=alert(1)>', '<style>*{}</style>',
    '<a href="vbscript:x">x</a>', '<div onclick=alert(1)>x</div>', '<img src="data:image/svg+xml,<svg onload=alert(1)>">', '<scr<script>ipt>alert(1)</scr</script>ipt>',
  ];
  for (const b of bad) {
    const o = S(b);
    assert.ok(!/<\s*(script|iframe|object|embed|form|style|svg|input)/i.test(o), `${b} -> ${o}`);
    assert.ok(!/\son\w+\s*=/i.test(o), `${b} -> ${o}`);
    assert.ok(!/(javascript|vbscript|data)\s*:/i.test(o.replace(/&[#\w]+;/g, '')) , `${b} -> ${o}`);
    assert.ok(!/alert\(1\)<|<[^>]*alert/.test(o) || !/<script/i.test(o), `${b} -> ${o}`);
  }
  assert.equal(S('<script>alert(1)</script>x'), 'x');
  const ok = '<p style="color:red">Hi <b>there</b> <a href="https://a.com/?x=1&amp;y=2">link</a><br><img src="https://a.com/i.png" alt="i"></p>';
  assert.equal(S(ok), '<p style="color:red">Hi <b>there</b> <a href="https://a.com/?x=1&amp;y=2">link</a><br><img src="https://a.com/i.png" alt="i"></p>');
  assert.equal(S('a < b & c'), 'a &lt; b & c'); // stray < escaped
  assert.equal(S('<b>unclosed'), '<b>unclosed</b>');
  assert.equal(S('<a href="mailto:x@y.com">m</a>'), '<a href="mailto:x@y.com">m</a>');
});
await t('merged values cannot smuggle javascript: URLs into href', async () => {
  reset();
  await send({ html: '<a href="{{link}}">go</a>', recipients: [{ email: 'a@x.com', fields: { link: 'javascript:alert(1)' } }] });
  assert.ok(!/javascript/i.test(sentMail[0].html)); assert.ok(!/href/i.test(sentMail[0].html));
});
await t('cc/bcc/replyTo/fromName passed through', async () => {
  reset();
  await send({ fromName: 'Asha', replyTo: 'r@x.com', cc: 'c@x.com', bcc: ['d@x.com'] });
  const m = sentMail[0]; assert.equal(m.from.name, 'Asha'); assert.equal(m.replyTo, 'r@x.com'); assert.deepEqual(m.cc, ['c@x.com']); assert.deepEqual(m.bcc, ['d@x.com']);
});
console.log(`\n${n} tests passed`);
