// URL -> path inside the ZIP, and relative links between files.
import { posix } from 'node:path';
import crypto from 'node:crypto';

const h8 = (s) => crypto.createHash('sha1').update(s).digest('hex').slice(0, 8);
const seg = (s) => s.replace(/[^\w.\-@+~]/g, '_').replace(/^\.+$/, '_').slice(0, 80) || '_';
export const stripWww = (h) => h.replace(/^www\./i, '').toLowerCase();
export const sameSite = (a, b) => stripWww(new URL(a).hostname) === stripWww(new URL(b).hostname);

export function localPathFor(rawUrl, { siteHost, isPage }) {
  const u = new URL(rawUrl);
  let dec = u.pathname; try { dec = decodeURIComponent(u.pathname); } catch { /* keep raw */ }
  const parts = dec.split('/').filter(Boolean).map(seg);
  const last = parts[parts.length - 1] || '';
  const hasExt = /\.[A-Za-z0-9]{1,8}$/.test(last);
  if (isPage) {
    if (!parts.length) parts.push('index.html');
    else if (dec.endsWith('/') || !hasExt) parts.push('index.html');
    else if (!/\.html?$/i.test(last)) parts[parts.length - 1] = last + '.html';
  } else if (!parts.length || dec.endsWith('/')) parts.push('index');
  let file = parts.join('/');
  if (u.search) { const m = /^(.*?)(\.[A-Za-z0-9]{1,8})?$/.exec(file); file = `${m[1]}-q${h8(u.search)}${m[2] || ''}`; }
  const external = stripWww(u.hostname) !== stripWww(siteHost);
  return external ? `_ext/${seg(u.hostname)}/${file}` : file;
}

export function relLink(fromLocal, toLocal) {
  const r = posix.relative(posix.dirname(fromLocal), toLocal);
  return r.startsWith('.') ? r : `./${r}`;
}

export function parseSrcset(s) {
  const parts = String(s || '').trim().split(/\s+/).filter(Boolean); const out = []; let i = 0;
  while (i < parts.length) {
    let url = parts[i++]; let desc = '';
    if (url.endsWith(',')) { out.push({ url: url.replace(/,+$/, ''), desc }); continue; }
    if (i < parts.length) {
      const m = /^(\d+(?:\.\d+)?[wx]),(\S+)$/.exec(parts[i]);
      if (m) { desc = m[1]; parts[i] = m[2]; out.push({ url, desc }); continue; }
      if (/^\d+(?:\.\d+)?[wx],?$/.test(parts[i])) { desc = parts[i++].replace(/,$/, ''); }
    }
    out.push({ url, desc });
  }
  return out;
}
export const buildSrcset = (items) => items.map((x) => (x.desc ? `${x.url} ${x.desc}` : x.url)).join(', ');
