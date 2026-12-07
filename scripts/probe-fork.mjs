// One-time test of another scraper (@sergienko4/israeli-bank-scrapers): reads ONE login from stdin,
// may connect ONLY to that card company's servers (anything else is refused and reported), and
// prints no amounts or names – just whether it worked and how many transactions it saw.
// Run by hand only (see the chat); nothing in the app uses it.
import net from 'node:net';

const ALLOWED = { isracard: /(^|\.)isracard\.co\.il$/i, amex: /(^|\.)americanexpress\.co\.il$/i, max: /(^|\.)max\.co\.il$/i };
const input = JSON.parse(await new Promise((r) => { let s = ''; process.stdin.on('data', (d) => { s += d; }); process.stdin.on('end', () => r(s)); }));
const allow = ALLOWED[input.company];
if (!allow) { console.log(`✗ only isracard / amex / max (got ${input.company})`); process.exit(1); }

const contacted = new Map();
const blocked = [];
const hostOf = (args) => {
  const a = args[0];
  if (Array.isArray(a)) return hostOf(a);
  if (a && typeof a === 'object') return a.host || a.hostname || (a.path ? 'unix-socket' : 'localhost');
  if (typeof args[1] === 'string') return args[1];
  return 'localhost';
};
const connect = net.Socket.prototype.connect;
net.Socket.prototype.connect = function guarded(...args) {
  const host = String(hostOf(args)).replace(/\.$/, '');
  contacted.set(host, (contacted.get(host) || 0) + 1);
  if (!allow.test(host)) {
    blocked.push(host);
    process.nextTick(() => this.destroy(new Error(`blocked connection to ${host}`)));
    return this;
  }
  return connect.apply(this, args);
};

const { createScraper } = await import('@sergienko4/israeli-bank-scrapers');
const started = Date.now();
let r;
try {
  r = await createScraper({ companyId: input.company, startDate: new Date(Date.now() - 45 * 864e5) }).scrape(input.credentials);
} catch (e) { r = { success: false, errorType: 'CRASH', errorMessage: String(e?.message || e).slice(0, 200) }; }

console.log('');
console.log(r.success ? `✓ ${input.company}: worked (${Math.round((Date.now() - started) / 1000)}s)` : `✗ ${input.company}: ${r.errorType} ${String(r.errorMessage || '').slice(0, 200)}`);
for (const a of r.accounts || []) {
  const d = (a.txns || []).map((t) => String(t.date).slice(0, 10)).sort();
  console.log(`  card …${String(a.accountNumber).slice(-4)}: ${(a.txns || []).length} transactions${d.length ? ` (${d[0]} – ${d.at(-1)})` : ''}`);
}
console.log(`  servers contacted: ${[...contacted].map(([h, n]) => `${h}×${n}`).join(', ') || '—'}`);
console.log(blocked.length ? `  ⚠️ BLOCKED attempts to: ${[...new Set(blocked)].join(', ')}` : '  ✓ no attempt to reach any other server');
