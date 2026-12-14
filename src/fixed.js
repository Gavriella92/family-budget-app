// Fixed monthly payments: what's expected, what already left, what's still to come,
// and a forecast of what will be left at the end of the month.
import { LOAN_SQL } from './loans.js';
import { norm, isP2P, alignChargeDate, topBillingDay, budgetContext, nextChargeDate } from './classify.js';
import { monthSummary } from './budget.js';
import { monthIncome } from './income.js';
import { isBankId, BANK_SQL_RE } from './providers.js';

const MONTH = `date_trunc('month', ($1::timestamptz) AT TIME ZONE 'Asia/Jerusalem') AT TIME ZONE 'Asia/Jerusalem'`;
const ym = (d) => new Date(d).toLocaleDateString('sv-SE', { timeZone: 'Asia/Jerusalem' }).slice(0, 7);
const dayIL = (d) => Number(new Date(d).toLocaleDateString('sv-SE', { timeZone: 'Asia/Jerusalem' }).slice(8, 10));
const r2 = (x) => Math.round(x * 100) / 100;

async function fixedParent(pool) {
  return (await pool.query(`SELECT id FROM categories WHERE name='לקבועים' AND parent_id IS NULL`)).rows[0]?.id ?? null;
}

/** SQL column: the family moved this very charge out of the fixed payment its name matches */
export const LEFT_FIXED_SQL = 'fixed_override AS left_fixed';

const matches = (item, t) => {
  // linked by hand (PayBox / Bit) – only to that item
  if (t.fixed_item_id) return String(t.fixed_item_id) === String(item.id);
  // moved by hand out of the fixed section – this charge only, the item's word still catches the rest
  if (t.left_fixed || t.fixed_override) return false;
  const p = norm(item.pattern);
  if (!p || isP2P(t.description)) return false;
  if (norm(t.description).includes(p) || norm(t.memo).includes(p)) return true;
  // Same merchant written a little differently ("SPOTIFYIL STOCKHOLM" vs "SPOTIFY P4E6C0 STOCKHOLM").
  const d = norm(derivePattern(t.description));
  return d.length >= 5 && p.length >= 5 && /^[a-z]/.test(d) && (p.startsWith(d) || d.startsWith(p));
};

const ilDate = (d) => new Date(d).toLocaleDateString('sv-SE', { timeZone: 'Asia/Jerusalem' });
const prevMonth = (m) => { let [y, mo] = m.split('-').map(Number); mo -= 1; if (!mo) { mo = 12; y -= 1; } return `${y}-${String(mo).padStart(2, '0')}`; };
const dayOf = (m, d) => {
  const [y, mo] = m.split('-').map(Number);
  return `${m}-${String(Math.min(d, new Date(Date.UTC(y, mo, 0)).getUTCDate())).padStart(2, '0')}`;
};
const addDays = (iso, n) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10);

/**
 * Items with their status in a month. Any difference of ₪1+ is "changed" (shown); more than ₪5 and 3% is "big" (push alert).
 * For each item: due_date = when the charge itself is expected (on the card: the purchase date in this billing cycle),
 * bank_date = when the money leaves the bank account. paid_state: 'bank' = already left the bank, 'card' = on the card, leaves on bank_date.
 */
