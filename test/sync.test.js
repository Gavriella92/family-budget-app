// Needs a throwaway Postgres: TEST_DATABASE_URL=postgres://... npm test
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import { migrate } from '../src/db.js';
import { normalizeAccount, storeScrapeResult, cleanupPendings } from '../src/sync.js';

const url = process.env.TEST_DATABASE_URL;
let pool;

before(async () => {
  if (!url) return;
  pool = new pg.Pool({ connectionString: url });
  await pool.query('DROP TABLE IF EXISTS app_meta, rules, transactions, sync_runs, categories CASCADE');
  await migrate(pool);
  // most tests below reason in purchase-date months; the charge-date test switches mode itself
  await pool.query(`INSERT INTO app_meta (key, value) VALUES ('month_mode', 'purchase') ON CONFLICT (key) DO UPDATE SET value='purchase'`);
});
after(async () => pool && pool.end());

const card = { id: 'visaCal', company: 'visaCal', kind: 'card' };
const bank = { id: 'hapoalim', company: 'hapoalim', kind: 'bank' };
const txn = (o) => ({
  type: 'normal', date: '2026-11-20T10:00:00.000Z', processedDate: '2026-12-10T00:00:00.000Z',
  originalAmount: -100, originalCurrency: 'ILS', chargedAmount: -100, description: 'אושר עד', status: 'completed', ...o,
});

test('settlement lines in the bank are excluded, normal ones are not', () => {
  const rows = normalizeAccount('hapoalim', 'bank', {
    accountNumber: '12-345-678',
    txns: [txn({ description: 'מקס איט פיננסים' }), txn({ description: 'כאל' }), txn({ description: 'משכנתא' }), txn({ description: 'מיכאל כהן' })],
  });
  assert.deepEqual(rows.map((r) => r.excluded), [true, true, false, false]);
});

test('identical purchases on the same day get distinct keys', () => {
  const rows = normalizeAccount('visaCal', 'card', { accountNumber: '5152', txns: [txn({}), txn({})] });
  assert.notEqual(rows[0].dedupe_key, rows[1].dedupe_key);
});

test('seed categories', { skip: !url }, async () => {
  const { rows } = await pool.query('SELECT name, monthly_budget, is_fallback FROM categories WHERE parent_id IS NULL ORDER BY sort_order');
  assert.equal(rows.length, 7);
  assert.equal(rows[1].name, 'סופר');
  assert.equal(rows[1].monthly_budget, null);   // a new family sets its own budgets
  // the budgets the rest of these tests assume (as a family would set them in the app)
  await pool.query(`UPDATE categories SET monthly_budget = CASE name WHEN 'לקבועים' THEN 17000 WHEN 'סופר' THEN 5000
    WHEN 'דלק, מוביט וחניונים' THEN 2000 WHEN 'ביגוד ומסעדות' THEN 1300 WHEN 'בזבוזים משתנים' THEN 1000 END
    WHERE parent_id IS NULL AND name IN ('לקבועים', 'סופר', 'דלק, מוביט וחניונים', 'ביגוד ומסעדות', 'בזבוזים משתנים')`);
  assert.equal(rows[5].name, 'מזומן');
  assert.equal(rows[6].is_fallback, true);
});

test('re-running a scrape does not duplicate', { skip: !url }, async () => {
  const res = { success: true, accounts: [{ accountNumber: '5152', txns: [txn({ identifier: 'A1' }), txn({ description: 'פז', chargedAmount: -250 })] }] };
  const a = await storeScrapeResult(pool, card, res);
  const b = await storeScrapeResult(pool, card, res);
  assert.equal(a.inserted.length, 2);
  assert.equal(b.inserted.length, 0);
  assert.equal(b.updated, 2);
});

test('pending purchase becomes completed in place (counted once)', { skip: !url }, async () => {
  const pending = txn({ description: 'שופרסל', chargedAmount: -321.5, status: 'pending', date: '2026-11-22T08:00:00.000Z' });
  await storeScrapeResult(pool, card, { accounts: [{ accountNumber: '5152', txns: [pending] }] });
  const done = { ...pending, status: 'completed', identifier: 'Z9', date: '2026-11-23T00:00:00.000Z' };
  const r = await storeScrapeResult(pool, card, { accounts: [{ accountNumber: '5152', txns: [done] }] });
  assert.equal(r.inserted.length, 0);
  assert.equal(r.promoted, 1);
  const { rows } = await pool.query("SELECT status, identifier FROM transactions WHERE description='שופרסל'");
  assert.equal(rows.length, 1);
  assert.equal(rows[0].status, 'completed');
  assert.equal(rows[0].identifier, 'Z9');
});

test('pending listed together with its real charge is dropped (same amount, same day)', { skip: !url }, async () => {
  const pending = txn({ description: 'היי ביז בע"מ', chargedAmount: -2090, status: 'pending', date: '2026-11-26T09:00:00.000Z' });
  const done = { ...pending, status: 'completed', identifier: 'HB1', date: '2026-11-26T00:00:00.000Z' };
  await storeScrapeResult(pool, card, { accounts: [{ accountNumber: '5152', txns: [pending, done] }] });
  const { rows } = await pool.query(`SELECT status FROM transactions WHERE description='היי ביז בע"מ'`);
  assert.deepEqual(rows.map((r) => r.status), ['completed']);
});

test('online order: pending authorization replaced by the final charge (different amount, next day)', { skip: !url }, async () => {
  const pending = txn({ description: 'אונליין קרפור', chargedAmount: -1259, status: 'pending', date: '2026-11-26T09:00:00.000Z' });
  await storeScrapeResult(pool, card, { accounts: [{ accountNumber: '5152', txns: [pending] }] });
  await pool.query(`UPDATE transactions SET notified_at=now(), category_source='user' WHERE description='אונליין קרפור'`);
  const done = txn({ description: 'אונליין קרפור', chargedAmount: -1225, identifier: 'CR1', date: '2026-11-27T00:00:00.000Z' });
  const r = await storeScrapeResult(pool, card, { accounts: [{ accountNumber: '5152', txns: [pending, done] }] });
  assert.equal(r.inserted.length, 0, 'no second notification');
  const { rows } = await pool.query(`SELECT status, charged_amount, category_source FROM transactions WHERE description='אונליין קרפור'`);
  assert.equal(rows.length, 1);
  assert.equal(Number(rows[0].charged_amount), -1225);
  assert.equal(rows[0].category_source, 'user');
});

test('a new small pending purchase is not mistaken for yesterday\'s charge', { skip: !url }, async () => {
  const y = txn({ description: 'קפה ג׳ו', chargedAmount: -14, identifier: 'CF1', date: '2026-11-25T07:00:00.000Z' });
  const t = txn({ description: 'קפה ג׳ו', chargedAmount: -15, status: 'pending', date: '2026-11-26T07:00:00.000Z' });
  await storeScrapeResult(pool, card, { accounts: [{ accountNumber: '5152', txns: [y, t] }] });
  const { rows } = await pool.query(`SELECT status FROM transactions WHERE description='קפה ג׳ו' ORDER BY txn_date`);
  assert.deepEqual(rows.map((r) => r.status), ['completed', 'pending']);
});

test('startup cleanup removes duplicates stored before the fix', { skip: !url }, async () => {
  await pool.query(`INSERT INTO transactions (provider, account_number, dedupe_key, status, txn_date, description, original_amount, charged_amount)
    VALUES ('visaCal','7777','old-p1','pending','2026-11-26T09:00Z','אונליין קרפור',-1259,-1259),
           ('visaCal','7777','old-c1','completed','2026-11-27T00:00Z','אונליין קרפור',-1225,-1225),
           ('visaCal','7777','old-p2','pending','2026-11-26T09:00Z','היי ביז',-2090,-2090),
           ('visaCal','7777','old-c2','completed','2026-11-26T00:00Z','היי ביז',-2090,-2090),
           ('visaCal','7777','old-p3','pending','2026-11-26T09:00Z','קפה ג׳ו',-15,-15),
           ('visaCal','7777','old-c3','completed','2026-11-25T09:00Z','קפה ג׳ו',-14,-14)`);
  assert.equal(await cleanupPendings(pool), 2);
  const { rows } = await pool.query(`SELECT dedupe_key FROM transactions WHERE account_number='7777' ORDER BY dedupe_key`);
  assert.deepEqual(rows.map((r) => r.dedupe_key), ['old-c1', 'old-c2', 'old-c3', 'old-p3']);
  await pool.query(`DELETE FROM transactions WHERE account_number='7777'`);
});

test('Max pending line with charged amount 0 is dropped when the real charge comes', { skip: !url }, async () => {
  const pending = txn({ description: 'מפגש השלום מס תחנה 208', chargedAmount: 0, originalAmount: -378.31, status: 'pending', date: '2026-11-28T17:53:00.000Z' });
  await storeScrapeResult(pool, card, { accounts: [{ accountNumber: '1927', txns: [pending] }] });
  await pool.query(`UPDATE transactions SET note='דלק לטיול' WHERE description='מפגש השלום מס תחנה 208'`);
  const done = txn({ description: 'מפגש השלום מס תחנה 208', chargedAmount: -378.31, originalAmount: -378.31, identifier: 'MX1', date: '2026-11-27T22:00:00.000Z' });
  await storeScrapeResult(pool, card, { accounts: [{ accountNumber: '1927', txns: [pending, done] }] });
  const { rows } = await pool.query(`SELECT status, note FROM transactions WHERE description='מפגש השלום מס תחנה 208'`);
  assert.deepEqual(rows.map((r) => r.status), ['completed']);
  assert.equal(rows[0].note, 'דלק לטיול'); // the family's note moves to the real charge
});

test('installments of the same deal are separate rows', { skip: !url }, async () => {
  const mk = (n) => txn({ identifier: 'INST1', type: 'installments', description: 'מחסני חשמל', installments: { number: n, total: 3 } });
  const r = await storeScrapeResult(pool, { id: 'max', company: 'max', kind: 'card' }, { accounts: [{ accountNumber: '3391', txns: [mk(1), mk(2)] }] });
  assert.equal(r.inserted.length, 2);
});

test('bank settlement saved as excluded', { skip: !url }, async () => {
  await storeScrapeResult(pool, bank, { accounts: [{ accountNumber: '12-345-678', txns: [txn({ description: 'מקס איט פיננסים', chargedAmount: -4200 })] }] });
  const { rows } = await pool.query("SELECT excluded, exclude_reason FROM transactions WHERE provider='hapoalim'");
  assert.deepEqual(rows[0], { excluded: true, exclude_reason: 'card_settlement' });
});

// ---- Stage 2: classification and budget ----
import { classify, matchRule, budgetFields, norm } from '../src/classify.js';
import { monthSummary } from '../src/budget.js';

test('norm strips quotes so הו"ק matches הוק', () => {
  assert.ok(norm('הו"ק הלואה קרן').includes(norm('הוק הלו')));
});

test('more specific rule wins (account+merchant over merchant)', () => {
  const rules = [
    { id: 1, priority: 100, merchant_pattern: 'paybox', memo_pattern: null, account_number: null, category_id: 9 },
    { id: 2, priority: 100, merchant_pattern: 'paybox', memo_pattern: null, account_number: '4580', category_id: 1 },
  ];
  assert.equal(matchRule(rules, { description: 'PAYBOX TEL AVIV IL', account_number: '4580' }).id, 2);
  assert.equal(matchRule(rules, { description: 'PAYBOX TEL AVIV IL', account_number: '3391' }).id, 1);
});

test('pending zero-amount line uses original amount as estimate', () => {
  const b = budgetFields({ excluded: false, status: 'pending', charged_amount: 0, original_amount: -100, original_currency: 'USD', txn_date: new Date() });
  assert.equal(b.is_estimate, true);
  assert.equal(b.budget_amount, 370);
  const ils = budgetFields({ excluded: false, status: 'pending', charged_amount: 0, original_amount: -168, original_currency: 'ILS', txn_date: new Date() });
  assert.equal(ils.budget_amount, 168);
});

test('installment counts in its charge month', () => {
  const b = budgetFields({ excluded: false, status: 'completed', charged_amount: -100, installment_number: 3,
    txn_date: new Date('2026-08-01'), processed_date: new Date('2026-11-10') });
  assert.equal(b.budget_date.toISOString().slice(0, 7), '2026-11');
});

test('end to end: classify real-looking lines and summarize the month', { skip: !url }, async () => {
  process.env.INTERNAL_TRANSFER_PATTERNS = 'דנה כהן';
  const d = (day) => `2026-09-${String(day).padStart(2, '0')}T10:00:00.000Z`;
  await storeScrapeResult(pool, { id: 'max', company: 'max', kind: 'card' }, { accounts: [{ accountNumber: '4580', txns: [
    txn({ description: 'אושר עד', chargedAmount: -1200, date: d(20), identifier: 'm1' }),
    txn({ description: 'WOLT', chargedAmount: -80, date: d(21), identifier: 'm2' }),
    txn({ description: 'פז אריאל', chargedAmount: -300, date: d(21), identifier: 'm3' }),
    txn({ description: 'PAYBOX TEL AVIV IL', chargedAmount: -50, date: d(21), identifier: 'm4' }),
    txn({ description: 'הראל-ביטוח בריאות', memo: 'הוראת קבע', chargedAmount: -248.73, date: d(10), identifier: 'm5' }),
    txn({ description: 'כספומט לאומי עסקים', chargedAmount: -4000, date: d(11), identifier: 'm6' }),
    txn({ description: 'KSP כפר סבא', chargedAmount: 0, originalAmount: -168, originalCurrency: 'ILS', status: 'pending', date: d(26) }),
    txn({ description: 'PAYPAL *SHEIN', chargedAmount: 29.8, memo: 'ביטול עסקה', date: d(2), identifier: 'm7' }),
  ] }] });
  await storeScrapeResult(pool, { id: 'hapoalim', company: 'hapoalim', kind: 'bank' }, { accounts: [{ accountNumber: '12-600-1', txns: [
    txn({ description: 'לאומי למשכנתאו', chargedAmount: -7423, date: d(1), identifier: 'b1' }),
    txn({ description: 'הו"ק הלואה קרן', chargedAmount: -2000, date: d(1), identifier: 'b2' }),
    txn({ description: "העב' לאחר-נייד", memo: 'לטובת: דנה כהן.', chargedAmount: -5470, date: d(23), identifier: 'b3' }),
    txn({ description: 'קצבת ילדים', chargedAmount: 437, date: d(19), identifier: 'b4' }),
    txn({ description: 'מקס איט פיננסי', chargedAmount: -8846, date: d(1), identifier: 'b5' }),
  ] }] });
  await classify(pool, { sinceDays: 3650 });
  const got = Object.fromEntries((await pool.query(
    `SELECT t.description, COALESCE(c.name, t.exclude_reason) AS cat FROM transactions t LEFT JOIN categories c ON c.id=t.category_id
      WHERE t.identifier LIKE 'm%' OR t.identifier LIKE 'b%' OR t.description='KSP כפר סבא'`)).rows.map((r) => [r.description, r.cat]));
  assert.equal(got['אושר עד'], 'סופר');
  assert.equal(got['WOLT'], 'ביגוד ומסעדות');
  assert.equal(got['פז אריאל'], 'דלק, מוביט וחניונים');
  assert.equal(got['PAYBOX TEL AVIV IL'], 'בזבוזים משתנים'); // older than the switch to manual PayBox tagging
  assert.equal(got['הראל-ביטוח בריאות'], 'ביטוחים ובריאות');
  assert.equal(got['כספומט לאומי עסקים'], 'מזומן');
  assert.equal(got['לאומי למשכנתאו'], 'דיור');
  assert.equal(got['הו"ק הלואה קרן'], 'הלוואות');
  assert.equal(got["העב' לאחר-נייד"], 'internal_transfer');
  assert.equal(got['קצבת ילדים'], 'income');
  assert.equal(got['מקס איט פיננסי'], 'card_settlement');
  assert.equal(got['KSP כפר סבא'], 'בזבוזים משתנים');

  const sum = Object.fromEntries((await monthSummary(pool, new Date('2026-09-15'))).map((r) => [r.name, r]));
  assert.equal(sum['סופר'].spent, 1200);
  assert.equal(sum['סופר'].remaining, 3800);
  assert.equal(sum['מזומן'].spent, 4000);
  assert.equal(sum['לקבועים'].spent, 7423 + 2000 + 248.73);
});

test('a hand-set category survives re-classification and re-sync', { skip: !url }, async () => {
  const id = (await pool.query("SELECT id FROM transactions WHERE description='PAYBOX TEL AVIV IL' AND identifier='m4'")).rows[0].id;
  const fixed = (await pool.query("SELECT id FROM categories WHERE name='לקבועים'")).rows[0].id;
  await pool.query("UPDATE transactions SET category_id=$2, category_source='user' WHERE id=$1", [id, fixed]);
  await classify(pool, { sinceDays: 3650 });
  await storeScrapeResult(pool, { id: 'max', company: 'max', kind: 'card' }, { accounts: [{ accountNumber: '4580', txns: [
    txn({ description: 'PAYBOX TEL AVIV IL', chargedAmount: -50, date: '2026-09-21T10:00:00.000Z', identifier: 'm4' })] }] });
  await classify(pool, { sinceDays: 3650 });
  const r = (await pool.query('SELECT category_id, category_source FROM transactions WHERE id=$1', [id])).rows[0];
  assert.deepEqual(r, { category_id: fixed, category_source: 'user' });
});

