// Rebuild the "צפוי להישאר" change log of a month from a past date, day by day: each day the
// forecast is computed with only the lines (and fixed payments) the app knew by then.
// Today's budgets, expected amounts and categories are used throughout – changes to those in the
// past can't be recovered. Replaces the month's existing log.
// Usage (in the container): node src/cli/backfill-forecast-log.js [YYYY-MM] [--from YYYY-MM-DD]
process.noDeprecation = true; // the forecast queries run side by side on one connection here – fine for a one-off
import { createPool } from '../db.js';
import { budgetContext, openMonth } from '../classify.js';
import { monthForecast } from '../fixed.js';
import { forecastParts, explainPart } from '../forecastLog.js';

const pool = createPool();
const ctx = await budgetContext(pool);
const om = openMonth(ctx);
const args = process.argv.slice(2);
const M = args.find((a) => /^\d{4}-\d{2}$/.test(a)) || om;
const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Jerusalem' });
const fromArg = args[args.indexOf('--from') + 1];
const from = args.includes('--from') && /^\d{4}-\d{2}-\d{2}$/.test(fromArg) ? fromArg : `${today.slice(0, 7)}-01`;
const when = new Date(`${M}-15T12:00:00+02:00`);
const r2 = (x) => Math.round(Number(x) * 100) / 100;

// the end of every day from `from` to yesterday, then now
const points = [];
for (let d = new Date(`${from}T12:00:00+02:00`); d.toLocaleDateString('sv-SE', { timeZone: 'Asia/Jerusalem' }) < today; d = new Date(d.getTime() + 864e5)) {
  points.push(new Date(`${d.toLocaleDateString('sv-SE', { timeZone: 'Asia/Jerusalem' })}T23:59:59+02:00`));
}
points.push(new Date());

async function snapshotAt(at) {
  const c = await pool.connect();
  try {
    await c.query('BEGIN');
    // the same table names, holding only what existed then (temporary tables come first in the search path)
    await c.query('CREATE TEMP TABLE transactions ON COMMIT DROP AS SELECT * FROM public.transactions WHERE first_seen_at <= $1', [at]);
    await c.query('CREATE TEMP TABLE fixed_items ON COMMIT DROP AS SELECT * FROM public.fixed_items WHERE created_at <= $1', [at]);
    await c.query('CREATE TEMP TABLE app_meta ON COMMIT DROP AS SELECT * FROM public.app_meta');
    const jumps = (await c.query(`SELECT value FROM app_meta WHERE key='balance_jumps'`)).rows[0]?.value;
    if (jumps) {
      let list = [];
      try { list = JSON.parse(jumps).filter((j) => new Date(j.at) <= at); } catch { /* ignore */ }
      await c.query(`UPDATE app_meta SET value=$1 WHERE key='balance_jumps'`, [JSON.stringify(list)]);
    }
    // the month that was open on that day (in charge mode it moves on with the card bills)
    const cx = await budgetContext(c);
    cx.now = at;
    if (at.toLocaleDateString('sv-SE', { timeZone: 'Asia/Jerusalem' }) !== today) cx.chargedToday = null;
    const fc = await monthForecast(c, when, { currentMonth: openMonth(cx), today: at });
    const snap = await forecastParts(c, fc, when);
    // when the day's change happened: the last line seen that day
    const seen = (await c.query('SELECT max(first_seen_at) AS t FROM transactions')).rows[0].t;
    return { at, seen, fc, snap };
  } finally {
    await c.query('ROLLBACK').catch(() => {});
    c.release();
  }
}

const snaps = [];
for (const at of points) snaps.push(await snapshotAt(at));
const first = snaps.find((s) => s.fc.future);
if (!first) { console.log(`${M} is not a forecast month – nothing to rebuild`); await pool.end(); process.exit(0); }

const changes = [];
let prev = first;
for (const s of snaps.slice(snaps.indexOf(first) + 1)) {
  if (!s.fc.future) break;
  if (Math.abs(prev.snap.left - s.snap.left) >= 1) {
    const closed = prev.snap.cardsOpen === true && s.snap.cardsOpen === false;
    const keys = new Set([...Object.keys(prev.snap.parts), ...Object.keys(s.snap.parts)]);
    const items = [...keys].map((k) => explainPart(k, prev.snap.parts[k], s.snap.parts[k], { closed })).filter(Boolean)
      .sort((x, y) => Math.abs(y.delta) - Math.abs(x.delta));
    const at = s.seen && s.seen > prev.at && s.seen <= s.at ? s.seen : s.at;
    changes.push({ at, before: prev.snap.left, after: s.snap.left, items });
  }
  prev = s;
}

await pool.query('BEGIN');
await pool.query('DELETE FROM forecast_changes WHERE month=$1', [M]);
for (const c of changes) {
  await pool.query('INSERT INTO forecast_changes (month, at, before, after, items, restored) VALUES ($1, $2, $3, $4, $5, true)',
    [M, c.at, c.before, c.after, JSON.stringify(c.items)]);
}
await pool.query(`INSERT INTO forecast_snaps (month, at, "left", parts) VALUES ($1, now(), $2, $3)
  ON CONFLICT (month) DO UPDATE SET at=now(), "left"=EXCLUDED."left", parts=EXCLUDED.parts`,
[M, prev.snap.left, JSON.stringify({ cardsOpen: prev.snap.cardsOpen, parts: prev.snap.parts })]);
await pool.query('COMMIT');

console.log(`${M}: from ${from}, started at ${r2(first.snap.left)}, now ${r2(prev.snap.left)} – ${changes.length} changes`);
for (const c of changes) {
  console.log(`  ${new Date(c.at).toLocaleString('he-IL', { timeZone: 'Asia/Jerusalem' })}  ${r2(c.before)} → ${r2(c.after)}`);
  for (const i of c.items) console.log(`     ${i.delta > 0 ? '+' : ''}${i.delta}  ${i.name} – ${i.why}`);
}
await pool.end();
