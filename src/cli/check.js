// Stage-1 check: log in to every configured provider, fetch recent transactions,
// save them, and print a readable summary.
//
// Usage: node src/cli/check.js [--days 45] [--only <login id, e.g. max or visaCal_2>] [--dry-run]

import { parseArgs } from 'node:util';
import { providerConfigs } from '../config.js';
import { createPool, migrate } from '../db.js';
import { runScraper } from '../scrape.js';
import { normalizeAccount, storeScrapeResult } from '../sync.js';
import { classify } from '../classify.js';

const { values: args } = parseArgs({
  options: {
    days: { type: 'string', default: '45' },
    only: { type: 'string' },
    'dry-run': { type: 'boolean', default: false },
  },
});

const fmt = (n) => Number(n).toLocaleString('he-IL', { maximumFractionDigits: 2 });
const day = (iso) => new Date(iso).toISOString().slice(0, 10);
const line = (s = '') => console.log(s);

let providers = providerConfigs();
if (args.only) providers = providers.filter((p) => p.id === args.only || p.company === args.only);
if (providers.length === 0) {
  console.error('No providers configured. Fill HAPOALIM_* / MAX_* / CAL_* in .env (see .env.example).');
  process.exit(1);
}

const dryRun = args['dry-run'];
const startDate = new Date(Date.now() - Number(args.days) * 24 * 3600 * 1000);
const pool = dryRun ? null : createPool();
if (pool) await migrate(pool);

line(`Checking ${providers.map((p) => p.id).join(', ')} from ${day(startDate)}${dryRun ? ' (dry run, nothing saved)' : ''}`);
let failures = 0;

for (const p of providers) {
  line();
  line(`=== ${p.label} (${p.id}) ===`);
  const t0 = Date.now();
  let runId = null;
  if (pool) {
    const r = await pool.query('INSERT INTO sync_runs (provider) VALUES ($1) RETURNING id', [p.id]);
    runId = r.rows[0].id;
  }

  const result = await runScraper(p, startDate);
  const secs = ((Date.now() - t0) / 1000).toFixed(0);

  if (!result.success) {
    failures++;
    line(`❌ FAILED after ${secs}s: ${result.errorType}${result.errorMessage ? ` – ${result.errorMessage}` : ''}`);
    if (result.hint) line(`   → ${result.hint}`);
    if (pool) {
      await pool.query(
        'UPDATE sync_runs SET finished_at=now(), success=false, error_type=$2, error_message=$3 WHERE id=$1',
        [runId, result.errorType, result.errorMessage ?? null],
      );
    }
    continue;
  }

  line(`✅ logged in and scraped in ${secs}s, ${result.accounts.length} account(s)${result.retried ? ' (after one retry)' : ''}`);

  let stored = null;
  if (pool) {
    stored = await storeScrapeResult(pool, p, result);
    await pool.query(
      'UPDATE sync_runs SET finished_at=now(), success=true, accounts=$2, txn_count=$3, new_count=$4 WHERE id=$1',
      [runId, stored.accounts, stored.txnCount, stored.inserted.length],
    );
  }

  for (const acc of result.accounts) {
    const rows = normalizeAccount(p.company, p.kind, acc);
    const out = rows.filter((r) => r.charged_amount < 0 && !r.excluded);
    const pending = rows.filter((r) => r.status === 'pending').length;
    const dates = rows.map((r) => r.txn_date).sort();
    line();
    line(`  Account ${acc.accountNumber}${acc.balance != null ? `  balance: ${fmt(acc.balance)}` : ''}`);
    line(`  ${rows.length} transactions (${pending} pending)${dates.length ? `, ${day(dates[0])} → ${day(dates.at(-1))}` : ''}`);
    line(`  Money out (excluding card settlements): ${fmt(-out.reduce((s, r) => s + r.charged_amount, 0))} ₪`);

    const recent = [...rows].sort((a, b) => (a.txn_date < b.txn_date ? 1 : -1)).slice(0, 5);
    line('  Latest:');
    for (const r of recent) {
      line(`    ${day(r.txn_date)}  ${fmt(r.charged_amount).padStart(10)}  ${r.status === 'pending' ? '[pending] ' : ''}${r.description}${r.memo ? `  (${r.memo})` : ''}`);
    }

    // PayBox / Bit: does the memo tell us who was paid?
    const p2p = rows.filter((r) => /paybox|פייבוקס|פיי בוקס|(^|[^a-z])bit([^a-z]|$)|(^|\s)ביט(\s|$)/i.test(`${r.description} ${r.memo ?? ''}`));
    if (p2p.length) {
      line('  PayBox/Bit lines (checking whether the receiver is visible):');
      for (const r of p2p.slice(0, 8)) line(`    ${day(r.txn_date)}  ${fmt(r.charged_amount).padStart(10)}  ${r.description}  | memo: ${r.memo ?? '—'}`);
    }

    if (p.kind === 'bank') {
      const settl = rows.filter((r) => r.excluded);
      line(`  Detected credit-card settlement lines (excluded): ${settl.length}`);
      for (const r of settl) line(`    ${day(r.txn_date)}  ${fmt(r.charged_amount).padStart(10)}  ${r.description}`);
      const descs = [...new Set(rows.filter((r) => r.charged_amount < 0 && !r.excluded).map((r) => r.description))];
      line('  Other money-out descriptions in the bank (check none of these is a card settlement):');
      for (const d of descs.slice(0, 25)) line(`    - ${d}`);
    }
  }

  if (stored) {
    line();
    line(`  Saved: ${stored.inserted.length} new, ${stored.updated} updated, ${stored.promoted} pending→completed`);
  }
}

if (pool) {
  await classify(pool, { sinceDays: Number(args.days) + 90 });
  await pool.end();
}
line();
line(failures ? `Done with ${failures} failure(s).` : 'All providers OK.');
process.exit(failures ? 2 : 0);
