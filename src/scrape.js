import { CompanyTypes, createScraper } from 'israeli-bank-scrapers';
import { scraperBrowserOptions } from './config.js';
import { launchBrowser } from './browser.js';


/** Run one provider's scraper. Never throws: failures come back as { success:false }. */
export async function runScraper(providerCfg, startDate) {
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
    const scraper = createScraper({
      companyId: CompanyTypes[providerCfg.company],
      startDate,
      combineInstallments: false,
      includeRawTransaction: true, // keep everything the card company sends (e.g. PayBox/Bit details)
      verbose: false,
      browser,
      skipCloseBrowser: true, // we close it ourselves below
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
