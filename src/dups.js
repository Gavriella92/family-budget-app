// "The same purchase twice?" Two cases the sync can't settle by itself:
//  - pending: a pending card line, and a final one on the same card for exactly the same amount
//    within a day, but under a name with nothing in common – one purchase, or two?
//  - double: two final charges alike (same card, amount, shop, a day apart) – charged twice by mistake?
import { sameMerchant, similarMerchant } from './sync.js';
import { BANK_SQL_RE } from './providers.js';

const DAY = 864e5;
const amountOf = (t) => Math.abs(Number(t.charged_amount)) || Math.abs(Number(t.original_amount)) || 0;

// signed amount: a charge is negative, a refund / cancellation positive (Max lists a pending line with charged 0)
const signedOf = (t) => Number(t.charged_amount) || Number(t.original_amount) || 0;

/**
 * Finds new cases and records them; returns the new "double" ones (for an alert).
 * "double" is asked once per group of alike charges (8 identical lines → one question, not 28 pairs),
 * and never about refunds: a refund twice costs nothing.
 */
export async function detectDuplicates(pool) {
  const { rows } = await pool.query(
    `SELECT id, provider, account_number, status, txn_date, description, charged_amount, original_amount, first_seen_at,
            installment_number, excluded, exclude_reason
       FROM transactions
      WHERE provider !~ '${BANK_SQL_RE}' AND txn_date > now() - interval '45 days'
        AND (NOT excluded OR exclude_reason IS DISTINCT FROM 'cancelled')
      ORDER BY txn_date, id`);
  const recent = Date.now() - 3 * DAY;
  const fresh = [];
  // groups of alike final charges (union-find over the pairs)
  const parent = new Map();
  const find = (x) => { while (parent.get(x) !== x) { parent.set(x, parent.get(parent.get(x))); x = parent.get(x); } return x; };
  const union = (a, b) => {
    if (!parent.has(a.id)) parent.set(a.id, a.id);
    if (!parent.has(b.id)) parent.set(b.id, b.id);
    const ra = find(a.id); const rb = find(b.id);
    if (ra !== rb) parent.set(rb, ra);
  };
  for (let i = 0; i < rows.length; i++) {
    for (let j = i + 1; j < rows.length; j++) {
      const a = rows[i]; const b = rows[j];
      if (new Date(b.txn_date) - new Date(a.txn_date) > DAY) break;
      if (a.provider !== b.provider || a.account_number !== b.account_number) continue;
      const amt = amountOf(a);
      if (!amt || amt !== amountOf(b)) continue;
      const alike = sameMerchant(a.description, b.description) || similarMerchant(a.description, b.description);
      if (a.status !== b.status) {
        // a pending line and a final one that the name didn't connect (an alike name is settled by the sync itself)
        if (alike) continue;
        const [p, c] = a.status === 'pending' ? [a, b] : [b, a];
        await pool.query(
          `INSERT INTO dup_checks (kind, a_id, b_id) VALUES ('pending', $1, $2) ON CONFLICT (a_id, b_id) DO NOTHING`, [p.id, c.id]);
      } else if (a.status === 'completed' && alike && amt >= 5
        && signedOf(a) < 0 && signedOf(b) < 0
        && (a.installment_number ?? null) === (b.installment_number ?? null)) {
        union(a, b);
      }
    }
  }
  const byId = new Map(rows.map((r) => [r.id, r]));
  const groups = new Map();
  for (const id of parent.keys()) {
    const r = find(id);
    if (!groups.has(r)) groups.set(r, []);
    groups.get(r).push(byId.get(id));
  }
  for (const g of groups.values()) {
    g.sort((x, y) => new Date(x.txn_date) - new Date(y.txn_date) || x.id - y.id);
    const ids = g.map((x) => x.id);
    const checks = (await pool.query(
      `SELECT id, a_id, b_id, status, member_ids FROM dup_checks
        WHERE kind='double' AND (a_id = ANY($1::bigint[]) OR b_id = ANY($1::bigint[])) ORDER BY id`, [ids])).rows;
    const open = checks.filter((c) => c.status === 'open');
    const covered = new Set(checks.filter((c) => c.status !== 'open')
      .flatMap((c) => (c.member_ids?.length ? c.member_ids : [c.a_id, c.b_id]).map(Number)));
    const newOnes = g.filter((x) => !covered.has(x.id));
    if (open.length) {
      // one question for the whole group: the first open one takes everyone, the rest are folded into it
      const [keep, ...rest] = open;
      const last = (newOnes.length ? newOnes : g)[(newOnes.length ? newOnes : g).length - 1];
      const first = g[0].id === last.id ? g[1] : g[0];
      if (rest.length) await pool.query('DELETE FROM dup_checks WHERE id = ANY($1::int[])', [rest.map((c) => c.id)]);
      await pool.query('UPDATE dup_checks SET member_ids=$2 WHERE id=$1', [keep.id, ids]);
      await pool.query(
        `UPDATE dup_checks SET a_id=$2, b_id=$3 WHERE id=$1
           AND NOT EXISTS (SELECT 1 FROM dup_checks o WHERE o.a_id=$2 AND o.b_id=$3 AND o.id <> $1)`,
        [keep.id, first.id, last.id]);
      continue;
    }
    if (!newOnes.length) continue; // everyone already answered
    if (!g.some((x) => new Date(x.first_seen_at) > recent)) continue; // old lines – don't ask now
    const last = newOnes[newOnes.length - 1];
    const first = g[0].id === last.id ? g[1] : g[0];
    const r = await pool.query(
      `INSERT INTO dup_checks (kind, a_id, b_id, member_ids) VALUES ('double', $1, $2, $3)
       ON CONFLICT (a_id, b_id) DO NOTHING RETURNING id`, [first.id, last.id, ids]);
    if (r.rowCount) fresh.push({ id: r.rows[0].id, a: first, b: last, count: g.length });
  }
  await tidyChecks(pool);
  return fresh;
}