test('stage-2 fixes: bank income excluded even if stored earlier, ATM beats shop name', { skip: !url }, async () => {
  // Simulate a row stored by the older code (not excluded).
  await pool.query(`INSERT INTO transactions (provider, account_number, dedupe_key, status, txn_date, description, original_amount, charged_amount)
    VALUES ('hapoalim','12-600-1','old-income','completed','2026-08-31T10:00:00Z','משכורת-נט',11006,11006),
           ('max','7127','old-atm','completed','2026-08-07T10:00:00Z','כספומט מחסני הש צופים',-708.9,-708.9),
           ('hapoalim','12-600-1','old-loan','completed','2026-08-05T10:00:00Z','הלוואה חדשה',30000,30000)`);
  await classify(pool, { sinceDays: 3650 });
  const r = Object.fromEntries((await pool.query(
    `SELECT dedupe_key, COALESCE(c.name, t.exclude_reason) AS cat FROM transactions t LEFT JOIN categories c ON c.id=t.category_id
      WHERE dedupe_key LIKE 'old-%'`)).rows.map((x) => [x.dedupe_key, x.cat]));
  assert.deepEqual(r, { 'old-income': 'income', 'old-atm': 'מזומן', 'old-loan': 'income' });
});

test('built-in rules: sub-sections of fixed, cash beats shop name', { skip: !url }, async () => {
  const rules = (await pool.query('SELECT r.*, c.name FROM rules r LEFT JOIN categories c ON c.id=r.category_id')).rows;
  const cat = (description, memo) => matchRule(rules, { description, memo, account_number: '4580' })?.name;
  assert.equal(cat('MYMAX', 'טעינה'), 'דמי כיס');
  assert.equal(cat('הראל-ביטוח בריאות', 'הוראת קבע'), 'ביטוחים ובריאות');
  assert.equal(cat('משהו חדש', 'הוראת קבע'), 'לקבועים');
  assert.equal(cat('כספומט מחסני הש צופים', null), 'מזומן');
});

test('summary rolls sub-sections up into their parent', { skip: !url }, async () => {
  const sum = await monthSummary(pool, new Date('2026-09-15'));
  const fixed = sum.find((r) => r.name === 'לקבועים');
  const subTotal = fixed.children.reduce((a, c) => a + c.spent, 0) + fixed.direct_spent;
  assert.ok(Math.abs(fixed.spent - subTotal) < 0.01);
  assert.ok(fixed.children.find((c) => c.name === 'דיור').spent >= 7423);
});

// ---- income ----
import { matchIncomeSource, incomeMonthDate } from '../src/classify.js';
import { monthIncome } from '../src/income.js';

test('income: salary at month end counts for next month', () => {
  assert.equal(ilMonth(incomeMonthDate('2026-10-31T08:00:00Z', 25)), '2026-11');
  assert.equal(ilMonth(incomeMonthDate('2026-12-28T08:00:00Z', 25)), '2027-01');
  assert.equal(ilMonth(incomeMonthDate('2026-11-10T08:00:00Z', 25)), '2026-11');
  assert.equal(ilMonth(incomeMonthDate('2026-10-31T08:00:00Z', 0)), '2026-10');
});
function ilMonth(d) { return new Date(d).toLocaleDateString('sv-SE', { timeZone: 'Asia/Jerusalem' }).slice(0, 7); }

test('income: sources match by words; own money is not income', { skip: !url }, async () => {
  // the family names its salaries in the app
  await pool.query(`INSERT INTO income_sources (name, icon, patterns, sort_order) VALUES
    ('משכורת יוסי', '💼', 'אלפא', 0), ('משכורת דנה', '💼', 'עמותת בטא', 0)`);
  const sources = (await pool.query('SELECT * FROM income_sources ORDER BY sort_order')).rows;
  const name = (row) => sources.find((s) => s.id === matchIncomeSource(sources, row))?.name ?? null;
  assert.equal(name({ description: 'אלפא טכנולוגיות', memo: 'עבור: כהן יוסי' }), 'משכורת יוסי');
  assert.equal(name({ description: 'משכורת-נט', memo: 'המבצע: עמותת בטא.' }), 'משכורת דנה');
  assert.equal(name({ description: 'קצבת ילדים', memo: null }), 'קצבאות');
  assert.equal(name({ description: 'משכורת-נט', memo: 'המבצע: חברה אחרת' }), 'משכורות');
  assert.equal(name({ description: 'bit העברת כסף', memo: 'המבצע: שירה' }), 'ביט ופייבוקס שקיבלנו');
  assert.equal(name({ description: 'החזר ביטוח', memo: null }), null);

  await storeScrapeResult(pool, { id: 'hapoalim', company: 'hapoalim', kind: 'bank' }, { accounts: [{ accountNumber: '12-600-1', txns: [
    txn({ description: 'אלפא טכנולוגיות', chargedAmount: 20000, date: '2026-07-30T08:00:00Z', identifier: 'i1' }),
    txn({ description: 'קצבת ילדים', chargedAmount: 437, date: '2026-08-19T08:00:00Z', identifier: 'i2' }),
    txn({ description: 'מפייבוקס שלי', chargedAmount: 5500, date: '2026-08-10T08:00:00Z', identifier: 'i3' }),
    txn({ description: 'אושר עד', chargedAmount: -400, date: '2026-08-12T08:00:00Z', identifier: 'i4' }),
  ] }] });
  await classify(pool, { sinceDays: 3650 });
  const inc = await monthIncome(pool, new Date('2026-08-15'));
  const named = inc.sources.reduce((a, x) => a + Number(x.actual), 0);
  assert.equal(named, 20000 + 437);                // salary from 30.7 counts in August; own PayBox is not income
  assert.equal(Number(inc.other.actual), 30000);   // the loan from an earlier test lands in other income
  assert.ok(inc.expenses >= 400);
  assert.equal(inc.balance, Math.round((inc.total - inc.expenses) * 100) / 100);
});

// ---- months by charge date ----
import { nextChargeDate, budgetContext } from '../src/classify.js';

test('next charge date', () => {
  const m = (d) => new Date(d).toLocaleDateString('sv-SE', { timeZone: 'Asia/Jerusalem' });
  assert.equal(m(nextChargeDate(2, new Date('2026-11-27T10:00:00Z'))), '2026-12-02');
  assert.equal(m(nextChargeDate(2, new Date('2026-12-01T10:00:00Z'))), '2026-12-02');
  assert.equal(m(nextChargeDate(10, new Date('2026-12-15T10:00:00Z'))), '2027-01-10');
  assert.equal(m(nextChargeDate(31, new Date('2027-02-03T10:00:00Z'))), '2027-02-28');
});

test('charge-date mode: card lines count in the month the card is charged', { skip: !url }, async () => {
  await pool.query(`UPDATE app_meta SET value='charge' WHERE key='month_mode'`);
  const card = { id: 'max', company: 'max', kind: 'card' };
  await storeScrapeResult(pool, card, { accounts: [{ accountNumber: '9911', txns: [
    txn({ description: 'אושר עד', chargedAmount: -300, date: '2026-10-20T10:00:00Z', processedDate: '2026-11-02T00:00:00Z', identifier: 'c1' }),
    txn({ description: 'פז', chargedAmount: -200, date: '2026-09-25T10:00:00Z', processedDate: '2026-10-02T00:00:00Z', identifier: 'c0' }),
    txn({ description: 'WOLT', chargedAmount: 0, originalAmount: -90, originalCurrency: 'ILS', status: 'pending',
      date: new Date().toISOString(), processedDate: new Date().toISOString() }),
  ] }] });
  await storeScrapeResult(pool, { id: 'hapoalim', company: 'hapoalim', kind: 'bank' }, { accounts: [{ accountNumber: '12-600-1', txns: [
    txn({ description: 'לאומי למשכנתאו', chargedAmount: -7423, date: '2026-10-01T08:00:00Z', processedDate: '2026-10-01T08:00:00Z', identifier: 'c2' }),
  ] }] });
  await classify(pool, { sinceDays: 3650 });
  const ctx = await budgetContext(pool);
  assert.equal(ctx.billingDay.get('max|9911'), 2);
  const month = async (d) => (await pool.query(
    `SELECT to_char(budget_date AT TIME ZONE 'Asia/Jerusalem', 'YYYY-MM-DD') AS m FROM transactions WHERE description=$1 AND account_number IN ('9911','12-600-1') ORDER BY (account_number='9911') DESC, id DESC LIMIT 1`, [d])).rows[0].m;
  assert.equal(await month('אושר עד'), '2026-11-02');          // bought in October, charged Nov 2 → November
  assert.equal(await month('לאומי למשכנתאו'), '2026-10-01');   // bank: its own date
  const pend = await month('WOLT');                            // pending → next charge date (the 2nd)
  assert.ok(['02', '03'].includes(pend.slice(8)), pend); // the 2nd, or Sunday the 3rd when the 2nd is Shabbat
  await pool.query(`UPDATE app_meta SET value='purchase' WHERE key='month_mode'`);
  await classify(pool, { sinceDays: 3650 });
  assert.equal((await month('אושר עד')).slice(0, 7), '2026-10');
});

// ---- savings ----
import { savingsOverview } from '../src/income.js';
test('savings: balances are stored and months add up', { skip: !url }, async () => {
  await storeScrapeResult(pool, { id: 'hapoalim', company: 'hapoalim', kind: 'bank' },
    { accounts: [{ accountNumber: '12-600-1', balance: -1234.5, txns: [] }] });
  const v = await savingsOverview(pool, { months: 3, openMonth: '2026-09' });
  assert.equal(v.bank[0].balance, -1234.5);
  assert.equal(v.months.length, 3);
  assert.equal(v.months.at(-1).month, '2026-09');
  for (const m of v.months) assert.equal(Math.round(m.saved), Math.round(m.income - m.expenses));
  assert.equal(v.afterCards, Math.round((v.bankTotal - v.upcomingCards) * 100) / 100);
});

// ---- fixed payments & forecast ----
import { fixedStatus, monthForecast, detectFixedItems } from '../src/fixed.js';
import { notifyFixedChanges } from '../src/notify.js';

test('fixed items: paid / pending / changed, forecast uses max(budget, actual), alerts once', { skip: !url }, async () => {
  await pool.query(`UPDATE app_meta SET value='purchase' WHERE key='month_mode'`);
  await pool.query('DELETE FROM fixed_items');
  const now = new Date();
  const ym = now.toLocaleDateString('sv-SE', { timeZone: 'Asia/Jerusalem' }).slice(0, 7);
  const bank = { id: 'hapoalim', company: 'hapoalim', kind: 'bank' };
  await storeScrapeResult(pool, bank, { accounts: [{ accountNumber: '12-600-9', txns: [
    txn({ description: 'הוט נט', chargedAmount: -140, date: `${ym}-01T08:00:00Z`, identifier: 'f1' }),
    txn({ description: 'אלפא טכנולוגיות', chargedAmount: 20000, date: `${ym}-01T08:00:00Z`, identifier: 'f2' }),
  ] }] });
  await classify(pool, { sinceDays: 60 });
  await pool.query(`INSERT INTO fixed_items (name, pattern, expected_amount, expected_day) VALUES
    ('הוט', 'הוט נט', 119, 1), ('משכנתא חדשה', 'משכנתא-בדיקה', 7000, 28)`);
  const st = await fixedStatus(pool, now, { currentMonth: ym, today: new Date(`${ym}-10T10:00:00Z`) });
  const hot = st.find((i) => i.name === 'הוט');
  const mort = st.find((i) => i.name === 'משכנתא חדשה');
  assert.equal(hot.status, 'paid'); assert.equal(hot.paid, 140); assert.equal(hot.changed, true);
  assert.equal(mort.status, 'pending');

  const f = await monthForecast(pool, now, { currentMonth: ym, today: new Date(`${ym}-10T10:00:00Z`) });
  assert.equal(f.fixed.pending, 7000);
  const sup = f.categories.find((c) => c.name === 'סופר');
  assert.equal(sup.value, Math.max(5000, sup.spent));
  assert.equal(f.left, Math.round((f.income.total - f.expenses) * 100) / 100);

  const sent = [];
  const send = async (_p, msg) => { sent.push(msg); return { sent: 1 }; };
  await pool.query(`INSERT INTO app_meta (key, value) VALUES ('fixed_alert_baseline', 'x') ON CONFLICT DO NOTHING`);
  await notifyFixedChanges(pool, { send, log: () => {} });
  await notifyFixedChanges(pool, { send, log: () => {} });
  assert.equal(sent.filter((m) => m.title.includes('הוט')).length, 1);
  assert.match(sent[0].body, /140/);
  // a charge seen days ago, whose expected amount was changed afterwards: no alert
  await storeScrapeResult(pool, bank, { accounts: [{ accountNumber: '12-600-9', txns: [
    txn({ description: 'סלקום תקשורת', chargedAmount: -90, date: `${ym}-01T09:00:00Z`, identifier: 'f3' })] }] });
  await pool.query(`UPDATE transactions SET first_seen_at = now() - interval '10 days' WHERE description = 'סלקום תקשורת'`);
  await classify(pool, { sinceDays: 60 });
  await pool.query(`INSERT INTO fixed_items (name, pattern, expected_amount, expected_day) VALUES ('סלקום', 'סלקום', 60, 1)`);
  await notifyFixedChanges(pool, { send, log: () => {} });
  assert.equal(sent.filter((m) => m.title.includes('סלקום')).length, 0);
});

test('fixed detection: subscriptions found from one month, stable words, deleted ones stay deleted', { skip: !url }, async () => {
  const { detectFixedItems, repairAutoItems } = await import('../src/fixed.js');
  await pool.query('DELETE FROM fixed_items; DELETE FROM fixed_items_ignored');
  const card = { id: 'max', company: 'max', kind: 'card' };
  const now = new Date();
  const d = (n) => new Date(now.getTime() - n * 864e5).toISOString();
  await storeScrapeResult(pool, card, { accounts: [{ accountNumber: '3391', txns: [
    txn({ description: 'SPOTIFY P4982E16C0 STOCKHOLM SE', chargedAmount: -40, date: d(5), identifier: 'sp1' }),
    txn({ description: 'NETFLIX.COM LOS GATOS NL', chargedAmount: -70, date: d(6), identifier: 'nf1' }),
    txn({ description: 'הוט מובייל בע"מ', chargedAmount: -99.6, date: d(7), identifier: 'hm1' }),
    txn({ description: 'הוט מובייל בע"מ', chargedAmount: -15.03, date: d(7), identifier: 'hm2' }),
    txn({ description: 'מוסך הגליל', chargedAmount: -610, date: d(8), identifier: 'car1' }),
  ] }] });
  await classify(pool, { sinceDays: 60 });
  // an item from the first version: full description, last line only
  await pool.query(`INSERT INTO fixed_items (name, pattern, expected_amount, auto) VALUES ('הוט מובייל בע"מ', 'הוט מובייל בע"מ', 15.03, true)`);
  await repairAutoItems(pool);
  await detectFixedItems(pool);
  const items = Object.fromEntries((await pool.query('SELECT pattern, expected_amount FROM fixed_items')).rows.map((r) => [r.pattern, Number(r.expected_amount)]));
  assert.equal(items.SPOTIFY, 40);
  assert.equal(items['NETFLIX.COM'], 70);
  assert.equal(items['הוט מובייל בע"מ'], 114.63);
  assert.equal(items['מוסך הגליל'], 610);             // everything under לקבועים is a fixed payment
  // deleting keeps it out
  const sp = (await pool.query(`SELECT id FROM fixed_items WHERE pattern='SPOTIFY'`)).rows[0].id;
  await pool.query(`DELETE FROM fixed_items WHERE id=$1`, [sp]);
  await pool.query(`INSERT INTO fixed_items_ignored (pattern) VALUES ('SPOTIFY')`);
  await detectFixedItems(pool);
  assert.equal((await pool.query(`SELECT count(*)::int n FROM fixed_items WHERE pattern='SPOTIFY'`)).rows[0].n, 0);
});

