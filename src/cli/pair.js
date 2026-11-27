// One-time "approve this device" login for Bank Hapoalim.
// Logs in with the browser profile the sync uses, asks you for the SMS code
// in the terminal, and keeps the approved session in data/profiles/hapoalim.
//
// Run interactively on the server:
//   sudo docker compose run --rm worker node src/cli/pair.js hapoalim

import readline from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
import { providerConfigs } from '../config.js';
import { launchBrowser, screenshotFile } from '../browser.js';

const BASE = process.env.HAPOALIM_BASE_URL || 'https://login.bankhapoalim.co.il';
const LOGIN_URL = `${BASE}/cgi-bin/poalwwwc?reqName=getLogonPage`;
const SUCCESS = [/\/portalserver\/HomePage/i, /\/ng-portals(-bt)?\/rb\/he\/homepage/i];
const INVALID = /errorcode=1\.6/i;
const OTP_FORM = 'form.auth-otp-login';

const provider = process.argv[2] || 'hapoalim';
const cfg = providerConfigs().find((p) => p.id === provider);
if (!cfg || cfg.company !== 'hapoalim') {
  console.error(`"${provider}" is not a configured Hapoalim login (e.g. hapoalim, hapoalim_2). Check .env`);
  process.exit(1);
}

const rl = readline.createInterface({ input: stdin, output: stdout });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const isSuccess = (url) => SUCCESS.some((re) => re.test(url));

const browser = await launchBrowser(cfg.id);
const page = await browser.newPage();
await page.setViewport({ width: 1024, height: 768 });
page.setDefaultTimeout(60000);

async function shot(name) {
  const f = screenshotFile(`pair-${name}`);
  if (f) { await page.screenshot({ path: f, fullPage: true }).catch(() => {}); console.log(`  (screenshot: ${f.replace('/app/', '')})`); }
}

async function enterOtp(code) {
  const inputs = await page.$$(`${OTP_FORM} input[type="text"], ${OTP_FORM} input[type="tel"], ${OTP_FORM} input[type="number"], ${OTP_FORM} input[type="password"]`);
  if (inputs.length === 0) throw new Error('OTP form found but no input fields in it');
  if (inputs.length === 1) {
    await inputs[0].click({ clickCount: 3 });
    await inputs[0].type(code, { delay: 80 });
  } else {
    for (let i = 0; i < inputs.length && i < code.length; i++) await inputs[i].type(code[i], { delay: 80 });
  }
  // Tick any "remember this device" checkbox if the form has one.
  for (const cb of await page.$$(`${OTP_FORM} input[type="checkbox"]`)) {
    const checked = await cb.evaluate((el) => el.checked);
    if (!checked) await cb.click().catch(() => {});
  }
  const btn = (await page.$(`${OTP_FORM} .btn-red_1`)) || (await page.$('.btn-red_1')) || (await page.$(`${OTP_FORM} button[type="submit"]`));
  if (!btn) throw new Error('OTP submit button not found');
  await btn.click();
}

let ok = false;
try {
  console.log('Opening the Hapoalim login page…');
  await page.goto(LOGIN_URL, { waitUntil: 'networkidle2' });
  if (isSuccess(page.url())) {
    console.log('Already logged in with this profile.');
    ok = true;
  } else {
    await page.waitForSelector('#userCode');
    await page.type('#userCode', cfg.credentials.userCode, { delay: 50 });
    await page.type('#password', cfg.credentials.password, { delay: 50 });
    await page.click('.login-btn');
    console.log('Credentials submitted, waiting for the bank…');

    let attempts = 0;
    const deadline = Date.now() + 5 * 60 * 1000;
    while (Date.now() < deadline) {
      await sleep(1500);
      const url = page.url();
      if (isSuccess(url)) { ok = true; break; }
      if (INVALID.test(url)) { console.log('❌ The bank says the user code or password is wrong.'); break; }
      const otpVisible = await page.$eval(OTP_FORM, (el) => !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length)).catch(() => false);
      if (otpVisible) {
        if (attempts >= 3) { console.log('❌ Too many code attempts.'); break; }
        attempts++;
        const code = (await rl.question(attempts === 1
          ? '📱 Enter the SMS code you just got from Hapoalim: '
          : `The code was not accepted (attempt ${attempts}/3). Enter the code again (or a new one): `)).replace(/\D/g, '');
        if (!code) continue;
        await enterOtp(code);
        console.log('Code submitted, waiting…');
        for (let i = 0; i < 15 && !isSuccess(page.url()); i++) await sleep(1000);
      }
    }
  }

  if (ok) {
    // Let the bank finish writing its "trusted device" cookies/storage.
    await sleep(5000);
    console.log('✅ Logged in. This server is now remembered by Hapoalim.');
    console.log('   Next: node src/cli/check.js --only hapoalim');
  } else {
    console.log(`❌ Pairing did not finish. Last page: ${page.url()}`);
    await shot('failed');
  }
} catch (e) {
  console.log(`❌ ${e.message}`);
  await shot('error');
} finally {
  rl.close();
  await browser.close();
}
process.exit(ok ? 0 : 1);
