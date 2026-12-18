// Comparing the family's tracks with the market: the Ministry of Finance's open data on data.gov.il
// (Gemel-Net for study / provident funds, Pension-Net for pension funds – monthly, per fund).
// Fields (as seen on the real data): FUND_ID, FUND_NAME, FUND_CLASSIFICATION, MANAGING_CORPORATION,
// REPORT_PERIOD (YYYYMM), SPECIALIZATION, SUB_SPECIALIZATION, TOTAL_ASSETS (₪ millions), MONTHLY_YIELD,
// YEAR_TO_DATE_YIELD, YIELD_TRAILING_3_YRS, YIELD_TRAILING_5_YRS, AVG_ANNUAL_YIELD_TRAILING_3YRS/5YRS,
// STANDARD_DEVIATION, SHARPE_RATIO, AVG_ANNUAL_MANAGEMENT_FEE, AVG_DEPOSIT_FEE (pension: PARENT_COMPANY_NAME).
import fs from 'node:fs';
import path from 'node:path';

const API = process.env.MOF_API || 'https://data.gov.il/api/3/action';
export const RESOURCES = {
  gemel: 'a30dcbea-a1d2-482c-ae29-8f781f5025fb', // Gemel-Net 2024 → today
  pension: '6d47d6b5-cb08-488b-b333-f1e717b1e1bd', // Pension-Net 2024 → today
};
const DATA_DIR = process.env.DATA_DIR || '/app/data';
const CACHE = path.join(DATA_DIR, 'mof-cache.json');
const DAY = 24 * 60 * 60 * 1000;

const n = (v) => (v === null || v === undefined || v === '' ? null : Number.isFinite(Number(v)) ? Number(v) : null);

async function getJson(url) {
  const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 family-budget', Accept: 'application/json' }, signal: AbortSignal.timeout(60000) });
  if (!r.ok) throw new Error(`data.gov.il ${r.status}`);
  const j = await r.json();
  if (!j.success) throw new Error('data.gov.il answered without data');
  return j.result;
}

/** Every row of a resource (pages of 5000), only the fields we use */
async function fetchAll(resource, filters = null) {
  const keep = ['FUND_ID', 'FUND_NAME', 'FUND_CLASSIFICATION', 'MANAGING_CORPORATION', 'PARENT_COMPANY_NAME', 'REPORT_PERIOD',
    'SPECIALIZATION', 'SUB_SPECIALIZATION', 'TOTAL_ASSETS', 'MONTHLY_YIELD', 'YEAR_TO_DATE_YIELD', 'YIELD_TRAILING_3_YRS',
    'YIELD_TRAILING_5_YRS', 'AVG_ANNUAL_YIELD_TRAILING_3YRS', 'AVG_ANNUAL_YIELD_TRAILING_5YRS', 'STANDARD_DEVIATION',
    'SHARPE_RATIO', 'AVG_ANNUAL_MANAGEMENT_FEE', 'AVG_DEPOSIT_FEE',
    // what the track holds (when the ministry gives it): % in shares, % abroad, % in foreign currency, % liquid
    'STOCK_MARKET_EXPOSURE', 'FOREIGN_EXPOSURE', 'FOREIGN_CURRENCY_EXPOSURE', 'LIQUID_ASSETS_PERCENT', 'ALPHA'];
  const rows = [];
  // the server may give fewer rows than asked for – go by what came and by the total
  for (let offset = 0, pages = 0; pages < 400; pages++) {
    const q = `resource_id=${resource}&limit=5000&offset=${offset}${filters ? `&filters=${encodeURIComponent(JSON.stringify(filters))}` : ''}`;
    const r = await getJson(`${API}/datastore_search?${q}`);
    for (const x of r.records) rows.push(Object.fromEntries(keep.filter((k) => k in x).map((k) => [k, x[k]])));
    offset += r.records.length;
    if (!r.records.length || offset >= (r.total ?? 0)) break;
  }
  return rows;
}

/** The data, from a cache refreshed once a day (the ministry publishes monthly), with the older years in front */
export async function mofData({ fresh = false } = {}) {
  return withOlder(await currentData({ fresh }));
}
async function currentData({ fresh = false } = {}) {
  try {
    const c = JSON.parse(fs.readFileSync(CACHE, 'utf8'));
    if (!fresh && Date.now() - c.at < DAY && c.gemel?.length && c.v === 2) return c;
  } catch { /* none yet */ }
  const [gemel, pension] = await Promise.all([fetchAll(RESOURCES.gemel), fetchAll(RESOURCES.pension)]);
  const c = { at: Date.now(), v: 2, gemel, pension };
  try { fs.mkdirSync(DATA_DIR, { recursive: true }); fs.writeFileSync(CACHE, JSON.stringify(c)); } catch { /* read-only: fine */ }
  return c;
}
// the years before the current file (2022 among them): read once in the background, then from disk
async function withOlder(c) {
  const { readHistory, ensureHistory, withHistory } = await import('./mofHistory.js');
  const h = readHistory();
  if (!h || Date.now() - h.at > 30 * DAY) ensureHistory(RESOURCES).catch((e) => console.log('mof history:', e.message));
  if (!h) return { ...c, history: null };
  return { ...c, gemel: withHistory(c.gemel, h.gemel), pension: withHistory(c.pension, h.pension),
    history: { at: h.at, from: h.from, sources: h.sources } };
}

