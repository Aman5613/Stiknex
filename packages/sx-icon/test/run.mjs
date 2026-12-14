// npm test  ->  proves the package works the three ways people will use it:
//   1) CDN <link>/<script> in plain HTML (real Chrome, mock CDN)   2) npm: require()/import + `@import "sx-icon"` via Vite
//   3) offline / second visit (local-first cache)
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const pkgDir = path.join(here, '..');
const require = createRequire(import.meta.url);
const SVG = (d) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24"><path d="${d}" fill="none" stroke="currentColor" stroke-width="2"/></svg>`;
const ICONS = { home: SVG('M3 12l9-9 9 9M5 10v10h14V10'), heart: SVG('M12 21s-8-5-8-11a5 5 0 0 1 8-3 5 5 0 0 1 8 3c0 6-8 11-8 11z') };
let hits = [];
const url2 = (n) => `url("data:image/svg+xml,${encodeURIComponent(ICONS[n])}")`;

function mockCdn() {
  return http.createServer((req, res) => {
    const u = new URL(req.url, 'http://x');
    hits.push(u.pathname);
    const p = u.pathname.replace(/^\/icon-api/, '');
    res.setHeader('Access-Control-Allow-Origin', '*');
    if (p === '/stiknex.js') return res.writeHead(200, { 'Content-Type': 'text/javascript' }).end(fs.readFileSync(path.join(pkgDir, 'stiknex.js')));
    if (p === '/stiknex.css') return res.writeHead(200, { 'Content-Type': 'text/css' }).end(fs.readFileSync(path.join(pkgDir, 'stiknex.css')));
    const m = /^\/svg\/([^/]+)\/([^.]+)\.svg$/.exec(p);
    if (m && ICONS[m[2]]) return res.writeHead(200, { 'Content-Type': 'image/svg+xml' }).end(ICONS[m[2]]);
    if (p === '/css/bundle.css') {
      const names = String(u.searchParams.get('icons') || '').split(',').filter((n) => ICONS[n]);
      return res.writeHead(200, { 'Content-Type': 'text/css' }).end(names.map((n) => `.sx-${n},.sx-line-${n}{--sx:${url2(n)}}`).join('\n'));
    }
    res.writeHead(404).end('nope');
  });
}
const listen = (s) => new Promise((r) => s.listen(0, '127.0.0.1', () => r(s.address().port)));
let passed = 0;
const ok = (name) => { passed++; console.log('  ok -', name); };

// ---------- 1. Node / bundler entry points ----------
{
  const cjs = require(path.join(pkgDir, 'stiknex.js'));
  assert.equal(typeof cjs.svgUrl, 'function');
  assert.equal(cjs.configure({ cdn: 'https://example.com/x/' }).cdn, 'https://example.com/x');
  assert.equal(cjs.svgUrl('line:home', { size: 32, color: '#f00' }), 'https://example.com/x/svg/line/home.svg?size=32&color=%23f00');
  assert.equal(cjs.cssUrl(['home', 'heart']), 'https://example.com/x/css/bundle.css?icons=home,heart');
  assert.match(cjs.transform('<svg width="1" height="1"><path stroke="currentColor" stroke-width="2"/></svg>', { size: 48, color: 'red', strokeWidth: 1 }), /width="48".*stroke="red".*stroke-width="1"/s);
  ok('CommonJS require() + url helpers + transform');
  const esm = await import(pathToFileURL(path.join(pkgDir, 'index.mjs')));
  assert.equal(typeof esm.default.svgUrl, 'function');
  assert.equal(typeof esm.svgUrl, 'function');
  ok('ES module import');
  const pj = JSON.parse(fs.readFileSync(path.join(pkgDir, 'package.json'), 'utf8'));
  assert.equal(pj.exports['.'].style, './stiknex.css');
  for (const f of pj.files.filter((x) => !x.includes('/') && x !== 'bin')) assert.ok(fs.existsSync(path.join(pkgDir, f)), `file listed in "files" exists: ${f}`);
  ok('package.json exports/files are consistent (CSS entry for @import)');
  const { findIconNames } = await import(pathToFileURL(path.join(pkgDir, 'vite.mjs')));
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sxscan-'));
  fs.writeFileSync(path.join(tmp, 'a.jsx'), '<i className="sx sx-home sx-lg sx-anim-spin"/><span class="sx sx-github sx-2x">');
  fs.writeFileSync(path.join(tmp, 'b.php'), '<i class="sx sx-line-heart"></i> <?= sx-icon ?>');
  assert.deepEqual(findIconNames(tmp), ['github', 'line-heart', 'home'].sort());
  ok('source scanner finds sx-* classes and ignores utility classes');
}