export async function fixedStatus(pool, when = new Date(), { today = new Date() } = {}) {
  const { budgetContext } = await import('./classify.js');
  const ctx = await budgetContext(pool);
  const chargeMode = ctx.mode === 'charge';
  const items = (await pool.query(
    `SELECT f.*, c.name AS category_name, c.icon AS category_icon FROM fixed_items f
       LEFT JOIN categories c ON c.id = f.category_id ORDER BY f.expected_day NULLS LAST, f.sort_order, f.id`)).rows;
  const { rows: txs } = await pool.query(
    `SELECT id, description, memo, fixed_item_id, ${LEFT_FIXED_SQL}, provider, account_number, status, processed_date, budget_amount, txn_date, budget_date,
            installment_number, installment_total, note, NULLIF(raw->'dealData'->>'interestAmount', '')::numeric AS interest, ${LOAN_SQL} AS loan_sn FROM transactions
      WHERE NOT excluded AND budget_date >= ${MONTH} AND budget_date < ${MONTH} + interval '1 month'`, [when]);
  const month = ym(when);
  const calMonth = ym(today);
  const todayStr = ilDate(today);
  // how each item is usually paid (bank debit or card), from its latest charge
  const { rows: hist } = await pool.query(
    `SELECT id, description, memo, fixed_item_id, ${LEFT_FIXED_SQL}, provider, account_number, txn_date, budget_date,
            NULLIF(raw->'dealData'->>'interestAmount', '')::numeric AS interest, ${LOAN_SQL} AS loan_sn FROM transactions
      WHERE NOT excluded AND txn_date > now() - interval '150 days' ORDER BY txn_date DESC`);
  const leftBank = (t) => isBankId(t.provider) || (t.status === 'completed' && t.processed_date && new Date(t.processed_date) <= today);
  const bankDateOf = (t) => ilDate(isBankId(t.provider) ? t.txn_date : (t.processed_date && new Date(t.processed_date) > today ? t.processed_date : (t.processed_date || t.budget_date)));

  // a payment with an end (installments, a loan) isn't expected after its last month
  const live = items.filter((it) => !it.ends_month || month <= it.ends_month);
  const out = live.map((it) => {
    const hit = txs.filter((t) => matches(it, t)).sort((x, y) => new Date(y.txn_date) - new Date(x.txn_date));
    const via = hit[0] || hist.find((t) => matches(it, t)) || null;
    // how it's paid: what the family set, else its charges, else PayBox (always on a card)
    const payVia = it.pay_via || (via ? (isBankId(via.provider) ? 'bank' : 'card') : /paybox|פייבוקס/i.test(`${it.name} ${it.pattern || ''}`) ? 'card' : null);
    const isCard = payVia === 'card';
    const viaCard = isCard && via && !isBankId(via.provider) ? via : null; // the card it went on, when known
    const billDay = isCard ? (viaCard ? (ctx.billingDay.get(`${viaCard.provider}|${viaCard.account_number}`) ?? 2) : (topBillingDay(ctx.billingDay) ?? 2)) : null;
    const paid = r2(hit.reduce((s, t) => s + Number(t.budget_amount || 0), 0));
    const expected = it.expected_amount === null ? null : Number(it.expected_amount);

    // when it should happen in this month's budget
    let dueDate = null;
    let bankDate = null;
    if (it.expected_day) {
      if (isCard && chargeMode && billDay > 0) {
        bankDate = ilDate(alignChargeDate(ctx, viaCard?.provider, viaCard?.account_number, new Date(`${dayOf(month, billDay)}T12:00:00+02:00`)));
        // the purchase that this month's card charge covers: before the charge day → this month, otherwise last month
        dueDate = it.expected_day < billDay ? dayOf(month, it.expected_day) : dayOf(prevMonth(month), it.expected_day);
      } else {
        dueDate = dayOf(month, it.expected_day);
        bankDate = isCard && billDay > 0 ? null : dueDate;
      }
    }

    let status;
    let paidState = null;
    let elsewhere = null;
    if (hit.length) {
      status = 'paid';
      paidState = hit.every(leftBank) ? 'bank' : 'card';
      bankDate = hit.map(bankDateOf).sort().at(-1);
    } else if (dueDate && addDays(dueDate, 3) < todayStr) {
      status = month < calMonth ? 'missed' : 'late';
    } else if (month < calMonth) {
      status = 'missed';
    } else {
      status = 'pending';
    }
    if (!hit.length && dueDate) {
      // a matching charge around the expected date that was counted in another month
      const near = hist.find((t) => matches(it, t) && Math.abs(Date.parse(ilDate(t.txn_date)) - Date.parse(dueDate)) <= 7 * 86400000);
      if (near) {
        elsewhere = { date: ilDate(near.txn_date), month: ym(near.budget_date) };
        if (status !== 'missed') status = 'elsewhere'; // already charged – counted in another month
      }
    }
    const diff = hit.length && expected !== null ? r2(paid - expected) : 0;
    const changed = Math.abs(diff) >= 1;
    const big = Math.abs(diff) > 5 && Math.abs(diff) > Math.abs(expected || 0) * 0.03;
    return {
      id: it.id, name: it.name, pattern: it.pattern, category_id: it.category_id, category_name: it.category_name, note: it.note || null,
      icon: it.category_icon, expected, expected_day: it.expected_day, ends_month: it.ends_month, status, paid, diff, changed, big,
      due_date: dueDate, bank_date: bankDate, via_bank: payVia ? !isCard : null, pay_via: it.pay_via || null, paid_state: paidState, elsewhere,
      via_card: viaCard ? { provider: viaCard.provider, account: viaCard.account_number } : null,
      paid_date: hit.length ? new Date(Math.max(...hit.map((t) => new Date(t.txn_date).getTime()))) : null,
      lines: hit.map((t) => String(t.id)),
      // interest on this month's charges – or, before it's charged, on its last charge
      interest: r2((hit.length ? hit : via ? [via] : []).reduce((a, t) => a + (Number(t.interest) || 0), 0)) || 0,
      // the charge's own details, shown on the row like in the lists: 5/12, the family's note
      installment: hit.length === 1 && hit[0].installment_total ? `${hit[0].installment_number}/${hit[0].installment_total}` : null,
      notes: hit.map((t) => t.note).filter(Boolean),
      // the bank loan it pays (principal / interest lines of one loan share its number)
      loan_sn: (hit[0] || via)?.loan_sn || null,
    };
  });
  return out;
}

