// One-time "approve this device" login for Bank Hapoalim (SMS code).
// Used from the terminal (src/cli/pair.js) and from the app (settings → accounts).
// The approved session is kept in the login's browser profile (data/profiles/<id>),
// so later automatic syncs don't ask for a code again.
import { launchBrowser, screenshotFile } from './browser.js';

const BASE = process.env.HAPOALIM_BASE_URL || 'https://login.bankhapoalim.co.il';
const LOGIN_URL = `${BASE}/cgi-bin/poalwwwc?reqName=getLogonPage`;
const SUCCESS = [/\/portalserver\/HomePage/i, /\/ng-portals(-bt)?\/rb\/he\/homepage/i];
const INVALID = /errorcode=1\.6/i;
const OTP_FORM = 'form.auth-otp-login';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const isSuccess = (url) => SUCCESS.some((re) => re.test(url));

/**
 * askCode(attempt) → Promise<string> (the SMS code; '' to give up)
 * Returns { ok, message } – message is in Hebrew, for the family.
 */
export async function pairHapoalim(cfg, { askCode, log = () => {} }) {
  const browser = await launchBrowser(cfg.id);
  const page = await browser.newPage();
  await page.setViewport({ width: 1024, height: 768 });
  page.setDefaultTimeout(60000);

  async function shot(name) {
    const f = screenshotFile(`pair-${name}`);
    if (f) await page.screenshot({ path: f, fullPage: true }).catch(() => {});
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
    // Tick any "remember this device" checkbox
    for (const cb of await page.$$(`${OTP_FORM} input[type="checkbox"]`)) {
      if (!(await cb.evaluate((el) => el.checked))) await cb.click().catch(() => {});
    }
    const btn = (await page.$(`${OTP_FORM} .btn-red_1`)) || (await page.$('.btn-red_1')) || (await page.$(`${OTP_FORM} button[type="submit"]`));
    if (!btn) throw new Error('OTP submit button not found');
    await btn.click();
  }

  try {
    log('Opening the Hapoalim login page…');
    await page.goto(LOGIN_URL, { waitUntil: 'networkidle2' });
    if (isSuccess(page.url())) return { ok: true, message: 'השרת כבר מאושר בבנק' };
    await page.waitForSelector('#userCode');
    await page.type('#userCode', cfg.credentials.userCode, { delay: 50 });
    await page.type('#password', cfg.credentials.password, { delay: 50 });
    await page.click('.login-btn');
    log('Credentials submitted, waiting for the bank…');

    let attempts = 0;
    const deadline = Date.now() + 6 * 60 * 1000;
    while (Date.now() < deadline) {
      await sleep(1500);
      const url = page.url();
      if (isSuccess(url)) {
        await sleep(5000); // let the bank finish writing its "trusted device" cookies
        return { ok: true, message: 'מחובר! הבנק זוכר את השרת' };
      }
      if (INVALID.test(url)) return { ok: false, message: 'הבנק אומר שקוד המשתמש או הסיסמה שגויים' };
      const otpVisible = await page.$eval(OTP_FORM, (el) => !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length)).catch(() => false);
      if (otpVisible) {
        if (attempts >= 3) return { ok: false, message: 'יותר מדי ניסיונות קוד' };
        attempts++;
        const code = String((await askCode(attempts)) || '').replace(/\D/g, '');
        if (!code) return { ok: false, message: 'לא הוזן קוד' };
        await enterOtp(code);
        log('Code submitted, waiting…');
        for (let i = 0; i < 15 && !isSuccess(page.url()); i++) await sleep(1000);
      }
    }
    await shot('timeout');
    return { ok: false, message: 'הבנק לא סיים את הכניסה בזמן. נסו שוב.' };
  } catch (e) {
    await shot('error');
    if (/ERR_|net::|ENOTFOUND|ECONN/i.test(e.message)) return { ok: false, message: 'אין חיבור לאתר הבנק כרגע. נסו שוב בעוד כמה דקות.' };
    return { ok: false, message: `שגיאה בכניסה לבנק: ${e.message}` };
  } finally {
    await browser.close().catch(() => {});
  }
}
