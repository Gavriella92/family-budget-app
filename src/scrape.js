import fs from 'node:fs';
import path from 'node:path';
import { CompanyTypes, createScraper } from 'israeli-bank-scrapers';
import { scraperBrowserOptions } from './config.js';
import { launchBrowser } from './browser.js';
import { runNewEngine } from './engine/run.js';

// A wrong password etc. – trying again with the other engine would only risk locking the account
const LOGIN_PROBLEM = /invalid.?password|change.?password|account.?blocked|invalid.?otp|two.?factor/i;


/**
 * Run one provider's scraper. Never throws: failures come back as { success:false }.
 * engine 'new': the vendored library in an isolated worker (src/engine); if it fails for a
 * reason other than the login itself, the old (browser) engine gets one go.
 */
export async function runScraper(providerCfg, startDate, { engine = 'old' } = {}) {
  if (engine === 'new') {
    const r = await runNewEngine(providerCfg, startDate);
    if (r.blocked?.length) {
      // It tried to reach a server that isn't the bank's – don't trust anything it returned.
      return { success: false, engine: 'new', errorType: 'SECURITY', errorMessage: `המנוע החדש ניסה להתחבר לשרת שאינו של הבנק ונחסם: ${r.blocked.join(', ')}` };
    }
    // Max: its lines are read differently since the first version (src/engine/maxMap.js) – a
    // different label makes the first sync after that move existing lines to the right keys
    const label = providerCfg.company === 'max' ? 'new:max2' : 'new';
    if (r.success) return { ...r, engine: label };
    if (LOGIN_PROBLEM.test(`${r.errorType} ${r.errorMessage}`)) return { ...r, engine: label };
    const old = await runScraperOld(providerCfg, startDate);
    return { ...old, engine: 'old', newEngineError: `${r.errorType} ${r.errorMessage || ''}`.trim() };
  }
  return { ...(await runScraperOld(providerCfg, startDate)), engine: 'old' };
}

async function runScraperOld(providerCfg, startDate) {
  const first = await runOnce(providerCfg, startDate);
  // Sites are sometimes just slow (Cal timed out once, then worked). Retry once,
  // except for the Hapoalim SMS case, where a retry would only send another SMS.
  if (!first.success && !first.hint && /timeout/i.test(`${first.errorType} ${first.errorMessage}`)) {
    const second = await runOnce(providerCfg, startDate);
    if (second.success) second.retried = true;
    return second;
  }
  return first;
}

async function runOnce(providerCfg, startDate) {
  let browser;
  try {
    // Our own browser with a persistent profile, so a device that was approved
    // once with an SMS code (see src/cli/pair.js) stays approved.
    browser = await launchBrowser(providerCfg.id);
    const { executablePath, args, timeout, ...rest } = scraperBrowserOptions();
    // when a login fails: what the bank's site showed at that moment (seen in the app, settings → accounts)
    const shot = process.env.FAILURE_SCREENSHOT_DIR ? path.join(process.env.FAILURE_SCREENSHOT_DIR, `scrape-${providerCfg.id}.png`) : undefined;
    if (shot) { try { fs.mkdirSync(path.dirname(shot), { recursive: true }); fs.rmSync(shot, { force: true }); } catch { /* not writable */ } }
    const scraper = createScraper({
      companyId: CompanyTypes[providerCfg.company],
      startDate,
      combineInstallments: false,
      includeRawTransaction: true, // keep everything the card company sends (e.g. PayBox/Bit details)
      verbose: false,
      browser,
      skipCloseBrowser: true, // we close it ourselves below
      storeFailureScreenShotPath: shot,
      ...rest,
    });
    const result = await scraper.scrape(providerCfg.credentials);
    if (!result.success && providerCfg.company === 'hapoalim' && /waiting for redirect/i.test(result.errorMessage || '')) {
      result.hint = 'Probably an SMS code is required for this device. Run: node src/cli/pair.js ' + providerCfg.id;
    }
    return result;
  } catch (e) {
    return { success: false, errorType: 'EXCEPTION', errorMessage: e?.message || String(e) };
  } finally {
    try { await browser?.close(); } catch { /* already closed by the scraper */ }
  }
}
