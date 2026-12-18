// The years before the current Ministry of Finance file: Gemel-Net and Pension-Net keep their history in
// other resources of the same dataset on data.gov.il ("1999-2022", "2023"…). Read once, keep only what the
// comparison needs (the monthly return of each fund, since HISTORY_FROM), saved next to the daily cache.
// Only the official open data (CKAN API and its files) – no scraping of the ministry's web site.
import fs from 'node:fs';
import path from 'node:path';

const API = process.env.MOF_API || 'https://data.gov.il/api/3/action';
const DATA_DIR = process.env.DATA_DIR || '/app/data';
const FILE = path.join(DATA_DIR, 'mof-history.json');
export const HISTORY_FROM = 202001; // five years back and some, 2022 included
const KEEP = ['FUND_ID', 'REPORT_PERIOD', 'MONTHLY_YIELD'];
const MONTH = 30 * 24 * 60 * 60 * 1000;
const UA = { 'User-Agent': 'Mozilla/5.0 family-budget' };

async function getJson(url) {
  const r = await fetch(url, { headers: { ...UA, Accept: 'application/json' }, signal: AbortSignal.timeout(90000) });
  if (!r.ok) throw new Error(`data.gov.il ${r.status}`);
  const j = await r.json();
  if (!j.success) throw new Error('data.gov.il answered without data');
  return j.result;
}

/** A field's name as the newer files spell it: upper case, no spaces – older files may differ a little */
const ALIASES = { FUNDID: 'FUND_ID', REPORTPERIOD: 'REPORT_PERIOD', MONTHLYYIELD: 'MONTHLY_YIELD', TKUFAT_DIVUACH: 'REPORT_PERIOD' };
const norm = (k) => { const u = String(k || '').replace(/^\uFEFF/, '').trim().toUpperCase().replace(/\s+/g, '_'); return ALIASES[u.replace(/_/g, '')] || ALIASES[u] || u; };

