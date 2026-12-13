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
    const tracks = []; // from the tracks screen (…/loanInfo), below
    return {
      key: m.mortgageKeyFormatted || String(m.mortgageKey),
      rawKey: String(m.mortgageKey),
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

/** A track's kind in words: the bank's own words when it sends them, else from its rate formula */
function trackName(t) {
  const own = Object.entries(t).find(([k, v]) => typeof v === 'string' && /ריבית|פריים|צמוד|קבוע|משתנ/.test(v)
    && !/calculatedAnnualInterest|anchorSpreadRate|Disclaimer/i.test(k));
  if (own) return own[1].trim();
  const a = String(t.anchorSpreadRate || '');
  const every = t.frequencyOfInterestChange ? ` כל ${String(t.frequencyOfInterestChange).replace(/\s*חודשים/, '').trim() === '60' ? '5 שנים' : t.frequencyOfInterestChange}` : '';
  if (/פריים/.test(a)) return 'ריבית פריים';
  if (/עוגן/.test(a)) return `עוגן משתנה${every}`;
  const linked = Object.entries(t).some(([k, v]) => /linkage|index|cpi|madad/i.test(k) && v && !/^(0|false|לא.*|none)$/i.test(String(v)));
  if (/FIX/i.test(t.interestType || '')) return linked ? 'ריבית קבועה צמודה' : 'ריבית קבועה';
  return /VAR/i.test(t.interestType || '') ? 'ריבית משתנה' : 'מסלול';
}

/** The bank's tracks answer of one mortgage (…/<key>/loanInfo) → its tracks, open ones first */
export function readTracks(body) {
  const items = [];
  walk(body, (o) => { if (Array.isArray(o.loansItems)) items.push(...o.loansItems); });
  return items.map((t) => {
    const payments = (t.paymentItems || []).map((p) => ({ month: String(p.paymentDate || ''), amount: num(p.paymentAmount) }))
      .filter((p) => p.amount != null);
    const balance = num(t.clearingBalance) || 0;
    const principal = num(t.fundBalance) || 0;
    return {
      id: String(t.loanId ?? ''), name: trackName(t),
      rate: num(t.annualInterestPercent ?? t.adjustedInterest),
      formula: t.calculatedAnnualInterest || null, startRate: num(t.annualOriginalInterestPercent),
      variable: /VAR/i.test(t.interestType || ''), every: t.frequencyOfInterestChange || null,
      table: t.clearingTableDescription || null,
      taken: num(t.loanAmount), date: ddmmyy(t.loanCreditDate), end: ddmmyy(t.calculateEndDate) || ddmmyy(t.originalEndDate),
      balance, principal, fee: num(t.clearingCommission) || 0,
      payment: num(t.lastPaymentAmount) || payments[0]?.amount || null,
      open: balance > 0 || principal > 0,
      payments: payments.slice(0, 12),
    };
  }).sort((a, b) => b.open - a.open || (b.balance - a.balance));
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
  let asked = null; // the request that brought the answer: its headers and frame, to ask the tracks the same way
  const tracksBy = new Map();
  let browser;
  try {
    browser = await launchBrowser(cfg.id);
    const { executablePath, args, timeout, ...rest } = scraperBrowserOptions();
    const scraper = createScraper({ companyId: CompanyTypes.leumi, startDate: new Date(Date.now() - 2 * 864e5), combineInstallments: false, verbose: false, browser, skipCloseBrowser: true, ...rest });
    const res = await scraper.scrape(cfg.credentials);
    if (!res.success) throw new Error(`login: ${res.errorType} ${res.errorMessage || ''}`.trim());
    const page = (await browser.pages()).find((p) => /bankleumi/.test(p.url())) || await browser.newPage();
    page.on('response', async (r) => {
      try {
        if (!answer && ANSWER.test(r.url()) && r.status() < 300) { answer = await r.json(); asked = { headers: r.request().headers(), frame: r.frame() }; }
        const tm = r.url().match(/\/(\d{8,})\/loanInfo/);
        if (tm && r.status() < 300) tracksBy.set(tm[1], await r.json());
      } catch { /* not JSON */ }
    });
    try { await page.goto('https://hb2.bankleumi.co.il/eBanking/SO/SPA.aspx#/ts/reactFrame?action=mortgages', { waitUntil: 'networkidle2', timeout: 60000 }); } catch { /* wait below */ }
    for (let i = 0; i < 20 && !answer; i++) await new Promise((r) => setTimeout(r, 1000));
    // each mortgage's tracks: asked like the bank's own screen asks them (its frame, its headers)
    if (answer && asked?.frame) {
      const keys = [];
      walk(answer, (o) => { if (o.mortgageKey) keys.push(String(o.mortgageKey)); });
      const headers = Object.fromEntries(Object.entries(asked.headers || {}).filter(([k]) => !/^(host|cookie|content-length|connection|accept-encoding|referer|origin|sec-|user-agent)/i.test(k)));
      for (const k of keys) {
        if (tracksBy.has(k)) continue;
        try {
          const body = await asked.frame.evaluate(async (u, h) => {
            const r = await fetch(u, { credentials: 'include', headers: h });
            return r.ok ? r.json() : null;
          }, `/uiapiproxy/v1/digital-retails/mobile/${k}/loanInfo`, headers);
          if (body) tracksBy.set(k, body);
        } catch (e) { log(`🏠 tracks of ${k}: ${e.message.split('\n')[0]}`); }
      }
      // else as a person would: „לפרטי המסלולים” of each mortgage, back to the list between them
      for (const [i, k] of keys.entries()) {
        if (tracksBy.has(k)) continue;
        for (const f of page.frames()) {
          try {
            const h = await f.evaluateHandle((idx) => {
              const all = [...document.querySelectorAll('a, button, [role=button], span, div')].filter((x) => (x.textContent || '').replace(/\s+/g, ' ').trim() === 'לפרטי המסלולים');
              return all.filter((x) => !all.some((y) => y !== x && x.contains(y)))[idx] || null;
            }, i);
            const el = h.asElement();
            if (el) { await el.click(); break; }
          } catch { /* frame gone */ }
        }
        for (let j = 0; j < 12 && !tracksBy.has(k); j++) await new Promise((r) => setTimeout(r, 1000));
        await page.goto('about:blank').catch(() => {});
        await page.goto('https://hb2.bankleumi.co.il/eBanking/SO/SPA.aspx#/ts/reactFrame?action=mortgages', { waitUntil: 'networkidle2', timeout: 60000 }).catch(() => {});
        await new Promise((r) => setTimeout(r, 6000));
      }
    }
  } finally {
    try { await browser?.close(); } catch { /* closed */ }
  }
  if (!answer) throw new Error('the bank did not show the mortgages screen');
  const data = { at: new Date().toISOString(), ...readMortgageAnswer(answer) };
  for (const m of data.mortgages) {
    const body = tracksBy.get(String(m.rawKey));
    if (body) m.tracks = readTracks(body);
  }
  if (!data.mortgages.length) throw new Error('no mortgage in the answer');
  await pool.query(`INSERT INTO app_meta (key, value) VALUES ($1, $2) ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value`, [KEY, JSON.stringify(data)]);
  log(`🏠 mortgage: ${data.mortgages.length}, balance ₪${Math.round(data.total).toLocaleString('he-IL')}`);
  return data;
}
