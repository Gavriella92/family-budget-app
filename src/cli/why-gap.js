// Why don't "צפוי להישאר" of a month and the bank forecast for that month's days match?
// Puts both side by side, bucket by bucket.
// Usage (in the container): node src/cli/why-gap.js [YYYY-MM]   (default: the open month)
import { createPool } from '../db.js';
import { budgetContext, openMonth } from '../classify.js';
import { monthForecast, balanceForecast } from '../fixed.js';

const pool = createPool();
const ctx = await budgetContext(pool);
const om = ctx.mode === 'charge' ? openMonth(ctx) : new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Jerusalem' }).slice(0, 7);
const M = /^\d{4}-\d{2}$/.test(process.argv[2] || '') ? process.argv[2] : om;
const mid = new Date(`${M}-15T12:00:00+02:00`);
const r = (x) => Math.round(Number(x) || 0);

const fc = await monthForecast(pool, mid, { currentMonth: om });
const bf = await balanceForecast(pool, { openMonth: M, bankTotal: 0, cardsMonth: om });
const inM = bf.lines.filter((l) => l.date?.startsWith(M));
const before = bf.lines.filter((l) => !l.date?.startsWith(M));

console.log(`month ${M} (open ${om})`);
console.log('\n== צפוי להישאר (month card) ==');
console.log(`income ${r(fc.income.total)}: ${fc.income.lines.map((x) => `${x.name} ${r(x.value)}${x.arrived ? '' : '?'}`).join(', ')}${fc.income.other ? `, other ${r(fc.income.other)}` : ''}`);
console.log(`fixed already ${r(fc.fixed.actual)} + expected ${r(fc.fixed.pending)}: ${fc.fixed.pendingItems.map((i) => `${i.name} ${r(i.expected)}`).join(', ')}`);
console.log(`variable ${r(fc.categories.reduce((a, c) => a + c.value, 0))}: ${fc.categories.filter((c) => c.value).map((c) => `${c.name} ${r(c.value)}`).join(', ')}`);
console.log(`= left ${r(fc.left)}`);

console.log(`\n== bank forecast, lines dated in ${M} ==`);
for (const l of inM) {
  const extra = l.kind === 'cards' ? ` [known ${r(l.known)}${l.expected?.length ? ` + fixed ${r(l.expected.reduce((a, e) => a + e.amount, 0))}: ${l.expected.map((e) => `${e.name} ${r(-e.amount)}`).join(', ')}` : ''}${l.budget ? ` + budget ${r(l.budget)}` : ''}]` : '';
  console.log(`${l.date} ${l.kind} ${l.name} ${r(l.amount)}${extra}`);
}
const sum = inM.reduce((a, l) => a + l.amount, 0);
console.log(`= change in ${M}: ${r(sum)}`);
console.log(`\nlines before ${M} (not part of the month card): ${before.map((l) => `${l.date || '-'} ${l.name} ${r(l.amount)}`).join(' | ') || 'none'}`);

// bucket by bucket
const tlIncome = inM.filter((l) => l.kind === 'income').reduce((a, l) => a + l.amount, 0);
const tlCards = inM.filter((l) => l.kind === 'cards');
const tlKnown = tlCards.reduce((a, l) => a + (l.known || 0), 0);
const tlCardFixed = tlCards.reduce((a, l) => a + (l.expected || []).reduce((b, e) => b + e.amount, 0), 0);
const tlBudget = tlCards.reduce((a, l) => a + (l.budget || 0), 0);
const tlBankFixed = inM.filter((l) => l.kind === 'fixed').reduce((a, l) => a + l.amount, 0);
const mcVarSpent = fc.categories.reduce((a, c) => a + c.spent, 0);
const mcVarLeft = fc.categories.reduce((a, c) => a + (c.value - c.spent), 0);
console.log('\n== side by side (month card | bank forecast) ==');
console.log(`income:            ${r(fc.income.total)} | ${r(tlIncome)}`);
console.log(`already spent:     ${r(fc.fixed.actual + mcVarSpent)} (fixed ${r(fc.fixed.actual)} + other ${r(mcVarSpent)}) | ${r(-tlKnown)} (on the cards)`);
console.log(`fixed still to go: ${r(fc.fixed.pending)} | ${r(-tlCardFixed - tlBankFixed)} (card ${r(-tlCardFixed)} + bank ${r(-tlBankFixed)})`);
console.log(`budget still left: ${r(mcVarLeft)} | ${r(tlBudget)}`);
console.log(`left:              ${r(fc.left)} | ${r(sum)}  → gap ${r(sum - fc.left)}`);
// fixed payments the month card expects that the bank forecast doesn't show anywhere
const shown = new Set(bf.lines.flatMap((l) => (l.kind === 'cards' ? (l.expected || []).map((e) => e.name) : [l.name])));
const missing = fc.fixed.pendingItems.filter((i) => !shown.has(i.name));
console.log(`\nexpected fixed missing from the bank forecast: ${missing.map((i) => `${i.name} ${r(i.expected)} [status ${i.status}, due ${i.due_date || '-'}, bank ${i.bank_date || '-'}, via ${i.via_bank === false ? 'card' : i.via_bank ? 'bank' : '?'}]`).join(' | ') || 'none'}`);
await pool.end();
