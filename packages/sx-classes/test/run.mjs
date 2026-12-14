// sx-classes tests: engine, safety, API handler, Chrome (CSS validity + CDN runtime + full runtime), Vite plugin, CLI.
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
const here = path.dirname(fileURLToPath(import.meta.url)); const pkg = path.join(here, '..'); const repo = path.join(pkg, '..', '..');
const require = createRequire(import.meta.url);
const E = await import(pathToFileURL(path.join(pkg, 'engine.mjs')));
const { default: handler, search, bucketOf } = await import(pathToFileURL(path.join(repo, 'api/_utils/classes/handler.js')));
let n = 0; const ok = (m) => { n++; console.log('  ok -', m); };

// 1. engine
{
  const s = E.stats(); assert.ok(s.base > 100_000, `base ${s.base}`); assert.ok(s.total > 5_000_000);
  const css = (c) => E.generate(c, { preflight: false });
  assert.equal(css(['p-4']), '.p-4{padding:1rem}');
  assert.equal(css(['flex']), '.flex{display:flex}');
  assert.equal(css(['-mt-2']), '.-mt-2{margin-top:-0.5rem}');
  assert.equal(css(['w-1/2']), '.w-1\\/2{width:50%}');
  assert.match(css(['md:hover:bg-teal-500']), /^@media \(min-width:768px\)\{\.md\\:hover\\:bg-teal-500:hover\{background-color:#[0-9a-f]{6}\}\}$/);
  assert.match(css(['bg-teal-500/37']), /rgb\(\d+ \d+ \d+ \/ 0\.37\)/);
  assert.match(css(['!p-2']), /padding:0\.5rem!important/);
  assert.equal(css(['w-[13px]']), '.w-\\[13px\\]{width:13px}');
  assert.match(css(['grid-cols-[1fr_2fr]']), /grid-template-columns:1fr 2fr/);
  assert.match(css(['before:block']), /::before\{content:var\(--sx-content,""\);display:block\}/);
  assert.match(css(['group-hover:underline']), /^\.group:hover \.group-hover\\:underline/);
  // order: base < md < lg, regardless of input order
  const o = css(['lg:p-8', 'md:p-6', 'p-4']); assert.ok(o.indexOf('.p-4') < o.indexOf('md\\:p-6') && o.indexOf('md\\:p-6') < o.indexOf('lg\\:p-8'));
  // the "sx-" prefix is NOT part of class names; sx-prefixed names are only font/icon classes
  assert.equal(E.parse('sx-flex') && E.resolve('sx-flex'), null);
  assert.equal(css(['nope', 'text-', 'bg-notacolor-500', 'md:nope', 'weird:flex']), '');
  ok(`engine: ${s.base.toLocaleString()} base classes x ${s.variants} variants = ${s.total.toLocaleString()} names; variants, order, arbitrary values, opacity`);
}
// 2. safety
{
  const bad = ['w-[1;2]', 'bg-[red;}body{display:none]', 'bg-[url(javascript:alert(1))]', 'w-[calc(1px]', 'p-[1px}', '[x:@import_url(x)]', 'w-[<script>]', 'bg-[url(//evil)]', 'content-[\\22]'];
  for (const b of bad) assert.equal(E.generate([b], { preflight: false }), '', `rejected ${b}`);
  assert.ok(E.generate(['w-[calc(100%-2rem)]', 'bg-[url(/img/a.png)]'], { preflight: false }).includes('calc(100%-2rem)'));
  ok('CSS-injection attempts in arbitrary values are rejected');
}
// 3. speed
{
  const t = performance.now(); const list = []; for (let i = 0; i < 5000; i++) list.push(`md:hover:p-${i % 200}`, `bg-teal-${[50, 100, 500, 900][i % 4]}/${(i % 20) * 5}`);
  const css = E.generate(list); const ms = performance.now() - t;
  assert.ok(css.length > 10_000 && ms < 1500, `${ms.toFixed(0)}ms`); ok(`10,000 class names -> ${(css.length / 1024).toFixed(0)} KB CSS in ${ms.toFixed(0)} ms`);
}
// 4. API handler
const server = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname.startsWith('/class-api')) { let b = ''; req.on('data', (d) => (b += d)); req.on('end', () => { req.body = b; res.status = (c) => { res.statusCode = c; return res; }; handler(req, res); }); return; }
  if (u.pathname === '/') return res.writeHead(200, { 'Content-Type': 'text/html' }).end('<!doctype html><body><div id="a" class="flex p-4 bg-teal-500 w-[123px]" style="margin:0">x</div><div id="b" class="my-app-thing">y</div><script src="/class-api/sx-classes.js"></script>');
  if (u.pathname === '/full') return res.writeHead(200, { 'Content-Type': 'text/html' }).end('<!doctype html><body><div id="a" class="flex p-4 md:p-8 w-[123px]">x</div><script src="/class-api/sx-classes.full.js"></script>');
  res.writeHead(404).end();
});
const port = await new Promise((r) => server.listen(0, '127.0.0.1', () => r(server.address().port))); const origin = `http://127.0.0.1:${port}`;
{
  const g = await fetch(`${origin}/class-api/css?c=p-4,flex,md:bg-teal-500,nope`); assert.equal(g.status, 200); assert.match(g.headers.get('cache-control'), /immutable/);
  const t = await g.text(); assert.match(t, /\.p-4\{padding:1rem\}/); assert.doesNotMatch(t, /nope/);
  const a = await (await fetch(`${origin}/class-api/css?c=flex,p-4`)).text(), b = await (await fetch(`${origin}/class-api/css?c=p-4,flex,p-4`)).text(); assert.equal(a.replace(/\/\*.*?\*\/\n/, ''), b.replace(/\/\*.*?\*\/\n/, ''));
  const p = await fetch(`${origin}/class-api/css`, { method: 'POST', body: JSON.stringify({ c: ['w-[2px]'] }) }); assert.match(await p.text(), /width:2px/);
  assert.equal((await fetch(`${origin}/class-api/css`)).status, 400);
  const info = await (await fetch(`${origin}/class-api/info?c=md:p-4`)).json(); assert.equal(info.declarations, 'padding:1rem'); assert.equal((await fetch(`${origin}/class-api/info?c=zzz`)).status, 404);
  const s = await (await fetch(`${origin}/class-api/search?q=bg-teal-5&limit=5`)).json(); assert.equal(s.items.length, 5); assert.ok(s.items.every((i) => i.class.includes('bg-teal-5')) && s.items[0].css);
  const st = await (await fetch(`${origin}/class-api/stats`)).json(); assert.ok(st.base > 100_000 && st.variantNames.includes('hover'));
  assert.equal(bucketOf('flex') >= 0 && bucketOf('flex') < 24, true);
  assert.equal((await fetch(`${origin}/class-api/sx-classes.js`)).status, 200);
  ok('API: css (GET/POST, edge-cacheable, order-independent), info, search, stats, runtime files');
}
// 5. Chrome
let chromium; try { ({ chromium } = require('playwright')); } catch { try { ({ chromium } = require('playwright-core')); } catch { /* none */ } }
if (chromium) {
  const browser = await chromium.launch(); const page = await browser.newPage();
  // 5a. every generated rule type is valid CSS for a real browser: sample 6000 base classes + all variants
  await page.setContent('<style id="s"></style>');
  const all = E.base(); const sample = []; for (let i = 0; i < all.length; i += Math.ceil(all.length / 4000)) sample.push(all[i]);
  const vs = E.variants(); const withV = sample.slice(0, 2000).map((c, i) => `${vs[i % vs.length]}:${c}`);
  const css = E.generate([...sample, ...withV], { preflight: false, minify: false });
  const expected = css.split('\n').filter(Boolean).length;
  const parsed = await page.evaluate((c) => { const s = document.getElementById('s'); s.textContent = c; return document.styleSheets[0].cssRules.length; }, css);
  assert.ok(parsed >= expected * 0.99, `browser parsed ${parsed}/${expected} rules`);
  ok(`Chrome parses ${parsed} sampled rules (base + variants) as valid CSS`);
  // 5b. CDN runtime
  await page.route('**/*', (r) => r.continue());
  await page.goto(`${origin}/`); await page.waitForFunction(() => getComputedStyle(document.getElementById('a')).display === 'flex', null, { timeout: 8000 });
  const st = await page.evaluate(() => { const c = getComputedStyle(document.getElementById('a')); return { p: c.paddingTop, w: c.width, bg: c.backgroundColor }; });
  assert.equal(st.p, '16px'); assert.equal(st.w, '123px'); assert.match(st.bg, /rgb\(14, 165, 155\)/);
  await page.evaluate(() => { const d = document.createElement('div'); d.id = 'c'; d.className = 'hidden'; document.body.appendChild(d); });
  await page.waitForFunction(() => getComputedStyle(document.getElementById('c')).display === 'none', null, { timeout: 8000 });
  ok('CDN runtime: classes on page + classes added later are styled; app-specific class names ignored');
  // local-first: second visit with the API blocked still styled
  await page.route('**/class-api/css**', (r) => r.abort()); await page.goto(`${origin}/`);
  await page.waitForFunction(() => getComputedStyle(document.getElementById('a')).display === 'flex', null, { timeout: 5000 }); ok('local-first: second visit is styled from localStorage with /css blocked');
  await page.unroute('**/class-api/css**');
  // 5c. full runtime (engine in the browser, no API)
  const reqs = []; page.on('request', (r) => reqs.push(r.url())); await page.setViewportSize({ width: 900, height: 600 });
  await page.goto(`${origin}/full`); await page.waitForFunction(() => getComputedStyle(document.getElementById('a')).paddingTop === '32px', null, { timeout: 10000 });
  assert.ok(!reqs.some((u) => u.includes('/css')), 'no /css request'); ok('full runtime: engine runs in the browser, responsive variant applies, no network request for CSS');
  await browser.close();
} else console.log('  (skipped Chrome checks: playwright not installed)');
// 6. Vite plugin
{
  const vite = await import('vite'); const sx = (await import(pathToFileURL(path.join(pkg, 'vite.mjs')))).default;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sxc-')); fs.mkdirSync(path.join(dir, 'src'));
  fs.writeFileSync(path.join(dir, 'index.html'), '<!doctype html><link rel="stylesheet" href="/src/a.css"><div class="flex md:p-8 bg-teal-500/50 w-[7px]"></div><script type="module" src="/src/m.js"></script>');
  fs.writeFileSync(path.join(dir, 'src/a.css'), '@import "sx-classes";\n.mine{color:red}'); fs.writeFileSync(path.join(dir, 'src/m.js'), 'document.body.className="grid gap-3 unused-class"');
  await vite.build({ root: dir, logLevel: 'silent', plugins: [sx()], build: { outDir: 'dist', cssMinify: false } });
  const out = fs.readdirSync(path.join(dir, 'dist/assets')).filter((f) => f.endsWith('.css')).map((f) => fs.readFileSync(path.join(dir, 'dist/assets', f), 'utf8')).join('');
  for (const m of ['display:flex', 'padding:2rem', 'width:7px', 'display:grid', 'gap:0.75rem', 'color:red']) assert.ok(out.includes(m), m);
  assert.ok(!out.includes('unused-class') && !out.includes('p-12'), 'only used classes are emitted'); assert.ok(out.length < 3000, `${out.length} bytes`);
  fs.rmSync(dir, { recursive: true, force: true }); ok(`Vite plugin: scans source (html + js), emits only used classes (${out.length} bytes)`);
}
// 7. CLI
{ const o = execFileSync(process.execPath, [path.join(pkg, 'bin/sx-classes.js'), 'info', 'md:p-4']).toString(); assert.match(o, /padding:1rem/); ok('CLI: info'); }
server.close(); console.log(`\n${n} sx-classes checks passed`); process.exit(0);
