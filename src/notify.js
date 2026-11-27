import { monthSummary, formatSummaryLine, findInSummary } from './budget.js';
import { sendToAll } from './push.js';

const n = (x) => Math.round(Number(x)).toLocaleString('he-IL');
const MAX_SINGLE = 4; // more new lines than this in one sync → one combined notification

function summaryLines(summary) {
  return summary
    .filter((r) => r.budget !== null || (Number(r.spent) !== 0 && !r.is_fallback))
    .map(formatSummaryLine);
}

/** Build the notification for one new expense (exported for tests). */
export function buildExpenseMessage(row, summary) {
  const { top: cat, child } = findInSummary(summary, row.category_id);
  const amount = `‏${n(row.budget_amount)} ₪${row.is_estimate ? ' (משוער)' : ''}`;
  const lines = summaryLines(summary);
  if (!cat || cat.is_fallback) {
    return {
      title: 'הוצאה חדשה – לאיזו קטגוריה?',
      body: [`${row.description} ${amount} · לחצו לבחירת קטגוריה`, ...lines].join('\n'),
      url: `/#tx/${row.id}`,
      tag: `tx-${row.id}`,
    };
  }
  const status = cat.budget === null ? `הוצאו החודש ${n(cat.spent)}` : `נוצלו ${n(cat.spent)} מתוך ${n(cat.budget)}`;
  const where = child ? ` (${child.name})` : '';
  return {
    title: `${cat.icon ? `${cat.icon} ` : ''}הוצאה חדשה ב${cat.name}${where}`,
    body: [`${row.description} ${amount} · ${status}`, ...lines.filter((l) => !l.startsWith(`${cat.name}:`))].join('\n'),
    url: `/#tx/${row.id}`,
    tag: `tx-${row.id}`,
  };
}

/**
 * Notify about lines that appeared since the last time. The first run only sets
 * a baseline (so you don't get hundreds of notifications for old history).
 */
/**
 * Test notification that looks exactly like a real one: the latest real expense in a category
 * with a budget (not a fixed payment), shown against this month's numbers.
 */
export async function buildSampleMessage(pool) {
  const { rows } = await pool.query(
    `SELECT t.* FROM transactions t
       JOIN categories c ON c.id = t.category_id
       LEFT JOIN categories pc ON pc.id = c.parent_id
      WHERE NOT t.excluded AND t.budget_amount > 0 AND NOT c.is_fallback
        AND COALESCE(pc.name, c.name) <> 'לקבועים'
        AND COALESCE(pc.monthly_budget, c.monthly_budget) IS NOT NULL
      ORDER BY t.txn_date DESC, t.id DESC LIMIT 1`);
  const row = rows[0];
  if (!row) return null;
  const msg = buildExpenseMessage(row, await monthSummary(pool, row.budget_date || new Date()));
  return { ...msg, title: `🧪 דוגמה · ${msg.title}`, tag: 'test' };
}

export async function notifyNew(pool, { send = sendToAll, log = console.log } = {}) {
  const base = await pool.query(`SELECT value FROM app_meta WHERE key='notify_baseline'`);
  if (!base.rowCount) {
    await pool.query('UPDATE transactions SET notified_at = now() WHERE notified_at IS NULL');
    await pool.query(`INSERT INTO app_meta (key, value) VALUES ('notify_baseline', now()::text) ON CONFLICT (key) DO NOTHING`);
    log('Notifications: baseline set, existing lines will not be notified.');
    return { sent: 0, baseline: true };
  }
  const { rows } = await pool.query(
    `SELECT * FROM transactions WHERE notified_at IS NULL ORDER BY txn_date, id`,
  );
  const fresh = rows.filter((r) => !r.excluded && Number(r.budget_amount) > 0 &&
    new Date(r.txn_date) >= new Date(Date.now() - 10 * 24 * 3600 * 1000));
  const ids = rows.map((r) => r.id);
  if (!fresh.length) {
    if (ids.length) await pool.query('UPDATE transactions SET notified_at = now() WHERE id = ANY($1::bigint[])', [ids]);
    return { sent: 0 };
  }
  // Each expense is shown against the month it counts in (with charge-date months,
  // a purchase today usually belongs to next month's bill).
  const summaries = new Map();
  const summaryFor = async (d) => {
    const key = new Date(d).toLocaleDateString('sv-SE', { timeZone: 'Asia/Jerusalem' }).slice(0, 7);
    if (!summaries.has(key)) summaries.set(key, await monthSummary(pool, d));
    return summaries.get(key);
  };
  const summary = await summaryFor(fresh.at(-1).budget_date || new Date());
  let sent = 0;
  if (fresh.length <= MAX_SINGLE) {
    for (const r of fresh) sent += (await send(pool, buildExpenseMessage(r, await summaryFor(r.budget_date || new Date())))).sent;
  } else {
    const total = fresh.reduce((s, r) => s + Number(r.budget_amount), 0);
    const unknown = fresh.filter((r) => findInSummary(summary, r.category_id).top?.is_fallback).length;
    sent += (await send(pool, {
      title: `${fresh.length} הוצאות חדשות · ‏${n(total)} ₪`,
      body: [unknown ? `${unknown} מהן מחכות לבחירת קטגוריה` : null, ...summaryLines(summary)].filter(Boolean).join('\n'),
      url: unknown ? '/#other' : '/#month',
      tag: 'batch',
    })).sent;
  }
  await pool.query('UPDATE transactions SET notified_at = now() WHERE id = ANY($1::bigint[])', [ids]);
  log(`Notifications: ${fresh.length} new expense(s), ${sent} push message(s) delivered`);
  return { sent };
}

