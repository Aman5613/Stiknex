// Safety + policy layer. Two jobs:
//  1. SSRF protection: this service fetches arbitrary URLs for users, so it must never reach private
//     networks, cloud metadata endpoints or localhost.
//  2. "Protected site" detection: login walls, CAPTCHA / bot-challenge pages and DRM are REFUSED with a
//     clear message. Nothing here (or anywhere in this service) tries to get past them.
import dns from 'node:dns/promises';
import net from 'node:net';

export const USER_AGENT = 'StiknexCloneBot/1.0 (+https://stiknex.site; website copy tool, honours robots.txt)';
const ALLOW_PRIVATE = () => process.env.ALLOW_PRIVATE_NETWORK === '1'; // tests only

export const COPYRIGHT_NOTICE =
  'Website content (text, images, fonts, code) is usually protected by copyright. Copy only sites you own, ' +
  'have permission to copy, or whose licence allows it. You are responsible for how you use the copy.';

// ---------- SSRF ----------
export function isPrivateAddress(ip) {
  if (!net.isIP(ip)) return true;
  if (net.isIPv6(ip)) {
    const v = ip.toLowerCase();
    if (v === '::1' || v === '::' || v.startsWith('fe8') || v.startsWith('fe9') || v.startsWith('fea') || v.startsWith('feb')) return true; // loopback, link-local
    if (v.startsWith('fc') || v.startsWith('fd')) return true; // unique local
    const m = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(v); // IPv4-mapped
    if (m) return isPrivateAddress(m[1]);
    const hex = /^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/.exec(v);
    if (hex) { const a = parseInt(hex[1], 16); const b = parseInt(hex[2], 16); return isPrivateAddress(`${a >> 8}.${a & 255}.${b >> 8}.${b & 255}`); }
    return false;
  }
  const [a, b] = ip.split('.').map(Number);
  return (
    a === 0 || a === 10 || a === 127 ||
    (a === 100 && b >= 64 && b <= 127) ||   // CGNAT
    (a === 169 && b === 254) ||             // link-local + cloud metadata (169.254.169.254)
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 192 && b === 0) || (a === 198 && (b === 18 || b === 19)) ||
    a >= 224                                 // multicast / reserved
  );
}

/** dns.lookup replacement that refuses private results: pinned into the HTTP agent so redirects and
 *  DNS-rebinding can't sneak to an internal address after the initial check. */
export function safeLookup(hostname, options, cb) {
  if (typeof options === 'function') { cb = options; options = {}; }
  dns.lookup(hostname, { all: true, verbatim: true }).then((addrs) => {
    const ok = ALLOW_PRIVATE() ? addrs : addrs.filter((a) => !isPrivateAddress(a.address));
    if (!ok.length) { const e = new Error(`Blocked: ${hostname} resolves to a private or internal address`); e.code = 'EBLOCKED'; return cb(e); }
    if (options && options.all) return cb(null, ok);
    return cb(null, ok[0].address, ok[0].family);
  }, (e) => cb(e));
}

export class PolicyError extends Error {
  constructor(code, message) { super(message); this.code = code; }
}

export async function assertPublicUrl(raw) {
  let u;
  try { u = new URL(String(raw).trim()); } catch { throw new PolicyError('bad-url', 'That is not a valid URL.'); }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') throw new PolicyError('bad-url', 'Only http:// and https:// URLs can be copied.');
  if (u.username || u.password) throw new PolicyError('bad-url', 'URLs with a username/password are not supported.');
  if (!ALLOW_PRIVATE()) {
    const port = u.port ? Number(u.port) : (u.protocol === 'https:' ? 443 : 80);
    if (![80, 443, 8080, 8443].includes(port)) throw new PolicyError('bad-url', 'Only standard web ports (80, 443, 8080, 8443) are allowed.');
    const host = u.hostname.replace(/^\[|\]$/g, '');
    if (/^(localhost|.*\.local|.*\.internal|.*\.localhost)$/i.test(host)) throw new PolicyError('private-network', 'Local/internal addresses cannot be copied.');
    if (net.isIP(host)) {
      if (isPrivateAddress(host)) throw new PolicyError('private-network', 'Private network addresses cannot be copied.');
    } else {
      let addrs;
      try { addrs = await dns.lookup(host, { all: true }); } catch { throw new PolicyError('dns', `Could not find the website "${host}".`); }
      if (addrs.some((a) => isPrivateAddress(a.address))) throw new PolicyError('private-network', 'That address points to a private network and cannot be copied.');
    }
  }
  return u;
}

