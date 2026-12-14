// HTTP API of the clone service. Auth: short-lived HS256 token minted by the Stiknex API (/api/auth?action=clone-ticket).
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { runClone } from './crawler.js';
import { writeZip } from './zip.js';
import { PolicyError, COPYRIGHT_NOTICE, protectionMessage } from './policy.js';

const PORT = Number(process.env.PORT || 8080);
const SECRET = process.env.CLONE_TOKEN_SECRET || '';
const ORIGINS = (process.env.ALLOWED_ORIGINS || 'https://stiknex.site,https://www.stiknex.site').split(',').map((s) => s.trim()).filter(Boolean);
const MAX_JOBS = Number(process.env.MAX_CONCURRENT_JOBS || 2);
const PER_USER_HOUR = Number(process.env.JOBS_PER_USER_HOUR || 4);
const TTL_MS = 15 * 60 * 1000;
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'stiknex-clone-'));

const jobs = new Map(); const userLog = new Map();
const send = (res, code, obj, extra = {}) => { res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store', ...extra }); res.end(JSON.stringify(obj)); };

function cors(req, res) {
  const origin = req.headers.origin || '';
  const ok = ORIGINS.includes(origin) || /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin) || /^https:\/\/[\w-]+\.vercel\.app$/.test(origin);
  if (ok) { res.setHeader('access-control-allow-origin', origin); res.setHeader('vary', 'Origin'); }
  res.setHeader('access-control-allow-methods', 'GET, POST, OPTIONS');
  res.setHeader('access-control-allow-headers', 'authorization, content-type');
  res.setHeader('access-control-max-age', '600');
}

function auth(req) {
  if (!SECRET) return null;
  const t = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  try { const d = jwt.verify(t, SECRET, { algorithms: ['HS256'] }); return d.typ === 'clone' && d.sub ? String(d.sub) : null; } catch { return null; }
}

const readJson = (req) => new Promise((resolve, reject) => {
  let n = 0; const chunks = [];
  req.on('data', (c) => { n += c.length; if (n > 4096) { reject(new Error('too large')); req.destroy(); } else chunks.push(c); });
  req.on('end', () => { try { resolve(JSON.parse(Buffer.concat(chunks).toString() || '{}')); } catch { reject(new Error('bad json')); } });
  req.on('error', reject);
});

const publicJob = (j) => ({ id: j.id, status: j.status, progress: j.progress, kind: j.kind, message: j.message, notice: COPYRIGHT_NOTICE, report: j.report, zipBytes: j.zipBytes });
const running = () => [...jobs.values()].filter((j) => j.status === 'running').length;

async function execute(job, params) {
  try {
    const r = await runClone({ ...params, onProgress: (p) => { job.progress = p; } });
    if (r.status === 'blocked') { job.status = 'blocked'; job.kind = r.kind; job.message = r.message; return; }
    if (r.status === 'failed') { job.status = 'failed'; job.message = r.message; return; }
    const extra = {
      'README-CLONE.txt': `Copied from ${r.report.source} by Stiknex on ${r.report.copiedAt}\n\n${COPYRIGHT_NOTICE}\n\nOpen index.html to browse the copy. Pages that needed JavaScript were saved as the finished page (scripts removed), so forms, logins and live data will not work offline.\n`,
      '_clone-report.json': JSON.stringify(r.report, null, 2),
    };
    job.zipPath = path.join(TMP, `${job.id}.zip`);
    job.zipBytes = await writeZip(job.zipPath, r.files, extra);
    job.report = { pages: r.report.pages, files: r.report.files, warnings: r.report.warnings, skipped: r.report.skipped.length, javascriptRendered: r.report.javascriptRendered };
    job.status = 'done';
  } catch (e) {
    job.status = 'failed';
    job.message = e instanceof PolicyError ? e.message : 'The copy failed unexpectedly. Please try again or try a smaller site.';
    if (!(e instanceof PolicyError)) console.error('[clone] job failed', job.id, e);
  } finally { job.finishedAt = Date.now(); }
}

const server = http.createServer(async (req, res) => {
  cors(req, res);
  if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
  const url = new URL(req.url, 'http://x');
  try {
    if (url.pathname === '/healthz') {
      let render = false; try { await import('playwright-core'); render = true; } catch { /* optional */ }
      return send(res, 200, { ok: true, render, configured: !!SECRET });
    }
    const sub = auth(req);
    if (!sub) return send(res, 401, { error: 'Please sign in to Stiknex and try again.' });

    if (req.method === 'POST' && url.pathname === '/v1/jobs') {
      const body = await readJson(req);
      if (body.acknowledgeCopyright !== true) return send(res, 400, { error: 'You must confirm you have the right to copy this website.', notice: COPYRIGHT_NOTICE });
      const now = Date.now(); const log = (userLog.get(sub) || []).filter((t) => now - t < 3600e3);
      if (log.length >= PER_USER_HOUR) return send(res, 429, { error: `Limit reached: ${PER_USER_HOUR} copies per hour.` });
      if (running() >= MAX_JOBS) return send(res, 503, { error: 'The copy server is busy. Please try again in a minute.' }, { 'retry-after': '60' });
      log.push(now); userLog.set(sub, log);
      const id = crypto.randomBytes(12).toString('hex');
      const job = { id, sub, status: 'running', progress: { phase: 'queued', pages: 0, assets: 0, bytes: 0 }, createdAt: now };
      jobs.set(id, job);
      const mode = ['auto', 'static', 'render'].includes(body.mode) ? body.mode : 'auto';
      execute(job, { url: String(body.url || ''), mode, maxPages: body.maxPages, maxDepth: body.maxDepth, keepScripts: body.keepScripts === true });
      return send(res, 202, publicJob(job));
    }

    const m = /^\/v1\/jobs\/([a-f0-9]{24})(\/zip)?$/.exec(url.pathname);
    if (m && req.method === 'GET') {
      const job = jobs.get(m[1]);
      if (!job || job.sub !== sub) return send(res, 404, { error: 'Job not found or expired.' });
      if (!m[2]) return send(res, 200, publicJob(job));
      if (job.status !== 'done' || !job.zipPath) return send(res, 409, { error: job.message || 'The copy is not ready.' });
      const host = (() => { try { return new URL(job.report?.source || 'site').hostname; } catch { return 'site'; } })();
      res.writeHead(200, { 'content-type': 'application/zip', 'content-length': job.zipBytes, 'content-disposition': `attachment; filename="${host.replace(/[^\w.-]/g, '_')}-copy.zip"`, 'cache-control': 'no-store' });
      return fs.createReadStream(job.zipPath).pipe(res);
    }
    return send(res, 404, { error: 'Not found' });
  } catch (e) {
    if (!res.headersSent) send(res, e.message === 'too large' || e.message === 'bad json' ? 400 : 500, { error: e.message === 'bad json' || e.message === 'too large' ? 'Invalid request.' : 'Server error.' });
  }
});

setInterval(() => {
  const now = Date.now();
  for (const [id, j] of jobs) if (now - (j.finishedAt || j.createdAt) > TTL_MS) { if (j.zipPath) fs.rm(j.zipPath, () => {}); jobs.delete(id); }
}, 60e3).unref();

export { server, protectionMessage };
if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  if (!SECRET) console.error('[clone] CLONE_TOKEN_SECRET is not set: every request will be rejected.');
  server.listen(PORT, () => console.log(`[clone] listening on :${PORT}`));
}
