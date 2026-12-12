// Loans at Bank Hapoalim: the bank's own loans screen (amount taken, balance, rate, end date, next
// payment), read once a day right after a sync, and each current-account line linked to its loan.
//
// A loan's lines in the current account carry the loan's number in raw.referenceCatenatedNumber
// (the bank's "loanSN"): textCode 169 = principal (SO LOAN/PRNCPL), 170 = interest (SO LOAN/INT.),
// 165 = the loan money coming in (LOAN/PRIN/GEN). So "הו"ק הלואה קרן" ₪1,986.95 and "הו"ק הלו' רבית"
// ₪458.80 with the same number are one monthly payment of one loan.

const LOANS_KEY = 'loans_hapoalim';
const ROUTES = ['credit-and-mortgage', 'credit-and-mortgage/loans', 'loans', 'loans-and-mortgages', 'credit'];
const ANSWER = /computed-loans-and-guarantees/;

/** what kind of loan line a transaction is (null = not a loan line) */
export function loanLine(t) {
  const raw = t.raw || {};
  const sn = raw.referenceCatenatedNumber;
  const code = Number(raw.textCode);
  const en = String(raw.englishActionDesc || '');
  const he = String(t.description || raw.activityDescription || '');
  if (!sn || !(/LOAN/i.test(en) || [165, 169, 170].includes(code) || /הלו|רבית/.test(he))) return null;
  const part = code === 170 || /INT/i.test(en) || /רבית|ריבית/.test(he) ? 'interest'
    : code === 165 || Number(t.charged_amount) > 0 ? 'loan_in' : 'principal';
  return { sn: String(sn), part };
}
export const LOAN_SQL = `CASE WHEN raw->>'referenceCatenatedNumber' IS NOT NULL
  AND (raw->>'englishActionDesc' ILIKE '%LOAN%' OR raw->>'textCode' IN ('165', '169', '170')) THEN raw->>'referenceCatenatedNumber' END`;

/** the bank's answer → the loans, in plain fields */
export function readLoansAnswer(body) {
  const found = [];
  let totals = null;
  const walk = (v) => {
    if (Array.isArray(v)) { v.forEach(walk); return; }
    if (!v || typeof v !== 'object') return;
    if (v.loanSN !== undefined && v.principalAmount !== undefined) found.push(v);
    else if (v.israeliCurrencyLoansBalanceTotalAmount !== undefined && !totals) totals = v;
    for (const x of Object.values(v)) if (x && typeof x === 'object') walk(x);
  };
  walk(body);
  const loans = found.map((l) => ({
    sn: String(l.loanSN),
    name: String(l.creditTypeDescription || '').trim() || `הלוואה ${l.loanSN}`,
    taken: Number(l.principalAmount) || 0,
    balance: Number(l.loanBalanceAmount ?? l.totalDebt) || 0,
    rate: l.interestRate === null || l.interestRate === undefined ? null : Number(l.interestRate),
    rate_type: l.interestTypeDescription || null,
    linkage: l.linkageTypeDescription || null,
    start: l.valueDate || null,
    end: l.loanEndDate || null,
    next_date: l.nextPaymentDate || null,
    next_amount: l.nextPaymentAmount === undefined ? null : Number(l.nextPaymentAmount),
    arrears: Number(l.arrearTotalAmount) || 0,
    payoff_fee: l.payoffCommissionExistenceDescription || null,
    grace: Number(l.graceQuantity) || 0,
  }));
  return { loans, total: totals ? Number(totals.allLoansAndGuaranteesBalanceTotalAmount ?? totals.israeliCurrencyLoansBalanceTotalAmount) : loans.reduce((a, l) => a + l.balance, 0) };
}

/** payments left: from the next payment to the last one, monthly */
export function paymentsLeft(l) {
  if (!l.next_date || !l.end) return null;
  const [y1, m1] = l.next_date.split('-').map(Number);
  const [y2, m2] = l.end.split('-').map(Number);
  const n = (y2 - y1) * 12 + (m2 - m1) + 1;
  return n > 0 ? n : 0;
}

export async function getLoans(pool) {
  const r = (await pool.query(`SELECT value FROM app_meta WHERE key=$1`, [LOANS_KEY])).rows[0];
  if (!r) return null;
  try { return JSON.parse(r.value); } catch { return null; }
}

/**
 * Logs in to Hapoalim (like the sync) and opens the loans screen; its answer is saved.
 * Run right after a sync, never next to one (both use the same browser profile).
 */