/**
 * Forecast for a month: income (actual if arrived, otherwise expected) minus
 *  - fixed: what already left + expected items that haven't left yet,
 *  - budgeted variable categories: the larger of budget and actual,
 *  - everything else (cash, unclassified…): actual.
 */
export async function monthForecast(pool, when = new Date(), opts = {}) {
  const month = ym(when);
  const nowMonth = opts.currentMonth || ym(new Date());
  // Charge-date months: a month's card bill can be done (the open month moved on) while its
  // calendar days – salaries, bank debits – are still ahead. It stays a forecast until both end.
  const cardsOpen = month >= nowMonth;
  const future = cardsOpen || month >= ym(new Date());
  const { plannedCategoryId, plannedForMonth } = await import('./planned.js');
  const [summary, income, items, fixedId, plannedId] = await Promise.all([
    monthSummary(pool, when), monthIncome(pool, when), fixedStatus(pool, when, opts), fixedParent(pool), plannedCategoryId(pool)]);
  const plans = await plannedForMonth(pool, month, { future });

  const incomeLines = income.sources.map((s) => {
    const actual = Number(s.actual);
    const expected = s.expected === null ? null : Number(s.expected);
    const seen = s.lines === 0 && future ? s.seen_in_balance : null; // in the balance, not listed yet
    const value = s.lines > 0 || !future ? actual : seen ? seen.amount : (expected ?? 0);
    return { name: s.name, icon: s.icon, actual, expected, value, arrived: s.lines > 0 || Boolean(seen), byBalance: Boolean(seen), estimated: Boolean(s.estimated) };
  });
  const otherIncome = Number(income.other.actual);
  const incomeTotal = r2(incomeLines.reduce((s, x) => s + x.value, 0) + otherIncome);

  const fixedCat = summary.find((c) => c.id === fixedId);
  const fixedActual = fixedCat ? Number(fixedCat.spent) : 0;
  // after the month's card bill, only what still comes straight from the bank
  const pendingItems = future ? items.filter((i) => ['pending', 'late'].includes(i.status) && i.expected && (cardsOpen || i.via_bank !== false)) : [];
  const fixedPending = r2(pendingItems.reduce((s, i) => s + i.expected, 0));

  // planned one-time expenses: their own section – charges linked to them, and those still expected
  const plannedCat = plannedId ? summary.find((c) => c.id === plannedId) : null;
  const plannedSpent = plannedCat ? Number(plannedCat.spent) : 0;
  const plannedOpen = r2(plans.reduce((a, p) => a + p.open, 0));
  const others = summary.filter((c) => c.id !== fixedId && c.id !== plannedId).map((c) => {
    const spent = Number(c.spent);
    const budget = c.budget === null ? null : Number(c.budget);
    // the rest of a budget can still be spent only while the month's card bill is open
    const value = cardsOpen && budget !== null ? Math.max(budget, spent) : spent;
    return { id: c.id, name: c.name, icon: c.icon, spent, budget, value };
  });
  const othersTotal = r2(others.reduce((s, x) => s + x.value, 0));
  const expenses = r2(fixedActual + fixedPending + othersTotal + plannedSpent + plannedOpen);
  return {
    month,
    future,
    cardsOpen,
    income: { total: incomeTotal, lines: incomeLines, other: otherIncome },
    fixed: { actual: fixedActual, pending: fixedPending, pendingItems: pendingItems.map((i) => ({ name: i.name, expected: i.expected, day: i.expected_day })), total: r2(fixedActual + fixedPending) },
    categories: others,
    planned: { items: plans, spent: plannedSpent, open: plannedOpen, total: r2(plannedSpent + plannedOpen), categoryId: plannedId },
    // each fixed payment's share (paid, or still expected) – for the "what changed" log
    fixedParts: items.map((i) => ({ id: i.id, name: i.name, expected: i.expected, paid: i.status === 'paid' ? i.paid : null, tx: i.lines?.at(-1) || null,
      value: i.status === 'paid' ? i.paid : pendingItems.includes(i) ? i.expected : 0 })),
    expenses,
    left: r2(incomeTotal - expenses),
  };
}

/**
 * A stable word to recognise a payment month after month.
 * Card lines often carry a changing code ("SPOTIFY P4982E16C0 STOCKHOLM SE"), so for Latin
 * descriptions we keep the first word; Hebrew descriptions are kept without numbers.
 */
