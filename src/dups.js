// "The same purchase twice?" Two cases the sync can't settle by itself:
//  - pending: a pending card line, and a final one on the same card for exactly the same amount
//    within a day, but under a name with nothing in common – one purchase, or two?
//  - double: two final charges alike (same card, amount, shop, a day apart) – charged twice by mistake?
import { sameMerchant, similarMerchant } from './sync.js';
import { BANK_SQL_RE } from './providers.js';

const DAY = 864e5;
const amountOf = (t) => Math.abs(Number(t.charged_amount)) || Math.abs(Number(t.original_amount)) || 0;

/** Finds new cases and records them; returns the new "double" ones (for an alert). */
export async function detectDuplicates(pool) {
  const { rows } = await pool.query(
    `SELECT id, provider, account_number, status, txn_date, description, charged_amount, original_amount, first_seen_at,
            installment_number, excluded, exclude_reason
       FROM transactions
      WHERE provider !~ '${BANK_SQL_RE}' AND txn_date > now() - interval '45 days'
        AND (NOT excluded OR exclude_reason IS DISTINCT FROM 'cancelled')
      ORDER BY txn_date`);
  const recent = Date.now() - 3 * DAY;
  const fresh = [];
  const add = async (kind, a, b) => {
    const r = await pool.query(
      `INSERT INTO dup_checks (kind, a_id, b_id) VALUES ($1, $2, $3) ON CONFLICT (a_id, b_id) DO NOTHING RETURNING id`, [kind, a.id, b.id]);
    if (r.rowCount && kind === 'double') fresh.push({ id: r.rows[0].id, a, b });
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
        await add('pending', p, c);
      } else if (a.status === 'completed' && alike && amt >= 5
        && (a.installment_number ?? null) === (b.installment_number ?? null)
        && (new Date(a.first_seen_at) > recent || new Date(b.first_seen_at) > recent)) {
        await add('double', a, b);
      }
    }
  }
  return fresh;
}

const SIDE = (x) => `json_build_object('id', ${x}.id, 'description', ${x}.description, 'amount', abs(COALESCE(NULLIF(${x}.charged_amount, 0), ${x}.original_amount))::float,
  'txn_date', ${x}.txn_date, 'status', ${x}.status, 'provider', ${x}.provider, 'account_number', ${x}.account_number)`;

export async function openChecks(pool) {
  return (await pool.query(
    `SELECT d.id, d.kind, ${SIDE('a')} AS a, ${SIDE('b')} AS b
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
