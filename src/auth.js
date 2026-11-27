import crypto from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(crypto.scrypt);
const SESSION_DAYS = 180;
export const COOKIE = 'fb_session';

export async function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const key = await scrypt(password, salt, 64);
  return `scrypt$${salt.toString('hex')}$${key.toString('hex')}`;
}

export async function verifyPassword(password, stored) {
  const [alg, saltHex, keyHex] = (stored || '').split('$');
  if (alg !== 'scrypt') return false;
  const key = await scrypt(password, Buffer.from(saltHex, 'hex'), 64);
  return crypto.timingSafeEqual(key, Buffer.from(keyHex, 'hex'));
}

const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');

export async function createSession(pool, userId) {
  const token = crypto.randomBytes(32).toString('base64url');
  await pool.query(
    `INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, now() + ($3::int * interval '1 day'))`,
    [sha(token), userId, SESSION_DAYS],
  );
  return { token, maxAge: SESSION_DAYS * 24 * 3600 };
}

export async function userFromToken(pool, token) {
  if (!token) return null;
  const { rows } = await pool.query(
    `SELECT u.id, u.name FROM sessions s JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = $1 AND s.expires_at > now()`,
    [sha(token)],
  );
  return rows[0] || null;
}

export async function deleteSession(pool, token) {
  if (token) await pool.query('DELETE FROM sessions WHERE token_hash = $1', [sha(token)]);
}

export function parseCookies(header = '') {
  return Object.fromEntries(header.split(';').map((p) => p.trim().split('=')).filter((p) => p[0]).map(([k, ...v]) => [k, decodeURIComponent(v.join('='))]));
}
