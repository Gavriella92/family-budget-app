// Banks and credit-card companies the app can sync (via israeli-bank-scrapers).
// A login is enabled when its credentials exist in .env, e.g. LEUMI_USERNAME + LEUMI_PASSWORD.
// A second (third…) login of the same company uses a numbered prefix: CAL_2_USERNAME …
// Each login is an "instance" with its own id (visaCal, visaCal_2…) and its own browser profile.

// fields: the library's login field → the .env suffix
export const COMPANIES = [
  // banks
  { company: 'hapoalim', prefix: 'HAPOALIM', label: 'בנק הפועלים', kind: 'bank', fields: { userCode: 'USER_CODE', password: 'PASSWORD' } },
  { company: 'leumi', prefix: 'LEUMI', label: 'בנק לאומי', kind: 'bank', fields: { username: 'USERNAME', password: 'PASSWORD' } },
  { company: 'discount', prefix: 'DISCOUNT', label: 'בנק דיסקונט', kind: 'bank', fields: { id: 'ID', password: 'PASSWORD', num: 'NUM' } },
  { company: 'mizrahi', prefix: 'MIZRAHI', label: 'מזרחי טפחות', kind: 'bank', fields: { username: 'USERNAME', password: 'PASSWORD' } },
  { company: 'mercantile', prefix: 'MERCANTILE', label: 'בנק מרכנתיל', kind: 'bank', fields: { id: 'ID', password: 'PASSWORD', num: 'NUM' } },
  { company: 'beinleumi', prefix: 'BEINLEUMI', label: 'הבינלאומי', kind: 'bank', fields: { username: 'USERNAME', password: 'PASSWORD' } },
  { company: 'otsarHahayal', prefix: 'OTSAR_HAHAYAL', label: 'אוצר החייל', kind: 'bank', fields: { username: 'USERNAME', password: 'PASSWORD' } },
  { company: 'massad', prefix: 'MASSAD', label: 'בנק מסד', kind: 'bank', fields: { username: 'USERNAME', password: 'PASSWORD' } },
  { company: 'pagi', prefix: 'PAGI', label: 'בנק פאג"י', kind: 'bank', fields: { username: 'USERNAME', password: 'PASSWORD' } },
  { company: 'yahav', prefix: 'YAHAV', label: 'בנק יהב', kind: 'bank', fields: { username: 'USERNAME', nationalID: 'NATIONAL_ID', password: 'PASSWORD' } },
  { company: 'union', prefix: 'UNION', label: 'בנק איגוד', kind: 'bank', fields: { username: 'USERNAME', password: 'PASSWORD' } },
  // credit cards
  { company: 'max', prefix: 'MAX', label: 'Max', kind: 'card', fields: { username: 'USERNAME', password: 'PASSWORD' } },
  { company: 'visaCal', prefix: 'CAL', label: 'כאל', kind: 'card', fields: { username: 'USERNAME', password: 'PASSWORD' } },
  { company: 'isracard', prefix: 'ISRACARD', label: 'ישראכרט', kind: 'card', fields: { id: 'ID', card6Digits: 'CARD6_DIGITS', password: 'PASSWORD' } },
  { company: 'amex', prefix: 'AMEX', label: 'אמריקן אקספרס', kind: 'card', fields: { id: 'ID', card6Digits: 'CARD6_DIGITS', password: 'PASSWORD' } },
  { company: 'beyahadBishvilha', prefix: 'BEYAHAD', label: 'ביחד בשבילך', kind: 'card', fields: { id: 'ID', password: 'PASSWORD' } },
  { company: 'behatsdaa', prefix: 'BEHATSDAA', label: 'בהצדעה', kind: 'card', fields: { id: 'ID', password: 'PASSWORD' } },
];

const BY_COMPANY = Object.fromEntries(COMPANIES.map((c) => [c.company, c]));

// What to ask for each login field (in the app)
export const FIELD_LABELS = {
  userCode: 'קוד משתמש', username: 'שם משתמש', password: 'סיסמה', id: 'תעודת זהות',
  num: 'קוד מזהה', card6Digits: '6 הספרות האחרונות של הכרטיס', nationalID: 'תעודת זהות',
};

/** "visaCal_2" → "visaCal" */
export const companyOf = (id) => String(id || '').replace(/_\d+$/, '');
export const companyInfo = (id) => BY_COMPANY[companyOf(id)] || null;
export const isBankId = (id) => companyInfo(id)?.kind === 'bank';
/** For SQL: provider ~ BANK_SQL_RE  ⇔ the line comes from a bank account */
export const BANK_SQL_RE = `^(${COMPANIES.filter((c) => c.kind === 'bank').map((c) => c.company).join('|')})(_[0-9]+)?$`;

/** Default name of a login: the company name (+ number for a second login). */
export function defaultLabel(id) {
  const info = companyInfo(id);
  const n = String(id).match(/_(\d+)$/)?.[1];
  return info ? (n ? `${info.label} ${n}` : info.label) : String(id);
}