/** One CSV line → fields (quotes, doubled quotes) */
export function csvLine(line) {
  const out = []; let cur = ''; let q = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (q) { if (c === '"') { if (line[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
    else if (c === '"') q = true;
    else if (c === ',') { out.push(cur); cur = ''; }
    else cur += c;
  }
  out.push(cur);
  return out;
}

/** A row worth keeping: a fund, a month since HISTORY_FROM, a monthly return */
function keepRow(o) {
  const p = Number(String(o.REPORT_PERIOD || '').replace(/\D/g, '').slice(0, 6));
  if (!o.FUND_ID || !(p >= HISTORY_FROM) || o.MONTHLY_YIELD === undefined || o.MONTHLY_YIELD === '' || o.MONTHLY_YIELD === null) return null;
  return { FUND_ID: String(o.FUND_ID).trim(), REPORT_PERIOD: String(p), MONTHLY_YIELD: String(o.MONTHLY_YIELD).trim() };
}

/** A CSV file, read as it downloads (it can be large) */
async function fromCsv(url, log) {
  const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(15 * 60000) });
  if (!r.ok || !r.body) throw new Error(`download ${r.status}`);
  const dec = new TextDecoder('utf-8');
  let buf = ''; let head = null; const rows = []; let seen = 0;
  const line = (l) => {
    if (!l.trim()) return;
    const f = csvLine(l.replace(/\r$/, ''));
    if (!head) { head = f.map(norm); return; }
    seen++;
    const o = {}; head.forEach((k, i) => { if (KEEP.includes(k)) o[k] = f[i]; });
    const k = keepRow(o); if (k) rows.push(k);
  };
  for await (const chunk of r.body) {
    buf += dec.decode(chunk, { stream: true });
    let i; while ((i = buf.indexOf('\n')) >= 0) { line(buf.slice(0, i)); buf = buf.slice(i + 1); }
  }
  line(buf);
  log?.(`    CSV: ${seen} שורות, נשמרו ${rows.length} · שדות: ${(head || []).slice(0, 12).join(', ')}${(head || []).length > 12 ? '…' : ''}`);
  return { rows, keys: head || [] };
}

/** A resource that is in the datastore: page by page */
async function fromDatastore(id, log) {
  const rows = []; let keys = []; let seen = 0;
  for (let offset = 0, pages = 0; pages < 2000; pages++) {
    const r = await getJson(`${API}/datastore_search?resource_id=${id}&limit=10000&offset=${offset}`);
    if (!keys.length && r.fields) keys = r.fields.map((f) => norm(f.id));
    for (const x of r.records) {
      seen++;
      const o = {}; for (const [k, v] of Object.entries(x)) { const nk = norm(k); if (KEEP.includes(nk)) o[nk] = v; }
      const k = keepRow(o); if (k) rows.push(k);
    }
    offset += r.records.length;
    if (!r.records.length || offset >= (r.total ?? 0)) break;
  }
  log?.(`    API: ${seen} שורות, נשמרו ${rows.length} · שדות: ${keys.slice(0, 12).join(', ')}${keys.length > 12 ? '…' : ''}`);
  return { rows, keys };
}

/** The other resources of the dataset a current resource belongs to – the older years */
export async function historyResources(currentId, log) {
  const cur = await getJson(`${API}/resource_show?id=${currentId}`);
  const pkg = await getJson(`${API}/package_show?id=${cur.package_id}`);
  const list = (pkg.resources || []).filter((r) => r.id !== currentId);
  log?.(`  מאגר: ${pkg.title || pkg.name} · ${list.length} קבצים נוספים`);
  for (const r of list) log?.(`  · ${r.name || r.id} [${r.format || '?'}${r.datastore_active ? ', API' : ''}]`);
  // the ones with years in their name before the current file, or with data in the datastore; not a fields dictionary
  return list.filter((r) => !/מילון|dictionary|שדות|fields/i.test(`${r.name} ${r.description || ''}`))
    .filter((r) => r.datastore_active || /csv/i.test(r.format || ''));
}

/** Read all the older years for one current resource */
export async function loadHistory(currentId, log) {
  const res = await historyResources(currentId, log);
  const rows = []; const sources = [];
  for (const r of res) {
    try {
      log?.(`  קורא: ${r.name || r.id}`);
      const got = r.datastore_active ? await fromDatastore(r.id, log) : await fromCsv(r.url, log);
      rows.push(...got.rows);
      sources.push({ id: r.id, name: r.name, rows: got.rows.length, keys: got.keys.length, ok: got.keys.includes('FUND_ID') && got.keys.includes('MONTHLY_YIELD') });
    } catch (e) {
      log?.(`    ✗ ${e.message}`);
      sources.push({ id: r.id, name: r.name, error: e.message });
    }
  }
  return { rows, sources };
}

/** Saved history, if there is any */
export function readHistory() {
  try { const h = JSON.parse(fs.readFileSync(FILE, 'utf8')); return h.v === 1 ? h : null; } catch { return null; }
}

let running = null;
/** Make sure the history is on disk (once; again after a month) – in the background unless awaited */
export function ensureHistory(resources, { force = false, log = null } = {}) {
  const h = readHistory();
  if (!force && h && Date.now() - h.at < MONTH) return Promise.resolve(h);
  if (running) return running;
  running = (async () => {
    const out = { v: 1, at: Date.now(), from: HISTORY_FROM, gemel: [], pension: [], sources: {} };
    for (const [kind, id] of Object.entries(resources)) {
      log?.(`\n${kind === 'gemel' ? 'גמל נט' : 'פנסיה נט'}:`);
      const r = await loadHistory(id, log);
      out[kind] = r.rows; out.sources[kind] = r.sources;
    }
    // keep the old copy when nothing at all came (no connection, a changed site)
    if (!out.gemel.length && !out.pension.length && h) { log?.('לא הגיעו נתונים – נשאר העותק הקודם'); return h; }
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(FILE, JSON.stringify(out));
    return out;
  })().finally(() => { running = null; });
  return running;
}

/** The current rows with the older months in front of them (a month the current file has wins) */
export function withHistory(current, older) {
  if (!older?.length) return current;
  const have = new Set(current.map((r) => `${r.FUND_ID}|${r.REPORT_PERIOD}`));
  return [...older.filter((r) => !have.has(`${r.FUND_ID}|${r.REPORT_PERIOD}`)), ...current];
}
