// One-off check: what Clal's personal area (clalbit.co.il) shows and where its numbers come from,
// before building the "חסכונות" tab. Logs in like a person does – ID + mobile, then the SMS code you
// type here – opens the portfolio, opens each "מסלולי ההשקעה שלי", and records:
//   data/probe-clal/NN-step.png   a screenshot of every step (and of the screen where something failed)
//   data/probe-clal/answers.json  every JSON answer Clal's site sent (balances, tracks, returns…)
//   data/probe-clal/portfolio.txt the portfolio page's text
// Then opens each product (study funds, pension) and its deposits / movements / returns pages.
// Prints a short summary (addresses, field names, values that look like balances / dates / returns).
// Nothing is saved besides those files, and nothing is sent anywhere. ID and phone are asked here, not stored.
// Usage on the server:  cd ~/family-budget && sudo docker compose run --rm -it sync node src/cli/probe-clal.js
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline/promises';
import { launchBrowser } from '../browser.js';

const BASE = process.env.CLAL_BASE || 'https://www.clalbit.co.il'; // (another address: for testing the script)
const OUT = path.join(process.env.DATA_DIR || '/app/data', 'probe-clal');
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const ask = async (q) => (await rl.question(q)).trim();
const id = process.env.CLAL_ID || await ask('תעודת זהות: ');
const phone = process.env.CLAL_PHONE || await ask('טלפון נייד: ');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let shot = 0;
const snap = async (page, name) => {
  const f = path.join(OUT, `${String(++shot).padStart(2, '0')}-${name}.png`);
  try { await page.screenshot({ path: f, fullPage: true }); console.log(`   📸 ${path.basename(f)}`); } catch { /* page gone */ }
};

// every JSON answer from Clal's own servers
const seen = [];
let files = 0;
const watch = (page) => page.on('response', async (r) => {
  try {
    const type = r.headers()['content-type'] || '';
    if (/pdf|excel|spreadsheet|octet-stream/.test(type)) {
      const f = path.join(OUT, `file-${++files}${/pdf/.test(type) ? '.pdf' : /excel|spreadsheet/.test(type) ? '.xlsx' : '.bin'}`);
      fs.writeFileSync(f, await r.buffer());
      console.log(`   📄 ${path.basename(f)} (${new URL(r.url()).pathname})`);
      return;
    }
    const u = new URL(r.url());
    if (!(/clal/i.test(u.host) || u.host === new URL(BASE).host) || !/json/.test(r.headers()['content-type'] || '')) return;
    seen.push({ method: r.request().method(), host: u.host, path: u.pathname, params: [...u.searchParams.keys()], status: r.status(), body: await r.json() });
  } catch { /* not JSON / already gone */ }
});

/** The visible input whose label / placeholder / surrounding text matches. */
async function inputNear(page, re) {
  for (const h of await page.$$('input:not([type=hidden]):not([type=checkbox]):not([type=radio])')) {
    const ok = await h.evaluate((el, src) => {
      const r = new RegExp(src);
      const box = el.getBoundingClientRect();
      if (!box.width || !box.height) return false;
      const near = [el.getAttribute('aria-label'), el.placeholder, el.name, el.id, ...[...(el.labels || [])].map((l) => l.innerText),
        el.closest('div,label,fieldset')?.innerText?.slice(0, 80)].filter(Boolean).join(' ');
      return r.test(near);
    }, re.source);
    if (ok) return h;
  }
  return null;
}

/** Click the visible button / link whose text matches. */
async function clickText(page, re, { optional = false } = {}) {
  for (const h of await page.$$('button, a, [role=button], input[type=submit]')) {
    const ok = await h.evaluate((el, src) => {
      const box = el.getBoundingClientRect();
      return Boolean(box.width && box.height) && new RegExp(src).test((el.innerText || el.value || '').trim());
    }, re.source);
    if (ok) { await h.click(); return true; }
  }
  if (!optional) throw new Error(`no button "${re.source}" on the screen`);
  return false;
}

const typeInto = async (h, text) => { await h.click({ clickCount: 3 }); await h.type(text, { delay: 60 }); };