export function derivePattern(description) {
  const d = String(description || '').replace(/\s+/g, ' ').trim();
  if (/[A-Za-z]/.test(d) && !/[\u0590-\u05FF]/.test(d)) {
    const words = d.split(' ');
    const first = words[0].replace(/[*]+$/, '');
    // payment gateways carry the real merchant in the next word ("PAYPAL *FACEBOOK", "GOOGLE *YouTube")
    if (/^(PAYPAL|GOOGLE|AMZN|AMAZON|PAYBOX|BIT|SQ|SP|PADDLE|STRIPE)$/i.test(first) && words[1]) return `${words[0]} ${words[1]}`;
    return first.length >= 3 ? first : words.slice(0, 2).join(' ');
  }
  return d.replace(/[0-9]{3,}/g, '').replace(/\s+/g, ' ').trim();
}
export const prettyName = (description) => String(description || '')
  .replace(/\b[A-Z0-9]*\d[A-Z0-9]{3,}\b/g, '').replace(/\s+/g, ' ').trim();


/**
 * Build/extend the list of fixed payments from history: every merchant in "לקבועים" becomes an
 * expected monthly payment. Runs after every sync; items the family deleted are not re-added.
 */
/** Keep each item under the sub-section of its latest charge (the family may move a charge to another sub-section). */
export async function syncItemCategories(pool) {
  const fixedId = await fixedParent(pool);
  if (!fixedId) return 0;
  const items = (await pool.query('SELECT id, pattern, category_id FROM fixed_items')).rows;
  const { rows: txs } = await pool.query(
    `SELECT t.description, t.memo, t.fixed_item_id, t.category_id FROM transactions t JOIN categories c ON c.id = t.category_id
      WHERE NOT t.excluded AND (c.id = $1 OR c.parent_id = $1) AND t.txn_date > now() - interval '120 days'
      ORDER BY t.txn_date DESC, t.id DESC`, [fixedId]);
  let n = 0;
  for (const it of items) {
    const t = txs.find((x) => matches(it, x));
    // a charge left under "לקבועים" itself never pulls an item out of the sub-section it was put in
    if (t && String(t.category_id) !== String(it.category_id) && String(t.category_id) !== String(fixedId)) {
      await pool.query('UPDATE fixed_items SET category_id=$2 WHERE id=$1', [it.id, t.category_id]);
      n++;
    }
  }
  return n;
}

/** Put an item (and its recent charges) under a sub-section of "לקבועים". */
export async function setItemCategory(pool, id, categoryId) {
  const fixedId = await fixedParent(pool);
  const cat = (await pool.query('SELECT id FROM categories WHERE id=$1 AND (id=$2 OR parent_id=$2)', [categoryId, fixedId])).rows[0];
  if (!cat) return false;
  const it = (await pool.query('SELECT id, pattern FROM fixed_items WHERE id=$1', [id])).rows[0];
  if (!it) return false;
  await pool.query('UPDATE fixed_items SET category_id=$2 WHERE id=$1', [id, cat.id]);
  if (it.pattern) {
    const fam = (await pool.query(`SELECT id, merchant_pattern FROM rules WHERE created_by IS DISTINCT FROM 'seed' AND exclude_reason IS NULL`)).rows;
    const p2 = norm(it.pattern);
    const same = fam.filter((r) => { const m = norm(r.merchant_pattern); return m.includes(p2) || p2.includes(m); }).map((r) => r.id);
    if (same.length) await pool.query('UPDATE rules SET category_id=$2 WHERE id = ANY($1::int[])', [same, cat.id]);
  }
  const { rows } = await pool.query(
    `SELECT t.id, t.description, t.memo, t.fixed_item_id FROM transactions t JOIN categories c ON c.id = t.category_id
      WHERE NOT t.excluded AND (c.id = $1 OR c.parent_id = $1) AND t.txn_date > now() - interval '120 days'`, [fixedId]);
  const ids = rows.filter((t) => matches(it, t)).map((t) => t.id);
  if (ids.length) {
    await pool.query(`UPDATE transactions SET category_id=$2, category_source='user', updated_at=now() WHERE id = ANY($1::bigint[])`, [ids, cat.id]);
  }
  return true;
}

/** The fixed item whose word catches this charge (ignoring a hand override); P2P never */
export function itemByWord(items, t) {
  return items.find((it) => matches(it, { ...t, fixed_item_id: null, fixed_override: false, left_fixed: false })) || null;
}

