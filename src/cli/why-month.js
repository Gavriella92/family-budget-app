// Why does a line count in the month it does? Prints the billing-day facts and the computed date
// for the newest pending card lines (or the ids given).
// Usage (in the container): node src/cli/why-month.js [id ...]
import { createPool } from '../db.js';
import { budgetContext, budgetFields } from '../classify.js';
import { BANK_SQL_RE } from '../providers.js';

const pool = createPool();
const ctx = await budgetContext(pool);
const ids = process.argv.slice(2).filter((x) => /^\d+$/.test(x));
const { rows } = await pool.query(
  ids.length
    ? 'SELECT * FROM transactions WHERE id = ANY($1::bigint[])'
    : `SELECT * FROM transactions WHERE status='pending' AND provider !~ '${BANK_SQL_RE}'
        ORDER BY txn_date DESC LIMIT 8`,
  ids.length ? [ids] : []);
const d = (x) => (x ? new Date(x).toLocaleString('sv-SE', { timeZone: 'Asia/Jerusalem' }).slice(0, 16) : '-');
console.log(`mode=${ctx.mode} chargedToday=${ctx.chargedToday} now=${d(ctx.now)}`);
for (const r of rows) {
  const key = `${r.provider}|${r.account_number}`;
  const info = ctx.billingInfo.find((x) => x.key === key);
  const b = budgetFields(r, ctx);
  console.log(`#${r.id} ${key} ${r.status} src=${r.category_source} txn=${d(r.txn_date)} processed=${d(r.processed_date)} stored=${d(r.budget_date)} computed=${d(b.budget_date)}`);
  console.log(`   billing: ${info ? `day=${info.day} (auto ${info.auto_day}, manual ${info.manual}, hits ${info.hits}/${info.total})` : 'none'} · ${String(r.description).slice(0, 30)}`);
}
await pool.end();
