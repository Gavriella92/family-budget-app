// Every deposit Clal lists for a person, month by month since a start month – and what looks off.
// Reads what the app already saved (no new login). Prints no ID numbers.
// Usage on the server:
//   cd ~/family-budget && sudo docker compose exec -T sync node src/cli/deposits-audit.js שחר 2016-01
//   add --all to see every month
import { createPool } from '../db.js';
import { auditSnapshot, heMonth } from '../depositsAudit.js';

const args = process.argv.slice(2);
const all = args.includes('--all');
const who = args.find((a) => !a.startsWith('--') && !/^\d{4}-\d{2}$/.test(a)) || '';
const from = args.find((a) => /^\d{4}-\d{2}$/.test(a)) || '2016-01';
const ils = (x) => `₪${Math.round(x).toLocaleString('en-US')}`;

const pool = createPool();
try {
  const { rows: logins } = await pool.query('SELECT id, label FROM savings_logins ORDER BY id');
  const pickLogins = logins.filter((l) => !who || String(l.label || '').includes(who));
  if (!pickLogins.length) console.log(`לא מצאתי חיבור לכלל בשם "${who}". יש: ${logins.map((l) => l.label).join(', ')}`);
  for (const l of pickLogins) {
    const { rows } = await pool.query('SELECT taken_at, raw FROM savings_snapshots WHERE login_id=$1 ORDER BY taken_at DESC LIMIT 1', [l.id]);
    if (!rows.length) { console.log(`${l.label}: אין עדיין עדכון מכלל`); continue; }
    const { raw, taken_at: at } = rows[0];
    console.log(`\n████ ${l.label} – לפי העדכון מכלל מ־${new Date(at).toLocaleDateString('he-IL')} · בודק מ־${heMonth(from)}`);
    const products = auditSnapshot(raw, { from });
    if (!products.length) console.log('  אין בעדכון דפי הפקדות (צריך עדכון מלא מכלל)');
    for (const p of products) {
      const live = p.months.filter((m) => m.total > 0);
      console.log(`\n══ ${p.kind === 'pension' ? 'פנסיה' : 'קרן'}: ${p.name}`);
      if (!p.months.length) { console.log(`  אין הפקדות מ־${heMonth(from)}${p.first ? ` (הראשונה ב־${heMonth(p.first)})` : ''}`); continue; }
      console.log(`  הפקדות מ־${heMonth(p.months[0].month)} עד ${heMonth(p.months.at(-1).month)} · ${live.length} חודשים עם הפקדה מתוך ${p.months.length}${p.kind === 'fund' && !p.bySalary ? ' · (לפי תאריך ההפקדה, לא חודש השכר)' : ''}`);
      if (p.first && p.first > from) console.log(`  ⓘ ההפקדה הראשונה בקרן הזו ב־${heMonth(p.first)} – מה שלפני כן היה כנראה בקרן אחרת`);
      for (const t of p.transfers) console.log(`  ⓘ ${p.kind === 'pension' ? 'הועבר אליה כסף מקרן אחרת' : 'העברה'}: ${t.date} · ${t.fund} · ${ils(t.sum)}${t.month ? ` · על חודש ${heMonth(t.month)}` : ''}${t.employer || t.employee ? ` (עובד ${ils(t.employee)}, מעסיק ${ils(t.employer)})` : ''}`);
      const t = p.typical;
      if (t?.employerPerEmployee) console.log(`  בדרך כלל: על כל ₪1 שלך המעסיק מפקיד ${t.employerPerEmployee.toFixed(2)}${t.compPerEmployee > 0.2 ? ` ופיצויים ${t.compPerEmployee.toFixed(2)}` : ''}${t.employeePctOfSalary ? ` · אתה מפקיד ${t.employeePctOfSalary.toFixed(1)}% מהשכר` : ''}`);
      // by year: how many months, the sum
      const years = new Map();
      for (const m of p.months) { const y = m.month.slice(0, 4); const e = years.get(y) || { n: 0, sum: 0, of: 0 }; e.of++; if (m.total > 0) e.n++; e.sum += m.total; years.set(y, e); }
      console.log(`  לפי שנים: ${[...years].map(([y, e]) => `${y}: ${e.n}/${e.of} ${ils(e.sum)}`).join(' · ')}`);
      const warn = p.issues.filter((x) => x.level === 'warn');
      const info = p.issues.filter((x) => x.level !== 'warn');
      if (!p.issues.length) console.log('  ✓ לא מצאתי שום דבר חריג');
      for (const x of warn) console.log(`  ⚠️ ${heMonth(x.month)}: ${x.what}`);
      for (const x of info) console.log(`  · ${heMonth(x.month)}: ${x.what}`);
      if (p.other.length) console.log(`  פעולות אחרות בקרן: ${p.other.map(([d, n]) => `${d} (${n})`).join(', ')}`);
      if (all) {
        console.log('  חודש | עובד | מעסיק | פיצויים | סה"כ | שכר | הופקד ב');
        for (const m of p.months) console.log(`  ${heMonth(m.month)} | ${ils(m.employee)} | ${ils(m.employer)} | ${ils(m.comp)} | ${ils(m.total)}${m.n > 1 ? ` (${m.n})` : ''} | ${m.salary ? ils(m.salary) : '-'} | ${m.paidOn.join(',') || '-'}`);
      }
      console.log(`  (שדות: ${p.fields.join(', ')})`);
    }
  }
} finally { await pool.end(); }
