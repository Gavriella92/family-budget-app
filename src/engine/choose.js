// Which engine each login uses. Stored in app_meta 'engines':
//   { "default": "old" | "new", "accounts": { "<account id>": "old" | "new" } }
// A login whose bank the new engine doesn't support always uses the old one.
import { supportsNewEngine } from './domains.js';

export async function engineSettings(pool) {
  const row = (await pool.query(`SELECT value FROM app_meta WHERE key='engines'`)).rows[0];
  let v = {};
  try { v = JSON.parse(row?.value || '{}'); } catch { /* bad value → defaults */ }
  return { default: v.default === 'new' ? 'new' : 'old', accounts: v.accounts && typeof v.accounts === 'object' ? v.accounts : {} };
}

export function engineFor(settings, cfg) {
  if (!supportsNewEngine(cfg.company)) return 'old';
  const chosen = settings.accounts[cfg.id] ?? settings.default;
  return chosen === 'new' ? 'new' : 'old';
}

export async function setEngine(pool, { account = null, engine }) {
  if (!['old', 'new'].includes(engine)) throw new Error('engine must be old or new');
  const s = await engineSettings(pool);
  if (account) s.accounts[account] = engine; else { s.default = engine; s.accounts = {}; }
  await pool.query(`INSERT INTO app_meta (key, value) VALUES ('engines', $1) ON CONFLICT (key) DO UPDATE SET value=$1`, [JSON.stringify(s)]);
  return s;
}