/** Link a charge (usually PayBox / Bit) to a fixed payment by hand; itemId null unlinks. */
export async function linkTxToItem(pool, txId, itemId) {
  if (!itemId) {
    await pool.query('UPDATE transactions SET fixed_item_id=NULL WHERE id=$1', [txId]);
    return true;
  }
  const it = (await pool.query('SELECT id, category_id FROM fixed_items WHERE id=$1', [itemId])).rows[0];
  if (!it) return false;
  const cat = it.category_id ?? await fixedParent(pool);
  await pool.query(
    `UPDATE transactions SET fixed_item_id=$2, category_id=$3, category_source='user', excluded=false, exclude_reason=NULL, fixed_override=false, updated_at=now() WHERE id=$1`,
    [txId, it.id, cat]);
  return true;
}

/** Old automatic items made from "PAYBOX"/"BIT" would catch every transfer – remove them. */
export async function removeP2PAutoItems(pool) {
  await pool.query(`DELETE FROM fixed_items WHERE auto AND NOT user_edited AND pattern ~* '^(paybox|bit|פייבוקס|ביט)'`);
}

export async function detectFixedItems(pool) {
  const fixedId = await fixedParent(pool);
  if (!fixedId) return { added: 0 };
  const { rows } = await pool.query(
    `SELECT t.description, t.memo, t.fixed_item_id, t.provider, t.category_id, t.budget_amount, t.txn_date, t.installment_total, c.name AS sub
       FROM transactions t JOIN categories c ON c.id = t.category_id
      WHERE NOT t.excluded AND (c.id = $1 OR c.parent_id = $1) AND t.txn_date > now() - interval '120 days'
      ORDER BY t.txn_date`, [fixedId]);
  const ignored = new Set((await pool.query('SELECT pattern FROM fixed_items_ignored')).rows.map((r) => norm(r.pattern)));
  const existing = (await pool.query('SELECT pattern FROM fixed_items')).rows.map((r) => norm(r.pattern));
  const groups = new Map();
  for (const t of rows) {
    if (isP2P(t.description) || t.fixed_item_id) continue;
    const key = derivePattern(t.description);
    if (!key) continue;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(t);
  }
  let added = 0;
  let order = (await pool.query('SELECT COALESCE(max(sort_order), 0) AS m FROM fixed_items')).rows[0].m;
  for (const [pattern, list] of groups) {
    const np = norm(pattern);
    if (ignored.has(np)) continue;
    // already covered by an item (same word, or an older item with the full description)
    if (existing.some((e) => e === np || e.includes(np) || np.includes(e))) continue;
    const last = list.at(-1);
    // Everything the family keeps under "לקבועים" is treated as a fixed payment.
    // (A one-off, like a car repair, belongs in another category – or can be removed from the list.)
    // expected = everything that matched in the latest month (e.g. a mortgage paid in two lines)
    const lastMonth = ym(last.txn_date);
    const amount = r2(list.filter((t) => ym(t.txn_date) === lastMonth).reduce((a, t) => a + Number(t.budget_amount || 0), 0));
    if (amount <= 0) continue;
    const r = await pool.query(
      `INSERT INTO fixed_items (name, pattern, expected_amount, expected_day, category_id, sort_order, auto)
       VALUES ($1, $2, $3, $4, $5, $6, true) ON CONFLICT (lower(pattern)) DO NOTHING`,
      [prettyName(last.description) || pattern, pattern, amount, dayIL(last.txn_date), last.category_id, ++order]);
    added += r.rowCount;
    existing.push(np);
  }
  await syncItemCategories(pool);
  return { added };
}

/**
 * One-time repair for items detected by the first version: stable pattern (no changing codes)
 * and expected amount = all lines of the latest month. Items the family edited are left alone.
 */
export async function repairAutoItems(pool) {
  const items = (await pool.query('SELECT * FROM fixed_items WHERE auto AND NOT user_edited')).rows;
  for (const it of items) {
    const pattern = derivePattern(it.pattern);
    const { rows } = await pool.query(
      `SELECT budget_amount, txn_date, description, memo FROM transactions
        WHERE NOT excluded AND txn_date > now() - interval '120 days' ORDER BY txn_date`);
    const hits = rows.filter((t) => norm(t.description).includes(norm(pattern)) || norm(t.memo).includes(norm(pattern)));
    if (!hits.length) continue;
    const lastMonth = ym(hits.at(-1).txn_date);
    const amount = r2(hits.filter((t) => ym(t.txn_date) === lastMonth).reduce((a, t) => a + Number(t.budget_amount || 0), 0));
    try {
      await pool.query('UPDATE fixed_items SET pattern=$2, expected_amount=$3, name=$4 WHERE id=$1',
        [it.id, pattern, amount > 0 ? amount : it.expected_amount, prettyName(it.name) || it.name]);
    } catch (e) {
      if (e.code === '23505') await pool.query('DELETE FROM fixed_items WHERE id=$1', [it.id]); // duplicate of another item
      else throw e;
    }
  }
}

