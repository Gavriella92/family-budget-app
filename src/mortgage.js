// The mortgage at Bank Leumi: the bank's mortgage screen (each mortgage: amount taken, balance, rate,
// end date, monthly payment, early-repayment fee), read once a day right after a sync, and the
// mortgage charges already in the app (the payment history).
const KEY = 'mortgage_leumi';
const ANSWER = /\/mortgageDetails(\?|$)/i;
const IL = 'Asia/Jerusalem';

/** "15.05.34" / "29.04.19" → "2034-05-15" */
const ddmmyy = (s) => {
  const m = String(s || '').match(/^(\d{1,2})\.(\d{1,2})\.(\d{2}|\d{4})$/);
  if (!m) return null;
  const y = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]);
  return `${y}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
};
const num = (v) => (v === null || v === undefined || v === '' || Number.isNaN(Number(v)) ? null : Number(v));

/** Every object in the answer (depth first) */
function walk(v, f, parent = null) {
  if (Array.isArray(v)) v.forEach((x) => walk(x, f, parent));
  else if (v && typeof v === 'object') { f(v, parent); for (const x of Object.values(v)) if (x && typeof x === 'object') walk(x, f, v); }
}

/** The bank's mortgage answer → { total, monthly, mortgages: [{ key, taken, date, balance, principal, rate, end, day, payment, fee, purpose, tracks }] } */
export function readMortgageAnswer(body) {
  const loans = [];
  const balances = [];
  walk(body, (o) => {
    if (o.mortgageKey) loans.push(o);
    else if ('fundBalance' in o && 'clearingBalance' in o) balances.push(o);
  });
  const mortgages = loans.map((m) => {
    // its balance object: inside it, or the one with the same payoff balance
    let bal = null;
    walk(m, (o) => { if (!bal && o !== m && 'fundBalance' in o) bal = o; });
    bal ||= balances.find((b) => num(b.clearingBalance) === num(m.clearingBalance)) || null;
    // tracks, when the bank lists them: objects inside with a rate and a balance
    const tracks = [];
    walk(m, (o) => {
      if (o === m || o === bal) return;
      const keys = Object.keys(o);
      const rate = keys.find((k) => /interest(Rate|Predicted)?$|rate$/i.test(k) && typeof o[k] === 'number');
      const balance = keys.find((k) => /balance/i.test(k) && typeof o[k] === 'number');
      if (rate && balance) {
        tracks.push({ name: o.trackName || o.trackDescription || o.loanTypeDescription || o.description || o.indexationTypeDescription || null,
          linkage: o.linkageTypeDescription || o.indexationTypeDescription || o.linkageDescription || null,
          balance: num(o[balance]), rate: num(o[rate]), end: ddmmyy(o.endDate || o.trackEndDate) || null });
      }
    });
    return {
      key: m.mortgageKeyFormatted || String(m.mortgageKey),
      taken: num(m.mortgageAmount),
      date: ddmmyy(m.bookingDate),
      balance: num(m.clearingBalance),             // what it takes to close it today (with the fee)
      principal: num(bal?.fundBalance),           // the principal left
      interestDue: num(m.interestBalance),
      fee: num(m.clearingCommission) || 0,        // early-repayment fee today
      rate: num(m.interestPredicted ?? m.interestForCompare),
      end: ddmmyy(m.mortgageEndDate),
      day: num(m.dayOfPayment),
      payment: num(m.lastPaymentAmount),
      arrears: num(m.arrearsTotalAmount) || 0,
      purpose: m.mortgagePurpose || null,
      asOf: bal?.validityDate ? String(bal.validityDate).slice(0, 10) : null,
      tracks,
    };
  });
  const sum = (k) => Math.round(mortgages.reduce((a, m) => a + (m[k] || 0), 0) * 100) / 100;
  const total = sum('balance');
  return {
    total, monthly: sum('payment'), taken: sum('taken'),
    // the average rate, by what is left of each
    rate: total ? Math.round((mortgages.reduce((a, m) => a + (m.rate || 0) * (m.balance || 0), 0) / total) * 100) / 100 : null,
    mortgages,
  };
}

/** Months from the next payment to the last one (both counted) */
export function paymentsLeftM(m, today = new Date()) {
  if (!m.end) return null;
  const [y, mo, d] = m.end.split('-').map(Number);
  const t = new Date(today.toLocaleDateString('sv-SE', { timeZone: IL }));
  let n = (y - t.getFullYear()) * 12 + (mo - 1 - t.getMonth());
  if (t.getDate() <= (m.day || d)) n += 1;
  return Math.max(0, n);
}

export async function getMortgage(pool) {
  const v = (await pool.query('SELECT value FROM app_meta WHERE key=$1', [KEY])).rows[0]?.value;
  try { return v ? JSON.parse(v) : null; } catch { return null; }
}

/** The mortgage charges in the app, by month (any account; the words of a mortgage payment) */
export async function mortgageHistory(pool) {
  const { rows } = await pool.query(
    `SELECT to_char(date_trunc('month', txn_date AT TIME ZONE '${IL}'), 'YYYY-MM') AS month, -sum(charged_amount)::float AS amount,
            array_agg(id ORDER BY id) AS ids
       FROM transactions
      WHERE status <> 'cancelled' AND charged_amount < 0 AND description ~ 'משכנת|טפחות'
      GROUP BY 1 ORDER BY 1 DESC LIMIT 36`);
  return rows.map((r) => ({ ...r, ids: r.ids.map(Number) }));
}

/** Log in to Leumi like the sync, open the mortgages screen and keep its answer. */
export async function refreshMortgage(pool, { log = () => {} } = {}) {
  const { configuredProviders } = await import('./providers.js');
  const cfg = (await configuredProviders(pool)).find((p) => p.company === 'leumi');
  if (!cfg) return null;
  const { CompanyTypes, createScraper } = await import('israeli-bank-scrapers');
  const { scraperBrowserOptions } = await import('./config.js');
  const { launchBrowser } = await import('./browser.js');
  let answer = null;
  let browser;
  try {
    browser = await launchBrowser(cfg.id);
    const { executablePath, args, timeout, ...rest } = scraperBrowserOptions();
    const scraper = createScraper({ companyId: CompanyTypes.leumi, startDate: new Date(Date.now() - 2 * 864e5), combineInstallments: false, verbose: false, browser, skipCloseBrowser: true, ...rest });
    const res = await scraper.scrape(cfg.credentials);
    if (!res.success) throw new Error(`login: ${res.errorType} ${res.errorMessage || ''}`.trim());
    const page = (await browser.pages()).find((p) => /bankleumi/.test(p.url())) || await browser.newPage();
    page.on('response', async (r) => {
      try { if (!answer && ANSWER.test(r.url()) && r.status() < 300) answer = await r.json(); } catch { /* not JSON */ }
    });
    try { await page.goto('https://hb2.bankleumi.co.il/eBanking/SO/SPA.aspx#/ts/reactFrame?action=mortgages', { waitUntil: 'networkidle2', timeout: 60000 }); } catch { /* wait below */ }
    for (let i = 0; i < 20 && !answer; i++) await new Promise((r) => setTimeout(r, 1000));
  } finally {
    try { await browser?.close(); } catch { /* closed */ }
  }
  if (!answer) throw new Error('the bank did not show the mortgages screen');
  const data = { at: new Date().toISOString(), ...readMortgageAnswer(answer) };
  if (!data.mortgages.length) throw new Error('no mortgage in the answer');
  await pool.query(`INSERT INTO app_meta (key, value) VALUES ($1, $2) ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value`, [KEY, JSON.stringify(data)]);
  log(`🏠 mortgage: ${data.mortgages.length}, balance ₪${Math.round(data.total).toLocaleString('he-IL')}`);
  return data;
}
