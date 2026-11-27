// Show everything the bank/card company sent for matching lines (to see what extra
// information exists, e.g. for PayBox / Bit). Needs a sync after this version.
// Usage: node src/cli/inspect.js paybox   |   node src/cli/inspect.js bit --limit 5
import { parseArgs } from 'node:util';
import { createPool } from '../db.js';

const { values, positionals } = parseArgs({ allowPositionals: true, options: { limit: { type: 'string', default: '8' } } });
const q = positionals[0] || 'paybox';
const pool = createPool();
try {
  const { rows } = await pool.query(
    `SELECT id, provider, account_number, txn_date, description, memo, charged_amount, raw
       FROM transactions WHERE (description ILIKE $1 OR memo ILIKE $1)
      ORDER BY (raw IS NOT NULL) DESC, txn_date DESC LIMIT $2`, [`%${q}%`, Number(values.limit)]);
  if (!rows.length) console.log('No matching lines.');
  for (const r of rows) {
    console.log(`\n#${r.id} ${r.provider} ${r.account_number} ${r.txn_date.toISOString().slice(0, 10)} ${r.charged_amount}  ${r.description} | ${r.memo ?? ''}`);
    if (!r.raw) { console.log('  (no raw data yet — run a sync with the new version first)'); continue; }
    const flat = [];
    (function walk(o, pre) {
      for (const [k, v] of Object.entries(o)) {
        if (v && typeof v === 'object') walk(v, `${pre}${k}.`);
        else if (v !== null && v !== '' ) flat.push(`  ${pre}${k} = ${String(v).slice(0, 100)}`);
      }
    })(r.raw, '');
    console.log(flat.join('\n'));
  }
} finally {
  await pool.end();
}