let browser;
let page;
try {
  browser = await launchBrowser('clal');
  page = await browser.newPage();
  // a normal Chrome, not "HeadlessChrome"
  const ua = (await browser.userAgent()).replace('HeadlessChrome', 'Chrome');
  await page.setUserAgent(ua);
  await page.setViewport({ width: 1280, height: 900 });
  watch(page);

  console.log('1) כלל – דף הבית');
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle2', timeout: 60000 });
  await snap(page, 'home');

  // already in (the profile remembers a session)? straight to the portfolio
  await page.goto(`${BASE}/portfolio/`, { waitUntil: 'networkidle2', timeout: 60000 }).catch(() => {});
  await sleep(3000);
  const inside = /portfolio/.test(page.url()) && /סה"כ צבירה|יתרה צבורה/.test(await page.evaluate(() => document.body.innerText));
  if (inside) console.log('   כבר מחובר – בלי קוד');
  else {
    console.log('2) כניסה לחשבון: ת.ז + טלפון');
    await page.goto(`${BASE}/`, { waitUntil: 'networkidle2', timeout: 60000 });
    await clickText(page, /^לחשבון שלך$|כניסה לחשבון/);
    await sleep(2500);
    await snap(page, 'login-form');
    const idBox = await inputNear(page, /ת\.?ז|ת\.ח\.פ|זהות/);
    const phoneBox = await inputNear(page, /טלפון|נייד/);
    if (!idBox || !phoneBox) throw new Error('לא מצאתי את שדות ת.ז / טלפון');
    await typeInto(idBox, id);
    await typeInto(phoneBox, phone);
    // SMS (the default) and the consent box
    for (const h of await page.$$('input[type=radio]')) {
      if (await h.evaluate((el) => /סמס|sms/i.test(el.closest('label,div')?.innerText || el.value || ''))) { await h.click().catch(() => {}); break; }
    }
    for (const h of await page.$$('input[type=checkbox]')) {
      if (!(await h.evaluate((el) => el.checked))) await h.evaluate((el) => el.click());
    }
    await snap(page, 'login-filled');
    await clickText(page, /^שליחה$/);
    await sleep(4000);
    await snap(page, 'code-screen');

    const code = await ask('הקוד מה-SMS: ');
    const codeBox = await inputNear(page, /קוד/) || (await page.$$('input[type=tel], input[type=number], input[inputmode=numeric]'))[0];
    if (!codeBox) throw new Error('לא מצאתי את שדה הקוד');
    await typeInto(codeBox, code);
    await clickText(page, /^כניסה לחשבון$/);
    console.log('3) נכנס…');
    await page.waitForFunction(() => /portfolio/.test(location.href), { timeout: 60000 }).catch(() => {});
  }

  await page.waitForNetworkIdle({ idleTime: 2000, timeout: 60000 }).catch(() => {});
  await sleep(3000);
  await snap(page, 'portfolio');
  fs.writeFileSync(path.join(OUT, 'portfolio.txt'), await page.evaluate(() => document.body.innerText));

  console.log('4) מסלולי ההשקעה של כל מוצר');
  const tracks = await page.$$('button, a, [role=button]');
  let opened = 0;
  for (const h of tracks) {
    if (!(await h.evaluate((el) => /מסלולי ההשקעה שלי/.test(el.innerText || '')))) continue;
    await h.evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await h.click().catch(() => {});
    opened++;
    await sleep(2500);
  }
  console.log(`   נפתחו ${opened}`);
  await page.waitForNetworkIdle({ idleTime: 1500, timeout: 30000 }).catch(() => {});
  await snap(page, 'portfolio-tracks');
  fs.writeFileSync(path.join(OUT, 'portfolio-tracks.txt'), await page.evaluate(() => document.body.innerText));

  // each product's own page, and its deposits / movements: where Clal keeps what was deposited and what was earned
  console.log('5) עמודי המוצרים וההפקדות');
  // the n-th smallest visible element whose text matches – clicked (or its link / button)
  const clickNth = (re, n) => page.evaluate((src, k) => {
    const r = new RegExp(src);
    const els = [...document.querySelectorAll('body *')].filter((el) => {
      const t = (el.innerText || '').trim();
      const b = el.getBoundingClientRect();
      return b.width && b.height && t.length < 40 && r.test(t) && ![...el.children].some((c) => r.test((c.innerText || '').trim()));
    });
    const el = els[k];
    if (!el) return false;
    el.scrollIntoView({ block: 'center' });
    (el.closest('a,button,[role=button],[onclick]') || el).click();
    return true;
  }, re.source, n);
  const settle = async () => { await page.waitForNetworkIdle({ idleTime: 2000, timeout: 45000 }).catch(() => {}); await sleep(2500); };
  for (const [label, re] of [['study', /^קרן השתלמות/], ['pension', /^קרן פנסיה/]]) {
    for (let n = 0; n < 2; n++) {
      await page.goto(`${BASE}/portfolio/`, { waitUntil: 'networkidle2', timeout: 60000 }).catch(() => {});
      await settle();
      if (!(await clickNth(re, n))) break;
      await settle();
      const tag = `${label}${n + 1}`;
      console.log(`   ${tag}: ${page.url()}`);
      await snap(page, tag);
      fs.writeFileSync(path.join(OUT, `${tag}.txt`), await page.evaluate(() => document.body.innerText));
      let k = 0;
      for (const want of ['הפקדות', 'תנועות', 'פירוט', 'רווח', 'תשואה']) {
        if (!(await clickNth(new RegExp(`^(?!רישום)[^\\n]*${want}`), 0))) continue;
        await settle();
        const t2 = `${tag}-${++k}-${want}`;
        console.log(`     ${t2}: ${page.url()}`);
        await snap(page, t2);
        fs.writeFileSync(path.join(OUT, `${t2}.txt`), await page.evaluate(() => document.body.innerText));
      }
    }
  }
} catch (e) {
  console.log(`❌ ${e?.message || e}`);
  if (page) await snap(page, 'error');
} finally {
  rl.close();
  try { await browser?.close(); } catch { /* closed */ }
}

