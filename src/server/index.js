// Web app + API. Listens on 127.0.0.1:${PORT}; Caddy in front provides HTTPS.
import http from 'node:http';
import fs from 'node:fs/promises';
import { existsSync, createReadStream } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createPool, migrate } from '../db.js';
import { monthSummary } from '../budget.js';
import { classify, isP2P, meaningfulMemo, norm } from '../classify.js';
import { monthIncome, savingsOverview } from '../income.js';
import crypto from 'node:crypto';
import { getSyncTimes, setSyncTimes } from '../syncTimes.js';
import { BANK_SQL_RE, configuredProviders, accountLabels, defaultLabel, isBankId, providerConfigs, COMPANIES, FIELD_LABELS, nextAccountId, appAccounts } from '../providers.js';
import { encrypt, decrypt } from '../credentials.js';
import { syncAll } from '../runner.js';
import { cleanupPendings } from '../sync.js';
import { pairHapoalim } from '../pairing.js';
import { fixedStatus, monthForecast, detectFixedItems, fixedItemFromTx } from '../fixed.js';
import { COOKIE, createSession, deleteSession, hashPassword, parseCookies, userFromToken, verifyPassword } from '../auth.js';
import { vapidPublicKey, sendToAll } from '../push.js';

const PORT = Number(process.env.PORT || 3100);
const HOST = process.env.HOST || '0.0.0.0';
const here = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC = path.join(here, '..', '..', 'public');

// this version of the app's files – the page compares it with the server's to offer a refresh
const BUILD = crypto.createHash('sha1');
for (const f of ['index.html', 'app.js', 'styles.css', 'sw.js']) BUILD.update(await fs.readFile(path.join(PUBLIC, f)).catch(() => ''));
const BUILD_ID = BUILD.digest('hex').slice(0, 10);
const STARTED = new Date().toISOString();

const pool = createPool();
await migrate(pool);
cleanupPendings(pool).then((n) => n && console.log(`🧹 removed ${n} pending duplicates`)).catch((e) => console.error('pending cleanup', e.message));
import('../dups.js').then(({ tidyChecks }) => tidyChecks(pool)).catch((e) => console.error('dup checks tidy', e.message));
// bills from email: look once after every start (a new version may read new kinds of mail)
import('../bills.js').then(({ fetchBills }) => fetchBills(pool, { log: (x) => console.log(x) }))
  .then((r) => r?.configured && console.log(`📄 bills: ${r.added} new, ${r.linked} payments linked`)).catch((e) => console.error('bills fetch', e.message));
// a bank line written over by a later month's charge (same reference number) goes back to its own date
(async () => {
  const { repairRepeatedRefs } = await import('../sync.js');
  const ids = await repairRepeatedRefs(pool);
  if (ids.length) { await classify(pool, { ids }); console.log(`🔧 ${ids.length} bank line(s) put back on their own date`); }
})().catch((e) => console.error('repeated refs', e.message));
// once: projects got a start day – charges from before it, sent there by a shop rule, go back to their place
(async () => {
  const done = await pool.query(`INSERT INTO app_meta (key, value) VALUES ('project_start_reclass', '1') ON CONFLICT (key) DO NOTHING RETURNING key`);
  if (done.rowCount && (await pool.query('SELECT 1 FROM categories WHERE project')).rowCount) await classify(pool, { sinceDays: 400 });
})().catch((e) => console.error('project start', e.message));

// ---- helpers -------------------------------------------------------------
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.apk': 'application/vnd.android.package-archive' };

function send(res, status, body, headers = {}) {
  const isObj = typeof body === 'object' && !Buffer.isBuffer(body);
  res.writeHead(status, {
    'Content-Type': isObj ? 'application/json; charset=utf-8' : 'text/plain; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'same-origin',
    ...headers,
  });
  res.end(isObj ? JSON.stringify(body) : body);
}

async function readJson(req) {
  let size = 0;
  const chunks = [];
  for await (const c of req) {
    size += c.length;
    if (size > 64 * 1024) throw Object.assign(new Error('too large'), { status: 413 });
    chunks.push(c);
  }
  if (!chunks.length) return {};
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { throw Object.assign(new Error('bad json'), { status: 400 }); }
}

function monthParam(url) {
  const m = url.searchParams.get('month');
  return m && /^\d{4}-\d{2}$/.test(m) ? new Date(`${m}-15T12:00:00+02:00`) : new Date();
}

/** Lines waiting in the "לסיווג" tab: untagged, and new default-category lines the family hasn't confirmed */
async function waitingTransactions(fields = `${TX_FIELDS}, NOT c.is_fallback AS to_confirm`) {
  const { unknownCategoryId } = await import('../classify.js');
  const def = await unknownCategoryId(pool);
  const since = (await pool.query(`SELECT value FROM app_meta WHERE key='var_review_since'`)).rows[0]?.value || null;
  const { rows } = await pool.query(
    `SELECT ${fields} FROM transactions t ${TX_JOINS}
      WHERE NOT t.excluded AND t.txn_date > now() - interval '90 days'
        AND (c.is_fallback OR (
          t.category_id = $1 AND t.category_source <> 'user' AND $2::timestamptz IS NOT NULL AND t.txn_date >= $2::timestamptz
          AND NOT EXISTS (SELECT 1 FROM rules rr WHERE rr.id = t.rule_id AND rr.created_by IS DISTINCT FROM 'seed')))
      ORDER BY t.txn_date DESC, t.id DESC LIMIT 300`, [def, since]);
  return rows;
}

const ANDROID_PACKAGE = 'com.familybudget.app';
const ANDROID_CERT = '07:76:AA:1F:44:94:6F:62:81:0A:12:CC:51:D6:B5:54:96:E8:11:73:41:7F:C3:2E:FD:2D:90:03:03:ED:62:55';
const sha256 = (x) => crypto.createHash('sha256').update(String(x)).digest('hex');

/** The home-screen widget's numbers (read-only, by widget token) */
async function widgetData() {
  const { budgetContext, openMonth, unknownCategoryId } = await import('../classify.js');
  const ctx = await budgetContext(pool);
  const m = openMonth(ctx);
  const rows = await monthSummary(pool, new Date(`${m}-15T12:00:00+02:00`));
  const withBudget = rows.filter((r) => r.budget !== null);
  const budget = withBudget.reduce((a, r) => a + Number(r.budget), 0);
  const spent = withBudget.reduce((a, r) => a + Number(r.spent), 0);
  const varId = await unknownCategoryId(pool);
  const v = rows.find((r) => r.id === varId);
  const over = withBudget.filter((r) => r.spent > Number(r.budget) + 0.5).map((r) => ({ name: r.name, icon: r.icon, over: Math.round(r.spent - Number(r.budget)) }));
  const last = (await pool.query('SELECT max(finished_at) AS t FROM sync_runs WHERE success')).rows[0]?.t;
  const waiting = (await waitingTransactions('t.id')).length;
  const r0 = (x) => Math.round(Number(x) || 0);
  return {
    month: m, spent: r0(spent), budget: r0(budget), left: r0(budget - spent), pct: budget ? Math.round((spent / budget) * 100) : null,
    variable: v ? { name: v.name, icon: v.icon, spent: r0(v.spent), budget: v.budget === null ? null : r0(v.budget) } : null,
    over, waiting, synced_at: last, updated_at: new Date().toISOString(),
    categories: rows.filter((r) => !r.is_fallback || Number(r.spent) > 0).map((r) => ({
      id: r.id, name: r.name, icon: r.icon, spent: r0(r.spent), budget: r.budget === null ? null : r0(r.budget),
      pct: r.budget ? Math.round((Number(r.spent) / Number(r.budget)) * 100) : null,
    })),
  };
}

// Login throttling (per IP): 10 failures → 15 minutes lock.
const fails = new Map();
function tooManyFails(ip) {
  const f = fails.get(ip);
  return f && f.count >= 10 && Date.now() - f.at < 15 * 60 * 1000;
}

async function serveStatic(req, res, pathname) {
  let file = pathname === '/' ? '/index.html' : pathname;
  file = path.normalize(file).replace(/^(\.\.[/\\])+/, '');
  const full = path.join(PUBLIC, file);
  if (!full.startsWith(PUBLIC)) return send(res, 404, 'not found');
  try {
    const data = await fs.readFile(full);
    const ext = path.extname(full);
    res.writeHead(200, {
      'Content-Type': TYPES[ext] || 'application/octet-stream',
      'Cache-Control': ext === '.png' ? 'public, max-age=604800' : 'no-cache',
      'X-Content-Type-Options': 'nosniff',
      ...(file === '/sw.js' ? { 'Service-Worker-Allowed': '/' } : {}),
      ...(ext === '.apk' ? { 'Content-Disposition': 'attachment; filename="family-budget.apk"' } : {}),
    });
    res.end(data);
  } catch {
    // SPA: unknown paths get the app
    if (!path.extname(file)) return serveStatic(req, res, '/index.html');
    send(res, 404, 'not found');
  }
}

/** "2027-05" or null */
const endsMonth = (v) => (/^\d{4}-(0[1-9]|1[0-2])$/.test(String(v ?? '')) ? String(v) : null);

/**
 * An installment deal, from what the card company sent: deal amount, what's still to pay, when it
 * was made and the interest (Max: dealData.interestAmount is this payment's share).
 * Total interest ≈ payment × number of payments − deal amount (equal payments).
 */
function dealInfo(t, raw) {
  const total = Number(t.installment_total) || 0;
  if (!total || total < 2) return null;
  const d = raw?.dealData || {};
  const num = (x) => (x === undefined || x === null || x === '' || Number.isNaN(Number(x)) ? null : Number(x));
  const amount = (num(d.amount) ?? (num(raw?.originalAmount) !== null ? Math.abs(num(raw.originalAmount)) : Math.abs(Number(t.original_amount) || 0))) || null;
  const payment = Math.abs(num(raw?.actualPaymentAmount) ?? num(d.amountIls) ?? (Number(t.budget_amount) || 0)) || null;
  const interest = num(d.interestAmount);
  const totalPaid = payment ? Math.round(payment * total * 100) / 100 : null;
  const interestTotal = amount && totalPaid && totalPaid - amount > 0.5 ? Math.round((totalPaid - amount) * 100) / 100 : (interest ? null : 0);
  return {
    number: Number(t.installment_number), total, amount, payment,
    left: num(d.amountLeft), purchaseDate: raw?.purchaseDate || null, plan: raw?.planName || null,
    interest, interestTotal, totalPaid,
  };
}

/**
 * Installment 2 and on has no purchase day of its own – the card company stamps it with the deal's
 * day of the month. It's shown on the day its bill cycle started: the day after the card's
 * previous charge. (Which month it counts in doesn't change.)
 */
async function withShownDates(rows) {
  const inst = rows.filter((t) => Number(t.installment_number) >= 2 && t.processed_date);
  if (!inst.length) return;
  const accs = [...new Set(inst.map((t) => `${t.provider}|${t.account_number}`))];
  const { rows: charges } = await pool.query(
    `SELECT DISTINCT provider || '|' || account_number AS k, (processed_date AT TIME ZONE 'Asia/Jerusalem')::date::text AS d
       FROM transactions WHERE provider || '|' || account_number = ANY($1::text[]) AND status = 'completed' AND processed_date IS NOT NULL`, [accs]);
  const il = (x) => new Date(x).toLocaleDateString('sv-SE', { timeZone: 'Asia/Jerusalem' });
  for (const t of inst) {
    const own = il(t.processed_date);
    const before = new Date(new Date(`${own}T12:00:00Z`).getTime() - 10 * 864e5).toISOString().slice(0, 10);
    const prev = charges.filter((c) => c.k === `${t.provider}|${t.account_number}` && c.d <= before).map((c) => c.d).sort().at(-1);
    const base = prev || new Date(Date.UTC(Number(own.slice(0, 4)), Number(own.slice(5, 7)) - 2, Number(own.slice(8)), 12)).toISOString().slice(0, 10);
    t.shown_date = new Date(new Date(`${base}T12:00:00+02:00`).getTime() + 864e5).toISOString();
  }
}

/**
 * A line that belongs to a fixed payment shows that payment's name ("נטפליקס") instead of the
 * card company's text ("NETFLIX.COM LOS GATOS NL") – when the family gave it one.
 */
async function withNames(rows) {
  if (!rows.length) return rows;
  await withShownDates(rows);
  const { itemByWord } = await import('../fixed.js');
  const items = (await pool.query('SELECT id, name, pattern, category_id, note FROM fixed_items')).rows;
  if (!items.length) return rows;
  const byId = new Map(items.map((i) => [String(i.id), i]));
  const byWord = items.filter((i) => i.pattern);
  const same = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();
  for (const t of rows) {
    const it = t.fixed_item_id ? byId.get(String(t.fixed_item_id)) : (!t.fixed_override && t.description ? itemByWord(byWord, t) : null);
    if (it?.name && !same(it.name, t.description) && !same(it.name, it.pattern)) t.display_name = it.name;
    if (it?.note) t.item_note = it.note; // the fixed payment's own note
  }
  return rows;
}

const TX_FIELDS = `t.id, t.provider, t.account_number, t.txn_date, t.budget_date, t.description, t.memo, t.status,
  t.budget_amount, t.is_estimate, t.installment_number, t.installment_total, t.category_id, t.category_source,
  t.excluded, t.exclude_reason, c.name AS category_name, c.icon AS category_icon, c.parent_id AS category_parent_id,
  pc.name AS parent_name, pc.icon AS parent_icon, c.is_fallback, u.name AS categorized_by_name,
  t.charged_amount, t.income_source_id, isrc.name AS income_name, isrc.icon AS income_icon, t.fixed_item_id, t.note, t.fixed_override, t.processed_date,
  NULLIF(t.raw->'dealData'->>'interestAmount', '')::numeric AS interest`;
const TX_JOINS = `LEFT JOIN categories c ON c.id = t.category_id LEFT JOIN categories pc ON pc.id = c.parent_id
  LEFT JOIN users u ON u.id = t.categorized_by LEFT JOIN income_sources isrc ON isrc.id = t.income_source_id`;