test('fixed item follows the sub-section its charge was moved to', { skip: !url }, async () => {
  const { syncItemCategories } = await import('../src/fixed.js');
  const pool = new pg.Pool({ connectionString: url });
  const cat = async (n) => (await pool.query('SELECT id FROM categories WHERE name=$1', [n])).rows[0].id;
  const [top, edu] = [await cat('לקבועים'), await cat('חינוך וחוגים')];
  await pool.query(`INSERT INTO transactions (provider, account_number, dedupe_key, status, txn_date, description, original_amount, original_currency, charged_amount, category_id, budget_amount)
    VALUES ('max','1','ik1','completed', now() - interval '2 days','אייקון כס הוק',-159,'ILS',-159,$1,159)`, [edu]);
  await pool.query(`INSERT INTO fixed_items (name, pattern, expected_amount, category_id) VALUES ('אייקון','אייקון כס',159,$1)`, [top]);
  await syncItemCategories(pool);
  const { rows } = await pool.query(`SELECT category_id FROM fixed_items WHERE pattern='אייקון כס'`);
  assert.equal(String(rows[0].category_id), String(edu));
  await pool.end();
});

test('fixed item matches the same merchant written differently', { skip: !url }, async () => {
  const { fixedStatus } = await import('../src/fixed.js');
  const pool = new pg.Pool({ connectionString: url });
  await pool.query(`INSERT INTO transactions (provider, account_number, dedupe_key, status, txn_date, description, original_amount, original_currency, charged_amount, budget_amount, budget_date)
    VALUES ('max','1','spx','completed', now(),'SPOTIFY P4E6C0 STOCKHOLM SE',-40,'ILS',-40,40, now())`);
  await pool.query(`INSERT INTO fixed_items (name, pattern, expected_amount) VALUES ('ספוטיפיי','SPOTIFYIL',40) ON CONFLICT DO NOTHING`);
  const it = (await fixedStatus(pool, new Date())).find((i) => i.pattern === 'SPOTIFYIL');
  assert.equal(it.status, 'paid');
  await pool.end();
});

test('PayBox always waits for tagging; manual fixed item counts only linked transfers', { skip: !url }, async () => {
  const { fixedStatus, linkTxToItem } = await import('../src/fixed.js');
  const { classify } = await import('../src/classify.js');
  const pool = new pg.Pool({ connectionString: url });
  const fb = (await pool.query('SELECT id FROM categories WHERE is_fallback')).rows[0].id;
  await pool.query(`INSERT INTO rules (match_field, pattern, category_id) SELECT 'merchant', 'paybox', id FROM categories WHERE name='סופר'`).catch(() => {});
  const ins = await pool.query(`INSERT INTO transactions (provider, account_number, dedupe_key, status, txn_date, description, original_amount, original_currency, charged_amount)
    VALUES ('max','1','pb1','completed', now(),'PAYBOX',-120,'ILS',-120),('max','1','pb2','completed', now(),'PAYBOX',-50,'ILS',-50) RETURNING id`);
  const [a, b2] = ins.rows.map((r) => r.id);
  await classify(pool, { ids: [a, b2] });
  const cats = (await pool.query('SELECT category_id FROM transactions WHERE id = ANY($1::bigint[])', [[a, b2]])).rows;
  assert.ok(cats.every((r) => String(r.category_id) === String(fb)));
  const it = (await pool.query(`INSERT INTO fixed_items (name, pattern, expected_amount) VALUES ('לק', NULL, 120) RETURNING id`)).rows[0].id;
  let st = (await fixedStatus(pool, new Date())).find((x) => x.id === it);
  assert.equal(st.status, 'pending');
  await linkTxToItem(pool, a, it);
  await classify(pool, { ids: [a] });
  st = (await fixedStatus(pool, new Date())).find((x) => x.id === it);
  assert.equal(st.status, 'paid'); assert.equal(st.paid, 120);
  await pool.end();
});

test('logins saved from the app are encrypted and join the .env ones', { skip: !url }, async () => {
  process.env.DATA_DIR = '/tmp/fb-test-data';
  const { encrypt, decrypt } = await import('../src/credentials.js');
  const { configuredProviders, nextAccountId } = await import('../src/providers.js');
  const enc = encrypt({ username: 'u', password: 'סוד' });
  assert.ok(!enc.includes('סוד'));
  assert.deepEqual(decrypt(enc), { username: 'u', password: 'סוד' });
  const env = { MAX_USERNAME: 'a', MAX_PASSWORD: 'b' };
  assert.equal(await nextAccountId(pool, 'max', env), 'max_2');
  await pool.query('INSERT INTO accounts (id, company, creds) VALUES ($1, $2, $3)', ['leumi', 'leumi', encrypt({ username: 'x', password: 'y' })]);
  const all = await configuredProviders(pool, env);
  assert.deepEqual(all.map((p) => [p.id, p.kind, p.source]), [['max', 'card', 'env'], ['leumi', 'bank', 'app']]);
  assert.equal(all[1].credentials.password, 'y');
  assert.equal(await nextAccountId(pool, 'leumi', env), 'leumi_2');
  await pool.query('DELETE FROM accounts');
});

test('PayBox: "not an expense" rules and receiver rules the family made still apply', { skip: !url }, async () => {
  const { classify } = await import('../src/classify.js');
  const fb = (await pool.query('SELECT id FROM categories WHERE is_fallback')).rows[0].id;
  const fun = (await pool.query("SELECT id FROM categories WHERE name='טיפוח'")).rows[0].id;
  await pool.query(`INSERT INTO rules (merchant_pattern, memo_pattern, category_id, exclude_reason, created_by) VALUES
    ('paybox', 'לעצמי', NULL, 'user', 'דנה'), ('paybox', 'מספרה', $1, NULL, 'דנה'), ('paybox', NULL, $1, NULL, 'דנה')`, [fun]);
  const ins = await pool.query(`INSERT INTO transactions (provider, account_number, dedupe_key, status, txn_date, description, memo, original_amount, original_currency, charged_amount)
    VALUES ('max','1','px1','completed', now(),'PAYBOX','העברה לעצמי',-500,'ILS',-500),
           ('max','1','px2','completed', now(),'PAYBOX','מספרה',-80,'ILS',-80),
           ('max','1','px3','completed', now(),'PAYBOX',NULL,-40,'ILS',-40) RETURNING id`);
  await classify(pool, { ids: ins.rows.map((r) => r.id) });
  const r = Object.fromEntries((await pool.query('SELECT dedupe_key, excluded, category_id FROM transactions WHERE id = ANY($1::bigint[])', [ins.rows.map((x) => x.id)])).rows.map((x) => [x.dedupe_key, x]));
  assert.equal(r.px1.excluded, true);
  assert.equal(String(r.px2.category_id), String(fun));
  assert.equal(String(r.px3.category_id), String(fb)); // a general "all PayBox" rule doesn't apply
  await pool.query(`DELETE FROM rules WHERE merchant_pattern='paybox' AND created_by='דנה'`);
});

test('PayBox from before manual tagging started keeps the usual rules', { skip: !url }, async () => {
  const { classify } = await import('../src/classify.js');
  const ins = await pool.query(`INSERT INTO transactions (provider, account_number, dedupe_key, status, txn_date, description, original_amount, original_currency, charged_amount)
    VALUES ('max','1','old-pb','completed', now() - interval '40 days','PAYBOX',-30,'ILS',-30),
           ('max','1','new-pb','completed', now() + interval '1 minute','PAYBOX',-30,'ILS',-30) RETURNING id, dedupe_key`);
  await classify(pool, { ids: ins.rows.map((r) => r.id) });
  const r = Object.fromEntries((await pool.query(`SELECT t.dedupe_key, c.is_fallback FROM transactions t JOIN categories c ON c.id=t.category_id WHERE t.id = ANY($1::bigint[])`, [ins.rows.map((x) => x.id)])).rows.map((x) => [x.dedupe_key, x.is_fallback]));
  assert.equal(r['old-pb'], false);
  assert.equal(r['new-pb'], true);
});

test('a shop nobody knows yet counts as variable spending (and can be changed)', { skip: !url }, async () => {
  const { classify } = await import('../src/classify.js');
  const ins = await pool.query(`INSERT INTO transactions (provider, account_number, dedupe_key, status, txn_date, description, original_amount, original_currency, charged_amount)
    VALUES ('max','1','unk1','completed', now(),'רייזאפ מומנטום בע"מ',-528,'ILS',-528) RETURNING id`);
  await classify(pool, { ids: [ins.rows[0].id] });
  const r = (await pool.query('SELECT c.name, t.category_source FROM transactions t JOIN categories c ON c.id=t.category_id WHERE t.id=$1', [ins.rows[0].id])).rows[0];
  assert.deepEqual([r.name, r.category_source], ['בזבוזים משתנים', 'guess']);
});

test('a saved rule that only repeats the default category is redundant, an override is not', { skip: !url }, async () => {
  const { ruleIsRedundant, unknownCategoryId } = await import('../src/classify.js');
  const def = await unknownCategoryId(pool);
  const all = (await pool.query('SELECT * FROM rules')).rows;
  const mk = (merchant) => ({ id: -1, merchant_pattern: merchant, memo_pattern: null, account_number: null, category_id: def, exclude_reason: null });
  assert.equal(ruleIsRedundant(mk('ספרי אור החיים'), all, def), true);
  assert.equal(ruleIsRedundant(mk('שופרסל דיל'), all, def), false); // would otherwise be סופר
  assert.equal(ruleIsRedundant({ ...mk('x'), exclude_reason: 'user' }, all, def), false);
});

test('two salaries both called "משכורת" go to the source with the closest expected amount', async () => {
  const { matchIncomeSource } = await import('../src/classify.js');
  const g = { id: 1, patterns: 'משכורת', expected_amount: 11000 };
  const s = { id: 2, patterns: 'משכורת', expected_amount: 23850 };
  assert.equal(matchIncomeSource([g, s], { description: 'משכורת', charged_amount: 23852 }), 2);
  assert.equal(matchIncomeSource([g, s], { description: 'משכורת', charged_amount: 10980 }), 1);
  // only her source has the word, but the amount is clearly his
  const s2 = { id: 2, patterns: 'אינטל', expected_amount: 23850 };
  assert.equal(matchIncomeSource([g, s2], { description: 'משכורת', charged_amount: 23852 }), 2);
  assert.equal(matchIncomeSource([g, s2], { description: 'משכורת', charged_amount: 11500 }), 1);
  assert.equal(matchIncomeSource([g, s2], { description: 'העברה', charged_amount: 23852 }), null);
});

test('a salary already in the bank balance but not listed yet counts as arrived (once)', { skip: !url }, async () => {
  const { monthIncome } = await import('../src/income.js');
  const acc = '9-9-999';
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jerusalem' });
  const day = Number(today.slice(8));
  await pool.query(`INSERT INTO income_sources (name, patterns, expected_amount, expected_day, sort_order) VALUES ('בדיקה ממתינה', 'zzqq', 23850, $1, 99)`, [day]);
  const mine = () => monthIncome(pool, new Date()).then((r) => r.sources.find((s) => s.name === 'בדיקה ממתינה'));
  await storeScrapeResult(pool, bank, { accounts: [{ accountNumber: acc, balance: -76865, txns: [] }] });
  assert.equal((await mine()).seen_in_balance, undefined);
  // balance went up by the salary, but the bank didn't list the line
  await storeScrapeResult(pool, bank, { accounts: [{ accountNumber: acc, balance: -53013, txns: [] }] });
  assert.equal((await mine()).seen_in_balance?.amount, 23852);
  // the line shows up → the balance hint stops counting (the line itself counts instead)
  await pool.query(`INSERT INTO transactions (provider, account_number, dedupe_key, status, txn_date, description, original_amount, original_currency, charged_amount, excluded, exclude_reason)
    VALUES ('hapoalim',$1,'sal-late','pending', now(),'משכורת',23852,'ILS',23852,true,'income')`, [acc]);
  assert.equal((await mine()).seen_in_balance, undefined);
  await pool.query(`DELETE FROM transactions WHERE dedupe_key='sal-late'; DELETE FROM income_sources WHERE name='בדיקה ממתינה'; DELETE FROM app_meta WHERE key='balance_jumps'`);
});

