// Print this month's budget per category, and lines waiting in "אחר".
// Usage: node src/cli/summary.js [--month 2026-11] [--other]
import { parseArgs } from 'node:util';
import { createPool, migrate } from '../db.js';
import { monthSummary, formatSummaryLine } from '../budget.js';

const { values: args } = parseArgs({ options: { month: { type: 'string' }, other: { type: 'boolean', default: false } } });
const when = args.month ? new Date(`${args.month}-15T12:00:00+02:00`) : new Date();

const pool = createPool();
try {
  await migrate(pool);
  const rows = await monthSummary(pool, when);
  console.log(`תקציב ${when.toISOString().slice(0, 7)}:`);
  for (const r of rows) {
    console.log(`  ${formatSummaryLine(r)}${r.has_estimate ? ' (כולל הערכה לעסקאות ממתינות)' : ''}  [${r.lines} שורות]`);
    for (const c of r.children.filter((x) => x.lines)) console.log(`      · ${formatSummaryLine(c)}  [${c.lines}]`);
    if (r.children.length && r.direct_lines) console.log(`      · ללא תת־נושא: ${Math.round(r.direct_spent)}  [${r.direct_lines}]`);
  }

  if (args.other) {
    const { rows: other } = await pool.query(
      `SELECT t.budget_date, t.budget_amount, t.description, t.memo, t.provider, t.account_number
         FROM transactions t JOIN categories c ON c.id = t.category_id
        WHERE c.is_fallback AND NOT t.excluded
          AND date_trunc('month', t.budget_date AT TIME ZONE 'Asia/Jerusalem') = date_trunc('month', $1::timestamptz AT TIME ZONE 'Asia/Jerusalem')
        ORDER BY t.budget_amount DESC`, [when]);
    console.log(`\nבאחר (${other.length}) — צריך לסווג:`);
    for (const o of other) console.log(`  ${o.budget_date.toISOString().slice(0, 10)}  ${String(o.budget_amount).padStart(9)}  ${o.description}${o.memo ? `  (${o.memo})` : ''}  [${o.provider} ${o.account_number}]`);
  }
} finally {
  await pool.end();
}
