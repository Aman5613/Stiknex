// Website copier. Public pages only. It never logs in, never solves/bypasses CAPTCHA or bot checks and
// never touches DRM: when it meets one of those it STOPS and reports it (see policy.js).
import * as cheerio from 'cheerio';
import { Agent, fetch as ufetch } from 'undici';
import {
  USER_AGENT, safeLookup, assertPublicUrl, PolicyError, parseRobots, robotsAllows,
  detectProtection, protectionMessage, looksLikeSpaShell, COPYRIGHT_NOTICE,
} from './policy.js';
import { localPathFor, relLink, sameSite, parseSrcset, buildSrcset } from './paths.js';

const agent = new Agent({ connect: { lookup: safeLookup }, headersTimeout: 15000, bodyTimeout: 20000 });
const STREAM_RE = /\.(m3u8|mpd|ism|ismv)(\?|$)/i;
const SKIP_SCHEME = /^(data:|javascript:|mailto:|tel:|blob:|about:|#)/i;
const clamp = (n, lo, hi, d) => { n = Number(n); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };

async function pool(items, limit, fn) {
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (i < items.length) { const it = items[i++]; await fn(it); }
  }));
}

async function readCapped(res, cap) {
  const chunks = []; let n = 0;
  for await (const c of res.body) { n += c.length; if (n > cap) { try { res.body.destroy?.(); } catch { /* ignore */ } return null; } chunks.push(c); }
  return Buffer.concat(chunks);
}