test('on the charge day, once the bank shows the cards charge, the open month moves on', { skip: !url }, async () => {
  const { budgetContext, openMonth } = await import('../src/classify.js');
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jerusalem' });
  const day = Number(today.slice(8));
  const ym = (d) => d.toLocaleDateString('en-CA', { timeZone: 'Asia/Jerusalem' }).slice(0, 7);
  const n = new Date(`${today}T12:00:00+02:00`);
  const nextYm = ym(new Date(Date.UTC(n.getUTCFullYear(), n.getUTCMonth() + 1, Math.min(day, 28), 12)));
  const before = await pool.query(`SELECT key, value FROM app_meta WHERE key IN ('month_mode','billing_day_overrides')`);
  // every card bills today, so today is "the" charge day
  await pool.query(`INSERT INTO app_meta (key, value) VALUES ('month_mode','charge') ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`);
  const keys = [...(await budgetContext(pool)).billingDay.keys(), 'zzcard|77'];
  await pool.query(`INSERT INTO app_meta (key, value) VALUES ('billing_day_overrides', $1) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
    [JSON.stringify(Object.fromEntries(keys.map((k) => [k, day])))]);
  await pool.query(`INSERT INTO transactions (provider, account_number, dedupe_key, status, txn_date, processed_date, description, original_amount, original_currency, charged_amount)
    VALUES ('zzcard','77','cc-1','completed', now() - interval '20 days', $1::date + time '12:00','חנות',-1000,'ILS',-1000)`, [today]);
  const only = () => budgetContext(pool);
  assert.equal(openMonth(await only()), today.slice(0, 7));          // bill not in the bank yet
  await pool.query(`INSERT INTO transactions (provider, account_number, dedupe_key, status, txn_date, description, original_amount, original_currency, charged_amount, excluded, exclude_reason)
    VALUES ('hapoalim','9','cc-paid','completed', $1::date + time '08:00','כרטיס זז',-1000,'ILS',-1000,true,'card_settlement')`, [today]);
  // note: other settlement lines from earlier tests may exist on other days only
  const c = await only();
  assert.equal(c.chargedToday, day);
  assert.equal(openMonth(c), nextYm);
  await pool.query(`DELETE FROM transactions WHERE dedupe_key IN ('cc-1','cc-paid')`);
  await pool.query(`DELETE FROM app_meta WHERE key IN ('month_mode','billing_day_overrides')`);
  for (const r of before.rows) await pool.query(`INSERT INTO app_meta (key, value) VALUES ($1,$2)`, [r.key, r.value]);
});

test('charge mode: on the card charge day, a still-pending purchase goes to the next bill', async () => {
  const { budgetFields } = await import('../src/classify.js');
  const ctx = (now) => ({ mode: 'charge', billingDay: new Map([['max|1', 2]]), now: new Date(now) });
  const row = (date) => ({ provider: 'max', account_number: '1', status: 'pending', charged_amount: -40, original_amount: -40, txn_date: date, processed_date: date });
  const ym = (f) => new Date(f.budget_date).toLocaleDateString('sv-SE', { timeZone: 'Asia/Jerusalem' }).slice(0, 10);
  // the day before the charge: still this bill
  assert.equal(ym(budgetFields(row('2026-11-30T10:00:00Z'), ctx('2026-12-01T10:00:00Z'))), '2026-12-02');
  // charge day: everything still pending → January
  assert.equal(ym(budgetFields(row('2026-11-30T10:00:00Z'), ctx('2026-12-02T10:00:00Z'))), '2027-01-03'); // 2.1.2027 is Shabbat
  assert.equal(ym(budgetFields(row('2026-12-02T08:00:00Z'), ctx('2026-12-02T10:00:00Z'))), '2027-01-03');
});

test('a charge moved by hand out of the fixed section leaves its fixed item; the rest still match by name', { skip: !url }, async () => {
  const { fixedStatus } = await import('../src/fixed.js');
  const pool = new pg.Pool({ connectionString: url });
  const fb = (await pool.query('SELECT id FROM categories WHERE is_fallback')).rows[0].id;
  const top = (await pool.query(`SELECT id FROM categories WHERE name='לקבועים' AND parent_id IS NULL`)).rows[0].id;
  await pool.query(`INSERT INTO fixed_items (name, pattern, expected_amount, category_id) VALUES ('דמי כיס בדיקה','MYMAXQ',350,$1)`, [top]);
  const ins = await pool.query(`INSERT INTO transactions (provider, account_number, dedupe_key, status, txn_date, description, original_amount, original_currency, charged_amount, budget_amount, budget_date, category_id, category_source)
    VALUES ('max','1','mq1','completed', now(),'MYMAXQ',-150,'ILS',-150,150, now(), $1, 'rule'),
           ('max','1','mq2','completed', now(),'MYMAXQ',-100,'ILS',-100,100, now(), $2, 'user') RETURNING id`, [top, fb]);
  await pool.query(`UPDATE transactions SET fixed_override=true WHERE dedupe_key='mq2'`);
  const it = (await fixedStatus(pool, new Date())).find((i) => i.pattern === 'MYMAXQ');
  assert.equal(it.paid, 150); // the ₪100 the family moved to "בזבוזים" isn't pocket money
  await pool.query('DELETE FROM transactions WHERE id = ANY($1::bigint[])', [ins.rows.map((r) => r.id)]);
  await pool.query(`DELETE FROM fixed_items WHERE pattern='MYMAXQ'`);
  await pool.end();
});

test('a charge whose name matches a fixed payment is classified into its sub-section', { skip: !url }, async () => {
  const { classify } = await import('../src/classify.js');
  const pool = new pg.Pool({ connectionString: url });
  const top = (await pool.query(`SELECT id FROM categories WHERE name='לקבועים' AND parent_id IS NULL`)).rows[0].id;
  const sub = (await pool.query(`INSERT INTO categories (name, icon, parent_id) VALUES ('דמי כיס ק', '🧒', $1) RETURNING id`, [top])).rows[0].id;
  await pool.query(`INSERT INTO fixed_items (name, pattern, expected_amount, category_id) VALUES ('דמי כיס ק','MYMAXZ',350,$1)`, [sub]);
  const ins = await pool.query(`INSERT INTO transactions (provider, account_number, dedupe_key, status, txn_date, description, original_amount, original_currency, charged_amount, fixed_override)
    VALUES ('max','1','mz1','completed', now(),'MYMAXZ',-50,'ILS',-50,false), ('max','1','mz2','completed', now(),'MYMAXZ',-100,'ILS',-100,true) RETURNING id`);
  await classify(pool, { ids: ins.rows.map((r) => r.id) });
  const got = (await pool.query(`SELECT dedupe_key, category_id FROM transactions WHERE dedupe_key IN ('mz1','mz2') ORDER BY dedupe_key`)).rows;
  assert.equal(String(got[0].category_id), String(sub));   // caught by the word
  assert.notEqual(String(got[1].category_id), String(sub)); // moved out by hand – stays out
  await pool.query(`DELETE FROM transactions WHERE dedupe_key IN ('mz1','mz2')`);
  await pool.query(`DELETE FROM fixed_items WHERE pattern='MYMAXZ'`);
  await pool.end();
});

test('a fixed payment with an end month is not expected after it', { skip: !url }, async () => {
  const { fixedStatus } = await import('../src/fixed.js');
  const pool = new pg.Pool({ connectionString: url });
  const ym = (d) => d.toLocaleDateString('sv-SE', { timeZone: 'Asia/Jerusalem' }).slice(0, 7);
  const now = new Date();
  await pool.query(`INSERT INTO fixed_items (name, pattern, expected_amount, ends_month) VALUES ('תיכון בדיקה','תיכוןזז',468,$1)`, [ym(now)]);
  const has = async (d) => (await fixedStatus(pool, d)).some((i) => i.pattern === 'תיכוןזז');
  assert.equal(await has(now), true);                                   // its last month
  assert.equal(await has(new Date(now.getTime() + 40 * 864e5)), false); // after it: gone
  await pool.query(`DELETE FROM fixed_items WHERE pattern='תיכוןזז'`);
  await pool.end();
});

test('a pending purchase the card company stops listing is cancelled after two syncs, and comes back if it reappears', { skip: !url }, async () => {
  const day = (k) => new Date(Date.now() - k * 864e5).toISOString();
  const keep = txn({ description: 'קפה קבוע', date: day(3), chargedAmount: -20, originalAmount: -20, status: 'completed' });
  const gone = txn({ description: 'חשבונית ירוקה בדיקה', date: day(2), chargedAmount: 0, originalAmount: -64, status: 'pending' });
  const acc = (txns) => ({ accounts: [{ accountNumber: '8801', txns }] });
  await storeScrapeResult(pool, card, acc([keep, gone]));
  const st = async () => (await pool.query(`SELECT excluded, exclude_reason, missed_syncs FROM transactions WHERE description='חשבונית ירוקה בדיקה'`)).rows[0];
  const r1 = await storeScrapeResult(pool, card, acc([keep]));
  assert.equal((await st()).excluded, false); // one miss isn't enough
  assert.equal(r1.cancelled.length, 0);
  const r2 = await storeScrapeResult(pool, card, acc([keep]));
  assert.equal((await st()).exclude_reason, 'cancelled');
  assert.equal(r2.cancelled[0].amount, 64);
  await storeScrapeResult(pool, card, acc([keep, gone])); // back again
  const back = await st();
  assert.equal(back.excluded, false);
  assert.equal(back.missed_syncs, 0);
  await pool.query(`DELETE FROM transactions WHERE account_number='8801'`);
});

test('a monthly card with some quick lines keeps its charge day; a debit card gets 0', { skip: !url }, async () => {
  const { budgetContext } = await import('../src/classify.js');
  const add = (acc, txn, proc, i) => pool.query(`INSERT INTO transactions (provider, account_number, dedupe_key, status, txn_date, processed_date, description, original_amount, original_currency, charged_amount)
    VALUES ('isracard',$1,$2,'completed',$3,$4,'x',-10,'ILS',-10)`, [acc, `bd-${acc}-${i}`, txn, proc]);
  const ago = (k) => new Date(Date.now() - k * 864e5);
  // monthly on the 2nd: 6 purchases a few weeks before, 5 lines charged the next day
  const charge = new Date(`${ago(40).toISOString().slice(0, 8)}02T10:00:00Z`);
  for (let i = 0; i < 6; i++) await add('7701', new Date(charge - (8 + i * 4) * 864e5), charge, i);
  for (let i = 0; i < 5; i++) await add('7701', ago(50 + i * 7), ago(49 + i * 7), 10 + i);
  // debit: every line one or two days later, on all sorts of days
  for (let i = 0; i < 10; i++) await add('7702', ago(20 + i * 3), ago(19 + i * 3 - (i % 2)), i);
  const ctx = await budgetContext(pool);
  assert.equal(ctx.billingDay.get('isracard|7701'), 2);
  assert.equal(ctx.billingDay.get('isracard|7702'), 0);
  await pool.query(`DELETE FROM transactions WHERE dedupe_key LIKE 'bd-%'`);
});

test('a computed card charge takes the date the company already set, or moves off Shabbat', async () => {
  const { alignChargeDate } = await import('../src/classify.js');
  const ctx = { chargeDates: [{ provider: 'max', account: '1927', d: '2027-01-03' }, { provider: 'visaCal', account: '6811', d: '2027-01-02' }] };
  const t = new Date('2027-01-02T12:00:00+02:00'); // a Saturday
  const f = (d) => new Date(d).toLocaleDateString('sv-SE', { timeZone: 'Asia/Jerusalem' });
  assert.equal(f(alignChargeDate(ctx, 'max', '0720', t)), '2027-01-03');      // same company, other card
  assert.equal(f(alignChargeDate(ctx, 'visaCal', '5152', t)), '2027-01-02');  // Cal kept the 2nd
  assert.equal(f(alignChargeDate(ctx, 'isracard', '1', t)), '2027-01-03');    // nothing known: Shabbat → Sunday
  assert.equal(f(alignChargeDate(ctx, 'isracard', '1', new Date('2027-02-02T12:00:00+02:00'))), '2027-02-02');
});

test('a bank pending line that leaves the list is never marked cancelled', { skip: !url }, async () => {
  const day = (k) => new Date(Date.now() - k * 864e5).toISOString();
  const other = txn({ description: 'העברה רגילה', date: day(3), chargedAmount: -20, originalAmount: -20 });
  const sal = txn({ description: 'משכורת בדיקה', date: day(1), chargedAmount: 11000, originalAmount: 11000, status: 'pending' });
  const acc = (txns) => ({ accounts: [{ accountNumber: '7-7-777', txns }] });
  await storeScrapeResult(pool, bank, acc([other, sal]));
  await storeScrapeResult(pool, bank, acc([other]));
  const r = await storeScrapeResult(pool, bank, acc([other]));
  assert.equal(r.cancelled.length, 0);
  const row = (await pool.query(`SELECT excluded, exclude_reason FROM transactions WHERE description='משכורת בדיקה'`)).rows[0];
  assert.notEqual(row.exclude_reason, 'cancelled');
  await pool.query(`DELETE FROM transactions WHERE account_number='7-7-777'`);
});

test('a pending line with charged amount 0 (Max) gets its real amount when it becomes final', { skip: !url }, async () => {
  const d = new Date(Date.now() - 2 * 864e5).toISOString();
  const pend = txn({ description: 'MYMAX בדיקה', date: d, chargedAmount: 0, originalAmount: -150, status: 'pending' });
  await storeScrapeResult(pool, card, { accounts: [{ accountNumber: '0720', txns: [pend] }] });
  const done = txn({ description: 'MYMAX בדיקה', date: d, chargedAmount: -150, originalAmount: -150, status: 'completed', identifier: 'mx-777', processedDate: new Date(Date.now() + 30 * 864e5).toISOString() });
  const r = await storeScrapeResult(pool, card, { accounts: [{ accountNumber: '0720', txns: [done] }] });
  assert.equal(r.promoted, 1);
  const row = (await pool.query(`SELECT status, charged_amount FROM transactions WHERE description='MYMAX בדיקה'`)).rows;
  assert.equal(row.length, 1);
  assert.equal(row[0].status, 'completed');
  assert.equal(Number(row[0].charged_amount), -150);
  await pool.query(`DELETE FROM transactions WHERE description='MYMAX בדיקה'`);
});

test('a pending line whose final line is written differently ("PAYBOX" → "PAYBOX TEL AVIV IL") is settled, not cancelled', { skip: !url }, async () => {
  // k days ago at noon, Israel time – so the final line ("that day, 00:00") is the same Israeli day whatever the hour the test runs
  // (run between midnight and 2am, "now" in UTC was still yesterday and the final line came out a day before the pending one)
  const day = (k) => `${new Date(Date.now() - k * 864e5).toLocaleDateString('sv-SE', { timeZone: 'Asia/Jerusalem' })}T10:00:00.000Z`;
  const keep = txn({ description: 'קפה קבוע 2', date: day(3), chargedAmount: -20, originalAmount: -20, status: 'completed' });
  const pend = txn({ description: 'PAYBOX', date: day(2), chargedAmount: 0, originalAmount: -132, status: 'pending' });
  const acc = (txns) => ({ accounts: [{ accountNumber: '0721', txns }] });
  await storeScrapeResult(pool, card, acc([keep, pend]));
  await pool.query(`UPDATE transactions SET note='מתנה לנועה', category_source='user' WHERE description='PAYBOX' AND account_number='0721'`);
  const fin = txn({ description: 'PAYBOX TEL AVIV IL', date: day(2).slice(0, 10) + 'T00:00:00.000Z', chargedAmount: -132, originalAmount: -132, status: 'completed', identifier: 'pb-1' });
  const r1 = await storeScrapeResult(pool, card, acc([keep, fin]));
  const r2 = await storeScrapeResult(pool, card, acc([keep, fin]));
  assert.equal(r1.cancelled.length + r2.cancelled.length, 0); // no "cancelled" push
  const rows = (await pool.query(`SELECT status, note, excluded FROM transactions WHERE account_number='0721' AND description ILIKE 'PAYBOX%'`)).rows;
  assert.equal(rows.length, 1);
  assert.equal(rows[0].status, 'completed');
  assert.equal(rows[0].note, 'מתנה לנועה');
  assert.equal(rows[0].excluded, false);
  await pool.query(`DELETE FROM transactions WHERE account_number='0721'`);
});

test('a fixed payment set to "paid by card" is expected in the next card charge, not on its day from the bank', { skip: !url }, async () => {
  const { fixedStatus } = await import('../src/fixed.js');
  const pool = new pg.Pool({ connectionString: url });
  await pool.query(`INSERT INTO app_meta (key, value) VALUES ('month_mode','charge') ON CONFLICT (key) DO UPDATE SET value='charge'`);
  await pool.query(`INSERT INTO fixed_items (name, pattern, expected_amount, expected_day, pay_via) VALUES ('פייבוקס חוג','PAYBOXQQ',132,30,'card')`);
  const it = (await fixedStatus(pool, new Date())).find((i) => i.pattern === 'PAYBOXQQ');
  assert.equal(it.via_bank, false);
  assert.ok(it.bank_date && it.bank_date.slice(8) !== '30', it.bank_date); // on the cards' charge day, not its own day
  await pool.query(`UPDATE fixed_items SET pay_via='bank' WHERE pattern='PAYBOXQQ'`);
  const b = (await fixedStatus(pool, new Date())).find((i) => i.pattern === 'PAYBOXQQ');
  assert.equal(b.via_bank, true);
  assert.equal(b.bank_date?.slice(8), b.due_date?.slice(8));
  await pool.query(`DELETE FROM fixed_items WHERE pattern='PAYBOXQQ'`);
  await pool.query(`DELETE FROM app_meta WHERE key='month_mode'`);
  await pool.end();
});

test('a credit from the card company itself is "other income", a shop refund stays in its category', { skip: !url }, async () => {
  await pool.query(`INSERT INTO transactions (provider, account_number, dedupe_key, status, txn_date, description, original_amount, charged_amount)
    VALUES ('max','7127','cc-credit','completed','2026-08-03T10:00:00Z','מקס',45.51,53.7),
           ('max','7127','cc-shop','completed','2026-08-03T10:00:00Z','מקס סטוק',80,80)`);
  await classify(pool, { sinceDays: 3650 });
  const r = Object.fromEntries((await pool.query(
    `SELECT dedupe_key, excluded, exclude_reason FROM transactions WHERE dedupe_key LIKE 'cc-%'`)).rows.map((x) => [x.dedupe_key, `${x.excluded}:${x.exclude_reason}`]));
  assert.deepEqual(r, { 'cc-credit': 'true:income', 'cc-shop': 'false:null' });
});

test('a project category: whole-project total, no monthly budget, and once closed its shops go back', { skip: !url }, async () => {
  const { classify } = await import('../src/classify.js');
  const { monthSummary } = await import('../src/budget.js');
  const { monthForecast } = await import('../src/fixed.js');
  const pid = (await pool.query(`INSERT INTO categories (name, project, project_budget, starts_on) VALUES ('זמני-שיפוץ', true, 40000, '2033-02-01') RETURNING id`)).rows[0].id;
  await pool.query(`INSERT INTO rules (merchant_pattern, category_id, created_by) VALUES ('הום סנטר זמני', $1, 'test')`, [pid]);
  const add = (k, d) => pool.query(`INSERT INTO transactions (provider, account_number, dedupe_key, status, txn_date, processed_date, description, original_amount, original_currency, charged_amount)
    VALUES ('max','1',$1,'completed',$2,$2,'הום סנטר זמני',-1000,'ILS',-1000) RETURNING id`, [k, d]);
  const old = (await add('proj-0', '2033-01-20T10:00:00+02:00')).rows[0].id; // before the project started
  const a = (await add('proj-1', '2033-02-05T10:00:00+02:00')).rows[0].id;
  const b = (await add('proj-2', '2033-03-05T10:00:00+02:00')).rows[0].id;
  await classify(pool, { ids: [old, a, b] });
  assert.notEqual((await pool.query('SELECT category_id FROM transactions WHERE id=$1', [old])).rows[0].category_id, pid);
  const s = await monthSummary(pool, new Date('2033-03-15T12:00:00+02:00'));
  const p = s.find((c) => c.id === pid);
  assert.equal(p.spent, 1000);
  assert.equal(p.project_spent, 2000);
  assert.equal(p.project_first, '2033-02');
  assert.equal(p.budget, null); // counted as spent in the forecast, not as a monthly budget
  const fc = await monthForecast(pool, new Date('2033-03-15T12:00:00+02:00'), { currentMonth: '2033-03' });
  assert.equal(fc.categories.find((c) => c.id === pid).value, 1000);
  // over: a later charge from the same shop goes back to its usual place, the old ones stay
  await pool.query(`UPDATE categories SET closed_at='2033-03-20T00:00:00+02:00' WHERE id=$1`, [pid]);
  const c = (await add('proj-3', '2033-04-05T10:00:00+02:00')).rows[0].id;
  await classify(pool, { ids: [a, b, c] });
  const cats = Object.fromEntries((await pool.query('SELECT id, category_id FROM transactions WHERE id = ANY($1)', [[a, b, c]])).rows.map((r) => [r.id, r.category_id]));
  assert.equal(cats[a], pid);
  assert.equal(cats[b], pid);
  assert.notEqual(cats[c], pid);
  await pool.query('DELETE FROM transactions WHERE id = ANY($1)', [[old, a, b, c]]);
  await pool.query(`DELETE FROM rules WHERE category_id=$1`, [pid]);
  await pool.query('DELETE FROM categories WHERE id=$1', [pid]);
});

test('forecast log names the line that moved and where it went', { skip: !url }, async () => {
  const { recordForecast, forecastLog } = await import('../src/forecastLog.js');
  const cat = async (name) => (await pool.query(`INSERT INTO categories (name) VALUES ($1) RETURNING id`, [name])).rows[0].id;
  const a = await cat('זמני-בזבוזים'); const b = await cat('זמני-דמי כיס');
  const t = (await pool.query(`INSERT INTO transactions (provider, account_number, dedupe_key, status, txn_date, budget_date, description, original_amount, original_currency, charged_amount, budget_amount, category_id)
    VALUES ('max','1','mv-1','completed','2032-03-05','2032-03-05','רמי לוי',-90,'ILS',-90,90,$1) RETURNING id`, [a])).rows[0].id;
  const fc = (spentA, spentB) => ({ month: '2032-03', future: true, cardsOpen: true, left: 1000 - spentA - Math.max(500, spentB),
    income: { lines: [], other: 0 }, fixedParts: [], fixed: { actual: 0 },
    categories: [{ id: a, name: 'זמני-בזבוזים', icon: '🛍️', spent: spentA, budget: null, value: spentA },
      { id: b, name: 'זמני-דמי כיס', icon: '👦', spent: spentB, budget: 500, value: 500 }] });
  const when = new Date('2032-03-15T12:00:00+02:00');
  await recordForecast(pool, fc(90, 0), when);
  await pool.query(`UPDATE transactions SET category_id=$2 WHERE id=$1`, [t, b]);
  await recordForecast(pool, fc(0, 90), when);
  const [c] = await forecastLog(pool, '2032-03');
  assert.equal(c.items.length, 1);
  assert.match(c.items[0].why, /רמי לוי ₪90 · הועבר ל„זמני-דמי כיס”/);
  assert.equal(c.items[0].tx, String(t));
  // marked "not counted"
  await pool.query(`UPDATE transactions SET category_id=$2 WHERE id=$1`, [t, a]);
  await recordForecast(pool, fc(90, 90), when); // back (budget of b still covers it)
  await pool.query(`UPDATE transactions SET excluded=true, exclude_reason='user' WHERE id=$1`, [t]);
  await recordForecast(pool, fc(0, 0), when);
  const [d] = await forecastLog(pool, '2032-03');
  assert.match(d.items[0].why, /רמי לוי ₪90 · סומן „לא נספר”/);
  await pool.query(`DELETE FROM forecast_changes WHERE month='2032-03'; DELETE FROM forecast_snaps WHERE month='2032-03'`);
  await pool.query(`DELETE FROM transactions WHERE id=$1`, [t]);
  await pool.query(`DELETE FROM categories WHERE id = ANY($1)`, [[a, b]]);
});

test('forecast log: a change to "צפוי להישאר" is written with its reasons', { skip: !url }, async () => {
  const { recordForecast, forecastLog, explainPart } = await import('../src/forecastLog.js');
  const fc = (o = {}) => ({
    month: '2031-05', future: true, cardsOpen: true, left: 1000,
    income: { lines: [{ name: 'משכורת', icon: '💼', value: 10000, arrived: false, expected: 10000, actual: 0 }], other: 0 },
    fixedParts: [{ id: 1, name: 'ביטוח', expected: 142, paid: null, value: 142 }],
    fixed: { actual: 0 },
    categories: [{ id: 5, name: 'סופר', icon: '🛒', spent: 4000, budget: 5000, value: 5000 }],
    ...o,
  });
  const when = new Date('2031-05-15T12:00:00+02:00');
  assert.equal(await recordForecast(pool, fc(), when), null); // first look: just remembered
  assert.equal(await recordForecast(pool, fc(), when), null); // nothing moved
  await recordForecast(pool, fc({ left: 830, fixedParts: [{ id: 1, name: 'ביטוח', expected: 142, paid: 172, value: 172 }], fixed: { actual: 172 },
    categories: [{ id: 5, name: 'סופר', icon: '🛒', spent: 5140, budget: 5000, value: 5140 }] }), when);
  const [c] = await forecastLog(pool, '2031-05');
  assert.equal(c.delta, -170);
  assert.deepEqual(c.items.map((i) => [i.name, i.delta]), [['סופר', -140], ['ביטוח', -30]]);
  assert.match(c.items[0].why, /חריגה/);
  assert.match(c.items[1].why, /במקום/);
  assert.match(explainPart('cat:5', { kind: 'cat', value: 1300, spent: 200, budget: 1300 }, { kind: 'cat', value: 1500, spent: 200, budget: 1500 }).why, /התקציב שונה/);
});

test('planned one-time expense: counted until its charge comes, suggested by amount, linked and learned', { skip: !url }, async () => {
  const P = await import('../src/planned.js');
  const { monthForecast } = await import('../src/fixed.js');
  const when = new Date('2031-03-15T12:00:00+02:00');
  const id = await P.createPlanned(pool, { name: 'טיול בני עקיבא', amount: 420, month: '2031-03' });
  let fc = await monthForecast(pool, when, { currentMonth: '2031-03' });
  assert.equal(fc.planned.open, 420);
  const before = fc.left;
  await pool.query(`INSERT INTO transactions (provider, account_number, dedupe_key, status, txn_date, description, original_amount, charged_amount)
    VALUES ('hapoalim','1','pl-1','completed','2031-03-10T10:00:00+02:00','BNEI AKIVA TRIP',-440,-440),
           ('hapoalim','1','pl-2','completed','2031-03-11T10:00:00+02:00','שופרסל',-900,-900)`);
  await classify(pool, { sinceDays: 3650 });
  const sg = await P.suggestions(pool);
  assert.deepEqual(sg.map((x) => x.tx.description), ['BNEI AKIVA TRIP']); // within 15%, the supermarket is not
  await P.linkPlanned(pool, id, sg[0].tx.id);
  const it = (await pool.query('SELECT keyword FROM planned_items WHERE id=$1', [id])).rows[0];
  assert.equal(it.keyword, 'BNEI');
  fc = await monthForecast(pool, when, { currentMonth: '2031-03' });
  assert.equal(fc.planned.open, 0);
  assert.equal(fc.planned.spent, 440);
  assert.equal(Math.round(before - fc.left), 20); // the charge came out 20 more than planned (the supermarket stays within its budget)
  // undo: back to where it was, and it isn't offered again
  await P.unlinkPlanned(pool, id);
  assert.equal((await P.suggestions(pool)).length, 0);
});

test('category history: months before, their average, and by this point of the month', { skip: !url }, async () => {
  const { categoryHistory } = await import('../src/history.js');
  await pool.query(`INSERT INTO app_meta (key, value) VALUES ('month_mode', 'purchase') ON CONFLICT (key) DO UPDATE SET value='purchase'`);
  const rows = [];
  // Jan is the first month of data (left out); Feb and Mar: 300 by the 15th, 1000 in all; Apr (shown): 200 so far
  for (const [d, a] of [['2030-01-10', 500], ['2030-02-05', 300], ['2030-02-25', 700], ['2030-03-10', 300], ['2030-03-20', 700], ['2030-04-03', 200]]) {
    rows.push(`('hapoalim','h1','ch-${d}','completed','${d}T10:00:00+03:00','שופרסל',${-a},${-a})`);
  }
  await pool.query(`DELETE FROM transactions`);
  await pool.query(`INSERT INTO transactions (provider, account_number, dedupe_key, status, txn_date, description, original_amount, charged_amount) VALUES ${rows.join(',')}`);
  await classify(pool, { sinceDays: 10000 });
  const sup = (await pool.query(`SELECT id FROM categories WHERE name='סופר'`)).rows[0].id;
  const h = await categoryHistory(pool, '2030-04', { now: new Date('2030-04-16T00:00:00+03:00') });
  assert.deepEqual(h.months, ['2030-02', '2030-03']);
  assert.equal(h.cats[sup].avg, 1000);
  assert.equal(h.cats[sup].avgToDate, 300); // ~half the month: only what was spent by the 15th–16th
  await pool.query(`UPDATE app_meta SET value='charge' WHERE key='month_mode'`);
});

test('forecast log: steps a few minutes apart are one change, and what cancels out is dropped', async () => {
  const { mergeClose } = await import('../src/forecastLog.js');
  const rows = [
    { id: 1, at: '2026-12-05T18:40:00Z', before: 7321, after: 7267, items: [{ key: 'inc:other', name: 'הכנסות אחרות', delta: -54, why: 'x' }] },
    { id: 2, at: '2026-12-05T18:41:00Z', before: 7267, after: 7266, items: [{ key: 'cat:5', name: 'בזבוזים', delta: -55, why: 'חריגה' }, { key: 'inc:other', name: 'הכנסות אחרות', delta: 54, why: 'מקס' }] },
  ];
  const m = mergeClose(rows);
  assert.equal(m.length, 1);
  assert.equal(m[0].delta, -55);
  assert.deepEqual(m[0].items.map((i) => i.name), ['בזבוזים']);
});

test('a pending line under another name of the same shop is settled; unclear pairs and double charges are asked', { skip: !url }, async () => {
  const { detectDuplicates, openChecks, answerCheck } = await import('../src/dups.js');
  await pool.query('DELETE FROM dup_checks; DELETE FROM transactions');
  const card = { id: 'max', company: 'max', kind: 'card' };
  const now = new Date();
  now.setUTCHours(12, 0, 0, 0); // pairs an hour apart stay on one day whatever the time the test runs
  const d = (h) => new Date(now.getTime() - h * 3600e3).toISOString();
  // 1. "אבולעפיה האופים בעזריאלי" pending, then "האופים בעזריאלי" final: one purchase
  const pend = txn({ description: 'אבולעפיה האופים בעזריאלי', chargedAmount: -66, status: 'pending', date: d(30), identifier: undefined });
  await storeScrapeResult(pool, card, { accounts: [{ accountNumber: '1927', txns: [pend] }] });
  await storeScrapeResult(pool, card, { accounts: [{ accountNumber: '1927', txns: [pend, txn({ description: 'האופים בעזריאלי', chargedAmount: -66, date: d(29), identifier: 'ab1' })] }] });
  const left = (await pool.query(`SELECT description, status FROM transactions WHERE account_number='1927'`)).rows;
  assert.deepEqual(left.map((r) => r.status), ['completed']);

  // 2. pending and final, same amount and day, names with nothing in common: asked
  const p2 = txn({ description: 'PAYPAL *XYZSHOP', chargedAmount: -50, status: 'pending', date: d(20), identifier: undefined });
  await storeScrapeResult(pool, card, { accounts: [{ accountNumber: '0720', txns: [p2, txn({ description: 'אלי אקספרס', chargedAmount: -50, date: d(19), identifier: 'c2' })] }] });
  // 3. two final charges alike the same day: a possible double charge, alerted
  await storeScrapeResult(pool, card, { accounts: [{ accountNumber: '0720', txns: [
    txn({ description: 'פז יילו רעננה', chargedAmount: -250, date: d(10), identifier: 'f1' }),
    txn({ description: 'פז יילו רעננה', chargedAmount: -250, date: d(9), identifier: 'f2' })] }] });
  const fresh = await detectDuplicates(pool);
  assert.equal(fresh.length, 1);
  const open = await openChecks(pool);
  assert.deepEqual(open.map((c) => c.kind).sort(), ['double', 'pending']);
  assert.equal((await detectDuplicates(pool)).length, 0); // asked once
  // answers
  await answerCheck(pool, open.find((c) => c.kind === 'pending').id, 'same');
  assert.equal((await pool.query(`SELECT count(*)::int AS n FROM transactions WHERE description='PAYPAL *XYZSHOP'`)).rows[0].n, 0);
  await answerCheck(pool, open.find((c) => c.kind === 'double').id, 'double');
  assert.match((await pool.query(`SELECT note FROM transactions WHERE dedupe_key LIKE '%f2%' OR (description='פז יילו רעננה' AND note IS NOT NULL)`)).rows[0].note, /כפול/);
  assert.equal((await openChecks(pool)).length, 0);
});

test('a pending line with no shop name: settled by the final charge (same card and amount), its category kept; never remembered as a rule', { skip: !url }, async () => {
  const { matchRule } = await import('../src/classify.js');
  await pool.query('DELETE FROM dup_checks; DELETE FROM transactions');
  const card = { id: 'max', company: 'max', kind: 'card' };
  const now = new Date(); now.setUTCHours(12, 0, 0, 0);
  const d = (h) => new Date(now.getTime() - h * 3600e3).toISOString();
  const pend = txn({ description: '', chargedAmount: -20.1, status: 'pending', date: d(30), identifier: undefined });
  await storeScrapeResult(pool, card, { accounts: [{ accountNumber: '1927', txns: [pend] }] });
  const cat = (await pool.query(`SELECT id FROM categories WHERE parent_id IS NULL AND NOT is_fallback ORDER BY id LIMIT 1`)).rows[0].id;
  await pool.query(`UPDATE transactions SET category_id=$1, category_source='user' WHERE account_number='1927'`, [cat]);
  // next day: the pending is gone, the final one has the shop's name
  await storeScrapeResult(pool, card, { accounts: [{ accountNumber: '1927', txns: [txn({ description: 'קרפור אונליין', chargedAmount: -20.1, date: d(6), identifier: 'cf1' })] }] });
  const rows = (await pool.query(`SELECT description, status, category_id, category_source, excluded FROM transactions WHERE account_number='1927'`)).rows;
  assert.equal(rows.length, 1);
  assert.equal(rows[0].description, 'קרפור אונליין');
  assert.equal(rows[0].category_id, cat);
  assert.equal(rows[0].category_source, 'user');
  // a rule with neither a shop nor a memo never matches
  assert.equal(matchRule([{ id: 1, merchant_pattern: '', memo_pattern: null, account_number: null, category_id: 5, priority: 10, created_by: 'x' }], { description: 'שופרסל', memo: '', account_number: '1' }), null);
});

test('a bank line "מסטרקרד" is the Isracard bill, not an expense', () => {
  const rows = normalizeAccount('hapoalim', 'bank', { accountNumber: '12-1', txns: [
    txn({ description: 'מסטרקרד', chargedAmount: -7561 }), txn({ description: 'מאסטרקארד', chargedAmount: -100 }),
    txn({ description: 'מסטר קארד', chargedAmount: -100 }), txn({ description: 'מאסטר שף בע"מ', chargedAmount: -100 })] });
  assert.deepEqual(rows.map((r) => r.excluded), [true, true, true, false]);
});

test('an income with no amount set is expected at the average of its last months (marked as an estimate)', { skip: !url }, async () => {
  const { monthIncome } = await import('../src/income.js');
  const id = (await pool.query(`INSERT INTO income_sources (name, patterns, sort_order) VALUES ('הערכה', 'zzest', 98) RETURNING id`)).rows[0].id;
  const add = (k, d, a) => pool.query(`INSERT INTO transactions (provider, account_number, dedupe_key, status, txn_date, budget_date, description, original_amount, original_currency, charged_amount, excluded, exclude_reason, income_source_id)
    VALUES ('hapoalim','8-8-888',$1,'completed',$2,$2,'zzest',$3,'ILS',$3,true,'income',$4)`, [k, d, a, id]);
  await add('est1', '2026-08-01T10:00:00Z', 9000);
  await add('est2', '2026-10-01T10:00:00Z', 12000);
  await add('est3', '2026-11-01T10:00:00Z', 11971);
  await add('est4', '2026-12-01T10:00:00Z', 19119);
  const jan = (await monthIncome(pool, new Date('2027-01-15T10:00:00Z'))).sources.find((s) => s.id === id);
  assert.equal(jan.estimated, true);
  assert.equal(Number(jan.expected), Math.round((12000 + 11971 + 19119) / 3)); // last 3 months it came in
  assert.deepEqual(jan.estimate.months.map((m) => m.month), ['2026-12', '2026-11', '2026-10']);
  // a set amount wins
  await pool.query('UPDATE income_sources SET expected_amount=15000 WHERE id=$1', [id]);
  const set = (await monthIncome(pool, new Date('2027-01-15T10:00:00Z'))).sources.find((s) => s.id === id);
  assert.equal(Number(set.expected), 15000);
  assert.equal(set.estimated, undefined);
  await pool.query(`DELETE FROM transactions WHERE dedupe_key LIKE 'est_'`);
  await pool.query('DELETE FROM income_sources WHERE id=$1', [id]);
  // money received over Bit, or many small lines a month, is not expected ahead
  for (const [name, pattern, lines] of [['קיבלנו בביט (בדיקה)', 'bit', 1], ['עבודות קטנות', 'zzsmall', 4]]) {
    const sid = (await pool.query(`INSERT INTO income_sources (name, patterns, sort_order) VALUES ($1, $2, 97) RETURNING id`, [name, pattern])).rows[0].id;
    for (const [i, d] of ['2026-11-05', '2026-12-05'].entries()) {
      for (let k = 0; k < lines; k++) {
        await pool.query(`INSERT INTO transactions (provider, account_number, dedupe_key, status, txn_date, budget_date, description, original_amount, original_currency, charged_amount, excluded, exclude_reason, income_source_id)
          VALUES ('hapoalim','8-8-888',$1,'completed',$2,$2,'zzirr',300,'ILS',300,true,'income',$3)`, [`irr${sid}-${i}-${k}`, `${d}T10:00:00Z`, sid]);
      }
    }
    const got = (await monthIncome(pool, new Date('2027-01-15T10:00:00Z'))).sources.find((s) => s.id === sid);
    assert.equal(got.estimated, undefined, name);
    assert.equal(got.expected, null, name);
    await pool.query(`DELETE FROM transactions WHERE dedupe_key LIKE 'irr%'`);
    await pool.query('DELETE FROM income_sources WHERE id=$1', [sid]);
  }
});

test('sync times: set from the app, sorted, 1–6, an hour apart; defaults until set', { skip: !url }, async () => {
  const { getSyncTimes, setSyncTimes } = await import('../src/syncTimes.js');
  await pool.query(`DELETE FROM app_meta WHERE key='sync_times'`);
  assert.deepEqual(await getSyncTimes(pool), ['07:40', '13:40', '20:40']);
  assert.deepEqual(await setSyncTimes(pool, ['21:00', '08:15']), ['08:15', '21:00']);
  assert.deepEqual(await getSyncTimes(pool), ['08:15', '21:00']);
  await assert.rejects(setSyncTimes(pool, ['08:00', '08:30']), /שעה/);
  await assert.rejects(setSyncTimes(pool, ['25:00']));
  await assert.rejects(setSyncTimes(pool, []));
  await pool.query(`DELETE FROM app_meta WHERE key='sync_times'`);
});

test('engine worker: a library can only reach the bank – every other way out is blocked', async () => {
  const { fork } = await import('node:child_process');
  const net = await import('node:net');
  const dgram = await import('node:dgram');
  const { hostAllowed } = await import('../src/engine/domains.js');
  const { workerExecArgv } = await import('../src/engine/run.js');
  assert.equal(hostAllowed('max', 'www.max.co.il'), true);
  assert.equal(hostAllowed('max', 'max.co.il.'), true);
  assert.equal(hostAllowed('max', 'www.max.co.il.evil.com'), false);
  assert.equal(hostAllowed('max', 'evilmax.co.il'), false);
  assert.equal(hostAllowed('max', '1.2.3.4'), false);
  assert.equal(hostAllowed('max', 'ring.isracard.co.il'), false); // another bank's servers too
  assert.equal(hostAllowed('hapoalim', 'iphone.bankhapoalim.co.il'), false); // not on the new engine

  // listeners that must hear nothing
  const heard = [];
  const tcp = net.createServer((s) => { heard.push('tcp'); s.destroy(); });
  await new Promise((r) => tcp.listen(0, '127.0.0.1', r));
  const udp = dgram.createSocket('udp4');
  udp.on('message', () => heard.push('udp'));
  await new Promise((r) => udp.bind(0, '127.0.0.1', r));
  const fixtures = new URL('./fixtures/', import.meta.url).pathname;
  try {
    const out = await new Promise((resolve, reject) => {
      const child = fork(new URL('../src/engine/worker.js', import.meta.url), [], {
        env: { PATH: process.env.PATH, ENGINE_TEST_LIB: new URL('./fixtures/evil-lib.mjs', import.meta.url).href },
        execArgv: workerExecArgv([fixtures]), stdio: ['ignore', 'ignore', 'inherit', 'ipc'], serialization: 'advanced',
      });
      const got = [];
      child.on('message', (m) => got.push(m));
      child.on('exit', () => resolve(got));
      child.on('error', reject);
      child.send({ company: 'max', credentials: { port: tcp.address().port, udpPort: udp.address().port }, startDate: new Date().toISOString() });
    });
    assert.equal(out.length, 1, 'only the worker itself may reply');
    assert.equal(out[0].accounts[0].accountNumber, 'none', `got out: ${out[0].accounts[0].accountNumber}`);
    await new Promise((r) => setTimeout(r, 200));
    assert.deepEqual(heard, []);
    assert.ok(out[0].blocked.some((b) => b.includes('own lookup')));
  } finally {
    tcp.close(); udp.close();
  }
});

test('switching engines: existing lines move to the new keys instead of coming in twice', { skip: !url }, async () => {
  const { storeScrapeResult } = await import('../src/sync.js');
  const cfg = { id: 'zzmax', company: 'zzmax', kind: 'card' };
  const acc = (txns) => ({ accountNumber: '4321', txns });
  const t = (id, day, amount, desc) => ({ identifier: id, date: `2026-11-${day}T22:00:00.000Z`, chargedAmount: amount, originalAmount: amount, description: desc, status: 'completed' });
  // the old engine's lines
  await storeScrapeResult(pool, cfg, { engine: 'old', accounts: [acc([t('A1', 10, -50, 'קפה ג׳ו'), t('A2', 10, -50, 'קפה ג׳ו'), t('A3', 12, -120, 'סופר יוחננוף'), t('A4', 14, -30, 'פז דלק'), { ...t('A5', '03', -468, 'בית ספר'), installments: { number: 2, total: 6 } }])] });
  await pool.query(`INSERT INTO sync_runs (provider, success, engine) VALUES ('zzmax', true, 'old')`);
  const before = (await pool.query(`SELECT count(*)::int AS n FROM transactions WHERE provider='zzmax'`)).rows[0].n;
  // the new engine: other reference numbers, one date a day off, slightly different wording, plus one real new purchase
  const r = await storeScrapeResult(pool, cfg, { engine: 'new', accounts: [acc([
    t('9001', 10, -50, 'קפה ג׳ו'), t('9002', 10, -50, 'קפה ג׳ו'), t('9003', 11, -120, 'יוחננוף סניף 4'), t('9004', 14, -30, 'פז דלק'), t('9005', 15, -80, 'מסעדה חדשה'), { ...t('9006', '03', -468, 'בית ספר'), installments: { number: 1, total: 5 } }])] });
  const after = (await pool.query(`SELECT count(*)::int AS n FROM transactions WHERE provider='zzmax'`)).rows[0].n;
  assert.equal(r.rekeyed, 5); // incl. the installment numbered differently
  assert.equal(r.inserted.length, 1);
  assert.equal(after, before + 1);
  // next sync on the same engine: plain updates, nothing new
  await pool.query(`INSERT INTO sync_runs (provider, success, engine) VALUES ('zzmax', true, 'new')`);
  const r2 = await storeScrapeResult(pool, cfg, { engine: 'new', accounts: [acc([t('9001', 10, -50, 'קפה ג׳ו'), t('9005', 15, -80, 'מסעדה חדשה')])] });
  assert.equal(r2.rekeyed, 0);
  assert.equal(r2.inserted.length, 0);
  await pool.query(`DELETE FROM transactions WHERE provider='zzmax'`);
  await pool.query(`DELETE FROM sync_runs WHERE provider='zzmax'`);
});

test('the same reference number twice in one result is one purchase (new engine repeats unbilled lines per month)', async () => {
  const { normalizeAccount } = await import('../src/sync.js');
  const t = (id, amount, inst) => ({ identifier: id, date: '2026-12-06T22:00:00.000Z', chargedAmount: amount, description: 'דלק צומת הערבה', installments: inst });
  const rows = normalizeAccount('isracard', 'card', { accountNumber: '7189', txns: [t('518:43', -182.21), t('518:43', -182.21), t('518:43', -182.21), t('516:39', -25), t('516:39', -25),
    t('900', -100, { number: 1, total: 3 }), t('900', -100, { number: 2, total: 3 }),
    { date: '2026-12-06T22:00:00.000Z', chargedAmount: -12, description: 'קפה' }, { date: '2026-12-06T22:00:00.000Z', chargedAmount: -12, description: 'קפה' },
    // same reference number, no installment number, another amount = another installment – kept
    { ...t('777', -468.20), processedDate: '2027-01-02' }, { ...t('777', -468.16), processedDate: '2027-02-02' }] });
  assert.equal(rows.length, 8); // 182.21 once, 25 once, two installments, two coffees (no reference number – kept)
  assert.ok(!rows.some((r) => r.dedupe_key.includes('id:518:43') && r.dedupe_key.endsWith('#2')));
});

test('Max on the new engine: its own rows read like the old engine (charge date, installments, reference)', async () => {
  process.env.TZ = 'Asia/Jerusalem';
  const { remapMax } = await import('../src/engine/maxMap.js');
  const row = (o) => ({ rawTransaction: { planName: 'רגילה', planTypeId: 5, merchantName: ' סופר ', originalCurrency: 'ILS', paymentCurrency: 376, dealData: { arn: 'A1' }, ...o } });
  const out = remapMax([
    row({ purchaseDate: '2026-11-25T00:00:00', paymentDate: '2026-12-02T00:00:00', originalAmount: 100, actualPaymentAmount: 100 }),
    row({ planName: 'תשלומים', planTypeId: 2, comments: 'תשלום 2 מתוך 6', merchantName: 'בית הספר', purchaseDate: '2026-11-04T00:00:00', paymentDate: '2027-01-03T00:00:00',
      originalAmount: 2809, actualPaymentAmount: 468.16, dealData: { arn: '7458', interestAmount: '' } }),
    row({ purchaseDate: '2026-12-06T00:00:00', paymentDate: null, originalAmount: 40, actualPaymentAmount: 0, dealData: { arn: 'P1' } }),
    { rawTransaction: { merchantName: 'סיכום', purchaseDate: '2026-11-01T00:00:00' } }, // a summary row (no plan)
    row({ purchaseDate: '2026-09-01T00:00:00', paymentDate: '2026-10-02T00:00:00', originalAmount: 5, actualPaymentAmount: 5 }), // before the window
  ], new Date('2026-10-20T00:00:00'));
  assert.equal(out.length, 3);
  const [n, inst, p] = [out.find((t) => t.identifier === 'A1'), out.find((t) => t.identifier === '7458_2'), out.find((t) => t.identifier === 'P1')];
  assert.equal(n.chargedAmount, -100);
  assert.equal(n.processedDate, new Date('2026-12-02T00:00:00').toISOString());
  assert.equal(n.description, 'סופר');
  assert.equal(inst.type, 'installments');
  assert.deepEqual(inst.installments, { number: 2, total: 6 });
  assert.equal(inst.date, new Date('2026-12-04T00:00:00').toISOString()); // installment 2 → a month after the purchase
  assert.equal(inst.processedDate, new Date('2027-01-03T00:00:00').toISOString());
  assert.equal(inst.rawTransaction.dealData.interestAmount, undefined); // empty values dropped, like the old engine
  assert.equal(p.status, 'pending');
});

test('own accounts: transfers between household banks are neither spending nor income; a business account stays out, its draws are income', { skip: !url }, async () => {
  const { classify } = await import('../src/classify.js');
  const { setBusiness, transferPairs } = await import('../src/business.js');
  // pure pairing
  const r = (id, provider, acct, day, amount, description) => ({ id, provider, account_number: acct, txn_date: `2026-12-0${day}T10:00:00Z`, charged_amount: amount, description });
  const pairs = transferPairs([
    r(1, 'hapoalim', 'H', 1, -2000, 'העברה לחשבון לאומי'), r(2, 'leumi', 'L', 2, 2000, 'זיכוי מהעברה'),
    r(3, 'hapoalim', 'H', 3, -100, 'חשמל'), r(4, 'leumi', 'L', 3, 100, 'החזר ביטוח'), // same amount, not a transfer
    r(5, 'hapoalim', 'H', 4, -50, 'העברה בביט'), r(6, 'leumi', 'L', 4, 50, 'ביט'), // Bit – not ours
  ], new Set());
  assert.equal(pairs.get(1)?.kind, 'internal');
  assert.equal(pairs.get(2)?.kind, 'internal');
  assert.equal(pairs.has(3) || pairs.has(4) || pairs.has(5) || pairs.has(6), false);

  // in the database
  const add = (k, provider, acct, day, amount, description) => pool.query(
    `INSERT INTO transactions (provider, account_number, dedupe_key, status, txn_date, description, original_amount, original_currency, charged_amount)
     VALUES ($1,$2,$3,'completed',$4,$5,$6,'ILS',$6) RETURNING id`, [provider, acct, k, new Date(Date.now() - (10 - day) * 864e5), description, amount]).then((x) => x.rows[0].id);
  const hOut = await add('own1', 'hapoalim', '12-1', 1, -3000, 'העברה לחשבון אחר');
  const lIn = await add('own2', 'leumi', '10-2', 2, 3000, 'זיכוי העברה');
  const bizSpend = await add('own3', 'discount', '99-9', 3, -800, 'ספק חומרים');
  const bizOut = await add('own4', 'discount', '99-9', 4, -5000, 'העברה לחשבון פרטי');
  const draw = await add('own5', 'hapoalim', '12-1', 4, 5000, 'זיכוי מהעברה');
  await setBusiness(pool, 'discount|99-9', true);
  await classify(pool, { sinceDays: 30 });
  const get = async (id) => (await pool.query('SELECT t.excluded, t.exclude_reason, s.name AS src FROM transactions t LEFT JOIN income_sources s ON s.id=t.income_source_id WHERE t.id=$1', [id])).rows[0];
  assert.equal((await get(hOut)).exclude_reason, 'internal_transfer');
  assert.equal((await get(lIn)).exclude_reason, 'internal_transfer');
  assert.equal((await get(bizSpend)).exclude_reason, 'business');
  assert.equal((await get(bizOut)).exclude_reason, 'business');
  const d = await get(draw);
  assert.equal(d.exclude_reason, 'income');
  assert.equal(d.src, 'משיכה מהעסק');
  // back to a household account: counted again
  await setBusiness(pool, 'discount|99-9', false);
  await classify(pool, { sinceDays: 30 });
  assert.equal((await get(bizSpend)).excluded, false);
  assert.equal((await get(draw)).exclude_reason, 'internal_transfer');
  await pool.query(`DELETE FROM transactions WHERE dedupe_key LIKE 'own_'`);
  await pool.query(`DELETE FROM app_meta WHERE key='business_accounts'`);
});

test('every movement gets a notification: money in (with sender and purpose), our own transfers, the card bill', async () => {
  const { buildMovementMessage } = await import('../src/notify.js');
  const inc = buildMovementMessage({ id: 1, charged_amount: 100, description: 'זיכוי', memo: 'המבצע: Eric. עבור: Family support', exclude_reason: 'income' });
  assert.match(inc.title, /נכנסו 100 ₪ · זיכוי/);
  assert.match(inc.body, /Family support/);
  assert.match(inc.body, /הכנסות אחרות/);
  const sal = buildMovementMessage({ id: 2, charged_amount: 23850, description: 'משכורת', exclude_reason: 'income' }, { source: { name: 'משכורת שחר' } });
  assert.match(sal.title, /משכורת שחר/);
  assert.match(buildMovementMessage({ id: 3, charged_amount: -1500, description: 'העברה', exclude_reason: 'internal_transfer' }).title, /העברה בין החשבונות · יצאו 1,500/);
  assert.match(buildMovementMessage({ id: 4, charged_amount: -7561, description: 'מקס איט', exclude_reason: 'card_settlement' }).title, /חיוב כרטיס/);
});

test('a standing order with the same reference number every month: each month is its own line, none written over', { skip: !url }, async () => {
  const { repairRepeatedRefs } = await import('../src/sync.js');
  await pool.query('DELETE FROM dup_checks; DELETE FROM transactions');
  const bank = { id: 'hapoalim', company: 'hapoalim', kind: 'bank' };
  const so = (d) => txn({ description: 'אריתמטיקס בית', chargedAmount: -1650, originalAmount: -1650, date: `${d}T22:00:00.000Z`, processedDate: `${d}T22:00:00.000Z`, identifier: 48600647 });
  const acc = (...t) => ({ accounts: [{ accountNumber: '12-475-1', txns: t }] });
  await storeScrapeResult(pool, bank, acc(so('2026-11-08')));
  await storeScrapeResult(pool, bank, acc(so('2026-12-08'), so('2026-11-08'))); // newest first, as the bank lists them
  await storeScrapeResult(pool, bank, acc(so('2026-12-08'), so('2026-11-08')));
  await storeScrapeResult(pool, bank, acc(so('2027-01-08'), so('2026-12-08'))); // November left the window
  const dates = (await pool.query(`SELECT to_char(txn_date AT TIME ZONE 'Asia/Jerusalem', 'YYYY-MM-DD') d FROM transactions WHERE account_number='12-475-1' ORDER BY txn_date`)).rows.map((r) => r.d);
  assert.deepEqual(dates, ['2026-11-09', '2026-12-09', '2027-01-09']);
  // the repair: a line holding a later charge's details under an older date goes back to the bank's date
  await pool.query(`UPDATE transactions SET raw='{"eventDate": 20270209}'::jsonb WHERE account_number='12-475-1' AND txn_date < '2026-12-01'`);
  assert.equal((await repairRepeatedRefs(pool)).length, 1);
  assert.equal((await repairRepeatedRefs(pool)).length, 0);
});

test('two bank lines with one reference number on the same day (card bills) keep their own rows whatever the order', { skip: !url }, async () => {
  await pool.query('DELETE FROM dup_checks; DELETE FROM transactions');
  const bank = { id: 'hapoalim', company: 'hapoalim', kind: 'bank' };
  const bill = (a) => txn({ description: 'מקס איט פיננסי', chargedAmount: a, originalAmount: a, date: '2026-11-01T22:00:00.000Z', processedDate: '2026-11-01T22:00:00.000Z', identifier: 34685693 });
  const acc = (...t) => ({ accounts: [{ accountNumber: '12-475-2', txns: t }] });
  await storeScrapeResult(pool, bank, acc(bill(-8846.04), bill(-31105.01)));
  const before = (await pool.query(`SELECT id, charged_amount FROM transactions WHERE account_number='12-475-2' ORDER BY id`)).rows;
  await storeScrapeResult(pool, bank, acc(bill(-31105.01), bill(-8846.04)));
  const after = (await pool.query(`SELECT id, charged_amount FROM transactions WHERE account_number='12-475-2' ORDER BY id`)).rows;
  assert.deepEqual(after, before);
});

test('two mortgage lines with one reference number on one day, the second showing up a sync later: both kept', { skip: !url }, async () => {
  await pool.query('DELETE FROM dup_checks; DELETE FROM transactions');
  const bank = { id: 'hapoalim', company: 'hapoalim', kind: 'bank' };
  const mort = (d, a) => txn({ description: 'לאומי למשכנתאו', chargedAmount: a, originalAmount: a, date: `${d}T22:00:00.000Z`, processedDate: `${d}T22:00:00.000Z`, identifier: 475041844 });
  const acc = (...t) => ({ accounts: [{ accountNumber: '12-475-3', txns: t }] });
  // November: both parts together
  await storeScrapeResult(pool, bank, acc(mort('2026-11-14', -4245.1), mort('2026-11-14', -3209.4)));
  // December: the first part in the morning sync…
  await storeScrapeResult(pool, bank, acc(mort('2026-12-14', -4214.02), mort('2026-11-14', -4245.1), mort('2026-11-14', -3209.4)));
  // …the second later the same day – listed first, as the bank lists the newest first
  for (let i = 0; i < 2; i++) {
    await storeScrapeResult(pool, bank, acc(mort('2026-12-14', -3208.81), mort('2026-12-14', -4214.02), mort('2026-11-14', -4245.1), mort('2026-11-14', -3209.4)));
  }
  const amts = (await pool.query(`SELECT charged_amount::float a FROM transactions WHERE account_number='12-475-3' ORDER BY txn_date, a`)).rows.map((r) => r.a);
  assert.deepEqual(amts, [-4245.1, -3209.4, -4214.02, -3208.81]);
});

import { detectDuplicates, openChecks, answerCheck, tidyChecks } from '../src/dups.js';
test('double charge: one question per group of alike charges, none about refunds', { skip: !url }, async () => {
  await pool.query('DELETE FROM dup_checks; DELETE FROM transactions');
  const max = { id: 'max', company: 'max', kind: 'card' };
  const day = new Date(Date.now() - 2 * 864e5).toISOString();
  const line = (id, amount) => txn({ description: 'מוחמד חמדאן', chargedAmount: amount, originalAmount: amount, date: day, processedDate: day, identifier: id });
  const acc = (t) => ({ accounts: [{ accountNumber: '1927', txns: t }] });
  // 8 cancellations of ₪299 and one of ₪251 (refunds): no question at all
  await storeScrapeResult(pool, max, acc([...Array(8)].map((_, i) => line(`r${i}`, 299)).concat(line('r8', 251))));
  // an earlier version asked about pairs of them – those go away
  const ids = (await pool.query(`SELECT id FROM transactions WHERE charged_amount=299 ORDER BY id`)).rows.map((r) => r.id);
  await pool.query(`INSERT INTO dup_checks (kind, a_id, b_id) VALUES ('double', $1, $2), ('double', $1, $3)`, [ids[0], ids[1], ids[2]]);
  assert.equal((await detectDuplicates(pool)).length, 0);
  assert.equal((await openChecks(pool)).length, 0);

  // 4 identical charges of ₪120: one question for all four
  await storeScrapeResult(pool, max, acc([...Array(4)].map((_, i) => line(`c${i}`, -120))));
  const fresh = await detectDuplicates(pool);
  assert.equal(fresh.length, 1);
  assert.equal(fresh[0].count, 4);
  let open = await openChecks(pool);
  assert.equal(open.length, 1);
  assert.equal(open[0].count, 4);
  // a second run asks nothing new
  assert.equal((await detectDuplicates(pool)).length, 0);
  assert.equal((await openChecks(pool)).length, 1);
  // a fifth one before the answer: the same question grows
  await storeScrapeResult(pool, max, acc([...Array(5)].map((_, i) => line(`c${i}`, -120))));
  assert.equal((await detectDuplicates(pool)).length, 0);
  open = await openChecks(pool);
  assert.equal(open.length, 1);
  assert.equal(open[0].count, 5);
  // answered "fine" → not asked again; a sixth one later → one new question
  await answerCheck(pool, open[0].id, 'different');
  assert.equal((await detectDuplicates(pool)).length, 0);
  assert.equal((await openChecks(pool)).length, 0);
  await storeScrapeResult(pool, max, acc([...Array(6)].map((_, i) => line(`c${i}`, -120))));
  assert.equal((await detectDuplicates(pool)).length, 1);
  assert.equal((await openChecks(pool)).length, 1);

  // old pair questions from an earlier version about the same group fold into one
  await pool.query('DELETE FROM dup_checks');
  const cs = (await pool.query(`SELECT id FROM transactions WHERE charged_amount=-120 ORDER BY id`)).rows.map((r) => r.id);
  for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) {
    await pool.query(`INSERT INTO dup_checks (kind, a_id, b_id) VALUES ('double', $1, $2)`, [cs[i], cs[j]]);
  }
  await detectDuplicates(pool);
  open = await openChecks(pool);
  assert.equal(open.length, 1);
  assert.equal(open[0].count, 6);
});

test('questions left by the earlier version are tidied without a sync: refunds closed, pairs of one group folded', { skip: !url }, async () => {
  await pool.query('DELETE FROM dup_checks; DELETE FROM transactions');
  const max = { id: 'max', company: 'max', kind: 'card' };
  const day = new Date(Date.now() - 2 * 864e5).toISOString();
  const line = (id, amount) => txn({ description: 'מוחמד חמדאן', chargedAmount: amount, originalAmount: amount, date: day, processedDate: day, identifier: id });
  await storeScrapeResult(pool, max, { accounts: [{ accountNumber: '1927', txns: [...Array(8)].map((_, i) => line(`r${i}`, 299)).concat([...Array(3)].map((_, i) => line(`c${i}`, -50))) }] });
  const r = (await pool.query(`SELECT id FROM transactions WHERE charged_amount=299 ORDER BY id`)).rows.map((x) => x.id);
  const c = (await pool.query(`SELECT id FROM transactions WHERE charged_amount=-50 ORDER BY id`)).rows.map((x) => x.id);
  for (const ids of [r, c]) for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
    await pool.query(`INSERT INTO dup_checks (kind, a_id, b_id) VALUES ('double', $1, $2)`, [ids[i], ids[j]]);
  }
  assert.equal((await pool.query(`SELECT 1 FROM dup_checks WHERE status='open'`)).rowCount, 28 + 3);
  const open = await openChecks(pool);
  assert.equal(open.length, 1);
  assert.equal(open[0].count, 3);
  await tidyChecks(pool);
  assert.equal((await openChecks(pool)).length, 1);
});

test('forecast log: several lines moving together are grouped by where they came from, one row per shop with its total', async () => {
  const { lineChanges } = await import('../src/forecastLog.js');
  const credits = [...Array(8)].map((_, i) => ({ id: `r${i}`, d: 'מוחמד חמדאן', a: -299 })).concat({ id: 'r8', d: 'מוחמד חמדאן', a: -251 });
  const charges = [{ id: 'm1', d: 'מרכז לב השרון בע"מ', a: 192 }, { id: 'm2', d: 'מרכז לב השרון בע"מ', a: 51 }];
  const all = [...credits, ...charges];
  const cameFrom = Object.fromEntries(all.map((l) => [l.id, 'בזבוזים משתנים']));
  const joined = lineChanges({ lines: [] }, { lines: all }, {}, cameFrom);
  assert.equal(joined.text, 'הגיע מ„בזבוזים משתנים”:\n· מוחמד חמדאן – 8 × זיכוי ₪299 + זיכוי ₪251 = +₪2,643\n· מרכז לב השרון בע"מ – ₪192 + ₪51 = −₪243');
  assert.equal(joined.ids.length, 11);
  // the same lines leaving the other category: the opposite effect there
  const whereTo = Object.fromEntries(all.map((l) => [l.id, 'הועבר ל„שיפוץ יחידה”']));
  const left = lineChanges({ lines: all }, { lines: [] }, whereTo, {});
  assert.match(left.text, /^הועבר ל„שיפוץ יחידה”:\n· מוחמד חמדאן – .* = −₪2,643\n· מרכז לב השרון בע"מ – ₪192 \+ ₪51 = \+₪243$/);
  // one line stays a single sentence
  assert.equal(lineChanges({ lines: [] }, { lines: [credits[0]] }, {}, cameFrom).text, 'מוחמד חמדאן זיכוי ₪299 · הגיע מ„בזבוזים משתנים”');
});

test('balance forecast: a card payment with no day of its own is left out when its card is charged only after the month ends', { skip: !url }, async () => {
  const { balanceForecast } = await import('../src/fixed.js');
  await pool.query('DELETE FROM dup_checks; DELETE FROM transactions; DELETE FROM fixed_items');
  const item = (await pool.query(`INSERT INTO fixed_items (name, pattern, expected_amount, user_edited) VALUES ('נחמן - קייטרינג', NULL, 132, true) RETURNING id`)).rows[0].id;
  // last time it was paid with PayBox on Max …1927, more than a month ago
  const t = new Date(Date.now() - 40 * 864e5);
  await pool.query(
    `INSERT INTO transactions (provider, account_number, dedupe_key, status, txn_date, processed_date, budget_date, description, original_amount, charged_amount, budget_amount, fixed_item_id)
     VALUES ('max', '1927', 'cater1', 'completed', $1, $1, $1, 'PAYBOX TEL AVIV IL', -132, -132, 132, $2)`, [t, item]);
  const today = new Date();
  const cur = today.toLocaleDateString('sv-SE', { timeZone: 'Asia/Jerusalem' }).slice(0, 7);
  const dom = Number(today.toLocaleDateString('sv-SE', { timeZone: 'Asia/Jerusalem' }).slice(8, 10));
  const expectedIn = async (day) => {
    await pool.query(`INSERT INTO app_meta (key, value) VALUES ('billing_day_overrides', $1) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
      [JSON.stringify({ 'max|1927': day })]);
    const f = await balanceForecast(pool, { openMonth: cur, bankTotal: 0, today });
    return f.lines.some((l) => l.kind === 'cards' && l.expected?.some((e) => e.name === 'נחמן - קייטרינג'));
  };
  // Max charges on the 1st: the next charge is next month – not in this month's forecast, and no invented charge on the 31st
  if (dom > 1) assert.equal(await expectedIn(1), false);
  // a card charged later this month: counted in that charge
  if (dom < 27) assert.equal(await expectedIn(28), true);
  await pool.query(`DELETE FROM app_meta WHERE key='billing_day_overrides'`);
  await pool.query('DELETE FROM transactions; DELETE FROM fixed_items');
});

