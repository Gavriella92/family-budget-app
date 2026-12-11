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
        if (/מסלול/.test(String(t?.TransactionDescription || ''))) moves.push(`${t.TransactionDate} | ${String(t.TransactionDescription).trim()} | ${t.TotalSum}`);
      }
    }
    console.log(`קרן ${i + 1} (יתרה ${f?.TransactionsTab?.BalanceSum ?? '?'}): ${moves.length ? '' : 'אין שורות מעבר מסלול'}`);
    for (const m of moves) console.log(`   ${m}`);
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
