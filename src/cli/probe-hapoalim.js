// One-off check: where does Bank Hapoalim keep "ממתין לביצוע" (pending) lines?
// Logs in like the normal sync, records every JSON answer the bank's site sends, then opens the
// bank's home and current-account screens so their own requests show up too.
// Prints a short summary (addresses, field names, lines that look pending or are dated today).
// Full answers stay on the server in data/probe-hapoalim.json – nothing is sent anywhere.
// Usage (in the container): node src/cli/probe-hapoalim.js
import fs from 'node:fs';
import { CompanyTypes, createScraper } from 'israeli-bank-scrapers';
import { createPool } from '../db.js';
import { configuredProviders } from '../providers.js';
import { scraperBrowserOptions } from '../config.js';
import { launchBrowser } from '../browser.js';

const pool = createPool();
const cfg = (await configuredProviders(pool)).find((p) => p.company === 'hapoalim');
await pool.end();
if (!cfg) { console.log('No Hapoalim login configured'); process.exit(1); }

const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jerusalem' }).replaceAll('-', ''); // 20261201
const seen = [];
const watch = (page) => page.on('response', async (r) => {
  try {
    const u = new URL(r.url());
    if (!/bankhapoalim/.test(u.host) || !/json/.test(r.headers()['content-type'] || '')) return;
    seen.push({ path: u.pathname, params: [...u.searchParams.keys()], status: r.status(), body: await r.json() });
  } catch { /* not JSON / already gone */ }
});

// What to show from a bank answer: its shape, and any line that looks pending or is from today.
const shape = (v, d = 0) => {
  if (Array.isArray(v)) return `[${v.length}]${v.length && d < 2 ? ` ${shape(v[0], d + 1)}` : ''}`;
  if (v && typeof v === 'object') return d > 1 ? '{…}' : `{${Object.keys(v).map((k) => `${k}${Array.isArray(v[k]) ? `[${v[k].length}]` : ''}`).join(', ')}}`;
  return typeof v;
};
const KEEP = /date|amount|description|serial|status|type|pending|future|text|name|code/i;
const hits = (v, path = '', out = []) => {
  if (out.length >= 6) return out;
  if (Array.isArray(v)) v.forEach((x, i) => hits(x, `${path}[${i}]`, out));
  else if (v && typeof v === 'object') {
    const vals = Object.values(v).filter((x) => typeof x !== 'object');
    const flat = JSON.stringify(vals);
    if (v.serialNumber === 0 || /ממתין|עתיד/.test(flat) || vals.some((x) => String(x).startsWith(today))) {
      out.push({ at: path || '.', ...Object.fromEntries(Object.entries(v).filter(([k, x]) => typeof x !== 'object' && KEEP.test(k))) });
    }
    for (const [k, x] of Object.entries(v)) if (x && typeof x === 'object') hits(x, `${path}.${k}`, out);
  }
  return out;
};

let browser;
try {
  browser = await launchBrowser(cfg.id);
  const { executablePath, args, timeout, ...rest } = scraperBrowserOptions();
  const start = new Date(Date.now() - 7 * 864e5);
  const scraper = createScraper({
    companyId: CompanyTypes.hapoalim, startDate: start, combineInstallments: false, verbose: false,
    browser, skipCloseBrowser: true, preparePage: async (page) => watch(page), ...rest,
  });
  const res = await scraper.scrape(cfg.credentials);
  console.log(`login: ${res.success ? 'ok' : `failed – ${res.errorType} ${res.errorMessage || ''}`}`);
  for (const a of res.accounts || []) {
    const recent = a.txns.filter((t) => t.date >= new Date(Date.now() - 3 * 864e5).toISOString());
    console.log(`account …${String(a.accountNumber).slice(-4)}: ${a.txns.length} lines, balance ${a.balance}, last 3 days:`);
    for (const t of recent) console.log(`   ${t.date.slice(0, 10)} ${t.status} ${t.chargedAmount} ${t.description}`);
  }

  // The bank's own screens – their requests show where it keeps pending lines.
  if (res.success) {
    const page = await browser.newPage();
    watch(page);
    for (const route of ['homepage', 'current-account/transactions']) {
      try {
        await page.goto(`https://login.bankhapoalim.co.il/ng-portals/rb/he/${route}`, { waitUntil: 'networkidle2', timeout: 45000 });
      } catch (e) { console.log(`(${route}: ${e.message.split('\n')[0]})`); }
      await new Promise((r) => setTimeout(r, 4000));
    }
  }
} catch (e) {
  console.log('error:', e?.message || e);
} finally {
  try { await browser?.close(); } catch { /* closed */ }
}

console.log(`\n${seen.length} JSON answers from the bank:`);
const done = new Set();
for (const s of seen) {
  const key = s.path;
  const h = hits(s.body);
  if (done.has(key) && !h.length) continue;
  done.add(key);
  console.log(`\n• ${s.status} ${s.path}${s.params.length ? ` ?${s.params.join('&')}` : ''}`);
  console.log(`  ${shape(s.body)}`);
  for (const x of h) console.log(`  ↳ ${JSON.stringify(x)}`);
}
fs.writeFileSync('/app/data/probe-hapoalim.json', JSON.stringify(seen, null, 1));
console.log('\nfull answers saved on the server: data/probe-hapoalim.json (delete it when done)');
process.exit(0);
