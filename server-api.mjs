import 'dotenv/config';
import express from 'express';
import compression from 'compression';
import path from 'node:path';
import fs from 'node:fs';

const app = express();
const PORT = Number(process.env.PORT || 3000);

app.set('trust proxy', 1);
app.use(compression());

// Parse JSON and URL-encoded bodies while preserving rawBody for webhooks if needed
app.use(express.json({ limit: '15mb', verify: (req, _res, buf) => { req.rawBody = buf; } }));
app.use(express.urlencoded({ extended: true, limit: '15mb' }));

// Health check endpoint for cron-job.org / Render keep-alive
app.get('/health', (_req, res) => {
  res.set('Cache-Control', 'no-store');
  res.status(200).json({ ok: true, service: 'stiknex-api', uptime: Math.round(process.uptime()), ts: Date.now() });
});

const handlerCache = new Map();
async function loadHandler(scriptName) {
  if (handlerCache.has(scriptName)) return handlerCache.get(scriptName);
  const filePath = path.resolve(process.cwd(), 'api', `${scriptName}.js`);
  if (!fs.existsSync(filePath)) return null;
  const mod = await import(`file://${filePath.replace(/\\/g, '/')}`);
  const fn = mod.default;
  if (typeof fn === 'function') handlerCache.set(scriptName, fn);
  return fn || null;
}

function resolveRoute(req) {
  const urlObj = new URL(req.originalUrl || req.url, 'http://localhost');
  const pathname = urlObj.pathname;
  const extraQuery = {};
  let scriptName = null;

  if (pathname.startsWith('/s/')) {
    scriptName = 'analytics';
    extraQuery.action = 'redirect';
    extraQuery.code = pathname.split('/')[2] || '';
  } else if (pathname.startsWith('/icon-api/')) {
    scriptName = 'auth';
    extraQuery.__ic = pathname.slice('/icon-api/'.length);
  } else if (pathname.startsWith('/font-api/')) {
    scriptName = 'auth';
    extraQuery.__fn = pathname.slice('/font-api/'.length);
  } else if (pathname.startsWith('/class-api/')) {
    scriptName = 'auth';
    extraQuery.__cl = pathname.slice('/class-api/'.length);
  } else if (pathname === '/sitemap.xml') {
    scriptName = 'sitemap.xml';
  } else if (pathname.startsWith('/blog/')) {
    scriptName = 'render-page';
    extraQuery.type = 'blog';
    extraQuery.slug = pathname.slice('/blog/'.length).replace(/\/$/, '');
  } else if (pathname.startsWith('/api/')) {
    scriptName = pathname.replace(/^\/api\//, '').split('/')[0];
    const parts = pathname.split('/');
    const subAction = parts[3] || '';
    const nestedAction = parts[4] || '';

    if (scriptName === 'admin-blogs') { scriptName = 'blogs'; extraQuery.admin = 'true'; }
    else if (scriptName === 'dashboard-trends') { scriptName = 'trends'; extraQuery.view = 'dashboard'; }
    else if (scriptName === 'trends-admin') { scriptName = 'trends'; extraQuery.view = 'admin'; }
    else if (scriptName === 'latest-keywords') { scriptName = 'trends'; extraQuery.view = 'keywords'; }
    else if (scriptName === 'external-services' || scriptName === 'monitor-external') { scriptName = 'seo-stats'; extraQuery.action = 'monitor-external'; }
    else if (scriptName === 'create-order') { scriptName = 'supporters'; extraQuery.action = 'create-order'; }
    else if (scriptName === 'verify-payment') { scriptName = 'supporters'; extraQuery.action = 'verify-payment'; }
    else if (scriptName === 'notebook-pair') { scriptName = 'auth'; extraQuery.action = `notebook-pair-${subAction}`; }
    else if (scriptName === 'notebook-sync') { scriptName = 'auth'; extraQuery.action = subAction ? `notebook-sync-${subAction}` : 'notebook-sync-push'; }
    else if (scriptName === 'google-calendar') {
      scriptName = 'auth';
      if (subAction === 'events' && nestedAction === 'create') extraQuery.action = 'google-calendar-events-create';
      else if (subAction === 'timeline') extraQuery.action = 'google-calendar-timeline';
      else extraQuery.action = `google-calendar-${subAction}`;
    } else if (scriptName === 'shortener') { scriptName = 'analytics'; extraQuery.action = `shortener-${subAction}`; }
    else if (scriptName === 'sync') { scriptName = 'auth'; extraQuery.action = 'sync'; }
    else if (scriptName === 'auth' && subAction) { extraQuery.action = subAction; }
    else if (scriptName === 'user' && subAction) { scriptName = 'auth'; extraQuery.action = `user-${subAction}`; }
    else if (scriptName === 'typing') {
      scriptName = 'auth';
      extraQuery.action = subAction === 'score' ? 'save-typing-score' : 'typing-leaderboard';
    } else if ((scriptName === 'math' || scriptName === 'fraction') && subAction === 'solve') {
      extraQuery.action = `ai-${scriptName}-solve`;
      scriptName = 'auth';
    }
  }

  return { scriptName, query: { ...Object.fromEntries(urlObj.searchParams), ...extraQuery } };
}

app.use(async (req, res) => {
  try {
    const { scriptName, query } = resolveRoute(req);
    if (!scriptName) return res.status(404).json({ error: 'Not found' });
    const fn = await loadHandler(scriptName);
    if (!fn) return res.status(404).json({ error: `API route '${scriptName}' not found` });
    req.query = query;
    return await fn(req, res);
  } catch (err) {
    console.error('[stiknex-api] Error:', err);
    if (!res.headersSent) res.status(500).json({ error: 'Internal Server Error' });
  }
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`[stiknex-api] Listening on port ${PORT}`);
});