/** One notification per failing login per day. */
export async function notifyFailures(pool, results, { send = sendToAll } = {}) {
  const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Jerusalem' });
  for (const r of results.filter((x) => !x.success)) {
    // A one-off timeout fixes itself on the next try: only bother you if it keeps failing
    // (no success for 12 hours) or if you need to do something (SMS code, password).
    const transient = !r.hint && /timeout|GENERIC/i.test(`${r.errorType} ${r.errorMessage}`) && r.errorType !== 'INVALID_PASSWORD';
    if (transient) {
      const ok = (await pool.query(
        `SELECT 1 FROM sync_runs WHERE provider=$1 AND success AND started_at > now() - interval '12 hours' LIMIT 1`, [r.provider.id])).rowCount;
      if (ok) continue;
    }
    const key = `fail_notified:${r.provider.id}:${today}`;
    const ins = await pool.query(`INSERT INTO app_meta (key, value) VALUES ($1, 'x') ON CONFLICT (key) DO NOTHING`, [key]);
    if (!ins.rowCount) continue;
    const sms = Boolean(r.hint);
    await send(pool, {
      title: `הסנכרון של ${r.provider.label} נכשל`,
      body: sms
        ? 'הבנק מבקש שוב קוד SMS. בשרת: sudo docker compose run --rm worker node src/cli/pair.js ' + r.provider.id
        : `${r.errorType}${r.errorMessage ? ` – ${r.errorMessage}`.slice(0, 120) : ''}. ננסה שוב בסנכרון הבא.`,
      url: '/#status',
      tag: `fail-${r.provider.id}`,
    });
  }
}

/** Alert when a fixed payment left with a different amount than expected (once per item, month and amount). */
export async function notifyFixedChanges(pool, opts = {}) {
  let { send = sendToAll } = opts;
  const { log = console.log } = opts;
  const { fixedStatus } = await import('./fixed.js');
  const now = new Date();
  const months = [now, new Date(now.getTime() - 20 * 864e5)];
  // First run: remember what's already there without sending (no burst of old alerts).
  const first = (await pool.query(`INSERT INTO app_meta (key, value) VALUES ('fixed_alert_baseline', now()::text) ON CONFLICT (key) DO NOTHING`)).rowCount > 0;
  if (first && !opts.forceSend) send = async () => ({ sent: 0 });
  let sent = 0;
  for (const m of months) {
    for (const it of await fixedStatus(pool, m)) {
      if (it.status !== 'paid' || !it.big) continue;
      const key = `fixed_alert:${it.id}:${m.toISOString().slice(0, 7)}:${it.paid}`;
      const ins = await pool.query(`INSERT INTO app_meta (key, value) VALUES ($1, 'x') ON CONFLICT (key) DO NOTHING`, [key]);
      if (!ins.rowCount) continue;
      const more = it.diff > 0;
      sent += (await send(pool, {
        title: `${more ? '📈' : '📉'} ${it.name}: ${more ? 'יותר' : 'פחות'} מהרגיל`,
        body: `ירד ‏${n(it.paid)} ₪ במקום ‏${n(it.expected)} ₪ (${more ? '+' : '−'}${n(Math.abs(it.diff))} ₪)`,
        url: it.lines[0] ? `/#tx/${it.lines[0]}` : '/#home',
        tag: `fixed-${it.id}`,
      })).sent;
    }
  }
  if (sent) log(`Fixed-payment alerts sent: ${sent}`);
}
