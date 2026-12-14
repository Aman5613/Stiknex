// Help & Feedback: public "feedback-send" (stored in Mongo, owner is e-mailed when SMTP env is set),
// admin-only "feedback-list" / "feedback-count" / "feedback-update". Routed from api/auth.js (no extra function).
import connectToDatabase from './db.js';
import Feedback from '../_models/Feedback.js';
import { rateLimit } from './limits.js';
import { verifyAdminToken } from './auth.js';

const OWNER = process.env.FEEDBACK_TO || 'vishal.mall02@outlook.com';
const body = (req) => { try { return typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {}; } catch { return {}; } };
const clean = (s, n) => String(s ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').trim().slice(0, n);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ip = (req) => String(req.headers?.['x-forwarded-for'] || req.socket?.remoteAddress || 'x').split(',')[0].trim();

let mailer = null;
export function __setMailer(fn) { mailer = fn; }

async function notifyOwner(doc) {
  if (mailer) return mailer(doc);
  const { FEEDBACK_SMTP_HOST: host, FEEDBACK_SMTP_USER: user, FEEDBACK_SMTP_PASS: pass } = process.env;
  if (!host || !user || !pass) return false;
  const nodemailer = (await import('nodemailer')).default;
  const t = nodemailer.createTransport({ host, port: Number(process.env.FEEDBACK_SMTP_PORT || 587), secure: process.env.FEEDBACK_SMTP_SECURE === '1', auth: { user, pass }, connectionTimeout: 8000, socketTimeout: 8000 });
  await t.sendMail({
    from: user, to: OWNER, replyTo: doc.email || undefined,
    subject: `[Stiknex ${doc.kind.toUpperCase()}] ${doc.subject || doc.message.slice(0, 60)}`.replace(/[\r\n]/g, ' '),
    html: `<p><b>${esc(doc.kind)}</b> from ${esc(doc.name || 'anonymous')} ${esc(doc.email || '')}</p><p>${esc(doc.message).replace(/\n/g, '<br>')}</p><p style="color:#666">Page: ${esc(doc.page)}</p>`,
  });
  return true;
}

export default async function handleFeedback(action, req, res) {
  const fail = (c, m) => res.status(c).json({ success: false, message: m });
  try {
    if (action === 'feedback-send') {
      if (req.method !== 'POST') return fail(405, 'POST required.');
      const rl = await rateLimit(ip(req), 'feedback', 5, 600);
      if (!rl.ok) return fail(429, 'Too many messages. Please wait a few minutes.');
      const b = body(req);
      if (b.website) return res.status(200).json({ success: true }); // honeypot
      const message = clean(b.message, 5000);
      if (message.length < 5) return fail(400, 'Please write a little more.');
      const email = clean(b.email, 254);
      if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return fail(400, 'That email does not look right.');
      await connectToDatabase();
      const doc = await Feedback.create({
        kind: ['feedback', 'bug', 'urgent', 'idea'].includes(b.kind) ? b.kind : 'feedback',
        subject: clean(b.subject, 200), message, name: clean(b.name, 120), email,
        page: clean(b.page, 300), ua: clean(req.headers?.['user-agent'], 300),
      });
      let mailed = false;
      try { mailed = !!(await notifyOwner(doc)); } catch { mailed = false; }
      if (mailed) { doc.mailed = true; await doc.save().catch(() => {}); }
      return res.status(200).json({ success: true, id: String(doc._id), mailed });
    }

    const v = verifyAdminToken(req);
    if (!v.valid) return fail(401, v.message);
    await connectToDatabase();
    if (action === 'feedback-count') return res.status(200).json({ success: true, new: await Feedback.countDocuments({ status: 'new' }), urgent: await Feedback.countDocuments({ status: 'new', kind: 'urgent' }) });
    if (action === 'feedback-list') {
      const status = req.query?.status;
      const q = ['new', 'seen', 'resolved'].includes(status) ? { status } : {};
      const items = await Feedback.find(q).sort({ createdAt: -1 }).limit(200).lean();
      return res.status(200).json({ success: true, items });
    }
    if (action === 'feedback-update') {
      if (req.method !== 'POST') return fail(405, 'POST required.');
      const b = body(req);
      if (!/^[a-f0-9]{24}$/i.test(String(b.id))) return fail(400, 'Bad id.');
      if (b.delete) { await Feedback.deleteOne({ _id: b.id }); return res.status(200).json({ success: true }); }
      if (!['new', 'seen', 'resolved'].includes(b.status)) return fail(400, 'Bad status.');
      await Feedback.updateOne({ _id: b.id }, { status: b.status });
      return res.status(200).json({ success: true });
    }
    return fail(404, 'Unknown feedback action.');
  } catch (e) {
    return fail(500, 'Could not process feedback.');
  }
}
