// Stiknex Icons API + CDN, mounted inside the existing api/auth.js function
// (Vercel Hobby allows max 12 files in /api, so there is no separate icons function).
// vercel.json rewrites  /icon-api/:path*  ->  /api/auth?__ic=:path*
let appPromise = null;
const load = () => (appPromise ||= import('./src/app.js'));

/** "/api/auth?__ic=api/search&q=home" -> req.url "/api/search?q=home", req.query {q:'home'} */
export function restoreIconsUrl(req) {
  const raw = req.url || '/';
  const u = new URL(raw, 'http://x');
  const direct = u.pathname.startsWith('/icon-api'); // dev servers / direct hits that were not rewritten
  const path = direct ? u.pathname.replace(/^\/icon-api\/?/, '') : u.searchParams.get('__ic') || '';
  u.searchParams.delete('__ic');
  req.url = `/${path}${u.search}`;
  req.query = Object.fromEntries(u.searchParams); // Vercel pre-fills req.query; make it match the real URL
  return req;
}

export default async function iconsHandler(req, res) {
  try {
    restoreIconsUrl(req);
    const { app, ready } = await load();
    await ready();
    await new Promise((resolve) => {
      res.once('finish', resolve);
      res.once('close', resolve);
      app(req, res);
    });
  } catch (e) {
    console.error('[iconsHandler]', e);
    if (!res.headersSent) res.status(500).json({ ok: false, error: e?.message || 'Icons server error' });
  }
}

export const isIconsRequest = (req) => {
  const url = req.url || '';
  return url.includes('__ic=') || url.startsWith('/icon-api');
};
