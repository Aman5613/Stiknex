process.env.ALLOW_PRIVATE_NETWORK = '1';            // local fixture servers live on 127.0.0.1
process.env.CLONE_TOKEN_SECRET = 'test-secret-test-secret-test-secret';
import assert from 'node:assert/strict';
import http from 'node:http';
import AdmZip from 'adm-zip';
import jwt from 'jsonwebtoken';

const { runClone } = await import('../src/crawler.js');
const P = await import('../src/policy.js');
const { writeZip } = await import('../src/zip.js');
let n = 0; const t = async (name, fn) => { await fn(); n++; console.log('ok', name); };

const serve = (handler) => new Promise((res) => { const s = http.createServer(handler); s.listen(0, '127.0.0.1', () => res({ s, url: `http://127.0.0.1:${s.address().port}` })); });
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
const html = (b) => `<!doctype html><html><head><title>t</title></head><body>${b}</body></html>`;
const lorem = 'Lorem ipsum dolor sit amet. '.repeat(40);

// ---- public site fixture ----
const site = await serve((req, res) => {
  const send = (code, type, body, h = {}) => { res.writeHead(code, { 'content-type': type, ...h }); res.end(body); };
  const u = req.url.split('?')[0];
  if (u === '/robots.txt') return send(200, 'text/plain', 'User-agent: *\nDisallow: /private/\n');
  if (u === '/') return send(200, 'text/html', html(`<link rel="stylesheet" href="/style.css"><script src="/app.js"></script>
    <h1>Home</h1><p>${lorem}</p><img src="/img/a.png" srcset="/img/a.png 1x, /img/a2x.png 2x" alt=""><div style="background:url('/img/bg.png')">x</div>
    <a href="/about">About</a> <a href="/login">Login</a> <a href="/private/secret">Secret</a> <a href="https://example.org/x">ext</a> <a href="/files/big.zip">zip</a>`));
  if (u === '/about') return send(200, 'text/html', html(`<h1>About</h1><p>${lorem}</p><a href="/">home</a><img src="../img/a.png">`));
  if (u === '/login') return send(200, 'text/html', html('<form><input type="password" name="p"><button>Sign in</button></form>'));
  if (u === '/private/secret') return send(200, 'text/html', html(`<p>${lorem}</p>`));
  if (u === '/style.css') return send(200, 'text/css', "@import 'extra.css'; body{background:url(img/bg.png)} @font-face{font-family:F;src:url(fonts/f.woff2) format('woff2')}");
  if (u === '/extra.css') return send(200, 'text/css', 'h1{color:red}');
  if (u === '/app.js') return send(200, 'application/javascript', 'console.log(1)');
  if (u.startsWith('/img/')) return send(200, 'image/png', PNG);
  if (u === '/fonts/f.woff2') return send(200, 'font/woff2', Buffer.from('wOF2fakefont'));
  send(404, 'text/plain', 'nope');
});

