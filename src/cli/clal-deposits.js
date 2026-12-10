// Reads what probe-clal saved (data/probe-clal/answers.json) – no new login – and shows, per product,
// how Clal keeps the deposits: the shape of the answers (each field once, with an example) and the sums
// they give (deposits by group, their dates, transfers in), next to the balance.
// Usage on the server:  cd ~/family-budget && sudo docker compose run --rm sync node src/cli/clal-deposits.js
import fs from 'node:fs';
import path from 'node:path';

const FILE = path.join(process.env.DATA_DIR || '/app/data', 'probe-clal', 'answers.json');
let seen;
try { seen = JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch { console.log(`לא נמצא ${FILE} – צריך להריץ קודם את probe-clal`); process.exit(1); }

const num = (v) => { const x = Number(String(v ?? '').replace(/[^\d.-]/g, '')); return Number.isFinite(x) ? x : 0; };
const ils = (x) => `₪${Math.round(x).toLocaleString('en-US')}`;
const short = (v) => (typeof v === 'string' ? v.trim().slice(0, 28) : v);

/** Each path once (array indices as []), with the number of items and one example of its plain fields */
function shape(v, p = '', out = new Map()) {
  if (Array.isArray(v)) {
    const k = `${p}[]`;
    if (!out.has(k)) out.set(k, { n: v.length, ex: null });
    else out.get(k).n = Math.max(out.get(k).n, v.length);
    for (const x of v) shape(x, k, out);
  } else if (v && typeof v === 'object') {
    const plain = Object.entries(v).filter(([, x]) => x !== null && typeof x !== 'object' && String(x).trim() !== '');
    const k = p || '.';
    if (plain.length && !out.get(k)?.ex) out.set(k, { ...(out.get(k) || {}), ex: Object.fromEntries(plain.slice(0, 8).map(([a, b]) => [a, short(b)])) });
    for (const [kk, x] of Object.entries(v)) if (x && typeof x === 'object') shape(x, `${p}.${kk}`, out);
  }
  return out;
}

const want = seen.filter((s) => /GetFundationsData|GetPensionPolicy|Depos|Dispersal|Transaction/i.test(s.path) && s.body && typeof s.body === 'object');
console.log(`${want.length} תשובות עם הפקדות\n`);
let i = 0;
for (const s of want) {
  i++;
  try { show(s, i); } catch (e) { console.log(`  (לא הצלחתי לקרוא את התשובה הזו: ${e.message})\n`); }
}
function show(s, i) {
  const b = s.body;
  const name = b.FundDetails?.FundName || b.PolicyDetails?.FundName || b.FundName || '';
  const bal = num(b.TransactionsTab?.BalanceSum ?? b.Proceeds?.Total ?? b.PolicyDetails?.BalanceTotal);
  console.log(`══ ${i}. ${s.path.split('/').pop()} – ${name} – יתרה ${ils(bal)}`);

  // the shape, only the parts about money in / out
  for (const [k, v] of shape(b)) {
    if (!/Trans|Depos|Proceed|Balance|Period|Mukeret|Yield|Dmei|Past/i.test(k)) continue;
    console.log(`  ${k}${v.n !== undefined ? ` (${v.n})` : ''}${v.ex ? ` ${JSON.stringify(v.ex)}` : ''}`);
  }

  // study / provident funds: per group of TransactionsList, its rows (monthly deposits)
  (b.TransactionsTab?.TransactionsList || []).forEach((g, gi) => {
    const list = g.TransactionsData?.GetFundTransPerYearList || g.GetFundTransPerYearList || [];
    const rows = (Array.isArray(list) ? list : []).filter((r) => r && typeof r === 'object');
    const kinds = [...new Set(rows.map((r) => String(r.TransactionDescription || '').trim()).filter(Boolean))];
    const sum = (f) => rows.reduce((a, r) => a + num(r[f]), 0);
    const dates = rows.map((r) => r.TransactionDate).filter(Boolean);
    console.log(`  ▸ ${g.Year || `קבוצה ${gi}`}: Sum=${ils(num(g.Sum))} · ${rows.length} שורות (${kinds.join(', ')}) ${dates.at(-1) || ''}–${dates[0] || ''} · עובד ${ils(sum('TotalSumEmployee'))} מעביד ${ils(sum('TotalSumEmployer'))} פיצויים ${ils(sum('TotalSumCompensation'))} עצמאי ${ils(sum('TotalSumSelfEmployed'))} סה"כ ${ils(sum('TotalSum'))}`);
  });
  for (const y of b.DeposMonthlyBalance?.DeposMonthlyList || []) {
    console.log(`  ▸ ${String(y.Title || '').trim()}: עובד ${ils(num(y.Member))} מעביד ${ils(num(y.Employer))} פיצויים ${ils(num(y.Compensation))} סה"כ ${ils(num(y.Total))}`);
  }
  // pension: deposits per month, by group of NDepositingList
  (b.NDepositingList || []).forEach((g, gi) => {
    const rows = g.TransactionsData?.DepositingPerMonthList || [];
    const sum = rows.reduce((a, r) => a + num(r.Total), 0);
    console.log(`  ▸ הפקדות ${gi}: Total=${ils(num(g.Total))} · ${rows.length} חודשים ${rows[0]?.SalaryDate?.trim() || ''}–${rows.at(-1)?.SalaryDate?.trim() || ''} · סכום השורות ${ils(sum)}`);
  });
  const moved = (b.TransactionFromAnotherFunds || []).reduce((a, t) => a + num(t.Sum), 0);
  if (moved) console.log(`  ▸ העברות מקופות אחרות: ${ils(moved)} (${(b.TransactionFromAnotherFunds || []).length})`);
  console.log('');
}
process.exit(0);
