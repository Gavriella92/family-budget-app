// Goes over every deposit Clal lists for a person – month by month – and points at what looks off:
// a month with no deposit, a month with less than usual, a part missing (employee / employer / severance),
// a different split than usual, or a deposit that came late (two in one month after an empty one).
// Reads only what the app already saved (savings_snapshots.raw) – no new login.

const num = (v) => { if (v === null || v === undefined || v === '') return null; const x = Number(String(v).replace(/[^\d.-]/g, '')); return Number.isFinite(x) ? x : null; };
const z = (v) => num(v) || 0;
const median = (a) => { const v = a.filter((x) => x !== null && Number.isFinite(x)).sort((x, y) => x - y); if (!v.length) return null; const m = Math.floor(v.length / 2); return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2; };
const ym = (y, m) => `${y}-${String(m).padStart(2, '0')}`;
const nextYm = (k) => { let [y, m] = k.split('-').map(Number); m++; if (m > 12) { m = 1; y++; } return ym(y, m); };
export const heMonth = (k) => { const [y, m] = k.split('-'); return `${Number(m)}/${y}`; };

/** "03/2019", "3/2019", "01/03/19", "2019-03-15" → "2019-03" */
function monthOf(v) {
  const s = String(v || '').trim();
  let m = s.match(/^(\d{4})-(\d{2})/); if (m) return ym(m[1], Number(m[2]));
  m = s.match(/^(\d{1,2})\/(\d{4})$/); if (m) return ym(m[2], Number(m[1]));
  m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/); if (m) return ym(m[3].length === 2 ? `20${m[3]}` : m[3], Number(m[2]));
  return null;
}
const pick = (o, re, not) => Object.entries(o || {}).find(([k, v]) => re.test(k) && !(not && not.test(k)) && v !== null && v !== '' && typeof v !== 'object');

/** A pension page → [{ month, employee, employer, comp, total, salary, paidOn, employer_name }] */
function pensionRows(p) {
  const out = [];
  for (const g of p?.NDepositingList || []) {
    const total = num(g.Total) || 0;
    let rows = (g.TransactionsData?.DepositingPerMonthList || []).filter((r) => r && /\d{1,2}\/\d{4}/.test(String(r.SalaryDate || '')));
    const s = rows.reduce((a, r) => a + z(r.Total), 0);
    if (Math.abs(s - total) > 1 && Math.abs(s - 2 * total) < 1) { // a total row at the end
      const top = rows.filter((r) => Math.abs(z(r.Total) - total) < 1).find((r) => num(r.TigmulimAmit) === null) || rows.at(-1);
      rows = rows.filter((r) => r !== top);
    }
    for (const r of rows) {
      const sal = pick(r, /salary|maskoret|sachar|wage/i, /date|month|year/i);
      const paid = pick(r, /date/i, /salary/i);
      const who = pick(r, /employer.*name|maasik.*name|mavid|company/i);
      out.push({
        month: monthOf(r.SalaryDate), employee: z(r.TigmulimAmit), employer: z(r.TigmulimMaasik), comp: z(r.Compensation),
        total: z(r.Total), salary: sal ? num(sal[1]) : null, paidOn: paid ? String(paid[1]).slice(0, 10) : null, who: who ? String(who[1]).trim() : null,
      });
    }
  }
  return out.filter((r) => r.month);
}