await t('copies a public site: pages, css, @import, fonts, images, srcset, inline style', async () => {
  const r = await runClone({ url: site.url + '/', mode: 'static', maxDepth: 1 });
  assert.equal(r.status, 'done');
  const f = [...r.files.keys()].sort();
  for (const want of ['index.html', 'about/index.html', 'style.css', 'extra.css', 'fonts/f.woff2', 'img/a.png', 'img/a2x.png', 'img/bg.png', 'app.js']) assert.ok(f.includes(want), 'missing ' + want + ' in ' + f.join(','));
  const idx = r.files.get('index.html').toString();
  assert.match(idx, /href="\.\/style\.css"/); assert.match(idx, /href="\.\/about\/index\.html"/);
  assert.match(idx, /srcset="\.\/img\/a\.png 1x, \.\/img\/a2x\.png 2x"/); assert.match(idx, /url\("\.\/img\/bg\.png"\)|url\('\.\/img\/bg\.png'\)|url\(&quot;\.\/img\/bg\.png&quot;\)/);
  assert.match(idx, /Copied by Stiknex/);
  assert.match(r.files.get('style.css').toString(), /@import "\.\/extra\.css"/);
  assert.match(r.files.get('style.css').toString(), /url\("\.\/fonts\/f\.woff2"\)/);
  assert.match(r.files.get('about/index.html').toString(), /href="\.\.\/index\.html"/);
  assert.match(r.files.get('about/index.html').toString(), /src="\.\.\/img\/a\.png"/);
  assert.match(idx, /href="https:\/\/example\.org\/x"/);   // external links stay absolute
  assert.match(idx, /href="\/files\/big\.zip"|href="http:\/\/127\.0\.0\.1:\d+\/files\/big\.zip"/);
});
await t('login page linked from a public page is skipped, not copied or bypassed', async () => {
  const r = await runClone({ url: site.url + '/', mode: 'static', maxDepth: 1 });
  assert.ok(!r.files.has('login/index.html'));
  assert.ok(r.report.skipped.some((s) => /login/.test(s.url) && /protected/.test(s.reason)));
});
await t('robots.txt disallowed pages are not crawled', async () => {
  const r = await runClone({ url: site.url + '/', mode: 'static', maxDepth: 1 });
  assert.ok(!r.files.has('private/secret/index.html'));
  assert.ok(r.report.skipped.some((s) => /private/.test(s.url) && /robots/.test(s.reason)));
});
await t('start URL disallowed by robots -> blocked(robots)', async () => {
  const r = await runClone({ url: site.url + '/private/secret', mode: 'static' });
  assert.equal(r.status, 'blocked'); assert.equal(r.kind, 'robots');
});
await t('maxPages / maxDepth are honoured', async () => {
  const r = await runClone({ url: site.url + '/', mode: 'static', maxPages: 1, maxDepth: 3 });
  assert.equal(r.report.pages, 1); assert.ok(r.report.warnings.some((w) => /Stopped at 1 pages/.test(w)));
});

// ---- protected sites: must be refused with a clear message, never bypassed ----
const closeAll = [site.s];
const protectedCase = async (name, handler, kind) => t(name, async () => {
  const srv = await serve(handler); closeAll.push(srv.s);
  const r = await runClone({ url: srv.url + '/', mode: 'static' });
  assert.equal(r.status, 'blocked', JSON.stringify(r).slice(0, 200)); assert.equal(r.kind, kind);
  assert.ok(r.message.length > 30 && /not|cannot|never/i.test(r.message));
});
await protectedCase('HTTP 401 -> blocked(auth)', (q, s) => { s.writeHead(401, { 'www-authenticate': 'Basic realm="x"' }); s.end('no'); }, 'auth');
await protectedCase('login wall (password form, no content) -> blocked(auth)', (q, s) => { s.writeHead(200, { 'content-type': 'text/html' }); s.end(html('<h1>Sign in</h1><form><input type="password"></form>')); }, 'auth');
await protectedCase('Cloudflare challenge -> blocked(bot-protection)', (q, s) => { s.writeHead(403, { 'content-type': 'text/html', 'cf-mitigated': 'challenge' }); s.end('<title>Just a moment...</title><script src="/cdn-cgi/challenge-platform/h/b/orchestrate/chl_page/v1"></script>'); }, 'bot-protection');
await protectedCase('reCAPTCHA gate -> blocked(captcha)', (q, s) => { s.writeHead(200, { 'content-type': 'text/html' }); s.end(html('<p>Verify</p><div class="g-recaptcha" data-sitekey="x"></div><script src="https://www.google.com/recaptcha/api.js"></script>')); }, 'captcha');
await protectedCase('DataDome header -> blocked(bot-protection)', (q, s) => { s.writeHead(403, { 'content-type': 'text/html', 'x-datadome': 'protected' }); s.end('<html></html>'); }, 'bot-protection');
await protectedCase('hCaptcha challenge page 403 -> blocked(captcha)', (q, s) => { s.writeHead(403, { 'content-type': 'text/html' }); s.end('<html><body><div class="h-captcha"></div><script src="https://hcaptcha.com/1/api.js"></script></body></html>'); }, 'captcha');
await t('a normal page that only has a CAPTCHA contact form is still copied', async () => {
  const srv = await serve((q, s) => { s.writeHead(200, { 'content-type': 'text/html' }); s.end(html(`<p>${lorem}${lorem}</p><form><input name=a><div class="g-recaptcha"></div></form>`)); }); closeAll.push(srv.s);
  const r = await runClone({ url: srv.url + '/', mode: 'static', maxDepth: 0 }); assert.equal(r.status, 'done');
});
await t('page with a login box in the header but real content is copied', async () => {
  const srv = await serve((q, s) => { s.writeHead(200, { 'content-type': 'text/html' }); s.end(html(`<form><input type="password"></form><p>${lorem}${lorem}</p>`)); }); closeAll.push(srv.s);
  const r = await runClone({ url: srv.url + '/', mode: 'static', maxDepth: 0 }); assert.equal(r.status, 'done');
});