const SIDE = (x) => `json_build_object('id', ${x}.id, 'description', ${x}.description, 'amount', abs(COALESCE(NULLIF(${x}.charged_amount, 0), ${x}.original_amount))::float,
  'txn_date', ${x}.txn_date, 'status', ${x}.status, 'provider', ${x}.provider, 'account_number', ${x}.account_number)`;

/**
 * Open "double" questions left by the earlier version (one per pair): none about refunds, and one
 * per group – pairs that share a line are one group. Runs at startup and before the list is shown,
 * so the count in לסיווג is right without waiting for a sync.
 */
export async function tidyChecks(pool) {
  await pool.query(
    `UPDATE dup_checks d SET status='different' FROM transactions a, transactions b
      WHERE d.kind='double' AND d.status='open' AND a.id=d.a_id AND b.id=d.b_id
        AND (COALESCE(NULLIF(a.charged_amount, 0), a.original_amount) > 0 OR COALESCE(NULLIF(b.charged_amount, 0), b.original_amount) > 0)`);
  const open = (await pool.query(
    `SELECT d.id, d.a_id, d.b_id, d.member_ids FROM dup_checks d WHERE d.kind='double' AND d.status='open' ORDER BY d.id`)).rows;
  if (open.length < 2) return;
  const parent = new Map();
  const find = (x) => { if (!parent.has(x)) parent.set(x, x); while (parent.get(x) !== x) x = parent.get(x); return x; };
  const lines = (c) => (c.member_ids?.length ? c.member_ids : [c.a_id, c.b_id]).map(Number);
  for (const c of open) {
    const [h, ...t] = lines(c).concat(Number(c.a_id), Number(c.b_id));
    for (const x of t) { const ra = find(h); const rb = find(x); if (ra !== rb) parent.set(rb, ra); }
  }
  const groups = new Map();
  for (const c of open) {
    const r = find(Number(c.a_id));
    if (!groups.has(r)) groups.set(r, []);
    groups.get(r).push(c);
  }
  for (const g of groups.values()) {
    if (g.length < 2) continue;
    const ids = [...new Set(g.flatMap((c) => lines(c).concat(Number(c.a_id), Number(c.b_id))))];
    const txs = (await pool.query('SELECT id, txn_date FROM transactions WHERE id = ANY($1::bigint[]) ORDER BY txn_date, id', [ids])).rows;
    if (txs.length < 2) continue;
    const [keep, ...rest] = g;
    await pool.query('DELETE FROM dup_checks WHERE id = ANY($1::int[])', [rest.map((c) => c.id)]);
    await pool.query(
      `UPDATE dup_checks SET member_ids=$2, a_id=$3, b_id=$4 WHERE id=$1
         AND NOT EXISTS (SELECT 1 FROM dup_checks o WHERE o.a_id=$3 AND o.b_id=$4 AND o.id <> $1)`,
      [keep.id, txs.map((x) => x.id), txs[0].id, txs[txs.length - 1].id]);
    await pool.query('UPDATE dup_checks SET member_ids=$2 WHERE id=$1', [keep.id, txs.map((x) => x.id)]);
  }
}

export async function openChecks(pool) {
  await tidyChecks(pool);
  return (await pool.query(
    `SELECT d.id, d.kind, COALESCE(cardinality(d.member_ids), 2) AS count, ${SIDE('a')} AS a, ${SIDE('b')} AS b
       FROM dup_checks d JOIN transactions a ON a.id = d.a_id JOIN transactions b ON b.id = d.b_id
      WHERE d.status = 'open' ORDER BY d.created_at`)).rows;
}

/**
 * same: one purchase – the pending line goes, its category / note carried to the final one.
 * different: two purchases, all fine. double: charged twice – a note on the later one, to check with the card company.
 */
export async function answerCheck(pool, id, answer) {
  const d = (await pool.query('SELECT * FROM dup_checks WHERE id=$1', [id])).rows[0];
  if (!d) throw new Error('not found');
  if (d.kind === 'pending' && answer === 'same') {
    const p = (await pool.query('SELECT * FROM transactions WHERE id=$1', [d.a_id])).rows[0];
    if (p?.category_source === 'user') {
      await pool.query(`UPDATE transactions SET category_id=$2, category_source='user', excluded=$3, exclude_reason=$4, updated_at=now()
        WHERE id=$1 AND category_source IS DISTINCT FROM 'user'`, [d.b_id, p.category_id, p.excluded, p.exclude_reason]);
    }
    if (p?.note) await pool.query('UPDATE transactions SET note=COALESCE(note, $2) WHERE id=$1', [d.b_id, p.note]);
    await pool.query(`UPDATE dup_checks SET status='same' WHERE id=$1`, [id]);
    await pool.query('DELETE FROM transactions WHERE id=$1 AND status=$2', [d.a_id, 'pending']);
    return;
  }
  if (d.kind === 'double' && answer === 'double') {
    await pool.query(`UPDATE transactions SET note=COALESCE(note, '⚠️ חיוב כפול – לבדוק מול חברת האשראי') WHERE id=$1`, [d.b_id]);
    await pool.query(`UPDATE dup_checks SET status='double' WHERE id=$1`, [id]);
    return;
  }
  await pool.query(`UPDATE dup_checks SET status='different' WHERE id=$1`, [id]);
}
