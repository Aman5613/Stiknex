// Admin API of the Storage Manager, mounted inside api/auth.js (action=storage-*). No new Vercel function.
// Reading needs an admin JWT. EVERY change (add / edit / move data / delete) additionally needs a fresh
// authenticator (TOTP) code, and deleting also needs the exact node name typed. Secrets are never returned.
import speakeasy from 'speakeasy';
import { verifyAdminToken } from '../auth.js';
import { rateLimit } from '../limits.js';
import * as pool from './pool.js';

async function triggerAutoSeed(purpose) {
  const token = process.env.GITHUB_SEED_TOKEN;
  if (!token) return false;
  const repo = process.env.GITHUB_REPO || 'vishalmall8419/stiknex';
  const ref = process.env.GITHUB_SEED_REF || 'main';
  try {
    const r = await fetch(`https://api.github.com/repos/${repo}/actions/workflows/seed-storage.yml/dispatches`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ ref }),
      signal: AbortSignal.timeout(4000),
    });
    if (!r.ok) console.warn('[storage] auto-seed dispatch failed:', purpose, r.status);
    return r.ok;
  } catch (e) {
    console.warn('[storage] auto-seed dispatch error:', e.message);
    return false;
  }
}

const body = (req) => { try { return typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {}; } catch { return {}; } };
const ip = (req) => String(req.headers?.['x-forwarded-for'] || req.socket?.remoteAddress || '').split(',')[0].trim();
const fail = (res, status, message, extra = {}) => res.status(status).json({ success: false, message, ...extra });

/** Verifies a TOTP for this admin, once per code, with the same lockout as the admin login. Returns the admin doc or sends an error. */
let adminFinder = async (email) => {
  const { default: connect } = await import('../db.js');
  const { default: Admin } = await import('../../_models/Admin.js');
  await connect();
  return Admin.findOne({ email });
};
export const setAdminFinder = (f) => { adminFinder = f; }; // tests

export async function requireTotp(req, res, decoded, token) {
  const admin = await adminFinder(decoded.email);
  if (!admin?.twoFactorSecret) { fail(res, 401, 'Authenticator is not set up for this admin.'); return null; }
  if (admin.lockUntil && admin.lockUntil > Date.now()) { fail(res, 429, `Locked for ${Math.ceil((admin.lockUntil - Date.now()) / 60000)} min (too many wrong codes).`); return null; }
  const code = String(token || '').replace(/\s/g, '');
  const ok = /^\d{6}$/.test(code) && code !== admin.lastStorageTotp && speakeasy.totp.verify({ secret: admin.twoFactorSecret, encoding: 'base32', token: code, window: 1 });
  if (!ok) {
    admin.failedLoginAttempts = (admin.failedLoginAttempts || 0) + 1;
    if (admin.failedLoginAttempts >= 5) admin.lockUntil = Date.now() + 15 * 60 * 1000;
    await admin.save();
    fail(res, 401, 'Wrong or already used authenticator code. Wait for the next code.');
    return null;
  }
  admin.failedLoginAttempts = 0; admin.lockUntil = undefined; admin.lastStorageTotp = code;
  await admin.save();
  return admin;
}

export default async function handleStorage(action, req, res) {
  const v = verifyAdminToken(req);
  if (!v.valid) return fail(res, 401, v.message);
  const admin = v.decoded.email;
  const rl = await rateLimit(admin, 'storage', 60, 60);
  if (!rl.ok) return fail(res, 429, 'Too many requests.');
  const b = body(req);
  const mutating = ['storage-add', 'storage-update', 'storage-drain', 'storage-delete'].includes(action);
  try {
    if (mutating && req.method !== 'POST') return fail(res, 405, 'POST required.');
    if (action === 'storage-overview') return res.status(200).json({ success: true, ...(await pool.overview()), db: { main: 'MONGODB_URI (control plane)' } });
    if (action === 'storage-audit') return res.status(200).json({ success: true, items: (await pool.listAudit(60)).map((a) => ({ at: a.at, admin: a.admin, action: a.action, node: a.node, ok: a.ok, note: a.note })) });
    if (action === 'storage-refresh') { await Promise.all((await pool.nodes()).map((n) => pool.refreshUsage(n._id, { force: true }))); pool.invalidate(); return res.status(200).json({ success: true, ...(await pool.overview()) }); }
    if (action === 'storage-test') {
      if (req.method !== 'POST') return fail(res, 405, 'POST required.');
      pool.validateNodeInput({ name: 'test-node', kind: b.kind, purpose: b.purpose, secret: b.secret, limitMB: 0 });
      try { const t = await pool.testSecret(b.kind, b.secret); return res.status(200).json({ success: true, ok: true, usedMB: +(t.usage.usedBytes / 1048576).toFixed(2), items: t.usage.items, empty: t.empty }); }
      catch (e) { return res.status(200).json({ success: true, ok: false, message: String(e.message).slice(0, 200) }); }
    }
    if (!mutating) return fail(res, 404, 'Unknown storage action.');

    // ----- every change: fresh authenticator code first -----
    const who = await requireTotp(req, res, v.decoded, b.totp);
    if (!who) { await pool.audit({ admin, action, node: b.name || b.id || '', ok: false, note: 'bad totp', ip: ip(req) }); return; }

    if (action === 'storage-add') {
      const n = await pool.addNode({ name: String(b.name || '').trim().toLowerCase(), kind: b.kind, purpose: b.purpose, secret: b.secret, limitMB: b.limitMB ?? 0, createdBy: admin });
      await pool.audit({ admin, action, node: n.name, ok: true, note: `${n.kind}/${n.purpose} limit ${n.limitMB}MB`, ip: ip(req) });
      const seedTriggered = n.kind === 'mongo' ? await triggerAutoSeed(n.purpose) : false;
      return res.status(200).json({ success: true, node: n, seedTriggered, ...(await pool.overview()) });
    }
    const node = await pool.nodeById(String(b.id || ''));
    if (!node) return fail(res, 404, 'Node not found.');
    let seedTriggered = false;
    if (action === 'storage-update') {
      await pool.updateNode(node._id, { limitMB: b.limitMB, readOnly: b.readOnly, name: b.name });
      await pool.audit({ admin, action, node: node.name, ok: true, note: JSON.stringify({ limitMB: b.limitMB, readOnly: b.readOnly, name: b.name }), ip: ip(req) });
      const expanded = (b.limitMB != null && Number(b.limitMB) > Number(node.limitMB || 0)) || b.readOnly === false;
      if (node.kind === 'mongo' && expanded) seedTriggered = await triggerAutoSeed(node.purpose);
    } else if (action === 'storage-drain') {
      const r = await pool.drain(node._id);
      await pool.audit({ admin, action, node: node.name, ok: true, note: `moved ${r.moved}`, ip: ip(req) });
    } else if (action === 'storage-delete') {
      if (String(b.confirmName || '') !== node.name) { await pool.audit({ admin, action, node: node.name, ok: false, note: 'name mismatch', ip: ip(req) }); return fail(res, 400, `Type the database name exactly ("${node.name}") to confirm.`); }
      await pool.removeNode(node._id);
      await pool.audit({ admin, action, node: node.name, ok: true, note: 'removed from pool (data in the remote DB is untouched)', ip: ip(req) });
    }
    return res.status(200).json({ success: true, seedTriggered, ...(await pool.overview()) });
  } catch (e) {
    const status = e.status || (e.code === 'STORAGE_FULL' ? 409 : 500);
    if (status === 500) console.error('[storage]', e.message);
    return fail(res, status, status === 500 ? 'Storage error.' : e.message, e.code ? { code: e.code } : {});
  }
}