/** A study / provident fund page → the deposit rows (by the month they came in, or the salary month when Clal gives it) */
function fundRows(f) {
  const out = []; const other = new Map(); const transfers = [];
  for (const g of f?.TransactionsTab?.TransactionsList || []) {
    for (const r of g.TransactionsData?.GetFundTransPerYearList || []) {
      if (!r || typeof r !== 'object') continue;
      const d = String(r.TransactionDescription || '').trim();
      if (/^(total|סה"?כ)$/i.test(d)) continue;
      if (!/הפקדה/.test(d)) {
        other.set(d, (other.get(d) || 0) + 1);
        // money that came from / went to another fund (not a move between tracks): when, how much, for which month
        if (/העברה/.test(d) && !/מסלול/.test(d)) {
          const sm = pick(r, /salary|month|chodesh|period/i, /sum|amount/i);
          transfers.push({ date: String(r.TransactionDate || '').trim().slice(0, 10), fund: d, sum: z(r.TotalSum), month: monthOf(sm?.[1]),
            employee: z(r.TotalSumEmployee) + z(r.TotalSumSelfEmployed), employer: z(r.TotalSumEmployer) });
        }
        continue;
      }
      const sm = pick(r, /salary|month|chodesh|period/i, /sum|amount/i);
      const paid = String(r.TransactionDate || '').trim();
      const sal = pick(r, /salary|maskoret|sachar|wage/i, /date|month|year|period/i);
      out.push({
        month: monthOf(sm?.[1]) || monthOf(paid), bySalary: !!monthOf(sm?.[1]),
        employee: z(r.TotalSumEmployee) + z(r.TotalSumSelfEmployed), employer: z(r.TotalSumEmployer), comp: z(r.TotalSumCompensation),
        total: z(r.TotalSum), salary: sal ? num(sal[1]) : null, paidOn: paid.slice(0, 10) || null, who: null,
      });
    }
  }
  return { rows: out.filter((r) => r.month), other: [...other.entries()], transfers };
}

/**
 * One product's rows → { months: [...], issues: [{ month, what }], typical }
 * from: the first month to check ("2016-01") – earlier rows are left out.
 */
export function auditRows(rows, { from = '2016-01', to = null, kind = 'pension' } = {}) {
  const byM = new Map();
  for (const r of rows) {
    if (r.month < from) continue;
    const m = byM.get(r.month) || { month: r.month, employee: 0, employer: 0, comp: 0, total: 0, n: 0, salary: null, paidOn: [], who: new Set() };
    m.employee += r.employee; m.employer += r.employer; m.comp += r.comp; m.total += r.total; m.n++;
    if (r.salary) m.salary = (m.salary || 0) + r.salary;
    if (r.paidOn) m.paidOn.push(r.paidOn);
    if (r.who) m.who.add(r.who);
    byM.set(r.month, m);
  }
  if (!byM.size) return { months: [], issues: [], typical: null };
  const keys = [...byM.keys()].sort();
  const last = to && to > keys.at(-1) ? to : keys.at(-1);
  const months = [];
  for (let k = keys[0]; k <= last; k = nextYm(k)) months.push(byM.get(k) || { month: k, employee: 0, employer: 0, comp: 0, total: 0, n: 0, salary: null, paidOn: [], who: new Set() });

  const issues = [];
  const say = (month, what, level = 'warn') => issues.push({ month, what, level });
  const ils = (x) => `₪${Math.round(x).toLocaleString('en-US')}`;
  // the usual split – of the employer and severance against the employee's part
  const live = months.filter((m) => m.total > 0 && m.employee > 0);
  const rEr = median(live.map((m) => m.employer / m.employee));
  const rComp = median(live.map((m) => m.comp / m.employee));
  const rSal = median(live.filter((m) => m.salary).map((m) => (m.employee / m.salary) * 100));
  const typical = { employerPerEmployee: rEr, compPerEmployee: rComp, employeePctOfSalary: rSal, months: live.length };

  months.forEach((m, i) => {
    const prev = months[i - 1]; const next = months[i + 1];
    // the usual size: the median of the 6 months around (not this one)
    const around = months.slice(Math.max(0, i - 6), i).concat(months.slice(i + 1, i + 4)).filter((x) => x.total > 0).map((x) => x.total / Math.max(1, x.n));
    const usual = median(around);
    if (m.total <= 0) {
      if (next && next.n >= 2) say(m.month, `אין הפקדה – ובחודש שאחריו (${heMonth(next.month)}) הגיעו ${next.n} הפקדות: כנראה הפקדה מאוחרת, לא חסרה`, 'info');
      else say(m.month, 'אין הפקדה בכלל בחודש הזה');
      return;
    }
    if (m.n >= 2 && !(prev && prev.total <= 0)) say(m.month, `${m.n} הפקדות באותו חודש (סה"כ ${ils(m.total)}) – אולי השלמה של חודש קודם או החזר`, 'info');
    if (usual && m.n === 1 && m.total < usual * 0.75) say(m.month, `נמוך מהרגיל: ${ils(m.total)} מול ${ils(usual)} בדרך כלל (${Math.round((1 - m.total / usual) * 100)}% פחות)`);
    if (m.employee <= 0) say(m.month, 'אין הפקדת עובד (רק מעסיק)');
    if (m.employer <= 0) say(m.month, 'אין הפקדת מעסיק');
    if (kind === 'pension' && rComp && rComp > 0.2 && m.comp <= 0 && m.employer > 0) say(m.month, 'אין הפקדת פיצויים (בדרך כלל יש)');
    if (m.employee > 0 && rEr && m.employer > 0) {
      const r = m.employer / m.employee;
      if (Math.abs(r - rEr) / rEr > 0.12) say(m.month, `חלוקה שונה מהרגיל: המעסיק הפקיד ${r.toFixed(2)} על כל ₪1 שלך, בדרך כלל ${rEr.toFixed(2)}`);
    }
    if (kind === 'pension' && m.employee > 0 && rComp && rComp > 0.2 && m.comp > 0) {
      const r = m.comp / m.employee;
      if (Math.abs(r - rComp) / rComp > 0.15) say(m.month, `פיצויים שונים מהרגיל: ${r.toFixed(2)} על כל ₪1 שלך, בדרך כלל ${rComp.toFixed(2)}`);
    }
    if (m.salary && rSal) {
      const r = (m.employee / m.salary) * 100;
      if (Math.abs(r - rSal) > 0.4) say(m.month, `ההפקדה שלך ${r.toFixed(1)}% מהשכר המדווח, בדרך כלל ${rSal.toFixed(1)}%`);
    }
  });
  return { months, issues, typical };
}

/** Everything for one person's latest snapshot → [{ name, kind, from, to, months, issues, typical, other, transfers }] */
export function auditSnapshot(raw, opts = {}) {
  const out = [];
  for (const p of raw?.pensions || []) {
    const rows = pensionRows(p);
    const name = p?.PolicyDetails?.FundName || p?.PolicyDetails?.PolicyName || 'פנסיה';
    const a = auditRows(rows, { ...opts, kind: 'pension' });
    const transfers = (p?.TransactionFromAnotherFunds || []).map((t) => ({ date: String(t.TransDate || '').slice(0, 10), fund: String(t.FundName || '').trim(), sum: z(t.Sum) }));
    out.push({ name, kind: 'pension', first: rows.map((r) => r.month).sort()[0] || null, ...a, transfers, other: [], fields: Object.keys(p?.NDepositingList?.[0]?.TransactionsData?.DepositingPerMonthList?.[0] || {}) });
  }
  for (const f of raw?.funds || []) {
    const { rows, other, transfers } = fundRows(f);
    const name = f?.FundDetails?.FundName || f?.FundName || 'קרן';
    const a = auditRows(rows, { ...opts, kind: 'fund' });
    const ex = f?.TransactionsTab?.TransactionsList?.[0]?.TransactionsData?.GetFundTransPerYearList?.[0];
    out.push({ name, kind: 'fund', first: rows.map((r) => r.month).sort()[0] || null, bySalary: rows.some((r) => r.bySalary), ...a, transfers, other, fields: Object.keys(ex || {}) });
  }
  return out;
}
