import { configuredProviders } from './providers.js';
import { runScraper } from './scrape.js';
import { engineSettings, engineFor } from './engine/choose.js';
import { storeScrapeResult } from './sync.js';
import { classify } from './classify.js';
import { notifyNew, notifyFailures, notifyFixedChanges, notifyCancelled } from './notify.js';

const LOCK_ID = 7314201; // only one sync at a time (daemon vs. manual run)

/**
 * Scrape every configured login, store, classify.
 * Returns { skipped } if another sync is running, otherwise per-provider results.
 */
export async function syncAll(pool, { only = null, days = 45, log = console.log, notify = true } = {}) {
  const lockClient = await pool.connect();
  try {
    const got = (await lockClient.query('SELECT pg_try_advisory_lock($1) AS ok', [LOCK_ID])).rows[0].ok;
    if (!got) {
      log('Another sync is already running — skipping.');
      return { skipped: true, results: [] };
    }
    let providers = await configuredProviders(pool);
    if (only) providers = providers.filter((p) => p.id === only || p.company === only);
    const startDate = new Date(Date.now() - days * 24 * 3600 * 1000);
    const engines = await engineSettings(pool);
    const results = [];
    for (const p of providers) {
      const t0 = Date.now();
      // A login's first sync brings weeks of history – no notification for those
      const firstTime = !(await pool.query('SELECT 1 FROM sync_runs WHERE provider=$1 AND success LIMIT 1', [p.id])).rowCount;
      const run = (await pool.query('INSERT INTO sync_runs (provider) VALUES ($1) RETURNING id', [p.id])).rows[0].id;
      // (an INTERRUPTED run is not a real failure; it's ignored in the app)
      const result = await runScraper(p, startDate, { engine: engineFor(engines, p) });
      await pool.query('UPDATE sync_runs SET engine=$2 WHERE id=$1', [run, result.engine || 'old']);
      if (result.newEngineError) log(`↩️ ${p.id}: new engine failed (${result.newEngineError}) – used the old one`);
      const secs = Math.round((Date.now() - t0) / 1000);
      if (!result.success) {
        await pool.query(
          'UPDATE sync_runs SET finished_at=now(), success=false, error_type=$2, error_message=$3 WHERE id=$1',
          [run, result.errorType, [result.errorMessage, result.hint].filter(Boolean).join(' | ') || null],
        );
        log(`❌ ${p.id}: ${result.errorType} ${result.errorMessage ?? ''} (${secs}s)${result.hint ? `\n   → ${result.hint}` : ''}`);
        results.push({ provider: p, success: false, errorType: result.errorType, errorMessage: result.errorMessage, hint: result.hint });
        continue;
      }
      const stored = await storeScrapeResult(pool, p, result);
      if (firstTime && stored.inserted.length) {
        await pool.query('UPDATE transactions SET notified_at = now() WHERE id = ANY($1::bigint[])', [stored.inserted.map((r) => r.id)]);
      }
      await pool.query(
        'UPDATE sync_runs SET finished_at=now(), success=true, accounts=$2, txn_count=$3, new_count=$4 WHERE id=$1',
        [run, stored.accounts, stored.txnCount, stored.inserted.length],
      );
      log(`✅ ${p.id}: ${stored.txnCount} lines, ${stored.inserted.length} new, ${stored.promoted} pending→completed (${secs}s, ${result.engine} engine${result.retried ? ', retried' : ''})`);
      if (stored.rekeyed) log(`   ${stored.rekeyed} existing line(s) moved to the ${result.engine} engine's keys`);
      if (stored.cancelled?.length) log(`   ${stored.cancelled.length} pending line(s) no longer listed → cancelled`);
      results.push({ provider: p, success: true, newIds: stored.inserted.map((r) => r.id), cancelled: stored.cancelled || [] });
    }
    const c = await classify(pool, { sinceDays: days + 90 });
    log(`Classified: ${c.changed} updated of ${c.checked}`);
    try {
      const { detectFixedItems } = await import('./fixed.js');
      const d = await detectFixedItems(pool);
      if (d.added) log(`Fixed payments: ${d.added} new`);
    } catch (e) { log(`Fixed-payment detection failed: ${e.message}`); }
    let doubles = [];
    try {
      const { detectDuplicates } = await import('./dups.js');
      doubles = await detectDuplicates(pool);
      if (doubles.length) log(`Possible double charges: ${doubles.length}`);
    } catch (e) { log(`Duplicate check failed: ${e.message}`); }
    try {
      const { autoLink } = await import('./planned.js');
      await autoLink(pool);
    } catch (e) { log(`Planned-expense linking failed: ${e.message}`); }
    try {
      const { recordAfterSync } = await import('./forecastLog.js');
      await recordAfterSync(pool);
    } catch (e) { log(`Forecast log failed: ${e.message}`); }
    if (notify) {
      try {
        await notifyCancelled(pool, results.flatMap((r) => r.cancelled || []));
        await notifyNew(pool, { log });
        await notifyFixedChanges(pool, { log });
        const { notifyDuplicates } = await import('./notify.js');
        await notifyDuplicates(pool, doubles);
        await notifyFailures(pool, results);
      } catch (e) {
        log(`Notifications failed: ${e.message}`);
      }
    }
    return { skipped: false, results };
  } finally {
    await lockClient.query('SELECT pg_advisory_unlock($1)', [LOCK_ID]).catch(() => {});
    lockClient.release();
  }
}
