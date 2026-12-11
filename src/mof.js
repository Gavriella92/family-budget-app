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
    'SHARPE_RATIO', 'AVG_ANNUAL_MANAGEMENT_FEE', 'AVG_DEPOSIT_FEE'];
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

/** The data, from a cache refreshed once a day (the ministry publishes monthly) */
export async function mofData({ fresh = false } = {}) {
  try {
    const c = JSON.parse(fs.readFileSync(CACHE, 'utf8'));
    if (!fresh && Date.now() - c.at < DAY && c.gemel?.length) return c;
  } catch { /* none yet */ }
  const [gemel, pension] = await Promise.all([fetchAll(RESOURCES.gemel), fetchAll(RESOURCES.pension)]);
  const c = { at: Date.now(), gemel, pension };
  try { fs.mkdirSync(DATA_DIR, { recursive: true }); fs.writeFileSync(CACHE, JSON.stringify(c)); } catch { /* read-only: fine */ }
  return c;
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
  const out = new Map();
  for (const [id, list] of by) {
    list.sort((a, b) => Number(a.REPORT_PERIOD) - Number(b.REPORT_PERIOD));
    const last = list.at(-1);
    const months = list.slice(-12);
    const consecutive = months.length === 12 && months.every((m, i) => i === 0 || periodDiff(months[i - 1].REPORT_PERIOD, m.REPORT_PERIOD) === 1);
    const y12 = consecutive && months.every((m) => n(m.MONTHLY_YIELD) !== null)
      ? (months.reduce((a, m) => a * (1 + n(m.MONTHLY_YIELD) / 100), 1) - 1) * 100 : null;
    out.set(id, {
      id, name: String(last.FUND_NAME || '').trim(), classification: last.FUND_CLASSIFICATION, company: last.MANAGING_CORPORATION,
      parent: last.PARENT_COMPANY_NAME || null, sub: last.SUB_SPECIALIZATION || null,
      period: Number(last.REPORT_PERIOD), active: Number(last.REPORT_PERIOD) === latestAll,
      assets: n(last.TOTAL_ASSETS), ytd: n(last.YEAR_TO_DATE_YIELD), y12: y12 === null ? null : Math.round(y12 * 100) / 100,
      y3: n(last.YIELD_TRAILING_3_YRS), y5: n(last.YIELD_TRAILING_5_YRS),
      avg3: n(last.AVG_ANNUAL_YIELD_TRAILING_3YRS), avg5: n(last.AVG_ANNUAL_YIELD_TRAILING_5YRS),
      sd: n(last.STANDARD_DEVIATION), sharpe: n(last.SHARPE_RATIO),
      fee: n(last.AVG_ANNUAL_MANAGEMENT_FEE), depositFee: n(last.AVG_DEPOSIT_FEE),
      key: trackKey(last.FUND_NAME, last.SUB_SPECIALIZATION),
    });
  }
  return { funds: out, latest: latestAll };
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

const rankBy = (list, k, me) => {
  const has = list.filter((f) => f[k] !== null).sort((a, b) => b[k] - a[k]);
  const i = has.findIndex((f) => f.id === me.id);
  return i < 0 ? null : { place: i + 1, of: has.length };
};

/**
 * The family's products (from the Clal updates) next to the market. items: [{ kind, track, fund, balance, whose, fees }]
 * → per distinct fund: mine (numbers), my rank among same-kind tracks, the leaders, the S&P 500 tracks.
 */
export function compareTracks(data, items) {
  const g = fundsOf(data.gemel || []);
  const p = fundsOf(data.pension || []);
  const groups = new Map();
  for (const it of items) {
    const isPension = it.kind === 'pension';
    const src = isPension ? p : g;
    const me = isPension ? findPension(src.funds, it.track) : src.funds.get(String(it.fund || ''));
    const k = me ? `${isPension ? 'p' : 'g'}${me.id}` : `?${it.kind}|${it.track}`;
    if (!groups.has(k)) groups.set(k, { me, isPension, src, track: it.track, kind: it.kind, holders: [], balance: 0, myFee: null, feeBalance: 0 });
    const gr = groups.get(k);
    gr.holders.push(it.whose);
    gr.balance += it.balance || 0;
    if (it.myFee !== null && it.myFee !== undefined) { gr.myFee = it.myFee; gr.feeBalance += it.balance || 0; }
  }
  const out = [];
  for (const gr of groups.values()) {
    const { me, src } = gr;
    if (!me) { out.push({ found: false, kind: gr.kind, track: gr.track, holders: [...new Set(gr.holders)], balance: gr.balance }); continue; }
    const all = [...src.funds.values()].filter((f) => f.active && f.classification === me.classification);
    const peers = all.filter((f) => (me.sub && !gr.isPension ? f.sub === me.sub : f.key && f.key === me.key));
    const sortKey = ['y5', 'y3', 'y12'].find((k) => me[k] !== null && peers.filter((f) => f[k] !== null).length >= 3) || 'y12';
    const leaders = peers.filter((f) => f[sortKey] !== null).sort((a, b) => b[sortKey] - a[sortKey]).slice(0, 8);
    // S&P 500 tracks are mostly new: they count with whatever they have (5 / 3 years, else 12 months)
    const sp = me.key === 'sp500' ? [] : all.filter((f) => f.key === 'sp500' && (f[sortKey] !== null || f.y12 !== null))
      .sort((a, b) => (b[sortKey] !== null) - (a[sortKey] !== null) || (b[sortKey] ?? b.y12) - (a[sortKey] ?? a.y12)).slice(0, 5);
    const feeAvg = (list, k) => { const v = list.map((f) => f[k]).filter((x) => x !== null && x > 0); return v.length ? Math.round((v.reduce((a, x) => a + x, 0) / v.length) * 100) / 100 : null; };
    const pick = (f) => ({ id: f.id, name: f.name, company: f.company, y12: f.y12, y3: f.y3, y5: f.y5, avg5: f.avg5, sd: f.sd, sharpe: f.sharpe, fee: f.fee, depositFee: f.depositFee, assets: f.assets });
    out.push({
      found: true, kind: gr.kind, track: gr.track, holders: [...new Set(gr.holders)], balance: Math.round(gr.balance),
      me: { ...pick(me), ytd: me.ytd, classification: me.classification, sub: me.sub, key: me.key, period: me.period },
      peerKind: gr.isPension ? KEY_NAME[me.key] || 'אותו סוג' : me.sub || KEY_NAME[me.key] || 'אותו סוג',
      peers: peers.length, sortKey,
      rank: { y12: rankBy(peers, 'y12', me), y3: rankBy(peers, 'y3', me), y5: rankBy(peers, 'y5', me) },
      leaders: leaders.map(pick), sp500: sp.map(pick),
      fees: { mine: gr.myFee, mineYearly: gr.myFee && gr.feeBalance ? Math.round((gr.feeBalance * gr.myFee) / 100) : null, fundAvg: me.fee, peersAvg: feeAvg(peers, 'fee'), peersDepositAvg: gr.isPension ? feeAvg(peers, 'depositFee') : null },
    });
  }
  return { period: Math.max(g.latest, p.latest) || null, groups: out };
}
