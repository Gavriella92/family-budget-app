// Each category against the months before it: the last six months' totals, their average, and
// the average "by this point of the month" – so the middle of a month isn't compared to whole months.
import { budgetContext, topBillingDay } from './classify.js';

const TZ = 'Asia/Jerusalem';
const r2 = (x) => Math.round(Number(x) * 100) / 100;
const shift = (mo, n) => { const [y, m] = mo.split('-').map(Number); const d = new Date(Date.UTC(y, m - 1 + n, 1)); return d.toISOString().slice(0, 7); };
// midnight in Israel of a given date (2–3 hours before midnight UTC)
const ilMidnight = (y, m, d) => { const guess = new Date(Date.UTC(y, m - 1, d, 0, 0)); const off = Number(guess.toLocaleString('en-US', { timeZone: TZ, hour: 'numeric', hourCycle: 'h23' })); return new Date(guess.getTime() - off * 3600e3); };

/** Where a budget month's purchases start: the 1st, or (by charge date) the day the month before's bill closed */
function periodStart(mo, mode, day) {
  const [y, m] = mo.split('-').map(Number);
  if (mode !== 'charge' || !day) return ilMidnight(y, m, 1);
  const p = shift(mo, -1).split('-').map(Number);
  return ilMidnight(p[0], p[1], day);
}

export async function categoryHistory(pool, month, { months = 6, now = new Date() } = {}) {
  const ctx = await budgetContext(pool);
  const day = topBillingDay(ctx.billingDay);
  const start = periodStart(month, ctx.mode, day);
  const end = periodStart(shift(month, 1), ctx.mode, day);
  // how far into the shown month we are (a past month: all of it)
  const frac = Math.min(1, Math.max(0, (now - start) / (end - start)));

  // the months before – but not the very first month of data, which is only partly there
  const first = (await pool.query(`SELECT to_char(min(budget_date) AT TIME ZONE '${TZ}', 'YYYY-MM') AS m FROM transactions WHERE budget_date IS NOT NULL`)).rows[0]?.m;
  const prev = [];
  for (let i = months; i >= 1; i--) {
    const mo = shift(month, -i);
    // complete months only: not the first one, and not one that's still running
    if (first && mo > first && periodStart(shift(mo, 1), ctx.mode, day) <= now) prev.push(mo);
  }
  if (!prev.length) return { frac, months: [], cats: {} };
  const cuts = prev.map((mo) => { const s = periodStart(mo, ctx.mode, day); const e = periodStart(shift(mo, 1), ctx.mode, day); return [mo, new Date(s.getTime() + frac * (e - s)).toISOString()]; });

  const { rows } = await pool.query(
    `WITH cut(mo, at) AS (SELECT * FROM unnest($1::text[], $2::timestamptz[]))
     SELECT t.category_id AS leaf, COALESCE(c.parent_id, c.id) AS top, cut.mo,
            SUM(t.budget_amount)::float AS total,
            COALESCE(SUM(t.budget_amount) FILTER (WHERE t.txn_date < cut.at), 0)::float AS to_date
       FROM transactions t
       JOIN categories c ON c.id = t.category_id
       JOIN cut ON cut.mo = to_char(t.budget_date AT TIME ZONE '${TZ}', 'YYYY-MM')
      WHERE NOT t.excluded AND t.budget_amount IS NOT NULL
      GROUP BY 1, 2, 3`, [cuts.map((c) => c[0]), cuts.map((c) => c[1])]);

  const cats = {};
  const add = (id, mo, total, toDate) => {
    const c = (cats[id] ||= Object.fromEntries(prev.map((m) => [m, { total: 0, toDate: 0 }])));
    c[mo].total += total; c[mo].toDate += toDate;
  };
  for (const r of rows) {
    add(r.top, r.mo, r.total, r.to_date);
    if (r.leaf !== r.top) add(r.leaf, r.mo, r.total, r.to_date);
  }
  const out = {};
  for (const [id, byMonth] of Object.entries(cats)) {
    const list = prev.map((mo) => ({ month: mo, spent: r2(byMonth[mo].total) }));
    out[id] = {
      months: list,
      avg: r2(list.reduce((a, x) => a + x.spent, 0) / list.length),
      avgToDate: r2(prev.reduce((a, mo) => a + byMonth[mo].toDate, 0) / prev.length),
    };
  }
  return { frac: r2(frac), months: prev, cats: out };
}
