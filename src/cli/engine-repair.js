// After a login moved to another engine: find lines that came in twice – the existing one and the
// same purchase again under the new engine's key, or the same reference number stored twice – and
// merge them – the existing line stays, with
// its category, note and links; it takes the new key; the second copy is removed.
//   node src/cli/engine-repair.js max            (shows what it would merge)
//   node src/cli/engine-repair.js max --apply    (merges)
import { createPool } from '../db.js';
import { configuredProviders } from '../providers.js';
import { pairForRekey } from '../sync.js';

const [id, flag] = process.argv.slice(2);
const apply = flag === '--apply';
const pool = createPool();
try {
  const p = (await configuredProviders(pool)).find((x) => x.id === id);
  if (!p) throw new Error(`no account "${id}"`);
  const sw = (await pool.query(
    `SELECT min(started_at) AS at FROM sync_runs WHERE provider=$1 AND success AND engine='new'`, [id])).rows[0].at;
  if (!sw) throw new Error(`${id} hasn't synced on the new engine yet`);
  // lines first seen on the new engine, and older lines the new engine never confirmed since
  const fresh = (await pool.query(
    `SELECT * FROM transactions WHERE provider=$1 AND first_seen_at >= $2 AND status <> 'cancelled'`, [p.company, sw])).rows;
  const stale = (await pool.query(
    `SELECT * FROM transactions WHERE provider=$1 AND first_seen_at < $2 AND updated_at < $2 AND status <> 'cancelled'
       AND txn_date >= $2::timestamptz - interval '60 days'`, [p.company, sw])).rows;
  // and the same reference number stored more than once ("…|id:X|inst:N|#2") since the switch
  const repeats = (await pool.query(
    `SELECT t.* FROM transactions t
      WHERE t.provider=$1 AND t.first_seen_at >= $2 AND t.dedupe_key ~ '[|]id:.*[|]#[0-9]+$'
        AND EXISTS (SELECT 1 FROM transactions b WHERE b.dedupe_key = regexp_replace(t.dedupe_key, '[|]#[0-9]+$', '')
                      AND b.charged_amount = t.charged_amount AND b.original_amount = t.original_amount
                      AND b.processed_date IS NOT DISTINCT FROM t.processed_date AND b.txn_date = t.txn_date)
      ORDER BY t.txn_date`, [p.company, sw])).rows;
  const extra = new Set(repeats.map((r) => r.id));
  const pairs = pairForRekey(fresh.filter((r) => !extra.has(r.id)), stale);
  const d = (x) => new Date(x).toLocaleDateString('he-IL', { timeZone: 'Asia/Jerusalem' });
  console.log(`${pairs.length} line(s) came in twice since the switch (${d(sw)}):`);
  for (const { row: n, old: o } of pairs) {
    console.log(`  ${d(o.txn_date)}  ${Math.abs(Number(o.charged_amount || o.original_amount)).toFixed(2)}  ${o.description}${n.description !== o.description ? `  /  ${n.description}` : ''}`);
  }
  console.log(`${repeats.length} extra copy/copies of the same reference number:`);
  for (const r of repeats) console.log(`  ${d(r.txn_date)}  ${Math.abs(Number(r.charged_amount || r.original_amount)).toFixed(2)}  ${r.description}`);
  if (!pairs.length && !repeats.length) process.exit(0);
  if (!apply) { console.log(`\nTo merge them: node src/cli/engine-repair.js ${id} --apply`); process.exit(0); }
  const c = await pool.connect();
  try {
    await c.query('BEGIN');
    for (const { row: n, old: o } of pairs) {
      // a note or category set on the copy (it was there for a few hours) isn't lost
      if (n.category_source === 'user' && o.category_source !== 'user') {
        await c.query(`UPDATE transactions SET category_id=$2, category_source='user', excluded=$3, exclude_reason=$4 WHERE id=$1`, [o.id, n.category_id, n.excluded, n.exclude_reason]);
      }
      if (n.note) await c.query('UPDATE transactions SET note=COALESCE(note, $2) WHERE id=$1', [o.id, n.note]);
      await c.query('UPDATE planned_items SET tx_id=$2 WHERE tx_id=$1', [n.id, o.id]);
      await c.query('DELETE FROM transactions WHERE id=$1', [n.id]);
      await c.query(
        `UPDATE transactions SET dedupe_key=$2, identifier=$3, status=$4, processed_date=$5, charged_amount=$6, original_amount=$7,
           installment_number=$8, installment_total=$9, memo=COALESCE($10, memo), updated_at=now() WHERE id=$1`,
        [o.id, n.dedupe_key, n.identifier, n.status, n.processed_date, n.charged_amount, n.original_amount, n.installment_number, n.installment_total, n.memo]);
    }
    for (const r of repeats) await c.query('DELETE FROM transactions WHERE id=$1', [r.id]);
    await c.query('COMMIT');
    console.log(`\n✓ merged ${pairs.length}, removed ${repeats.length} extra copies`);
  } catch (e) { await c.query('ROLLBACK'); throw e; } finally { c.release(); }
} catch (e) {
  console.log(`✗ ${e.message}`);
  process.exitCode = 1;
} finally {
  await pool.end();
}
