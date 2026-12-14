// npm test for sx-fonts: real fonts handler + real Chrome + real Vite build + CLI.
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFile } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const pkgDir = path.join(here, '..');
const repo = path.join(pkgDir, '..', '..');
const require = createRequire(import.meta.url);
const FIX = path.join(here, 'fixture');
process.env.FONTS_LOCAL_DIR = FIX;
const { setCatalog } = await import(pathToFileURL(path.join(repo, 'api/_utils/fonts/lib.js')));
const { default: fontsHandler } = await import(pathToFileURL(path.join(repo, 'api/_utils/fonts/handler.js')));
setCatalog({ builtAt: 1, families: [{
  s: 'inter', n: 'Inter', c: 'sans-serif', l: 'OFL-1.1', by: 'Copyright 2016 The Inter Project Authors', v: '5', w: [400, 700], st: ['normal'], sub: ['latin'],
  r: { latin: 'U+0000-00FF' }, f: [['latin', 400, 'normal', 1], ['latin', 700, 'normal', 1]] }] });

let hits = [];
const server = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  hits.push(u.pathname);
  if (u.pathname.startsWith('/font-api')) return fontsHandler(req, res);
  if (u.pathname === '/') return res.writeHead(200, { 'Content-Type': 'text/html' }).end('<!doctype html><script src="/font-api/stiknex-fonts.js" defer></script><h1 id="a" class="sx-inter-700">Hello</h1><p id="b">x</p><p id="z" class="sx-nosuchfont-400">z</p>');
  res.writeHead(404).end();
});
const port = await new Promise((r) => server.listen(0, '127.0.0.1', () => r(server.address().port)));
const origin = `http://127.0.0.1:${port}`;
let passed = 0;
const ok = (n) => { passed++; console.log('  ok -', n); };