// ---- API -----------------------------------------------------------------
async function api(req, res, url, user) {
  const p = url.pathname;
  const m = req.method;

  if (p === '/api/version' && m === 'GET') {
    // written by scripts/auto-update.sh on the server
    let v = {};
    try { v = JSON.parse(await fs.readFile(path.join(here, '..', '..', 'data', 'version.json'), 'utf8')); } catch { /* no update ran yet */ }
    return send(res, 200, { build: BUILD_ID, commit: v.commit || null, updated_at: v.at || STARTED });
  }
  if (p === '/api/me' && m === 'GET') {
    // the family's logins, plus ids that only appear in old lines (a login removed from .env)
    const providers = (await configuredProviders(pool)).map((c) => ({ id: c.id, label: c.label, kind: c.kind }));
    const labels = await accountLabels(pool);
    const known = new Set(providers.map((x) => x.id));
    for (const { provider } of (await pool.query('SELECT DISTINCT provider FROM transactions')).rows) {
      if (!known.has(provider)) providers.push({ id: provider, label: labels[provider] || defaultLabel(provider), kind: isBankId(provider) ? 'bank' : 'card', removed: true });
    }
    return send(res, 200, { user, providers });
  }

  // Names of the accounts as the family calls them ("כאל של דנה")
  if (p === '/api/account-labels' && m === 'POST') {
    const b = await readJson(req);
    const id = String(b.id || '');
    if (!/^[A-Za-z]+(_\d+)?$/.test(id)) return send(res, 400, { error: 'חשבון לא מוכר' });
    await saveLabel(id, String(b.label || '').trim().slice(0, 30));
    return send(res, 200, { ok: true });
  }

  // Family members who can log in
  if (p === '/api/users' && m === 'GET') {
    const { rows } = await pool.query('SELECT id, name, created_at FROM users ORDER BY id');
    return send(res, 200, { users: rows, me: user.id });
  }
  if (p === '/api/users' && m === 'POST') {
    const b = await readJson(req);
    const name = String(b.name || '').trim().slice(0, 30);
    const pw = String(b.password || '');
    if (!name) return send(res, 400, { error: 'צריך שם' });
    if (pw.length < 8) return send(res, 400, { error: 'סיסמה של 8 תווים לפחות' });
    const exists = (await pool.query('SELECT id FROM users WHERE lower(name)=lower($1)', [name])).rows[0];
    // a family member can be added, and you can change your own password – not someone else's
    if (exists && String(exists.id) !== String(user.id)) return send(res, 400, { error: 'כבר יש משתמש בשם הזה' });
    const hash = await hashPassword(pw);
    if (exists) {
      await pool.query('UPDATE users SET password_hash=$2 WHERE id=$1', [exists.id, hash]);
      return send(res, 200, { ok: true, updated: true });
    }
    await pool.query('INSERT INTO users (name, password_hash) VALUES ($1, $2)', [name, hash]);
    return send(res, 200, { ok: true, created: true });
  }

  if (p === '/api/widget-tokens' && m === 'GET') {
    const n = (await pool.query('SELECT count(*)::int AS n FROM widget_tokens')).rows[0].n;
    let apk = false;
    try { await fs.access(path.join(PUBLIC, 'app.apk')); apk = true; } catch {}
    return send(res, 200, { count: n, apk, package: ANDROID_PACKAGE });
  }
  if (p === '/api/widget-tokens' && m === 'POST') {
    const token = crypto.randomBytes(24).toString('base64url');
    await pool.query('INSERT INTO widget_tokens (token_hash, user_id) VALUES ($1, $2)', [sha256(token), user.id]);
    return send(res, 200, { token });
  }
  if (p === '/api/widget-tokens' && m === 'DELETE') {
    const r = await pool.query('DELETE FROM widget_tokens');
    return send(res, 200, { removed: r.rowCount });
  }

  if (p === '/api/summary' && m === 'GET') {
    const when = monthParam(url);
    const rows = await monthSummary(pool, when);
    const total = rows.filter((r) => r.budget !== null).reduce((s, r) => ({ budget: s.budget + Number(r.budget), spent: s.spent + Number(r.spent) }), { budget: 0, spent: 0 });
    return send(res, 200, { month: when.toISOString().slice(0, 7), categories: rows, total });
  }

  if (p === '/api/categories' && m === 'GET') {
    const { rows } = await pool.query(`SELECT id, name, icon, parent_id, monthly_budget, is_fallback, sort_order, project, project_budget, closed_at, to_char(starts_on, 'YYYY-MM-DD') AS starts_on FROM categories ORDER BY sort_order, id`);
    const manual = (await pool.query(`SELECT 1 FROM app_meta WHERE key='fixed_order_manual'`)).rowCount > 0;
    return send(res, 200, { categories: rows, fixed_order_manual: manual });
  }

  // the order of the fixed sub-sections, set by hand – or back to automatic (ids: null)
  if (p === '/api/categories/order' && m === 'PUT') {
    const { ids, top } = await readJson(req);
    if (top) {
      // the categories themselves (home screen and pickers)
      if (!Array.isArray(ids) || !ids.length || ids.length > 100) return send(res, 400, { error: 'ids' });
      for (const [i, id] of ids.entries()) await pool.query('UPDATE categories SET sort_order=$2 WHERE id=$1 AND parent_id IS NULL', [Number(id), i + 1]);
      return send(res, 200, { ok: true });
    }
    if (ids === null) {
      await pool.query(`DELETE FROM app_meta WHERE key='fixed_order_manual'`);
      return send(res, 200, { ok: true });
    }
    if (!Array.isArray(ids) || !ids.length || ids.length > 100) return send(res, 400, { error: 'ids' });
    for (const [i, id] of ids.entries()) await pool.query('UPDATE categories SET sort_order=$2 WHERE id=$1 AND parent_id IS NOT NULL', [Number(id), i + 1]);
    await pool.query(`INSERT INTO app_meta (key, value) VALUES ('fixed_order_manual', '1') ON CONFLICT (key) DO NOTHING`);
    return send(res, 200, { ok: true });
  }

  if (p === '/api/categories' && m === 'POST') {
    const body = await readJson(req);
    const name = String(body.name || '').trim().slice(0, 40);
    if (!name) return send(res, 400, { error: 'צריך שם' });
    const parentId = body.parent_id ? Number(body.parent_id) : null;
    if (parentId) {
      const parent = (await pool.query('SELECT id FROM categories WHERE id=$1 AND parent_id IS NULL AND NOT is_fallback', [parentId])).rows[0];
      if (!parent) return send(res, 400, { error: 'קטגוריית אב לא תקינה' });
    }
    try {
      // a new category goes last – before "בזבוזים משתנים" if that's last (the family may have moved it)
      const fbLast = !parentId && (await pool.query(
        `SELECT (SELECT max(sort_order) FROM categories WHERE parent_id IS NULL AND is_fallback)
             >= COALESCE((SELECT max(sort_order) FROM categories WHERE parent_id IS NULL AND NOT is_fallback), 0) AS last`)).rows[0]?.last;
      // a project has one budget for all of it, not a monthly one
      const project = !parentId && Boolean(body.project);
      const pb = project && body.project_budget ? Number(body.project_budget) : null;
      if (pb !== null && (!Number.isFinite(pb) || pb < 0 || pb > 100_000_000)) return send(res, 400, { error: 'תקציב לא תקין' });
      const r = await pool.query(
        `INSERT INTO categories (name, icon, parent_id, sort_order, monthly_budget, project, project_budget, starts_on)
         VALUES ($1, $2, $3, COALESCE((SELECT max(sort_order) + 1 FROM categories WHERE parent_id IS NOT DISTINCT FROM $3), 1), $4, $5, $6,
                 CASE WHEN $5 THEN (now() AT TIME ZONE 'Asia/Jerusalem')::date END)
         RETURNING id`,
        [name, String(body.icon || '').slice(0, 8) || null, parentId, !project && body.monthly_budget ? Number(body.monthly_budget) : null, project, pb]);
      if (fbLast) await pool.query('UPDATE categories SET sort_order = (SELECT max(sort_order) + 1 FROM categories WHERE parent_id IS NULL) WHERE is_fallback');
      return send(res, 200, { id: r.rows[0].id });
    } catch (e) {
      if (e.code === '23505') return send(res, 400, { error: 'כבר יש קטגוריה בשם הזה' });
      throw e;
    }
  }

  let mm = p.match(/^\/api\/categories\/(\d+)$/);
  if (mm && m === 'PUT') {
    const body = await readJson(req);
    const id = Number(mm[1]);
    if ('monthly_budget' in body) {
      const budget = body.monthly_budget === null || body.monthly_budget === '' ? null : Number(body.monthly_budget);
      if (budget !== null && (!Number.isFinite(budget) || budget < 0 || budget > 10_000_000)) return send(res, 400, { error: 'תקציב לא תקין' });
      await pool.query('UPDATE categories SET monthly_budget=$2 WHERE id=$1 AND NOT is_fallback AND NOT project', [id, budget]);
    }
    if (body.name) {
      try {
        await pool.query('UPDATE categories SET name=$2 WHERE id=$1', [id, String(body.name).trim().slice(0, 40)]);
      } catch (e) {
        if (e.code === '23505') return send(res, 400, { error: 'כבר יש קטגוריה בשם הזה' });
        throw e;
      }
    }
    if ('icon' in body) await pool.query('UPDATE categories SET icon=$2 WHERE id=$1', [id, String(body.icon || '').slice(0, 8) || null]);
    if ('project_budget' in body) {
      const pb = body.project_budget === null || body.project_budget === '' ? null : Number(body.project_budget);
      if (pb !== null && (!Number.isFinite(pb) || pb < 0 || pb > 100_000_000)) return send(res, 400, { error: 'תקציב לא תקין' });
      await pool.query('UPDATE categories SET project_budget=$2 WHERE id=$1 AND project', [id, pb]);
    }
    if ('starts_on' in body) {
      const d = String(body.starts_on || '');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return send(res, 400, { error: 'תאריך לא תקין' });
      await pool.query('UPDATE categories SET starts_on=$2 WHERE id=$1 AND project', [id, d]);
      await classify(pool, { sinceDays: 400 });
    }
    if ('closed' in body) {
      // over: new charges from its shops go back to their usual place; reopened: they come back
      await pool.query(`UPDATE categories SET closed_at = CASE WHEN $2 THEN now() END WHERE id=$1 AND project`, [id, Boolean(body.closed)]);
      await classify(pool, { sinceDays: 400 });
    }
    return send(res, 200, { ok: true });
  }

  if (mm && m === 'GET' && url.searchParams.has('usage')) {
    // what deleting it would move: its charges (all months) and the shops taught to go there
    const ids = (await pool.query('SELECT id FROM categories WHERE id=$1 OR parent_id=$1', [Number(mm[1])])).rows.map((r) => r.id);
    const lines = (await pool.query('SELECT count(*)::int AS n FROM transactions WHERE category_id = ANY($1::int[]) AND NOT excluded', [ids])).rows[0].n;
    const rules = (await pool.query(`SELECT count(*)::int AS n FROM rules WHERE category_id = ANY($1::int[]) AND created_by IS DISTINCT FROM 'seed'`, [ids])).rows[0].n;
    return send(res, 200, { lines, rules });
  }
  if (mm && m === 'DELETE') {
    const id = Number(mm[1]);
    const cat = (await pool.query('SELECT * FROM categories WHERE id=$1', [id])).rows[0];
    if (!cat || cat.is_fallback) return send(res, 400, { error: 'אי אפשר למחוק' });
    const ids = (await pool.query('SELECT id FROM categories WHERE id=$1 OR parent_id=$1', [id])).rows.map((r) => r.id);
    // Lines and rules move where the family chose – by default to the parent (a sub-section)
    // or to "בזבוזים משתנים" (else "אחר")
    const to = Number(url.searchParams.get('to')) || null;
    let target = null;
    if (to) {
      if (ids.includes(to) || !(await pool.query('SELECT 1 FROM categories WHERE id=$1', [to])).rowCount) return send(res, 400, { error: 'קטגוריה לא תקינה' });
      target = to;
    }
    target ??= cat.parent_id
      ?? (await pool.query(`SELECT id FROM categories WHERE name='בזבוזים משתנים' AND parent_id IS NULL`)).rows[0]?.id
      ?? (await pool.query('SELECT id FROM categories WHERE is_fallback')).rows[0].id;
    // the charges keep their new place (history stays as it was, under the new category)
    await pool.query('UPDATE transactions SET category_id=$2 WHERE category_id = ANY($1::int[])', [ids, target]);
    await pool.query('UPDATE rules SET category_id=$2 WHERE category_id = ANY($1::int[])', [ids, target]);
    await pool.query('UPDATE fixed_items SET category_id=$2 WHERE category_id = ANY($1::int[])', [ids, target]);
    await pool.query('DELETE FROM categories WHERE id=$1', [id]);
    await classify(pool, { sinceDays: 400 });
    return send(res, 200, { ok: true });
  }

  if (p === '/api/transactions' && m === 'GET' && url.searchParams.get('ids')) {
    const ids = url.searchParams.get('ids').split(',').filter((x) => /^\d+$/.test(x)).slice(0, 200);
    const { rows } = await pool.query(
      `SELECT ${TX_FIELDS} FROM transactions t ${TX_JOINS} WHERE t.id = ANY($1::bigint[]) ORDER BY t.txn_date DESC, t.id DESC`, [ids]);
    return send(res, 200, { transactions: await withNames(rows) });
  }
  if (p === '/api/transactions' && m === 'GET') {
    const when = monthParam(url);
    const cat = url.searchParams.get('category');
    const params = [when];
    let extra = '';
    if (cat === 'other' && url.searchParams.get('recent') === '1') {
      // everything still waiting, from the last ~3 months, whatever month it counts in:
      // untagged lines, and new lines that landed in the default category (בזבוזים משתנים)
      // without the family saying so – they count there but wait for a ✓ or another category
      return send(res, 200, { transactions: await withNames(await waitingTransactions()) });
    }
    if (cat === 'other') extra = ' AND c.is_fallback AND NOT t.excluded';
    else if (cat === 'excluded') extra = ' AND t.excluded';
    else if (cat && /^\d+$/.test(cat)) {
      params.push(Number(cat));
      extra = url.searchParams.get('direct') === '1'
        ? ' AND t.category_id = $2 AND NOT t.excluded'
        : ' AND t.category_id IN (SELECT id FROM categories WHERE id = $2 OR parent_id = $2) AND NOT t.excluded';
    }
    else if (cat === 'all') extra = '';
    else if (cat === 'income') {
      const src = url.searchParams.get('source');
      extra = ` AND t.excluded AND t.exclude_reason = 'income'`;
      if (src === 'other') extra += ' AND t.income_source_id IS NULL';
      else if (src && /^\d+$/.test(src)) { params.push(Number(src)); extra += ' AND t.income_source_id = $2'; }
    }
    else extra = ' AND NOT t.excluded';
    const acct = url.searchParams.get('account');
    if (acct && acct.includes('|')) {
      params.push(acct);
      extra += ` AND (t.provider || '|' || t.account_number) = $${params.length}`;
    } else extra += ` AND t.exclude_reason IS DISTINCT FROM 'business'`;
    const { rows } = await pool.query(
      `SELECT ${TX_FIELDS} FROM transactions t ${TX_JOINS}
        WHERE date_trunc('month', COALESCE(t.budget_date, t.txn_date) AT TIME ZONE 'Asia/Jerusalem')
            = date_trunc('month', $1::timestamptz AT TIME ZONE 'Asia/Jerusalem')${extra}
        ORDER BY COALESCE(t.budget_date, t.txn_date) DESC, t.id DESC LIMIT 1000`, params);
    return send(res, 200, { transactions: await withNames(rows) });
  }

  // the family's bank accounts: which is a business account (out of the budget)
  if (p === '/api/bank-accounts' && m === 'GET') {
    const { businessAccounts } = await import('../business.js');
    const business = await businessAccounts(pool);
    const { rows } = await pool.query(
      `SELECT a.provider, a.account_number, b.balance::float AS balance, b.updated_at, a.lines
         FROM (SELECT provider, account_number, count(*)::int AS lines FROM transactions WHERE provider ~ '${BANK_SQL_RE}' GROUP BY 1, 2) a
         LEFT JOIN account_balances b ON b.provider = a.provider AND b.account_number = a.account_number
        ORDER BY a.provider, a.account_number`);
    const label = (c) => COMPANIES.find((x) => x.company === c)?.label || c;
    const names = await accountNames(pool);
    const bizName = (await pool.query(`SELECT value FROM app_meta WHERE key='business_name'`)).rows[0]?.value || null;
    return send(res, 200, { business_name: bizName, accounts: rows.map((r) => ({ ...r, key: `${r.provider}|${r.account_number}`, label: label(r.provider), name: names[`${r.provider}|${r.account_number}`] || null, business: business.has(`${r.provider}|${r.account_number}`) })) });
  }
  // a name of the family's own for one bank account ("החשבון של גבריאלה")
  if (p === '/api/bank-accounts/name' && m === 'PUT') {
    const { account, name } = await readJson(req);
    if (typeof account !== 'string' || !account.includes('|')) return send(res, 400, { error: 'account' });
    const names = await accountNames(pool);
    const v = String(name || '').trim().slice(0, 40);
    if (v) names[account] = v; else delete names[account];
    await pool.query(`INSERT INTO app_meta (key, value) VALUES ('account_names', $1) ON CONFLICT (key) DO UPDATE SET value=$1`, [JSON.stringify(names)]);
    return send(res, 200, { ok: true, name: v || null });
  }
  if (p === '/api/bank-accounts/business' && m === 'PUT') {
    const { account, business } = await readJson(req);
    if (typeof account !== 'string' || !account.includes('|')) return send(res, 400, { error: 'account' });
    const { setBusiness } = await import('../business.js');
    await setBusiness(pool, account, Boolean(business));
    await classify(pool, { sinceDays: 3650 });
    return send(res, 200, { ok: true });
  }
  // ---- the business book: categories, events, a month, the home-screen summary ----
  if (p.startsWith('/api/biz/') || p === '/api/biz') {
    const bb = await import('../bizbook.js');
    const num = (v) => (v === null || v === '' || v === undefined ? null : Number(v));
    const money = (v) => Math.max(0, Math.round(Number(v || 0) * 100) / 100);
    if (p === '/api/biz' && m === 'GET') {
      const mo = url.searchParams.get('month');
      return send(res, 200, await bb.bizMonth(pool, /^\d{4}-\d{2}$/.test(mo || '') ? mo : bb.thisMonth()));
    }
    if (p === '/api/biz/summary' && m === 'GET') return send(res, 200, await bb.bizSummary(pool));
    if (p === '/api/biz/name' && m === 'PUT') {
      const name = String((await readJson(req)).name || '').trim().slice(0, 40);
      if (name) await pool.query(`INSERT INTO app_meta (key, value) VALUES ('business_name', $1) ON CONFLICT (key) DO UPDATE SET value=$1`, [name]);
      else await pool.query(`DELETE FROM app_meta WHERE key='business_name'`);
      return send(res, 200, { ok: true, name: name || null });
    }
    if (p === '/api/biz/categories' && m === 'POST') {
      const b = await readJson(req);
      const name = String(b.name || '').trim().slice(0, 40);
      if (!name) return send(res, 400, { error: 'חסר שם' });
      const r = await pool.query(`INSERT INTO biz_categories (name, icon, kind, sort_order) VALUES ($1, $2, $3, 50) ON CONFLICT (name) DO NOTHING RETURNING id`,
        [name, String(b.icon || '📦').slice(0, 8), b.kind === 'income' ? 'income' : 'expense']);
      if (!r.rowCount) return send(res, 400, { error: 'כבר יש קטגוריה בשם הזה' });
      return send(res, 200, { ok: true, id: r.rows[0].id });
    }
    let bm = p.match(/^\/api\/biz\/categories\/(\d+)$/);
    if (bm && m === 'PUT') {
      const b = await readJson(req);
      const name = String(b.name || '').trim().slice(0, 40);
      if (!name) return send(res, 400, { error: 'חסר שם' });
      await pool.query('UPDATE biz_categories SET name=$2, icon=COALESCE($3, icon) WHERE id=$1', [bm[1], name, b.icon ? String(b.icon).slice(0, 8) : null]);
      return send(res, 200, { ok: true });
    }
    if (bm && m === 'DELETE') { await pool.query('DELETE FROM biz_categories WHERE id=$1', [bm[1]]); return send(res, 200, { ok: true }); }
    bm = p.match(/^\/api\/biz\/tx\/(\d+)$/);
    if (bm && m === 'PUT') {
      const b = await readJson(req);
      const v = await bb.setBizTx(pool, Number(bm[1]), {
        category_id: 'category_id' in b ? num(b.category_id) : undefined,
        event_id: 'event_id' in b ? num(b.event_id) : undefined,
        line_id: 'line_id' in b ? num(b.line_id) : undefined });
      return v ? send(res, 200, { ok: true, ...v }) : send(res, 404, { error: 'not found' });
    }
    if (p === '/api/biz/events' && m === 'GET') return send(res, 200, { events: await bb.eventsWithTotals(pool) });
    const evBody = async () => {
      const b = await readJson(req);
      const name = String(b.name || '').trim().slice(0, 60);
      if (!name) throw new Error('חסר שם לאירוע');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(b.date || '')) throw new Error('חסר תאריך');
      return [name, b.date, String(b.venue || '').trim().slice(0, 60) || null, String(b.note || '').trim().slice(0, 300) || null];
    };
    if (p === '/api/biz/events' && m === 'POST') {
      try {
        const r = await pool.query('INSERT INTO biz_events (name, event_date, venue, note) VALUES ($1, $2, $3, $4) RETURNING id', await evBody());
        return send(res, 200, { ok: true, id: r.rows[0].id });
      } catch (e) { return send(res, 400, { error: e.message }); }
    }
    bm = p.match(/^\/api\/biz\/events\/(\d+)$/);
    if (bm && m === 'GET') { const e = await bb.bizEvent(pool, bm[1]); return e ? send(res, 200, e) : send(res, 404, { error: 'not found' }); }
    if (bm && m === 'PUT') {
      try { await pool.query('UPDATE biz_events SET name=$2, event_date=$3, venue=$4, note=$5 WHERE id=$1', [bm[1], ...(await evBody())]); }
      catch (e) { return send(res, 400, { error: e.message }); }
      return send(res, 200, { ok: true });
    }
    if (bm && m === 'DELETE') { await pool.query('DELETE FROM biz_events WHERE id=$1', [bm[1]]); return send(res, 200, { ok: true }); }
    bm = p.match(/^\/api\/biz\/events\/(\d+)\/lines$/);
    if (bm && m === 'POST') {
      const b = await readJson(req);
      const name = String(b.name || '').trim().slice(0, 60);
      if (!name) return send(res, 400, { error: 'חסר שם (למשל: דיג׳יי)' });
      const r = await pool.query('INSERT INTO biz_event_lines (event_id, name, category_id, amount) VALUES ($1, $2, $3, $4) RETURNING id', [bm[1], name, num(b.category_id), money(b.amount)]);
      return send(res, 200, { ok: true, id: r.rows[0].id });
    }
    bm = p.match(/^\/api\/biz\/lines\/(\d+)$/);
    if (bm && m === 'PUT') {
      const b = await readJson(req);
      const name = String(b.name || '').trim().slice(0, 60);
      if (!name) return send(res, 400, { error: 'חסר שם' });
      await pool.query('UPDATE biz_event_lines SET name=$2, category_id=$3, amount=$4 WHERE id=$1', [bm[1], name, num(b.category_id), money(b.amount)]);
      return send(res, 200, { ok: true });
    }
    if (bm && m === 'DELETE') { await pool.query('DELETE FROM biz_event_lines WHERE id=$1', [bm[1]]); return send(res, 200, { ok: true }); }
    return send(res, 404, { error: 'not found' });
  }
  // the mortgage (Leumi's mortgages screen) and its payments so far
  if (p === '/api/mortgage' && m === 'GET') {
    const { getMortgage, mortgageHistory, paymentsLeftM } = await import('../mortgage.js');
    const d = await getMortgage(pool);
    return send(res, 200, { data: d ? { ...d, mortgages: d.mortgages.map((x) => ({ ...x, left: paymentsLeftM(x) })) } : null, history: await mortgageHistory(pool) });
  }
  // the business account(s): balance, money in/out by month, this month's lines
  if (p === '/api/business' && m === 'GET') {
    const { businessAccounts } = await import('../business.js');
    const keys = [...(await businessAccounts(pool))];
    const when = monthParam(url);
    const label = (c) => COMPANIES.find((x) => x.company === c)?.label || c;
    const accounts = [];
    for (const key of keys) {
      const [provider, account_number] = key.split('|');
      const bal = (await pool.query('SELECT balance::float AS balance, updated_at FROM account_balances WHERE provider=$1 AND account_number=$2', [provider, account_number])).rows[0];
      const months = (await pool.query(
        `SELECT to_char(date_trunc('month', txn_date AT TIME ZONE 'Asia/Jerusalem'), 'YYYY-MM') AS month,
                COALESCE(sum(charged_amount) FILTER (WHERE charged_amount > 0), 0)::float AS "in",
                COALESCE(-sum(charged_amount) FILTER (WHERE charged_amount < 0), 0)::float AS "out"
           FROM transactions WHERE provider=$1 AND account_number=$2 AND status <> 'cancelled'
            AND txn_date >= date_trunc('month', $3::timestamptz AT TIME ZONE 'Asia/Jerusalem') - interval '5 months'
            AND txn_date < date_trunc('month', $3::timestamptz AT TIME ZONE 'Asia/Jerusalem') + interval '1 month'
          GROUP BY 1 ORDER BY 1`, [provider, account_number, when])).rows;
      const lines = (await pool.query(
        `SELECT ${TX_FIELDS} FROM transactions t ${TX_JOINS}
          WHERE t.provider=$1 AND t.account_number=$2 AND t.status <> 'cancelled'
            AND date_trunc('month', t.txn_date AT TIME ZONE 'Asia/Jerusalem') = date_trunc('month', $3::timestamptz AT TIME ZONE 'Asia/Jerusalem')
          ORDER BY t.txn_date DESC, t.id DESC`, [provider, account_number, when])).rows;
      accounts.push({ key, provider, account_number, label: label(provider), name: (await accountNames(pool))[key] || null, balance: bal?.balance ?? null, updated_at: bal?.updated_at ?? null, months, transactions: await withNames(lines) });
    }
    return send(res, 200, { accounts });
  }

  mm = p.match(/^\/api\/transactions\/(\d+)$/);
  if (mm && m === 'GET') {
    const { rows } = await pool.query(
      `SELECT ${TX_FIELDS} FROM transactions t ${TX_JOINS} WHERE t.id=$1`,
      [Number(mm[1])]);
    if (!rows.length) return send(res, 404, { error: 'not found' });
    const r = (await withNames(rows))[0];
    const raw = (await pool.query('SELECT raw FROM transactions WHERE id=$1', [r.id])).rows[0].raw;
    // the fixed payment it belongs to, and similar charges from the past
    const { fixedItemOfTx, chargesOfItem } = await import('../fixed.js');
    const { LEFT_FIXED_SQL } = await import('../fixed.js');
    const full = (await pool.query(`SELECT id, description, memo, fixed_item_id, ${LEFT_FIXED_SQL} FROM transactions WHERE id=$1`, [r.id])).rows[0];
    const item = await fixedItemOfTx(pool, full);
    let similar;
    if (item) similar = await chargesOfItem(pool, item, { limit: 15, exceptId: r.id });
    else {
      similar = (await pool.query(
        `SELECT id, description, txn_date, status, budget_amount, charged_amount, provider, account_number FROM transactions
          WHERE id <> $1 AND lower(regexp_replace(description, '\\s+', ' ', 'g')) = lower(regexp_replace($2, '\\s+', ' ', 'g'))
            AND txn_date > now() - interval '400 days'
          ORDER BY txn_date DESC LIMIT 15`, [r.id, r.description])).rows;
    }
    // a planned one-time expense this charge pays for, or open ones it could be
    const plan = (await pool.query('SELECT id, name, amount::float AS amount, month FROM planned_items WHERE tx_id=$1', [r.id])).rows[0] || null;
    const openPlans = plan || Number(r.charged_amount) >= 0 ? [] : (await pool.query(
      `SELECT id, name, amount::float AS amount, month FROM planned_items WHERE tx_id IS NULL AND NOT ($1::bigint = ANY(rejected))
          AND to_date(month || '-01', 'YYYY-MM-DD') BETWEEN ($2::timestamptz - interval '45 days') AND ($2::timestamptz + interval '20 days') ORDER BY month, id`,
      [r.id, r.txn_date])).rows;
    return send(res, 200, { transaction: r, details: rawDetails(raw), deal: dealInfo(r, raw), canRemember: !isP2P(r.description) && Boolean(String(r.description || '').trim()), p2p: isP2P(r.description),
      fixed: item ? { id: item.id, name: item.name } : null, plan, openPlans,
      similar: similar.map((x) => ({ id: x.id, description: x.description, txn_date: x.txn_date, status: x.status, amount: Number(x.budget_amount ?? -x.charged_amount), source: x.provider, account: x.account_number })) });
  }

  // ----- "the same purchase twice?"
  if (p === '/api/dup-checks' && m === 'GET') {
    const { openChecks } = await import('../dups.js');
    return send(res, 200, { checks: await openChecks(pool) });
  }
  mm = p.match(/^\/api\/dup-checks\/(\d+)$/);
  if (mm && m === 'POST') {
    const { answerCheck } = await import('../dups.js');
    const { answer } = await readJson(req);
    if (!['same', 'different', 'double'].includes(answer)) return send(res, 400, { error: 'answer' });
    await answerCheck(pool, Number(mm[1]), answer);
    return send(res, 200, { ok: true });
  }

  // ----- planned one-time expenses
  if (p.startsWith('/api/planned')) {
    const P = await import('../planned.js');
    if (p === '/api/planned' && m === 'GET') {
      const mo = /^\d{4}-\d{2}$/.test(url.searchParams.get('month') || '') ? url.searchParams.get('month') : null;
      if (!mo) return send(res, 400, { error: 'month' });
      await P.autoLink(pool);
      return send(res, 200, await P.listPlanned(pool, mo));
    }
    if (p === '/api/planned-suggestions' && m === 'GET') return send(res, 200, { suggestions: await P.suggestions(pool) });
    const clean = (b) => {
      const out = {};
      if ('name' in b) { out.name = String(b.name || '').trim().slice(0, 60); if (!out.name) throw new Error('צריך שם'); }
      if ('amount' in b) { out.amount = Math.abs(Number(b.amount)); if (!(out.amount > 0)) throw new Error('צריך סכום'); }
      if ('month' in b) { if (!/^\d{4}-\d{2}$/.test(b.month || '')) throw new Error('חודש לא תקין'); out.month = b.month; }
      if ('expected_date' in b) out.expected_date = /^\d{4}-\d{2}-\d{2}$/.test(b.expected_date || '') ? b.expected_date : null;
      if ('keyword' in b) out.keyword = String(b.keyword || '').trim().slice(0, 40) || null;
      if ('pay_via' in b) out.pay_via = ['card', 'bank'].includes(b.pay_via) ? b.pay_via : null;
      return out;
    };
    try {
      if (p === '/api/planned' && m === 'POST') {
        const b = clean(await readJson(req));
        if (!b.name || !b.amount || !b.month) return send(res, 400, { error: 'צריך שם, סכום וחודש' });
        return send(res, 200, { id: await P.createPlanned(pool, b, user.id) });
      }
      const pm = p.match(/^\/api\/planned\/(\d+)(?:\/(link|unlink|reject|candidates))?$/);
      if (pm) {
        const id = Number(pm[1]);
        if (!pm[2] && m === 'PUT') { await P.updatePlanned(pool, id, clean(await readJson(req))); return send(res, 200, { ok: true }); }
        if (!pm[2] && m === 'DELETE') { await P.deletePlanned(pool, id); return send(res, 200, { ok: true }); }
        if (pm[2] === 'candidates' && m === 'GET') return send(res, 200, { candidates: await P.candidates(pool, id) });
        if (pm[2] === 'link' && m === 'POST') { await P.linkPlanned(pool, id, Number((await readJson(req)).tx_id)); return send(res, 200, { ok: true }); }
        if (pm[2] === 'unlink' && m === 'POST') { await P.unlinkPlanned(pool, id); return send(res, 200, { ok: true }); }
        if (pm[2] === 'reject' && m === 'POST') { await P.rejectSuggestion(pool, id, Number((await readJson(req)).tx_id)); return send(res, 200, { ok: true }); }
      }
    } catch (e) { return send(res, 400, { error: e.message }); }
  }

  mm = p.match(/^\/api\/transactions\/(\d+)\/note$/);
  if (mm && m === 'PUT') {
    const b = await readJson(req);
    const note = String(b.note ?? '').trim().slice(0, 200) || null;
    const { rowCount } = await pool.query('UPDATE transactions SET note=$2 WHERE id=$1', [Number(mm[1]), note]);
    if (!rowCount) return send(res, 404, { error: 'not found' });
    return send(res, 200, { ok: true, note });
  }

  mm = p.match(/^\/api\/transactions\/(\d+)\/fixed$/);
  if (mm && m === 'POST') {
    const b = await readJson(req);
    const { linkTxToItem, syncItemCategories } = await import('../fixed.js');
    if (!(await linkTxToItem(pool, Number(mm[1]), b.itemId ? Number(b.itemId) : null))) return send(res, 400, { error: 'תשלום לא קיים' });
    await classifyOne(Number(mm[1]));
    await syncItemCategories(pool);
    return send(res, 200, { ok: true });
  }
  mm = p.match(/^\/api\/transactions\/(\d+)\/category$/);
  if (mm && m === 'POST') {
    const id = Number(mm[1]);
    const body = await readJson(req);
    const tx = (await pool.query('SELECT * FROM transactions WHERE id=$1', [id])).rows[0];
    if (!tx) return send(res, 404, { error: 'not found' });

    if (body.exclude) {
      await pool.query(`UPDATE transactions SET excluded=true, exclude_reason='user', category_source='user', categorized_by=$2, budget_amount=NULL, fixed_item_id=NULL, updated_at=now() WHERE id=$1`, [id, user.id]);
      return send(res, 200, { ok: true });
    }
    const cat = (await pool.query('SELECT id FROM categories WHERE id=$1', [Number(body.categoryId)])).rows[0];
    if (!cat) return send(res, 400, { error: 'קטגוריה לא קיימת' });
    await pool.query(
      `UPDATE transactions SET category_id=$2, category_source='user', categorized_by=$3, excluded=false, exclude_reason=NULL,
         fixed_item_id = CASE WHEN EXISTS (SELECT 1 FROM categories c JOIN categories f ON f.name='לקבועים' AND f.parent_id IS NULL
                                           WHERE c.id=$2 AND (c.id=f.id OR c.parent_id=f.id)) THEN fixed_item_id END,
         updated_at=now() WHERE id=$1`,
      [id, cat.id, user.id]);
    // Moved by hand out of the fixed section while its name matches a fixed payment →
    // this very charge leaves that payment (the payment's word still catches the others).
    {
      const { itemByWord } = await import('../fixed.js');
      const items = (await pool.query('SELECT id, pattern, category_id FROM fixed_items WHERE pattern IS NOT NULL')).rows;
      const inFixed = (await pool.query(`SELECT 1 FROM categories c JOIN categories f ON f.name='לקבועים' AND f.parent_id IS NULL
        WHERE c.id=$1 AND (c.id=f.id OR c.parent_id=f.id)`, [cat.id])).rowCount > 0;
      const override = !inFixed && Boolean(itemByWord(items, tx));
      await pool.query('UPDATE transactions SET fixed_override=$2 WHERE id=$1', [id, override]);
    }
    // Make sure budget_amount is filled (a previously excluded line had none).
    await classifyOne(id);
    { const { syncItemCategories } = await import('../fixed.js'); await syncItemCategories(pool); }

    let remembered = null;
    if (body.remember) {
      const memo = meaningfulMemo(tx.memo);
      if (isP2P(tx.description)) {
        // PayBox / Bit: remember by the receiver name in the memo, never by "PAYBOX" alone.
        if (memo) remembered = await addRule({ merchant: /paybox|פייבוקס/i.test(tx.description) ? 'paybox' : 'bit', memo, categoryId: cat.id, user });
      } else {
        remembered = await addRule({ merchant: tx.description, account: body.remember === 'card' ? tx.account_number : null, categoryId: cat.id, user });
      }
      if (remembered && remembered !== 'default') await classify(pool, { sinceDays: 400 });
    }
    return send(res, 200, { ok: true, remembered: Boolean(remembered) });
  }

  if (p === '/api/search' && m === 'GET') {
    const q = (url.searchParams.get('q') || '').trim();
    if (q.length < 2) return send(res, 200, { transactions: [] });
    const like = `%${q.replace(/[%_\\]/g, (c) => `\\${c}`)}%`;
    const { rows } = await pool.query(
      `SELECT ${TX_FIELDS} FROM transactions t ${TX_JOINS}
        WHERE t.description ILIKE $1 OR t.memo ILIKE $1 OR t.note ILIKE $1 OR c.name ILIKE $1 OR pc.name ILIKE $1
           OR to_char(abs(t.charged_amount), 'FM999999990') = $2
           OR EXISTS (SELECT 1 FROM fixed_items fi WHERE fi.name ILIKE $1 AND (t.fixed_item_id = fi.id
                OR (fi.pattern IS NOT NULL AND NOT t.fixed_override AND t.description ILIKE '%' || fi.pattern || '%')))
        ORDER BY COALESCE(t.budget_date, t.txn_date) DESC, t.id DESC LIMIT 150`, [like, q.replace(/[₪,\s]/g, '')]);
    return send(res, 200, { transactions: await withNames(rows) });
  }

  if (p === '/api/savings' && m === 'GET') {
    const { budgetContext, openMonth } = await import('../classify.js');
    const ctx = await budgetContext(pool);
    // In charge-date mode the "current" month is the open bill; otherwise the calendar month.
    const om = ctx.mode === 'charge' ? openMonth(ctx) : undefined;
    const sav = await savingsOverview(pool, { months: 6, openMonth: om });
    const { balanceForecast } = await import('../fixed.js');
    // the balance forecast runs to the end of the month being looked at (from this calendar
    // month on): December → 31.12, January → 31.1; earlier months have none
    const cal = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Jerusalem' }).slice(0, 7);
    const asked = /^\d{4}-\d{2}$/.test(url.searchParams.get('month') || '') ? url.searchParams.get('month') : (om || cal);
    sav.forecast = sav.bank.length && asked >= cal ? await balanceForecast(pool, { openMonth: asked, bankTotal: sav.bankTotal, cardsMonth: om || cal }) : null;
    // a month after this one: where the bank stands at the end of this month too – to see what that month changes
    if (sav.forecast && asked > cal && sav.forecast.total !== null) {
      const before = await balanceForecast(pool, { openMonth: cal, bankTotal: sav.bankTotal, cardsMonth: om || cal });
      if (before.total !== null) sav.forecast.prevEnd = { until: before.until, total: before.total };
    }
    sav.open_month = om || cal;
    return send(res, 200, sav);
  }

  if ((p === '/api/fixed' || p === '/api/forecast') && m === 'GET') {
    const { budgetContext, openMonth } = await import('../classify.js');
    const ctx = await budgetContext(pool);
    const opts = { currentMonth: openMonth(ctx) };
    if (p === '/api/fixed') return send(res, 200, { items: await fixedStatus(pool, monthParam(url), opts) });
    const when = monthParam(url);
    const fc = await monthForecast(pool, when, opts);
    try {
      const { recordForecast, forecastLog } = await import('../forecastLog.js');
      await recordForecast(pool, fc, when);
      fc.last_change = (await forecastLog(pool, fc.month))[0] || null;
    } catch (e) { console.error('forecast log:', e.message); }
    return send(res, 200, fc);
  }
  if (p === '/api/category-history' && m === 'GET') {
    const mo = /^\d{4}-\d{2}$/.test(url.searchParams.get('month') || '') ? url.searchParams.get('month') : null;
    if (!mo) return send(res, 400, { error: 'month' });
    const { categoryHistory } = await import('../history.js');
    return send(res, 200, await categoryHistory(pool, mo));
  }
  if (p === '/api/forecast-log' && m === 'GET') {
    const { forecastLog } = await import('../forecastLog.js');
    const mo = /^\d{4}-\d{2}$/.test(url.searchParams.get('month') || '') ? url.searchParams.get('month') : null;
    if (!mo) return send(res, 400, { error: 'month' });
    return send(res, 200, { changes: await forecastLog(pool, mo) });
  }
  if (p === '/api/fixed-items' && m === 'POST') {
    const b = await readJson(req);
    // manual: no pattern – charges are linked by hand (PayBox / Bit)
    const pattern = b.manual ? null : String(b.pattern || b.name || '').trim().slice(0, 80);
    if (!String(b.name || pattern || '').trim()) return send(res, 400, { error: 'צריך שם' });
    if (!b.manual && !pattern) return send(res, 400, { error: 'צריך מילה לזיהוי' });
    let catId = b.category_id ? Number(b.category_id) : null;
    if (!catId) catId = (await pool.query(`SELECT id FROM categories WHERE name='לקבועים' AND parent_id IS NULL`)).rows[0]?.id ?? null;
    let newId;
    try {
      await pool.query(
        `INSERT INTO fixed_items (name, pattern, expected_amount, expected_day, category_id, sort_order, user_edited, ends_month, pay_via)
         VALUES ($1, $2, $3, $4, $5, COALESCE((SELECT max(sort_order) + 1 FROM fixed_items), 1), true, $6, $7) RETURNING id`,
        [String(b.name || pattern).trim().slice(0, 60), pattern, b.expected_amount ? Number(b.expected_amount) : null,
          b.expected_day ? Number(b.expected_day) : null, catId, endsMonth(b.ends_month), ['card', 'bank'].includes(b.pay_via) ? b.pay_via : null]).then((r) => { newId = r.rows[0].id; });
    } catch (e) { if (e.code === '23505') return send(res, 400, { error: 'כבר קיימת הוצאה קבועה עם המילה הזו' }); throw e; }
    if (b.linkTx) { const { linkTxToItem } = await import('../fixed.js'); await linkTxToItem(pool, Number(b.linkTx), newId); }
    return send(res, 200, { ok: true, id: newId });
  }
  if (p === '/api/fixed-items/detect' && m === 'POST') return send(res, 200, await detectFixedItems(pool));
  if (p === '/api/fixed-items/from-tx' && m === 'POST') {
    const b = await readJson(req);
    const id = await fixedItemFromTx(pool, Number(b.txId));
    return send(res, 200, { ok: true, added: Boolean(id) });
  }
  mm = p.match(/^\/api\/fixed-items\/(\d+)$/);
  if (mm && m === 'PUT') {
    const b = await readJson(req);
    const id = Number(mm[1]);
    const num = (v) => (v === '' || v === null || v === undefined ? null : Number(v));
    if ('expected_amount' in b) await pool.query('UPDATE fixed_items SET expected_amount=$2 WHERE id=$1', [id, num(b.expected_amount)]);
    if ('note' in b) await pool.query('UPDATE fixed_items SET note=$2 WHERE id=$1', [id, String(b.note || '').trim().slice(0, 200) || null]);
    if ('expected_day' in b) {
      const d = num(b.expected_day);
      if (d !== null && (d < 1 || d > 31)) return send(res, 400, { error: 'יום לא תקין' });
      await pool.query('UPDATE fixed_items SET expected_day=$2 WHERE id=$1', [id, d]);
    }
    if (b.category_id) {
      const { setItemCategory } = await import('../fixed.js');
      if (!(await setItemCategory(pool, id, Number(b.category_id)))) return send(res, 400, { error: 'תת־נושא לא תקין' });
    }
    if ('ends_month' in b) await pool.query('UPDATE fixed_items SET ends_month=$2 WHERE id=$1', [id, endsMonth(b.ends_month)]);
    if ('pay_via' in b) await pool.query('UPDATE fixed_items SET pay_via=$2 WHERE id=$1', [id, ['card', 'bank'].includes(b.pay_via) ? b.pay_via : null]);
    if (b.name) await pool.query('UPDATE fixed_items SET name=$2 WHERE id=$1', [id, String(b.name).trim().slice(0, 60)]);
    try {
      if (b.manual === true) await pool.query('UPDATE fixed_items SET pattern=NULL WHERE id=$1', [id]);
      else if (b.pattern) await pool.query('UPDATE fixed_items SET pattern=$2 WHERE id=$1', [id, String(b.pattern).trim().slice(0, 80)]);
    } catch (e) { if (e.code === '23505') return send(res, 400, { error: 'כבר יש תשלום קבוע עם המילה הזו' }); throw e; }
    await pool.query('UPDATE fixed_items SET user_edited=true WHERE id=$1', [id]);
    return send(res, 200, { ok: true });
  }
  if (mm && m === 'DELETE') {
    const del = await pool.query('DELETE FROM fixed_items WHERE id=$1 RETURNING pattern', [Number(mm[1])]);
    // remember, so automatic detection doesn't add it again
    if (del.rows[0]?.pattern) await pool.query('INSERT INTO fixed_items_ignored (pattern) VALUES ($1) ON CONFLICT DO NOTHING', [del.rows[0].pattern]);
    return send(res, 200, { ok: true });
  }

  // Not really a fixed payment: move it (and its charges, and future ones) to another category
  mm = p.match(/^\/api\/fixed-items\/(\d+)\/move$/);
  if (mm && m === 'POST') {
    const b = await readJson(req);
    const item = (await pool.query('SELECT * FROM fixed_items WHERE id=$1', [Number(mm[1])])).rows[0];
    const cat = (await pool.query('SELECT id FROM categories WHERE id=$1 AND NOT is_fallback', [Number(b.category_id)])).rows[0];
    if (!item || !cat) return send(res, 400, { error: 'לא נמצא' });
    const { chargesOfItem } = await import('../fixed.js');
    const ids = (await chargesOfItem(pool, item, { limit: 500 })).map((t) => t.id);
    if (ids.length) await pool.query(`UPDATE transactions SET category_id=$2, category_source='user', fixed_item_id=NULL, categorized_by=$3, updated_at=now() WHERE id = ANY($1::bigint[])`, [ids, cat.id, user.id]);
    if (item.pattern) {
      await pool.query(`DELETE FROM rules WHERE created_by IS DISTINCT FROM 'seed' AND exclude_reason IS NULL AND lower(merchant_pattern) = lower($1)`, [item.pattern]);
      await addRule({ merchant: item.pattern, categoryId: cat.id, user });
      await pool.query('INSERT INTO fixed_items_ignored (pattern) VALUES ($1) ON CONFLICT DO NOTHING', [item.pattern]);
    }
    await pool.query('DELETE FROM fixed_items WHERE id=$1', [item.id]);
    return send(res, 200, { ok: true, moved: ids.length });
  }

  mm = p.match(/^\/api\/fixed-items\/(\d+)\/charges$/);
  if (mm && m === 'GET') {
    const item = (await pool.query('SELECT * FROM fixed_items WHERE id=$1', [Number(mm[1])])).rows[0];
    if (!item) return send(res, 404, { error: 'not found' });
    const { chargesOfItem } = await import('../fixed.js');
    const rows = await chargesOfItem(pool, item, { limit: 24 });
    return send(res, 200, { charges: rows.map((x) => ({ id: x.id, description: x.description, txn_date: x.txn_date, status: x.status, amount: Number(x.budget_amount ?? -x.charged_amount), source: x.provider, account: x.account_number })) });
  }

  if (p === '/api/income' && m === 'GET') {
    return send(res, 200, { month: monthParam(url).toISOString().slice(0, 7), ...(await monthIncome(pool, monthParam(url))) });
  }

  if (p === '/api/income-sources' && m === 'POST') {
    const b = await readJson(req);
    const name = String(b.name || '').trim().slice(0, 40);
    if (!name) return send(res, 400, { error: 'צריך שם' });
    try {
      await pool.query(
        `INSERT INTO income_sources (name, icon, expected_amount, patterns, expected_day, sort_order)
         VALUES ($1, $2, $3, $4, $5, COALESCE((SELECT max(sort_order) + 1 FROM income_sources), 1))`,
        [name, String(b.icon || '💰').slice(0, 8), b.expected_amount ? Number(b.expected_amount) : null, String(b.patterns || '').slice(0, 300) || null,
          Number.isInteger(Number(b.expected_day)) && b.expected_day >= 1 && b.expected_day <= 31 ? Number(b.expected_day) : null]);
    } catch (e) { if (e.code === '23505') return send(res, 400, { error: 'כבר קיים מקור בשם הזה' }); throw e; }
    await classify(pool, { sinceDays: 400 });
    return send(res, 200, { ok: true });
  }

  mm = p.match(/^\/api\/income-sources\/(\d+)$/);
  if (mm && m === 'PUT') {
    const b = await readJson(req);
    const id = Number(mm[1]);
    if ('expected_amount' in b) {
      const v = b.expected_amount === '' || b.expected_amount === null ? null : Number(b.expected_amount);
      if (v !== null && (!Number.isFinite(v) || v < 0)) return send(res, 400, { error: 'סכום לא תקין' });
      await pool.query('UPDATE income_sources SET expected_amount=$2 WHERE id=$1', [id, v]);
    }
    if ('patterns' in b) await pool.query('UPDATE income_sources SET patterns=$2 WHERE id=$1', [id, String(b.patterns || '').slice(0, 300) || null]);
    if (b.name) await pool.query('UPDATE income_sources SET name=$2 WHERE id=$1', [id, String(b.name).trim().slice(0, 40)]);
    if (b.icon) await pool.query('UPDATE income_sources SET icon=$2 WHERE id=$1', [id, String(b.icon).slice(0, 8)]);
    if ('expected_day' in b) {
      const d = b.expected_day === null || b.expected_day === '' ? null : Number(b.expected_day);
      if (d !== null && !(Number.isInteger(d) && d >= 1 && d <= 31)) return send(res, 400, { error: 'יום לא תקין' });
      await pool.query('UPDATE income_sources SET expected_day=$2 WHERE id=$1', [id, d]);
    }
    if ('patterns' in b) await classify(pool, { sinceDays: 400 });
    return send(res, 200, { ok: true });
  }
  if (mm && m === 'DELETE') {
    await pool.query('DELETE FROM income_sources WHERE id=$1', [Number(mm[1])]);
    await classify(pool, { sinceDays: 400 });
    return send(res, 200, { ok: true });
  }
  if (p === '/api/income-sources' && m === 'GET') {
    const { rows } = await pool.query('SELECT * FROM income_sources ORDER BY sort_order, id');
    const { learnedIncomeDays } = await import('../income.js');
    const learned = await learnedIncomeDays(pool);
    // what an income with no amount is expected to bring next – its last months, this one included
    const now = new Date();
    const est = await (await import('../income.js')).incomeEstimates(pool, new Date(now.getFullYear(), now.getMonth() + 1, 15));
    for (const r of rows) { r.learned_day = learned.get(r.id) ?? null; r.estimate = est.get(r.id) || null; }
    return send(res, 200, { sources: rows });
  }

  mm = p.match(/^\/api\/transactions\/(\d+)\/income$/);
  if (mm && m === 'POST') {
    const id = Number(mm[1]);
    const b = await readJson(req);
    const tx = (await pool.query('SELECT * FROM transactions WHERE id=$1', [id])).rows[0];
    if (!tx || Number(tx.charged_amount) <= 0) return send(res, 400, { error: 'זו לא הכנסה' });
    const who = (tx.memo || '').match(/המבצע:\s*([^.]+)/)?.[1]?.trim();
    const key = who || tx.description;
    if (b.notIncome) {
      await pool.query(`UPDATE transactions SET excluded=true, exclude_reason='internal_transfer', income_source_id=NULL, category_source='user', categorized_by=$2 WHERE id=$1`, [id, user.id]);
      if (b.remember) {
        await addRule({ merchant: who ? '' : tx.description, memo: who ? norm(who) : null, categoryId: null, user, exclude: 'internal_transfer' });
        await classify(pool, { sinceDays: 400 });
      }
      return send(res, 200, { ok: true });
    }
    const srcId = b.sourceId ? Number(b.sourceId) : null;
    const { incomeMonthDate, incomeShiftDay } = await import('../classify.js');
    await pool.query(
      `UPDATE transactions SET excluded=true, exclude_reason='income', income_source_id=$2, category_source='user', categorized_by=$3, budget_date=$4 WHERE id=$1`,
      [id, srcId, user.id, incomeMonthDate(tx.txn_date, await incomeShiftDay(pool))]);
    if (b.remember && srcId) {
      const src = (await pool.query('SELECT patterns FROM income_sources WHERE id=$1', [srcId])).rows[0];
      const list = (src?.patterns || '').split('|').map((x) => x.trim()).filter(Boolean);
      if (!list.some((x) => norm(x) === norm(key))) {
        list.push(key);
        await pool.query('UPDATE income_sources SET patterns=$2 WHERE id=$1', [srcId, list.join('|').slice(0, 300)]);
        await classify(pool, { sinceDays: 400 });
      }
    }
    return send(res, 200, { ok: true });
  }

  if (p === '/api/settings' && m === 'GET') {
    const v = (await pool.query(`SELECT value FROM app_meta WHERE key='income_shift_day'`)).rows[0]?.value;
    const { budgetContext, openMonth } = await import('../classify.js');
    const ctx = await budgetContext(pool);
    return send(res, 200, {
      income_shift_day: v === undefined ? 25 : Number(v),
      month_mode: ctx.mode,
      open_month: openMonth(ctx),
      billing_days: Object.fromEntries(ctx.billingDay),
      billing: ctx.billingInfo,
    });
  }
  if (p === '/api/settings' && m === 'PUT') {
    const b = await readJson(req);
    if (b.month_mode === 'charge' || b.month_mode === 'purchase') {
      await pool.query(`INSERT INTO app_meta (key, value) VALUES ('month_mode', $1) ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value`, [b.month_mode]);
      await classify(pool, { sinceDays: 3650 });
    }
    if (b.billing_day && typeof b.billing_day.key === 'string') {
      const { key } = b.billing_day;
      const d = b.billing_day.day === null ? null : Number(b.billing_day.day);
      if (d !== null && !(Number.isInteger(d) && d >= 0 && d <= 31)) return send(res, 400, { error: 'יום לא תקין' });
      let o = {};
      try { o = JSON.parse((await pool.query(`SELECT value FROM app_meta WHERE key='billing_day_overrides'`)).rows[0]?.value || '{}'); } catch {}
      if (d === null) delete o[key]; else o[key] = d;
      await pool.query(`INSERT INTO app_meta (key, value) VALUES ('billing_day_overrides', $1) ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value`, [JSON.stringify(o)]);
      await classify(pool, { sinceDays: 3650 });
    }
    if ('income_shift_day' in b) {
      const d = Number(b.income_shift_day);
      if (!Number.isInteger(d) || d < 0 || d > 31) return send(res, 400, { error: 'יום לא תקין' });
      if (d > 0 && d < 10) return send(res, 400, { error: 'יום נמוך מדי – זה יעביר כמעט כל הכנסה לחודש הבא. מומלץ 20–28, או 0 כדי לא להעביר.' });
      await pool.query(`INSERT INTO app_meta (key, value) VALUES ('income_shift_day', $1) ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value`, [String(d)]);
      // Re-date income lines (also ones set by hand)
      const { incomeMonthDate } = await import('../classify.js');
      const { rows } = await pool.query(`SELECT id, txn_date FROM transactions WHERE exclude_reason='income'`);
      for (const r of rows) await pool.query('UPDATE transactions SET budget_date=$2 WHERE id=$1', [r.id, incomeMonthDate(r.txn_date, d)]);
    }
    return send(res, 200, { ok: true });
  }

  if (p === '/api/rules' && m === 'GET') {
    const { rows } = await pool.query(
      `SELECT r.id, r.category_id, r.merchant_pattern, r.memo_pattern, r.account_number, r.created_by, r.created_at, r.exclude_reason,
              c.name AS category_name, c.icon AS category_icon, pc.name AS parent_name, pc.icon AS parent_icon,
              (SELECT count(*) FROM transactions t WHERE t.description ILIKE '%' || r.merchant_pattern || '%'
                  AND (r.memo_pattern IS NULL OR t.memo ILIKE '%' || r.memo_pattern || '%')
                  AND (r.account_number IS NULL OR t.account_number = r.account_number))::int AS uses
         FROM rules r LEFT JOIN categories c ON c.id = r.category_id LEFT JOIN categories pc ON pc.id = c.parent_id
        WHERE r.created_by IS DISTINCT FROM 'seed' ORDER BY r.created_at DESC`);
    // A saved shop that only repeats the default (בזבוזים משתנים) isn't needed – drop it
    const { norm, unknownCategoryId, ruleIsRedundant, matchRule } = await import('../classify.js');
    {
      const all = (await pool.query('SELECT r.*, c.name FROM rules r LEFT JOIN categories c ON c.id = r.category_id')).rows;
      const def = await unknownCategoryId(pool);
      const drop = all.filter((r) => r.created_by && r.created_by !== 'seed' && ruleIsRedundant(r, all, def)).map((r) => r.id);
      if (drop.length) {
        await pool.query('DELETE FROM rules WHERE id = ANY($1::int[])', [drop]);
        for (let i = rows.length - 1; i >= 0; i--) if (drop.includes(rows[i].id)) rows.splice(i, 1);
      }
      // a shop kept in the default category: say where it would go without the rule
      for (const r of rows) {
        if (r.exclude_reason || String(r.category_id) !== String(def)) continue;
        const other = matchRule(all.filter((x) => x.id !== r.id), { description: r.merchant_pattern, memo: r.memo_pattern || '', account_number: r.account_number || '' });
        if (other) r.instead_of = other.exclude_reason ? 'לא נספר' : other.name;
      }
    }
    // Shops counted in fixed are managed under fixed payments
    const items = (await pool.query('SELECT name, pattern FROM fixed_items WHERE pattern IS NOT NULL')).rows;
    for (const r of rows) {
      if (r.exclude_reason || (r.parent_name !== 'לקבועים' && r.category_name !== 'לקבועים')) continue;
      const m = norm(r.merchant_pattern);
      const it = items.find((i) => { const p2 = norm(i.pattern); return p2 && (m.includes(p2) || p2.includes(m)); });
      if (it) r.fixed_item = it.name;
    }
    return send(res, 200, { rules: rows });
  }

  mm = p.match(/^\/api\/rules\/(\d+)$/);
  if (mm && m === 'PUT') {
    const id = Number(mm[1]);
    const b = await readJson(req);
    const merchant = b.merchant_pattern !== undefined ? String(b.merchant_pattern).trim().slice(0, 80) : null;
    if (merchant !== null && !merchant) return send(res, 400, { error: 'צריך שם בית עסק' });
    if (b.exclude) {
      await pool.query(`UPDATE rules SET exclude_reason='user', category_id=NULL, created_by=$2 WHERE id=$1 AND created_by IS DISTINCT FROM 'seed'`, [id, user.name]);
    } else {
      const cat = (await pool.query('SELECT id FROM categories WHERE id=$1 AND NOT is_fallback', [Number(b.category_id)])).rows[0];
      if (!cat) return send(res, 400, { error: 'בחרו קטגוריה' });
      await pool.query(`UPDATE rules SET exclude_reason=NULL, category_id=$2, created_by=$3 WHERE id=$1 AND created_by IS DISTINCT FROM 'seed'`, [id, cat.id, user.name]);
    }
    if (merchant) await pool.query(`UPDATE rules SET merchant_pattern=$2 WHERE id=$1 AND created_by IS DISTINCT FROM 'seed'`, [id, merchant]);
    // pointing at the default category with no other rule in the way → the rule isn't needed
    const { unknownCategoryId, ruleIsRedundant } = await import('../classify.js');
    const all = (await pool.query('SELECT * FROM rules')).rows;
    const me = all.find((r) => r.id === id);
    let removed = false;
    if (me && ruleIsRedundant(me, all, await unknownCategoryId(pool))) { await pool.query('DELETE FROM rules WHERE id=$1', [id]); removed = true; }
    await classify(pool, { sinceDays: 400 });
    return send(res, 200, { ok: true, removed });
  }
  if (mm && m === 'DELETE') {
    await pool.query(`DELETE FROM rules WHERE id=$1 AND created_by IS DISTINCT FROM 'seed'`, [Number(mm[1])]);
    await classify(pool, { sinceDays: 400 });
    return send(res, 200, { ok: true });
  }

  // ---- bank / card logins from the app ----
  // card bills in the bank of a card company that isn't connected: its purchases are missing
  if (p === '/api/unlinked-cards' && m === 'GET') {
    const { SETTLEMENT_COMPANY } = await import('../config.js');
    const connected = new Set((await configuredProviders(pool)).map((a) => a.company));
    const { rows } = await pool.query(
      `SELECT description, -charged_amount AS amount, txn_date FROM transactions
        WHERE provider ~ '${BANK_SQL_RE}' AND excluded AND exclude_reason = 'card_settlement'
          AND txn_date > now() - interval '45 days' ORDER BY txn_date DESC`);
    const out = new Map();
    for (const r of rows) {
      const hit = SETTLEMENT_COMPANY.find(([re]) => re.test(r.description));
      if (!hit || connected.has(hit[1]) || out.has(hit[1])) continue;
      out.set(hit[1], { company: hit[1], label: hit[2], amount: Number(r.amount), date: r.txn_date });
    }
    return send(res, 200, { cards: [...out.values()] });
  }
  // what the bank's site showed when the last login failed (old engine)
  const shotM = p.match(/^\/api\/accounts\/([\w-]+)\/shot$/);
  if (shotM && m === 'GET') {
    const dir = process.env.FAILURE_SCREENSHOT_DIR;
    const f = dir && path.join(dir, `scrape-${shotM[1]}.png`);
    if (!f || !existsSync(f)) return send(res, 404, { error: 'אין צילום' });
    res.writeHead(200, { 'Content-Type': 'image/png', 'Cache-Control': 'no-store' });
    return createReadStream(f).pipe(res);
  }
  if (p === '/api/accounts' && m === 'GET') {
    const all = await configuredProviders(pool);
    const broken = (await appAccounts(pool)).filter((a) => a.broken).map((a) => ({ id: a.id, company: a.company, label: defaultLabel(a.id), kind: a.kind, source: 'app', broken: true }));
    return send(res, 200, {
      accounts: [...all.map((a) => ({ id: a.id, company: a.company, label: a.label, kind: a.kind, source: a.source })), ...broken],
      companies: COMPANIES.map((c) => ({ company: c.company, label: c.label, kind: c.kind, fields: Object.keys(c.fields).map((f) => ({ name: f, label: FIELD_LABELS[f] || f, secret: f === 'password' })) })),
      syncing: syncJob.running,
    });
  }
  if (p === '/api/accounts' && m === 'POST') {
    const b = await readJson(req);
    const c = COMPANIES.find((x) => x.company === b.company);
    if (!c) return send(res, 400, { error: 'בחרו בנק או חברת אשראי' });
    const creds = {};
    for (const f of Object.keys(c.fields)) {
      const v = String(b.fields?.[f] ?? '').trim();
      if (!v) return send(res, 400, { error: `חסר: ${FIELD_LABELS[f] || f}` });
      creds[f] = v.slice(0, 100);
    }
    const id = await nextAccountId(pool, c.company);
    await pool.query('INSERT INTO accounts (id, company, creds) VALUES ($1, $2, $3)', [id, c.company, encrypt(creds)]);
    const label = String(b.label || '').trim().slice(0, 30);
    if (label) await saveLabel(id, label);
    // Hapoalim needs an SMS code first (the app starts pairing); the others sync right away.
    if (c.company !== 'hapoalim') startSync(id);
    return send(res, 200, { ok: true, id, needsPairing: c.company === 'hapoalim' });
  }
  // a new password (or user name) for a login added in the app – no need to delete and add it again
  const cm = p.match(/^\/api\/accounts\/([A-Za-z]+(?:_\d+)?)\/credentials$/);
  if (cm && m === 'POST') {
    const row = (await pool.query('SELECT company, creds FROM accounts WHERE id=$1', [cm[1]])).rows[0];
    if (!row) return send(res, 400, { error: 'את החשבון הזה מגדירים בשרת (.env)' });
    const c = COMPANIES.find((x) => x.company === row.company);
    let creds = {};
    try { creds = decrypt(row.creds) || {}; } catch { /* broken – the new fields replace it */ }
    const b = await readJson(req);
    let changed = 0;
    for (const f of Object.keys(c?.fields || {})) {
      const v = String(b.fields?.[f] ?? '').trim();
      if (v) { creds[f] = v.slice(0, 100); changed++; }
    }
    if (!changed) return send(res, 400, { error: 'לא הוזן שום פרט חדש' });
    if (Object.keys(c.fields).some((f) => !creds[f])) return send(res, 400, { error: 'חסרים פרטים – מלאו את כל השדות' });
    await pool.query('UPDATE accounts SET creds=$2 WHERE id=$1', [cm[1], encrypt(creds)]);
    if (row.company !== 'hapoalim') startSync(cm[1]);
    return send(res, 200, { ok: true });
  }
  let am = p.match(/^\/api\/accounts\/([A-Za-z]+(?:_\d+)?)$/);
  if (am && m === 'DELETE') {
    const r = await pool.query('DELETE FROM accounts WHERE id=$1', [am[1]]);
    if (!r.rowCount) return send(res, 400, { error: 'את החשבון הזה מגדירים בשרת (.env)' });
    const { ignoreEnv } = await import('../providers.js');
    await ignoreEnv(pool, am[1]); // a moved .env login must not come back from .env
    return send(res, 200, { ok: true });
  }
  // move the .env logins into the app (then they can be edited and removed here)
  if (p === '/api/accounts/import-env' && m === 'POST') {
    const { importEnvAccounts } = await import('../providers.js');
    const moved = await importEnvAccounts(pool);
    return send(res, 200, { ok: true, moved });
  }
  if (p === '/api/sync-now' && m === 'POST') {
    startSync(undefined);
    return send(res, 200, { ok: true });
  }
  am = p.match(/^\/api\/accounts\/([A-Za-z]+(?:_\d+)?)\/sync$/);
  if (am && m === 'POST') {
    if (syncJob.running) return send(res, 200, { ok: true, already: true });
    startSync(am[1]);
    return send(res, 200, { ok: true });
  }
  am = p.match(/^\/api\/accounts\/([A-Za-z]+(?:_\d+)?)\/pair(\/code)?$/);
  if (am) {
    const id = am[1];
    if (m === 'GET') return send(res, 200, pairState(id));
    if (m === 'POST' && am[2]) {
      const s = pairings.get(id);
      if (!s?.waiting) return send(res, 400, { error: 'הבנק עוד לא ביקש קוד' });
      const code = String((await readJson(req)).code || '').replace(/\D/g, '');
      if (!code) return send(res, 400, { error: 'הקלידו את הקוד מה־SMS' });
      s.status = 'checking'; s.waiting(code); s.waiting = null;
      return send(res, 200, pairState(id));
    }
    if (m === 'POST') {
      const cfg = (await configuredProviders(pool)).find((x) => x.id === id && x.company === 'hapoalim');
      if (!cfg) return send(res, 400, { error: 'זה לא חשבון של בנק הפועלים' });
      if (pairings.get(id)?.status && !['ok', 'failed'].includes(pairings.get(id).status)) return send(res, 200, pairState(id));
      startPairing(cfg);
      return send(res, 200, pairState(id));
    }
  }

  // ---------- savings at Clal (pension, study fund…) ----------
  if (p === '/api/funds' && m === 'GET') {
    const { savingsView } = await import('../clal.js');
    return send(res, 200, { ...(await savingsView(pool)), job: savingsJobState() });
  }
  if (p === '/api/funds/compare' && m === 'GET') {
    // the family's tracks next to the market (Ministry of Finance data, cached for a day)
    const { savingsView, yearlyDeposit } = await import('../clal.js');
    const { mofData, compareTracks } = await import('../mof.js');
    const v = await savingsView(pool);
    const thisYear = Number(new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jerusalem' }).slice(0, 4));
    const items = v.people.flatMap((pp) => pp.items.map((x) => ({
      kind: x.kind, track: x.track, fund: x.fund, balance: x.balance, whose: pp.label, age: pp.birth_year ? thisYear - pp.birth_year : null,
      myFee: x.deposits?.fees?.find((f) => f.percent)?.percent ?? null, yearly: yearlyDeposit(x.deposits),
    })));
    if (!items.length) return send(res, 200, { period: null, groups: [], empty: true });
    const { nextReview } = await import('../fundsReview.js');
    const reviewAt = (await pool.query(`SELECT value FROM app_meta WHERE key='funds_review_at'`)).rows[0]?.value || null;
    try {
      const data = await mofData({ fresh: url.searchParams.get('fresh') === '1' });
      const { companyVerdict, mortgageVerdict } = await import('../mof.js');
      // tracks the family hid, and whether to show everything anyway
      let hidden = [];
      try { hidden = JSON.parse((await pool.query(`SELECT value FROM app_meta WHERE key='funds_hidden'`)).rows[0]?.value || '[]'); } catch { hidden = []; }
      const c = compareTracks(data, items, { showAll: url.searchParams.get('all') === '1', hidden: hidden.map((h) => String(h.id)), minAge: [3, 5].includes(Number(url.searchParams.get('minAge'))) ? Number(url.searchParams.get('minAge')) : 0 });
      c.hidden = hidden;
      c.ages = v.people.map((pp) => ({ id: pp.id, label: pp.label, birth_year: pp.birth_year ?? null }));
      // the rate typed in by hand, or else the bank's (Leumi's mortgages screen, by what is left of each)
      const rate = Number((await pool.query(`SELECT value FROM app_meta WHERE key='mortgage_rate'`)).rows[0]?.value)
        || (await (await import('../mortgage.js')).getMortgage(pool))?.rate || null;
      return send(res, 200, { ...c, company: companyVerdict(c.groups), mortgage: mortgageVerdict(c.groups, rate), fetched_at: data.at,
        review: { last: reviewAt, next: nextReview(reviewAt) } });
    } catch (e) {
      return send(res, 502, { error: `אין כרגע חיבור לנתוני משרד האוצר (${e.message}). נסו שוב בעוד כמה דקות.` });
    }
  }
  if (p === '/api/funds/ages' && m === 'POST') {
    // a person's year of birth (for the comparison: tracks for other ages are left out)
    const b = await readJson(req);
    const y = b.birth_year === null || b.birth_year === '' ? null : Number(b.birth_year);
    if (y !== null && !(y >= 1930 && y <= 2015)) return send(res, 400, { error: 'שנת לידה לא תקינה' });
    await pool.query('UPDATE savings_logins SET birth_year=$2 WHERE id=$1', [Number(b.id), y]);
    return send(res, 200, { ok: true });
  }
  if (p === '/api/funds/hide' && m === 'POST') {
    // hide a track from the comparison (or show it again) – for the whole family
    const b = await readJson(req);
    let list = [];
    try { list = JSON.parse((await pool.query(`SELECT value FROM app_meta WHERE key='funds_hidden'`)).rows[0]?.value || '[]'); } catch { list = []; }
    list = list.filter((h) => String(h.id) !== String(b.id));
    if (b.hide) list.push({ id: String(b.id), name: String(b.name || '').slice(0, 120), company: String(b.company || '').slice(0, 80) });
    if (b.clear) list = [];
    await pool.query(`INSERT INTO app_meta (key, value) VALUES ('funds_hidden', $1) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`, [JSON.stringify(list)]);
    return send(res, 200, { ok: true, hidden: list });
  }
  if (p === '/api/funds/review' && m === 'POST') {
    // the quarterly look, now (the next one counts from today)
    try {
      const { sendReview } = await import('../fundsReview.js');
      const r = await sendReview(pool);
      return send(res, 200, r ? { ok: true, title: r.title } : { ok: false });
    } catch (e) { return send(res, 502, { error: `לא הצלחתי לבדוק עכשיו (${e.message})` }); }
  }
  if (p === '/api/funds/monthly' && m === 'GET') {
    // each track's last 12 months: the return (Ministry of Finance) and roughly what it was in ₪ – for a fund
    // that moved between tracks this year, month by month in the tracks it was in
    const { savingsView } = await import('../clal.js');
    const { mofData, monthlyOf, monthlyGains, yieldsById, trackMix, mixYield } = await import('../mof.js');
    const v = await savingsView(pool);
    let data;
    try { data = await mofData(); } catch (e) { return send(res, 502, { error: `אין כרגע חיבור לנתוני משרד האוצר (${e.message})` }); }
    const gYields = yieldsById(data.gemel);
    const year = Number(new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jerusalem' }).slice(0, 4));
    const shortTrack = (nm) => String(nm || '').replace(/^כלל\s+(השתלמות|פנסיה|גמל)\s*/, '').trim() || nm;
    const out = {};
    for (const pp of v.people) {
      const groups = new Map();
      for (const x of pp.items) {
        const k = `${pp.id}|${x.kind}|${(x.track || x.title || '').trim()}`;
        if (!groups.has(k)) groups.set(k, []);
        groups.get(k).push(x);
      }
      for (const [k, items] of groups) {
        const per = new Map(); // period → { gain, before, names, known }
        let deposit = 0; const moves = [];
        let base = null;
        for (const x of items) {
          const my = monthlyOf(data, x);
          if (!my || !my.months.length) continue;
          base = base || my;
          const ys = x.deposits?.years || [];
          const yr = ys.at(-1);
          const dep = yr ? (Number(yr.deposits) || 0) / Math.max(1, Number(yr.months) || (yr.to ? Number(String(yr.to).slice(5, 7)) : 12)) : 0;
          deposit += dep;
          const d = x.deposits || {};
          const mixFn = x.kind !== 'pension' && (d.yearTracks?.length > 1 || d.trackMoves?.length) ? trackMix(d, x.fund, year) : null;
          const months = my.months.map((mo) => {
            const mx = mixFn ? mixFn(mo.period) : null;
            const y = mx ? mixYield(mx.mix, gYields, mo.period) : null;
            return { period: mo.period, pct: y ?? mo.pct, names: mx ? mx.mix.filter((t) => t.w > 0.01).map((t) => shortTrack(t.name)) : null, known: mx ? mx.known : true };
          });
          for (const mv of d.trackMoves || []) moves.push(mv);
          for (const g of monthlyGains(months, Number(x.balance) || 0, dep)) {
            const src = months.find((mo) => mo.period === g.period);
            const before = g.balance - dep - g.gain;
            const cur = per.get(g.period) || { gain: 0, before: 0, names: new Set(), known: true };
            cur.gain += g.gain; cur.before += before;
            for (const nm of src.names || []) cur.names.add(nm);
            cur.known = cur.known && src.known;
            per.set(g.period, cur);
          }
        }
        if (!per.size) { out[k] = null; continue; }
        const months = [...per.entries()].sort((a, b) => a[0] - b[0]).map(([period, c]) => ({
          period, gain: Math.round(c.gain), pct: c.before > 0 ? Math.round((c.gain / c.before) * 10000) / 100 : 0,
          tracks: c.names.size ? [...c.names] : null, known: c.known }));
        const first = months[0].period;
        const since = `${String(first).slice(0, 4)}-${String(first).slice(4)}-01`;
        out[k] = { fund: base.id, months, deposit: Math.round(deposit),
          total: months.reduce((a, x) => a + x.gain, 0),
          pct: Math.round((months.reduce((a, x) => a * (1 + x.pct / 100), 1) - 1) * 10000) / 100,
          moves: moves.filter((mv) => mv.date && mv.date >= since), mixed: months.some((mo) => mo.tracks) };
      }
    }
    return send(res, 200, { tracks: out });
  }
  if (p === '/api/funds/mortgage-rate' && m === 'POST') {
    const r = Number(String((await readJson(req)).rate ?? '').replace(',', '.'));
    if (!(r > 0 && r < 20)) return send(res, 400, { error: 'ריבית לא תקינה (למשל 4.5)' });
    await pool.query(`INSERT INTO app_meta (key, value) VALUES ('mortgage_rate', $1) ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value`, [String(r)]);
    return send(res, 200, { ok: true });
  }
  if (p === '/api/funds/logins' && m === 'POST') {
    const { addSavingsLogin } = await import('../clal.js');
    const b = await readJson(req);
    try {
      return send(res, 200, { ok: true, id: await addSavingsLogin(pool, b) });
    } catch (e) { return send(res, 400, { error: e.message }); }
  }
  let sm = p.match(/^\/api\/funds\/logins\/(\d+)$/);
  if (sm && m === 'DELETE') {
    await pool.query('DELETE FROM savings_logins WHERE id=$1', [Number(sm[1])]);
    return send(res, 200, { ok: true });
  }
  if (p === '/api/funds/update' && m === 'GET') return send(res, 200, savingsJobState());
  if (p === '/api/funds/update' && m === 'POST') {
    if (savingsJob && !['ok', 'failed'].includes(savingsJob.status)) return send(res, 200, savingsJobState());
    const b = await readJson(req).catch(() => ({}));
    const { savingsLogins } = await import('../clal.js');
    const all = (await savingsLogins(pool, { secrets: true })).filter((l) => !l.broken);
    const list = b.login ? all.filter((l) => l.id === Number(b.login)) : all;
    if (!list.length) return send(res, 400, { error: 'עוד לא הוגדר חיבור לכלל' });
    startSavingsJob(list);
    return send(res, 200, savingsJobState());
  }
  if (p === '/api/funds/update/code' && m === 'POST') {
    const r = submitSavingsCode(await readJson(req));
    return send(res, r.error ? 400 : 200, r);
  }
  if (p === '/api/funds/update/cancel' && m === 'POST') {
    if (savingsJob?.waiting) { savingsJob.waiting(''); savingsJob.waiting = null; }
    return send(res, 200, savingsJobState());
  }

  if (p === '/api/status' && m === 'GET') {
    const { rows } = await pool.query(
      `SELECT DISTINCT ON (provider) provider, started_at, finished_at, success, error_type, error_message, new_count, engine,
              (SELECT max(started_at) FROM sync_runs s2 WHERE s2.provider = r.provider AND s2.success) AS last_ok_at
         FROM sync_runs r
        WHERE success IS NOT NULL AND error_type IS DISTINCT FROM 'INTERRUPTED'  -- runs cut off by a restart/deploy are ignored
        ORDER BY provider, started_at DESC`);
    const running = (await pool.query(
      `SELECT count(*)::int AS n FROM sync_runs WHERE success IS NULL AND started_at > now() - interval '15 minutes'`)).rows[0].n > 0;
    const devices = (await pool.query('SELECT count(*)::int AS n FROM push_subscriptions WHERE user_id=$1', [user.id])).rows[0].n;
    const labels = Object.fromEntries((await configuredProviders(pool)).map((c) => [c.id, c.label]));
    for (const r of rows) r.label = labels[r.provider] || null;
    // only accounts that are still connected – a removed one's old runs don't count
    const connected = rows.filter((r) => r.provider in labels);
    return send(res, 200, { providers: connected, running, myDevices: devices, syncTimes: (await getSyncTimes(pool)).join(',') });
  }

  if (p === '/api/sync-times' && m === 'PUT') {
    try { return send(res, 200, { times: await setSyncTimes(pool, (await readJson(req)).times) }); } catch (e) { return send(res, 400, { error: e.message }); }
  }

  if (p === '/api/push/key' && m === 'GET') return send(res, 200, { key: await vapidPublicKey(pool) });

  if (p === '/api/push/subscribe' && m === 'POST') {
    const sub = await readJson(req);
    if (!sub?.endpoint || !sub?.keys?.p256dh || !sub?.keys?.auth || !/^https:\/\//.test(sub.endpoint)) return send(res, 400, { error: 'bad subscription' });
    await pool.query(
      `INSERT INTO push_subscriptions (user_id, endpoint, keys, user_agent) VALUES ($1, $2, $3, $4)
       ON CONFLICT (endpoint) DO UPDATE SET user_id=EXCLUDED.user_id, keys=EXCLUDED.keys, user_agent=EXCLUDED.user_agent`,
      [user.id, sub.endpoint, { p256dh: sub.keys.p256dh, auth: sub.keys.auth }, (req.headers['user-agent'] || '').slice(0, 200)]);
    return send(res, 200, { ok: true });
  }

  if (p === '/api/push/test' && m === 'POST') {
    const { buildSampleMessage } = await import('../notify.js');
    const sample = await buildSampleMessage(pool);
    const r = await sendToAll(pool, sample || { title: 'בדיקת התראה ✅', body: `${user.name} שלח/ה בדיקה. כשתהיה הוצאה, ההתראה תראה את הקטגוריה ומה נשאר בכל התקציבים.`, url: '/#month', tag: 'test' });
    return send(res, 200, r);
  }

  // ---- bank loans (Hapoalim's loans screen, read daily after a sync) ----
  if (p === '/api/loans' && m === 'GET') {
    const L = await import('../loans.js');
    const d = await L.getLoans(pool);
    return send(res, 200, d ? { ...d, loans: d.loans.map((l) => ({ ...l, left: L.paymentsLeft(l) })) } : { loans: [], total: 0, at: null });
  }
  mm = p.match(/^\/api\/loans\/(\d+)$/);
  if (mm && m === 'GET') { const L = await import('../loans.js'); return send(res, 200, await L.loanBySn(pool, mm[1])); }
  mm = p.match(/^\/api\/transactions\/(\d+)\/loan$/);
  if (mm && m === 'GET') { const L = await import('../loans.js'); return send(res, 200, { loan: await L.loanOfTx(pool, Number(mm[1])) }); }

  // ---- bills from email (ועד, council, electricity) ----
  if (p.startsWith('/api/bills') || /^\/api\/transactions\/\d+\/bills$/.test(p)) {
    const B = await import('../bills.js');
    const tm = p.match(/^\/api\/transactions\/(\d+)\/bills$/);
    if (tm && m === 'GET') return send(res, 200, { bills: await B.billsOfTx(pool, Number(tm[1])) });
    if (p === '/api/bills' && m === 'GET') return send(res, 200, await B.billsStatus(pool));
    if (p === '/api/bills/settings' && m === 'PUT') {
      const b = await readJson(req);
      const login = { user: String(b.user || '').trim().toLowerCase(), pass: String(b.pass || '').replace(/\s+/g, '') };
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(login.user)) return send(res, 400, { error: 'כתובת מייל לא תקינה' });
      if (login.pass.length < 8) return send(res, 400, { error: 'צריך את סיסמת האפליקציה (16 אותיות) מחשבון Google' });
      await B.testLogin(login);
      await B.saveLogin(pool, login);
      B.fetchBills(pool, { log: (x) => console.log(x) }).catch((e) => console.error('bills fetch:', e.message));
      return send(res, 200, { ok: true });
    }
    if (p === '/api/bills/settings' && m === 'DELETE') { await B.removeLogin(pool); return send(res, 200, { ok: true }); }
    if (p === '/api/bills/fetch' && m === 'POST') {
      const job = B.fetchBills(pool, { log: (x) => console.log(x) });
      const r = await Promise.race([job, new Promise((ok) => setTimeout(() => ok({ running: true }), 25000))]);
      job.catch(() => {});
      return send(res, 200, r);
    }
    const bm = p.match(/^\/api\/bills\/(\d+)(?:\/(pdf|page\/(\d+)|reread))?$/);
    if (bm) {
      const bill = (await pool.query('SELECT * FROM bills WHERE id=$1', [Number(bm[1])])).rows[0];
      if (!bill) return send(res, 404, { error: 'not found' });
      if (!bm[2] && m === 'GET') return send(res, 200, { bill: B.billView(bill) });
      if (bm[2] === 'reread' && m === 'POST') { await B.readBill(pool, bill.id); await B.linkBills(pool); return send(res, 200, { ok: true }); }
      if (m !== 'GET') return send(res, 405, { error: 'method' });
      const file = bm[2] === 'pdf' ? B.pdfFile(bill.id) : B.pageFile(bill.id, Number(bm[3]));
      const data = await fs.readFile(file).catch(() => null);
      if (!data) return send(res, 404, { error: 'not found' });
      return send(res, 200, data, bm[2] === 'pdf'
        ? { 'Content-Type': 'application/pdf', 'Content-Disposition': `inline; filename*=UTF-8''${encodeURIComponent(bill.filename || `bill-${bill.id}.pdf`)}`, 'Cache-Control': 'private, max-age=3600' }
        : { 'Content-Type': 'image/png', 'Cache-Control': 'private, max-age=86400' });
    }
  }

  return send(res, 404, { error: 'not found' });
}

async function classifyOne(id) {
  const { budgetFields, budgetContext } = await import('../classify.js');
  const row = (await pool.query('SELECT * FROM transactions WHERE id=$1', [id])).rows[0];
  const b = budgetFields(row, await budgetContext(pool));
  await pool.query('UPDATE transactions SET budget_amount=$2, budget_date=$3, is_estimate=$4 WHERE id=$1', [id, b.budget_amount, b.budget_date, b.is_estimate]);
}

async function addRule({ merchant, memo = null, account = null, categoryId, user, exclude = null }) {
  // a line with no shop name (Max sends some pending ones blank): a rule without a name or memo would match everything
  if (!String(merchant || '').trim() && !String(memo || '').trim()) return null;
  if (exclude) {
    const r = await pool.query(
      `INSERT INTO rules (priority, merchant_pattern, memo_pattern, account_number, category_id, exclude_reason, created_by) VALUES (10, $1, $2, $3, NULL, $4, $5) RETURNING id`,
      [merchant, memo, account, exclude, user.name]);
    return r.rows[0].id;
  }
  const existing = await pool.query(
    `SELECT id FROM rules WHERE created_by IS DISTINCT FROM 'seed' AND lower(merchant_pattern)=lower($1)
       AND memo_pattern IS NOT DISTINCT FROM $2 AND account_number IS NOT DISTINCT FROM $3`, [merchant, memo, account]);
  {
    // the default category (בזבוזים משתנים) needs no rule – unless another rule would send the shop elsewhere
    const { unknownCategoryId, ruleIsRedundant } = await import('../classify.js');
    const all = (await pool.query('SELECT * FROM rules')).rows;
    const probe = { id: existing.rows[0]?.id ?? -1, merchant_pattern: merchant, memo_pattern: memo, account_number: account, category_id: categoryId, exclude_reason: null };
    if (ruleIsRedundant(probe, all, await unknownCategoryId(pool))) {
      if (existing.rowCount) await pool.query('DELETE FROM rules WHERE id=$1', [existing.rows[0].id]);
      return 'default';
    }
  }
  if (existing.rowCount) {
    await pool.query('UPDATE rules SET category_id=$2, created_by=$3, exclude_reason=NULL WHERE id=$1', [existing.rows[0].id, categoryId, user.name]);
    return existing.rows[0].id;
  }
  const r = await pool.query(
    `INSERT INTO rules (priority, merchant_pattern, memo_pattern, account_number, category_id, created_by) VALUES (10, $1, $2, $3, $4, $5) RETURNING id`,
    [merchant, memo, account, categoryId, user.name]);
  return r.rows[0].id;
}

async function saveLabel(id, label) {
  const labels = await accountLabels(pool);
  if (label) labels[id] = label; else delete labels[id];
  await pool.query(`INSERT INTO app_meta (key, value) VALUES ('account_labels', $1) ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value`, [JSON.stringify(labels)]);
}

// One sync at a time from the app (the daemon and the app share a DB lock too)
const syncJob = { running: false };
function startSync(only) {
  if (syncJob.running) return;
  syncJob.running = true;
  syncAll(pool, { only, log: (...a) => console.log('[app sync]', ...a) })
    .catch((e) => console.error('app sync failed', e))
    .finally(() => { syncJob.running = false; });
}

// Hapoalim SMS pairing from the browser: the bank page stays open on the server
// while the family types the code in the app.
const pairings = new Map(); // id → { status, message, attempt, waiting }
function pairState(id) {
  const s = pairings.get(id);
  return s ? { status: s.status, message: s.message || null, attempt: s.attempt || 0 } : { status: 'idle' };
}
async function startPairing(cfg) {
  const s = { status: 'starting', message: null, attempt: 0, waiting: null };
  pairings.set(cfg.id, s);
  const lock = await pool.connect();
  try {
    const got = (await lock.query('SELECT pg_try_advisory_lock(7314201) AS ok')).rows[0].ok;
    if (!got) { s.status = 'failed'; s.message = 'סנכרון רץ עכשיו. נסו שוב בעוד כמה דקות.'; lock.release(); return; }
  } catch (e) { lock.release(); s.status = 'failed'; s.message = e.message; return; }
  (async () => {
    try {
      const r = await pairHapoalim(cfg, {
        log: (msg) => { console.log(`[pair ${cfg.id}]`, msg); if (s.status === 'starting') s.message = null; },
        askCode: (attempt) => new Promise((resolve) => {
          s.attempt = attempt; s.status = 'need_code'; s.waiting = resolve;
          // give up if nobody types a code in 5 minutes
          setTimeout(() => { if (s.waiting === resolve) { s.waiting = null; resolve(''); } }, 5 * 60 * 1000);
        }),
      });
      s.status = r.ok ? 'ok' : 'failed'; s.message = r.message;
    } catch (e) {
      s.status = 'failed'; s.message = e.message;
    } finally {
      await lock.query('SELECT pg_advisory_unlock(7314201)').catch(() => {});
      lock.release();
      if (s.status === 'ok') startSync(cfg.id);
    }
  })();
}

// Updating savings from Clal: one login after the other; each asks for its own SMS code in the app.
let savingsJob = null; // { status, label, attempt, message, waiting, results: [{ label, ok, message }] }
function savingsJobState() {
  const s = savingsJob;
  return s ? { id: s.id, ticket: s.ticket, status: s.status, label: s.label, attempt: s.attempt || 0, message: s.message || null, results: s.results, step: s.step, of: s.of } : { status: 'idle' };
}
function startSavingsJob(list) {
  const s = { id: Date.now(), ticket: crypto.randomBytes(18).toString('hex'), status: 'starting', label: null, attempt: 0, message: null, waiting: null, early: null, results: [], step: 0, of: list.length };
  savingsJob = s;
  (async () => {
    const { fetchClal, saveSnapshot } = await import('../clal.js');
    for (const login of list) {
      s.step++; s.label = login.label; s.status = 'starting'; s.attempt = 0; s.message = null; s.early = null;
      try {
        // never more than 8 minutes for one login – the page shows why instead of waiting forever
        let timer;
        const r = await Promise.race([fetchClal(login, {
          log: (msg) => console.log(`[clal ${login.id}]`, msg),
          progress: (text) => { if (s.status !== 'need_code') { s.status = 'details'; s.message = text; } },
          askCode: (attempt) => new Promise((resolve) => {
            // the phone already read it from the SMS (and sent it before Clal's page asked)
            if (attempt === 1 && s.early) { const c = s.early; s.early = null; s.attempt = attempt; s.status = 'checking'; resolve(c); return; }
            s.attempt = attempt; s.status = 'need_code'; s.waiting = resolve;
            setTimeout(() => { if (s.waiting === resolve) { s.waiting = null; resolve(''); } }, 5 * 60 * 1000);
          }),
        }), new Promise((resolve) => { timer = setTimeout(() => resolve({ ok: false, message: 'כלל לא סיימו לענות בזמן. נסו שוב.' }), 8 * 60 * 1000); })]);
        clearTimeout(timer);
        s.message = null;
        if (r.ok) {
          s.status = 'saving';
          const { items } = await saveSnapshot(pool, login.id, r.raw);
          s.results.push({ label: login.label, ok: true, message: items.length ? `${items.length} מוצרים עודכנו` : 'לא נמצאו חסכונות' });
        } else s.results.push({ label: login.label, ok: false, message: r.message });
      } catch (e) {
        s.results.push({ label: login.label, ok: false, message: e.message });
      }
    }
    s.status = s.results.every((x) => x.ok) ? 'ok' : 'failed';
    s.message = s.results.filter((x) => !x.ok).map((x) => `${x.label}: ${x.message}`).join(' · ') || null;
  })().catch((e) => { s.status = 'failed'; s.message = e.message; });
}

/** A code for the running update – typed in the app, or read from the SMS by the Android app (with job/step). */
function submitSavingsCode(b) {
  const code = String(b.code || '').replace(/\D/g, '');
  if (!code) return { error: 'הקלידו את הקוד מה־SMS' };
  const s = savingsJob;
  if (b.step && s && Number(b.step) !== s.step) return { ...savingsJobState(), stale: true };
  if (!s?.waiting) {
    // read from the SMS before Clal's page asked for it: kept for this step
    if (s && ['starting', 'checking'].includes(s.status) && b.step) { s.early = code; return savingsJobState(); }
    return { error: 'כלל עוד לא ביקשו קוד' };
  }
  s.status = 'checking'; s.waiting(code); s.waiting = null;
  return savingsJobState();
}
/** The Android app, by the running update's ticket (no session): its progress, and the codes it reads */
function savingsTicketOk(t) {
  const s = savingsJob;
  if (!s || !t || ['ok', 'failed'].includes(s.status) && Date.now() - s.id > 15 * 60 * 1000) return false;
  const a = Buffer.from(String(t)); const b = Buffer.from(s.ticket);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

// First run: the family opens the site and creates the first user with the setup code
// that the install wizard gave them (SETUP_CODE in .env).
async function setupNeeded() {
  return (await pool.query('SELECT count(*)::int AS n FROM users')).rows[0].n === 0;
}
function codeMatches(code) {
  const want = String(process.env.SETUP_CODE || '').trim().toUpperCase();
  const got = String(code || '').trim().toUpperCase().replace(/\s+/g, '');
  if (!want || got.length !== want.length) return false;
  return crypto.timingSafeEqual(Buffer.from(got), Buffer.from(want));
}

// ---- routing -------------------------------------------------------------
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://local');
  const ip = (req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
  // a request that took long goes to the log – to see what is slow on the real server
  if (url.pathname.startsWith('/api/')) {
    const t0 = Date.now();
    res.on('finish', () => { const ms = Date.now() - t0; if (ms > 500) console.log(`slow ${ms}ms ${req.method} ${url.pathname}${url.search.replace(/[?&](q|query)=[^&]*/g, '')}`); });
  }
  try {
    if (url.pathname === '/healthz') return send(res, 200, 'ok');

    // The install wizard (another site) checks whether this server is up yet.
    if (url.pathname === '/api/setup' && req.method === 'GET') {
      return send(res, 200, { ready: true, needed: await setupNeeded(), withCode: Boolean(process.env.SETUP_CODE) }, { 'Access-Control-Allow-Origin': '*' });
    }
    if (url.pathname === '/api/setup' && req.method === 'POST') {
      if (tooManyFails(ip)) return send(res, 429, { error: 'יותר מדי ניסיונות. נסו שוב בעוד רבע שעה.' });
      if (req.headers['sec-fetch-site'] && req.headers['sec-fetch-site'] !== 'same-origin') return send(res, 403, { error: 'forbidden' });
      if (!(await setupNeeded())) return send(res, 400, { error: 'ההגדרה הראשונית כבר בוצעה. היכנסו עם השם והסיסמה.' });
      const b = await readJson(req);
      if (!codeMatches(b.code)) {
        const f = fails.get(ip) || { count: 0, at: 0 };
        fails.set(ip, { count: f.count + 1, at: Date.now() });
        return send(res, 401, { error: 'הקוד האישי לא נכון' });
      }
      const name = String(b.name || '').trim().slice(0, 30);
      const pw = String(b.password || '');
      if (!name) return send(res, 400, { error: 'צריך שם' });
      if (pw.length < 8) return send(res, 400, { error: 'סיסמה של 8 תווים לפחות' });
      const u = (await pool.query('INSERT INTO users (name, password_hash) VALUES ($1, $2) RETURNING id, name', [name, await hashPassword(pw)])).rows[0];
      const s = await createSession(pool, u.id);
      return send(res, 200, { user: u }, {
        'Set-Cookie': `${COOKIE}=${s.token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${s.maxAge}`,
      });
    }

    if (url.pathname === '/api/login' && req.method === 'POST') {
      if (tooManyFails(ip)) return send(res, 429, { error: 'יותר מדי ניסיונות. נסו שוב בעוד רבע שעה.' });
      const { name, password } = await readJson(req);
      const u = (await pool.query('SELECT * FROM users WHERE lower(name)=lower($1)', [String(name || '').trim()])).rows[0];
      if (!u || !(await verifyPassword(String(password || ''), u.password_hash))) {
        const f = fails.get(ip) || { count: 0, at: 0 };
        fails.set(ip, { count: f.count + 1, at: Date.now() });
        return send(res, 401, { error: 'שם או סיסמה שגויים' });
      }
      fails.delete(ip);
      const s = await createSession(pool, u.id);
      return send(res, 200, { user: { id: u.id, name: u.name } }, {
        'Set-Cookie': `${COOKIE}=${s.token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${s.maxAge}`,
      });
    }

    if (url.pathname === '/.well-known/assetlinks.json') {
      return send(res, 200, [{ relation: ['delegate_permission/common.handle_all_urls'],
        target: { namespace: 'android_app', package_name: ANDROID_PACKAGE, sha256_cert_fingerprints: [ANDROID_CERT] } }]);
    }
    if (url.pathname.startsWith('/api/funds/ticket')) {
      if (!savingsTicketOk(req.headers['x-otp-ticket'])) return send(res, 401, { error: 'no such update' });
      const st = savingsJobState();
      const mine = { status: st.status, step: st.step, of: st.of, label: st.label, attempt: st.attempt, message: st.status === 'details' ? st.message : null };
      if (url.pathname === '/api/funds/ticket' && req.method === 'GET') return send(res, 200, mine, { 'Cache-Control': 'no-store' });
      if (url.pathname === '/api/funds/ticket/code' && req.method === 'POST') {
        const r = submitSavingsCode({ ...(await readJson(req)), step: Number(url.searchParams.get('step')) || undefined });
        return send(res, r.error ? 400 : 200, r.error ? r : { ...mine, ...{ status: savingsJobState().status }, stale: r.stale || false });
      }
      return send(res, 404, { error: 'not found' });
    }
    if (url.pathname === '/api/widget' && req.method === 'GET') {
      const t = req.headers['x-widget-token'] || url.searchParams.get('t') || '';
      const row = t && (await pool.query('UPDATE widget_tokens SET last_used=now() WHERE token_hash=$1 RETURNING user_id', [sha256(t)])).rows[0];
      if (!row) return send(res, 401, { error: 'widget not connected' });
      return send(res, 200, await widgetData(), { 'Cache-Control': 'no-store' });
    }

    if (url.pathname.startsWith('/api/')) {
      const token = parseCookies(req.headers.cookie)[COOKIE];
      if (url.pathname === '/api/logout' && req.method === 'POST') {
        await deleteSession(pool, token);
        return send(res, 200, { ok: true }, { 'Set-Cookie': `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0` });
      }
      const user = await userFromToken(pool, token);
      if (!user) return send(res, 401, { error: 'login required' });
      // Basic CSRF guard for state-changing calls: must come from our own page.
      if (req.method !== 'GET' && req.headers['sec-fetch-site'] && req.headers['sec-fetch-site'] !== 'same-origin') {
        return send(res, 403, { error: 'forbidden' });
      }
      return await api(req, res, url, user);
    }

    if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'method not allowed');
    return await serveStatic(req, res, url.pathname);
  } catch (e) {
    console.error(e);
    send(res, e.status || 500, { error: e.status ? e.message : 'server error' });
  }
});

