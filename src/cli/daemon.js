// Long-running scheduler: syncs at fixed times (Israel time).
// The times are set in the app (settings → בנק, אשראי וסנכרון); until then SYNC_TIMES in .env or
// "07:40,13:40,20:40". Started by `docker compose up -d`.
import { createPool, migrate } from '../db.js';
import { syncAll } from '../runner.js';
import { getSyncTimes } from '../syncTimes.js';

let times = [];
const days = Number(process.env.SYNC_DAYS || 45);
const log = (...a) => console.log(new Date().toLocaleString('sv-SE', { timeZone: 'Asia/Jerusalem' }), ...a);

function nowIL() {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Jerusalem', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false,
  }).formatToParts(new Date());
  const g = (t) => parts.find((p) => p.type === t).value;
  return { date: `${g('year')}-${g('month')}-${g('day')}`, hm: `${g('hour')}:${g('minute')}` };
}

const pool = createPool();
await migrate(pool);
// A sync that was running when the container stopped (e.g. during an update) never finished.
await pool.query(`UPDATE sync_runs SET success=false, error_type='INTERRUPTED', error_message='הסנכרון נקטע (הפעלה מחדש)', finished_at=now()
                   WHERE success IS NULL AND started_at < now() - interval '15 minutes'`);
// After every deploy: re-apply the (possibly new) rules and month logic to all history.
try {
  const { classify } = await import('../classify.js');
  const r = await classify(pool, { sinceDays: 3650 });
  log(`Re-classified history: ${r.changed} of ${r.checked} lines updated`);
} catch (e) { log(`Re-classify failed: ${e.message}`); }
times = await getSyncTimes(pool);
log(`Scheduler started. Sync times (Israel): ${times.join(', ')}`);

const done = new Set();
let running = false;
let loansDay = '';
let mortDay = '';

async function tick() {
  // the family may have changed the times in the app
  const next = await getSyncTimes(pool).catch(() => times);
  if (next.join() !== times.join()) { times = next; log(`Sync times changed: ${times.join(', ')}`); }
  const { date, hm } = nowIL();
  const slot = `${date} ${hm}`;
  if (!times.includes(hm) || done.has(slot) || running) return;
  done.add(slot);
  running = true;
  log(`Sync started (${hm})`);
  try {
    const r = await syncAll(pool, { days, log: (m) => log(m) });
    // Sites that only timed out (Cal does this now and then) get one more try 20 minutes later.
    const slow = (r.results || []).filter((x) => !x.success && /timeout/i.test(`${x.errorType} ${x.errorMessage}`) && !x.hint);
    if (slow.length) {
      log(`Will retry in 20 minutes: ${slow.map((x) => x.provider.id).join(', ')}`);
      setTimeout(async () => {
        if (running) return;
        running = true;
        try {
          for (const x of slow) await syncAll(pool, { only: x.provider.id, days, log: (m) => log(`[retry] ${m}`) });
        } catch (e) { log(`Retry crashed: ${e.message}`); } finally { running = false; }
      }, 20 * 60 * 1000);
    }
  } catch (e) {
    log(`Sync crashed: ${e.stack || e.message}`);
  } finally {
    running = false;
    log('Sync finished');
  }
  // the bank's loans screen: once a day, right after a sync (never next to one – same browser profile)
  if (loansDay !== date) {
    loansDay = date;
    try {
      const { refreshLoans } = await import('../loans.js');
      await refreshLoans(pool, { log });
    } catch (e) { log(`🏦 loans failed: ${e.message}`); }
  }
  // the mortgage screen at Leumi: the same, once a day after a sync
  if (mortDay !== date) {
    mortDay = date;
    try {
      const { refreshMortgage } = await import('../mortgage.js');
      await refreshMortgage(pool, { log });
    } catch (e) { log(`🏠 mortgage failed: ${e.message}`); }
  }
  // bills from email (if a Gmail login was saved): new ones, and their payments linked to the new charges
  try {
    const { fetchBills } = await import('../bills.js');
    const r = await fetchBills(pool, { log });
    if (r.configured) log(`📄 bills: ${r.added} new, ${r.linked} payments linked`);
  } catch (e) { log(`📄 bills failed: ${e.message}`); }
}

// the loans screen right after a start (an update), when it wasn't read in the last day
(async () => {
  const { getLoans, refreshLoans } = await import('../loans.js');
  const d = await getLoans(pool);
  if (d && Date.now() - new Date(d.at).getTime() < 20 * 3600e3) return;
  if (running) return;
  running = true;
  try { await refreshLoans(pool, { log }); loansDay = nowIL().date; } catch (e) { log(`🏦 loans failed: ${e.message}`); } finally { running = false; }
})();
// …and the mortgage screen
(async () => {
  const { getMortgage, refreshMortgage } = await import('../mortgage.js');
  const d = await getMortgage(pool);
  if (d && Date.now() - new Date(d.at).getTime() < 20 * 3600e3) return;
  // after the loans look (same start), never beside a sync
  for (let i = 0; i < 60 && running; i++) await new Promise((r) => setTimeout(r, 5000));
  if (running) return;
  running = true;
  try { await refreshMortgage(pool, { log }); mortDay = nowIL().date; } catch (e) { log(`🏠 mortgage failed: ${e.message}`); } finally { running = false; }
})();
setInterval(() => { tick().catch((e) => log(e)); }, 20 * 1000);
// the quarterly look at the savings – checked once a day, at 10:00
let reviewDay = '';
setInterval(async () => {
  const { date, hm } = nowIL();
  if (hm < '10:00' || reviewDay === date) return;
  reviewDay = date;
  try {
    const { maybeQuarterlyReview } = await import('../fundsReview.js');
    const r = await maybeQuarterlyReview(pool);
    if (r) log(`Quarterly savings review sent: ${r.title}`);
  } catch (e) { log(`Savings review failed: ${e.message}`); }
}, 60 * 1000);
if (process.env.SYNC_ON_START === 'true') { done.add('start'); running = true; syncAll(pool, { days, log }).finally(() => { running = false; }); }

for (const sig of ['SIGTERM', 'SIGINT']) process.on(sig, async () => { log('Stopping'); await pool.end().catch(() => {}); process.exit(0); });
