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
  return out;
}

/**
 * Logs in (ID + mobile, then the SMS code from askCode) and collects the portfolio answers.
 * askCode(attempt) → Promise<string> ('' gives up). Returns { ok, message, raw }; message is in Hebrew.
 */
export async function fetchClal(login, { askCode, log = () => {}, profile = `clal-${login.id}` }) {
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
    const type = async (h, text) => { await h.click({ clickCount: 3 }); await h.type(String(text), { delay: 60 }); };
    const inPortfolio = async () => /portfolio/.test(page.url()) && /סה"כ צבירה|יתרה צבורה|יתרה/.test(await page.evaluate(() => document.body?.innerText || ''));

    log('opening the portfolio');
    await page.goto(`${BASE}/portfolio/`, { waitUntil: 'networkidle2' }).catch(() => {});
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
    await page.waitForNetworkIdle({ idleTime: 1500, timeout: 45000 }).catch(() => {});
    for (const h of await page.$$('button, a, [role=button]')) {
      if (!(await h.evaluate((el) => /מסלולי ההשקעה שלי/.test(el.innerText || '')))) continue;
      await h.evaluate((el) => el.scrollIntoView({ block: 'center' }));
      await h.click().catch(() => {});
      await sleep(1500);
    }
    for (let i = 0; i < 20 && !(got.home && got.daily); i++) await sleep(1000);
    await page.waitForNetworkIdle({ idleTime: 1500, timeout: 20000 }).catch(() => {});
    if (!got.home) { await shot('no-data'); return { ok: false, message: 'נכנסנו לכלל, אבל הנתונים לא הגיעו. נסו שוב בעוד כמה דקות.' }; }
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
  const { rows } = await pool.query('SELECT id, label, creds, created_at FROM savings_logins ORDER BY id');
  return rows.map((r) => {
    let c = null;
    try { c = decrypt(r.creds); } catch { /* broken key */ }
    const base = { id: r.id, label: r.label, phone: c?.phone ? `${c.phone.slice(0, 3)}****${c.phone.slice(-3)}` : null, broken: !c };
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

/** What the savings tab shows: per login its latest update, and the total over time. */
export async function savingsView(pool) {
  const logins = await savingsLogins(pool);
  const { rows: snaps } = await pool.query(
    `SELECT id, login_id, taken_at, raw FROM savings_snapshots ORDER BY taken_at`);
  const people = logins.map((l) => {
    const mine = snaps.filter((s) => s.login_id === l.id);
    const last = mine.at(-1);
    const prev = mine.at(-2);
    const items = last ? parseClal(last.raw) : [];
    const before = prev ? parseClal(prev.raw) : [];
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
    latest.set(s.login_id, parseClal(s.raw).reduce((a, x) => a + x.balance, 0));
    history.push({ at: s.taken_at, total: [...latest.values()].reduce((a, x) => a + x, 0) });
  }
  return { people, total: people.reduce((a, p) => a + p.total, 0), history };
}