// summary: each address once, its shape, and values that look like what we need
const shape = (v, d = 0) => {
  if (Array.isArray(v)) return `[${v.length}]${v.length && d < 2 ? ` ${shape(v[0], d + 1)}` : ''}`;
  if (v && typeof v === 'object') return d > 1 ? '{…}' : `{${Object.keys(v).slice(0, 25).join(', ')}}`;
  return typeof v;
};
const KEEP = /balance|amount|sum|total|accum|yield|return|tsua|profit|date|name|type|track|maslul|product|fee|dmei|deposit|haf/i;
const picks = (v, p = '', out = []) => {
  if (out.length >= 12) return out;
  if (Array.isArray(v)) v.slice(0, 4).forEach((x, i) => picks(x, `${p}[${i}]`, out));
  else if (v && typeof v === 'object') {
    const flat = Object.entries(v).filter(([k, x]) => x !== null && typeof x !== 'object' && KEEP.test(k));
    if (flat.length) out.push(`${p || '.'} ${JSON.stringify(Object.fromEntries(flat.slice(0, 10)))}`.slice(0, 300));
    for (const [k, x] of Object.entries(v)) if (x && typeof x === 'object') picks(x, `${p}.${k}`, out);
  }
  return out;
};
console.log(`\n${seen.length} JSON answers from Clal:`);
const done = new Set();
for (const s of seen) {
  if (done.has(s.path)) continue;
  done.add(s.path);
  console.log(`\n• ${s.status} ${s.method} ${s.host}${s.path}${s.params.length ? ` ?${s.params.join('&')}` : ''}`);
  console.log(`  ${shape(s.body)}`);
  for (const x of picks(s.body)) console.log(`  ↳ ${x}`);
}
fs.writeFileSync(path.join(OUT, 'answers.json'), JSON.stringify(seen, null, 1));
console.log(`\nsaved on the server: data/probe-clal/ (screenshots, answers.json, page text) – delete it when done`);
process.exit(0);
