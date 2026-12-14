import crypto from 'crypto';
// Single source for the JWT secret. No hardcoded fallback: if JWT_SECRET is missing we fail CLOSED
// (random per-instance secret => nobody can forge tokens, existing tokens simply won't validate).
let secret = process.env.JWT_SECRET;
if (!secret) {
  secret = crypto.randomBytes(48).toString('hex');
  console.error('[security] JWT_SECRET is not set. Set it in Vercel env vars. Using a random temporary secret.');
}
export const JWT_SECRET = secret;
export default JWT_SECRET;