export function providerConfigs(env = process.env) {
  const out = [];
  for (const c of COMPANIES) {
    for (let n = 1; n <= 5; n++) {
      const pre = n === 1 ? c.prefix : `${c.prefix}_${n}`;
      const credentials = Object.fromEntries(Object.entries(c.fields).map(([k, suffix]) => [k, env[`${pre}_${suffix}`]]));
      if (!Object.values(credentials).every((v) => v && v.trim() !== '')) continue;
      const id = n === 1 ? c.company : `${c.company}_${n}`;
      out.push({ id, company: c.company, label: env[`${pre}_LABEL`] || defaultLabel(id), kind: c.kind, credentials });
    }
  }
  return out;
}

/** Names the family gave each login in the app (settings) win over .env / defaults. */
export async function accountLabels(pool) {
  const raw = (await pool.query(`SELECT value FROM app_meta WHERE key='account_labels'`)).rows[0]?.value;
  try { return raw ? JSON.parse(raw) : {}; } catch { return {}; }
}

/** Logins saved from the app (passwords decrypted). */
export async function appAccounts(pool) {
  const { decrypt } = await import('./credentials.js');
  const { rows } = await pool.query('SELECT id, company, creds FROM accounts ORDER BY created_at');
  const out = [];
  for (const r of rows) {
    const c = BY_COMPANY[r.company];
    if (!c) continue;
    try {
      out.push({ id: r.id, company: r.company, label: defaultLabel(r.id), kind: c.kind, credentials: decrypt(r.creds), source: 'app' });
    } catch {
      out.push({ id: r.id, company: r.company, label: defaultLabel(r.id), kind: c.kind, credentials: null, source: 'app', broken: true });
    }
  }
  return out;
}

/** .env logins the family moved into the app or removed in it: the .env copy is not used any more. */
export async function envIgnored(pool) {
  const raw = (await pool.query(`SELECT value FROM app_meta WHERE key='env_ignored'`)).rows[0]?.value;
  try { return new Set(raw ? JSON.parse(raw) : []); } catch { return new Set(); }
}
export async function ignoreEnv(pool, id, env = process.env) {
  if (!providerConfigs(env).some((p) => p.id === id)) return;
  const s = await envIgnored(pool);
  s.add(id);
  await pool.query(`INSERT INTO app_meta (key, value) VALUES ('env_ignored', $1) ON CONFLICT (key) DO UPDATE SET value=$1`, [JSON.stringify([...s])]);
}

/** All logins (.env + app) with the family's names applied. A login saved in the app wins over the .env one. */
export async function configuredProviders(pool, env = process.env) {
  const labels = await accountLabels(pool);
  const fromApp = (await appAccounts(pool)).filter((p) => p.credentials);
  const ids = new Set(fromApp.map((p) => p.id));
  const ignored = await envIgnored(pool);
  const fromEnv = providerConfigs(env).filter((p) => !ids.has(p.id) && !ignored.has(p.id)).map((p) => ({ ...p, source: 'env' }));
  return [...fromEnv, ...fromApp].map((p) => ({ ...p, label: labels[p.id] || p.label }));
}

/**
 * Copy the .env logins into the app (encrypted, same ids – history and browser profiles stay), so they can
 * be edited and removed from the app. The .env lines can then be deleted. → ids moved
 */
export async function importEnvAccounts(pool, env = process.env) {
  const { encrypt } = await import('./credentials.js');
  const have = new Set((await pool.query('SELECT id FROM accounts')).rows.map((r) => r.id));
  const ignored = await envIgnored(pool);
  const labels = await accountLabels(pool);
  const moved = [];
  for (const [n, p] of providerConfigs(env).entries()) {
    if (have.has(p.id) || ignored.has(p.id)) continue;
    // older than any login added in the app, in the .env order – the list keeps its order
    await pool.query(`INSERT INTO accounts (id, company, creds, created_at) VALUES ($1, $2, $3, '2000-01-01'::timestamptz + $4 * interval '1 second')`,
      [p.id, p.company, encrypt(p.credentials), n]);
    if (!labels[p.id] && p.label !== defaultLabel(p.id)) labels[p.id] = p.label;
    moved.push(p.id);
  }
  if (moved.length) {
    await pool.query(`INSERT INTO app_meta (key, value) VALUES ('account_labels', $1) ON CONFLICT (key) DO UPDATE SET value=$1`, [JSON.stringify(labels)]);
  }
  return moved;
}

/** Next free id for a new login of this company (leumi, leumi_2, …). */
export async function nextAccountId(pool, company, env = process.env) {
  const ignored = await envIgnored(pool);
  const taken = new Set([...providerConfigs(env).map((p) => p.id).filter((id) => !ignored.has(id)), ...(await pool.query('SELECT id FROM accounts')).rows.map((r) => r.id)]);
  for (let n = 1; n <= 9; n++) {
    const id = n === 1 ? company : `${company}_${n}`;
    if (!taken.has(id)) return id;
  }
  throw new Error('יותר מדי חשבונות מאותה חברה');
}
