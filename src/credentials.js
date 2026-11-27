// Encryption for bank / card passwords saved from the app.
// The key lives in a file on the server (data/credentials.key, created on first use,
// readable only by the app) or in CREDENTIALS_KEY (64 hex chars).
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const DATA_DIR = process.env.DATA_DIR || '/app/data';
let cached = null;

function key() {
  if (cached) return cached;
  if (process.env.CREDENTIALS_KEY && /^[0-9a-f]{64}$/i.test(process.env.CREDENTIALS_KEY)) {
    cached = Buffer.from(process.env.CREDENTIALS_KEY, 'hex');
    return cached;
  }
  const file = path.join(DATA_DIR, 'credentials.key');
  try {
    cached = Buffer.from(fs.readFileSync(file, 'utf8').trim(), 'hex');
  } catch {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const k = crypto.randomBytes(32).toString('hex');
    try {
      fs.writeFileSync(file, k, { mode: 0o600, flag: 'wx' });
    } catch (e) {
      if (e.code !== 'EEXIST') throw e; // another process created it first
    }
    cached = Buffer.from(fs.readFileSync(file, 'utf8').trim(), 'hex');
  }
  if (cached.length !== 32) throw new Error('credentials.key is not a valid key');
  return cached;
}

export function encrypt(obj) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', key(), iv);
  const ct = Buffer.concat([c.update(JSON.stringify(obj), 'utf8'), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), ct]).toString('base64');
}

export function decrypt(text) {
  const buf = Buffer.from(text, 'base64');
  const d = crypto.createDecipheriv('aes-256-gcm', key(), buf.subarray(0, 12));
  d.setAuthTag(buf.subarray(12, 28));
  return JSON.parse(Buffer.concat([d.update(buf.subarray(28)), d.final()]).toString('utf8'));
}