server.listen(PORT, HOST, () => console.log(`family-budget web on http://${HOST}:${PORT}`));
for (const sig of ['SIGTERM', 'SIGINT']) process.on(sig, () => { server.close(); pool.end().finally(() => process.exit(0)); });

// Extra fields the card company sent (shown under "פרטים נוספים"). Only short, readable values.
// Hebrew labels for the fields the banks / card companies send. Anything not listed is hidden
// (technical codes), unless its value is Hebrew text.
const LABELS = {
  merchantname: 'שם בית העסק', merchantcommercialname: 'שם מסחרי', merchant: null,
  address: 'כתובת בית העסק', merchantaddress: 'כתובת בית העסק', city: 'עיר',
  merchantphone: 'טלפון בית העסק', merchantphoneno: 'טלפון בית העסק', phone: 'טלפון',
  categoryname: 'ענף', branchcodedesc: 'ענף', sectorname: 'ענף',
  purchasedate: 'תאריך רכישה', trnpurchasedate: 'תאריך רכישה', purchasetime: 'שעת רכישה',
  paymentdate: 'תאריך חיוב', debcrddate: 'תאריך חיוב', processingdate: 'תאריך עיבוד', valuedate: 'תאריך ערך', eventdate: 'תאריך',
  originalamount: 'סכום העסקה', amount: 'סכום העסקה', trnamt: 'סכום העסקה', amountils: 'סכום בשקלים',
  actualpaymentamount: 'סכום לחיוב', amtbeforeconvandindex: 'סכום לפני המרה', amountleft: 'יתרה לתשלום',
  eventamount: 'סכום', currentbalance: 'יתרה בחשבון אחרי הפעולה',
  originalcurrency: 'מטבע', trncurrencysymbol: 'מטבע',
  plan: null, planname: 'סוג עסקה', trntypename: 'סוג עסקה', transtypecommentdetails: 'הערות',
  comments: 'הערות', comment: 'הערות', memo: 'הערות',
  numofpayments: 'מספר תשלומים', totalpayments: 'מספר תשלומים', curpaymentnum: 'תשלום מספר', paymentnumber: 'תשלום מספר',
  shortcardnumber: 'כרטיס', cardlast4digits: 'כרטיס', username: 'בעל הכרטיס', cardholdername: 'בעל הכרטיס',
  authorizationnumber: 'מספר אישור', refnbr: 'אסמכתא', referencenumber: 'אסמכתא', voucher: 'אסמכתא',
  activitydescription: 'תיאור הפעולה', partyname: 'שם הצד השני', partyheadline: 'פרטי הצד השני',
  messageheadline: 'כותרת', messagedetail: 'פרטים', beneficiaryname: 'שם המוטב',
  contrabanknumber: 'בנק של הצד השני', contrabranchnumber: 'סניף של הצד השני', contraaccountnumber: 'חשבון של הצד השני',
};
const CURRENCY = { ILS: '₪ שקל', USD: '$ דולר', EUR: '€ אירו', GBP: '£ ליש"ט' };

