// Before moving a login to the new engine: run it once (in the isolated worker), and check that
// what it brings fits what's already in the database – so the switch won't create duplicates.
// It simulates the first sync on the new engine (incl. moving existing lines to the new keys,
// see pairForRekey in src/sync.js). Prints counts only (no amounts, no names). Nothing is saved.
//   node src/cli/engine-check.js max
import { createPool } from '../db.js';
import { configuredProviders } from '../providers.js';
import { normalizeAccount, pairForRekey } from '../sync.js';
import { runNewEngine } from '../engine/run.js';
import { supportsNewEngine } from '../engine/domains.js';

const id = process.argv[2];
const pool = createPool();
try {
  const p = (await configuredProviders(pool)).find((x) => x.id === id);
  if (!p) throw new Error(`no account "${id}"`);
  if (!supportsNewEngine(p.company)) throw new Error(`${p.company} is not on the new engine`);
  const start = new Date(Date.now() - 45 * 864e5);
  console.log(`Running ${id} on the new engine (isolated)…`);
  const r = await runNewEngine(p, start);
  if (r.blocked?.length) { console.log(`⚠️ BLOCKED attempts to: ${r.blocked.join(', ')}`); process.exitCode = 2; }
  if (!r.success) { console.log(`✗ ${r.errorType} ${r.errorMessage || ''}`); process.exit(1); }

  const rows = r.accounts.flatMap((a) => normalizeAccount(p.company, p.kind, a));
  const keys = new Set(rows.map((x) => x.dedupe_key));
  const from = new Date(Math.min(...rows.map((x) => new Date(x.txn_date).getTime())));
  const db = (await pool.query(
    `SELECT id, dedupe_key, account_number, txn_date, processed_date, charged_amount, original_amount, description, installment_number, status
       FROM transactions WHERE provider=$1 AND status <> 'cancelled' AND txn_date >= $2`, [p.company, from])).rows;
  const dbKeys = new Set(db.map((x) => x.dedupe_key));
  const same = rows.filter((x) => dbKeys.has(x.dedupe_key));
  const unknown = rows.filter((x) => !dbKeys.has(x.dedupe_key));
  const leftovers = db.filter((x) => !keys.has(x.dedupe_key));
  const pairs = pairForRekey(unknown, leftovers);
  const paired = new Set(pairs.map((x) => x.row));
  const pairedOld = new Set(pairs.map((x) => x.old));
  const fresh = unknown.filter((x) => !paired.has(x));
  const stays = leftovers.filter((x) => !pairedOld.has(x));
  // a "new" line that looks a lot like a line that stays = a possible duplicate
  const amt = (x) => Math.round((Number(x.charged_amount) || Number(x.original_amount) || 0) * 100);
  const dup = fresh.filter((n) => stays.some((o) => o.account_number === n.account_number && amt(o) === amt(n)
    && Math.abs(new Date(o.txn_date) - new Date(n.txn_date)) <= 7 * 864e5));
  const last4 = (s) => `…${String(s).slice(-4)}`;
  console.log('');
  console.log(`new engine: ${rows.length} lines on ${[...new Set(r.accounts.map((a) => last4(a.accountNumber)))].join(', ')}`);
  console.log(`database:   ${db.length} lines in the same dates`);
  // the charge date decides the month a card line counts in – it must agree too
  const dbBy = new Map(db.map((x) => [x.dedupe_key, x]));
  const dayOf = (d) => (d ? new Date(d).toISOString().slice(0, 10) : '');
  const charge = same.filter((x) => dayOf(x.processed_date) !== dayOf(dbBy.get(x.dedupe_key)?.processed_date));
  console.log(`✓ identical:                         ${same.length}${charge.length ? `  (⚠️ ${charge.length} with another charge date)` : ''}`);
  console.log(`✓ same purchase, would be re-keyed:  ${pairs.length}`);
  console.log(`＋ new (not in the database yet):    ${fresh.length}`);
  console.log(`− in the database, not from it:      ${stays.length} (${stays.filter((x) => x.status === 'pending').length} pending)`);
  console.log(`⚠️ possible duplicates:              ${dup.length}`);
  // completeness: per card, what each engine has over the whole 45 days
  const full = (await pool.query(
    `SELECT account_number, count(*)::int AS n, min(txn_date) AS a, max(txn_date) AS b FROM transactions
      WHERE provider=$1 AND status <> 'cancelled' AND txn_date >= $2 GROUP BY 1`, [p.company, start])).rows;
  const day = (d) => (d ? new Date(d).toISOString().slice(5, 10).split('-').reverse().join('.') : '—');
  console.log('\nper card (last 45 days):        new engine          database');
  let short = false;
  for (const a of r.accounts) {
    const ds = a.txns.map((t) => new Date(t.date)).sort((x, y) => x - y);
    const f = full.find((x) => x.account_number === a.accountNumber);
    if (f && a.txns.length < f.n * 0.8) short = true;
    console.log(`  ${last4(a.accountNumber).padEnd(8)} ${String(a.txns.length).padStart(4)} (${day(ds[0])}–${day(ds.at(-1))})   ${String(f?.n ?? 0).padStart(4)} (${day(f?.a)}–${day(f?.b)})`);
  }
  if (short) console.log('  ⚠️ the new engine brings clearly fewer lines for a card');
  if (charge.length > same.length * 0.1) short = true;
  const ok = !short && dup.length <= Math.max(1, Math.round(rows.length * 0.02));
  console.log(`\n${ok ? '✓ safe to switch' : '✗ not yet – send this to Claude'}`);
} catch (e) {
  console.log(`✗ ${e.message}`);
  process.exitCode = 1;
} finally {
  await pool.end();
}