// 1. entry points
{
  const cjs = require(path.join(pkgDir, 'stiknex-fonts.js'));
  assert.deepEqual(cjs.parseClass('sx-open-sans-700-italic'), { slug: 'open-sans', weight: 700, italic: true, cls: 'sx-open-sans-700-italic' });
  assert.equal(cjs.parseClass('sx-home'), null);
  assert.equal(cjs.classFor('Open Sans', 300, true), 'sx-open-sans-300-italic');
  cjs.configure({ cdn: 'https://example.com/f/' });
  assert.equal(cjs.cssUrl(['sx-inter-400', 'sx-inter-700']), 'https://example.com/f/css?c=sx-inter-400,sx-inter-700');
  const esm = await import(pathToFileURL(path.join(pkgDir, 'index.mjs')));
  assert.equal(typeof esm.classFor, 'function'); assert.equal(typeof esm.default.search, 'function');
  const pj = JSON.parse(fs.readFileSync(path.join(pkgDir, 'package.json'), 'utf8'));
  assert.equal(pj.exports['.'].style, './stiknex-fonts.css');
  for (const f of pj.files.filter((x) => !x.includes('/') && x !== 'bin' && x !== 'Stiknex-Fonts-Guide.docx')) assert.ok(fs.existsSync(path.join(pkgDir, f)), `listed file exists: ${f}`);
  ok('CommonJS + ESM entry points, class parser, exports/files consistent');
  const { findFontClasses } = await import(pathToFileURL(path.join(pkgDir, 'vite.mjs')));
  const t = fs.mkdtempSync(path.join(os.tmpdir(), 'sxf-scan-'));
  fs.writeFileSync(path.join(t, 'a.jsx'), '<h1 className="sx-inter-700 sx-flex sx-home"/><p class="sx-open-sans-400-italic sx-p-4">');
  assert.deepEqual(findFontClasses(t), ['sx-inter-700', 'sx-open-sans-400-italic']);
  fs.rmSync(t, { recursive: true, force: true });
  ok('source scanner finds font classes and ignores icon/utility classes');
  const css = await (await fetch(`${origin}/font-api/css?c=sx-inter-700,sx-nosuchfont-400`)).text();
  assert.match(css, /@font-face\{font-family:"Inter"[^}]*font-weight:700/); assert.match(css, /\.sx-inter-700\{font-family:"Inter"/); assert.doesNotMatch(css, /nosuchfont/);
  ok('real handler: /css returns @font-face + class only for known fonts');
}

// 2. Chrome
const pw = await import('playwright-core').catch(() => null);
const exe = ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find((p) => fs.existsSync(p));
const browser = pw && exe ? await pw.chromium.launch({ executablePath: exe, args: ['--no-sandbox'] }) : null;
if (!browser) console.log('  skip - browser tests');
try {
  if (browser) {
    const ctx = await browser.newContext(); const page = await ctx.newPage();
    const errors = []; page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(origin);
    await page.waitForFunction(() => [...document.fonts].some((f) => f.family.replace(/"/g, '') === 'Inter' && f.weight === '700' && f.status === 'loaded'), null, { timeout: 8000 });
    assert.match(await page.evaluate(() => getComputedStyle(document.getElementById('a')).fontFamily), /Inter/);
    assert.equal(await page.evaluate(() => getComputedStyle(document.getElementById('a')).fontWeight), '700');
    ok('CDN: <h1 class="sx-inter-700"> downloads Inter Bold and applies it');
    await page.evaluate(() => { document.getElementById('b').className = 'sx-inter-400'; });
    await page.waitForFunction(() => [...document.fonts].some((f) => f.family.replace(/"/g, '') === 'Inter' && f.weight === '400' && f.status === 'loaded'), null, { timeout: 8000 });
    ok('CDN: classes added later (SPA / dynamic DOM) are picked up');
    assert.deepEqual(errors, []);
    // offline / second visit: block the css endpoint, cache must still style the page
    const page2 = await ctx.newPage();
    await page2.route('**/font-api/css**', (r) => r.abort());
    await page2.goto(origin);
    await page2.waitForTimeout(400);
    assert.match(await page2.evaluate(() => document.getElementById('sx-fonts-style')?.textContent || ''), /\.sx-inter-700\{/);
    ok('local-first: second visit gets the CSS from localStorage with /css blocked');
    await ctx.close();
  }

  // 3. Vite build with self-hosting
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sxf-vite-'));
  fs.mkdirSync(path.join(tmp, 'node_modules'), { recursive: true });
  fs.symlinkSync(pkgDir, path.join(tmp, 'node_modules', 'sx-fonts'), 'dir');
  fs.writeFileSync(path.join(tmp, 'index.html'), '<!doctype html><link rel="stylesheet" href="/style.css"><h1 class="sx-inter-700">Hi</h1><script type="module" src="/main.js"></script>');
  fs.writeFileSync(path.join(tmp, 'style.css'), '@import "sx-fonts";\nbody{margin:0}\n');
  fs.writeFileSync(path.join(tmp, 'main.js'), 'document.body.append("x");\n');
  const { build } = await import(pathToFileURL(path.join(repo, 'node_modules', 'vite', 'dist', 'node', 'index.js')));
  const { default: plugin } = await import(pathToFileURL(path.join(pkgDir, 'vite.mjs')));
  await build({ root: tmp, logLevel: 'silent', configFile: false, plugins: [plugin({ cdn: `${origin}/font-api`, selfHost: true })], build: { outDir: 'dist', emptyOutDir: true } });
  const assets = path.join(tmp, 'dist', 'assets');
  const css = fs.readdirSync(assets).filter((f) => f.endsWith('.css')).map((f) => fs.readFileSync(path.join(assets, f), 'utf8')).join('');
  assert.match(css, /@font-face/); assert.match(css, /\.sx-inter-700/);
  assert.doesNotMatch(css, new RegExp(origin.replace(/[.]/g, '\\.')), 'font URLs are local, not the CDN');
  assert.ok(fs.existsSync(path.join(tmp, 'dist', 'fonts', 'sx-fonts', 'inter', 'latin-700-normal.woff2')) || fs.readdirSync(assets).some((f) => f.endsWith('.woff2')), 'woff2 copied into the build');
  ok('Vite: `@import "sx-fonts";` + plugin(selfHost) inlines only used fonts and ships woff2 from your own domain');

  // 4. CLI
  const out = path.join(tmp, 'cli-out');
  const r = await new Promise((res) => execFile(process.execPath, [path.join(pkgDir, 'bin', 'sx-fonts.js'), 'add', 'inter', '--weights', '400', '--out', out, '--cdn', `${origin}/font-api`], { encoding: 'utf8' }, (err, so, se) => res({ status: err ? err.code || 1 : 0, stderr: se })));
  assert.equal(r.status, 0, r.stderr);
  assert.match(fs.readFileSync(path.join(out, 'fonts.css'), 'utf8'), /url\(inter\/latin-400-normal\.woff2\)/);
  assert.ok(fs.existsSync(path.join(out, 'inter', 'latin-400-normal.woff2')));
  assert.match(fs.readFileSync(path.join(out, 'FONT-LICENSES.txt'), 'utf8'), /OFL-1\.1/);
  fs.rmSync(tmp, { recursive: true, force: true });
  ok('CLI: `sx-fonts add inter` writes woff2 + fonts.css + licence notes');
} finally { await browser?.close(); server.closeAllConnections?.(); server.close(); }
console.log(`\n${passed} checks passed`);
