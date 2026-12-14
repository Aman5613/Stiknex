// Node credentials (Mongo URI / Upstash token) are stored AES-256-GCM encrypted in the main database.
// Key = scrypt(STORAGE_SECRET || JWT_SECRET). Rotating JWT_SECRET therefore also needs STORAGE_SECRET to be set to the old value.
import crypto from 'node:crypto';
import { JWT_SECRET } from '../secret.js';

let key = null;
const getKey = () => (key ||= crypto.scryptSync(process.env.STORAGE_SECRET || JWT_SECRET, 'stiknex-storage-v1', 32));

export function seal(obj) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', getKey(), iv);
  const enc = Buffer.concat([c.update(JSON.stringify(obj), 'utf8'), c.final()]);
  return `v1.${iv.toString('base64url')}.${c.getAuthTag().toString('base64url')}.${enc.toString('base64url')}`;
}

export function unseal(s) {
  const [v, iv, tag, data] = String(s).split('.');
  if (v !== 'v1') throw new Error('unknown credential format');
  const d = crypto.createDecipheriv('aes-256-gcm', getKey(), Buffer.from(iv, 'base64url'));
  d.setAuthTag(Buffer.from(tag, 'base64url'));
  return JSON.parse(Buffer.concat([d.update(Buffer.from(data, 'base64url')), d.final()]).toString('utf8'));
}

/** Safe-to-show hint of where a node lives (never the password / token). */
export function hint(kind, secret) {
  try {
    if (kind === 'mongo') { const u = new URL(secret.uri.replace(/^mongodb(\+srv)?:/, 'http:')); return `${u.hostname}${u.pathname && u.pathname !== '/' ? u.pathname : ''}`; }
    return new URL(secret.url).hostname;
  } catch { return 'configured'; }
}
