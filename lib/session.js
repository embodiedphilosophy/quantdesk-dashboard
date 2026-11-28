// Login cookie: "<expiry-ms>.<HMAC of expiry>". No database; the secret never leaves the server.
import crypto from 'node:crypto';

const DAY = 24 * 60 * 60 * 1000;

function mac(payload, secret) {
  return crypto.createHmac('sha256', secret).update(payload).digest('hex');
}

export function requireSecret(env = process.env) {
  const s = env.SESSION_SECRET;
  if (!s || s.length < 16) throw new Error('SESSION_SECRET is missing or too short (use at least 16 random characters).');
  return s;
}

export function safeEqual(a, b) {
  const ha = crypto.createHash('sha256').update(String(a)).digest();
  const hb = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
}

export function makeToken(secret, now = Date.now(), days = 30) {
  const payload = String(now + days * DAY);
  return `${payload}.${mac(payload, secret)}`;
}

export function verifyToken(token, secret, now = Date.now()) {
  if (typeof token !== 'string') return false;
  const [payload, sig] = token.split('.');
  if (!payload || !sig || !/^\d+$/.test(payload)) return false;
  const expected = mac(payload, secret);
  if (sig.length !== expected.length || !safeEqual(sig, expected)) return false;
  return Number(payload) > now;
}