// ---- SSRF ----
await t('SSRF: private / metadata / loopback / odd schemes are refused', async () => {
  delete process.env.ALLOW_PRIVATE_NETWORK;
  for (const u of ['http://127.0.0.1/', 'http://localhost/', 'http://169.254.169.254/latest/meta-data/', 'http://10.0.0.5/', 'http://192.168.1.1/', 'http://[::1]/', 'http://[::ffff:127.0.0.1]/', 'http://[::ffff:7f00:1]/', 'http://0.0.0.0/', 'http://100.64.0.1/', 'file:///etc/passwd', 'ftp://example.com/', 'http://user:pw@example.com/', 'http://example.com:22/', 'http://metadata.internal/', 'not a url'])
    await assert.rejects(() => P.assertPublicUrl(u), (e) => e instanceof P.PolicyError, u);
  process.env.ALLOW_PRIVATE_NETWORK = '1';
});
await t('SSRF: connect-time lookup refuses private results (DNS-rebinding guard)', async () => {
  delete process.env.ALLOW_PRIVATE_NETWORK;
  const err = await new Promise((res) => P.safeLookup('localhost', {}, (e) => res(e)));
  assert.equal(err?.code, 'EBLOCKED');
  process.env.ALLOW_PRIVATE_NETWORK = '1';
});
await t('isPrivateAddress table', () => {
  for (const ip of ['127.0.0.1', '10.1.2.3', '172.16.0.1', '172.31.255.255', '192.168.0.1', '169.254.1.1', '0.0.0.0', 'fc00::1', 'fe80::1', '::1']) assert.equal(P.isPrivateAddress(ip), true, ip);
  for (const ip of ['8.8.8.8', '1.1.1.1', '172.32.0.1', '93.184.216.34', '2606:4700::1111']) assert.equal(P.isPrivateAddress(ip), false, ip);
});
await t('robots parser: longest match wins, Allow beats equal Disallow', () => {
  const g = P.parseRobots('User-agent: *\nDisallow: /a/\nAllow: /a/pub\nDisallow: /*.pdf$\n');
  assert.equal(P.robotsAllows(g, '/a/x'), false); assert.equal(P.robotsAllows(g, '/a/pub/1'), true); assert.equal(P.robotsAllows(g, '/f.pdf'), false); assert.equal(P.robotsAllows(g, '/b'), true);
});
await t('srcset parser handles commas and descriptors', async () => {
  const { parseSrcset } = await import('../src/paths.js');
  assert.deepEqual(parseSrcset('a.jpg 1x,b.jpg 2x').map((x) => x.url), ['a.jpg', 'b.jpg']);
  assert.deepEqual(parseSrcset('a.jpg 480w, b.jpg 800w').map((x) => x.desc), ['480w', '800w']);
});

