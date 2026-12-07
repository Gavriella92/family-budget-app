// Before moving a login to the new engine: run it once (in the isolated worker), and check that
// what it brings matches what's already in the database – so the switch won't create duplicates.
// Prints counts only (no amounts, no names). Nothing is saved.
//   node src/cli/engine-check.js max
import { createPool } from '../db.js';
import { configuredProviders } from '../providers.js';
import { normalizeAccount } from '../sync.js';
import { runNewEngine } from '../engine/run.js';
import { supportsNewEngine } from '../engine/domains.js';

const id = process.argv[2];
const pool = createPool();
try {
  const p = (await configuredProviders(pool)).find((x) => x.id === id);
  if (!p) throw new Error(`no account "${id}"`);
  if (!supportsNewEngine(p.company)) throw new Error(`${p.company} is not on the new engine`);
  const days = 45;
  const start = new Date(Date.now() - days * 864e5);
  console.log(`Running ${id} on the new engine (isolated)…`);
  const r = await runNewEngine(p, start);
  if (r.blocked?.length) { console.log(`⚠️ BLOCKED attempts to: ${r.blocked.join(', ')}`); process.exitCode = 2; }
  if (!r.success) { console.log(`✗ ${r.errorType} ${r.errorMessage || ''}`); process.exit(1); }

  const rows = r.accounts.flatMap((a) => normalizeAccount(p.id, p.kind, a));
  const keys = new Set(rows.map((x) => x.dedupe_key));
  const db = (await pool.query(
    `SELECT dedupe_key, account_number, txn_date, charged_amount, description, identifier IS NOT NULL AS has_id, status
       FROM transactions WHERE provider=$1 AND txn_date >= $2 AND status <> 'cancelled'`, [p.id, new Date(start.getTime() + 2 * 864e5)])).rows;
  const dbKeys = new Set(db.map((x) => x.dedupe_key));
  const same = rows.filter((x) => dbKeys.has(x.dedupe_key));
  const fresh = rows.filter((x) => !dbKeys.has(x.dedupe_key));
  const missing = db.filter((x) => !keys.has(x.dedupe_key) && new Date(x.txn_date) >= new Date(start.getTime() + 2 * 864e5));
  const last4 = (s) => `…${String(s).slice(-4)}`;
  const day = (d) => new Date(d).toISOString().slice(0, 10);
  const amt = (n) => Number(n).toFixed(2);

  // for lines that didn't match: is it the same purchase with a field written differently?
  const why = {};
  for (const x of fresh) {
    const twin = db.find((d) => last4(d.account_number) === last4(x.account_number) && amt(d.charged_amount) === amt(x.charged_amount)
      && Math.abs(new Date(d.txn_date) - new Date(x.txn_date)) <= 2 * 864e5);
    let k = 'new purchase (not in the database)';
    if (twin) {
      const diffs = [];
      if (twin.account_number !== x.account_number) diffs.push('account number');
      if (day(twin.txn_date) !== day(x.txn_date)) diffs.push('date');
      if (twin.has_id !== Boolean(x.identifier)) diffs.push('reference number');
      else if (x.identifier && !twin.dedupe_key.includes(`id:${x.identifier}|`)) diffs.push('reference number value');
      if (!x.identifier && twin.description !== x.description) diffs.push('description');
      if (twin.status === 'pending' || x.status === 'pending') diffs.push('pending');
      k = `same purchase, different: ${diffs.join(' + ') || 'key'}`;
    }
    why[k] = (why[k] || 0) + 1;
  }
  console.log('');
  console.log(`new engine: ${rows.length} lines on ${r.accounts.length} account(s): ${[...new Set(r.accounts.map((a) => last4(a.accountNumber)))].join(', ')}`);
  console.log(`database:   ${db.length} lines in the same dates on: ${[...new Set(db.map((d) => last4(d.account_number)))].join(', ')}`);
  console.log(`✓ identical: ${same.length}`);
  for (const [k, n] of Object.entries(why)) console.log(`${k.startsWith('new purchase') ? '＋' : '≠'} ${k}: ${n}`);
  if (missing.length) console.log(`− in the database but not from the new engine: ${missing.length} (${missing.filter((m) => m.status === 'pending').length} pending)`);
  const pct = rows.length ? Math.round((same.length / rows.length) * 100) : 0;
  console.log(`\n${pct >= 95 ? '✓' : '✗'} ${pct}% match${pct >= 95 ? ' – safe to switch' : ' – not yet: send this to Claude'}`);
} catch (e) {
  console.log(`✗ ${e.message}`);
  process.exitCode = 1;
} finally {
  await pool.end();
}
