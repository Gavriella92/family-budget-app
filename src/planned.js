// Planned one-time expenses ("טיול בני עקיבא ₪420 החודש"): counted in the month's forecast until
// the charge arrives. The charge's name is usually unknown in advance, so a charge of about the
// same amount is offered for confirmation; once linked, its name is learned for next time.
import { derivePattern } from './fixed.js';

const r2 = (x) => Math.round(Number(x) * 100) / 100;
export const PLANNED_NAME = 'הוצאות מתוכננות';

/** The category linked charges move to (made on first use; the family may rename it). */
export async function plannedCategoryId(pool, create = false) {
  const saved = (await pool.query(`SELECT value FROM app_meta WHERE key='planned_category_id'`)).rows[0]?.value;
  if (saved && (await pool.query('SELECT 1 FROM categories WHERE id=$1', [saved])).rowCount) return Number(saved);
  if (!create) return null;
  const { rows } = await pool.query(
    `INSERT INTO categories (name, icon, sort_order)
     VALUES ($1, '🗓️', COALESCE((SELECT sort_order FROM categories WHERE is_fallback), 100))
     ON CONFLICT (name) DO UPDATE SET name=EXCLUDED.name RETURNING id`, [PLANNED_NAME]);
  await pool.query('UPDATE categories SET sort_order = sort_order + 1 WHERE is_fallback');
  await pool.query(`INSERT INTO app_meta (key, value) VALUES ('planned_category_id', $1) ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value`, [String(rows[0].id)]);
  return rows[0].id;
}

const ITEM_SQL = `SELECT p.id, p.name, p.amount::float AS amount, p.month, p.expected_date::text AS expected_date, p.keyword, p.tx_id, p.pay_via,
        t.description AS tx_description, (-t.charged_amount)::float AS tx_amount, t.txn_date AS tx_date, t.budget_date AS tx_budget_date
   FROM planned_items p LEFT JOIN transactions t ON t.id = p.tx_id`;

/** The month's planned items, and open ones left over from the months before it. */
export async function listPlanned(pool, month) {
  const items = (await pool.query(`${ITEM_SQL} WHERE p.month = $1 ORDER BY p.expected_date NULLS LAST, p.id`, [month])).rows;
  const overdue = (await pool.query(`${ITEM_SQL} WHERE p.month < $1 AND p.tx_id IS NULL ORDER BY p.month, p.id`, [month])).rows;
  return { items, overdue };
}

