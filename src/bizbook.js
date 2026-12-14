// The business book: the lines of the business account(s) with the business's own categories,
// events (each party: what came in, what went out, what's still owed to suppliers) and a summary for
// the home screen. The household tables are not touched – the business is out of the budget.
import { businessAccounts, transferPairs, acctKey } from './business.js';
import { BANK_SQL_RE } from './providers.js';

const IL = 'Asia/Jerusalem';
// the bank's own charges: "עמל.ערוץ ישיר", "עמלת העברה", "דמי ניהול חשבון", "החזר עמלה"…
const BANK_FEE = /(^|\s)עמל(ה|ת|ות)?(\.|\s|$)|עמל\.|דמי (ניהול ח|טיפול|פנקס)|דמי כרטיס|ריבית חובה|עמלת/;
const P2P = /paybox|פייבוקס|(^|\s)bit(\s|$)|(^|\s)ביט(\s|$)|העבר|העב\./i;

/** The words a line is known by: the description, and for PayBox/Bit/transfers also who (the memo). Digits go. */
export function ruleKey(t) {
  const n = (s) => String(s || '').toLowerCase().replace(/[0-9#*\-_/.,:()'"״׳]+/g, ' ').replace(/\s+/g, ' ').trim();
  const d = n(t.description);
  return P2P.test(t.description || '') && n(t.memo) ? `${d}|${n(t.memo)}` : d;
}

/** "YYYY-MM" → [start, end) as Israel-time dates */
const monthRange = (m) => {
  const [y, mo] = m.split('-').map(Number);
  const next = mo === 12 ? `${y + 1}-01` : `${y}-${String(mo + 1).padStart(2, '0')}`;
  return [`${m}-01`, `${next}-01`];
};
export const thisMonth = () => new Date().toLocaleDateString('sv-SE', { timeZone: IL }).slice(0, 7);

/**
 * Business lines (with their category, event and supplier line; learned category when none was set;
 * home↔business transfers marked: kind 'from_home' | 'to_home'). where: extra SQL on t, params from $2.
 */
export async function bizLines(pool, { where = 'TRUE', params = [] } = {}) {
  const keys = [...(await businessAccounts(pool))];
  if (!keys.length) return [];
  const { rows } = await pool.query(
    `SELECT t.id, t.provider, t.account_number, t.txn_date, t.description, t.memo, t.charged_amount::float AS amount, t.status,
            b.category_id, b.event_id, b.line_id
       FROM transactions t LEFT JOIN biz_tx b ON b.tx_id = t.id
      WHERE t.provider || '|' || t.account_number = ANY($1::text[]) AND t.status <> 'cancelled' AND (${where})
      ORDER BY t.txn_date DESC, t.id DESC`, [keys, ...params]);
  if (!rows.length) return [];
  const rules = new Map((await pool.query('SELECT pattern, category_id, line_name FROM biz_rules')).rows.map((r) => [r.pattern, r]));
  // the bank's own fees (and their refunds) go to "עמלות בנק" by themselves, when nothing else was learned
  const feeCat = (await pool.query(`SELECT id FROM biz_categories WHERE name = 'עמלות בנק'`)).rows[0]?.id ?? null;
  // money between the house and the business: not the business's income or expense
  const from = rows.reduce((a, r) => (r.txn_date < a ? r.txn_date : a), rows[0].txn_date);
  const bank = (await pool.query(
    `SELECT id, provider, account_number, txn_date, charged_amount, description, memo FROM transactions
      WHERE provider ~ '${BANK_SQL_RE}' AND status <> 'cancelled' AND txn_date >= $1::timestamptz - interval '5 days'`, [from])).rows;
  const pairs = transferPairs(bank, new Set(keys));
  return rows.map((r) => {
    const rule = rules.get(ruleKey(r)) || (feeCat && BANK_FEE.test(`${r.description || ''} ${r.memo || ''}`) ? { category_id: feeCat } : null);
    const pair = pairs.get(r.id);
    const transfer = pair?.kind === 'business' ? (r.amount > 0 ? 'from_home' : 'to_home') : null;
    return { ...r, id: Number(r.id), category_id: r.category_id ?? rule?.category_id ?? null, category_auto: r.category_id == null && rule?.category_id != null,
      supplier: rule?.line_name || null, transfer };
  });
}

const sumIn = (ls) => ls.filter((t) => !t.transfer && t.amount > 0).reduce((a, t) => a + t.amount, 0);
const sumOut = (ls) => ls.filter((t) => !t.transfer && t.amount < 0).reduce((a, t) => a - t.amount, 0);
const r2 = (n) => Math.round(n * 100) / 100;

export async function bizName(pool) {
  return (await pool.query(`SELECT value FROM app_meta WHERE key='business_name'`)).rows[0]?.value || null;
}

async function balances(pool) {
  const keys = [...(await businessAccounts(pool))];
  if (!keys.length) return { accounts: [], balance: null };
  const names = JSON.parse((await pool.query(`SELECT value FROM app_meta WHERE key='account_names'`)).rows[0]?.value || '{}');
  const { rows } = await pool.query(
    `SELECT provider, account_number, balance::float AS balance, updated_at FROM account_balances WHERE provider || '|' || account_number = ANY($1::text[])`, [keys]);
  const accounts = keys.map((k) => {
    const [provider, account_number] = k.split('|');
    const b = rows.find((r) => r.provider === provider && r.account_number === account_number);
    return { key: k, provider, account_number, name: names[k] || null, balance: b?.balance ?? null, updated_at: b?.updated_at ?? null };
  });
  const known = accounts.filter((a) => a.balance != null);
  return { accounts, balance: known.length ? r2(known.reduce((a, b) => a + b.balance, 0)) : null };
}

/** Each event with its money: in, out, profit, agreed with suppliers, still to pay. */
export async function eventsWithTotals(pool, lines = null) {
  const evs = (await pool.query(`SELECT id, name, to_char(event_date, 'YYYY-MM-DD') AS date, venue, note FROM biz_events ORDER BY event_date DESC, id DESC`)).rows;
  if (!evs.length) return [];
  const all = lines || await bizLines(pool, { where: 'b.event_id IS NOT NULL' });
  const sup = (await pool.query('SELECT id, event_id, name, category_id, amount::float AS amount FROM biz_event_lines ORDER BY id')).rows;
  return evs.map((e) => {
    const ls = all.filter((t) => t.event_id === e.id);
    const mine = sup.filter((s) => s.event_id === e.id);
    const paidOf = (s) => -ls.filter((t) => t.line_id === s.id && t.amount < 0).reduce((a, t) => a + t.amount, 0);
    const suppliers = mine.map((s) => ({ ...s, paid: r2(paidOf(s)), left: r2(Math.max(0, s.amount - paidOf(s))) }));
    const income = r2(sumIn(ls)); const expenses = r2(sumOut(ls));
    return { ...e, income, expenses, profit: r2(income - expenses), lines: ls.length, suppliers,
      agreed: r2(suppliers.reduce((a, s) => a + s.amount, 0)), toPay: r2(suppliers.reduce((a, s) => a + s.left, 0)) };
  });
}

/** One calendar month of the business: totals, by category, lines, the last 6 months. */
export async function bizMonth(pool, month = thisMonth()) {
  const [a, b] = monthRange(month);
  const [y, m] = month.split('-').map(Number);
  const six = new Date(Date.UTC(y, m - 6, 15)).toISOString().slice(0, 7);
  const lines = await bizLines(pool, { where: `(t.txn_date AT TIME ZONE '${IL}')::date >= $2::date AND (t.txn_date AT TIME ZONE '${IL}')::date < $3::date`, params: [`${six}-01`, b] });
  const ym = (t) => new Date(t.txn_date).toLocaleDateString('sv-SE', { timeZone: IL }).slice(0, 7);
  const cur = lines.filter((t) => ym(t) === month);
  const months = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(Date.UTC(y, m - 1 - i, 15));
    const k = d.toISOString().slice(0, 7);
    const ls = lines.filter((t) => ym(t) === k);
    months.push({ month: k, in: r2(sumIn(ls)), out: r2(sumOut(ls)) });
  }
  const cats = (await pool.query('SELECT id, name, icon, kind, sort_order FROM biz_categories ORDER BY sort_order, id')).rows;
  const byCat = cats.map((c) => {
    const ls = cur.filter((t) => !t.transfer && t.category_id === c.id);
    return { ...c, amount: r2(ls.reduce((s, t) => s + Math.abs(t.amount), 0)), n: ls.length };
  }).filter((c) => c.n);
  const loose = cur.filter((t) => !t.transfer && t.category_id == null);
  const events = (await pool.query('SELECT id, name FROM biz_events')).rows;
  const evName = new Map(events.map((e) => [e.id, e.name]));
  return {
    month, from: a, name: await bizName(pool), ...(await balances(pool)),
    in: r2(sumIn(cur)), out: r2(sumOut(cur)),
    fromHome: r2(cur.filter((t) => t.transfer === 'from_home').reduce((s, t) => s + t.amount, 0)),
    toHome: r2(-cur.filter((t) => t.transfer === 'to_home').reduce((s, t) => s + t.amount, 0)),
    months, categories: cats, byCat, uncategorized: loose.length,
    transactions: cur.map((t) => ({ ...t, event_name: t.event_id ? evName.get(t.event_id) || null : null })),
  };
}

/** For the home screen: balance, this month, the next event and what's still owed – and a warning. */
export async function bizSummary(pool) {
  const { accounts, balance } = await balances(pool);
  if (!accounts.length) return { on: false };
  const month = thisMonth();
  const [a, b] = monthRange(month);
  const cur = await bizLines(pool, { where: `(t.txn_date AT TIME ZONE '${IL}')::date >= $2::date AND (t.txn_date AT TIME ZONE '${IL}')::date < $3::date`, params: [a, b] });
  const today = new Date().toLocaleDateString('sv-SE', { timeZone: IL });
  const evs = await eventsWithTotals(pool);
  const coming = evs.filter((e) => e.date >= today).sort((x, y) => x.date.localeCompare(y.date));
  const toPay = r2(coming.reduce((s, e) => s + e.toPay, 0));
  const after = balance == null ? null : r2(balance - toPay);
  return {
    on: true, name: await bizName(pool), balance, month, in: r2(sumIn(cur)), out: r2(sumOut(cur)),
    next: coming[0] ? { id: coming[0].id, name: coming[0].name, date: coming[0].date, toPay: coming[0].toPay } : null,
    coming: coming.length, toPay, after,
    warn: balance == null ? null : balance < 0 ? 'minus' : after < 0 ? 'short' : null,
  };
}

/** One event: its lines, suppliers, and lines that may belong to it (near its date, not in another event). */
export async function bizEvent(pool, id) {
  const ev = (await eventsWithTotals(pool)).find((e) => e.id === Number(id));
  if (!ev) return null;
  const lines = await bizLines(pool, { where: 'b.event_id = $2', params: [ev.id] });
  // suggestions: unassigned business lines from 75 days before to 14 days after; suppliers met before first
  // …but not before the previous event (its lines are that event's)
  const prev = (await pool.query(`SELECT to_char(max(event_date), 'YYYY-MM-DD') AS d FROM biz_events WHERE event_date < $1::date`, [ev.date])).rows[0]?.d;
  const near = await bizLines(pool, {
    where: `b.event_id IS NULL AND (t.txn_date AT TIME ZONE '${IL}')::date BETWEEN GREATEST($2::date - 75, COALESCE($3::date + 1, $2::date - 75)) AND $2::date + 14`, params: [ev.date, prev || null] });
  const day = (t) => Math.abs(new Date(t.txn_date) - new Date(`${ev.date}T12:00:00Z`)) / 864e5;
  const suggest = near.filter((t) => !t.transfer)
    .map((t) => {
      // the supplier it was paid to before, or whose name is in the line (PayBox to "דיג׳יי רון")
      const words = ruleKey({ description: `${t.description} ${t.memo || ''}` });
      const s = (t.supplier && ev.suppliers.find((x) => x.name === t.supplier))
        || (t.amount < 0 && ev.suppliers.find((x) => { const n = ruleKey({ description: x.name }); return n.length >= 3 && words.includes(n); }));
      return { ...t, line_hint: s ? s.id : null, supplier: s ? s.name : t.supplier };
    })
    .sort((x, y) => (Boolean(y.line_hint) - Boolean(x.line_hint)) || day(x) - day(y)).slice(0, 25);
  // by category: what came in and went out on each, plus what's still owed to its suppliers
  const cats = (await pool.query('SELECT id, name, icon, kind, sort_order FROM biz_categories ORDER BY sort_order, id')).rows;
  const byCat = [...cats, { id: null, name: 'בלי קטגוריה', icon: '❓', kind: null }].map((c) => {
    const ls = lines.filter((t) => !t.transfer && (t.category_id ?? null) === c.id);
    const owed = ev.suppliers.filter((x) => (x.category_id ?? null) === c.id && c.id != null).reduce((a, x) => a + x.left, 0);
    return { id: c.id, name: c.name, icon: c.icon, kind: c.kind,
      in: r2(sumIn(ls)), out: r2(sumOut(ls)), n: ls.length, owed: r2(owed) };
  }).filter((c) => c.n || c.owed);
  return { ...ev, transactions: lines, suggest, byCat };
}

/** Set what a business line is: category, event, supplier line. A category set by hand is learned. */
export async function setBizTx(pool, txId, { category_id, event_id, line_id }) {
  const t = (await pool.query('SELECT id, description, memo FROM transactions WHERE id=$1', [txId])).rows[0];
  if (!t) return null;
  const cur = (await pool.query('SELECT category_id, event_id, line_id FROM biz_tx WHERE tx_id=$1', [txId])).rows[0] || {};
  const v = {
    category_id: category_id === undefined ? cur.category_id ?? null : category_id || null,
    event_id: event_id === undefined ? cur.event_id ?? null : event_id || null,
    line_id: line_id === undefined ? cur.line_id ?? null : line_id || null,
  };
  if (!v.event_id) v.line_id = null;
  // a supplier line belongs to its event; its category comes along when none was chosen
  let lineName = null;
  if (v.line_id) {
    const l = (await pool.query('SELECT event_id, name, category_id FROM biz_event_lines WHERE id=$1', [v.line_id])).rows[0];
    if (!l || l.event_id !== Number(v.event_id)) v.line_id = null;
    else { lineName = l.name; if (!v.category_id && l.category_id) v.category_id = l.category_id; }
  }
  await pool.query(
    `INSERT INTO biz_tx (tx_id, category_id, event_id, line_id, updated_at) VALUES ($1, $2, $3, $4, now())
     ON CONFLICT (tx_id) DO UPDATE SET category_id=$2, event_id=$3, line_id=$4, updated_at=now()`, [txId, v.category_id, v.event_id, v.line_id]);
  if (v.category_id && (category_id !== undefined || lineName)) {
    await pool.query(
      `INSERT INTO biz_rules (pattern, category_id, line_name) VALUES ($1, $2, $3)
       ON CONFLICT (pattern) DO UPDATE SET category_id=$2, line_name=COALESCE($3, biz_rules.line_name)`, [ruleKey(t), v.category_id, lineName]);
  }
  return v;
}
