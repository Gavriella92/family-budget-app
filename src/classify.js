// Classification + budget math for stored transactions.
import { settlementRegex } from './config.js';
import { isBankId, BANK_SQL_RE } from './providers.js';

const ILS = new Set(['ILS', 'NIS', '₪', 'ש"ח', 'שח']);


/** Lowercase, drop quotes/geresh/dots-in-abbreviations noise, collapse spaces. */
/** a loan's money coming into the bank (Hapoalim: textCode 165, "LOAN/PRIN/GEN" – "הלואה קרן/כללי") */
function isLoanMoneyIn(row) {
  const raw = row.raw || {};
  return Number(raw.textCode) === 165 || /^LOAN\/PRIN/i.test(String(raw.englishActionDesc || ''));
}

export function norm(s) {
  return (s ?? '').toString().toLowerCase().replace(/["'״׳`]/g, '').replace(/\s+/g, ' ').trim();
}

function fxRates() {
  // Rough rates, only for pending foreign purchases until the real charge arrives.
  const src = process.env.FX_RATES || 'USD=3.7,EUR=4.0,GBP=4.7';
  return Object.fromEntries(src.split(',').map((p) => p.split('=')).map(([k, v]) => [k.trim().toUpperCase(), Number(v)]));
}

/**
 * Which month a line counts in.
 *  - "charge" mode (default): card purchases count in the month the card bill is charged
 *    (e.g. Max on the 2nd). Pending purchases go to the card's next charge date.
 *  - "purchase" mode: by purchase date (installments still by their charge month).
 * Bank lines always count on their own date.
 */
export async function budgetContext(pool) {
  const mode = (await pool.query(`SELECT value FROM app_meta WHERE key='month_mode'`)).rows[0]?.value || 'charge';
  const { rows } = await pool.query(
    `WITH d AS (
       SELECT provider, account_number, extract(day FROM processed_date AT TIME ZONE 'Asia/Jerusalem')::int AS day,
              extract(epoch FROM processed_date - txn_date) / 86400 AS gap
         FROM transactions
        WHERE provider !~ '${BANK_SQL_RE}' AND status = 'completed' AND processed_date IS NOT NULL
          AND (processed_date AT TIME ZONE 'Asia/Jerusalem')::date <> (txn_date AT TIME ZONE 'Asia/Jerusalem')::date
          AND txn_date > now() - interval '200 days')
     SELECT x.provider, x.account_number, day, n, total, g.gap, g.quick FROM (
       SELECT provider, account_number, day, count(*)::int AS n,
              (sum(count(*)) OVER (PARTITION BY provider, account_number))::int AS total,
              row_number() OVER (PARTITION BY provider, account_number ORDER BY count(*) DESC, day) AS rk
         FROM d GROUP BY provider, account_number, day) x
     JOIN (SELECT provider, account_number, percentile_cont(0.5) WITHIN GROUP (ORDER BY gap) AS gap,
                  avg((gap <= 5)::int) AS quick FROM d GROUP BY 1, 2) g
       ON g.provider = x.provider AND g.account_number = x.account_number
      WHERE rk = 1`);
  let overrides = {};
  try { overrides = JSON.parse((await pool.query(`SELECT value FROM app_meta WHERE key='billing_day_overrides'`)).rows[0]?.value || '{}'); } catch {}
  const billingInfo = rows.map((r) => {
    const key = `${r.provider}|${r.account_number}`;
    const manual = Number.isInteger(overrides[key]) ? overrides[key] : null;
    // Debit-style card: nearly every purchase leaves the bank within a few days and there's no
    // dominant charge day. A monthly card can have some quick lines (standing orders, a purchase
    // just before the charge) – those alone don't make it a debit card.
    const autoDay = Number(r.quick) >= 0.8 && r.n / r.total < 0.6 ? 0 : r.day;
    return { key, provider: r.provider, account: r.account_number, auto_day: autoDay, common_day: r.day, gap_days: Math.round(Number(r.gap) * 10) / 10,
      hits: r.n, total: r.total, manual, day: manual ?? autoDay };
  });
  for (const [key, d] of Object.entries(overrides)) {
    if (!billingInfo.some((x) => x.key === key) && Number.isInteger(d)) {
      const [provider, account] = key.split('|');
      billingInfo.push({ key, provider, account, auto_day: null, hits: 0, total: 0, manual: d, day: d });
    }
  }
  const billingDay = new Map(billingInfo.map((x) => [x.key, x.day]));
  const now = new Date();
  // charge dates the card companies already set (a bill moved off Shabbat, say)
  const { rows: chargeDates } = await pool.query(
    `SELECT DISTINCT provider, account_number AS account, (processed_date AT TIME ZONE 'Asia/Jerusalem')::date::text AS d
       FROM transactions WHERE provider !~ '${BANK_SQL_RE}' AND status = 'completed'
        AND processed_date > now() - interval '5 days' AND processed_date < now() + interval '70 days'`);
  const ctx = { mode, billingDay, billingInfo, now, chargedToday: null, chargeDates };
  if (mode === 'charge') ctx.chargedToday = await cardsChargedToday(pool, billingDay, now);
  return ctx;
}

/** The billing day most cards share (0/none → null) */
export function topBillingDay(billingDay) {
  const counts = {};
  for (const d of billingDay.values()) if (d > 0) counts[d] = (counts[d] || 0) + 1;
  const top = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
  return top ? Number(top[0]) : null;
}

/**
 * Today is the cards' charge day and the bank already shows the charges (≥90% of what the cards
 * bill today) → that day's bill is done, so the open month is already the next one.
 * Returns the day, or null.
 */
async function cardsChargedToday(pool, billingDay, now) {
  const day = topBillingDay(billingDay);
  if (!day) return null;
  const today = now.toLocaleDateString('sv-SE', { timeZone: 'Asia/Jerusalem' });
  if (Number(today.slice(8)) !== day) return null;
  const keys = [...billingDay].filter(([, d]) => d === day).map(([k]) => k);
  const { rows: [r] } = await pool.query(
    `SELECT (SELECT COALESCE(sum(-charged_amount), 0) FROM transactions
              WHERE provider !~ '${BANK_SQL_RE}' AND provider || '|' || account_number = ANY($2::text[])
                AND (processed_date AT TIME ZONE 'Asia/Jerusalem')::date = $1::date)::numeric AS billed,
            (SELECT COALESCE(sum(-charged_amount), 0) FROM transactions
              WHERE provider ~ '${BANK_SQL_RE}' AND exclude_reason = 'card_settlement'
                AND (txn_date AT TIME ZONE 'Asia/Jerusalem')::date = $1::date)::numeric AS paid`, [today, keys]);
  return Number(r.billed) > 0 && Number(r.paid) >= Number(r.billed) * 0.9 ? day : null;
}

const ilParts = (d) => {
  const s = new Date(d).toLocaleDateString('sv-SE', { timeZone: 'Asia/Jerusalem' });
  return { y: Number(s.slice(0, 4)), m: Number(s.slice(5, 7)), d: Number(s.slice(8, 10)) };
};
const ilNoon = (y, m, d) => {
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return new Date(`${y}-${String(m).padStart(2, '0')}-${String(Math.min(d, last)).padStart(2, '0')}T12:00:00+02:00`);
};

/** The first date on/after `from` whose day-of-month is `day` (Israel time). */
export function nextChargeDate(day, from) {
  const f = ilParts(from);
  if (f.d <= day) return ilNoon(f.y, f.m, day);
  return f.m === 12 ? ilNoon(f.y + 1, 1, day) : ilNoon(f.y, f.m + 1, day);
}

/**
 * The real date of a computed card charge: a date the same card (or else the same company)
 * already got within a few days wins – e.g. Max moving the 2nd to Sunday the 3rd; otherwise a
 * charge that falls on Shabbat moves to Sunday.
 */
export function alignChargeDate(ctx, provider, account, date) {
  const target = new Date(date);
  const tStr = target.toLocaleDateString('sv-SE', { timeZone: 'Asia/Jerusalem' });
  const near = (rows) => rows
    .map((r) => ({ d: r.d, off: Math.abs(new Date(`${r.d}T12:00:00Z`) - new Date(`${tStr}T12:00:00Z`)) / 864e5 }))
    .filter((x) => x.off <= 4).sort((a, b) => a.off - b.off)[0];
  const known = ctx?.chargeDates || [];
  const hit = near(known.filter((r) => r.provider === provider && r.account === account)) || near(known.filter((r) => r.provider === provider));
  if (hit) return new Date(`${hit.d}T12:00:00+02:00`);
  if (new Date(`${tStr}T12:00:00Z`).getUTCDay() === 6) return new Date(new Date(`${tStr}T12:00:00+02:00`).getTime() + 864e5); // Shabbat → Sunday
  return target;
}

function budgetDate(row, ctx) {
  const isCard = !isBankId(row.provider);
  if (ctx?.mode === 'charge' && isCard) {
    const p = row.processed_date && ilParts(row.processed_date);
    const t = ilParts(row.txn_date);
    const processedLater = p && (p.y * 400 + p.m * 32 + p.d) > (t.y * 400 + t.m * 32 + t.d);
    if (row.status === 'completed' && row.processed_date) return new Date(row.processed_date);
    if (processedLater) return new Date(row.processed_date);
    const day = ctx.billingDay?.get(`${row.provider}|${row.account_number}`) ?? 2;
    if (day === 0) return row.txn_date; // immediate (debit) card: counts when bought, ~a day later at the bank
    let from = new Date(Math.max(new Date(row.txn_date).getTime(), (ctx.now || new Date()).getTime()));
    // on the card's charge day its bill is already set: whatever is still pending goes to the next one
    if (ilParts(from).d === day) from = new Date(from.getTime() + 864e5);
    return alignChargeDate(ctx, row.provider, row.account_number, nextChargeDate(day, from));
  }
  return row.installment_number && row.processed_date ? row.processed_date : row.txn_date;
}

/**
 * What a row costs the budget and in which month it counts.
 * Pending card lines often have charged_amount 0: use the original amount
 * (converted roughly if foreign) and mark it as an estimate.
 */
export function budgetFields(row, ctx = null) {
  if (row.excluded) return { budget_amount: null, budget_date: row.txn_date, is_estimate: false };
  let amount = Number(row.charged_amount);
  let estimate = false;
  if (row.status === 'pending' && amount === 0 && Number(row.original_amount) !== 0) {
    const cur = (row.original_currency || 'ILS').toUpperCase();
    const rate = ILS.has(cur) || ILS.has(row.original_currency) ? 1 : fxRates()[cur];
    amount = rate ? Number(row.original_amount) * rate : 0;
    estimate = true;
  }
  return { budget_amount: Math.round(-amount * 100) / 100, budget_date: budgetDate(row, ctx), is_estimate: estimate };
}

/** The month the family is "currently spending in" (where new purchases land). */
export function openMonth(ctx) {
  const now = ctx.now || new Date();
  const calendar = now.toLocaleDateString('sv-SE', { timeZone: 'Asia/Jerusalem' }).slice(0, 7);
  if (ctx.mode !== 'charge' || !ctx.billingDay.size) return calendar;
  const day = topBillingDay(ctx.billingDay);
  if (!day) return calendar;
  // on the charge day itself, once the bank shows the cards' charges, the month is over
  const from = ctx.chargedToday === day ? new Date(now.getTime() + 864e5) : now;
  return nextChargeDate(day, from).toLocaleDateString('sv-SE', { timeZone: 'Asia/Jerusalem' }).slice(0, 7);
}

function specificity(r) {
  // account > merchant > memo; a merchant+memo rule beats merchant-only, which beats memo-only
  return (r.account_number ? 4 : 0) + (r.merchant_pattern ? 2 : 0) + (r.memo_pattern ? 1 : 0);
}

/** Pick the best rule for a row, or null. */
export function matchRule(rules, row) {
  const desc = norm(row.description);
  const memo = norm(row.memo);
  const hits = rules.filter((r) =>
    // a rule must name a shop or a memo – one with neither would catch every line
    (String(r.merchant_pattern || '').trim() || String(r.memo_pattern || '').trim()) &&
    (!r.merchant_pattern || desc.includes(norm(r.merchant_pattern))) &&
    (!r.memo_pattern || memo.includes(norm(r.memo_pattern))) &&
    (!r.account_number || r.account_number === row.account_number));
  const byFamily = (r) => (r.created_by && r.created_by !== 'seed' ? 1 : 0);
  hits.sort((a, b) =>
    byFamily(b) - byFamily(a) || // rules you made in the app beat the built-in ones
    specificity(b) - specificity(a) ||
    a.priority - b.priority ||
    norm(b.merchant_pattern).length - norm(a.merchant_pattern).length ||
    a.id - b.id);
  return hits[0] || null;
}

function internalTransferRegex() {
  const src = process.env.INTERNAL_TRANSFER_PATTERNS;
  return src ? new RegExp(src.split('|').map((x) => x.trim()).filter(Boolean).join('|'), 'i') : null;
}

/**
 * (Re)classify rows that a person hasn't set by hand.
 * Lines excluded by the sync itself (card settlements, bank income) stay excluded.
 */
// Money into the bank that is ours moving around, not income.
// A credit from the card company itself (benefit, fee refund) – not a refund of a purchase
export const CARD_COMPANY_CREDIT = /^\s*(מקס|max|כאל|cal|ישראכרט|isracard|אמריקן אקספרס|american express|דיינרס|diners)\s*($|[-–:])/i;
const BUILTIN_INTERNAL_IN = /מפייבוקס שלי|מביט שלי|מחשבון חיסכון|פירעון פיקדון|פרעון פקדון/;

/**
 * Which income source a bank credit belongs to (null = "הכנסות אחרות").
 * Banks often write just "משכורת" for both salaries, so the words alone can't tell them apart:
 * among the sources whose words match, the one whose expected amount is closest wins; and when
 * the matching source's amount is far off but another source expects almost exactly this
 * amount, that other source wins.
 */
export function matchIncomeSource(sources, row) {
  const text = norm(`${row.description} ${row.memo ?? ''}`);
  const amt = Math.abs(Number(row.charged_amount)) || 0;
  const exp = (s) => Number(s.expected_amount) || 0;
  const off = (s) => (exp(s) && amt ? Math.abs(exp(s) - amt) / exp(s) : Infinity);
  const hits = sources.filter((s) => (s.patterns || '').split(/[|,]/).map(norm).filter(Boolean).some((w) => text.includes(w)));
  if (!hits.length) return null;
  let best = hits.length === 1 ? hits[0] : [...hits].sort((a, b) => off(a) - off(b))[0];
  if (!Number.isFinite(off(best))) best = hits[0];
  if (off(best) > 0.25) {
    const near = sources.filter((s) => s !== best && off(s) <= 0.05).sort((a, b) => off(a) - off(b))[0];
    if (near) best = near;
  }
  return best.id;
}

/** Salary that lands at the end of a month is for the next month's budget. */
export function incomeMonthDate(txnDate, shiftDay) {
  const d = new Date(txnDate);
  const il = new Date(d.toLocaleString('en-US', { timeZone: 'Asia/Jerusalem' }));
  if (shiftDay && il.getDate() >= shiftDay) {
    // 12:00 on the 1st of the next month, Israel time (safe from DST edges)
    const y = il.getMonth() === 11 ? il.getFullYear() + 1 : il.getFullYear();
    const m = (il.getMonth() + 1) % 12;
    return new Date(`${y}-${String(m + 1).padStart(2, '0')}-01T12:00:00+02:00`);
  }
  return d;
}

export async function incomeShiftDay(pool) {
  const v = (await pool.query(`SELECT value FROM app_meta WHERE key='income_shift_day'`)).rows[0]?.value;
  return v === undefined ? 25 : Number(v) || 0;
}

/** Where a shop nobody knows yet goes (default בזבוזים משתנים; null = wait for tagging). */
export async function unknownCategoryId(pool) {
  const v = (await pool.query(`SELECT value FROM app_meta WHERE key='unknown_category'`)).rows[0]?.value;
  if (v === 'fallback') return null;
  if (v) return Number(v);
  return (await pool.query(`SELECT id FROM categories WHERE name='בזבוזים משתנים' AND parent_id IS NULL`)).rows[0]?.id ?? null;
}

/**
 * A family rule that sends a shop to the default category is only needed when another rule
 * would otherwise send it somewhere else.
 */
export function ruleIsRedundant(rule, allRules, defaultCat) {
  if (!defaultCat || rule.exclude_reason || String(rule.category_id) !== String(defaultCat)) return false;
  const others = allRules.filter((r) => String(r.id) !== String(rule.id));
  return !matchRule(others, { description: rule.merchant_pattern || '', memo: rule.memo_pattern || '', account_number: rule.account_number || '' });
}

export async function classify(pool, { sinceDays = 120, ids = null } = {}) {
  const rules = (await pool.query('SELECT * FROM rules')).rows;
  // a project that is over (שיפוץ…): its shops stop going there for charges after it closed
  // and one that started on a day: its shops send it only charges from that day (older ones stay where they were)
  const projects = new Map((await pool.query(
    `SELECT id, closed_at, (starts_on::timestamp AT TIME ZONE 'Asia/Jerusalem') AS starts FROM categories WHERE project`)).rows
    .map((r) => [String(r.id), { from: r.starts ? new Date(r.starts) : null, to: r.closed_at ? new Date(r.closed_at) : null }]));
  const activeRules = (rs, row) => (projects.size ? rs.filter((r) => {
    const p = projects.get(String(r.category_id));
    if (!p) return true;
    const d = new Date(row.txn_date);
    return (!p.from || d >= p.from) && (!p.to || d <= p.to);
  }) : rs);
  const p2pRules = rules.filter((r) => r.exclude_reason || (r.created_by && r.created_by !== 'seed' && r.memo_pattern));
  // Tagging PayBox/Bit by hand applies from the day it started; older transfers keep the usual rules
  const p2pSinceRaw = (await pool.query(`SELECT value FROM app_meta WHERE key='p2p_manual_since'`)).rows[0]?.value;
  const p2pSince = p2pSinceRaw ? new Date(p2pSinceRaw) : null;
  const sources = (await pool.query('SELECT * FROM income_sources ORDER BY sort_order, id')).rows;
  const shiftDay = await incomeShiftDay(pool);
  const ctx = await budgetContext(pool);
  const fallback = (await pool.query('SELECT id FROM categories WHERE is_fallback')).rows[0]?.id ?? null;
  // Where an unknown shop goes: app_meta unknown_category ('fallback' = wait for tagging),
  // default בזבוזים משתנים
  const unknownCat = await unknownCategoryId(pool);
  const internal = internalTransferRegex();
  const settlement = settlementRegex();
  // A charge whose name matches a fixed payment counts under that payment's sub-section
  // (unless the family moved that very charge elsewhere).
  const { itemByWord } = await import('./fixed.js');
  const fixedTop = (await pool.query(`SELECT id FROM categories WHERE name='לקבועים' AND parent_id IS NULL`)).rows[0]?.id ?? null;
  // business accounts (out of the budget) and transfers between the family's own accounts
  const { businessAccounts, transferPairs, acctKey, DRAW_SOURCE } = await import('./business.js');
  const business = await businessAccounts(pool);
  const bankRows = (await pool.query(
    `SELECT id, provider, account_number, txn_date, charged_amount, description, memo FROM transactions
      WHERE provider ~ '${BANK_SQL_RE}' AND status <> 'cancelled' AND txn_date >= now() - ($1::int * interval '1 day') - interval '5 days'`,
    [ids ? 3650 : sinceDays])).rows;
  const pairs = transferPairs(bankRows, business);
  const drawSource = sources.find((x) => x.name === DRAW_SOURCE)?.id ?? null;
  const fixedItems = fixedTop ? (await pool.query('SELECT id, pattern, category_id FROM fixed_items WHERE pattern IS NOT NULL')).rows : [];
  const itemOf = (row) => (row.fixed_override || row.fixed_item_id || !fixedItems.length ? null : itemByWord(fixedItems, row));
  // once: charges set by hand before this rule existed move to their fixed payment too
  if (fixedItems.length && !(await pool.query(`SELECT 1 FROM app_meta WHERE key='fixed_adopt_v2'`)).rowCount) {
    const { rows: mine } = await pool.query(
      `SELECT t.* FROM transactions t LEFT JOIN categories c ON c.id = t.category_id
        WHERE t.category_source = 'user' AND NOT t.excluded AND t.fixed_item_id IS NULL AND NOT t.fixed_override
          AND t.txn_date > now() - interval '120 days' AND NOT (c.id = $1 OR COALESCE(c.parent_id = $1, false))`, [fixedTop]);
    for (const r of mine) {
      const it = isP2P(r.description) ? null : itemOf(r);
      if (it) await pool.query('UPDATE transactions SET category_id=$2, updated_at=now() WHERE id=$1', [r.id, it.category_id ?? fixedTop]);
    }
    await pool.query(`INSERT INTO app_meta (key, value) VALUES ('fixed_adopt_v2', now()::text) ON CONFLICT (key) DO NOTHING`);
  }

  const where = ids
    ? 'id = ANY($1::bigint[])'
    : `txn_date >= now() - ($1::int * interval '1 day')`;
  const { rows } = await pool.query(
    `SELECT * FROM transactions WHERE ${where}`,
    [ids ?? sinceDays],
  );

  // bank income: by arrival day; a credit on a card: the month of the card bill it reduces
  const incomeDate = (row) => (isBankId(row.provider) ? incomeMonthDate(row.txn_date, shiftDay) : budgetDate(row, ctx));
  let changed = 0;
  for (const row of rows) {
    if (row.exclude_reason === 'cancelled') continue; // a purchase the card company cancelled – left out until it shows up again
    if (row.category_source === 'user') {
      // Set by hand: keep the choice, only refresh which month/amount it counts as.
      const b = budgetFields(row, ctx);
      if (row.exclude_reason === 'income') b.budget_date = incomeDate(row);
      const same = (row.budget_amount === null ? b.budget_amount === null : Number(row.budget_amount) === b.budget_amount) &&
        row.is_estimate === b.is_estimate && String(row.budget_date) === String(b.budget_date);
      if (!same) {
        await pool.query('UPDATE transactions SET budget_amount=$2, budget_date=$3, is_estimate=$4 WHERE id=$1',
          [row.id, row.excluded && row.exclude_reason !== 'income' ? null : b.budget_amount, b.budget_date, b.is_estimate]);
        changed++;
      }
      continue;
    }
    const next = { excluded: row.excluded, exclude_reason: row.exclude_reason, category_id: null, category_source: null, rule_id: null, income_source_id: null };
    const isBank = isBankId(row.provider);
    const charged = Number(row.charged_amount);
    const pair = isBank ? pairs.get(row.id) : null;
    if (isBank && business.has(acctKey(row))) {
      // a business account: out of the household budget altogether
      next.excluded = true;
      next.exclude_reason = 'business';
    } else if (pair?.kind === 'internal' || pair?.kind === 'to_business') {
      // our own money moving between our accounts
      next.excluded = true;
      next.exclude_reason = 'internal_transfer';
    } else if (pair?.kind === 'draw') {
      // money from the business into the house: income
      next.excluded = true;
      next.exclude_reason = 'income';
      next.income_source_id = drawSource;
    } else if (isBank && charged > 0 && isLoanMoneyIn(row)) {
      // the money of a loan the bank gave: a debt, not income (its monthly payments are the expense)
      next.excluded = true;
      next.exclude_reason = 'loan_in';
    } else if (isBank && charged > 0) {
      // Money into the bank: income (salary, allowances, Bit received) unless it's our own money moving.
      next.excluded = true;
      const own = matchRule(rules.filter((r) => r.exclude_reason), row);
      if (own || BUILTIN_INTERNAL_IN.test(row.description) || (internal && internal.test(`${row.description} ${row.memo ?? ''}`))) {
        next.exclude_reason = 'internal_transfer';
        next.rule_id = own?.id ?? null;
      } else {
        next.exclude_reason = 'income';
        next.income_source_id = matchIncomeSource(sources, row);
      }
    } else if (!isBank && charged > 0 && CARD_COMPANY_CREDIT.test(row.description)) {
      // the card company credited us: "הכנסות אחרות", never an expense category
      next.excluded = true;
      next.exclude_reason = 'income';
    } else if (isBank && charged < 0 && settlement.test(row.description)) {
      next.excluded = true;
      next.exclude_reason = 'card_settlement';
    } else if (internal && isBank && internal.test(`${row.description} ${row.memo ?? ''}`)) {
      next.excluded = true;
      next.exclude_reason = 'internal_transfer';
    } else {
      next.excluded = false;
      next.exclude_reason = null;
      // PayBox / Bit: the card only says "PAYBOX", so the family tags every transfer by hand.
      // PayBox / Bit: only "not an expense" rules and rules the family made for a specific receiver
      // (memo) apply – everything else waits to be tagged by hand.
      const manualP2P = isP2P(row.description) && (!p2pSince || new Date(row.txn_date) >= p2pSince);
      const rule = matchRule(activeRules(manualP2P ? p2pRules : rules, row), row);
      const item = manualP2P || rule?.exclude_reason ? null : itemOf(row);
      if (rule?.exclude_reason) {
        next.excluded = true;
        next.exclude_reason = rule.exclude_reason;
        next.rule_id = rule.id;
      } else if (item) {
        next.category_id = item.category_id ?? fixedTop;
        next.category_source = 'rule';
      } else if (rule) {
        next.category_id = rule.category_id;
        next.category_source = 'rule';
        next.rule_id = rule.id;
      } else if (unknownCat && !manualP2P) {
        // a shop we don't know yet: counted as variable spending (the family can change it)
        next.category_id = unknownCat;
        next.category_source = 'guess';
      } else {
        next.category_id = fallback;
        next.category_source = 'fallback';
      }
    }
    const b = budgetFields({ ...row, ...next }, ctx);
    if (next.exclude_reason === 'income') b.budget_date = incomeDate(row);
    const same = row.excluded === next.excluded && row.exclude_reason === next.exclude_reason &&
      (row.income_source_id ?? null) === next.income_source_id &&
      row.category_id === next.category_id && row.category_source === next.category_source &&
      row.rule_id === next.rule_id &&
      (row.budget_amount === null ? b.budget_amount === null : Number(row.budget_amount) === b.budget_amount) &&
      row.is_estimate === b.is_estimate && String(row.budget_date) === String(b.budget_date);
    if (same) continue;
    await pool.query(
      `UPDATE transactions SET excluded=$2, exclude_reason=$3, category_id=$4, category_source=$5, rule_id=$6,
         budget_amount=$7, budget_date=$8, is_estimate=$9, income_source_id=$10, updated_at=now() WHERE id=$1`,
      [row.id, next.excluded, next.exclude_reason, next.category_id, next.category_source, next.rule_id,
        b.budget_amount, b.budget_date, b.is_estimate, next.income_source_id],
    );
    changed++;
  }
  return { checked: rows.length, changed };
}

const P2P = /paybox|פייבוקס|(^|[^a-z])bit([^a-z]|$)|(^|\s)ביט(\s|$)/i;
export function isP2P(description) {
  return P2P.test(description || '');
}
/** A memo worth matching on (not "?", "-", "8" …). */
export function meaningfulMemo(memo) {
  const m = norm(memo);
  return m.replace(/[^\p{L}]/gu, '').length >= 2 ? m : null;
}
