// Shared CORS policy. GET-only public endpoints (blogs, trends, reviews, supporters) stay open to any
// origin (read-only, no cookies/tokens used), everything that accepts writes or auth is origin-locked.
const DEFAULT_ALLOWED = (process.env.ALLOWED_ORIGINS || 'https://stiknex.site,https://www.stiknex.site')
  .split(',').map((s) => s.trim()).filter(Boolean);

export function applyCors(req, res, { credentials = false } = {}) {
  const origin = req.headers.origin || '';
  const isLocal = /^https?:\/\/localhost(:\d+)?$/.test(origin) || /^https?:\/\/127\.0\.0\.1(:\d+)?$/.test(origin);
  const isVercelPreview = /^https:\/\/[\w-]+\.vercel\.app$/.test(origin);
  const allowed = DEFAULT_ALLOWED.includes(origin) || isLocal || isVercelPreview;
  if (allowed) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }
  if (credentials) res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, x-sync-group-id, x-device-id');
  if (req.method === 'OPTIONS') { res.status(204).end(); return true; }
  return false;
}

export function applyPublicCors(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  if (req.method === 'OPTIONS') { res.status(204).end(); return true; }
  return false;
}