export async function refreshLoans(pool, { log = () => {} } = {}) {
  const { configuredProviders } = await import('./providers.js');
  const cfg = (await configuredProviders(pool)).find((p) => p.company === 'hapoalim');
  if (!cfg) return null;
  const { CompanyTypes, createScraper } = await import('israeli-bank-scrapers');
  const { scraperBrowserOptions } = await import('./config.js');
  const { launchBrowser } = await import('./browser.js');
  let answer = null;
  const watch = (page) => page.on('response', async (r) => {
    try { if (!answer && ANSWER.test(r.url()) && r.status() < 300) answer = await r.json(); } catch { /* not JSON */ }
  });
  let browser;
  try {
    browser = await launchBrowser(cfg.id);
    const { executablePath, args, timeout, ...rest } = scraperBrowserOptions();
    const scraper = createScraper({ companyId: CompanyTypes.hapoalim, startDate: new Date(Date.now() - 2 * 864e5), combineInstallments: false, verbose: false, browser, skipCloseBrowser: true, ...rest });
    const res = await scraper.scrape(cfg.credentials);
    if (!res.success) throw new Error(`login: ${res.errorType} ${res.errorMessage || ''}`.trim());
    const page = await browser.newPage();
    watch(page);
    for (const route of ROUTES) {
      if (answer) break;
      try { await page.goto(`https://login.bankhapoalim.co.il/ng-portals/rb/he/${route}`, { waitUntil: 'networkidle2', timeout: 45000 }); } catch { /* next */ }
      for (let i = 0; i < 10 && !answer; i++) await new Promise((r) => setTimeout(r, 1000));
    }
  } finally {
    try { await browser?.close(); } catch { /* closed */ }
  }
  if (!answer) throw new Error('the bank did not show the loans screen');
  const data = { at: new Date().toISOString(), ...readLoansAnswer(answer) };
  await pool.query(`INSERT INTO app_meta (key, value) VALUES ($1, $2) ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value`, [LOANS_KEY, JSON.stringify(data)]);
  log(`🏦 loans: ${data.loans.length}, balance ₪${Math.round(data.total).toLocaleString('he-IL')}`);
  return data;
}

/** A charge's loan: the bank's details, and this month's payment of it (principal + interest lines) */
export async function loanOfTx(pool, txId) {
  const t = (await pool.query('SELECT id, description, charged_amount, txn_date, raw FROM transactions WHERE id=$1', [txId])).rows[0];
  const ll = t && loanLine(t);
  if (!ll) return null;
  const data = await getLoans(pool);
  const loan = data?.loans.find((l) => l.sn === ll.sn) || null;
  // the lines of the same loan on the same day = this payment
  const { rows } = await pool.query(
    `SELECT id, description, charged_amount, txn_date, raw->>'textCode' AS code, raw->>'englishActionDesc' AS en FROM transactions
      WHERE ${LOAN_SQL} = $1 AND (txn_date AT TIME ZONE 'Asia/Jerusalem')::date = ($2::timestamptz AT TIME ZONE 'Asia/Jerusalem')::date
      ORDER BY id`, [ll.sn, t.txn_date]);
  const parts = rows.map((r) => ({ id: r.id, part: loanLine({ description: r.description, charged_amount: r.charged_amount, raw: { referenceCatenatedNumber: ll.sn, textCode: r.code, englishActionDesc: r.en } }).part, amount: Math.abs(Number(r.charged_amount)) }));
  const history = await loanHistory(pool, ll.sn);
  return {
    sn: ll.sn, part: ll.part, loan: loan ? { ...loan, left: paymentsLeft(loan) } : null, updated_at: data?.at || null,
    parts, total: Math.round(parts.filter((p) => p.part !== 'loan_in').reduce((a, p) => a + p.amount, 0) * 100) / 100,
    history,
  };
}

/** every payment of a loan so far: principal and interest per month (newest first), with the lines */
export async function loanHistory(pool, sn) {
  const { rows: hist } = await pool.query(
    `SELECT to_char(txn_date AT TIME ZONE 'Asia/Jerusalem', 'YYYY-MM') AS month,
            sum(CASE WHEN raw->>'textCode' = '170' OR raw->>'englishActionDesc' ILIKE '%INT%' THEN -charged_amount ELSE 0 END) AS interest,
            sum(CASE WHEN charged_amount < 0 AND NOT (raw->>'textCode' = '170' OR raw->>'englishActionDesc' ILIKE '%INT%') THEN -charged_amount ELSE 0 END) AS principal
            , array_agg(id ORDER BY id) FILTER (WHERE charged_amount < 0) AS ids
       FROM transactions WHERE ${LOAN_SQL} = $1 GROUP BY 1 HAVING sum(CASE WHEN charged_amount < 0 THEN 1 ELSE 0 END) > 0 ORDER BY 1 DESC LIMIT 24`, [String(sn)]);
  return hist.map((h) => ({ month: h.month, principal: Number(h.principal), interest: Number(h.interest), ids: (h.ids || []).map(String) }));
}

/** a loan by its number: the bank's details and its payments so far */
export async function loanBySn(pool, sn) {
  const data = await getLoans(pool);
  const loan = data?.loans.find((l) => l.sn === String(sn)) || null;
  return { sn: String(sn), loan: loan ? { ...loan, left: paymentsLeft(loan) } : null, updated_at: data?.at || null, history: await loanHistory(pool, sn) };
}