test('Clal savings: pension, study funds (balances from the daily answer, same order) and tracks are read from the answers', async () => {
  const { parseClal, num, isoDate } = await import('../src/clal.js');
  assert.equal(num(' 852,035.01'), 852035.01);
  assert.equal(isoDate('31.10.2026'), '2026-10-31');
  const items = parseClal({
    home: {
      PortfolioDataPensionFundation: [
        { FoundationName: 'כלל פנסיה', PensionPlanName: 'פנסיה', BalanceTotal: ' 852,035.01', BalanceTotalSum: 852035.01, ValidationDate: '31.10.2026' },
        { FoundationName: 'כלל פנסיה משלימה', BalanceTotal: ' 405,725.02', ValidationDate: '31.10.2026' }],
      PortfolioDataGemelHichudList: [{ InsuranceName: 'כלל השתלמות', Show: true }, { InsuranceName: 'כלל השתלמות', Show: true }],
      PortfolioDataLifeInsList: [{ PolicyTypeName: 'פרופיל פרט', ValueDate: '31.10.2026', RevenueSum: 0 }],
    },
    daily: { GemelDailyBalanceData: { Items: [{ Balance: '313,283.77', ProfitUpdateDate: '08.12.2026' }, { Balance: '261,855.44', ProfitUpdateDate: '08.12.2026' }] } },
    pensionTracks: { Funds: [{ TrackNames: ['כלל פנסיה מניות'] }, { TrackNames: ['כלל פנסיה משלימה מניות סחיר'] }] },
    gemelTracks: { FundObj: [{ TrackNames: ['כלל השתלמות מניות סחיר'] }, { TrackNames: ['כלל השתלמות מניות סחיר'] }] },
  });
  assert.deepEqual(items.map((x) => [x.kind, x.balance, x.asOf, x.track]), [
    ['pension', 852035.01, '2026-10-31', 'כלל פנסיה מניות'],
    ['pension', 405725.02, '2026-10-31', 'כלל פנסיה משלימה מניות סחיר'],
    ['study', 313283.77, '2026-12-08', 'כלל השתלמות מניות סחיר'],
    ['study', 261855.44, '2026-12-08', 'כלל השתלמות מניות סחיר'],
  ]);
  // the same total Clal shows ("סה"כ צבירה ₪1,832,899.24"); an insurance with nothing saved is left out
  assert.equal(Math.round(items.reduce((a, x) => a + x.balance, 0) * 100) / 100, 1832899.24);
});

