// Website copy tool: ticket endpoint. The copy itself runs on a separate service (clone-service/) because
// it needs a headless browser and minutes of runtime, neither of which Vercel Hobby can give. This handler
// only (1) checks the user is signed in, (2) rate-limits, (3) mints a 10-minute token for that service.
// Routed from api/auth.js (actions "clone-*"), so the 12-function limit is untouched.
import jwt from 'jsonwebtoken';
import { resolveOwner } from './identity.js';
import { rateLimit } from './limits.js';
import { applyCors } from './cors.js';

const NOTICE =
  'Website content (text, images, fonts, code) is usually protected by copyright. Copy only sites you own, have permission to copy, or whose licence allows it.';
const POLICY =
  'Public pages only. Pages behind a login, CAPTCHA, bot protection or DRM are refused, never bypassed.';

const bodyOf = (req) => { try { return typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {}; } catch { return {}; } };

export default async function handleClone(action, req, res) {
  if (applyCors(req, res)) return;
  const serviceUrl = (process.env.CLONE_SERVICE_URL || '').replace(/\/+$/, '');
  const secret = process.env.CLONE_TOKEN_SECRET || '';
  const configured = !!(serviceUrl && secret);

  if (action === 'clone-status') {
    return res.status(200).json({ success: true, configured, notice: NOTICE, policy: POLICY });
  }
  if (action === 'clone-ticket') {
    if (req.method !== 'POST') return res.status(405).json({ success: false, error: 'Method not allowed' });
    if (!configured) return res.status(503).json({ success: false, error: 'The website copy service is not set up yet.' });
    const owner = await resolveOwner(req, bodyOf(req));
    if (!owner) return res.status(401).json({ success: false, error: 'Please sign in first.' });
    const rl = await rateLimit(owner.key, 'clone-ticket', 8, 3600);
    if (!rl.ok) {
      res.setHeader('Retry-After', String(rl.retryAfter));
      return res.status(429).json({ success: false, error: `Too many copy requests. Try again in ${Math.ceil(rl.retryAfter / 60)} min.` });
    }
    const token = jwt.sign({ typ: 'clone', sub: owner.key }, secret, { algorithm: 'HS256', expiresIn: 600 });
    return res.status(200).json({ success: true, token, serviceUrl, expiresIn: 600, notice: NOTICE, policy: POLICY });
  }
  return res.status(404).json({ success: false, error: 'Unknown action' });
}