// ---------- robots.txt ----------
export function parseRobots(text) {
  const groups = []; let cur = null; let lastWasUA = false;
  for (const raw of String(text || '').split(/\r?\n/)) {
    const line = raw.replace(/#.*/, '').trim(); if (!line) continue;
    const i = line.indexOf(':'); if (i < 0) continue;
    const k = line.slice(0, i).trim().toLowerCase(); const v = line.slice(i + 1).trim();
    if (k === 'user-agent') { if (!cur || !lastWasUA) { cur = { agents: [], rules: [] }; groups.push(cur); } cur.agents.push(v.toLowerCase()); lastWasUA = true; continue; }
    lastWasUA = false;
    if (cur && (k === 'allow' || k === 'disallow')) cur.rules.push({ allow: k === 'allow', path: v });
  }
  return groups;
}
export function robotsAllows(groups, pathWithQuery, agent = 'stiknexclonebot') {
  const named = groups.filter((g) => g.agents.some((a) => a !== '*' && agent.includes(a)));
  const use = named.length ? named : groups.filter((g) => g.agents.includes('*'));
  let best = null;
  for (const g of use) for (const r of g.rules) {
    if (!r.path) continue; // empty Disallow = allow all
    const re = new RegExp('^' + r.path.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\\\$$/, '$'));
    if (re.test(pathWithQuery) && (!best || r.path.length > best.path.length || (r.path.length === best.path.length && r.allow))) best = r;
  }
  return best ? best.allow : true;
}

// ---------- protected-site detection (we REFUSE these, never bypass) ----------
const visibleText = (html) => String(html || '').replace(/<(script|style|noscript)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;|\s+/g, ' ').trim();

const CHALLENGE_PAGE = [
  /cdn-cgi\/challenge-platform/i, /cf-chl-|cf_chl_opt|__cf_chl/i, /<title>\s*just a moment/i, /<title>\s*attention required!?\s*\|\s*cloudflare/i,
  /captcha-delivery\.com|geo\.captcha-delivery/i, /px-captcha|perimeterx|_pxCaptcha/i, /_Incapsula_Resource|incapsula incident/i,
  /errors\.edgesuite\.net|<title>\s*access denied\s*<\/title>/i, /checking your browser before accessing/i, /please verify you are (a )?human/i,
  /sucuri website firewall/i, /ddos protection by/i,
];
const CAPTCHA_WIDGET = [/g-recaptcha|recaptcha\/api|www\.google\.com\/recaptcha/i, /h-captcha|hcaptcha\.com/i, /challenges\.cloudflare\.com\/turnstile|cf-turnstile/i, /funcaptcha|arkoselabs/i];

const MSG = {
  auth: 'This page needs a login (username/password, OTP or SSO), so it is private and cannot be copied. Stiknex never logs in or bypasses authentication.',
  captcha: 'This site shows a CAPTCHA / bot-check, which means the owner does not allow automated copying. Stiknex does not bypass CAPTCHA or bot protection, so this site cannot be copied.',
  'bot-protection': 'This site is protected by a bot-detection / anti-scraping service. Stiknex does not circumvent it, so this site cannot be copied.',
  drm: 'This page relies on DRM-protected media. Stiknex does not copy or decrypt DRM content, so the protected media is skipped.',
  robots: 'The site\'s robots.txt asks automated tools not to copy this page, and Stiknex respects that.',
};
export const protectionMessage = (kind) => MSG[kind] || 'This page is protected and cannot be copied.';

/** -> { protected: boolean, kind?: 'auth'|'captcha'|'bot-protection', message? } */
export function detectProtection({ status, headers = {}, html = '', finalUrl = '' }) {
  const h = (k) => String(headers[k] ?? headers[k.toLowerCase()] ?? '');
  const hit = (kind) => ({ protected: true, kind, message: MSG[kind] });
  if (status === 401 || status === 407) return hit('auth');
  if (/challenge/i.test(h('cf-mitigated')) || h('x-datadome') || /datadome/i.test(h('server')) || h('x-px-block') || h('x-sucuri-block')) return hit('bot-protection');
  const text = visibleText(html);
  const challenge = CHALLENGE_PAGE.some((re) => re.test(html));
  if (challenge && (text.length < 1500 || [403, 429, 503].includes(status))) return hit(/recaptcha|hcaptcha|turnstile|captcha/i.test(html) ? 'captcha' : 'bot-protection');
  const widget = CAPTCHA_WIDGET.some((re) => re.test(html));
  if (widget && (text.length < 400 || [403, 429].includes(status))) return hit('captcha'); // a bare CAPTCHA gate, not a contact form on a real page
  if ([403, 429].includes(status) && text.length < 600) return hit('bot-protection');
  const hasPassword = /<input[^>]+type=["']?password/i.test(html);
  const loginUrl = /\/(log-?in|sign-?in|sso|auth|account\/login|oauth)(\/|\?|$)/i.test(finalUrl);
  if (hasPassword && (text.length < 700 || loginUrl)) return hit('auth');
  return { protected: false };
}

export function looksLikeSpaShell(html) {
  const text = visibleText(html);
  const scripts = (html.match(/<script\b/gi) || []).length;
  const root = /<div[^>]+id=["'](root|app|__next|__nuxt|svelte)["']/i.test(html) || /ng-app|data-reactroot|<app-root/i.test(html);
  return (text.length < 400 && scripts >= 2) || (root && text.length < 800);
}
