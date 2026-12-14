// Mail merge sender for the Notepad ("mail-send" / "mail-verify"), routed from api/auth.js.
// The user's SMTP credentials (e.g. Gmail address + Google App Password) arrive in the request body, are used
// for this single request only and are NEVER logged, stored, cached or echoed back.
import redisClient from './redis.js';
import { resolveOwner } from './identity.js';
import { rateLimit } from './limits.js';

const MAX_RECIPIENTS = 100;
const MAX_EXTRA = 10; // cc + bcc entries combined
const MAX_HTML = 500 * 1024;
const MAX_SUBJECT = 200;
const PER_MIN = 5;
const PER_DAY = 100;
const SEND_BUDGET_MS = 25000;
const CONN_TIMEOUT_MS = 8000;
const START_MARGIN_MS = 9000; // do not START a send when less than this remains of the budget

const cfg = { delayMs: 150, budgetMs: SEND_BUDGET_MS };
let transportFactory = null;

/** Test hook: replace how transporters are created. Pass null to restore nodemailer. */
export function __setTransportFactory(fn) { transportFactory = fn; }
/** Test hook: tweak timing. */
export function __setConfig(o) { Object.assign(cfg, o); }

const bodyOf = (req) => { try { return typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {}; } catch { return {}; } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const hasCtl = (s) => /[\r\n\u0000\u2028\u2029]/.test(String(s));
const isStr = (v) => typeof v === 'string';

// ---------- validation ----------
const EMAIL_RE = /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$/;
export function isValidEmail(e) {
  return isStr(e) && e.length <= 254 && e.split('@')[0].length <= 64 && EMAIL_RE.test(e) && !e.includes('..');
}

const SERVICES = {
  gmail: { host: 'smtp.gmail.com', port: 465, secure: true },
  outlook: { host: 'smtp-mail.outlook.com', port: 587, secure: false },
  yahoo: { host: 'smtp.mail.yahoo.com', port: 465, secure: true },
};
const ALLOWED_PORTS = [25, 465, 587, 2525];

function privateHost(h) {
  const host = h.toLowerCase();
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal')) return true;
  if (host.includes(':')) return true; // raw IPv6 literals are not accepted
  const m = /^(\d+)\.(\d+)\.(\d+)\.(\d+)$/.exec(host);
  if (m) {
    const [a, b] = [Number(m[1]), Number(m[2])];
    return a === 0 || a === 10 || a === 127 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || a >= 224;
  }
  return false;
}

/** Returns { error } or { config, user, pass }. */
export function resolveSmtp(smtp) {
  if (!smtp || typeof smtp !== 'object') return { error: 'SMTP settings are required.' };
  const { user, pass } = smtp;
  if (!isStr(user) || !isStr(pass) || !user || !pass) return { error: 'Email address and app password are required.' };
  if (hasCtl(user) || user.length > 254 || pass.length > 256) return { error: 'Invalid SMTP credentials.' };
  const service = smtp.service || 'gmail';
  let base;
  if (service === 'custom') {
    const host = isStr(smtp.host) ? smtp.host.trim() : '';
    if (!/^[A-Za-z0-9.-]{1,253}$/.test(host) || privateHost(host)) return { error: 'Invalid SMTP host.' };
    const port = Number(smtp.port) || 587;
    if (!ALLOWED_PORTS.includes(port)) return { error: 'SMTP port must be 25, 465, 587 or 2525.' };
    base = { host, port, secure: smtp.secure === undefined ? port === 465 : !!smtp.secure };
  } else if (SERVICES[service]) {
    base = SERVICES[service];
  } else {
    return { error: 'Unknown mail service.' };
  }
  return { user, pass, config: base };
}

// ---------- HTML sanitizer (allowlist tokenizer, no regex on markup) ----------
const ALLOWED_TAGS = new Set(['a', 'abbr', 'b', 'blockquote', 'br', 'caption', 'center', 'code', 'col', 'colgroup', 'div', 'em', 'font', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'hr', 'i', 'img', 'li', 'ol', 'p', 'pre', 's', 'small', 'span', 'strike', 'strong', 'sub', 'sup', 'table', 'tbody', 'td', 'tfoot', 'th', 'thead', 'tr', 'u', 'ul']);
const VOID_TAGS = new Set(['br', 'hr', 'img', 'col']);
// content of these tags is dropped together with the tag
const DROP_WITH_CONTENT = new Set(['script', 'style', 'iframe', 'object', 'embed', 'form', 'noscript', 'template', 'svg', 'math', 'applet', 'frameset', 'frame', 'textarea', 'select', 'button', 'title', 'head', 'xmp', 'plaintext', 'noembed', 'noframes']);
// dropped as tags only (void/unsafe), no content to speak of
const DROP_TAGS_ONLY = new Set(['link', 'meta', 'base', 'input', 'source', 'track', 'param', 'audio', 'video', 'canvas']);
const GLOBAL_ATTRS = new Set(['style', 'title', 'dir', 'lang', 'align']);
const TAG_ATTRS = {
  a: ['href', 'target', 'name'],
  img: ['src', 'alt', 'width', 'height'],
  font: ['color', 'size', 'face'],
  table: ['border', 'cellpadding', 'cellspacing', 'width', 'bgcolor'],
  td: ['colspan', 'rowspan', 'width', 'height', 'valign', 'bgcolor'],
  th: ['colspan', 'rowspan', 'width', 'height', 'valign', 'bgcolor'],
  tr: ['valign', 'bgcolor'],
  col: ['span', 'width'],
  colgroup: ['span', 'width'],
  ol: ['start', 'type'],
  ul: ['type'],
};

export const escapeHtml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

function decodeEntitiesForCheck(v) {
  // Browsers decode entities in attribute values before interpreting URLs: mirror that before scheme checks.
  return String(v)
    .replace(/&#x([0-9a-f]+);?/gi, (m, h) => { try { return String.fromCodePoint(parseInt(h, 16)); } catch { return ''; } })
    .replace(/&#(\d+);?/g, (m, d) => { try { return String.fromCodePoint(parseInt(d, 10)); } catch { return ''; } })
    .replace(/&(colon|tab|newline|nbsp|amp|lt|gt|quot|apos);?/gi, (m, n) => ({ colon: ':', tab: '\t', newline: '\n', nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }[n.toLowerCase()]));
}

function safeUrl(v, kind) {
  const d = decodeEntitiesForCheck(v);
  let s = '';
  for (const ch of d) { const c = ch.codePointAt(0); if (c > 32 && c !== 0x7f && !(c >= 0x80 && c <= 0xa0) && c !== 0x200b && c !== 0xfeff) s += ch; }
  const lower = s.toLowerCase();
  const colon = lower.indexOf(':');
  const firstSep = ['/', '?', '#'].map((c) => lower.indexOf(c)).filter((i) => i >= 0).reduce((a, b) => Math.min(a, b), Infinity);
  if (colon === -1 || colon > firstSep) return true; // relative URL or anchor
  const scheme = lower.slice(0, colon);
  if (kind === 'href') return scheme === 'http' || scheme === 'https' || scheme === 'mailto' || scheme === 'tel';
  return scheme === 'http' || scheme === 'https';
}

function safeStyle(v) {
  const d = decodeEntitiesForCheck(v).replace(/\\/g, '\\').toLowerCase();
  const compact = d.replace(/[\s\u0000-\u001f]+/g, '').replace(/\/\*.*?\*\//g, '');
  const bad = ['expression', 'javascript:', 'vbscript:', 'url(', '@import', 'behavior', '-moz-binding', 'data:', '\\', '<', '>'];
  if (bad.some((b) => compact.includes(b))) return null;
  return v;
}

function parseTag(html, start) {
  // html[start] === '<'. Returns { end, closing, name, attrs, selfClosing } or null if this is not a tag.
  let i = start + 1;
  let closing = false;
  if (html[i] === '/') { closing = true; i++; }
  let name = '';
  while (i < html.length && /[A-Za-z0-9:-]/.test(html[i])) name += html[i++];
  if (!name || !/^[A-Za-z]/.test(name)) return null;
  const attrs = [];
  let selfClosing = false;
  for (;;) {
    while (i < html.length && /[\s/]/.test(html[i])) { if (html[i] === '/') selfClosing = true; else selfClosing = false; i++; }
    if (i >= html.length) return { end: html.length, closing, name: name.toLowerCase(), attrs, selfClosing, unterminated: true };
    if (html[i] === '>') { i++; break; }
    let an = '';
    while (i < html.length && !/[\s=>/]/.test(html[i])) an += html[i++];
    while (i < html.length && /\s/.test(html[i])) i++;
    let av = '';
    if (html[i] === '=') {
      i++;
      while (i < html.length && /\s/.test(html[i])) i++;
      const q = html[i];
      if (q === '"' || q === "'") {
        i++;
        const e = html.indexOf(q, i);
        if (e === -1) return { end: html.length, closing, name: name.toLowerCase(), attrs, selfClosing, unterminated: true };
        av = html.slice(i, e); i = e + 1;
      } else {
        while (i < html.length && !/[\s>]/.test(html[i])) av += html[i++];
      }
    }
    if (an) attrs.push([an.toLowerCase(), av]);
  }
  return { end: i, closing, name: name.toLowerCase(), attrs, selfClosing };
}

export function sanitizeHtml(input) {
  const html = String(input || '');
  let out = '';
  let i = 0;
  const open = [];
  while (i < html.length) {
    const lt = html.indexOf('<', i);
    if (lt === -1) { out += html.slice(i); break; }
    out += html.slice(i, lt);
    if (html.startsWith('<!--', lt)) { // comments (incl. conditional comments) are dropped
      const e = html.indexOf('-->', lt + 4);
      i = e === -1 ? html.length : e + 3;
      continue;
    }
    const tag = parseTag(html, lt);
    if (!tag) {
      if (html[lt + 1] === '!' || html[lt + 1] === '?') { // doctype / processing instruction
        const e = html.indexOf('>', lt);
        i = e === -1 ? html.length : e + 1;
      } else { out += '&lt;'; i = lt + 1; }
      continue;
    }
    i = tag.end;
    if (tag.unterminated) break; // drop a dangling half tag
    const { name } = tag;
    if (DROP_WITH_CONTENT.has(name)) {
      if (!tag.closing) {
        // skip to the matching close tag (case-insensitive); if absent, drop the rest
        const lower = html.toLowerCase();
        const e = lower.indexOf('</' + name, i);
        if (e === -1) { i = html.length; } else { const g = html.indexOf('>', e); i = g === -1 ? html.length : g + 1; }
      }
      continue;
    }
    if (DROP_TAGS_ONLY.has(name) || !ALLOWED_TAGS.has(name)) continue; // unknown wrapper: keep its text, drop the tag
    if (tag.closing) {
      const idx = open.lastIndexOf(name);
      if (idx !== -1) { // close any unclosed inner tags first so output stays balanced
        while (open.length > idx + 1) out += `</${open.pop()}>`;
        open.pop();
        out += `</${name}>`;
      }
      continue;
    }
    const allowed = new Set([...GLOBAL_ATTRS, ...(TAG_ATTRS[name] || [])]);
    let s = `<${name}`;
    const seen = new Set();
    for (const [an, av] of tag.attrs) {
      if (an.startsWith('on') || !allowed.has(an) || seen.has(an)) continue;
      if ((an === 'href' && !safeUrl(av, 'href')) || (an === 'src' && !safeUrl(av, 'src'))) continue;
      if (an === 'style' && safeStyle(av) === null) continue;
      seen.add(an);
      s += ` ${an}="${escapeHtml(decodeEntitiesForCheck(av).replace(/[\u0000-\u001f]/g, ' '))}"`;
    }
    if (name === 'a' && seen.has('target')) s += ' rel="noopener noreferrer"';
    out += s + '>';
    if (!VOID_TAGS.has(name)) open.push(name);
  }
  while (open.length) out += `</${open.pop()}>`;
  return out;
}

// ---------- merge ----------
const FIELD_RE = /\{\{\s*([^{}]{1,60}?)\s*\}\}/g;
const norm = (k) => String(k).trim().toLowerCase();

function lowerFields(fields) {
  const m = new Map();
  if (fields && typeof fields === 'object') {
    for (const [k, v] of Object.entries(fields)) {
      if (v === null || v === undefined || typeof v === 'object') continue;
      m.set(norm(k), String(v).slice(0, 2000));
    }
  }
  return m;
}

/** Replace {{Field}} in `tpl`. escape=true for HTML context. Returns the text; missing names are pushed to `missing`. */
export function mergeText(tpl, fields, { escape = false, missing = new Set() } = {}) {
  const m = fields instanceof Map ? fields : lowerFields(fields);
  return String(tpl).replace(FIELD_RE, (all, name) => {
    const v = m.get(norm(name));
    if (v === undefined) { missing.add(name.trim()); return ''; }
    return escape ? escapeHtml(v) : v;
  });
}

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'" };
export function htmlToText(html) {
  let out = '';
  let i = 0;
  const h = String(html || '');
  const BLOCK = new Set(['p', 'div', 'br', 'tr', 'li', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'blockquote', 'pre', 'hr', 'table']);
  while (i < h.length) {
    const lt = h.indexOf('<', i);
    if (lt === -1) { out += h.slice(i); break; }
    out += h.slice(i, lt);
    const tag = parseTag(h, lt);
    if (!tag) { out += '<'; i = lt + 1; continue; }
    i = tag.end;
    if (BLOCK.has(tag.name)) out += tag.name === 'li' && !tag.closing ? '\n- ' : '\n';
    else if ((tag.name === 'td' || tag.name === 'th') && tag.closing) out += '\t';
  }
  out = out.replace(/&(#39|[a-z]+);/gi, (m, n) => (ENT[n.toLowerCase()] !== undefined ? ENT[n.toLowerCase()] : m));
  return out.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

// ---------- errors ----------
export function scrubError(err, pass, user) {
  let msg = String((err && err.message) || err || 'Unknown error');
  const secrets = [];
  if (pass) {
    secrets.push(pass, encodeURIComponent(pass), Buffer.from(pass).toString('base64'), Buffer.from(`\u0000${user || ''}\u0000${pass}`).toString('base64'));
    if (user) secrets.push(Buffer.from(user).toString('base64'));
  }
  for (const s of secrets) { if (s && s.length >= 1) msg = msg.split(s).join('[hidden]'); }
  msg = msg.replace(/(AUTH\s+(?:PLAIN|LOGIN|XOAUTH2)\s+)\S+/gi, '$1[hidden]').replace(/(pass(?:word)?["'=:\s]+)\S+/gi, '$1[hidden]');
  return msg.replace(/[\r\n]+/g, ' ').slice(0, 200);
}

const AUTH_HELP = 'Sign-in to your mail account failed. For Gmail, turn on 2-Step Verification, then create a Google App Password (Google Account > Security > App passwords) and paste that 16-character password here instead of your normal password.';

function friendlyError(err, pass, user) {
  const code = err && err.code;
  if (code === 'EAUTH' || (err && err.responseCode === 535)) return { code: 'smtp_auth', message: AUTH_HELP };
  if (code === 'EENVELOPE' || (err && err.responseCode >= 550 && err.responseCode < 560)) return { code: 'rejected', message: 'The mail server rejected this address: ' + scrubError(err, pass, user) };
  if (['ETIMEDOUT', 'ECONNECTION', 'ESOCKET', 'ECONNREFUSED', 'EDNS', 'ENOTFOUND', 'ECONNRESET'].includes(code)) return { code: 'smtp_connect', message: 'Could not reach the mail server. Check the host/port or try again in a moment.' };
  if (err && err.responseCode === 421 || err && err.responseCode === 450 || err && err.responseCode === 452 || (err && err.responseCode === 550 && /limit|quota/i.test(err.message || ''))) return { code: 'limit', message: 'The mail server is limiting sending right now: ' + scrubError(err, pass, user) };
  return { code: 'smtp_error', message: scrubError(err, pass, user) };
}

// ---------- transport ----------
async function makeTransport({ config, user, pass }) {
  const opts = {
    host: config.host, port: config.port, secure: config.secure,
    auth: { user, pass },
    connectionTimeout: CONN_TIMEOUT_MS, greetingTimeout: CONN_TIMEOUT_MS, socketTimeout: CONN_TIMEOUT_MS,
    logger: false, debug: false, disableFileAccess: true, disableUrlAccess: true,
    tls: { minVersion: 'TLSv1.2' },
  };
  if (transportFactory) return transportFactory(opts);
  const nodemailer = (await import('nodemailer')).default;
  return nodemailer.createTransport(opts);
}

function closeQuietly(t) { try { if (t && typeof t.close === 'function') t.close(); } catch { /* ignore */ } }

// ---------- handler ----------
const fail = (res, status, error, extra = {}) => res.status(status).json({ success: false, error, ...extra });

function listOf(v) {
  if (v === undefined || v === null || v === '') return [];
  const arr = Array.isArray(v) ? v : String(v).split(/[,;]/);
  // control characters are kept (not trimmed away) so the caller's hasCtl check can reject them
  return arr.filter((s) => !(isStr(s) && s.trim() === '')).map((s) => (isStr(s) && !hasCtl(s) ? s.trim() : s));
}

async function dailyRecipientQuota(ownerKey, n) {
  const R = redisClient.raw;
  if (!R || typeof R.incrby !== 'function') return { ok: true };
  const win = Math.floor(Date.now() / 1000 / 86400);
  const key = `stiknex:rl:mail-rcpt:${ownerKey}:${win}`;
  try {
    const total = await R.incrby(key, n);
    if (total === n) await R.expire(key, 86400 + 60);
    if (total > PER_DAY) { await R.decrby(key, n); return { ok: false, remaining: Math.max(0, PER_DAY - (total - n)) }; }
    return { ok: true };
  } catch { return { ok: true }; } // fail open like rateLimit
}

export default async function handleMail(action, req, res) {
  res.setHeader('Cache-Control', 'no-store');
  let pass = '';
  let user = '';
  try {
    if (action !== 'mail-send' && action !== 'mail-verify') return fail(res, 400, `Unknown action: ${action}`);
    if (req.method !== 'POST') return res.status(405).json({ success: false, error: 'Method not allowed' });
    const body = bodyOf(req);
    const owner = await resolveOwner(req, body);
    if (!owner) return fail(res, 401, 'Please sign in or pair this device first.');
    const rl = await rateLimit(owner.key, 'mail', PER_MIN, 60);
    if (!rl.ok) {
      res.setHeader('Retry-After', String(rl.retryAfter));
      return fail(res, 429, `Too many requests. Try again in ${rl.retryAfter}s.`);
    }

    const sm = resolveSmtp(body.smtp);
    if (sm.error) return fail(res, 400, sm.error);
    ({ pass, user } = sm);

    if (action === 'mail-verify') {
      const t = await makeTransport(sm);
      try {
        await t.verify();
        return res.json({ success: true, verified: true });
      } catch (e) {
        const f = friendlyError(e, pass, user);
        return res.status(f.code === 'smtp_auth' ? 400 : 502).json({ success: false, verified: false, code: f.code, error: f.message });
      } finally { closeQuietly(t); }
    }

    // ----- mail-send validation -----
    if (!isValidEmail(user)) return fail(res, 400, 'Your sender address must be a valid email address.');
    const subjectTpl = body.subject;
    const htmlTpl = body.html;
    if (!isStr(subjectTpl) || !subjectTpl.trim()) return fail(res, 400, 'Subject is required.');
    if (subjectTpl.length > MAX_SUBJECT) return fail(res, 400, `Subject is too long (max ${MAX_SUBJECT} characters).`);
    if (hasCtl(subjectTpl)) return fail(res, 400, 'Subject must be a single line.');
    if (!isStr(htmlTpl) || !htmlTpl.trim()) return fail(res, 400, 'Message body is required.');
    if (Buffer.byteLength(htmlTpl) > MAX_HTML) return fail(res, 413, 'Message is too large (max 500 KB).');
    const textTpl = body.text === undefined || body.text === null ? null : body.text;
    if (textTpl !== null && (!isStr(textTpl) || Buffer.byteLength(textTpl) > MAX_HTML)) return fail(res, 400, 'Invalid plain-text body.');
    const fromName = body.fromName === undefined || body.fromName === null ? '' : body.fromName;
    if (!isStr(fromName) || hasCtl(fromName) || fromName.length > 100) return fail(res, 400, 'Invalid sender name.');
    const replyTo = body.replyTo === undefined || body.replyTo === null || body.replyTo === '' ? null : body.replyTo;
    if (replyTo !== null && (!isStr(replyTo) || hasCtl(replyTo) || !isValidEmail(replyTo.trim()))) return fail(res, 400, 'Invalid reply-to address.');
    const cc = listOf(body.cc);
    const bcc = listOf(body.bcc);
    if (cc.length + bcc.length > MAX_EXTRA) return fail(res, 400, `Too many CC/BCC addresses (max ${MAX_EXTRA}).`);
    for (const a of [...cc, ...bcc]) if (!isStr(a) || hasCtl(a) || !isValidEmail(a)) return fail(res, 400, 'Invalid CC/BCC address.');

    if (!Array.isArray(body.recipients) || !body.recipients.length) return fail(res, 400, 'Add at least one recipient.');
    if (body.recipients.length > MAX_RECIPIENTS) return fail(res, 400, `Too many recipients (max ${MAX_RECIPIENTS} per request).`);
    const seen = new Set();
    const list = [];
    const results = [];
    for (const r of body.recipients) {
      const raw = r && isStr(r.email) ? r.email : '';
      if (hasCtl(raw)) return fail(res, 400, 'A recipient address contains line breaks and was rejected.');
      const email = raw.trim();
      const key = email.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      if (!isValidEmail(email)) { results.push({ email: email.slice(0, 100), ok: false, error: 'Invalid email address' }); continue; }
      list.push({ email, fields: lowerFields(r.fields) });
    }
    if (!list.length) return res.json({ success: true, sent: 0, failed: results.length, skipped: 0, results, warnings: [] });

    const extra = cc.length + bcc.length;
    const quota = await dailyRecipientQuota(owner.key, list.length * (1 + extra));
    if (!quota.ok) return fail(res, 429, `Daily limit reached (${PER_DAY} recipients per day). It resets within 24 hours.`);

    const mergeMode = !!body.mergeMode;
    const warnings = [];
    const fromAddr = { name: fromName.trim(), address: user };
    const transporter = await makeTransport(sm);
    const started = Date.now();
    let sent = 0;
    let skipped = 0;
    let authFailed = false;
    try {
      for (let idx = 0; idx < list.length; idx++) {
        const { email, fields } = list[idx];
        if (authFailed || Date.now() - started > cfg.budgetMs - START_MARGIN_MS) {
          results.push({ email, ok: false, skipped: true, error: authFailed ? 'Skipped after sign-in failure' : 'Skipped: time limit reached, send again for the rest' });
          skipped++;
          continue;
        }
        const missing = new Set();
        const subject = (mergeMode ? mergeText(subjectTpl, fields, { missing }) : subjectTpl).replace(/[\r\n\u2028\u2029]+/g, ' ').trim().slice(0, MAX_SUBJECT);
        const html = sanitizeHtml(mergeMode ? mergeText(htmlTpl, fields, { escape: true, missing }) : htmlTpl);
        const text = textTpl === null ? htmlToText(html) : (mergeMode ? mergeText(textTpl, fields, { missing }) : textTpl);
        if (missing.size) warnings.push(`${email}: missing field${missing.size > 1 ? 's' : ''} ${[...missing].map((m) => `{{${m}}}`).join(', ')}`);
        try {
          await transporter.sendMail({
            from: fromAddr, to: email, subject, html, text,
            ...(cc.length ? { cc } : {}), ...(bcc.length ? { bcc } : {}), ...(replyTo ? { replyTo: replyTo.trim() } : {}),
          });
          results.push({ email, ok: true });
          sent++;
        } catch (e) {
          const f = friendlyError(e, pass, user);
          if (f.code === 'smtp_auth') authFailed = true;
          results.push({ email, ok: false, error: f.message });
        }
        if (idx < list.length - 1 && cfg.delayMs > 0) await sleep(cfg.delayMs);
      }
    } finally { closeQuietly(transporter); }

    const failed = results.filter((r) => !r.ok && !r.skipped).length;
    const out = { success: true, sent, failed, skipped, results, warnings: warnings.slice(0, 100) };
    if (authFailed) { out.success = false; out.code = 'smtp_auth'; out.error = AUTH_HELP; return res.status(400).json(out); }
    return res.json(out);
  } catch (e) {
    console.error('[mail]', action, e && e.code ? e.code : 'error'); // never log message text: it may echo credentials
    const f = friendlyError(e, pass, user);
    return fail(res, f.code === 'smtp_auth' ? 400 : 500, f.code === 'smtp_error' ? 'The mail service had a problem. Please retry.' : f.message, { code: f.code });
  }
}