export async function runClone(opts) {
  const o = {
    mode: 'auto', maxPages: 25, maxDepth: 2, maxBytes: 100 * 1024 * 1024, maxFileBytes: 25 * 1024 * 1024,
    maxAssets: 1500, timeoutMs: 4 * 60 * 1000, concurrency: 6, keepScripts: false, respectRobots: true, ...opts,
  };
  o.maxPages = clamp(o.maxPages, 1, 100, 25); o.maxDepth = clamp(o.maxDepth, 0, 4, 2);
  const progress = opts.onProgress || (() => {});
  const startedAt = Date.now();
  const deadline = () => Date.now() > startedAt + o.timeoutMs;

  const start = await assertPublicUrl(o.url);
  const siteHost = start.hostname;
  const state = { pages: new Map(), assets: new Map(), files: new Map(), used: new Map(), skipped: [], warnings: [], bytes: 0, truncated: false, drm: false };
  const robots = { groups: null };
  let browser = null; let renderer = null;

  const stats = (phase, current = '') => progress({ phase, pages: state.pages.size, assets: state.assets.size, bytes: state.bytes, current });
  const warn = (m) => { if (!state.warnings.includes(m)) state.warnings.push(m); };
  const skip = (url, reason) => state.skipped.push({ url, reason });

  async function loadRobots() {
    try {
      const r = await ufetch(new URL('/robots.txt', start).href, { dispatcher: agent, headers: { 'user-agent': USER_AGENT }, signal: AbortSignal.timeout(8000) });
      robots.groups = r.ok ? parseRobots(await r.text()) : [];
    } catch { robots.groups = []; }
  }
  const robotsOk = (u) => !o.respectRobots || !robots.groups || robotsAllows(robots.groups, u.pathname + u.search);

  async function httpGet(url, { page = false, accept } = {}) {
    let cur = url;
    for (let hop = 0; hop < 6; hop++) {
      const res = await ufetch(cur, {
        dispatcher: agent, redirect: 'manual', signal: AbortSignal.timeout(15000),
        headers: { 'user-agent': USER_AGENT, accept: accept || (page ? 'text/html,application/xhtml+xml,*/*;q=0.8' : '*/*'), 'accept-language': 'en' },
      });
      if (res.status >= 300 && res.status < 400 && res.headers.get('location')) {
        cur = new URL(res.headers.get('location'), cur).href;
        if (!/^https?:/i.test(cur)) throw new Error('bad redirect');
        if (page && !sameSite(cur, start.href)) throw new PolicyError('offsite-redirect', 'The page redirects to another website.');
        continue;
      }
      const headers = Object.fromEntries(res.headers.entries());
      const buf = res.status === 204 ? Buffer.alloc(0) : await readCapped(res, page ? 8 * 1024 * 1024 : o.maxFileBytes);
      return { status: res.status, headers, body: buf, finalUrl: cur };
    }
    throw new Error('too many redirects');
  }

  // ---------- optional JS rendering via Playwright ----------
  async function ensureRenderer() {
    if (renderer) return renderer;
    let pw;
    try { pw = await import('playwright-core'); } catch { return null; }
    const exe = process.env.CHROMIUM_PATH || undefined;
    try { browser = await pw.chromium.launch({ headless: true, executablePath: exe, args: ['--no-sandbox', '--disable-dev-shm-usage'] }); } catch { return null; }
    const hostOk = new Map();
    const context = await browser.newContext({ userAgent: USER_AGENT, serviceWorkers: 'block', viewport: { width: 1366, height: 900 } });
    await context.addInitScript(() => {
      const f = navigator.requestMediaKeySystemAccess;
      if (f) navigator.requestMediaKeySystemAccess = function (...a) { window.__stiknexDrm = true; return f.apply(this, a); };
    });
    await context.route('**/*', async (route) => {
      const u = route.request().url();
      if (!/^https?:/i.test(u)) return route.continue();
      try {
        const h = new URL(u).hostname;
        if (!hostOk.has(h)) hostOk.set(h, assertPublicUrl(u).then(() => true, () => false));
        if (!(await hostOk.get(h))) return route.abort('blockedbyclient');
        if (STREAM_RE.test(u)) return route.abort('blockedbyclient');
        return route.continue();
      } catch { return route.abort('failed'); }
    });
    renderer = {
      async render(url) {
        const page = await context.newPage(); const captured = new Map();
        page.on('response', async (r) => {
          try {
            const ru = r.url(); if (!/^https?:/i.test(ru) || r.status() >= 400 || r.request().resourceType() === 'document' && ru === url) return;
            const len = Number(r.headers()['content-length'] || 0); if (len > o.maxFileBytes) return;
            const b = await r.body(); if (b.length <= o.maxFileBytes) captured.set(ru.split('#')[0], { body: b, type: r.headers()['content-type'] || '' });
          } catch { /* redirect / aborted */ }
        });
        let status = 0; let headers = {};
        try {
          const resp = await page.goto(url, { waitUntil: 'networkidle', timeout: 25000 }).catch(async () => page.goto(url, { waitUntil: 'domcontentloaded', timeout: 20000 }));
          status = resp ? resp.status() : 0; headers = resp ? resp.headers() : {};
          await page.evaluate(async () => { // scroll so lazy-loaded images / sections load
            await new Promise((res) => { let y = 0; const t = setInterval(() => { window.scrollBy(0, 700); y += 700; if (y > document.body.scrollHeight || y > 20000) { clearInterval(t); window.scrollTo(0, 0); res(); } }, 120); });
          }).catch(() => {});
          await page.waitForTimeout(600);
          const html = await page.content(); const finalUrl = page.url();
          if (await page.evaluate(() => !!window.__stiknexDrm).catch(() => false)) state.drm = true;
          return { html, status, headers, finalUrl, captured };
        } finally { await page.close().catch(() => {}); }
      },
    };
    return renderer;
  }

  // ---------- asset fetching + CSS ----------
  function localFor(url, isPage) {
    const base = localPathFor(url, { siteHost, isPage });
    const owner = state.used.get(base);
    if (!owner || owner === url) { state.used.set(base, url); return base; }
    const m = /^(.*?)(\.[A-Za-z0-9]{1,8})?$/.exec(base); const alt = `${m[1]}-${state.used.size}${m[2] || ''}`;
    state.used.set(alt, url); return alt;
  }

  async function fetchAsset(url, capturedMap) {
    url = url.split('#')[0];
    if (state.assets.has(url)) return state.assets.get(url);
    const entry = { url, local: null, ok: false }; state.assets.set(url, entry);
    if (STREAM_RE.test(url)) { skip(url, 'streaming video (HLS/DASH) is not copied'); return entry; }
    if (state.assets.size > o.maxAssets) { state.truncated = true; skip(url, 'asset limit reached'); return entry; }
    if (state.bytes > o.maxBytes) { state.truncated = true; skip(url, 'size limit reached'); return entry; }
    if (deadline()) { state.truncated = true; skip(url, 'time limit reached'); return entry; }
    try {
      let body; let type = '';
      const cap = capturedMap?.get(url);
      if (cap) { body = cap.body; type = cap.type; } else {
        await assertPublicUrl(url);
        const r = await httpGet(url);
        if (r.status >= 400 || !r.body) { skip(url, r.body ? `HTTP ${r.status}` : 'file too large'); return entry; }
        body = r.body; type = r.headers['content-type'] || '';
      }
      entry.local = localFor(url, false); entry.type = type;
      if (/text\/css/i.test(type) || /\.css(\?|$)/i.test(url)) body = Buffer.from(await rewriteCss(body.toString('utf8'), url, entry.local, capturedMap));
      state.files.set(entry.local, body); state.bytes += body.length; entry.ok = true;
      if (state.assets.size % 5 === 0) stats('assets', url);
    } catch (e) { skip(url, e.code === 'EBLOCKED' || e instanceof PolicyError ? 'blocked (private address)' : (e.message || 'failed')); }
    return entry;
  }

  const CSS_URL = /url\(\s*(['"]?)([^'")]+?)\1\s*\)|@import\s+(['"])([^'"]+)\3/gi;
  async function rewriteCss(css, baseUrl, fromLocal, capturedMap) {
    const refs = new Set();
    for (const m of css.matchAll(CSS_URL)) { const r = (m[2] || m[4] || '').trim(); if (r && !SKIP_SCHEME.test(r)) refs.add(r); }
    const map = new Map();
    await pool([...refs], 4, async (r) => {
      let abs; try { abs = new URL(r, baseUrl).href; } catch { return; }
      if (!/^https?:/i.test(abs)) return;
      const a = await fetchAsset(abs, capturedMap); if (a.ok) map.set(r, relLink(fromLocal, a.local));
    });
    return css.replace(CSS_URL, (full, q, u1, q2, u2) => {
      const r = (u1 || u2 || '').trim(); const to = map.get(r); if (!to) return full;
      return u1 !== undefined && u1 !== '' ? `url("${to}")` : `@import "${to}"`;
    });
  }

  // ---------- page handling ----------
  async function fetchPage(url, depth) {
    let res;
    const wantRender = o.mode === 'render';
    if (!wantRender) {
      const r = await httpGet(url, { page: true });
      const html = r.body ? r.body.toString('utf8') : '';
      const prot = detectProtection({ status: r.status, headers: r.headers, html, finalUrl: r.finalUrl });
      if (prot.protected) return { blocked: prot };
      const needsJs = o.mode === 'auto' && looksLikeSpaShell(html);
      if (!needsJs) {
        if (r.status >= 400) return { error: `HTTP ${r.status}` };
        return { html, finalUrl: r.finalUrl, captured: null, rendered: false };
      }
    }
    const rd = await ensureRenderer();
    if (!rd) {
      if (wantRender) return { error: 'JavaScript rendering is not available on this server.' };
      warn('This page builds itself with JavaScript, but the rendering engine is not installed on this server, so only the raw HTML was copied.');
      const r = await httpGet(url, { page: true });
      return { html: r.body ? r.body.toString('utf8') : '', finalUrl: r.finalUrl, captured: null, rendered: false };
    }
    res = await rd.render(url);
    const prot = detectProtection({ status: res.status, headers: res.headers, html: res.html, finalUrl: res.finalUrl });
    if (prot.protected) return { blocked: prot };
    if (res.status >= 400) return { error: `HTTP ${res.status}` };
    return { html: res.html, finalUrl: res.finalUrl, captured: res.captured, rendered: true };
  }

  const toResolve = (el, attr, base, list) => {
    const v = el.attr(attr); if (!v || SKIP_SCHEME.test(v.trim())) return;
    try { list.push({ el, attr, abs: new URL(v.trim(), base).href }); } catch { /* ignore */ }
  };

  async function processPage(url, depth) {
    stats('pages', url);
    const got = await fetchPage(url, depth);
    if (got.blocked) return { blocked: got.blocked };
    if (got.error) { skip(url, got.error); return {}; }
    if (!sameSite(got.finalUrl, start.href)) { skip(url, 'redirects to another website'); return {}; }
    const $ = cheerio.load(got.html, { scriptingEnabled: false });
    const baseHref = $('base[href]').attr('href');
    const baseUrl = baseHref ? new URL(baseHref, got.finalUrl).href : got.finalUrl;
    if (got.rendered && !o.keepScripts) { $('script').remove(); $('link[rel~="preload"],link[rel~="modulepreload"],link[rel~="prefetch"]').remove(); }
    $('base').remove(); $('[integrity]').removeAttr('integrity'); $('[crossorigin]').removeAttr('crossorigin');
    $('meta[http-equiv="Content-Security-Policy" i]').remove();
    const local = localFor(got.finalUrl.split('#')[0], true);
    const page = { url, finalUrl: got.finalUrl, local, $, baseUrl, captured: got.captured, links: [] };
    state.pages.set(url, page); if (got.finalUrl !== url) state.pages.set(got.finalUrl, page);
    return { page };
  }

  function collect(page) {
    const { $, baseUrl } = page; const assets = []; const pageLinks = [];
    $('link[href]').each((_, e) => { const el = $(e); const rel = (el.attr('rel') || '').toLowerCase(); if (/stylesheet|icon|manifest|apple-touch|mask-icon/.test(rel)) toResolve(el, 'href', baseUrl, assets); });
    $('script[src]').each((_, e) => toResolve($(e), 'src', baseUrl, assets));
    $('img[src],source[src],video[src],audio[src],track[src],embed[src],input[type=image][src]').each((_, e) => toResolve($(e), 'src', baseUrl, assets));
    $('img[data-src],img[data-lazy-src],source[data-src]').each((_, e) => { const el = $(e); ['data-src', 'data-lazy-src'].forEach((a) => toResolve(el, a, baseUrl, assets)); });
    $('video[poster]').each((_, e) => toResolve($(e), 'poster', baseUrl, assets));
    $('object[data]').each((_, e) => toResolve($(e), 'data', baseUrl, assets));
    $('a[href]').each((_, e) => toResolve($(e), 'href', baseUrl, pageLinks));
    return { assets, pageLinks };
  }

  async function rewritePage(page) {
    const { $, local, baseUrl, captured } = page;
    const setRel = (el, attr, abs, isPageLink) => {
      const clean = abs.split('#')[0]; const frag = abs.includes('#') ? '#' + abs.split('#').slice(1).join('#') : '';
      const ent = isPageLink ? state.pages.get(clean) : state.assets.get(clean);
      if (ent && (isPageLink ? ent.local : ent.ok && ent.local)) el.attr(attr, relLink(local, ent.local) + frag);
      else el.attr(attr, abs);
    };
    const { assets, pageLinks } = collect(page);
    await pool(assets, o.concurrency, async (r) => { if (/^https?:/i.test(r.abs)) await fetchAsset(r.abs, captured); });
    assets.forEach((r) => setRel(r.el, r.attr, r.abs, false));
    pageLinks.forEach((r) => setRel(r.el, r.attr, r.abs, true));
    // srcset
    const sets = [];
    $('img[srcset],source[srcset]').each((_, e) => sets.push($(e)));
    for (const el of sets) {
      const items = parseSrcset(el.attr('srcset')); const out = [];
      await pool(items, 4, async (it) => { try { it.abs = new URL(it.url, baseUrl).href; if (/^https?:/i.test(it.abs)) await fetchAsset(it.abs, captured); } catch { /* ignore */ } });
      for (const it of items) { const a = it.abs && state.assets.get(it.abs.split('#')[0]); out.push({ url: a && a.ok ? relLink(local, a.local) : (it.abs || it.url), desc: it.desc }); }
      el.attr('srcset', buildSrcset(out));
    }
    // inline CSS (style="" and <style>)
    const styled = []; $('[style]').each((_, e) => styled.push($(e))); const tags = []; $('style').each((_, e) => tags.push($(e)));
    for (const el of styled) { const css = el.attr('style'); if (/url\(/i.test(css)) el.attr('style', await rewriteCss(css, baseUrl, local, captured)); }
    for (const el of tags) { const css = el.html(); if (css && /url\(|@import/i.test(css)) el.text(await rewriteCss(css, baseUrl, local, captured)); }
    // target=_blank forms/iframes stay absolute; add a banner comment
    const html = `<!-- Copied by Stiknex from ${page.finalUrl} on ${new Date().toISOString().slice(0, 10)}. ${COPYRIGHT_NOTICE} -->\n` + $.html();
    state.files.set(local, Buffer.from(html, 'utf8')); state.bytes += html.length;
  }

  // ---------- run ----------
  try {
    stats('starting');
    if (o.respectRobots) await loadRobots();
    if (!robotsOk(start)) {
      return { status: 'blocked', kind: 'robots', message: protectionMessage('robots'), notice: COPYRIGHT_NOTICE };
    }
    const queue = [{ url: start.href.split('#')[0], depth: 0 }]; const seen = new Set([queue[0].url]);
    let first = true;
    while (queue.length && state.pages.size < o.maxPages && !deadline()) {
      const batch = queue.splice(0, first ? 1 : Math.min(o.concurrency, o.maxPages - state.pages.size));
      let blocked = null;
      await pool(batch, o.concurrency, async (job) => {
        try {
          const r = await processPage(job.url, job.depth);
          if (r.blocked) { if (first) blocked = r.blocked; else skip(job.url, `protected page (${r.blocked.kind})`); return; }
          if (!r.page) return;
          const { pageLinks } = collect(r.page);
          if (job.depth < o.maxDepth) for (const l of pageLinks) {
            const clean = l.abs.split('#')[0];
            if (!/^https?:/i.test(clean) || seen.has(clean) || !sameSite(clean, start.href)) continue;
            if (/\.(zip|pdf|docx?|xlsx?|pptx?|mp4|mp3|avi|mov|exe|dmg|apk|iso|tar|gz|7z|rar)(\?|$)/i.test(clean)) continue;
            const pu = new URL(clean); if (!robotsOk(pu)) { skip(clean, 'disallowed by robots.txt'); continue; }
            seen.add(clean); queue.push({ url: clean, depth: job.depth + 1 });
          }
        } catch (e) {
          if (first && e instanceof PolicyError) throw e;
          skip(job.url, e.code === 'EBLOCKED' ? 'blocked (private address)' : (e.message || 'failed'));
        }
      });
      if (blocked) return { status: 'blocked', kind: blocked.kind, message: blocked.message, notice: COPYRIGHT_NOTICE };
      if (first && state.pages.size === 0) return { status: 'failed', message: state.skipped[0]?.reason ? `Could not open the page: ${String(state.skipped[0].reason).replace(/\.$/, '')}.` : 'Could not open the page.' };
      first = false;
    }
    if (queue.length) { state.truncated = true; warn(`Stopped at ${state.pages.size} pages (page/time limit). Raise "pages" to copy more.`); }
    stats('rewriting');
    const uniquePages = [...new Set(state.pages.values())];
    for (const p of uniquePages) await rewritePage(p);
    if (state.drm) warn(protectionMessage('drm'));
    if (state.truncated) warn('Some files were skipped because a size/time/file-count limit was reached.');
    return {
      status: 'done', files: state.files, notice: COPYRIGHT_NOTICE,
      report: {
        source: start.href, copiedAt: new Date().toISOString(), pages: uniquePages.length, files: state.files.size, bytes: state.bytes,
        warnings: state.warnings, skipped: state.skipped.slice(0, 500), robotsRespected: o.respectRobots, javascriptRendered: !!renderer,
      },
    };
  } finally { if (browser) await browser.close().catch(() => {}); }
}