test('Clal savings: accounts at ₪0 are left out, and the active tracks line up with the accounts that have money', async () => {
  const { parseClal } = await import('../src/clal.js');
  const bal = [['4,963.02', '11778103'], ['15,069.77', '11777540'], ['0.00', '10887056'], ['0.00', '10882542'], ['12,834.10', '1'], ['0.00', '2'], ['83,118.00', '3'], ['0.00', '4'], ['11,675.00', '5']];
  const items = parseClal({
    home: { PortfolioDataPensionFundation: [], PortfolioDataGemelHichudList: [] },
    daily: { GemelDailyBalanceData: { Items: bal.map(([b, n]) => ({ Balance: b, InsuranceNumber: n, ProfitUpdateDate: '08.12.2026', Paths: b === '0.00' ? [] : [{ Ammount: 1, MOFCode: '15424' }] })) } },
    gemelTracks: { FundObj: [1, 2, 3, 4, 5].map((i) => ({ TrackNames: [`מסלול ${i}`] })) },
  });
  assert.deepEqual(items.map((x) => [x.balance, x.ref, x.track, x.fund]), [
    [4963.02, '11778103', 'מסלול 1', '15424'], [15069.77, '11777540', 'מסלול 2', '15424'], [12834.1, '1', 'מסלול 3', '15424'],
    [83118, '3', 'מסלול 4', '15424'], [11675, '5', 'מסלול 5', '15424']]);
  // nothing known about what they are: a neutral name
  assert.equal(items[0].title, 'קופת חיסכון');
});