/** What kind of track a name / sub-specialization describes – to compare like with like */
export function trackKey(name, sub) {
  const t = `${sub || ''} ${name || ''}`;
  if (/S&P|אס\s?אנד\s?פי|\b500\b/i.test(t)) return 'sp500';
  if (/אג"?ח|כספי|שקלי|הלכה|לבני|גיל|כללי/.test(t) && !/מניות/.test(t)) return null;
  if (/מדד(י)?\s*מניות|עוקב\s*מדד|פאסיבי/.test(t) && /מניות/.test(t)) return 'equity-index';
  if (/מניות\s*סחיר/.test(t)) return 'equity-traded';
  if (/מניות/.test(t) && !/עד\s*\d+%?\s*מניות|אג"?ח/.test(t)) return 'equity';
  return null;
}
export const KEY_NAME = { sp500: 'עוקב S&P 500', 'equity-index': 'עוקב מדדי מניות', 'equity-traded': 'מניות סחיר', equity: 'מניות' };

/** Per fund: its latest row and its 12-month return compounded from the monthly ones */
export function fundsOf(rows) {
  const by = new Map();
  for (const r of rows) {
    const id = String(r.FUND_ID);
    if (!by.has(id)) by.set(id, []);
    by.get(id).push(r);
  }
  const latestAll = rows.reduce((a, r) => Math.max(a, Number(r.REPORT_PERIOD) || 0), 0);
  // the exposures come as ₪ millions (like TOTAL_ASSETS), not as % – a share of the track's assets
  const amounts = rows.some((r) => n(r.STOCK_MARKET_EXPOSURE) > 100 || n(r.FOREIGN_EXPOSURE) > 100);
  const share = (v, assets) => {
    if (v === null) return null;
    if (!amounts) return v;
    if (!(assets > 0)) return null;
    return Math.round(Math.max(0, Math.min(100, (v / assets) * 100)) * 10) / 10;
  };
  // the risk side, from the monthly returns of the last 3 years: the deepest fall from a peak, the worst month,
  // months down, Sortino (return for the falls only), Calmar (yearly return against the deepest fall)
  const riskOf = (list) => {
    const seen = new Set(); const ms = [];
    for (const m of list) { const p = Number(m.REPORT_PERIOD); const y = n(m.MONTHLY_YIELD); if (y !== null && !seen.has(p)) { seen.add(p); ms.push({ p, y }); } }
    const h = ms.slice(-60);
    if (h.length < 12) return { hist: h };
    // the deepest fall from a peak, and how many months it took to be back at that peak (null: not yet)
    let v = 1; let peak = 1; let dd = 0; let ddAt = -1; let peakAtDd = 1;
    h.forEach((m, i) => { v *= 1 + m.y / 100; peak = Math.max(peak, v); if (v / peak - 1 < dd) { dd = v / peak - 1; ddAt = i; peakAtDd = peak; } });
    let recover = null;
    if (ddAt >= 0) { let w = 1; for (let i = 0; i < h.length; i++) { w *= 1 + h[i].y / 100; if (i > ddAt && w >= peakAtDd - 1e-9) { recover = i - ddAt; break; } } }
    // 2022: the year everything fell – the whole year's return, when all 12 months are there
    const y22 = h.filter((m) => m.p >= 202201 && m.p <= 202212);
    const y2022 = y22.length === 12 ? Math.round((y22.reduce((a, m) => a * (1 + m.y / 100), 1) - 1) * 10000) / 100 : null;
    const mean = h.reduce((a, m) => a + m.y, 0) / h.length;
    const down = Math.sqrt(h.reduce((a, m) => a + Math.min(0, m.y) ** 2, 0) / h.length);
    const yearly = (v ** (12 / h.length) - 1) * 100;
    const r2 = (x) => Math.round(x * 100) / 100;
    return {
      hist: h, riskMonths: h.length, riskFrom: h[0].p, y2022, recover, ddFrom: ddAt >= 0 ? h[ddAt].p : null, dd: r2(dd * 100), worst: r2(Math.min(...h.map((m) => m.y))), downs: h.filter((m) => m.y < 0).length,
      sortino: down > 0 ? r2((mean * 12) / (down * Math.sqrt(12))) : null, calmar: dd < 0 ? r2(yearly / Math.abs(dd * 100)) : null,
      ageY: Math.round((ms.length / 12) * 10) / 10,
    };
  };
  const out = new Map();
  for (const [id, list] of by) {
    list.sort((a, b) => Number(a.REPORT_PERIOD) - Number(b.REPORT_PERIOD));
    const last = list.at(-1);
    const months = list.slice(-12);
    const consecutive = months.length === 12 && months.every((m, i) => i === 0 || periodDiff(months[i - 1].REPORT_PERIOD, m.REPORT_PERIOD) === 1);
    const y12 = consecutive && months.every((m) => n(m.MONTHLY_YIELD) !== null)
      ? (months.reduce((a, m) => a * (1 + n(m.MONTHLY_YIELD) / 100), 1) - 1) * 100 : null;
    // the last 3 / 6 months together (month after month, none missing)
    const lastN = (k) => {
      const ms = list.slice(-k);
      if (ms.length < k || !ms.every((m, i) => i === 0 || periodDiff(ms[i - 1].REPORT_PERIOD, m.REPORT_PERIOD) === 1) || ms.some((m) => n(m.MONTHLY_YIELD) === null)) return null;
      return Math.round((ms.reduce((a, m) => a * (1 + n(m.MONTHLY_YIELD) / 100), 1) - 1) * 10000) / 100;
    };
    out.set(id, {
      id, name: cleanName(last.FUND_NAME), classification: last.FUND_CLASSIFICATION, company: last.MANAGING_CORPORATION,
      parent: last.PARENT_COMPANY_NAME || null, sub: last.SUB_SPECIALIZATION || null,
      period: Number(last.REPORT_PERIOD), active: Number(last.REPORT_PERIOD) === latestAll,
      assets: n(last.TOTAL_ASSETS), m1: n(last.MONTHLY_YIELD),
      // the last 12 months, each month's return – for a small chart
      months: months.map((m) => ({ p: Number(m.REPORT_PERIOD), y: n(m.MONTHLY_YIELD) })), ytd: n(last.YEAR_TO_DATE_YIELD), y12: y12 === null ? null : Math.round(y12 * 100) / 100,
      m3: lastN(3), m6: lastN(6), y3: n(last.YIELD_TRAILING_3_YRS), y5: n(last.YIELD_TRAILING_5_YRS),
      avg3: n(last.AVG_ANNUAL_YIELD_TRAILING_3YRS), avg5: n(last.AVG_ANNUAL_YIELD_TRAILING_5YRS),
      sd: n(last.STANDARD_DEVIATION), sharpe: n(last.SHARPE_RATIO),
      fee: n(last.AVG_ANNUAL_MANAGEMENT_FEE), depositFee: n(last.AVG_DEPOSIT_FEE),
      key: trackKey(last.FUND_NAME, last.SUB_SPECIALIZATION),
      stock: share(n(last.STOCK_MARKET_EXPOSURE), n(last.TOTAL_ASSETS)), foreign: share(n(last.FOREIGN_EXPOSURE), n(last.TOTAL_ASSETS)),
      fx: share(n(last.FOREIGN_CURRENCY_EXPOSURE), n(last.TOTAL_ASSETS)), liquid: n(last.LIQUID_ASSETS_PERCENT), alpha: n(last.ALPHA),
      ...riskOf(list),
    });
    // years of history: the monthly data reaches back only so far – a 5 / 3 year return says the track is at least that old
    { const f = out.get(id); const y = f.y5 !== null ? 5 : f.y3 !== null ? 3 : 0; if (y > (f.ageY || 0)) { f.ageY = y; f.agePlus = true; } }
    // what the ministry didn't publish, from the monthly returns – only when all those months are there (marked as ours)
    {
      const f = out.get(id); const h = f.hist || [];
      const run = (k) => { const ms = h.slice(-k); return ms.length === k && ms.every((m, i) => i === 0 || periodDiff(ms[i - 1].p, m.p) === 1) && ms.at(-1).p === f.period ? ms : null; };
      const comp = (ms) => Math.round((ms.reduce((a, m) => a * (1 + m.y / 100), 1) - 1) * 10000) / 100;
      const est = {};
      const m36 = run(36); const m60 = run(60);
      if (f.y3 === null && m36) { f.y3 = comp(m36); est.y3 = true; }
      if (f.y5 === null && m60) { f.y5 = comp(m60); est.y5 = true; }
      if (f.sharpe === null && m36) {
        // the yearly return over a risk-free rate (about 2.5% a year in these years), for the yearly ups and downs
        const ys = m36.map((m) => m.y); const mean = ys.reduce((a, x) => a + x, 0) / ys.length;
        const sd = Math.sqrt(ys.reduce((a, x) => a + (x - mean) ** 2, 0) / (ys.length - 1)) * Math.sqrt(12);
        const yearly = ((1 + comp(m36) / 100) ** (1 / 3) - 1) * 100;
        if (sd > 0) { f.sharpe = Math.round(((yearly - 2.5) / sd) * 100) / 100; est.sharpe = true; }
      }
      if (Object.keys(est).length) f.est = est;
      // years of history, now from the months themselves too
      if (h.length >= 12 && !f.agePlus) f.ageY = Math.max(f.ageY || 0, Math.round((h.length / 12) * 10) / 10);
    }
  }
  return { funds: out, latest: latestAll };
}
/** A fund name as people know it: HTML entities decoded, "S&P 500" whole however the data spelled it ("s1;p 500") */
export function cleanName(v) {
  return String(v || '').replace(/&amp;/gi, '&').replace(/&#(\d+);/g, (m, c) => String.fromCharCode(Number(c)))
    .replace(/\bs[^a-zA-Zא-ת\s]{0,4}p(?=\s*500)/i, 'S&P').replace(/\s+/g, ' ').trim();
}
const periodDiff = (a, b) => { const x = Number(a); const y = Number(b); return (Math.floor(y / 100) - Math.floor(x / 100)) * 12 + (y % 100) - (x % 100); };

/** A pension fund in Pension-Net by the track name Clal shows ("כלל פנסיה משלימה מניות סחיר") */
export function findPension(funds, track) {
  if (!track) return null;
  const words = (s) => String(s || '').replace(/[-–(),"]/g, ' ').split(/\s+/).filter((w) => w.length > 1);
  const want = words(track);
  const supplementary = /משלימה|כללית/.test(track);
  const key = trackKey(track);
  let best = null;
  for (const f of funds.values()) {
    if (!f.active || !/(^|\s)כלל(\s|$)/.test(`${f.company} ${f.name}`)) continue; // Clal – not "כללית"
    if (key && f.key !== key) continue;
    if (supplementary !== /משלימה|כללית/.test(`${f.name} ${f.parent || ''} ${f.classification || ''}`)) continue;
    const have = new Set(words(`${f.name} ${f.parent || ''}`));
    const score = want.filter((w) => have.has(w)).length - (have.size - want.length) * 0.01;
    if (!best || score > best.score) best = { f, score };
  }
  return best && best.score >= Math.min(2, want.length) ? best.f : null;
}

/**
 * What a track holds: the ministry's numbers when there are, else a guess from its name (marked).
 * → { stock, foreign, fx, guessed }
 */
export function profileOf(f) {
  if (f.stock !== null && f.stock !== undefined && f.foreign !== null && f.foreign !== undefined) {
    return { stock: f.stock, foreign: f.foreign, fx: f.fx ?? null, guessed: false };
  }
  const t = `${f.sub || ''} ${f.name || ''}`;
  if (f.key === 'sp500') return { stock: 98, foreign: 98, fx: null, guessed: true };
  if (/אג"?ח|כספי|שקלי/.test(t) && !/מניות/.test(t)) return { stock: /עד\s*\d+/.test(t) ? 20 : 3, foreign: 15, fx: null, guessed: true };
  if (/מניות/.test(t) && !/עד\s*\d+%?\s*מניות/.test(t)) return { stock: 85, foreign: /חו"?ל|עולמי|גלובל|ארה"?ב/.test(t) ? 90 : null, fx: null, guessed: true };
  if (/כללי|הלכה|לבני|גיל/.test(t)) return { stock: 45, foreign: 45, fx: null, guessed: true };
  return { stock: null, foreign: null, fx: null, guessed: true };
}

/** Tracks that invest like this one – by what they hold (shares %, abroad %), whatever their name */
export function similarTracks(all, me) {
  const pm = profileOf(me);
  if (pm.guessed || pm.stock === null) return null; // no numbers: the caller compares by kind of name
  return all.filter((f) => {
    const pf = profileOf(f);
    if (pf.guessed || pf.stock === null) return false;
    return Math.abs(pf.stock - pm.stock) <= 12 && Math.abs(pf.foreign - pm.foreign) <= 15
      && (pm.fx === null || pf.fx === null || Math.abs(pf.fx - pm.fx) <= 20);
  });
}

/**
 * Pros and cons of a track, in words, from its numbers: what it holds, how much it jumps, how it did,
 * its fees – each against the tracks it is compared with. → { pros: [], cons: [] }
 */
export function prosCons(f, peers) {
  const pros = []; const cons = [];
  const pf = profileOf(f);
  const est = pf.guessed ? ', לפי השם' : '';
  if (pf.stock !== null) {
    if (pf.stock >= 70) { pros.push(`רוב הכסף במניות (${Math.round(pf.stock)}%${est}) – לאורך שנים בדרך כלל מרוויח יותר`); cons.push('תנודתי: בשנה רעה יכול לרדת בעשרות אחוזים'); }
    else if (pf.stock >= 35) { pros.push(`מאוזן – ${Math.round(pf.stock)}% מניות${est}, השאר אג״ח ונכסים יציבים יותר`); cons.push('בשנים טובות בבורסה מרוויח פחות ממסלול מניות'); }
    else { pros.push(`יציב – רק ${Math.round(pf.stock)}% מניות${est}`); cons.push('לאורך שנים בדרך כלל מרוויח פחות'); }
  }
  if (pf.foreign !== null) {
    if (pf.foreign >= 60) pros.push(`פיזור עולמי – ${Math.round(pf.foreign)}% בחו״ל${est}`);
    else if (pf.foreign < 35) cons.push(`מרוכז בישראל – רק ${Math.round(pf.foreign)}% בחו״ל${est}, פחות פיזור`);
  }
  // the dollar: money abroad is not the same as money in foreign currency – the fund can hedge most of it
  if (pf.fx !== null) {
    const fx = Math.round(pf.fx);
    const abroad = pf.foreign ?? 0;
    if (fx >= 40) cons.push(`חשוף לשער הדולר (${fx}% מט״ח${abroad >= 20 ? `, מתוך ${Math.round(abroad)}% בחו״ל` : ''}) – כשהשקל מתחזק זה מוריד, כשהדולר מתחזק זה מעלה`);
    else if (abroad >= 20 && fx <= abroad / 2) pros.push(`רוב החשיפה לחו״ל מגודרת – רק ${fx}% חשופים לדולר מתוך ${Math.round(abroad)}% בחו״ל, שער הדולר משפיע מעט`);
    else if (abroad >= 20) cons.push(`חשיפה בינונית לדולר (${fx}% מט״ח מתוך ${Math.round(abroad)}% בחו״ל) – שער הדולר משפיע חלקית`);
    else pros.push(`חשיפה נמוכה לדולר (${fx}% מט״ח)`);
  }
  const rank = (k, hiGood = true) => {
    const v = peers.map((x) => x[k]).filter((x) => x !== null && x !== undefined).sort((a, b) => (hiGood ? b - a : a - b));
    if (f[k] === null || f[k] === undefined || v.length < 4) return null;
    const i = v.indexOf(f[k]);
    return i < v.length / 3 ? 'top' : i >= (2 * v.length) / 3 ? 'bottom' : 'mid';
  };
  const r5 = rank('avg5') || rank('y5'); const r3 = rank('y3');
  if (r5 === 'top') pros.push('בין המרוויחים ב־5 השנים האחרונות'); else if (r5 === 'bottom') cons.push('בין המרוויחים הפחות טובים ב־5 השנים האחרונות');
  else if (r3 === 'top') pros.push('בין המרוויחים ב־3 השנים האחרונות'); else if (r3 === 'bottom') cons.push('מפגר ב־3 השנים האחרונות');
  const rs = rank('sharpe');
  if (rs === 'top') pros.push('תשואה טובה ביחס לתנודות (שארפ גבוה)'); else if (rs === 'bottom') cons.push('הרבה תנודות ביחס לתשואה (שארפ נמוך)');
  const rf = rank('fee', false);
  if (rf === 'top') pros.push(`דמי ניהול נמוכים (${f.fee}%)`); else if (rf === 'bottom') cons.push(`דמי ניהול גבוהים יחסית (${f.fee}%)`);
  if (f.y5 === null && f.y3 === null) cons.push('מסלול חדש – אין עדיין היסטוריה של 3 שנים');
  return { pros, cons };
}

const rankBy = (list, k, me) => {
  const has = list.filter((f) => f[k] !== null).sort((a, b) => b[k] - a[k]);
  const i = has.findIndex((f) => f.id === me.id);
  return i < 0 ? null : { place: i + 1, of: has.length };
};

/**
 * The family's products (from the Clal updates) next to the market. items: [{ kind, track, fund, balance, whose, fees }]
 * → per distinct fund: mine (numbers), my rank among same-kind tracks, the leaders, the S&P 500 tracks.
 */
/** The ages a track is meant for, by its name ("לבני 50 ומטה", "לבני 50-60", "60 ומעלה"); pension recipients' tracks aren't for joining */
export function ageFit(name, ages) {
  const t = String(name || '');
  if (/מקבלי\s*קצב|לזכאים\s*לקצב|לפנסיונרים/.test(t)) return false;
  const a = (ages || []).filter((x) => Number.isFinite(x));
  if (!a.length || !/לבני|גיל|לגילאי/.test(t)) return true;
  let m = t.match(/(\d{2})\s*(?:[-–]|עד)\s*(\d{2})/);
  if (m) { const lo = Math.min(+m[1], +m[2]); const hi = Math.max(+m[1], +m[2]); return a.some((x) => x >= lo && x <= hi); }
  if ((m = t.match(/(\d{2})\s*ומטה/)) || (m = t.match(/עד\s*(?:גיל\s*)?(\d{2})/))) return a.some((x) => x <= +m[1]);
  if ((m = t.match(/(\d{2})\s*ומעלה/))) return a.some((x) => x >= +m[1]);
  return true;
}

export function compareTracks(data, items, { showAll = false, hidden = [], minAge = 0 } = {}) {
  const hide = new Set(hidden.map(String));
  const g = fundsOf(data.gemel || []);
  const p = fundsOf(data.pension || []);
  const groups = new Map();
  for (const it of items) {
    const isPension = it.kind === 'pension';
    const src = isPension ? p : g;
    const me = isPension ? findPension(src.funds, it.track) : src.funds.get(String(it.fund || ''));
    const k = me ? `${isPension ? 'p' : 'g'}${me.id}` : `?${it.kind}|${it.track}`;
    if (!groups.has(k)) groups.set(k, { me, isPension, src, track: it.track, kind: it.kind, holders: [], balance: 0, myFee: null, feeBalance: 0, yearly: 0, ages: [] });
    const gr = groups.get(k);
    gr.holders.push(it.whose);
    if (it.age !== null && it.age !== undefined) gr.ages.push(it.age);
    gr.balance += it.balance || 0;
    gr.yearly += it.yearly || 0;
    if (it.myFee !== null && it.myFee !== undefined) { gr.myFee = it.myFee; gr.feeBalance += it.balance || 0; }
  }
  const out = [];
  for (const gr of groups.values()) {
    const { me, src } = gr;
    if (!me) { out.push({ found: false, kind: gr.kind, track: gr.track, holders: [...new Set(gr.holders)], balance: gr.balance }); continue; }
    // the tracks this family could join: not ones for other ages, not ones they hid (yours always stays)
    const every = [...src.funds.values()].filter((f) => f.active && f.classification === me.classification);
    const fitAge = (f) => f.id === me.id || ageFit(f.name, gr.ages);
    const oldEnough = (f) => !minAge || (f.ageY ?? 0) >= minAge;
    const all = (showAll ? every : every.filter((f) => f.id === me.id || (fitAge(f) && !hide.has(String(f.id))))).filter((f) => f.id === me.id || oldEnough(f));
    const left = { age: every.filter((f) => !fitAge(f)).length, hidden: every.filter((f) => f.id !== me.id && fitAge(f) && hide.has(String(f.id))).length,
      young: every.filter((f) => f.id !== me.id && !oldEnough(f)).length };
    // the same kind of track: by what it holds (shares, abroad) when the ministry gives it – names differ between companies
    const byMix = similarTracks(all, me);
    const peers = byMix && byMix.length >= 4 ? byMix : all.filter((f) => (me.sub && !gr.isPension ? f.sub === me.sub : f.key && f.key === me.key));
    const sortKey = ['y5', 'y3', 'y12'].find((k) => me[k] !== null && peers.filter((f) => f[k] !== null).length >= 3) || 'y12';
    const leaders = peers.filter((f) => f[sortKey] !== null).sort((a, b) => b[sortKey] - a[sortKey]).slice(0, 8);
    // S&P 500 tracks are mostly new: they count with whatever they have (5 / 3 years, else 12 months)
    const sp = me.key === 'sp500' ? [] : all.filter((f) => f.key === 'sp500' && (f[sortKey] !== null || f.y12 !== null))
      .sort((a, b) => (b[sortKey] !== null) - (a[sortKey] !== null) || (b[sortKey] ?? b.y12) - (a[sortKey] ?? a.y12)).slice(0, 5);
    // what the cheaper quarter of the similar tracks charge – a fee that can be asked for
    const feeLow = (list, k) => { const v = list.map((f) => f[k]).filter((x) => x !== null && x > 0).sort((a, b) => a - b); return v.length >= 4 ? Math.round(v[Math.floor(v.length / 4)] * 100) / 100 : null; };
    const feeAvg = (list, k) => { const v = list.map((f) => f[k]).filter((x) => x !== null && x > 0); return v.length ? Math.round((v.reduce((a, x) => a + x, 0) / v.length) * 100) / 100 : null; };
    const pick = (f) => ({ id: f.id, name: f.name, company: f.company, months: f.months, sub: f.sub, m3: f.m3, m6: f.m6, y12: f.y12, y3: f.y3, y5: f.y5, avg3: f.avg3, avg5: f.avg5, sd: f.sd, sharpe: f.sharpe, fee: f.fee, depositFee: f.depositFee, assets: f.assets,
      sortino: f.sortino, dd: f.dd, worst: f.worst, downs: f.downs, riskMonths: f.riskMonths, riskFrom: f.riskFrom, y2022: f.y2022, recover: f.recover, ddFrom: f.ddFrom, calmar: f.calmar, alpha: f.alpha, ageY: f.ageY, agePlus: f.agePlus || false, est: f.est || null,
      profile: profileOf(f), ...prosCons(f, peers) });
    // other ways to invest, for a look: the best (by return for the risk) of each different kind of track
    const kinds = [
      ['sp500', 'עוקב S&P 500', (f) => f.key === 'sp500'],
      ['world', 'מניות בעיקר בחו״ל', (f) => { const q = profileOf(f); return !q.guessed && q.stock >= 70 && q.foreign >= 60 && f.key !== 'sp500'; }],
      ['israel', 'מניות בעיקר בישראל', (f) => { const q = profileOf(f); return !q.guessed && q.stock >= 70 && q.foreign < 40; }],
      ['mixed', 'מניות – בארץ ובחו״ל', (f) => { const q = profileOf(f); return !q.guessed && q.stock >= 60 && q.foreign >= 40 && q.foreign < 60 && f.key !== 'sp500'; }],
      ['balanced', 'כללי / מאוזן', (f) => { const q = profileOf(f); return q.stock !== null && q.stock >= 30 && q.stock < 60; }],
      ['safe', 'סולידי (מעט מניות)', (f) => { const q = profileOf(f); return q.stock !== null && q.stock < 25; }],
    ];
    const myIds = new Set(peers.map((f) => f.id));
    const others = kinds.map(([id, title, test]) => {
      const list = all.filter((f) => test(f) && !myIds.has(f.id) && f.id !== me.id && (f.y3 !== null || f.y12 !== null));
      if (!list.length) return null;
      const best = list.sort((a, b) => ((b.sharpe ?? -9) - (a.sharpe ?? -9)) || ((b.avg5 ?? b.y3 ?? -99) - (a.avg5 ?? a.y3 ?? -99)))[0];
      // and, for each period, the one that earned the most – to see both side by side
      const top = {};
      for (const k of ['m3', 'm6', 'y12', 'y3', 'y5']) {
        const f = list.filter((x) => x[k] !== null && x[k] !== undefined && (k[0] !== 'm' || x.period === me.period)).sort((x, y) => y[k] - x[k])[0];
        if (f) top[k] = { id: f.id, name: f.name, company: f.company, v: f[k] };
      }
      return { kind: id, title, count: list.length, top, best: { ...pick(best), ...prosCons(best, list), yr: yearlyOf(best) } };
    }).filter(Boolean);
    // the family's own track: which of these kinds it is, and its average a year – on the same basis as the others
    const myKind = kinds.find(([, , test]) => test(me)) || (me.key === 'sp500' ? kinds[0] : null)
      || (profileOf(me).stock >= 60 ? [null, 'מניות'] : profileOf(me).stock !== null && profileOf(me).stock < 25 ? [null, 'סולידי (מעט מניות)'] : null);
    const verdict = trackVerdict({ me, peers, sortKey, balance: gr.balance, myFee: gr.myFee, peersFee: feeAvg(peers, 'fee'), isPension: gr.isPension });
    // the 3 tracks of the same kind of fund (study fund, pension…) that earned the most – in the family's
    // company and in all the companies – over the last month, 12 months, 3 and 5 years
    const monthPick = (f) => ({ ...pick(f), ...prosCons(f, all), m1: f.m1, ytd: f.ytd, mine: f.id === me.id });
    const best = {};
    for (const k of ['m1', 'm3', 'm6', 'y12', 'y3', 'y5']) {
      const pool = all.filter((f) => f[k] !== null && f[k] !== undefined && (k[0] !== 'm' || f.period === me.period)).sort((a, b) => b[k] - a[k]);
      if (!pool.length) continue;
      const sameCo = pool.filter((f) => f.company === me.company);
      const has = me[k] !== null && me[k] !== undefined;
      best[k] = {
        mine: has ? me[k] : null, of: pool.length, ofCompany: sameCo.length,
        place: has ? pool.findIndex((f) => f.id === me.id) + 1 : null, placeCompany: has ? sameCo.findIndex((f) => f.id === me.id) + 1 : null,
        company: sameCo.slice(0, 30).map(monthPick), all: pool.slice(0, 30).map(monthPick),
      };
    }
    // by steadiness: return for the risk taken (Sharpe, as the Ministry of Finance publishes it – over its own years)
    {
      const pool = all.filter((f) => f.sharpe !== null && f.sharpe !== undefined).sort((a, b) => b.sharpe - a.sharpe);
      if (pool.length) {
        const sameCo = pool.filter((f) => f.company === me.company);
        const has = me.sharpe !== null && me.sharpe !== undefined;
        best.sharpe = { mine: has ? me.sharpe : null, of: pool.length, ofCompany: sameCo.length,
          place: has ? pool.findIndex((f) => f.id === me.id) + 1 : null, placeCompany: has ? sameCo.findIndex((f) => f.id === me.id) + 1 : null,
          company: sameCo.slice(0, 30).map(monthPick), all: pool.slice(0, 30).map(monthPick) };
      }
    }
    // who came first in each of the last 12 months, and how many months each track won
    const winsOf = (group) => {
      const pool = group.some((f) => f.id === me.id) ? group : [...group, me];
      const ps = (me.months || []).map((m) => m.p);
      const winners = {};
      for (const p of ps) {
        let w = null;
        for (const f of pool) {
          const m = (f.months || []).find((x) => x.p === p);
          if (m && m.y !== null && m.y !== undefined && (!w || m.y > w.y)) w = { id: f.id, y: m.y };
        }
        if (w) winners[p] = w;
      }
      const cnt = new Map();
      for (const w of Object.values(winners)) cnt.set(w.id, (cnt.get(w.id) || 0) + 1);
      const rows = pool.filter((f) => cnt.has(f.id) || f.id === me.id).map((f) => ({ ...pick(f), wins: cnt.get(f.id) || 0 }))
        .sort((a, b) => b.wins - a.wins || (b.y12 ?? -99) - (a.y12 ?? -99)).slice(0, 15);
      return { periods: ps, winners, rows, of: pool.length };
    };
    const wins = { sim: winsOf(peers), all: winsOf(all), co: winsOf(all.filter((f) => f.company === me.company)) };
    // a score from 0 to 100 against a group: return for the risk 35%, steadiness month to month 25%,
    // protection in falls 20%, return over the years 10%, trust (years of history, size, fee) 10%.
    // Every part is where the track stands in the group (0 = last, 100 = first); a part with no data is left out.
    const scoreOf = (group) => {
      const pool = group.some((f) => f.id === me.id) ? group : [...group, me];
      // where a track stands in the group, 0–100 – a difference smaller than tol counts as none
      // (tracks are bunched: −3.5% and −3.3% are the same fall, not 30 points apart)
      const rank = (get, tol = 0) => {
        const vals = pool.map(get).filter((x) => x !== null && x !== undefined && Number.isFinite(x)).sort((a, b) => a - b);
        return (f) => { const x = get(f); if (x === null || x === undefined || !Number.isFinite(x) || vals.length < 3) return null;
          const below = vals.filter((y) => y < x - tol).length; const same = vals.filter((y) => Math.abs(y - x) <= tol).length;
          return Math.round(((below + (same - 1) / 2) / (vals.length - 1)) * 100); };
      };
      // each month: the group's middle return; steadiness = in how many months the track was above it
      const med = new Map();
      for (const p of new Set(pool.flatMap((f) => (f.hist || []).map((m) => m.p)))) {
        const ys = pool.map((f) => (f.hist || []).find((m) => m.p === p)?.y).filter((y) => y !== undefined).sort((a, b) => a - b);
        if (ys.length >= 5) med.set(p, ys.length % 2 ? ys[(ys.length - 1) / 2] : (ys[ys.length / 2 - 1] + ys[ys.length / 2]) / 2);
      }
      const consOf = (f) => { const h = (f.hist || []).filter((m) => med.has(m.p)); return h.length >= 12 ? { above: h.filter((m) => m.y > med.get(m.p)).length, of: h.length } : null; };
      const rSharpe = rank((f) => f.sharpe, 0.03); const rDd = rank((f) => f.dd, 0.5); const rWorst = rank((f) => f.worst, 0.5); const r22 = rank((f) => f.y2022, 1);
      const longRet = pool.filter((f) => f.y5 !== null).length >= 5 ? 'y5' : 'y3';
      const rRet = rank((f) => f[longRet], 1); const rSize = rank((f) => f.assets); const rFee = rank((f) => (f.fee === null ? null : -f.fee), 0.02);
      const avg = (xs) => { const v = xs.filter((x) => x !== null); return v.length ? Math.round(v.reduce((a, x) => a + x, 0) / v.length) : null; };
      const rows = pool.map((f) => {
        const c = consOf(f);
        const parts = {
          rr: rSharpe(f), cons: c ? Math.round((c.above / c.of) * 100) : null, prot: avg([rDd(f), rWorst(f), r22(f)]), ret: rRet(f),
          trust: avg([f.ageY == null ? null : Math.min(100, Math.round((f.ageY / 5) * 100)), rSize(f), rFee(f)]),
        };
        const W = { rr: 35, cons: 25, prot: 20, ret: 10, trust: 10 };
        const have = Object.keys(W).filter((k) => parts[k] !== null);
        const wsum = have.reduce((a, k) => a + W[k], 0);
        // a part missing (a new track): the score is pulled toward the middle, by how much is missing
        const raw = wsum >= 50 ? have.reduce((a, k) => a + W[k] * parts[k], 0) / wsum : null;
        const partial = raw !== null && wsum < 100;
        const score = raw === null ? null : Math.round(partial ? 50 + (raw - 50) * (wsum / 100) : raw);
        return { f, score, parts, cons: c, partial };
      }).filter((r) => r.score !== null).sort((a, b) => b.score - a.score);
      const at = rows.findIndex((r) => r.f.id === me.id);
      const out = (r) => ({ ...pick(r.f), score: r.score, parts: r.parts, consist: r.cons, partial: r.partial });
      return { of: rows.length, place: at >= 0 ? at + 1 : null, longRet, rows: rows.slice(0, 30).map(out), mine: at >= 0 ? out(rows[at]) : null };
    };
    const scores = { sim: scoreOf(peers), all: scoreOf(all), co: scoreOf(all.filter((f) => f.company === me.company)) };
    const month = { period: me.period, ...(best.m1 || { company: [], all: [], mine: null }) };
    // the similar tracks, ranked by each period (the family picks: the month, 12 months, 3 or 5 years)
    const raceBy = {};
    for (const k of ['m1', 'm3', 'm6', 'y12', 'y3', 'y5']) {
      const list = peers.filter((f) => f[k] !== null && f[k] !== undefined && (k[0] !== 'm' || f.period === me.period)).sort((a, b) => b[k] - a[k]);
      if (list.length < 2) continue;
      const at = list.findIndex((f) => f.id === me.id);
      raceBy[k] = { of: list.length, place: at >= 0 ? at + 1 : null, mine: me[k], top: list.slice(0, 30).map((f) => ({ ...pick(f), ytd: f.ytd, m1: f.m1, v: f[k] })) }; // all of them (the title says how many)
    }
    {
      const list = peers.filter((f) => f.sharpe !== null && f.sharpe !== undefined).sort((a, b) => b.sharpe - a.sharpe);
      if (list.length >= 2) {
        const at = list.findIndex((f) => f.id === me.id);
        raceBy.sharpe = { of: list.length, place: at >= 0 ? at + 1 : null, mine: me.sharpe, top: list.slice(0, 30).map((f) => ({ ...pick(f), ytd: f.ytd, m1: f.m1, v: f.sharpe })) };
      }
    }
    out.push({
      found: true, verdict, kind: gr.kind, track: gr.track, holders: [...new Set(gr.holders)], balance: Math.round(gr.balance), left, showAll, minAge, ages: gr.ages,
      me: { ...pick(me), ytd: me.ytd, classification: me.classification, sub: me.sub, key: me.key, period: me.period },
      peerKind: gr.isPension ? KEY_NAME[me.key] || 'אותו סוג' : me.sub || KEY_NAME[me.key] || 'אותו סוג',
      peers: peers.length, sortKey,
      rank: { y12: rankBy(peers, 'y12', me), y3: rankBy(peers, 'y3', me), y5: rankBy(peers, 'y5', me) },
      leaders: leaders.map(pick), sp500: sp.map(pick), others, month, best, raceBy, wins, scores,
      myKind: myKind ? myKind[1] : null, myYearly: yearlyOf(me),
      mine: { profile: profileOf(me), ...prosCons(me, peers) }, similarBy: byMix && byMix.length >= 4 ? 'mix' : 'name',
      fees: { mine: gr.myFee, mineYearly: gr.myFee && gr.feeBalance ? Math.round((gr.feeBalance * gr.myFee) / 100) : null, fundAvg: me.fee, peersAvg: feeAvg(peers, 'fee'), peersDepositAvg: gr.isPension ? feeAvg(peers, 'depositFee') : null,
        peersLow: feeLow(peers, 'fee'), peersDepositLow: gr.isPension ? feeLow(peers, 'depositFee') : null, fundDeposit: me.depositFee, yearly: Math.round(gr.yearly) },
    });
  }
  return { period: Math.max(g.latest, p.latest) || null, groups: out };
}

/** a track's average return a year and over how many years it was measured: { v, years } (5 when it can) */
function yearlyOf(f) {
  if (f.avg5 !== null && f.avg5 !== undefined) return { v: Math.round(f.avg5 * 10) / 10, years: 5 };
  if (f.y5 !== null && f.y5 !== undefined) return { v: Math.round((((1 + f.y5 / 100) ** (1 / 5)) - 1) * 1000) / 10, years: 5 };
  if (f.avg3 !== null && f.avg3 !== undefined) return { v: Math.round(f.avg3 * 10) / 10, years: 3 };
  if (f.y3 !== null && f.y3 !== undefined) return { v: Math.round((((1 + f.y3 / 100) ** (1 / 3)) - 1) * 1000) / 10, years: 3 };
  if (f.y12 !== null && f.y12 !== undefined) return { v: Math.round(f.y12 * 10) / 10, years: 1 };
  return null;
}

// ---------- plain answers: the rules are fixed and shown in the app ("איך החלטנו") ----------
const median = (v) => { const a = v.filter((x) => x !== null).sort((x, y) => x - y); if (!a.length) return null; const m = Math.floor(a.length / 2); return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; };
/** average yearly return of a fund: the ministry's 5 / 3 year average, else from the cumulative */
export const yearly = (f) => f.avg5 ?? (f.y5 !== null && f.y5 !== undefined ? ((1 + f.y5 / 100) ** (1 / 5) - 1) * 100 : null)
  ?? f.avg3 ?? (f.y3 !== null && f.y3 !== undefined ? ((1 + f.y3 / 100) ** (1 / 3) - 1) * 100 : null);

/**
 * One track, in plain words:
 * earning – is it making money (average a year over the longest period there is);
 * standing – top / middle / bottom third of the same kind of tracks (over that period);
 * gap – how far from the leader, and roughly what that is in ₪ on today's balance;
 * move – 'no' | 'check' | 'yes' | 'early': 'yes' only when it's in the bottom third over 3 AND 5 years and
 *        more than 10 points behind the middle over 5 years (or the fees are clearly higher too);
 * fees – 'good' | 'ok' | 'high' against the same kind of tracks.
 */
export function trackVerdict({ me, peers, sortKey, balance, myFee, peersFee, isPension }) {
  const period = sortKey === 'y5' ? 5 : sortKey === 'y3' ? 3 : 1;
  const mine = me[sortKey];
  const vals = peers.map((f) => f[sortKey]).filter((x) => x !== null);
  const leader = vals.length ? Math.max(...vals) : null;
  const mid = median(vals);
  const place = vals.length && mine !== null ? [...vals].sort((a, b) => b - a).indexOf(mine) + 1 : null;
  const third = place && vals.length >= 3 ? (place <= Math.ceil(vals.length / 3) ? 'top' : place > vals.length - Math.ceil(vals.length / 3) ? 'bottom' : 'middle') : null;
  const third3 = (() => { // the same over 3 years, for the "move" rule
    const v3 = peers.map((f) => f.y3).filter((x) => x !== null);
    if (me.y3 === null || v3.length < 3) return null;
    const pl = [...v3].sort((a, b) => b - a).indexOf(me.y3) + 1;
    return pl > v3.length - Math.ceil(v3.length / 3) ? 'bottom' : 'other';
  })();
  const perYear = yearly(me);
  const gapLeader = leader !== null && mine !== null ? Math.round((leader - mine) * 10) / 10 : null;
  const gapMid = mid !== null && mine !== null ? Math.round((mid - mine) * 10) / 10 : null;
  // what the money would be had it been in the leader all that time (roughly, on today's balance)
  const money = gapLeader !== null && balance ? Math.round(balance * ((1 + leader / 100) / (1 + mine / 100) - 1)) : null;
  const feeRef = myFee ?? me.fee;
  const fees = feeRef === null || peersFee === null ? null : feeRef <= peersFee - 0.05 ? 'good' : feeRef > peersFee + 0.1 ? 'high' : 'ok';
  let move = 'no';
  if (period < 3) move = 'early';
  else if (third === 'bottom' && (period < 5 || third3 === 'bottom') && ((period === 5 && gapMid > 10) || fees === 'high')) move = 'yes';
  else if (third === 'bottom' || fees === 'high') move = 'check';
  return {
    period, mine, leader, mid: mid === null ? null : Math.round(mid * 10) / 10, place, of: vals.length, third,
    perYear: perYear === null ? null : Math.round(perYear * 10) / 10, earning: perYear === null ? (me.y12 ?? 0) >= 0 : perYear > 0,
    gapLeader, gapMid, money, fees, feeRef, peersFee, move, isPension,
  };
}

/** The company: how its tracks stand in their kinds (0 = last, 100 = first), and a plain answer */
export function companyVerdict(groups) {
  const scored = groups.filter((g) => g.found && g.verdict?.place && g.verdict.of >= 3);
  if (!scored.length) return null;
  const score = Math.round(scored.reduce((a, g) => a + (1 - (g.verdict.place - 1) / (g.verdict.of - 1)), 0) / scored.length * 100);
  const company = String(scored[0].me.company || '').trim().split(/\s+/)[0] || 'החברה'; // "כלל פנסיה וגמל בע"מ" → כלל
  return { company, score, tracks: scored.length, answer: score >= 60 ? 'good' : score >= 35 ? 'middle' : 'weak' };
}

/**
 * Close the mortgage with the study funds? Their average yearly return vs the mortgage rate (both a year).
 * The study fund's gains are tax free; the mortgage's interest is certain and the returns aren't – so only a
 * clear gap gives a clear answer.
 */
export function mortgageVerdict(groups, rate) {
  const study = groups.filter((g) => g.found && (g.kind === 'study' || g.kind === 'gemel'));
  if (!study.length) return null;
  let w = 0; let sum = 0; let proxy = false;
  for (const g of study) {
    let y = g.verdict.perYear;
    if (y === null || g.verdict.period < 3) { // a new track: what the same kind of tracks did
      const v = g.leaders.map((f) => yearly(f)).filter((x) => x !== null);
      y = median(v); proxy = true;
    }
    if (y === null) continue;
    sum += y * g.balance; w += g.balance;
  }
  const expected = w ? Math.round((sum / w) * 10) / 10 : null;
  const balance = study.reduce((a, g) => a + g.balance, 0);
  if (expected === null) return { balance, expected: null };
  if (rate === null || rate === undefined || !(rate > 0)) return { balance, expected, proxy, rate: null };
  const gap = Math.round((expected - rate) * 10) / 10;
  return {
    balance, expected, proxy, rate, gap,
    earnYear: Math.round((balance * expected) / 100), costYear: Math.round((balance * rate) / 100),
    answer: gap >= 2 ? 'keep' : gap <= 0 ? 'close' : 'close-call',
  };
}

/**
 * The last months' return of one track, month by month (the ministry's MONTHLY_YIELD), for a product of the
 * family: a pension fund by its track name, a study / provident fund by its fund code. → [{ period, pct }] oldest first
 */
export function monthlyOf(data, { kind, track, fund }, months = 12) {
  const isPension = kind === 'pension';
  const rows = isPension ? data.pension || [] : data.gemel || [];
  let id = null;
  if (isPension) id = findPension(fundsOf(rows).funds, track)?.id || null;
  else if (fund) id = String(fund);
  if (!id) return null;
  const mine = rows.filter((r) => String(r.FUND_ID) === String(id) && n(r.MONTHLY_YIELD) !== null)
    .sort((a, b) => Number(a.REPORT_PERIOD) - Number(b.REPORT_PERIOD));
  const seen = new Set();
  const list = [];
  for (const r of mine) { const pp = Number(r.REPORT_PERIOD); if (!seen.has(pp)) { seen.add(pp); list.push({ period: pp, pct: n(r.MONTHLY_YIELD) }); } }
  return { id, months: list.slice(-months) };
}

/**
 * ₪ gained or lost each month, estimated: from the balance now, going back month by month –
 * the balance before a month = (balance after − that month's deposit) / (1 + its return).
 */
export function monthlyGains(months, balance, monthlyDeposit = 0) {
  const out = [];
  let after = balance;
  for (let i = months.length - 1; i >= 0; i--) {
    const r = months[i].pct / 100;
    const before = (after - monthlyDeposit) / (1 + r);
    out.unshift({ ...months[i], gain: Math.round(before * r), balance: Math.round(after) });
    after = before;
  }
  return out;
}

/** Every fund's monthly return: id → Map(period → %) */
export function yieldsById(rows) {
  const out = new Map();
  for (const r of rows || []) {
    const y = n(r.MONTHLY_YIELD);
    if (y === null) continue;
    const id = String(r.FUND_ID);
    if (!out.has(id)) out.set(id, new Map());
    out.get(id).set(Number(r.REPORT_PERIOD), y);
  }
  return out;
}

/**
 * Which tracks a study / provident fund's money was in, month by month, from what Clal gives:
 * the tracks that have a yield this calendar year (yearTracks), today's (the one with the balance)
 * and the dates of the moves between tracks (no names on them). From the year's last move on: today's
 * track; before it, this year: the other tracks of the year, in equal parts (Clal doesn't say which got how much);
 * before January: not known – like January, and marked. → (period) => { mix: [{ code, name, w }], known }
 */
export function trackMix({ yearTracks = [], trackMoves = [] }, currentCode, year) {
  const current = yearTracks.find((t) => t.balance > 0) || yearTracks.find((t) => t.code === String(currentCode)) || null;
  const others = yearTracks.filter((t) => t !== current);
  const thisYear = trackMoves.filter((m) => m.date && m.date.startsWith(String(year)));
  const last = thisYear.map((m) => m.date).sort().at(-1) || null;
  const earlierMoves = trackMoves.some((m) => m.date && m.date < `${year}-01-01`);
  return (period) => {
    const ym = `${Math.floor(period / 100)}-${String(period % 100).padStart(2, '0')}`;
    if (!current) return null;
    if (!last || !others.length) {
      // no move this year: today's track all year; before January only if nothing moved before either
      const known = Math.floor(period / 100) >= year || !earlierMoves;
      return { mix: [{ code: current.code, name: current.name, w: 1 }], known };
    }
    const lastYm = last.slice(0, 7);
    const old = others.map((t) => ({ code: t.code, name: t.name, w: 1 / others.length }));
    if (ym > lastYm) return { mix: [{ code: current.code, name: current.name, w: 1 }], known: true };
    if (ym === lastYm) {
      // the month of the move: by the days in each
      const day = Number(last.slice(8, 10));
      const days = new Date(Math.floor(period / 100), period % 100, 0).getDate();
      const after = (days - day + 1) / days;
      return { mix: [{ code: current.code, name: current.name, w: after }, ...old.map((t) => ({ ...t, w: t.w * (1 - after) }))], known: true };
    }
    return { mix: old, known: Math.floor(period / 100) >= year };
  };
}

/** A month's return for a mix of tracks (weights over the tracks that have a number that month) */
export function mixYield(mix, yields, period) {
  let w = 0; let y = 0;
  for (const t of mix) {
    const v = yields.get(String(t.code))?.get(period);
    if (v === undefined || v === null) continue;
    w += t.w; y += t.w * v;
  }
  return w > 0 ? y / w : null;
}
