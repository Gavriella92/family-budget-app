// What Clal tells about moving between tracks – from the saved updates, no new login.
// Shows: the "between tracks" rows of each study / provident fund (date, what Clal calls it, sum),
// and every field in Clal's answers whose name speaks of tracks / history / changes (path, one example).
// Usage on the server:  cd ~/family-budget && sudo docker compose exec -T sync node src/cli/clal-tracks.js
import { createPool } from '../db.js';

const pool = createPool();
const { rows } = await pool.query(`SELECT DISTINCT ON (s.login_id) s.login_id, l.label, s.taken_at, s.raw
  FROM savings_snapshots s JOIN savings_logins l ON l.id = s.login_id ORDER BY s.login_id, s.taken_at DESC`);
const short = (v) => (typeof v === 'string' ? v.trim().slice(0, 60) : v);
const ID_LIKE = /^\d{8,9}$/; // never print what looks like an ID number

for (const r of rows) {
  console.log(`\n===== ${r.label} (עדכון ${new Date(r.taken_at).toLocaleString('he-IL', { timeZone: 'Asia/Jerusalem' })}) =====`);
  // 1) study / provident funds: rows about tracks in the transactions list
  (r.raw?.funds || []).forEach((f, i) => {
    const moves = [];
    for (const g of f?.TransactionsTab?.TransactionsList || []) {
      for (const t of g?.TransactionsData?.GetFundTransPerYearList || []) {
        if (/מסלול/.test(String(t?.TransactionDescription || ''))) moves.push(`${t.TransactionDate} | ${String(t.TransactionDescription).trim()} | ${t.TotalSum} | מסלול בשורה: ${String(t.Maslul || '').trim() || '—'}`);
      }
    }
    console.log(`קרן ${i + 1} (יתרה ${f?.TransactionsTab?.BalanceSum ?? '?'}): ${moves.length ? '' : 'אין שורות מעבר מסלול'}`);
    for (const m of moves) console.log(`   ${m}`);
    // the tracks list of the fund (what it is in now, maybe with dates / shares)
    for (const ml of f?.MaslulimTab?.Maslulim || []) {
      const plain = Object.entries(ml || {}).filter(([, v]) => v !== null && typeof v !== 'object' && String(v).trim() !== '' && !ID_LIKE.test(String(v).trim()));
      console.log(`   מסלול נוכחי: ${plain.map(([k, v]) => `${k}=${short(v)}`).join(' · ')}`);
    }
    // every distinct track name on its transactions, with the first and last date it shows
    const names = new Map();
    for (const g of f?.TransactionsTab?.TransactionsList || []) {
      for (const t of g?.TransactionsData?.GetFundTransPerYearList || []) {
        const nm = String(t?.Maslul || '').trim();
        if (!nm) continue;
        const d = String(t.TransactionDate || '');
        const x = names.get(nm) || { n: 0, dates: [] };
        x.n += 1; x.dates.push(d); names.set(nm, x);
      }
    }
    for (const [nm, x] of names) console.log(`   בתנועות: "${nm}" – ${x.n} שורות (${x.dates.slice(0, 2).join(', ')}${x.n > 2 ? ' …' : ''})`);
  });
  // 2) every field about tracks / history / changes, anywhere in the answers
  const seen = new Map();
  const walk = (v, p) => {
    if (Array.isArray(v)) { v.forEach((x) => walk(x, `${p}[]`)); return; }
    if (!v || typeof v !== 'object') return;
    for (const [k, x] of Object.entries(v)) {
      const path = `${p}.${k}`;
      if (/track|maslul|masl|histor|change|shinui|invest/i.test(k) && x !== null && typeof x !== 'object') {
        const val = String(short(x));
        if (!ID_LIKE.test(val) && !seen.has(path)) seen.set(path, val);
      }
      if (x && typeof x === 'object') walk(x, path);
    }
  };
  walk(r.raw, '');
  console.log('שדות שקשורים למסלולים / היסטוריה:');
  for (const [k, v] of seen) console.log(`   ${k} = ${v}`);
}
await pool.end();
