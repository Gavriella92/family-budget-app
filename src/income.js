import { BANK_SQL_RE } from './providers.js';
// Income per month, and income vs. expenses.
const MONTH = `date_trunc('month', ($1::timestamptz) AT TIME ZONE 'Asia/Jerusalem') AT TIME ZONE 'Asia/Jerusalem'`;

/** Most common arrival day per income source, from the last ~4 months */
export async function learnedIncomeDays(pool) {
  const { rows } = await pool.query(
    `SELECT income_source_id AS id,
            mode() WITHIN GROUP (ORDER BY extract(day FROM txn_date AT TIME ZONE 'Asia/Jerusalem'))::int AS day
       FROM transactions WHERE income_source_id IS NOT NULL AND exclude_reason = 'income' AND txn_date > now() - interval '130 days'
      GROUP BY 1`);
  return new Map(rows.map((r) => [r.id, r.day]));
}

export async function monthIncome(pool, when = new Date()) {
  const { rows: sources } = await pool.query(
    `SELECT s.id, s.name, s.icon, s.expected_amount AS expected, s.expected_day, s.patterns, s.sort_order,
            COALESCE(SUM(t.charged_amount), 0)::numeric(12,2) AS actual, COUNT(t.id)::int AS lines
       FROM income_sources s
       LEFT JOIN transactions t ON t.income_source_id = s.id AND t.excluded AND t.exclude_reason = 'income'
        AND t.budget_date >= ${MONTH} AND t.budget_date < ${MONTH} + interval '1 month'
      GROUP BY s.id ORDER BY s.sort_order, s.id`, [when]);
  const other = (await pool.query(
    `SELECT COALESCE(SUM(charged_amount), 0)::numeric(12,2) AS actual, COUNT(*)::int AS lines
       FROM transactions WHERE excluded AND exclude_reason = 'income' AND income_source_id IS NULL
        AND budget_date >= ${MONTH} AND budget_date < ${MONTH} + interval '1 month'`, [when])).rows[0];
  const expenses = (await pool.query(
    `SELECT COALESCE(SUM(budget_amount), 0)::numeric(12,2) AS spent FROM transactions
      WHERE NOT excluded AND budget_date >= ${MONTH} AND budget_date < ${MONTH} + interval '1 month'`, [when])).rows[0].spent;
  const usual = await learnedIncomeDays(pool);
  const shiftRaw = (await pool.query(`SELECT value FROM app_meta WHERE key='income_shift_day'`)).rows[0]?.value;
  const shift = shiftRaw === undefined ? 25 : Number(shiftRaw);
  const ymStr = new Date(when).toLocaleDateString('sv-SE', { timeZone: 'Asia/Jerusalem' }).slice(0, 7);
  const expectedDate = (day) => {
    if (!day) return null;
    let [y, m] = ymStr.split('-').map(Number);
    if (shift && day >= shift) { m -= 1; if (m === 0) { m = 12; y -= 1; } } // late-month salary belongs to the next month
    const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
    return `${y}-${String(m).padStart(2, '0')}-${String(Math.min(day, last)).padStart(2, '0')}`;
  };
  for (const src of sources) {
    src.learned_day = usual.get(src.id) ?? null;
    src.usual_day = src.expected_day ?? src.learned_day;
    src.expected_date = expectedDate(src.usual_day);
  }
  await markSeenInBalance(pool, sources);
  const total = sources.reduce((s, r) => s + Number(r.actual), 0) + Number(other.actual);
  const expected = sources.reduce((s, r) => s + Number(r.expected || 0), 0);
  return {
    sources,
    other,
    total: Math.round(total * 100) / 100,
    expected,
    expenses: Number(expenses),
    balance: Math.round((total - Number(expenses)) * 100) / 100,
  };
}

/**
 * An expected income with no line yet, but the bank balance already jumped by about its amount
 * around its day (the bank counts a "ממתין לביצוע" salary before listing it) → it has arrived.
 * A jump stops counting once an income line of about the same amount shows up.
 */
async function markSeenInBalance(pool, sources) {
  const waiting = sources.filter((s) => !s.lines && Number(s.expected) > 0 && s.expected_date);
  if (!waiting.length) return;
  let jumps = [];
  try { jumps = JSON.parse((await pool.query(`SELECT value FROM app_meta WHERE key='balance_jumps'`)).rows[0]?.value || '[]'); } catch { return; }
  if (!jumps.length) return;
  const DAY = 864e5;
  const used = new Set();
  for (const s of waiting) {
    const exp = Number(s.expected);
    const due = new Date(`${s.expected_date}T12:00:00+02:00`).getTime();
    for (const [i, j] of jumps.entries()) {
      const at = new Date(j.at).getTime();
      if (used.has(i) || at < due - 3 * DAY || at > due + 10 * DAY) continue;
      if (Math.abs(j.amount - exp) > exp * 0.1) continue;
      const tol = Math.max(5, j.amount * 0.02);
      const listed = (await pool.query(
        `SELECT 1 FROM transactions WHERE exclude_reason = 'income' AND abs(charged_amount - $1) <= $2
            AND txn_date >= $3::timestamptz - interval '3 days' LIMIT 1`, [j.amount, tol, j.at])).rowCount;
      if (listed) { used.add(i); continue; }
      used.add(i);
      s.seen_in_balance = { amount: j.amount, at: j.at };
      break;
    }
  }
}

/**
 * Savings: income minus expenses for the last N months, what can be moved aside now,
 * and the bank balance with the card charges that haven't left the account yet.
 */
export async function savingsOverview(pool, { months = 6, now = new Date(), openMonth } = {}) {
  const ym = (d) => d.toLocaleDateString('sv-SE', { timeZone: 'Asia/Jerusalem' }).slice(0, 7);
  const cur = openMonth || ym(now);
  const list = [];
  for (let i = months - 1; i >= 0; i--) {
    const [y, m] = cur.split('-').map(Number);
    const d = new Date(Date.UTC(y, m - 1 - i, 15, 10));
    const inc = await monthIncome(pool, d);
    list.push({ month: ym(d), income: inc.total, expenses: inc.expenses, saved: inc.balance, current: i === 0 });
  }
  // only months that have data count towards the total
  const withData = list.filter((x) => x.income || x.expenses);
  const closed = withData.filter((x) => !x.current);
  const lastClosed = closed.at(-1) || null;

  const bank = (await pool.query(
    `SELECT provider, account_number, balance, updated_at FROM account_balances WHERE provider ~ '${BANK_SQL_RE}' ORDER BY provider, account_number`)).rows
    .map((r) => ({ ...r, balance: Number(r.balance) }));
  // Card purchases that haven't been charged to the bank yet (pending, or charge date still ahead)
  const upcoming = (await pool.query(
    `SELECT COALESCE(SUM(budget_amount), 0)::numeric(12,2) AS amount, min(processed_date) FILTER (WHERE processed_date > now()) AS next_date
       FROM transactions
      WHERE provider !~ '${BANK_SQL_RE}' AND NOT excluded
        AND (status = 'pending' OR processed_date > now())`)).rows[0];
  const bankTotal = bank.reduce((s, r) => s + r.balance, 0);
  return {
    months: list,
    total: Math.round(closed.reduce((s, x) => s + x.saved, 0) * 100) / 100,
    lastClosed,
    bank,
    bankTotal,
    upcomingCards: Number(upcoming.amount),
    nextCardCharge: upcoming.next_date,
    afterCards: Math.round((bankTotal - Number(upcoming.amount)) * 100) / 100,
  };
}