// ---- HTTP API ----
const { server } = await import('../src/server.js');
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const api = `http://127.0.0.1:${server.address().port}`;
const tok = (o = {}) => jwt.sign({ typ: 'clone', sub: 'user1', ...o }, process.env.CLONE_TOKEN_SECRET, { expiresIn: 300 });
const call = (p, o = {}, token = tok()) => fetch(api + p, { ...o, headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json', ...(o.headers || {}) } });
await t('API: no token / wrong token / wrong type -> 401', async () => {
  assert.equal((await fetch(api + '/v1/jobs', { method: 'POST', body: '{}' })).status, 401);
  assert.equal((await call('/v1/jobs', { method: 'POST', body: '{}' }, 'garbage')).status, 401);
  assert.equal((await call('/v1/jobs', { method: 'POST', body: '{}' }, jwt.sign({ typ: 'other', sub: 'x' }, process.env.CLONE_TOKEN_SECRET))).status, 401);
});
await t('API: copyright acknowledgement is required', async () => {
  const r = await call('/v1/jobs', { method: 'POST', body: JSON.stringify({ url: site.url + '/' }) }); assert.equal(r.status, 400); assert.match((await r.json()).notice, /copyright/i);
});
await t('API: full flow job -> poll -> ZIP download with real contents', async () => {
  const r = await call('/v1/jobs', { method: 'POST', body: JSON.stringify({ url: site.url + '/', mode: 'static', maxDepth: 1, acknowledgeCopyright: true }) });
  assert.equal(r.status, 202); const { id } = await r.json();
  let j; for (let i = 0; i < 50; i++) { j = await (await call('/v1/jobs/' + id)).json(); if (j.status !== 'running') break; await new Promise((x) => setTimeout(x, 100)); }
  assert.equal(j.status, 'done', JSON.stringify(j));
  const z = await call(`/v1/jobs/${id}/zip`); assert.equal(z.status, 200); assert.equal(z.headers.get('content-type'), 'application/zip');
  const zip = new AdmZip(Buffer.from(await z.arrayBuffer())); const names = zip.getEntries().map((e) => e.entryName);
  for (const want of ['index.html', 'style.css', 'README-CLONE.txt', '_clone-report.json']) assert.ok(names.includes(want), want);
  assert.match(zip.readAsText('README-CLONE.txt'), /copyright/i);
  // another user cannot read this job
  assert.equal((await call('/v1/jobs/' + id, {}, tok({ sub: 'someone-else' }))).status, 404);
});
await t('API: protected site -> status=blocked with explanation (no crash, no zip)', async () => {
  const srv = await serve((q, s) => { s.writeHead(403, { 'content-type': 'text/html', 'cf-mitigated': 'challenge' }); s.end('<title>Just a moment...</title>'); }); closeAll.push(srv.s);
  const r = await call('/v1/jobs', { method: 'POST', body: JSON.stringify({ url: srv.url + '/', acknowledgeCopyright: true }) }, tok({ sub: 'user2' }));
  const { id } = await r.json(); let j; for (let i = 0; i < 50; i++) { j = await (await call('/v1/jobs/' + id, {}, tok({ sub: 'user2' }))).json(); if (j.status !== 'running') break; await new Promise((x) => setTimeout(x, 100)); }
  assert.equal(j.status, 'blocked'); assert.equal(j.kind, 'bot-protection'); assert.match(j.message, /does not bypass|cannot be copied/i);
  assert.equal((await call(`/v1/jobs/${id}/zip`, {}, tok({ sub: 'user2' }))).status, 409);
});
await t('API: per-user hourly limit', async () => {
  let last; for (let i = 0; i < 6; i++) last = await call('/v1/jobs', { method: 'POST', body: JSON.stringify({ url: 'http://127.0.0.1:1/', acknowledgeCopyright: true }) }, tok({ sub: 'limit-user' }));
  assert.equal(last.status, 429);
});
await t('API: private URL is rejected with a friendly message', async () => {
  delete process.env.ALLOW_PRIVATE_NETWORK;
  const r = await call('/v1/jobs', { method: 'POST', body: JSON.stringify({ url: 'http://169.254.169.254/', acknowledgeCopyright: true }) }, tok({ sub: 'ssrf-user' }));
  const { id } = await r.json(); let j; for (let i = 0; i < 30; i++) { j = await (await call('/v1/jobs/' + id, {}, tok({ sub: 'ssrf-user' }))).json(); if (j.status !== 'running') break; await new Promise((x) => setTimeout(x, 50)); }
  assert.equal(j.status, 'failed'); assert.match(j.message, /private|cannot/i);
  process.env.ALLOW_PRIVATE_NETWORK = '1';
});

console.log(`\n${n} tests passed`);
server.close(); closeAll.forEach((s) => s.close()); process.exit(0);