/** Add one line's payment to the fixed list (from the "➕ קבוע" button). */
export async function fixedItemFromTx(pool, txId) {
  const t = (await pool.query('SELECT * FROM transactions WHERE id=$1', [txId])).rows[0];
  if (!t) return null;
  const pattern = derivePattern(t.description);
  await pool.query('DELETE FROM fixed_items_ignored WHERE lower(pattern)=lower($1)', [pattern]);
  const r = await pool.query(
    `INSERT INTO fixed_items (name, pattern, expected_amount, expected_day, category_id, sort_order, user_edited)
     VALUES ($1, $2, $3, $4, $5, COALESCE((SELECT max(sort_order) + 1 FROM fixed_items), 1), true)
     ON CONFLICT (lower(pattern)) DO NOTHING RETURNING id`,
    [prettyName(t.description) || pattern, pattern, t.budget_amount, dayIL(t.txn_date), t.category_id]);
  return r.rowCount ? r.rows[0].id : null;
}

/**
 * Where the bank balance is heading by the end of the open month:
 * balance now + income still to arrive − card charges still to leave − fixed bank debits still to leave.
 * Purchases that haven't happened yet are not guessed.
 */
export async function balanceForecast(pool, { openMonth, bankTotal, today = new Date(), cardsMonth = null } = {}) {
  const todayStr = today.toLocaleDateString('sv-SE', { timeZone: 'Asia/Jerusalem' });
  const calMonth = todayStr.slice(0, 7);
  const cur = openMonth || calMonth;
  const [y, m] = cur.split('-').map(Number);
  const until = `${cur}-${String(new Date(Date.UTC(y, m, 0)).getUTCDate()).padStart(2, '0')}`;
  const mid = (ymStr) => new Date(`${ymStr}-15T12:00:00+02:00`);
  const lines = [];

  // income that hasn't arrived yet – this month, and what's still due in the months before it
  // (looking at January from December: December's allowance on the 20th too)
  const incMonths = calMonth < cur ? [calMonth, cur] : [cur];
  for (const mo of incMonths) {
    const inc = await monthIncome(pool, mid(mo));
    for (const s of inc.sources) {
      if (s.lines || !Number(s.expected) || s.seen_in_balance) continue; // already in the balance
      if (mo !== cur && (!s.expected_date || s.expected_date < todayStr)) continue;
      lines.push({ kind: 'income', icon: s.icon || '💰', name: s.name, amount: Number(s.expected), date: s.expected_date, note: s.estimated ? '≈ משוער' : undefined });
    }
  }

  // card charges that haven't left the bank, by charge date (only those until the end of the month)
  const { rows: byCard } = await pool.query(
    `SELECT (COALESCE(CASE WHEN processed_date > now() THEN processed_date END, budget_date) AT TIME ZONE 'Asia/Jerusalem')::date::text AS d,
            provider, account_number AS account,
            SUM(CASE WHEN excluded THEN -charged_amount ELSE budget_amount END)::numeric(12,2) AS amount, COUNT(*)::int AS n
       FROM transactions
      WHERE provider !~ '${BANK_SQL_RE}' AND ((NOT excluded AND budget_amount IS NOT NULL) OR exclude_reason = 'income')
        AND (status = 'pending' OR processed_date > now())
      GROUP BY 1, 2, 3 ORDER BY 1`);
  const cards = [];
  for (const r of byCard) {
    let c = cards.find((x) => x.d === r.d);
    if (!c) cards.push(c = { d: r.d, amount: 0, n: 0, cards: [] });
    c.amount += Number(r.amount); c.n += r.n;
    c.cards.push({ provider: r.provider, account: r.account, amount: -r2(r.amount), n: r.n });
  }
  const soon = cards.filter((c) => c.d < todayStr);
  const soonSum = soon.reduce((a, c) => a + Number(c.amount), 0);
  if (soonSum) lines.push({ kind: 'cards', icon: '💳', name: 'קניות בכרטיס שעוד לא ירדו', amount: -r2(soonSum), date: null, note: 'בימים הקרובים' });
  const cardLine = new Map();
  const cardLineFor = (d) => {
    if (!cardLine.has(d)) {
      const l = { kind: 'cards', icon: '💳', name: 'חיוב כרטיסי אשראי', amount: 0, date: d, known: 0, n: 0, expected: [], cards: [] };
      cardLine.set(d, l);
      lines.push(l);
    }
    return cardLine.get(d);
  };
  for (const c of cards.filter((x) => x.d >= todayStr && x.d <= until)) {
    const l = cardLineFor(c.d);
    l.known = -Number(c.amount);
    l.n = c.n;
    l.cards = c.cards;
    l.amount += l.known;
  }
  const later = cards.filter((x) => x.d > until).reduce((a, c) => a + Number(c.amount), 0);

  // fixed payments that come straight from the bank and haven't left yet
  const months = calMonth < cur ? [calMonth, cur] : [cur];
  const cardNoDate = []; // on a card, but no charge date to place it by
  for (const mo of months) {
    for (const it of await fixedStatus(pool, mid(mo), { today })) {
      if (it.status === 'paid' || it.status === 'missed' || !it.expected || it.elsewhere) continue;
      // no day set (a Bit/PayBox payment, say): still expected this month – shown at its end
      const undated = !it.bank_date && !it.due_date && mo === cur;
      const d = it.bank_date || it.due_date || (undated ? until : null);
      if (!d || d > until || (d < todayStr && mo !== cur)) continue;
      if (it.via_bank === false) {
        // on a card: part of that card charge, not a separate debit
        if (!it.bank_date) { if (mo === cur) cardNoDate.push(it); continue; }
        if (it.bank_date < todayStr) continue; // that card bill has already gone out
        const l = cardLineFor(it.bank_date);
        l.expected.push({ name: it.name, amount: -it.expected, date: it.due_date, card: it.via_card });
        l.amount -= it.expected;
        continue;
      }
      lines.push({ kind: 'fixed', icon: '🏦', name: it.name, amount: -it.expected, date: d, late: it.status === 'late', note: undated ? 'בלי יום קבוע' : undefined });
    }
  }
  // planned one-time expenses still to come. Paid by card (or Bit / PayBox, which charge a card – the default):
  // part of the first card charge after its date. Cash or a transfer: from the bank on its date.
  // Which budget month it belongs to doesn't matter here – only when the money leaves the bank
  // (in charge mode a December purchase is January's, but cash on 14.12 leaves in December).
  const plannedLater = [];
  {
    const { listPlanned } = await import('./planned.js');
    const nextOf = (mo) => { const [yy, mm] = mo.split('-').map(Number); return mm === 12 ? `${yy + 1}-01` : `${yy}-${String(mm + 1).padStart(2, '0')}`; };
    const seen = new Set();
    for (const mo of [...new Set([calMonth, cur, nextOf(cur)])]) {
      for (const p of (await listPlanned(pool, mo)).items) {
        if (p.tx_id || seen.has(p.id)) continue;
        seen.add(p.id);
        // no date: expected sometime in its month – counted only when that month is the one shown
        const d = p.expected_date ? (p.expected_date >= todayStr ? p.expected_date : todayStr) : (p.month === cur ? until : null);
        if (!d || d > until) continue;
        if (p.pay_via === 'bank') { lines.push({ kind: 'planned', icon: '🗓️', name: p.name, amount: -Number(p.amount), date: d, note: 'מתוכנן · מזומן / העברה' }); continue; }
        plannedLater.push({ ...p, d });
      }
    }
  }
  // a card's next charge this month (null: a debit card, unknown, or not before the month ends)
  const ctx = await budgetContext(pool);
  const chargeOf = (provider, account) => {
    const day = ctx.billingDay.get(`${provider}|${account}`);
    if (!day) return null;
    const d = ilDate(alignChargeDate(ctx, provider, account, nextChargeDate(day, today)));
    return d >= todayStr && d <= until ? d : null;
  };
  // planned ones paid by card: the first card charge on/after their date, if it's still this month
  for (const p of plannedLater) {
    const day = topBillingDay(ctx.billingDay);
    const d = day ? ilDate(alignChargeDate(ctx, undefined, undefined, nextChargeDate(day, new Date(`${p.d}T12:00:00+02:00`)))) : until;
    if (d > until) continue;
    const l = cardLineFor(d < todayStr ? todayStr : d);
    l.expected.push({ name: `${p.name} (מתוכנן)`, amount: -Number(p.amount), date: p.d, card: null });
    l.amount -= Number(p.amount);
  }
  // card payments with no charge date of their own (PayBox, say): their card's next charge.
  // When that charge is after the month ends, the money leaves the bank next month – not in this forecast
  // (it used to land on an invented card charge on the month's last day).
  // Billing day unknown (a debit card…): this month's first card charge, else the month's end.
  if (cardNoDate.length) {
    const inMonth = [...cardLine.values()].filter((l) => l.date?.startsWith(cur)).sort((a, b) => (a.date < b.date ? -1 : 1));
    const nextCharge = (card) => {
      const day = card ? ctx.billingDay.get(`${card.provider}|${card.account}`) : topBillingDay(ctx.billingDay);
      if (!day) return null;
      const d = ilDate(alignChargeDate(ctx, card?.provider, card?.account, nextChargeDate(day, today)));
      return d > until ? 'later' : d;
    };
    for (const it of cardNoDate) {
      const d = nextCharge(it.via_card);
      if (d === 'later') continue;
      const l = d ? cardLineFor(d) : (inMonth[0] || cardLineFor(until));
      l.expected.push({ name: it.name, amount: -it.expected, date: it.due_date, card: it.via_card });
      l.amount -= it.expected;
    }
  }

  // The budget still left in variable categories (supermarket, fuel…) of a month whose card bill
  // is still open: it will be bought and charged with that bill.
  if (cardsMonth && cur >= cardsMonth) {
    const fc = await monthForecast(pool, mid(cur), { currentMonth: cardsMonth, today });
    const leftCats = fc.categories.filter((c) => (c.value || 0) - (c.spent || 0) > 0.5);
    if (leftCats.length) {
      const firstLine = () => {
        const inMonth = [...cardLine.values()].filter((l) => l.date?.startsWith(cur)).sort((a, b) => (a.date < b.date ? -1 : 1));
        return inMonth[0] || cardLineFor(`${cur}-${String(Math.min(28, Number(fc.chargeDay) || 2)).padStart(2, '0')}`);
      };
      // Which card each category is usually paid with (the last three months), and that card's
      // next charge this month: the budget left is split between the charges by those shares.
      const { rows: usage } = await pool.query(
        `SELECT COALESCE(c.parent_id, c.id) AS cat, t.provider, t.account_number AS account, SUM(t.budget_amount)::float AS amount
           FROM transactions t JOIN categories c ON c.id = t.category_id
          WHERE t.provider !~ '${BANK_SQL_RE}' AND NOT t.excluded AND t.budget_amount > 0 AND t.txn_date > now() - interval '92 days'
          GROUP BY 1, 2, 3`);
      const add = (l, c, amount) => {
        if (amount < 0.5) return;
        l.budget = r2((l.budget || 0) + amount);
        (l.budgetCats ||= []).push({ name: c.name, icon: c.icon, left: r2(amount) });
        l.amount -= amount;
        return true;
      };
      // each category whole, in the charge of the card most of it went on (not split between charges)
      for (const c of leftCats) {
        const left = r2(c.value - c.spent);
        const main = usage.filter((u) => String(u.cat) === String(c.id)).sort((a, b) => b.amount - a.amount)[0];
        const d = main ? chargeOf(main.provider, main.account) : null;
        const l = d ? cardLineFor(d) : firstLine();
        if (d && !l.cards.some((x) => x.provider === main.provider && x.account === main.account)) l.cards.push({ provider: main.provider, account: main.account, amount: 0, n: 0 });
        add(l, c, left);
      }
      // one entry per category in each charge
      for (const l of cardLine.values()) {
        if (!l.budgetCats) continue;
        const m = new Map();
        for (const b of l.budgetCats) { const x = m.get(b.name); if (x) x.left = r2(x.left + b.left); else m.set(b.name, { ...b }); }
        l.budgetCats = [...m.values()].sort((a, b) => b.left - a.left);
      }
    }
  }

  for (const l of cardLine.values()) { l.amount = r2(l.amount); l.known = r2(l.known); }
  lines.sort((a, b) => (a.date || '0000') < (b.date || '0000') ? -1 : 1);
  const change = r2(lines.reduce((a, l) => a + l.amount, 0));
  return { until, lines, change, total: bankTotal === undefined ? null : r2(bankTotal + change), cardsLater: r2(later) };
}

/** Which fixed item a line belongs to (or null), and its past charges */
export async function fixedItemOfTx(pool, t) {
  const items = (await pool.query('SELECT * FROM fixed_items ORDER BY id')).rows;
  return items.find((it) => matches(it, t)) || null;
}

export async function chargesOfItem(pool, item, { limit = 24, exceptId = null } = {}) {
  const { rows } = await pool.query(
    `SELECT id, description, memo, fixed_item_id, ${LEFT_FIXED_SQL}, txn_date, status, budget_amount, charged_amount, provider, account_number
       FROM transactions WHERE txn_date > now() - interval '400 days' AND COALESCE(exclude_reason, '') NOT IN ('loan_in', 'income')
      ORDER BY txn_date DESC, id DESC`);
  return rows.filter((t) => String(t.id) !== String(exceptId) && matches(item, t)).slice(0, limit);
}