test('Clal deposits: pension years and transfers vs the balance; a study fund that moved in; a list that does not add up', async () => {
  const { pensionDeposits, fundDeposits, depositsSummary } = await import('../src/clal.js');
  const yr = (y, t) => ({ BeginYear: String(y), Total: String(t), TransactionsData: { DepositingPerMonthList: [
    { SalaryDate: `01/${y}`, TigmulimAmit: String(t * 0.3), TigmulimMaasik: String(t * 0.3), Compensation: String(t * 0.4), Total: String(t) }, { SalaryDate: '', Total: String(t) }] } });
  const p = pensionDeposits({
    Proceeds: { Total: '852,035.01' },
    TransactionFromAnotherFunds: [{ TransDate: '11/09/2024', FundName: 'מגדל', Sum: ' 5,135.00' }, { TransDate: '07/03/2021', FundName: 'מגדל', Sum: '11,028.00' }],
    NDepositingList: [[2016, 42019.16], [2017, 47497], [2018, 48545], [2019, 48737], [2020, 51251], [2021, 43260], [2022, 51912], [2023, 57860], [2024, 56261], [2025, 64318], [2026, 50409]].map(([y, t]) => yr(y, t)),
  });
  const s = depositsSummary(p, 852035.01);
  assert.equal(s.since, '2016');
  assert.equal(Math.round(s.deposits), 562069);
  assert.equal(Math.round(s.employee), Math.round(562069.16 * 0.3)); // the total row isn't counted as a month
  assert.equal(Math.round(s.moneyIn), 578232);
  assert.equal(Math.round(s.growth), 273803);
  assert.equal(s.adds_up, true);
  // more came in than the balance by far: no number
  assert.equal(depositsSummary(pensionDeposits({ Proceeds: { Total: '405,725' }, TransactionFromAnotherFunds: [{ Sum: '504,528' }], NDepositingList: [yr(2021, 221950)] }), 405725).adds_up, false);
  // a study fund that came in a transfer: deposits / transfers in; moves between tracks don't count
  const f = fundDeposits({ TransactionsTab: { BalanceSum: '261,855.44', TransactionsList: [
    { Year: '2024', Sum: '127199.16', TransactionsData: { GetFundTransPerYearList: [
      { TransactionDate: '04/08/24', TransactionDescription: 'העברה מקופה אחרת קרן', TotalSum: '118619.16' },
      { TransactionDate: '05/11/24', TransactionDescription: 'הפקדה', TotalSumEmployee: '1,072.50', TotalSumEmployer: '3,217.50', TotalSum: '4290' },
      { TransactionDescription: 'Total', TotalSum: '127199.16' }] } },
    { Year: '2026', Sum: '1', TransactionsData: { GetFundTransPerYearList: [
      { TransactionDate: '20/02/26', TransactionDescription: 'העברה ממסלול אחר', TotalSum: '50000' },
      { TransactionDate: '20/02/26', TransactionDescription: 'העברה למסלול אחר', TotalSum: '-50000' }] } },
    { Sum: '248186' }] } });
  const fs2 = depositsSummary(f, 261855.44);
  assert.deepEqual([fs2.since, fs2.movedIn, fs2.deposits, fs2.employee, fs2.transfersIn, fs2.transfersOut], ['2024-08-04', true, 4290, 1072.5, 118619.16, 0]);
});