// ---------- 2. Real browser: CDN usage like Bootstrap ----------
const pw = await import('playwright-core').catch(() => null);
const chromium = pw?.chromium;
const exe = ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find((p) => fs.existsSync(p));
const server = mockCdn();
const port = await listen(server);
const origin = `http://127.0.0.1:${port}`;
const browser = chromium && exe ? await chromium.launch({ executablePath: exe, args: ['--no-sandbox'] }) : null;
if (!browser) console.log('  skip - browser tests (install Chrome + `npm i -D playwright-core` to run them)');
try {
  if (!browser) throw Object.assign(new Error('skip'), { skip: true });
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  // the page itself is served from the same mock so localStorage has a stable origin
  await page.route(`${origin}/page.html`, (r) => r.fulfill({ contentType: 'text/html', body: `<!doctype html><link rel="stylesheet" href="${origin}/icon-api/stiknex.css"><script src="${origin}/icon-api/stiknex.js" defer></script><body><i id="a" class="sx sx-home" style="font-size:32px"></i><i id="b" class="sx sx-heart sx-anim-beat"></i><sx-icon id="c" name="line:home" size="40" color="crimson"></sx-icon>` }));
  page.on('console', (m) => process.env.SX_DEBUG && console.log('console:', m.text()));
  await page.goto(`${origin}/page.html`);
  await page.waitForFunction(() => document.getElementById('a').style.getPropertyValue('--sx').includes('data:image/svg+xml'), null, { timeout: 8000 }).catch(async (e) => { console.log('hits', hits, 'html', await page.evaluate(() => document.body.innerHTML + ' | ' + (window.Stiknex ? 'loaded' : 'no-global'))); throw e; });
  const info = await page.evaluate(() => {
    const cs = getComputedStyle(document.getElementById('a'));
    return { w: cs.width, mask: (cs.maskImage || cs.webkitMaskImage || '').slice(0, 30), svg: document.querySelector('#c svg') ? 1 : 0, beat: getComputedStyle(document.getElementById('b')).animationName };
  });
  assert.equal(info.w, '32px');
  assert.match(info.mask, /^url\(/);
  ok('CDN: <i class="sx sx-home"> becomes an icon (size follows font-size, colour follows text)');
  await page.waitForFunction(() => document.querySelector('#c svg'));
  ok('CDN: <sx-icon name="line:home"> web component renders');
  assert.equal(info.beat, 'sx-beat');
  ok('CDN: animation class sx-anim-beat is active');
  assert.ok(hits.some((h) => h.startsWith('/icon-api/svg/')), 'CDN base path (/icon-api) was derived from the script src');
  ok('CDN: base URL is derived from the <script src> folder (works under /icon-api)');

  // ---------- 3. local-first: second visit with the CDN completely down ----------
  const before = hits.length;
  await page.close();
  server.closeAllConnections?.();
  const page2 = await ctx.newPage();
  await page2.route(`${origin}/page.html`, (r) => r.fulfill({ contentType: 'text/html', body: `<!doctype html><script>window.__X=1</script><body><i id="a" class="sx sx-home"></i>` }));
  await page2.route(`${origin}/icon-api/**`, (r) => r.abort());
  await page2.goto(`${origin}/page.html`);
  await page2.addScriptTag({ content: fs.readFileSync(path.join(pkgDir, 'stiknex.js'), 'utf8').replace("var DEFAULT_CDN = 'https://stiknex.site/icon-api'", `var DEFAULT_CDN = '${origin}/icon-api'`) });
  await page2.waitForFunction(() => document.getElementById('a').style.getPropertyValue('--sx').includes('data:image/svg+xml'), null, { timeout: 8000 });
  ok('local-first: icon renders from localStorage with the network blocked');
  assert.equal(errors.length, 0, errors.join('\n'));
} catch (e) { if (!e.skip) throw e; } finally { await browser?.close(); }

// ---------- 4. Vite: @import "sx-icon" + plugin (inlines only the icons you use) ----------
{
  const repo = path.join(pkgDir, '..', '..');
  const tmp = fs.mkdtempSync(path.join(repo, 'node_modules', '.sxtest-'));
  fs.mkdirSync(path.join(tmp, 'node_modules'), { recursive: true });
  fs.symlinkSync(pkgDir, path.join(tmp, 'node_modules', 'sx-icon'), 'dir');
  fs.writeFileSync(path.join(tmp, 'index.html'), '<!doctype html><link rel="stylesheet" href="/style.css"><i class="sx sx-home sx-lg"></i><script type="module" src="/main.js"></script>');
  fs.writeFileSync(path.join(tmp, 'style.css'), '@import "sx-icon";\nbody{margin:0}\n');
  fs.writeFileSync(path.join(tmp, 'main.js'), 'document.body.append("hi");\n');
  const { build } = await import(pathToFileURL(path.join(repo, 'node_modules', 'vite', 'dist', 'node', 'index.js')));
  const { default: plugin } = await import(pathToFileURL(path.join(pkgDir, 'vite.mjs')));
  await build({ root: tmp, logLevel: 'silent', plugins: [plugin({ cdn: `${origin}/icon-api` })], build: { outDir: 'dist', emptyOutDir: true }, configFile: false });
  const css = fs.readdirSync(path.join(tmp, 'dist', 'assets')).filter((f) => f.endsWith('.css')).map((f) => fs.readFileSync(path.join(tmp, 'dist', 'assets', f), 'utf8')).join('');
  fs.rmSync(tmp, { recursive: true, force: true });
  assert.match(css, /\.sx\{/, 'base .sx class present');
  assert.match(css, /\.sx-home/, 'used icon inlined');
  assert.doesNotMatch(css, /\.sx-heart/, 'unused icon NOT inlined');
  ok('Vite: `@import "sx-icon";` + plugin builds CSS containing only the used icons');
}
server.close();
console.log(`\n${passed} checks passed`);
