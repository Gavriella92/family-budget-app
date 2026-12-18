// Savings at Clal (pension, study fund…): the personal area of clalbit.co.il.
// Login is an ID + mobile number and an SMS code each time (no password). The server opens the site,
// the family types the code in the app, and the answers Clal's own pages get are kept as they came
// (savings_snapshots.raw). What the app shows is read from them by parseClal – so a better reading
// later also fixes the old updates.
import { launchBrowser, screenshotFile } from './browser.js';

const BASE = process.env.CLAL_BASE_URL || 'https://www.clalbit.co.il';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// The answers we keep (by the end of their address)
const WANT = {
  home: /\/GetPortfolioHomeData$/i,
  daily: /\/GetGemelAndLifeDailyBalanceFromCache$/i,
  pensionTracks: /\/GetPensionInvestmentTracks$/i,
  gemelTracks: /\/GetGemelActiveInvestmentTracks$/i,
  lifeTracks: /\/GetLifeInvestmentTracks$/i,
};
// Each product's own page: its deposits, year by year (kept as lists – one answer per product)
const WANT_LIST = {
  funds: /\/GetFundationsData$/i, // study / provident funds
  pensions: /\/GetPensionPolicy$/i,
};

/** "852,035.01" / " 852,035.01" / 852035.01 → 852035.01 */
export const num = (v) => {
  if (v === null || v === undefined || v === '') return null;
  const x = Number(String(v).replace(/[^\d.-]/g, ''));
  return Number.isFinite(x) ? x : null;
};
/** "31.10.2026" → "2026-10-31" */
export const isoDate = (v) => {
  const m = String(v || '').match(/(\d{1,2})[./](\d{1,2})[./](\d{4})/);
  return m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : null;
};
const tracksOf = (list, i) => (list?.[i]?.TrackNames || []).filter(Boolean).join(' · ') || null;
const first = (o, re) => {
  for (const [k, v] of Object.entries(o || {})) if (re.test(k) && v !== null && typeof v !== 'object' && String(v).trim()) return String(v).trim();
  return null;
};

const near = (a, b) => a !== null && b !== null && Math.abs(a - b) < 1;
const sum = (list, f) => list.reduce((a, x) => a + (typeof f === 'function' ? f(x) : num(x[f]) || 0), 0);
const r2 = (x) => Math.round(x * 100) / 100;

/**
 * A study / provident fund's page (GetFundationsData): deposits year by year, transfers in and out, and
 * Clal's statement for the current year (opening balance, deposits, profits, fees, closing).
 */
