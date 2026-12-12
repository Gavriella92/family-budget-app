// Bills that come by email – the local committee (ועד), the regional council (ארנונה / ביוב),
// electricity – read from Gmail (IMAP, with a Google "app password"), the PDF kept on the server,
// its text read into lines (what each part of the bill is for) and every payment of the bill linked
// to the charge that paid it, so the app shows the bill under that charge.
//
// Formats (by sender):
//   taktzivit – "כרטיס חיוב" made with תקציבית (many local committees: send.tak.co.il)
//   epr       – "שובר תקופתי" of a council that uses EPR (eprsys.co.il); paid in monthly payments
//   amisragas – "חשבון חשמל - אמישראגז Energy"
// Anything else from these senders is skipped (sign-up mails, codes…).
import fs from 'node:fs/promises';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { encrypt, decrypt } from './credentials.js';

const run = promisify(execFile);
const DATA_DIR = process.env.DATA_DIR || '/app/data';
export const BILLS_DIR = path.join(DATA_DIR, 'bills');
const FIRST_FETCH_DAYS = 400;
// raised when the app learns a new kind of mail (payslips…): the next check looks a whole year back again
const SCAN_VERSION = '2';

// ---- reading the PDF's text --------------------------------------------------------------

const BIDI = /[‎‏‪-‮⁦-⁩]/g;
/** pdftotext -layout output → clean lines (no direction marks, Hebrew quote marks as ASCII) */
export function cleanText(text) {
  return String(text || '').replace(BIDI, '').replace(/[״”“]/g, '"').replace(/[׳’‘]/g, "'").replace(/\r/g, '');
}
const lines = (text) => cleanText(text).split('\n').map((l) => l.trim()).filter(Boolean);
/** columns of a layout line: text separated by 2 spaces or more */
const cols = (l) => l.split(/\s{2,}/).map((c) => c.trim()).filter(Boolean);
const num = (s) => (s === undefined || s === null ? null : Number(String(s).replace(/[,₪\s]/g, '')));
const MONEY = /^-?\d{1,3}(?:,\d{3})*(?:\.\d+)?$|^-?\d+(?:\.\d+)?$/;
const isMoney = (s) => MONEY.test(String(s).replace(/₪/g, '').trim());
const hasHebrew = (s) => /[֐-׿]/.test(s);
const r2 = (x) => Math.round(x * 100) / 100;
/** "25.11.2026" / "23/11/2026" / "23/11/26" → "2026-11-25" */
export function isoDate(s) {
  const m = String(s || '').match(/(\d{1,2})[./](\d{1,2})[./](\d{2,4})/);
  if (!m) return null;
  const y = m[3].length === 2 ? `20${m[3]}` : m[3];
  return `${y}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
}
const addDays = (iso, n) => new Date(new Date(`${iso}T12:00:00Z`).getTime() + n * 864e5).toISOString().slice(0, 10);

/** Local committee bill made with תקציבית ("כרטיס חיוב לחודש 11/26") */
export function parseTaktzivit(text) {
  const t = cleanText(text);
  const out = { period: t.match(/לחודש\s+(\d{1,2}\/\d{2})/)?.[1] || null, items: [], payments: [], info: {}, total: null };
  out.info.doc = t.match(/מס'?:?\s*(\d{3,})/)?.[1] || null;
  out.info.due = isoDate(t.match(/תאריך אחרון לתשלום[^\d]*(\d{1,2}\/\d{1,2}\/\d{2,4})/)?.[1]);
  const water = t.match(/צריכה:?\s*([\d.]+)/);
  if (water) out.info.water = `צריכת מים ${num(water[1])} מ"ק${t.match(/נפשות:?\s*(\d+)/) ? ` · ${t.match(/נפשות:?\s*(\d+)/)[1]} נפשות` : ''}`;
  for (const l of lines(t)) {
    const c = cols(l).map((x) => x.replace(/\s*₪\s*$/, '').replace(/^₪\s*/, ''));
    if (/סה"כ למסמך/.test(l)) { out.total = num(c.find(isMoney)); continue; }
    if (/תשלום צפוי/.test(l)) {
      const amount = num(c.find(isMoney));
      out.payments.push({ date: isoDate(l.match(/\d{1,2}\.\d{1,2}\.\d{4}/)?.[0]), amount, via: l.match(/([A-Z][A-Z ]+)\*+(\d{4})/) ? `${l.match(/([A-Z][A-Z ]+)\*+(\d{4})/)[1].trim()} ${l.match(/\*+(\d{4})/)[1]}` : null });
      continue;
    }
    // an item line: the total column first (left), then price and quantity, the description last
    if (!/₪/.test(l) || c.length < 2 || !isMoney(c[0])) continue;
    const amount = num(c[0]);
    // after the total: price and quantity (numbers), then the description
    let k = 1;
    while (k < c.length && isMoney(c[k])) k += 1;
    let label = c.slice(k).join(' ').trim();
    if (!hasHebrew(label)) continue;
    let detail = null;
    if (k >= 3) detail = `${num(c[2])} × ₪${num(c[1])}`;
    if (/חישוב מיסים/.test(label)) {
      const area = label.match(/([\d.]+)\s*מ''?ר/)?.[1];
      detail = area ? `${num(area)} מ"ר` : null;
      label = 'מיסי ועד';
    } else if (/^שמירה/.test(label)) label = 'שמירה';
    else if (/^מים/.test(label) && detail) detail = `${detail.split(' × ')[0]} מ"ק × ₪${detail.split('₪')[1]}`;
    out.items.push({ label, amount, detail });
  }
  if (out.total === null && out.items.length) out.total = r2(out.items.reduce((a, i) => a + i.amount, 0));
  if (!out.payments.length && out.total) out.payments.push({ date: out.info.due, amount: out.total });
  return out;
}

/** Council voucher (EPR, "שובר תקופתי"): ארנונה, ביוב… for two months, collected in two monthly payments */
export function parseEpr(text) {
  const t = cleanText(text);
  const out = { period: t.match(/(\d{2}-\d{2}\/\d{2})/)?.[1] || null, items: [], payments: [], info: {}, total: null };
  const area = t.match(/([\d.]+)\s+מגורים/)?.[1];
  const sewage = t.match(/ביוב[^\n]*לפי צריכ\S*\s+של\s+חודשים\s+(\d{2}-\d{2}\/\d{2})/)?.[1];
  for (const l of lines(t)) {
    const c = cols(l);
    if (/יתרת חוב/.test(l)) { const d = c.find(isMoney); if (d !== undefined) out.info.debt = num(d); continue; }
    // "<text> | <name> | <code> | <amount>"
    if (c.length < 3 || !/^-?[\d,]+\.\d{2}$/.test(c.at(-1)) || !/^\d{1,4}$/.test(c.at(-2))) continue;
    const name = [...c.slice(0, -2)].reverse().find(hasHebrew);
    if (!name) continue;
    let label = name;
    let detail = null;
    if (/ארנונה/.test(name)) { label = 'ארנונה'; detail = area ? `${num(area)} מ"ר` : null; }
    else if (/ביוב/.test(name)) { label = 'אגרת ביוב'; detail = sewage ? `לפי הצריכה של ${sewage}` : null; }
    else if (/הנחת\s*ה\.?\s*ק/.test(name)) label = 'הנחת הוראת קבע';
    else if (/^מים/.test(name)) label = 'מים';
    out.items.push({ label, amount: num(c.at(-1)), detail });
  }
  out.total = num(t.match(/בסך\s*([\d,]+\.\d{2})/)?.[1]);
  if (out.total === null && out.items.length) out.total = r2(out.items.reduce((a, i) => a + i.amount, 0));
  const two = t.match(/חודשית\s*ב\s*-?\s*(\d{1,2}\/\d{1,2}\/\d{2,4})\s*וב\s*-?\s*(\d{1,2}\/\d{1,2}\/\d{2,4})/);
  if (two && out.total) {
    const first = r2(Math.round((out.total / 2) * 100) / 100);
    out.payments.push({ date: isoDate(two[1]), amount: first, via: 'הוראת קבע' }, { date: isoDate(two[2]), amount: r2(out.total - first), via: 'הוראת קבע' });
  } else if (out.total) {
    const d = t.match(/לא לפני\s*(\d{1,2}\/\d{1,2}\/\d{2,4})/)?.[1] || t.match(/(\d{2}\/\d{2}\/\d{4})/)?.[1];
    out.payments.push({ date: isoDate(d), amount: out.total });
  }
  return out;
}

/** Electricity from Amisragas ("ריכוז חשבון החשמל") */
export function parseAmisragas(text, { received = null } = {}) {
  const t = cleanText(text);
  const out = { period: null, items: [], payments: [], info: {}, total: null };
  const per = t.match(/חיוב:?\s*(\d{2}\.\d{2}\.\d{2})\s*-\s*(\d{2}\.\d{2}\.\d{2})/);
  if (per) {
    const [a, b] = [isoDate(per[1]), isoDate(per[2])].sort();
    out.period = `${a.slice(8)}.${a.slice(5, 7)}–${b.slice(8)}.${b.slice(5, 7)}.${b.slice(2, 4)}`;
    out.info.from = a; out.info.to = b;
  }
  let kwh = null; let rate = null; let pct = null;
  const want = [
    [/סה"כ חיוב בגין צריכת חשמל/, 'צריכת חשמל'],
    [/סה"כ הנחה/, 'הנחה'],
    [/חיובים\/זיכויים נוספים/, 'תשלומים קבועים (חלוקה, אספקה, הספק)'],
    [/מע"מ\s*[\d.]+%/, 'מע"מ'],
  ];
  const seen = new Set();
  for (const l of lines(t)) {
    if (/חיוב:?\s*\d{2}\.\d{2}\.\d{2}/.test(l)) {
      const c = cols(l);
      const i = c.findIndex((x) => /חיוב:?/.test(x));
      if (i >= 2) { kwh = num(c[i - 1]); rate = num(c[i - 2]); }
      pct = c.find((x) => /^[\d.]+%$/.test(x)) || null;
    }
    const m = l.match(/.*₪\s+(-?[\d,]+(?:\.\d+)?)\s+(\S.*)$/); // the last ₪ on the line ("חסכת ₪ 63" comes first)
    if (!m) continue;
    const label = m[2].trim();
    if (/^סה"כ לתשלום$/.test(label)) { out.total = num(m[1]); continue; }
    const w = want.find(([re]) => re.test(label));
    if (!w || seen.has(w[1])) continue;
    seen.add(w[1]);
    out.items.push({ label: w[1] === 'מע"מ' ? label : w[1], amount: num(m[1]), detail: null });
  }
  const use = out.items.find((i) => i.label === 'צריכת חשמל');
  if (use && kwh) use.detail = `${kwh.toLocaleString('he-IL')} קוט"ש${rate ? ` · ${rate} אג' לקוט"ש` : ''}`;
  const disc = out.items.find((i) => i.label === 'הנחה');
  if (disc && pct) disc.detail = pct;
  if (kwh) out.info.kwh = kwh;
  const card = t.match(/המסתיים ב-?\s*(\d{4})/)?.[1];
  // charged to the card about 3 days after the bill is made
  if (out.total) out.payments.push({ date: received ? addDays(received, 3) : null, amount: out.total, via: card ? `כרטיס ${card}` : null, approx: true });
  return out;
}

/**
 * Payslip made with מיכפל (most Israeli accountants' payroll software): what was paid, what was
 * deducted, net; the employer's pension deposits and the vacation / sick days left as extra info.
 * The table's columns are found by the header's words (a number belongs to the header it sits under).
 */
export function parsePayslip(text, { received = null } = {}) {
  const raw = cleanText(text).split('\n');
  const t = raw.join('\n');
  const out = { period: t.match(/תלוש שכר לחודש\s+(\d{1,2}\/\d{4})/)?.[1] || null, items: [], payments: [], info: {}, total: null };
  out.info.employer = t.match(/חברה\s*-\s*\d+\s*:\s*([^\n]+?)\s*$/m)?.[1]?.trim() || null;
  const toks = (l) => [...l.matchAll(/\S+(?: \S+)*/g)].map((m) => ({ text: m[0], start: m.index, end: m.index + m[0].length }));
  const headIdx = raw.findIndex((l) => /תאור התשלום/.test(l) && /הניכוי/.test(l));
  const totIdx = raw.findIndex((l) => /סה"כ תשלומים/.test(l));
  const head = headIdx >= 0 ? toks(raw[headIdx]) : [];
  const col = (name) => head.find((h) => h.text.includes(name))?.end ?? null;
  const cDed = col('הניכוי'); const cPay = col('התשלום');
  const others = ['שווי למס', 'גילום', 'תעריף', 'כמות'].map(col).filter((x) => x !== null);
  const nearest = (end) => [['ded', cDed], ['pay', cPay], ...others.map((x) => ['other', x])]
    .filter(([, x]) => x !== null).sort((a, b) => Math.abs(a[1] - end) - Math.abs(b[1] - end))[0]?.[0];
  const clean = (n) => n.replace(/^\d{3}/, '').trim();
  const earn = []; const ded = [];
  if (headIdx >= 0 && totIdx > headIdx) {
    for (const l of raw.slice(headIdx + 1, totIdx)) {
      const tk = toks(l);
      if (!tk.length || /כל הזכויות שמורות/.test(l)) continue;
      // the deduction: a number under "הניכוי" and the name next to it
      if (isMoney(tk[0].text) && nearest(tk[0].end) === 'ded' && tk[1] && hasHebrew(tk[1].text)) ded.push({ label: clean(tk[1].text), amount: -num(tk[0].text) });
      // the payment: a number under "התשלום", its name is the last column
      const pay = tk.find((x) => isMoney(x.text) && nearest(x.end) === 'pay');
      const name = tk.at(-1);
      if (pay && name && hasHebrew(name.text) && name.start > pay.end) earn.push({ label: clean(name.text), amount: num(pay.text) });
    }
  }
  // voluntary deductions (נכויי רשות): under their own header, in the deduction column
  const volIdx = raw.findIndex((l, i) => i > totIdx && /נכויי רשות/.test(l) && /הניכוי/.test(l));
  if (volIdx >= 0 && cDed !== null) {
    for (const l of raw.slice(volIdx + 1)) {
      const tk = toks(l);
      if (tk.length >= 2 && isMoney(tk[0].text) && Math.abs(tk[0].end - cDed) <= 6 && hasHebrew(tk[1].text) && !/נכויי רשות|לתשלום/.test(tk[1].text)) ded.push({ label: clean(tk[1].text), amount: -num(tk[0].text) });
    }
  }
  const gross = totIdx >= 0 ? toks(raw[totIdx]).find((x, i) => i > 0 && isMoney(x.text) && nearest(x.end) === 'pay') : null;
  const net = num(t.match(/([\d,.]+)\s+לתשלום\s*$/m)?.[1] ?? t.match(/([\d,.]+)\s+שכר נטו/)?.[1]);
  out.items = [...earn.map((i) => ({ ...i, kind: 'earn', detail: null })), ...ded.map((i) => ({ ...i, kind: 'deduct', detail: null }))];
  out.info.gross = gross ? num(gross.text) : r2(earn.reduce((a, i) => a + i.amount, 0));
  out.total = Number.isFinite(net) ? net : null;
  const val = (re) => { const m = t.match(re); return m ? num(m[1]) : null; };
  const emp = [['פנסיה', val(/([\d,.]+)\s+גמל מעסיק/)], ['פיצויים', val(/([\d,.]+)\s+לפיצ/)], ['קרן השתלמות', val(/([\d,.]+)\s+קרה"ש מעסיק/)]].filter(([, v]) => v);
  if (emp.length) out.info.employer_deposits = emp.map(([k, v]) => ({ label: k, amount: v }));
  const left = [...t.matchAll(/([\d.]+)\s+יתרה חדשה/g)].map((m) => num(m[1]));
  if (left.length >= 2) out.info.days = `יתרת ימי חופשה ${left[0]} · ימי מחלה ${left[1]}`;
  const workDays = val(/([\d.]+)\s+ימי עבודה/);
  if (workDays) out.info.work_days = workDays;
  // the net salary comes into the bank around the day the slip is sent
  if (out.total) out.payments.push({ date: received, amount: out.total, via: 'משכורת', income: true, approx: true });
  return out;
}

/** Which format an email is, by its sender and subject (null = not a bill we read) */
export function formatOf(from, subject = '') {
  const a = String(from || '').toLowerCase();
  if (/tak\.co\.il$/.test(a) && /חיוב/.test(subject)) return 'taktzivit';
  if (/eprsys\.co\.il$/.test(a) && /שובר/.test(subject)) return 'epr';
  if (/amisragas\.co\.il$/.test(a) && /חשבון חשמל/.test(subject)) return 'amisragas';
  if (/תלוש/.test(subject) && !/^(re|השב|תשובה)\s*:/i.test(subject.trim())) return 'payslip';
  return null;
}
const DEFAULT_NAMES = { taktzivit: 'ועד מקומי', epr: 'מועצה', amisragas: 'חשמל – אמישראגז', payslip: 'תלוש שכר' };
export const ICONS = { taktzivit: '🏘️', epr: '🏛️', amisragas: '⚡', payslip: '💼' };
/** the sender's own name ("ועד מקומי צופים", "מחלקת הגביה מועצה אזורית שומרון" → "מועצה אזורית שומרון") */
export function sourceName(format, displayName) {
  const n = String(displayName || '').replace(/^מחלקת ה?גבי[יה]+\s*/, '').trim();
  if (format === 'amisragas' || format === 'payslip') return DEFAULT_NAMES[format];
  return n && hasHebrew(n) ? n : DEFAULT_NAMES[format];
}

export function parseBill(format, text, opts = {}) {
  if (format === 'taktzivit') return parseTaktzivit(text);
  if (format === 'epr') return parseEpr(text);
  if (format === 'amisragas') return parseAmisragas(text, opts);
  if (format === 'payslip') return parsePayslip(text, opts);
  return null;
}

async function pdfText(file) {
  const { stdout } = await run('pdftotext', ['-layout', '-enc', 'UTF-8', file, '-'], { maxBuffer: 8 * 1024 * 1024 });
  return stdout;
}
/** each page as a PNG next to the PDF (phones can't show a PDF inside the app) */
async function pdfPages(file, base) {
  const dir = path.dirname(base);
  const pre = path.basename(base);
  for (const f of await fs.readdir(dir)) if (new RegExp(`^${pre}-p?\\d+\\.png$`).test(f)) await fs.rm(path.join(dir, f), { force: true });
  await run('pdftoppm', ['-png', '-scale-to', '1240', file, base], { maxBuffer: 8 * 1024 * 1024 });
  const pngs = (await fs.readdir(dir)).filter((f) => new RegExp(`^${pre}-\\d+\\.png$`).test(f)).sort((a, b) => Number(a.match(/-(\d+)\.png$/)[1]) - Number(b.match(/-(\d+)\.png$/)[1]));
  // pdftoppm pads the page number by the page count ("-01"); name them "<id>-1.png", "<id>-2.png"…
  let n = 0;
  for (const f of pngs) await fs.rename(path.join(dir, f), path.join(dir, `${pre}-p${++n}.png`));
  return n;
}
/** deletes a bill's files; with keepRow its row stays (empty), so the same mail isn't read again */
async function removeBillFiles(pool, id, { keepRow = false } = {}) {
  for (const f of await fs.readdir(BILLS_DIR).catch(() => [])) if (new RegExp(`^${Number(id)}(-p\\d+\\.png|\\.pdf)$`).test(f)) await fs.rm(path.join(BILLS_DIR, f), { force: true });
  if (keepRow) await pool.query(`UPDATE bills SET format='duplicate', payments='[]', pages=0 WHERE id=$1`, [id]);
  else await pool.query('DELETE FROM bills WHERE id=$1', [id]);
}
export const pdfFile = (id) => path.join(BILLS_DIR, `${Number(id)}.pdf`);
export const pageFile = (id, n) => path.join(BILLS_DIR, `${Number(id)}-p${Number(n)}.png`);

// ---- the Gmail login (saved encrypted, like the bank logins) ---------------------------------

export async function getLogin(pool) {
  const r = (await pool.query(`SELECT value FROM app_meta WHERE key='bills_gmail'`)).rows[0];
  if (r) { try { return decrypt(r.value); } catch { return null; } }
  if (process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD) return { user: process.env.GMAIL_USER, pass: process.env.GMAIL_APP_PASSWORD };
  return null;
}
export async function saveLogin(pool, { user, pass }) {
  await pool.query(`INSERT INTO app_meta (key, value) VALUES ('bills_gmail', $1) ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value`, [encrypt({ user, pass })]);
}
export async function removeLogin(pool) {
  await pool.query(`DELETE FROM app_meta WHERE key IN ('bills_gmail', 'bills_last_fetch', 'bills_last_error', 'bills_scan_version')`);
}
async function setMeta(pool, key, value) {
  await pool.query(`INSERT INTO app_meta (key, value) VALUES ($1, $2) ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value`, [key, value]);
}

async function connect({ user, pass }) {
  const { ImapFlow } = await import('imapflow');
  const client = new ImapFlow({ host: 'imap.gmail.com', port: 993, secure: true, auth: { user, pass: String(pass).replace(/\s+/g, '') }, logger: false });
  try { await client.connect(); } catch (e) {
    const msg = /auth|credential|invalid/i.test(`${e.message} ${e.responseText || ''}`) ? 'Gmail לא קיבל את הכתובת או את סיסמת האפליקציה' : `אין חיבור ל-Gmail: ${e.message}`;
    throw Object.assign(new Error(msg), { status: 400 });
  }
  return client;
}
/** checks the login before it is saved */
export async function testLogin(login) {
  const c = await connect(login);
  await c.logout().catch(() => {});
}

let fetching = null;
/** New bills from Gmail → saved, read and linked. One run at a time. */
export function fetchBills(pool, opts = {}) {
  if (!fetching) fetching = doFetch(pool, opts).finally(() => { fetching = null; });
  return fetching;
}

async function doFetch(pool, { log = () => {} } = {}) {
  const login = await getLogin(pool);
  if (!login) return { configured: false };
  const meta = Object.fromEntries((await pool.query(`SELECT key, value FROM app_meta WHERE key IN ('bills_last_fetch', 'bills_scan_version')`)).rows.map((r) => [r.key, r.value]));
  const last = meta.bills_scan_version === SCAN_VERSION ? meta.bills_last_fetch : null;
  const days = last ? Math.max(3, Math.ceil((Date.now() - new Date(last).getTime()) / 864e5) + 3) : FIRST_FETCH_DAYS;
  const started = new Date().toISOString();
  let client;
  let added = 0;
  try {
    client = await connect(login);
    const boxes = await client.list();
    const all = boxes.find((b) => b.specialUse === '\\All')?.path || 'INBOX';
    const lock = await client.getMailboxLock(all);
    try {
      const uids = await client.search({ gmraw: `(from:(tak.co.il OR eprsys.co.il OR amisragas.co.il) OR subject:תלוש) has:attachment newer_than:${days}d` }, { uid: true }) || [];
      log(`📄 bills: ${uids.length} mails to check`);
      for (const uid of uids) {
        const msg = await client.fetchOne(uid, { envelope: true, emailId: true }, { uid: true });
        if (!msg) continue;
        const id = msg.emailId || msg.envelope?.messageId;
        if (!id || (await pool.query('SELECT 1 FROM bills WHERE message_id=$1', [id])).rowCount) continue;
        const from = msg.envelope?.from?.[0] || {};
        const format = formatOf(from.address, msg.envelope?.subject || '');
        if (!format) continue;
        const full = await client.fetchOne(uid, { source: true }, { uid: true });
        try {
          if (await saveBill(pool, { id, format, from, subject: msg.envelope?.subject || '', date: msg.envelope?.date, source: full.source })) added += 1;
        } catch (e) { log(`📄 bill ${id}: ${e.message}`); }
      }
    } finally { lock.release(); }
    await setMeta(pool, 'bills_last_fetch', started);
    await setMeta(pool, 'bills_scan_version', SCAN_VERSION);
    await pool.query(`DELETE FROM app_meta WHERE key='bills_last_error'`);
  } catch (e) {
    await setMeta(pool, 'bills_last_error', JSON.stringify({ at: started, message: e.message }));
    throw e;
  } finally {
    await client?.logout().catch(() => {});
  }
  const linked = await linkBills(pool);
  return { configured: true, added, linked };
}

async function saveBill(pool, { id, format, from, subject, date, source }) {
  const { simpleParser } = await import('mailparser');
  const mail = await simpleParser(source);
  const pdf = (mail.attachments || []).find((a) => a.contentType === 'application/pdf' || /\.pdf$/i.test(a.filename || ''));
  if (!pdf) return false;
  const received = new Date(date || mail.date || Date.now());
  const ins = await pool.query(
    `INSERT INTO bills (message_id, format, source, received_at, subject, filename)
     VALUES ($1, $2, $3, $4, $5, $6) ON CONFLICT (message_id) DO NOTHING RETURNING id`,
    [id, format, sourceName(format, from.name), received, subject.slice(0, 200), (pdf.filename || 'bill.pdf').slice(0, 120)]);
  if (!ins.rowCount) return false;
  const billId = ins.rows[0].id;
  await fs.mkdir(BILLS_DIR, { recursive: true });
  await fs.writeFile(pdfFile(billId), pdf.content, { mode: 0o600 });
  await readBill(pool, billId);
  return true;
}

/** (Re)reads a saved bill's PDF: text → lines, total, payments; pages → images */
export async function readBill(pool, billId) {
  const b = (await pool.query('SELECT * FROM bills WHERE id=$1', [billId])).rows[0];
  if (!b) return null;
  const received = new Date(b.received_at).toLocaleDateString('sv-SE', { timeZone: 'Asia/Jerusalem' });
  let parsed = { period: null, items: [], payments: [], info: {}, total: null };
  try { parsed = parseBill(b.format, await pdfText(pdfFile(billId)), { received }) || parsed; } catch (e) { parsed.info.error = e.message; }
  let pages = 0;
  try { pages = await pdfPages(pdfFile(billId), path.join(BILLS_DIR, String(billId))); } catch (e) { parsed.info.pages_error = e.message; }
  // the lines should add up to the total – if not, the app says the reading may be partial
  const sum = parsed.items.reduce((a, i) => a + (Number(i.amount) || 0), 0);
  if (parsed.total !== null && parsed.items.length && Math.abs(sum - parsed.total) > 1) parsed.info.partial = true;
  if (parsed.total === null) parsed.info.unread = true;
  // payments without a date: the day the mail came
  const payments = parsed.payments.map((p) => ({ ...p, date: p.date || received, tx_id: null }));
  const source = b.format === 'payslip' && parsed.info.employer ? `תלוש שכר · ${parsed.info.employer}` : b.source;
  await pool.query(
    `UPDATE bills SET period=$2, total=$3, items=$4, info=$5, payments=$6, pages=$7, source=$8 WHERE id=$1`,
    [billId, parsed.period, parsed.total, JSON.stringify(parsed.items), JSON.stringify(parsed.info), JSON.stringify(payments), pages, source]);
  // the same bill sent twice (forwarded, sent again): keep the first one
  if (parsed.period && parsed.total !== null) {
    const dup = await pool.query(`SELECT id FROM bills WHERE id <> $1 AND format=$2 AND source=$3 AND period=$4 AND total=$5 LIMIT 1`, [billId, b.format, source, parsed.period, parsed.total]);
    if (dup.rowCount) await removeBillFiles(pool, billId, { keepRow: true });
  }
  return parsed;
}

// ---- linking each payment to its charge ----------------------------------------------------

/**
 * A payment is linked to the charge of (about) the same amount, closest to its date: from 10 days
 * before to 25 days after (a card line can be dated by the purchase, a bank line a day or two late).
 * Bank lines that are a whole card bill don't count. A charge already linked to another payment is skipped.
 */
export async function linkBills(pool) {
  const bills = (await pool.query(`SELECT id, payments FROM bills WHERE jsonb_array_length(payments) > 0 ORDER BY received_at`)).rows;
  const used = new Set();
  const ids = bills.flatMap((b) => b.payments.map((p) => p.tx_id).filter(Boolean));
  const alive = new Set(ids.length ? (await pool.query('SELECT id FROM transactions WHERE id = ANY($1::bigint[])', [ids])).rows.map((r) => String(r.id)) : []);
  let linked = 0;
  // keep links to charges that still exist (a pending line can be replaced by its final one)
  for (const b of bills) for (const p of b.payments) { if (p.tx_id && alive.has(String(p.tx_id))) used.add(String(p.tx_id)); else p.tx_id = null; }
  for (const b of bills) {
    let changed = false;
    for (const p of b.payments) {
      if (p.tx_id || !p.amount || !p.date) continue;
      const tol = Math.max(1, Math.abs(p.amount) * 0.005);
      const { rows } = await pool.query(
        `SELECT id FROM transactions
          WHERE (CASE WHEN $5 THEN charged_amount > 0 ELSE charged_amount < 0 END) AND abs(abs(charged_amount) - $1) <= $2
            AND COALESCE(exclude_reason, '') <> 'card_settlement'
            AND txn_date BETWEEN ($3::date - $6::int) AND ($3::date + $7::int)
            AND NOT (id = ANY($4::bigint[]))
          ORDER BY abs(extract(epoch FROM (txn_date - $3::date::timestamptz))), status = 'completed' DESC
          LIMIT 1`, [Math.abs(p.amount), tol, p.date, [...used], Boolean(p.income), p.income ? 15 : 10, p.income ? 15 : 25]);
      if (rows[0]) { p.tx_id = Number(rows[0].id); used.add(String(rows[0].id)); linked += 1; }
      changed = true;
    }
    await pool.query('UPDATE bills SET payments=$2 WHERE id=$1', [b.id, JSON.stringify(b.payments)]);
    void changed;
  }
  return linked;
}

/** what the app shows: the bill with which payment a charge is */
export function billView(b, txId = null) {
  const idx = txId ? b.payments.findIndex((p) => String(p.tx_id) === String(txId)) : -1;
  return {
    id: b.id, format: b.format, icon: ICONS[b.format] || '📄', source: b.source, received_at: b.received_at, subject: b.subject,
    period: b.period, total: b.total, items: b.items, info: b.info, payments: b.payments, pages: b.pages,
    payment_index: idx >= 0 ? idx + 1 : null, payment_count: b.payments.length, this_amount: idx >= 0 ? b.payments[idx].amount : null,
  };
}

export async function billsOfTx(pool, txId) {
  const { rows } = await pool.query(`SELECT * FROM bills WHERE payments @> $1::jsonb ORDER BY received_at DESC`, [JSON.stringify([{ tx_id: Number(txId) }])]);
  return rows.map((b) => billView(b, txId));
}

export async function billsStatus(pool) {
  const login = await getLogin(pool);
  const meta = Object.fromEntries((await pool.query(`SELECT key, value FROM app_meta WHERE key IN ('bills_last_fetch', 'bills_last_error')`)).rows.map((r) => [r.key, r.value]));
  const { rows } = await pool.query(`SELECT * FROM bills WHERE format <> 'duplicate' ORDER BY received_at DESC LIMIT 60`);
  let error = null;
  try { error = meta.bills_last_error ? JSON.parse(meta.bills_last_error) : null; } catch { /* old value */ }
  return {
    configured: Boolean(login), user: login?.user || null, from_env: Boolean(login) && !(await pool.query(`SELECT 1 FROM app_meta WHERE key='bills_gmail'`)).rowCount,
    last_fetch: meta.bills_last_fetch || null, error, bills: rows.map((b) => billView(b)),
  };
}