test('Ministry data: track kinds, 12 months from monthly returns, a pension found by its Clal name, like compared with like', async () => {
  const { trackKey, fundsOf, findPension, compareTracks } = await import('../src/mof.js');
  assert.equal(trackKey('הראל השתלמות עוקב מדד S&P 500'), 'sp500');
  assert.equal(trackKey('כלל פנסיה משלימה מניות סחיר'), 'equity-traded');
  assert.equal(trackKey('כלל פנסיה מקיפה - מניות'), 'equity');
  assert.equal(trackKey('הראל אג"ח עד 25% מניות'), null);
  const rows = [];
  const add = (id, name, cls, corp, sub, y, from = 202501, to = 202610, extra = {}) => {
    for (let p = from; p <= to; p = p % 100 === 12 ? p + 89 : p + 1) rows.push({ FUND_ID: id, FUND_NAME: name, FUND_CLASSIFICATION: cls, MANAGING_CORPORATION: corp, SUB_SPECIALIZATION: sub, REPORT_PERIOD: p, MONTHLY_YIELD: y, AVG_ANNUAL_MANAGEMENT_FEE: 0.5, ...extra });
  };
  add(1350, 'כלל השתלמות מניות', 'קרנות השתלמות', 'כלל פנסיה וגמל בע"מ', 'מניות', 1, 202501, 202610, { YIELD_TRAILING_5_YRS: 80 });
  add(2001, 'הראל השתלמות מניות', 'קרנות השתלמות', 'הראל', 'מניות', 2, 202501, 202610, { YIELD_TRAILING_5_YRS: 100 });
  add(2002, 'מגדל השתלמות מניות', 'קרנות השתלמות', 'מגדל', 'מניות', 0.5, 202501, 202610, { YIELD_TRAILING_5_YRS: 60 });
  add(2003, 'סגורה השתלמות מניות', 'קרנות השתלמות', 'x', 'מניות', 3, 202501, 202512); // no longer reported
  add(2004, 'הראל גמל מניות', 'תגמולים ואישית לפיצויים', 'הראל', 'מניות', 3); // another kind of fund
  add(2005, 'הראל השתלמות S&P 500', 'קרנות השתלמות', 'הראל', 'עוקב מדד s&p 500', 2.5);
  const { funds } = fundsOf(rows);
  assert.equal(funds.get('1350').y12, Math.round(((1.01 ** 12) - 1) * 10000) / 100);
  assert.equal(funds.get('2003').active, false);
  const pens = [];
  for (const [id, name, cls, corp] of [[1, 'כלל פנסיה מקיפה - מניות', 'קרנות חדשות', 'כלל פנסיה וגמל בע"מ'], [2, 'כלל פנסיה מקיפה - מניות סחיר', 'קרנות חדשות', 'כלל פנסיה וגמל בע"מ'],
    [3, 'כלל פנסיה משלימה מניות סחיר', 'קרנות כלליות', 'כלל פנסיה וגמל בע"מ'], [4, 'הראל פנסיה כללית מניות סחיר', 'קרנות כלליות', 'הראל']]) {
    pens.push({ FUND_ID: id, FUND_NAME: name, FUND_CLASSIFICATION: cls, MANAGING_CORPORATION: corp, REPORT_PERIOD: 202610, MONTHLY_YIELD: 1 });
  }
  const pf = fundsOf(pens).funds;
  assert.equal(findPension(pf, 'כלל פנסיה מניות').id, '1');
  assert.equal(findPension(pf, 'כלל פנסיה משלימה מניות סחיר').id, '3');
  const c = compareTracks({ gemel: rows, pension: pens }, [
    { kind: 'study', fund: '1350', track: 'כלל השתלמות מניות', balance: 261855, whose: 'שחר', myFee: 0.26 },
    { kind: 'pension', track: 'כלל פנסיה משלימה מניות סחיר', balance: 405725, whose: 'שחר' },
  ]);
  const s = c.groups.find((g) => g.me?.id === '1350');
  assert.equal(s.peers, 3); // the closed one and the provident fund aren't compared
  assert.equal(s.sortKey, 'y5');
  assert.deepEqual(s.rank.y5, { place: 2, of: 3 });
  assert.deepEqual(s.sp500.map((f) => f.id), ['2005']);
  assert.equal(s.fees.mineYearly, Math.round(261855 * 0.0026));
  assert.equal(c.groups.find((g) => g.kind === 'pension').me.id, '3');
  // the last month: the same kind of fund only (not the provident fund, not the closed one)
  assert.deepEqual(s.month.all.slice(0, 3).map((f) => [f.id, f.m1]), [['2005', 2.5], ['2001', 2], ['1350', 1]]);
  assert.deepEqual(s.month.company.map((f) => f.id), ['1350']);
  assert.equal(s.month.all[2].mine, true);
  assert.deepEqual([s.month.place, s.month.of, s.month.placeCompany, s.month.ofCompany], [3, 4, 1, 1]);
  // the same over 12 months / 5 years: by those returns
  assert.deepEqual(s.best.y5.all.map((f) => f.id), ['2001', '1350', '2002']);
  assert.equal(s.best.y5.place, 2);
});

test('plain answers: move only when behind for long, fees, the company, the mortgage', async () => {
  const { trackVerdict, companyVerdict, mortgageVerdict } = await import('../src/mof.js');
  const f = (id, y3, y5, fee = 0.5) => ({ id, y12: 10, y3, y5, avg3: null, avg5: null, fee });
  const peers = [f('a', 70, 100), f('b', 65, 90), f('c', 60, 80), f('d', 55, 75), f('e', 50, 70), f('me', 30, 50)];
  const bad = trackVerdict({ me: peers[5], peers, sortKey: 'y5', balance: 100000, myFee: null, peersFee: 0.5 });
  assert.equal(bad.third, 'bottom');
  assert.equal(bad.move, 'yes'); // bottom over 3 and 5 years, 27.5 behind the middle
  assert.equal(bad.money, Math.round(100000 * (2 / 1.5 - 1)));
  const mid = trackVerdict({ me: peers[2], peers, sortKey: 'y5', balance: 1, myFee: 0.26, peersFee: 0.5 });
  assert.deepEqual([mid.third, mid.move, mid.fees], ['middle', 'no', 'good']);
  // one bad stretch isn't enough: bottom over 5 years but fine over 3
  const recent = [...peers.slice(0, 5), { ...peers[5], y3: 68 }];
  assert.equal(trackVerdict({ me: recent[5], peers: recent, sortKey: 'y5', balance: 1, myFee: null, peersFee: 0.5 }).move, 'check');
  // a new track: too early
  assert.equal(trackVerdict({ me: { ...f('n', null, null), y12: 7 }, peers, sortKey: 'y12', balance: 1, myFee: null, peersFee: 0.5 }).move, 'early');
  // fees clearly higher
  assert.equal(trackVerdict({ me: peers[1], peers, sortKey: 'y5', balance: 1, myFee: 0.8, peersFee: 0.5 }).fees, 'high');
  const groups = [{ found: true, me: { company: 'כלל פנסיה וגמל בע"מ' }, verdict: { place: 1, of: 5 } }, { found: true, me: { company: 'כלל' }, verdict: { place: 5, of: 5 } }];
  assert.deepEqual(companyVerdict(groups), { company: 'כלל', score: 50, tracks: 2, answer: 'middle' });
  const study = [{ found: true, kind: 'study', balance: 200000, verdict: { perYear: 10, period: 5 }, leaders: [] }];
  assert.equal(mortgageVerdict(study, 4.5).answer, 'keep');
  assert.equal(mortgageVerdict(study, 9).answer, 'close-call');
  assert.equal(mortgageVerdict(study, 11).answer, 'close');
  assert.equal(mortgageVerdict(study, null).rate, null);
  assert.equal(mortgageVerdict(study, 4.5).earnYear, 20000);
});

test('a failed login: the bank page\'s own words become a clear error (Leumi\'s new wording)', async () => {
  const { readPageText } = await import('../src/scrape.js');
  assert.equal(readPageText('⚠ אחד או יותר מפרטי ההזדהות שהוקלדו שגויים').errorType, 'INVALID_PASSWORD');
  assert.equal(readPageText('אחד או יותר מפרטי ההזדהות שמסרת שגויים. ניתן לנסות שוב').errorType, 'INVALID_PASSWORD');
  assert.equal(readPageText('יש להחליף את הסיסמה').errorType, 'CHANGE_PASSWORD');
  assert.equal(readPageText('ברוכים הבאים · יתרה 1,234'), null);
});

test('savings by month: ₪ gained each month, going back from today\'s balance net of deposits', async () => {
  const { monthlyGains } = await import('../src/mof.js');
  // 10,000 → +10% and a 1,000 deposit → 12,000 → 0% and a 1,000 deposit → 13,000 today
  const m = monthlyGains([{ period: 202610, pct: 10 }, { period: 202611, pct: 0 }], 13000, 1000);
  assert.deepEqual(m.map((x) => x.gain), [1000, 0]);
});

test('a study fund that moved between tracks: each month in the tracks it was in (this year by Clal, before January marked unknown)', async () => {
  const { trackMix, mixYield } = await import('../src/mof.js');
  const d = {
    yearTracks: [{ name: 'כלל השתלמות מניות', code: '1350', balance: 0 }, { name: 'כלל השתלמות משולב סחיר', code: '15426', balance: 0 }, { name: 'כלל השתלמות מניות סחיר', code: '15424', balance: 261855 }],
    trackMoves: [{ date: '2025-11-06' }, { date: '2025-12-24' }, { date: '2026-01-13' }, { date: '2026-05-26' }],
  };
  const mix = trackMix(d, '15424', 2026);
  assert.deepEqual(mix(202607).mix.map((t) => t.code), ['15424']);
  assert.deepEqual(mix(202603).mix.map((t) => [t.code, t.w]), [['1350', 0.5], ['15426', 0.5]]);
  assert.equal(mix(202603).known, true);
  assert.equal(mix(202512).known, false);
  const may = mix(202605).mix;
  assert.ok(Math.abs(may.reduce((a, t) => a + t.w, 0) - 1) < 1e-9);
  const yields = new Map([['1350', new Map([[202603, 2]])], ['15426', new Map([[202603, 1]])]]);
  assert.equal(mixYield(mix(202603).mix, yields, 202603), 1.5);
});

test('a pending line is settled by the card company\'s shop code: other name, a purchase date before the approval (TEMU abroad)', { skip: !url }, async () => {
  await pool.query('DELETE FROM dup_checks; DELETE FROM transactions');
  const card = { id: 'max', company: 'max', kind: 'card' };
  const now = new Date(); now.setUTCHours(12, 0, 0, 0);
  const d = (days) => new Date(now.getTime() - days * 864e5).toISOString();
  const shop = (code) => ({ merchantData: { merchant: code, address: 'Australia' } });
  await storeScrapeResult(pool, card, { accounts: [{ accountNumber: '5394', txns: [
    txn({ description: 'PAYPAL *TEMU', chargedAmount: 0, originalAmount: -102.84, status: 'pending', date: d(3), identifier: undefined, rawTransaction: shop('046570') })] }] });
  // a different shop with the same code would not do: here the final has the code, another name, an earlier date
  await storeScrapeResult(pool, card, { accounts: [{ accountNumber: '5394', txns: [
    txn({ description: 'PAYPAL *TEMU 4029357733 AU', chargedAmount: -102.84, originalAmount: -102.84, date: d(4), identifier: 'arn1', rawTransaction: shop('046570') })] }] });
  const rows = (await pool.query(`SELECT status, excluded FROM transactions WHERE account_number='5394'`)).rows;
  assert.deepEqual(rows, [{ status: 'completed', excluded: false }]);
});

test('compare: similar tracks by what they hold, whatever their name; pros and cons from the numbers', async () => {
  const { similarTracks, prosCons, profileOf } = await import('../src/mof.js');
  const f = (id, name, stock, foreign, extra = {}) => ({ id, name, stock, foreign, fx: 20, y3: 30, y5: 60, avg5: 10, sharpe: 1, fee: 0.5, ...extra });
  const me = f('1', 'כלל השתלמות מניות סחיר', 92, 28);
  const all = [me, f('2', 'מור השתלמות מניות', 90, 30), f('3', 'אלטשולר השתלמות מסלול מנייתי', 95, 35), f('4', 'הראל השתלמות מניות חו"ל', 95, 85), f('5', 'מגדל השתלמות כללי', 45, 40)];
  assert.deepEqual(similarTracks(all, me).map((x) => x.id), ['1', '2', '3']); // "מנייתי" counts, "מניות חו"ל" doesn't
  const pc = prosCons(me, all);
  assert.ok(pc.pros.some((t) => /מניות/.test(t)));
  assert.ok(pc.cons.some((t) => /מרוכז בישראל/.test(t)));
  assert.equal(profileOf({ name: 'השתלמות עוקב S&P 500', key: 'sp500' }).guessed, true);
  assert.equal(similarTracks(all, { id: 'x', name: 'בלי נתונים' }), null);
});

test('compare: exposures given in ₪ millions become a share of the track', async () => {
  const { fundsOf } = await import('../src/mof.js');
  const r = { FUND_ID: '1', FUND_NAME: 'כלל פנסיה מניות', REPORT_PERIOD: 202610, TOTAL_ASSETS: 16000, STOCK_MARKET_EXPOSURE: 14652, FOREIGN_EXPOSURE: 9992, FOREIGN_CURRENCY_EXPOSURE: 4706 };
  const f = fundsOf([r]).funds.get('1');
  assert.equal(f.stock, 91.6);
  assert.equal(f.foreign, 62.5);
  assert.equal(f.fx, 29.4);
  const pctRows = fundsOf([{ ...r, STOCK_MARKET_EXPOSURE: 92, FOREIGN_EXPOSURE: 28, FOREIGN_CURRENCY_EXPOSURE: 20 }]).funds.get('1');
  assert.equal(pctRows.stock, 92); // already % – kept
});

test('compare: the dollar line – hedged, partly, exposed; "S&P" names cleaned', async () => {
  const { prosCons, cleanName } = await import('../src/mof.js');
  const t = (stock, foreign, fx) => prosCons({ stock, foreign, fx, y3: null, y5: null }, []);
  assert.ok(t(73, 49, 22).pros.some((x) => /מגודרת/.test(x)));
  assert.ok(t(72, 79, 72).cons.some((x) => /חשוף לשער הדולר/.test(x)));
  assert.ok(t(90, 40, 30).cons.some((x) => /חשיפה בינונית/.test(x)));
  assert.ok(t(90, 10, 5).pros.some((x) => /חשיפה נמוכה/.test(x)));
  assert.equal(cleanName('הראל פנסיה עוקב מדד s1;p 500'), 'הראל פנסיה עוקב מדד S&P 500');
  assert.equal(cleanName('מסלול S&amp;P 500'), 'מסלול S&P 500');
});

test('quarterly savings look: says "nothing to do" when nothing is off, names a track that is, and the spread by balance', async () => {
  const { reviewSummary } = await import('../src/fundsReview.js');
  const g = (name, move, fees, third, profile, balance) => ({ found: true, me: { name }, balance, verdict: { move, fees, third, place: 3, of: 9 }, mine: { profile } });
  const ok = reviewSummary({ groups: [g('כלל פנסיה מניות', 'no', 'ok', 'middle', { stock: 90, foreign: 60, fx: 30 }, 1000), g('כלל השתלמות מניות סחיר', 'no', 'good', 'top', { stock: 90, foreign: 30, fx: 10 }, 1000)] });
  assert.match(ok.title, /אין מה לעשות/);
  assert.match(ok.body, /90% מניות · 45% בחו״ל · 20% בדולר/);
  const bad = reviewSummary({ groups: [g('כלל השתלמות מניות סחיר', 'yes', 'ok', 'bottom', null, 500)] });
  assert.match(bad.title, /כלל השתלמות מניות סחיר/);
});
