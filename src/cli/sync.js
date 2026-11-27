// Run a full sync now (same as the scheduled one).
// Usage: node src/cli/sync.js [--only visaCal_2] [--days 45]
import { parseArgs } from 'node:util';
import { createPool, migrate } from '../db.js';
import { syncAll } from '../runner.js';
import { monthSummary, formatSummaryLine } from '../budget.js';

const { values: args } = parseArgs({ options: { only: { type: 'string' }, days: { type: 'string', default: '45' } } });
const pool = createPool();
let failed = 0;
try {
  await migrate(pool);
  const r = await syncAll(pool, { only: args.only ?? null, days: Number(args.days) });
  failed = r.results.filter((x) => !x.success).length;
  console.log('\nמצב התקציב החודש:');
  for (const s of await monthSummary(pool)) console.log(`  ${formatSummaryLine(s)}`);
} finally {
  await pool.end();
}
process.exit(failed ? 2 : 0);