function fmtValue(label, s) {
  if (label === 'מטבע') return CURRENCY[s] || (/^\d+$/.test(s) ? null : s);
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/);
  if (m) return `${+m[3]}.${+m[2]}.${m[1]}${m[4] && `${m[4]}:${m[5]}` !== '00:00' ? ` ${m[4]}:${m[5]}` : ''}`;
  return s;
}

function rawDetails(raw, prefix = '', out = [], seen = new Set()) {
  if (!raw || typeof raw !== 'object' || out.length >= 30) return out;
  for (const [k, v] of Object.entries(raw)) {
    if (v === null || v === '' || typeof v === 'boolean' || v === 0) continue;
    if (typeof v === 'object') { if (!Array.isArray(v)) rawDetails(v, k, out, seen); continue; }
    const s = String(v).trim();
    if (!s || s.length > 80) continue;
    const key = k.toLowerCase();
    let label = LABELS[key];
    if (label === undefined) label = /[֐-׿]/.test(s) && !/date|time/i.test(k) ? 'פרט נוסף' : null;
    if (!label) continue;
    let val = fmtValue(label, s);
    if (label === 'כרטיס') val = `•••• ${val}`;
    // the same amount / name is often sent under several fields – show it once
    const same = (x) => x.replace(/["'\s]/g, '');
    if (!val || seen.has(`${label}|${val}`) || (label !== 'פרט נוסף' && out.some(([l]) => l === label))) continue;
    if (AMOUNTS.has(label) && out.some(([l, x]) => AMOUNTS.has(l) && Number(x) === Number(val))) continue;
    if (NAMES.has(label) && out.some(([l, x]) => NAMES.has(l) && same(x) === same(val))) continue;
    seen.add(`${label}|${val}`);
    out.push([label, val]);
  }
  if (prefix) return out;
  return out.sort((a, b) => order(a[0]) - order(b[0]))
    .map(([l, v]) => [l, AMOUNTS.has(l) && /^-?[\d.]+$/.test(v) ? `₪${Number(v).toLocaleString('he-IL', { maximumFractionDigits: 2 })}` : v]);
}
const AMOUNTS = new Set(['סכום העסקה', 'סכום בשקלים', 'סכום לחיוב', 'סכום לפני המרה', 'יתרה לתשלום', 'סכום']);
const NAMES = new Set(['שם בית העסק', 'שם מסחרי']);
const ORDER = ['שם בית העסק', 'שם מסחרי', 'ענף', 'תיאור הפעולה', 'הערות', 'סוג עסקה', 'תאריך רכישה', 'שעת רכישה', 'תאריך חיוב',
  'סכום העסקה', 'סכום לחיוב', 'מטבע', 'מספר תשלומים', 'תשלום מספר', 'יתרה לתשלום', 'כרטיס', 'בעל הכרטיס'];
const order = (l) => { const i = ORDER.indexOf(l); return i < 0 ? 99 : i; };

async function accountNames(pool) {
  const v = (await pool.query(`SELECT value FROM app_meta WHERE key='account_names'`)).rows[0]?.value;
  try { return JSON.parse(v || '{}') || {}; } catch { return {}; }
}