export async function createPlanned(pool, { name, amount, month, expected_date, keyword, pay_via }, userId = null) {
  await plannedCategoryId(pool, true);
  const { rows } = await pool.query(
    `INSERT INTO planned_items (name, amount, month, expected_date, keyword, created_by, pay_via) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
    [name, amount, month, expected_date || null, keyword || null, userId, pay_via || null]);
  await autoLink(pool);
  return rows[0].id;
}

export async function updatePlanned(pool, id, body) {
  const sets = []; const vals = [id];
  for (const k of ['name', 'amount', 'month', 'expected_date', 'keyword', 'pay_via']) {
    if (k in body) { vals.push(body[k] === '' ? null : body[k]); sets.push(`${k}=$${vals.length}`); }
  }
  if (sets.length) await pool.query(`UPDATE planned_items SET ${sets.join(', ')} WHERE id=$1`, vals);
  await autoLink(pool);
}

export async function deletePlanned(pool, id) {
  await unlinkPlanned(pool, id);
  await pool.query('DELETE FROM planned_items WHERE id=$1', [id]);
}

/** This charge is the planned expense: it moves to "הוצאות מתוכננות", and its name is remembered. */
export async function linkPlanned(pool, id, txId) {
  const catId = await plannedCategoryId(pool, true);
  const it = (await pool.query('SELECT * FROM planned_items WHERE id=$1', [id])).rows[0];
  const tx = (await pool.query('SELECT id, description, category_id, category_source FROM transactions WHERE id=$1', [txId])).rows[0];
  if (!it || !tx) throw new Error('not found');
  if (it.tx_id) await unlinkPlanned(pool, id);
  // the same charge can't pay for two plans
  const other = (await pool.query('SELECT id FROM planned_items WHERE tx_id=$1 AND id<>$2', [txId, id])).rows[0];
  if (other) await unlinkPlanned(pool, other.id);
  await pool.query(`UPDATE planned_items SET tx_id=$2, prev_category_id=$3, prev_category_source=$4,
      keyword=COALESCE(NULLIF(keyword, ''), $5) WHERE id=$1`,
  [id, txId, tx.category_id, tx.category_source, derivePattern(tx.description)]);
  await pool.query(`UPDATE transactions SET category_id=$2, category_source='user', fixed_item_id=NULL, updated_at=now() WHERE id=$1`, [txId, catId]);
}

export async function unlinkPlanned(pool, id) {
  const it = (await pool.query('SELECT * FROM planned_items WHERE id=$1', [id])).rows[0];
  if (!it?.tx_id) return;
  await pool.query(`UPDATE transactions SET category_id=$2, category_source=$3, updated_at=now() WHERE id=$1`,
    [it.tx_id, it.prev_category_id, it.prev_category_source || null]);
  await pool.query(`UPDATE planned_items SET tx_id=NULL, rejected = array_append(rejected, tx_id) WHERE id=$1`, [id]);
}

export async function rejectSuggestion(pool, id, txId) {
  await pool.query('UPDATE planned_items SET rejected = array_append(rejected, $2::bigint) WHERE id=$1 AND NOT ($2::bigint = ANY(rejected))', [id, txId]);
}

// charges that could be the planned one: an expense, not linked to another plan, around its month
const CANDIDATE_SQL = `
  SELECT t.id, t.description, (-t.charged_amount)::float AS amount, t.txn_date, t.provider, t.account_number
    FROM transactions t
   WHERE NOT t.excluded AND t.charged_amount < 0 AND t.fixed_item_id IS NULL
     AND NOT EXISTS (SELECT 1 FROM planned_items q WHERE q.tx_id = t.id)
     AND NOT (t.id = ANY($2::bigint[]))
     AND t.txn_date >= LEAST($3::timestamptz, (($1 || '-01')::date - interval '20 days'))
     AND t.txn_date < (($1 || '-01')::date + interval '1 month 15 days')`;

/** With a keyword (given, or learned from an earlier charge), a matching charge is linked without asking. */
export async function autoLink(pool) {
  const open = (await pool.query(`SELECT * FROM planned_items WHERE tx_id IS NULL AND keyword IS NOT NULL AND keyword <> ''`)).rows;
  let n = 0;
  for (const it of open) {
    const t = (await pool.query(`${CANDIDATE_SQL} AND (t.description ILIKE '%' || $4 || '%' OR t.memo ILIKE '%' || $4 || '%')
      ORDER BY abs(-t.charged_amount - $5), t.txn_date DESC LIMIT 1`,
    [it.month, it.rejected || [], it.created_at, it.keyword, it.amount])).rows[0];
    if (t) { await linkPlanned(pool, it.id, t.id); n++; }
  }
  return n;
}

/** "₪420 · BNEI AKIVA – is this 'טיול בני עקיבא'?": charges within 15% of an open plan's amount. */
export async function suggestions(pool) {
  const open = (await pool.query('SELECT * FROM planned_items WHERE tx_id IS NULL ORDER BY month, id')).rows;
  const out = []; const used = new Set();
  for (const it of open) {
    const amt = Number(it.amount);
    // only charges we couldn't place ourselves (a shop never seen before, a Bit/PayBox transfer) –
    // the supermarket or a known shop at about the same amount isn't asked about
    const { rows } = await pool.query(`${CANDIDATE_SQL} AND abs(-t.charged_amount - $4) <= $4 * 0.15
        AND (COALESCE(t.category_source, 'fallback') IN ('guess', 'fallback')
             OR t.description ~* '(paybox|פייבוקס|(^|[^a-z])bit([^a-z]|$)|(^|\\s)ביט(\\s|$))')
      ORDER BY abs(-t.charged_amount - $4), t.txn_date DESC LIMIT 3`, [it.month, it.rejected || [], it.created_at, amt]);
    for (const t of rows) {
      if (used.has(t.id)) continue;
      used.add(t.id);
      out.push({ planned: { id: it.id, name: it.name, amount: amt, month: it.month }, tx: t });
    }
  }
  return out;
}

/** Recent charges to pick from by hand, the closest in amount first. */
export async function candidates(pool, id) {
  const it = (await pool.query('SELECT * FROM planned_items WHERE id=$1', [id])).rows[0];
  if (!it) return [];
  return (await pool.query(`${CANDIDATE_SQL} ORDER BY abs(-t.charged_amount - $4) / GREATEST($4, 1) + extract(epoch FROM now() - t.txn_date) / 86400 / 60, t.txn_date DESC LIMIT 25`,
    [it.month, [], new Date(0), Number(it.amount)])).rows;
}

/** For the month's forecast: each plan's share (still expected, or what its charge came to). */
export async function plannedForMonth(pool, month, { future }) {
  const { items } = await listPlanned(pool, month);
  const ymOf = (d) => (d ? new Date(d).toLocaleDateString('sv-SE', { timeZone: 'Asia/Jerusalem' }).slice(0, 7) : null);
  return items.map((i) => ({
    id: i.id, name: i.name, amount: i.amount, expected_date: i.expected_date, linked: Boolean(i.tx_id), tx_amount: i.tx_amount,
    // an open plan is expected while the month is still ahead; a linked one is counted by its charge's own month
    open: !i.tx_id && future ? r2(i.amount) : 0,
    counted: i.tx_id && ymOf(i.tx_budget_date) === month ? r2(i.tx_amount) : 0,
  }));
}