export function fundDeposits(f) {
  const years = [];
  const trackMoves = []; // moving between tracks inside the fund: when, and what Clal calls it
  for (const g of f?.TransactionsTab?.TransactionsList || []) {
    if (!g?.Year) continue;
    const rows = (g.TransactionsData?.GetFundTransPerYearList || []).filter((r) => r && typeof r === 'object'
      && !/^(total|סה"?כ)$/i.test(String(r.TransactionDescription || '').trim()));
    const y = { year: String(g.Year), total: num(g.Sum), deposits: 0, employee: 0, employer: 0, transfersIn: 0, transfersOut: 0, other: 0, from: null, to: null };
    for (const r of rows) {
      const d = String(r.TransactionDescription || '');
      const t = num(r.TotalSum) || 0;
      if (/מסלול/.test(d)) { // between tracks in the same fund – the same money
        const when = isoDate(String(r.TransactionDate || '').replace(/^(\d{1,2})\/(\d{1,2})\/(\d{2})$/, '$1/$2/20$3'));
        trackMoves.push({ date: when, title: d.trim(), sum: num(r.TotalSum) || 0 });
        continue;
      }
      if (/הפקדה/.test(d)) {
        y.deposits += t;
        y.employee += (num(r.TotalSumEmployee) || 0) + (num(r.TotalSumSelfEmployed) || 0);
        y.employer += (num(r.TotalSumEmployer) || 0) + (num(r.TotalSumCompensation) || 0);
      } else if (/העברה\s+מ/.test(d)) y.transfersIn += t;
      else if (/העברה\s+ל|משיכה|פדיון/.test(d)) y.transfersOut += Math.abs(t);
      else y.other += t;
      const dt = isoDate(String(r.TransactionDate || '').replace(/^(\d{1,2})\/(\d{1,2})\/(\d{2})$/, '$1/$2/20$3'));
      if (dt) { if (!y.from || dt < y.from) y.from = dt; if (!y.to || dt > y.to) y.to = dt; }
    }
    for (const k of ['deposits', 'employee', 'employer', 'transfersIn', 'transfersOut', 'other']) y[k] = r2(y[k]);
    years.push(y);
  }
  years.sort((a, b) => a.year.localeCompare(b.year));
  const dm = f?.DeposMonthlyBalance;
  const statement = dm?.DeposMonthlyList?.length ? {
    from: isoDate(dm.StartYear), to: isoDate(dm.EndYear),
    rows: dm.DeposMonthlyList.map((x) => ({
      title: String(x.Title || '').trim(), total: num(x.Total) || 0,
      employee: (num(x.Member) || 0) + (num(x.SelfEmployed) || 0), employer: num(x.Employer) || 0, compensation: num(x.Compensation) || 0,
    })),
  } : null;
  const fees = (f?.DmeiNihulTab || []).map((x) => ({ title: String(x.Title || x.InfoType || '').trim(), amount: num(x.Amount), percent: num(x.Percent) }));
  trackMoves.sort((a, b) => String(a.date).localeCompare(String(b.date)));
  // the tracks the money was in this calendar year: Clal gives a yield only to those (and the balance to today's)
  const yearTracks = (f?.MaslulimTab?.Maslulim || [])
    .filter((m) => m && num(m.PersonalYield) !== null && String(m.Name || '').trim())
    .map((m) => ({ name: String(m.Name).trim(), code: String(m.ConfirmationCode || '').trim() || null, balance: num(m.CurrentBalance) || 0 }));
  return { kind: 'fund', balance: num(f?.TransactionsTab?.BalanceSum), years, statement, fees, trackMoves, yearTracks };
}

/** A pension fund's page (GetPensionPolicy): deposits year by year (since joining), transfers from other funds. */
export function pensionDeposits(p) {
  const years = (p?.NDepositingList || []).map((g) => {
    const total = num(g.Total) || 0;
    let months = (g.TransactionsData?.DepositingPerMonthList || []).filter((r) => r && /\d{1,2}\/\d{4}/.test(String(r.SalaryDate || '')));
    // the list can end with a row of the year's total – without it the months add up to the total
    if (!near(sum(months, 'Total'), total) && near(sum(months, 'Total') - total, total)) {
      const rows = months.filter((r) => near(num(r.Total), total));
      const top = rows.find((r) => num(r.TigmulimAmit) === null) || rows.at(-1);
      if (top) months = months.filter((r) => r !== top);
    }
    const split = near(sum(months, 'Total'), total);
    return {
      year: String(g.BeginYear || ''), deposits: r2(total), months: months.length,
      employee: split ? r2(sum(months, 'TigmulimAmit')) : null,
      employer: split ? r2(sum(months, (r) => (num(r.TigmulimMaasik) || 0) + (num(r.Compensation) || 0))) : null,
    };
  }).sort((a, b) => a.year.localeCompare(b.year));
  const transfers = (p?.TransactionFromAnotherFunds || []).map((t) => ({ date: isoDate(t.TransDate), fund: String(t.FundName || '').trim(), sum: num(t.Sum) || 0 }));
  const src = p?.Proceeds || {};
  return {
    kind: 'pension', balance: num(src.Total ?? p?.PolicyDetails?.BalanceTotal), years, transfers,
    bySource: { employee: num(src.Employe), employer: num(src.Employer), compensation: num(src.Compesation) },
  };
}

/** About how much goes into a product in a year: the last full year's deposits (else this year's, for a whole year). */
export function yearlyDeposit(d, today = new Date()) {
  const years = (d?.years || []).filter((y) => y.deposits > 0);
  if (!years.length) return 0;
  const now = Number(today.toLocaleDateString('en-CA', { timeZone: 'Asia/Jerusalem' }).slice(0, 4));
  const full = years.filter((y) => Number(y.year) < now).at(-1);
  if (full && Number(full.year) >= now - 2) return Math.round(full.deposits);
  const cur = years.find((y) => Number(y.year) === now);
  if (!cur) return 0;
  const months = cur.months || Math.max(1, today.getMonth()); // deposits come for the month before
  return Math.round((cur.deposits / months) * 12);
}

/** Money in vs growth: deposits + transfers in − transfers out, and what the balance has beyond it. */
export function depositsSummary(d, balance) {
  if (!d || !d.years.length) return null;
  const deposits = sum(d.years, 'deposits');
  const employee = d.years.every((y) => y.employee !== null) ? sum(d.years, 'employee') : null;
  const employer = d.years.every((y) => y.employer !== null) ? sum(d.years, 'employer') : null;
  const transfersIn = d.kind === 'pension' ? sum(d.transfers, 'sum') : sum(d.years, 'transfersIn');
  const transfersOut = d.kind === 'pension' ? 0 : sum(d.years, 'transfersOut');
  const moneyIn = deposits + transfersIn - transfersOut;
  const growth = balance - moneyIn;
  // when the money came in a transfer, the history starts there ("since it moved to Clal")
  const first = d.years[0];
  const movedIn = d.kind === 'fund' ? first.transfersIn > 0 : false;
  return {
    since: d.kind === 'fund' ? (first.from || first.year) : first.year, movedIn,
    deposits: r2(deposits), employee: employee === null ? null : r2(employee), employer: employer === null ? null : r2(employer),
    transfersIn: r2(transfersIn), transfersOut: r2(transfersOut), moneyIn: r2(moneyIn), growth: r2(growth),
    // more money in than the balance by a lot: something in Clal's list isn't what it looks like – no number
    adds_up: growth > -0.15 * Math.max(balance, 1),
  };
}

/**
 * Clal's answers → [{ kind, title, company, plan, track, balance, asOf, ref }]
 * kind: pension | study (קרן השתלמות) | gemel (קופת גמל) | life (ביטוח עם חיסכון)
 */
export function parseClal(raw) {
  const out = [];
  const home = raw?.home || {};
  // pension funds: balance and the date it's correct for
  const pens = home.PortfolioDataPensionFundation || [];
  const pTracks = raw?.pensionTracks?.Funds || raw?.pensionTracks?.FundsObj || [];
  pens.forEach((f, i) => {
    const balance = num(f.BalanceTotalSum) ?? num(f.BalanceTotal) ?? num(f.ProceedsTotal);
    if (balance === null || Math.abs(balance) < 1) return;
    out.push({
      kind: 'pension', title: 'קרן פנסיה', company: f.FoundationName || null, plan: f.PensionPlanName || null,
      track: tracksOf(pTracks, i), balance, asOf: isoDate(f.ValidationDate), ref: first(f, /policy|account|number|mispar/i),
    });
  });
  // study funds / provident funds: the daily answer has every account's balance and number; the list
  // (when it came) says what each is. Accounts at ₪0 (old, closed) are left out. The active tracks
  // belong to the accounts that have money, in the same order.
  const gemel = (home.PortfolioDataGemelHichudList || []).filter((g) => g.Show !== false);
  const items = raw?.daily?.GemelDailyBalanceData?.Items || [];
  const gTracks = raw?.gemelTracks?.FundObj || raw?.gemelTracks?.Funds || [];
  const matchG = (it, i) => {
    const no = String(it.InsuranceNumber || '').trim();
    return (no && gemel.find((g) => Object.values(g).some((v) => typeof v !== 'object' && String(v).trim() === no))) || (gemel.length === items.length ? gemel[i] : {}) || {};
  };
  const rows = (items.length ? items : gemel).map((it, i) => ({ it, g: items.length ? matchG(it, i) : it }))
    .map((x) => ({ ...x, balance: num(x.it.Balance) ?? num(x.g.Balance) ?? num(x.g.BalanceTotal) }))
    .filter((x) => x.balance !== null && Math.abs(x.balance) >= 1);
  rows.forEach(({ it, g, balance }, i) => {
    const track = gTracks.length === rows.length ? tracksOf(gTracks, i) : null;
    const name = [g.InsuranceName, g.InsuranceType, g.ClientType, g.ProductName, track].filter(Boolean).join(' ');
    const study = /השתלמות/.test(name);
    const gemelKnown = /גמל|תגמולים|פיצויים/.test(name);
    out.push({
      // not known what it is (no list, tracks don't line up): a neutral name, with its account number in the app
      kind: study ? 'study' : 'gemel', title: study ? 'קרן השתלמות' : gemelKnown ? 'קופת גמל' : 'קופת חיסכון',
      company: g.InsuranceName || null, plan: null, track, balance,
      asOf: isoDate(it.ProfitUpdateDate || it.ValueDate || g.ValidationDate),
      ref: String(it.InsuranceNumber || '').trim() || first(g, /account|number|mispar/i), fund: it.Paths?.[0]?.MOFCode || null,
    });
  });
  // insurance with savings (only when it has money in it)
  const life = home.PortfolioDataLifeInsList || [];
  const lTracks = raw?.lifeTracks?.FundsObj || raw?.lifeTracks?.Funds || [];
  life.forEach((l, i) => {
    const balance = num(l.SavingSum) ?? num(l.BalanceTotal) ?? num(l.RevenueSum);
    if (!balance) return;
    out.push({
      kind: 'life', title: 'ביטוח עם חיסכון', company: l.PolicyTypeName || l.InsuranceTypeName || null, plan: l.ProgramType || null,
      track: tracksOf(lTracks, i), balance, asOf: isoDate(l.ValueDate), ref: l.ProductNumber || null,
    });
  });
  // each product's deposits, from its own page – matched by its balance
  const funds = (raw?.funds || []).map(fundDeposits);
  const pensions = (raw?.pensions || []).map(pensionDeposits);
  for (const x of out) {
    const pool = x.kind === 'pension' ? pensions : funds;
    const d = pool.find((y) => near(y.balance, x.balance));
    if (!d) continue;
    x.deposits = { ...d, summary: depositsSummary(d, x.balance) };
  }
  return out;
}

/**
 * Logs in (ID + mobile, then the SMS code from askCode) and collects the portfolio answers.
 * askCode(attempt) → Promise<string> ('' gives up). Returns { ok, message, raw }; message is in Hebrew.
 */
export async function fetchClal(login, { askCode, log = () => {}, progress = () => {}, profile = `clal-${login.id}` }) {
  const browser = await launchBrowser(profile);
  const got = {};
  try {
    const page = await browser.newPage();
    await page.setUserAgent((await browser.userAgent()).replace('HeadlessChrome', 'Chrome'));
    await page.setViewport({ width: 1280, height: 900 });
    page.setDefaultTimeout(60000);
    page.on('response', async (r) => {
      try {
        const path = new URL(r.url()).pathname;
        const listKey = Object.keys(WANT_LIST).find((k) => WANT_LIST[k].test(path));
        if (listKey && r.status() === 200) {
          const body = await r.json();
          if (body && body.IsSuccess !== false) {
            const list = (got[listKey] ||= []);
            const same = list.findIndex((x) => JSON.stringify(x) === JSON.stringify(body));
            if (same < 0) list.push(body);
          }
          return;
        }
        const key = Object.keys(WANT).find((k) => WANT[k].test(path));
        if (!key || r.status() !== 200) return;
        const body = await r.json();
        // the site asks for some answers more than once, and a later one can come back empty –
        // keep the fullest
        if (body && body.IsSuccess !== false && (!got[key] || JSON.stringify(body).length >= JSON.stringify(got[key]).length)) got[key] = body;
      } catch { /* not JSON */ }
    });
    const shot = async (name) => { const f = screenshotFile(`clal-${name}`); if (f) await page.screenshot({ path: f, fullPage: true }).catch(() => {}); };
    const visibleInput = async (re) => {
      for (const h of await page.$$('input:not([type=hidden]):not([type=checkbox]):not([type=radio])')) {
        const ok = await h.evaluate((el, src) => {
          const box = el.getBoundingClientRect();
          if (!box.width || !box.height) return false;
          const near = [el.getAttribute('aria-label'), el.placeholder, el.name, el.id, ...[...(el.labels || [])].map((x) => x.innerText),
            el.closest('div,label,fieldset')?.innerText?.slice(0, 80)].filter(Boolean).join(' ');
          return new RegExp(src).test(near);
        }, re.source);
        if (ok) return h;
      }
      return null;
    };
    const click = async (re) => {
      for (const h of await page.$$('button, a, [role=button], input[type=submit]')) {
        const ok = await h.evaluate((el, src) => {
          const box = el.getBoundingClientRect();
          return Boolean(box.width && box.height) && new RegExp(src).test((el.innerText || el.value || '').trim());
        }, re.source);
        if (ok) { await h.click(); return true; }
      }
      return false;
    };
    const until = async (cond, ms) => { for (const end = Date.now() + ms; Date.now() < end; await sleep(400)) if (await cond()) return true; return false; };
    const type = async (h, text) => { await h.click({ clickCount: 3 }); await h.type(String(text), { delay: 60 }); };
    const inPortfolio = async () => /portfolio/.test(page.url()) && /סה"כ צבירה|יתרה צבורה|יתרה/.test(await page.evaluate(() => document.body?.innerText || ''));

    log('opening the portfolio');
    await page.goto(`${BASE}/portfolio/`, { waitUntil: 'networkidle2', timeout: 45000 }).catch(() => {});
    await sleep(2500);
    if (!(await inPortfolio())) {
      // not remembered – log in
      await page.goto(`${BASE}/`, { waitUntil: 'networkidle2' });
      if (!(await click(/^לחשבון שלך$|^כניסה לחשבון$/))) { await shot('no-login-button'); return { ok: false, message: 'לא מצאתי באתר של כלל את הכניסה לחשבון' }; }
      await sleep(2500);
      const idBox = await visibleInput(/ת\.?ז|ת\.ח\.פ|זהות/);
      const phoneBox = await visibleInput(/טלפון|נייד/);
      if (!idBox || !phoneBox) { await shot('no-login-form'); return { ok: false, message: 'לא מצאתי באתר של כלל את שדות ת.ז והטלפון' }; }
      await type(idBox, login.idNumber);
      await type(phoneBox, login.phone);
      for (const h of await page.$$('input[type=radio]')) {
        if (await h.evaluate((el) => /סמס|sms/i.test(el.closest('label,div')?.innerText || el.value || ''))) { await h.click().catch(() => {}); break; }
      }
      for (const h of await page.$$('input[type=checkbox]')) if (!(await h.evaluate((el) => el.checked))) await h.evaluate((el) => el.click());
      if (!(await click(/^שליחה$/))) { await shot('no-send'); return { ok: false, message: 'לא מצאתי את כפתור השליחה באתר של כלל' }; }
      log('ID and phone sent');
      await sleep(4000);
      let entered = false;
      for (let attempt = 1; attempt <= 3 && !entered; attempt++) {
        const codeBox = await visibleInput(/קוד/);
        if (!codeBox) {
          await shot('no-code-field');
          const text = await page.evaluate(() => document.body?.innerText || '');
          if (/לא תקין|שגוי|לא נמצא/.test(text)) return { ok: false, message: 'כלל לא זיהו את תעודת הזהות או את מספר הטלפון' };
          return { ok: false, message: 'כלל לא ביקשו קוד – אולי פרטי הכניסה לא נכונים' };
        }
        const code = String((await askCode(attempt)) || '').replace(/\D/g, '');
        if (!code) return { ok: false, message: 'לא הוזן קוד' };
        await type(codeBox, code);
        await click(/^כניסה לחשבון$/);
        log('code sent');
        for (let i = 0; i < 25 && !entered; i++) { await sleep(1000); entered = /portfolio/.test(page.url()); }
      }
      if (!entered) { await shot('code'); return { ok: false, message: 'הכניסה לכלל לא הצליחה – הקוד לא התקבל' }; }
    }
    // the portfolio and its tracks
    progress('קורא את היתרות…');
    await until(() => got.home && got.daily, 30000);
    for (const h of await page.$$('button, a, [role=button]')) {
      if (!(await h.evaluate((el) => /מסלולי ההשקעה שלי/.test(el.innerText || '')))) continue;
      await h.evaluate((el) => el.scrollIntoView({ block: 'center' }));
      await h.click().catch(() => {});
      await sleep(1500);
    }
    for (let i = 0; i < 20 && !(got.home && got.daily); i++) await sleep(1000);
    await until(() => got.gemelTracks || got.pensionTracks, 8000);
    if (!got.home) { await shot('no-data'); return { ok: false, message: 'נכנסנו לכלל, אבל הנתונים לא הגיעו. נסו שוב בעוד כמה דקות.' }; }
    // each product's own page (its deposits): back to the portfolio, open the n-th card of each kind.
    // Best effort – the balances are already in hand.
    const home = got.home;
    const counts = [
      [/^(קרן השתלמות|קופת גמל|קופת תגמולים)/, Math.min(8, (got.daily?.GemelDailyBalanceData?.Items || []).filter((it) => Math.abs(num(it.Balance) || 0) >= 1).length || 4)],
      [/^קרן פנסיה/, Math.min(4, (home.PortfolioDataPensionFundation || []).length)],
    ];
    const clickNth = (re, n) => page.evaluate((src, k) => {
      const rx = new RegExp(src);
      const els = [...document.querySelectorAll('body *')].filter((el) => {
        const t = (el.innerText || '').trim();
        const b = el.getBoundingClientRect();
        return b.width && b.height && t.length < 40 && rx.test(t) && ![...el.children].some((c) => rx.test((c.innerText || '').trim()));
      });
      const el = els[k];
      if (!el) return false;
      el.scrollIntoView({ block: 'center' });
      (el.closest('a,button,[role=button],[onclick]') || el).click();
      return true;
    }, re.source, n);
    // Clal's site never goes quiet (it keeps loading things in the background), so no "wait for the network":
    // wait for the cards, click, wait for that product's answer – each step with a short limit.
    const pages = () => (got.funds?.length || 0) + (got.pensions?.length || 0);
    const total = counts.reduce((a, [, m]) => a + m, 0);
    const started = Date.now();
    let done = 0;
    for (const [re, max] of counts) {
      for (let n = 0; n < max && Date.now() - started < 3 * 60 * 1000; n++) {
        try {
          progress(`קורא את ההפקדות (${++done}/${total})…`);
          const before = pages();
          await page.goto(`${BASE}/portfolio/`, { waitUntil: 'domcontentloaded', timeout: 30000 }).catch(() => {});
          if (!(await until(() => clickNth(re, n).catch(() => false), 15000))) break; // no such card
          await until(() => pages() > before, 20000);
          await sleep(500);
        } catch (e) { log(`product page ${n}: ${e.message}`); }
      }
    }
    log(`deposits pages: ${got.funds?.length || 0} funds, ${got.pensions?.length || 0} pensions`);
    return { ok: true, message: 'עודכן מכלל', raw: got };
  } catch (e) {
    if (/ERR_|net::|ENOTFOUND|ECONN/i.test(e.message)) return { ok: false, message: 'אין חיבור לאתר של כלל כרגע. נסו שוב בעוד כמה דקות.' };
    return { ok: false, message: `שגיאה בכניסה לכלל: ${e.message}` };
  } finally {
    await browser.close().catch(() => {});
  }
}

// ---------- the family's logins and what was saved ----------

/** Logins (ID + phone, encrypted) – the phone is shown masked */
export async function savingsLogins(pool, { secrets = false } = {}) {
  const { decrypt } = await import('./credentials.js');
  const { rows } = await pool.query('SELECT id, label, creds, created_at, birth_year FROM savings_logins ORDER BY id');
  return rows.map((r) => {
    let c = null;
    try { c = decrypt(r.creds); } catch { /* broken key */ }
    const base = { id: r.id, label: r.label, birth_year: r.birth_year ?? null, phone: c?.phone ? `${c.phone.slice(0, 3)}****${c.phone.slice(-3)}` : null, broken: !c };
    return secrets && c ? { ...base, idNumber: c.idNumber, phone: c.phone } : base;
  });
}

export async function addSavingsLogin(pool, { label, idNumber, phone }) {
  const { encrypt } = await import('./credentials.js');
  const id = String(idNumber || '').replace(/\D/g, '');
  const ph = String(phone || '').replace(/\D/g, '');
  if (id.length < 5 || id.length > 9) throw new Error('תעודת זהות לא תקינה');
  if (!/^05\d{8}$/.test(ph)) throw new Error('מספר נייד לא תקין (05XXXXXXXX)');
  const name = String(label || '').trim().slice(0, 30) || 'כלל';
  const r = await pool.query('INSERT INTO savings_logins (label, creds) VALUES ($1, $2) RETURNING id', [name, encrypt({ idNumber: id.padStart(9, '0'), phone: ph })]);
  return r.rows[0].id;
}

export async function saveSnapshot(pool, loginId, raw) {
  const items = parseClal(raw);
  const total = items.reduce((a, x) => a + x.balance, 0);
  await pool.query('INSERT INTO savings_snapshots (login_id, raw, total) VALUES ($1, $2, $3)', [loginId, raw, Math.round(total * 100) / 100]);
  return { items, total };
}

const parsedSnaps = new Map(); // snapshot id → parseClal(raw) – an update never changes once saved

/** What the savings tab shows: per login its latest update, and the total over time. */
export async function savingsView(pool) {
  const logins = await savingsLogins(pool);
  // each update is read (and its big answer parsed) once – after that it comes from memory
  const { rows: snaps } = await pool.query(
    `SELECT id, login_id, taken_at FROM savings_snapshots ORDER BY taken_at`);
  const need = snaps.filter((s) => !parsedSnaps.has(s.id)).map((s) => s.id);
  if (need.length) {
    const { rows } = await pool.query('SELECT id, raw FROM savings_snapshots WHERE id = ANY($1)', [need]);
    for (const r of rows) parsedSnaps.set(r.id, parseClal(r.raw));
  }
  const parsed = (s) => parsedSnaps.get(s.id) || [];
  const people = logins.map((l) => {
    const mine = snaps.filter((s) => s.login_id === l.id);
    const last = mine.at(-1);
    const prev = mine.at(-2);
    const items = last ? parsed(last) : [];
    const before = prev ? parsed(prev) : [];
    // the change since the update before, per product (matched by kind + track + order)
    const key = (x, i, list) => (x.ref ? `ref|${x.ref}` : `${x.kind}|${x.track}|${list.slice(0, i).filter((y) => y.kind === x.kind && y.track === x.track).length}`);
    const was = new Map(before.map((x, i) => [key(x, i, before), x]));
    return {
      ...l,
      updated_at: last?.taken_at || null,
      total: items.reduce((a, x) => a + x.balance, 0),
      items: items.map((x, i) => {
        const p = was.get(key(x, i, items));
        return { ...x, prev: p ? { balance: p.balance, asOf: p.asOf } : null };
      }),
      prev_at: prev?.taken_at || null,
    };
  });
  // the family's total after every update (each login's latest value up to then)
  const latest = new Map();
  const history = [];
  for (const s of snaps) {
    latest.set(s.login_id, parsed(s).reduce((a, x) => a + x.balance, 0));
    history.push({ at: s.taken_at, total: [...latest.values()].reduce((a, x) => a + x, 0) });
  }
  return { people, total: people.reduce((a, p) => a + p.total, 0), history };
}
