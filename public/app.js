// התקציב שלנו — single-page app (no build step).
const $app = document.getElementById('app');
const $tabs = document.getElementById('tabs');
const $avatar = document.getElementById('avatar');
const $sync = document.getElementById('syncChip');
const $badge = document.getElementById('otherBadge');

let me = null;
let categories = [];          // flat list from the server
let month = currentMonth();
let openM = currentMonth();     // month new purchases land in (charge-date mode: next card bill)
let monthMode = 'charge';
let rememberDefault = true;   // "לזכור לפעם הבאה" on the classify screen
const openCats = new Set();   // expanded cards on the home screen

// ---------- utils ----------
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ils = (x) => `₪${Math.round(Math.abs(Number(x))).toLocaleString('he-IL')}`;
/** A group's total: a net credit (more refunds than charges) shows green with a plus, not as a charge */
const netAmt = (x) => (Number(x) <= -0.5 ? `<span class="pos">+${ils(x)}<small class="credit-w"> זיכוי</small></span>` : ils(x));
const MONTHS = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'];
function currentMonth() { return new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Jerusalem' }).slice(0, 7); }
const monthLabel = (m) => `${MONTHS[Number(m.slice(5)) - 1]} ${m.slice(0, 4)}`;
function shiftMonth(m, d) {
  const [y, mo] = m.split('-').map(Number);
  return new Date(Date.UTC(y, mo - 1 + d, 1)).toISOString().slice(0, 7);
}
const ilDate = (iso) => new Date(iso).toLocaleDateString('sv-SE', { timeZone: 'Asia/Jerusalem' });
function dayLabel(iso) {
  const d = ilDate(iso);
  if (d === ilDate(new Date())) return 'היום';
  if (d === ilDate(new Date(Date.now() - 864e5))) return 'אתמול';
  return new Date(iso).toLocaleDateString('he-IL', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Asia/Jerusalem' });
}
// Banks / card companies (names the family gave each login come from /api/me)
const COMPANY_NAMES = {
  hapoalim: 'בנק הפועלים', leumi: 'בנק לאומי', discount: 'בנק דיסקונט', mizrahi: 'מזרחי טפחות', mercantile: 'בנק מרכנתיל',
  beinleumi: 'הבינלאומי', otsarHahayal: 'אוצר החייל', massad: 'בנק מסד', pagi: 'בנק פאג"י', yahav: 'בנק יהב', union: 'בנק איגוד',
  max: 'Max', visaCal: 'כאל', isracard: 'ישראכרט', amex: 'אמריקן אקספרס', beyahadBishvilha: 'ביחד בשבילך', behatsdaa: 'בהצדעה',
};
const BANK_COMPANIES = new Set(['hapoalim', 'leumi', 'discount', 'mizrahi', 'mercantile', 'beinleumi', 'otsarHahayal', 'massad', 'pagi', 'yahav', 'union']);
let PROVIDERS = {};
const companyOf = (id) => String(id || '').replace(/_\d+$/, '');
const providerLabel = (id) => PROVIDERS[id]?.label || COMPANY_NAMES[companyOf(id)] || id;
const isBank = (id) => (PROVIDERS[id]?.kind || (BANK_COMPANIES.has(companyOf(id)) ? 'bank' : 'card')) === 'bank';
const source = (t) => ACCT_NAMES[`${t.provider}|${t.account_number}`] || `${providerLabel(t.provider)}${t.account_number?.length <= 4 ? ` ${t.account_number}` : ''}`;
// a bank account as the family calls it: its own name, or the bank and the last digits
let ACCT_NAMES = {};
let BIZ_NAME = null; // the business's own name (settings: ✏️ on the business screen)
const bizTitle = () => BIZ_NAME || 'העסק';
const acctHtml = (provider, number) => {
  const n = ACCT_NAMES[`${provider}|${number}`];
  return n ? esc(n) : `${esc(providerLabel(provider))} <small class="muted num">…${esc(String(number).slice(-4))}</small>`;
};

// Soft tile colors per top-level category (stable by id)
const TILE = ['#fff1e6', '#e8f7ee', '#e9f0ff', '#fde8f0', '#f1ebff', '#e6f6f7', '#fff7d6', '#eef0f6'];
const tileColor = (id) => TILE[(Number(id) || 0) % TILE.length];
const topOf = (catId) => {
  const c = categories.find((x) => x.id === catId);
  if (!c) return null;
  return c.parent_id ? categories.find((x) => x.id === c.parent_id) : c;
};
// a project that is over (closed) is out of the pickers and lists – its months still show it
const topLevel = ({ closed = false } = {}) => categories.filter((c) => !c.parent_id && (closed || !c.closed_at));
const childrenOf = (id) => categories.filter((c) => c.parent_id === id);

function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg; t.hidden = false;
  t.classList.remove('fade-in'); void t.offsetWidth; t.classList.add('fade-in');
  clearTimeout(toast.h); toast.h = setTimeout(() => { t.hidden = true; }, 2400);
}

// The page being loaded: its reads stop when another page is opened (so an older, slower page can't
// come back on top of the one that was tapped)
let pageLoad = null; // AbortController of the page load in progress
// What the server answered lately, per GET path: a screen opened again (back, or a second visit) shows at once
// from it, and is then checked against the server in the background (see render). Any change (POST/PUT/DELETE)
// clears it, so a screen never shows what was just changed the old way.
const apiCache = new Map(); // path → { json, at }
const cacheHits = new Set(); // paths served from it during this render, to check after
let cacheMode = false; // only while a screen is drawn
const CACHE_MAX = 10 * 60e3; const CACHE_FRESH = 15e3;
const NO_CACHE = /^\/api\/(status|sync|version|me|login|setup|savings\/job|raw)/; // live state: always asked
async function api(path, opts = {}) {
  const method = opts.method || 'GET';
  if (method === 'GET' && cacheMode && !opts.fresh && !NO_CACHE.test(path)) {
    const c = apiCache.get(path);
    if (c && Date.now() - c.at < CACHE_MAX) {
      if (Date.now() - c.at > CACHE_FRESH) cacheHits.add(path);
      return JSON.parse(c.json);
    }
  }
  const res = await fetch(path, {
    method,
    headers: opts.body ? { 'Content-Type': 'application/json' } : {},
    body: opts.body ? JSON.stringify(opts.body) : undefined,
    credentials: 'same-origin',
    signal: opts.signal || (method === 'GET' && pageLoad ? pageLoad.signal : undefined),
  });
  if (res.status === 401 && path !== '/api/login') { me = null; showLogin(); throw new Error('login'); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `שגיאה ${res.status}`);
  if (method === 'GET') { if (apiCache.size > 150) apiCache.clear(); apiCache.set(path, { json: JSON.stringify(data), at: Date.now() }); }
  else apiCache.clear();
  return data;
}

/** After a screen was drawn from memory: ask the server again, and draw it again only if something changed
 *  (and the person isn't in the middle of typing or a sheet). */
async function revalidate(paths, seq) {
  const before = paths.map((p) => apiCache.get(p)?.json);
  const ctrl = new AbortController();
  try {
    await Promise.all(paths.map((p) => api(p, { fresh: true, signal: ctrl.signal })));
  } catch { return; }
  const changed = paths.some((p, i) => apiCache.get(p)?.json !== before[i]);
  if (!changed || seq !== renderSeq) return;
  const busy = document.querySelector('.sheet, .sheet-bg, dialog[open]') || /^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement?.tagName || '');
  if (!busy) render();
}

// red only when really over the budget; amber when getting close
const barClass = (pct) => (pct > 100.5 ? 'bad' : pct >= 85 ? 'warn' : '');

function ring(pct, ahead = null) {
  const r = 50; const c = 2 * Math.PI * r;
  const p = Math.max(0, Math.min(100, pct));
  const top = ahead === null ? pct : ahead;
  const color = top >= 100 ? 'url(#gRed)' : top >= 85 ? 'url(#gAmber)' : 'url(#gGreen)';
  const p2 = ahead === null ? 0 : Math.max(p, Math.min(100, ahead));
  return `<svg viewBox="0 0 120 120" aria-hidden="true">
    <defs>
      <linearGradient id="gGreen" x1="0" x2="1"><stop offset="0" stop-color="#3cb878"/><stop offset="1" stop-color="#2f9e66"/></linearGradient>
      <linearGradient id="gAmber" x1="0" x2="1"><stop offset="0" stop-color="#f7c260"/><stop offset="1" stop-color="#f0a030"/></linearGradient>
      <linearGradient id="gRed" x1="0" x2="1"><stop offset="0" stop-color="#f17c7f"/><stop offset="1" stop-color="#e5484d"/></linearGradient>
    </defs>
    <circle cx="60" cy="60" r="${r}" fill="none" stroke="#eef0f7" stroke-width="12"/>
    ${p2 > p ? `<circle cx="60" cy="60" r="${r}" fill="none" stroke="${color}" stroke-opacity="0.32" stroke-width="12" stroke-linecap="round"
      stroke-dasharray="${(c * p2) / 100} ${c}"/>` : ''}
    <circle cx="60" cy="60" r="${r}" fill="none" stroke="${color}" stroke-width="12" stroke-linecap="round"
      stroke-dasharray="${(c * p) / 100} ${c}"/>
  </svg>`;
}

/**
 * One card for the month: the bottom line (income − expenses, expected amounts included on both
 * sides), two tiles (budget used so far, expenses against income) and three sections that open
 * to show where every number comes from – income, fixed, variable.
 */
function monthCard({ f, t, inc, toCome, isNow, daysLeft, plan = null }) {
  const future = Boolean(f?.future);
  const varOpen = future && f?.cardsOpen !== false; // budgets can still fill only while the card bill is open
  const sign = (x) => (x < 0 ? '−' : '+');
  // income with its expected date (from /api/income), matched by name
  const srcBy = new Map(inc.sources.map((x) => [x.name, x]));
  const incLines = f ? f.income.lines : inc.sources.map((x) => ({ name: x.name, icon: x.icon, actual: Number(x.actual), expected: x.expected, value: Number(x.actual), arrived: x.lines > 0 }));
  const incOther = f ? f.income.other : Number(inc.other.actual || 0);
  const income = f ? f.income.total : Number(inc.total);
  const incIn = incLines.filter((x) => x.arrived).reduce((a, x) => a + x.value, 0) + incOther;
  const incSoon = income - incIn;
  const fixedDone = f ? f.fixed.actual : 0;
  const fixedSoon = f ? f.fixed.pending : 0;
  const cats = f ? f.categories.filter((c) => c.value || c.spent) : [];
  const varTotal = cats.reduce((a, c) => a + c.value, 0);
  const varSpent = cats.reduce((a, c) => a + c.spent, 0);
  const out = f ? f.expenses : Number(inc.expenses);
  const left = income - out;

  // tile 1: budget – what already left + fixed still to come, against the budget
  const used = t.spent + toCome;
  const bPct = t.budget ? (used / t.budget) * 100 : null;
  const bLeft = t.budget - used;
  // tile 2: all expected expenses against all expected income
  const iPct = income > 0 ? (out / income) * 100 : null;
  const lvl = (p) => (p > 100.5 ? 'm-bad' : p >= 85 ? 'm-warn' : 'm-ok');
  const tile = (title, pct, foot, cap) => `<div class="mt ${lvl(pct)}">
      <div class="mt-k">${title}</div>
      <div class="mt-p num">${Math.round(pct)}%</div>
      <div class="mt-bar"><i style="width:${Math.min(100, pct)}%"></i></div>
      <div class="mt-f">${foot}</div>
      ${cap ? `<div class="mt-c">${cap}</div>` : ''}
    </div>`;
  const perDay = isNow && bLeft > 0 && daysLeft ? ` · <span class="num">${ils(bLeft / daysLeft)}</span> ליום` : '';
  const budgetTile = bPct === null ? '' : tile('מול התקציב', bPct,
    bLeft < 0 ? `חריגה <b class="num neg">${ils(-bLeft)}</b>` : `נשאר <b class="num pos">${ils(bLeft)}</b>${perDay}`,
    toCome ? 'מה שירד + קבועים שעוד ירדו' : 'מה שירד עד כה');
  const incomeTile = iPct === null ? '' : tile('מול ההכנסות', iPct,
    left < 0 ? `${future ? 'צפוי חסר' : 'חסר'} <b class="num neg">${ils(-left)}</b>` : `${future ? 'צפוי בצד' : 'נשאר בצד'} <b class="num pos">${ils(left)}</b>`,
    future ? 'כל ההוצאות הצפויות' : '');

  const row = (label, val, cls = '', sub = '') => `<div class="brow ${cls}"><span>${label}${sub ? ` <small class="muted">${sub}</small>` : ''}</span><b class="num">${val}</b></div>`;
  const section = (key, icon, name, amount, note, body) => {
    const open = openCats.has(key);
    return `<div class="subacc ${open ? 'open' : ''}" data-acc="${key}">
      <div class="subrow head"><span class="e">${icon}</span>
        <div class="wrap"><div style="display:flex;justify-content:space-between;gap:8px"><span class="n">${name}</span><span class="a num">${amount}</span></div>
          ${note ? `<div class="mc-note">${note}</div>` : ''}</div>
        <span class="chev small">‹</span></div>
      <div class="acc-body" ${open ? '' : 'hidden'}>${body}</div>
    </div>`;
  };

  const estNote = (x) => x.estimated && !x.lines && future
    ? `≈ משוער (${x.estimate.months.length > 1 ? `ממוצע ${x.estimate.months.length} חודשים` : 'כמו החודש הקודם'})` : '';
  const incBody = `<div class="subs">
      ${inc.sources.map((x) => subRow({ key: `inc-${x.id}`, icon: x.icon || '💰', name: x.name, amount: x.actual, budget: x.expected, query: `category=income&source=${x.id}`, lines: x.lines, income: true,
        note: [x.seen_in_balance && isNow ? `נכנס לפי היתרה בבנק (${ils(x.seen_in_balance.amount)}) – השורה עוד לא הופיעה בתנועות`
          : !x.lines && x.expected_date && isNow ? `צפוי ב־${dm(x.expected_date)}` : '', estNote(x)].filter(Boolean).join(' · ') })).join('')}
      ${inc.other.lines ? subRow({ key: 'inc-other', icon: '➕', name: 'הכנסות אחרות', amount: inc.other.actual, budget: null, query: 'category=income&source=other', lines: inc.other.lines, income: true }) : ''}
      <div class="muted" style="font-size:12px;padding:6px 4px">לחיצה על הכנסה מאפשרת לשייך אותה או לסמן „לא הכנסה”.</div>
    </div>`;
  const pend = f ? f.fixed.pendingItems : [];
  const fixedBody = `<div class="bank">
      ${row('✅ כבר ירדו', ils(fixedDone))}
      ${pend.length ? row('⏳ עוד צפויים לרדת', ils(fixedSoon)) : ''}
      ${pend.map((i) => `<div class="brow sub"><span>${esc(i.name)}${i.day ? ` <small class="muted">· ב־${i.day} לחודש</small>` : ''}</span><b class="num">${ils(i.expected)}</b></div>`).join('')}
      <div class="muted" style="font-size:12px;padding:6px 4px">הפירוט המלא – בקטגוריית „לקבועים” למטה.</div>
    </div>`;
  const varBody = `<div class="bank">
      ${cats.map((c) => row(`${esc(c.icon || '')} ${esc(c.name)}`, ils(c.value), '',
        varOpen && c.budget !== null ? (c.spent > c.budget ? 'בפועל, מעל התקציב' : `תקציב · ירד עד כה ${ils(c.spent)}`) : c.budget !== null ? `מתוך ${ils(c.budget)}` : '')).join('')}
      ${varOpen ? '<div class="muted" style="font-size:12px;padding:6px 4px">לכל קטגוריה נספר הגבוה מבין התקציב ומה שכבר ירד – כי סביר שעוד נקנה עד סוף החודש.</div>' : ''}
    </div>`;

  const head = future ? (left < 0 ? 'צפוי חסר' : 'צפוי להישאר') : (left < 0 ? 'חסר' : 'נשאר בצד');
  return `<div class="card hero2 month-card">
    <div class="h-k">${monthLabel(month)} · ${future ? 'צפי לחודש' : 'סיכום החודש'}</div>
    <div class="h-v num ${left < 0 ? 'neg' : 'pos'}">${head} ${ils(Math.abs(left))}</div>
    <div class="h-split">נכנס <b class="num">${ils(income)}</b> · יוצא <b class="num">${ils(out)}</b></div>
    ${future && f?.last_change ? `<button type="button" class="fc-last" id="fcLog">${f.last_change.delta > 0 ? '📈' : '📉'} <b dir="ltr" class="num ${f.last_change.delta > 0 ? 'pos' : 'neg'}">${sign(f.last_change.delta)}${ils(f.last_change.delta)}</b> ${whenShort(f.last_change.at)} · מה השתנה ‹</button>` : ''}
    ${budgetTile || incomeTile ? `<div class="mtiles">${budgetTile}${incomeTile}</div>` : ''}
    <div class="mc-secs">
      ${section('mc-inc', '💼', 'הכנסות', ils(income), incSoon > 0.5 ? `נכנס <span class="num">${ils(incIn)}</span> · צפוי <span class="num">${incLines.some((x) => x.estimated && !x.arrived) ? '≈ ' : ''}${ils(incSoon)}</span>${incLines.some((x) => x.estimated && !x.arrived) ? ' משוער' : ''}` : '', incBody)}
      ${f ? section('mc-fixed', '🧾', 'קבועים', `−${ils(fixedDone + fixedSoon)}`, fixedSoon ? `ירד <span class="num">${ils(fixedDone)}</span> · צפוי <span class="num">${ils(fixedSoon)}</span>` : '', fixedBody) : ''}
      ${f?.planned && (f.planned.items.length || f.planned.spent || plan?.overdue?.length) ? section('mc-plan', '🗓️', 'מתוכננות', `−${ils(f.planned.total)}`,
        f.planned.open ? `${f.planned.spent ? `ירד <span class="num">${ils(f.planned.spent)}</span> · ` : ''}צפוי <span class="num">${ils(f.planned.open)}</span>` : '', planBody(f, plan)) : ''}
      ${f ? section('mc-var', '🛒', 'משתנים', `−${ils(varTotal)}`, varOpen && varTotal - varSpent > 0.5 ? `ירד <span class="num">${ils(varSpent)}</span> · עוד בתקציב <span class="num">${ils(varTotal - varSpent)}</span>` : '', varBody) : ''}
      <div class="brow total ${left < 0 ? 'neg' : 'good'}"><span>${future ? '= צפוי להישאר' : '= נשאר'}</span><b class="num">${sign(left)}${ils(Math.abs(left))}</b></div>
    </div>
    ${future && f?.planned ? '<button type="button" class="mc-add" data-plan-new>＋ הוצאה מתוכננת <small>טיול, מתנה, חידוש מנוי – משהו שיודעים שיגיע החודש</small></button>' : ''}
  </div>`;
}

/** The planned one-time expenses of the month: still expected ⏳, or charged ✅ */
function planBody(f, plan) {
  const items = plan?.items || [];
  const row = (i, late = false) => {
    const done = Boolean(i.tx_id);
    const sub = done ? `ירד ${dayLabel(i.tx_date)} · ${esc(i.tx_description || '')}`
      : late ? `לא הגיע ב${monthLabel(i.month)}` : i.expected_date ? `צפוי ב־${dm(i.expected_date)}` : 'צפוי החודש';
    return `<button type="button" class="brow plan-row" data-plan="${i.id}"><span>${done ? '✅' : late ? '⚠️' : '⏳'} ${esc(i.name)} <small class="muted">${sub}</small></span>
      <b class="num">${ils(done ? i.tx_amount : i.amount)}${done && Math.abs(i.tx_amount - i.amount) >= 1 ? ` <small class="muted">(תוכנן ${ils(i.amount)})</small>` : ''}</b></button>`;
  };
  const extra = f.planned.spent - items.filter((i) => i.tx_id).reduce((a, i) => a + (f.planned.items.find((x) => x.id === i.id)?.counted || 0), 0);
  return `<div class="bank">
      ${items.map((i) => row(i)).join('')}
      ${(plan?.overdue || []).map((i) => row(i, true)).join('')}
      ${extra >= 1 ? `<div class="brow sub"><span>חיובים נוספים שסומנו כמתוכננים</span><b class="num">${ils(extra)}</b></div>` : ''}
      <div class="muted" style="font-size:12px;padding:6px 4px">עד שהחיוב מגיע נספר הסכום המתוכנן. כשמגיע חיוב בסכום דומה – נשאל ב„לסיווג” אם זה הוא.</div>
    </div>`;
}

/** New planned expense, or edit one */
function planSheet({ item = null, month: mo, onDone }) {
  formSheet({
    title: item ? '🗓️ הוצאה מתוכננת' : '🗓️ הוצאה מתוכננת חדשה',
    intro: item ? '' : 'משהו שיודעים שיגיע החודש – נספר בתחזית עד שהחיוב מגיע',
    fields: [
      { name: 'name', label: 'מה זה', value: item?.name || '', placeholder: 'למשל: טיול בני עקיבא', required: true },
      { name: 'amount', label: 'כמה בערך (₪)', type: 'number', value: item?.amount ?? '', required: true },
      { name: 'expected_date', label: 'מתי בערך (לא חובה)', type: 'date', value: item?.expected_date || '' },
      { name: 'pay_via', label: 'איך משלמים', type: 'select', value: item?.pay_via || 'card',
        options: [{ value: 'card', label: '💳 אשראי / ביט / פייבוקס' }, { value: 'bank', label: '💵 מזומן או העברה מהבנק' }],
        hint: 'אשראי, ביט ופייבוקס יורדים מהבנק עם חיוב הכרטיס. מזומן או העברה – ישר מהבנק, ביום ההוצאה.' },
      { name: 'keyword', label: 'מילה בשם החיוב (לא חובה)', value: item?.keyword || '', placeholder: 'למשל: עקיבא',
        hint: 'אם יודעים איך החיוב ייקרא – הוא יקושר לבד. בלי מילה נשאל כשיגיע חיוב בסכום דומה.' },
    ],
    submit: item ? 'שמירה' : 'הוספה',
    onSubmit: async (v) => {
      const body = { name: v.name, amount: Number(v.amount), expected_date: v.expected_date || null, keyword: v.keyword || null, pay_via: v.pay_via || 'card' };
      if (item) await api(`/api/planned/${item.id}`, { method: 'PUT', body });
      else await api('/api/planned', { method: 'POST', body: { ...body, month: mo } });
      toast(item ? '🗓️ נשמר' : '🗓️ נוסף לתכנון החודש');
      onDone?.();
    },
  });
}

/** A planned expense: edit, link its charge, move a late one, delete */
async function planItemSheet(id, mo, onDone) {
  const { items, overdue } = await api(`/api/planned?month=${mo}`);
  const it = [...items, ...overdue].find((x) => String(x.id) === String(id));
  if (!it) return;
  const late = it.month < mo && !it.tx_id;
  const { el, close } = openSheet(`
    <h3>🗓️ ${esc(it.name)}</h3>
    <div class="hint" style="margin-top:-4px">תוכנן ל${monthLabel(it.month)} · <span class="num">${ils(it.amount)}</span>${it.expected_date ? ` · ב־${dm(it.expected_date)}` : ''}${it.keyword ? ` · מזהה: „${esc(it.keyword)}”` : ''}</div>
    ${it.tx_id ? `<a class="card linkrow" href="#tx/${it.tx_id}" data-close><span class="ic">✅</span><span class="lr-t"><b>${esc(it.tx_description)} · <span class="num">${ils(it.tx_amount)}</span></b><small>החיוב ${dayLabel(it.tx_date)}</small></span><span class="chev">‹</span></a>
      <button class="btn ghost block" type="button" data-unlink>זה לא החיוב הזה – לבטל קישור</button>`
    : `<button class="btn brand block" type="button" data-pick>🔗 החיוב כבר הגיע – לבחור אותו</button>
      ${late ? `<button class="btn ghost block" type="button" data-move>להעביר ל${monthLabel(mo)}</button>` : ''}`}
    <button class="btn ghost block" type="button" data-edit>✏️ עריכה</button>
    <button class="btn ghost block" style="color:var(--red)" type="button" data-del>🗑 מחיקה</button>
    <button class="btn ghost block" type="button" data-close>סגירה</button>`);
  const after = () => { close(); onDone?.(); };
  el.querySelector('[data-edit]').onclick = () => { close(); setTimeout(() => planSheet({ item: it, month: mo, onDone }), 220); };
  el.querySelector('[data-del]').onclick = async () => {
    close();
    if (!(await confirmSheet({ title: `למחוק את „${it.name}”?`, text: it.tx_id ? 'החיוב יחזור לקטגוריה שהייתה לו.' : 'הוא יצא מהתכנון של החודש.', ok: 'מחיקה', danger: true }))) return;
    await api(`/api/planned/${it.id}`, { method: 'DELETE' }); toast('🗑 נמחק'); onDone?.();
  };
  el.querySelector('[data-unlink]')?.addEventListener('click', async () => { await api(`/api/planned/${it.id}/unlink`, { method: 'POST' }); toast('בוטל'); after(); });
  el.querySelector('[data-move]')?.addEventListener('click', async () => { await api(`/api/planned/${it.id}`, { method: 'PUT', body: { month: mo } }); toast(`🗓️ עבר ל${monthLabel(mo)}`); after(); });
  el.querySelector('[data-pick]')?.addEventListener('click', async () => {
    close();
    const { candidates } = await api(`/api/planned/${it.id}/candidates`);
    const s2 = openSheet(`<h3>איזה חיוב זה?</h3>
      <div class="hint" style="margin-top:-4px">„${esc(it.name)}” · תוכנן <span class="num">${ils(it.amount)}</span> · הקרובים בסכום ראשונים</div>
      <div class="pick-list">${candidates.map((c) => `<button type="button" class="brow plan-row" data-tx="${c.id}"><span>${esc(c.description)} <small class="muted">${dayLabel(c.txn_date)} · ${esc(source({ provider: c.provider, account_number: c.account_number }))}</small></span><b class="num">${ils(c.amount)}</b></button>`).join('') || '<div class="muted" style="padding:10px 0">אין חיובים מתאימים</div>'}</div>
      <button class="btn ghost block" type="button" data-close>ביטול</button>`);
    s2.el.querySelectorAll('[data-tx]').forEach((b) => {
      b.onclick = async () => { await api(`/api/planned/${it.id}/link`, { method: 'POST', body: { tx_id: Number(b.dataset.tx) } }); toast('🔗 קושר'); s2.close(); onDone?.(); };
    });
  });
}

// "Max" / "כאל + Max" – the card companies of one charge
function cardCompanies(cards = [], expected = []) {
  return [...new Set([...cards, ...expected.map((e) => e.card).filter(Boolean)].map((c) => providerLabel(c.provider)))].join(' + ');
}
/** A long list of names: the first few, the rest behind "+N נוספים" */
function shortList(names, n = 4) {
  if (names.length <= n + 1) return names.map(esc).join(', ');
  return `${names.slice(0, n).map(esc).join(', ')} <details class="more-names"><summary>+${names.length - n} נוספים</summary>${names.slice(n).map(esc).join(', ')}</details>`;
}

const whenShort = (iso) => {
  const t = new Date(iso).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jerusalem' });
  const d = dayLabel(iso);
  return d === 'היום' || d === 'אתמול' ? `${d} ${t}` : `ב־${dm(ilDate(iso))}`;
};
/** Where a change in the log leads: the line itself, the fixed payment, or the category */
function fcItemLink(i) {
  if (i.tx) return `#tx/${i.tx}`;
  const [kind, id] = String(i.key || '').split(':');
  if (!/^\d+$/.test(id || '')) return null;
  if (kind === 'fix') return `#fixed/${id}`;
  if (kind === 'cat') return `#cat/${id}`;
  return null;
}
/** What moved "צפוי להישאר" this month, newest first */
async function forecastLogSheet(mo) {
  const { changes } = await api(`/api/forecast-log?month=${mo}`);
  const sign = (x) => (x < 0 ? '−' : '+');
  openSheet(`<h3>מה שינה את „צפוי להישאר”</h3>
    <div class="hint" style="margin-top:-4px">${monthLabel(mo)} · כל שינוי במספר, ומה גרם לו${changes.some((c) => c.restored) ? '<br>„שוחזר” – נבנה אחר כך לפי תאריכי התנועות, עם התקציבים של היום' : ''}</div>
    <div class="fc-log">${changes.map((c) => `<div class="fc-ch">
        <div class="fc-h"><span>${whenShort(c.at)}${c.restored ? ' <small class="muted" style="font-weight:500">· שוחזר</small>' : ''}</span><span class="muted">מ־<span class="num">${ils(c.before)}</span> ל־<span class="num">${ils(c.after)}</span></span>
          <b class="num ${c.delta > 0 ? 'pos' : 'neg'}">${sign(c.delta)}${ils(c.delta)}</b></div>
        ${c.items.map((i) => {
          const link = fcItemLink(i);
          const inner = `<span class="e">${esc(i.icon || '')}</span><span class="t"><b>${esc(i.name)}</b><small>${esc(i.why)}</small></span>
          <span class="num ${i.delta > 0 ? 'pos' : 'neg'}">${sign(i.delta)}${ils(i.delta)}</span>${link ? '<span class="chev">‹</span>' : ''}`;
          return link ? `<a class="fc-it link" href="${link}" data-close>${inner}</a>` : `<div class="fc-it">${inner}</div>`;
        }).join('')}
      </div>`).join('') || '<div class="muted" style="padding:10px 0">עוד לא היו שינויים</div>'}</div>
    <button class="btn ghost block" type="button" data-close>סגירה</button>`);
}

// ---------- login ----------
function showLogin() {
  $tabs.hidden = true; $avatar.hidden = true; $sync.hidden = true; document.getElementById('searchBtn').hidden = true;
  $app.innerHTML = `
    <div class="login-hero"><img class="logo" src="/icons/icon-192.png" alt=""><h2>התקציב שלנו</h2><div class="muted">כל ההוצאות של הבית במקום אחד</div></div>
    <form class="card form" id="login" autocomplete="on">
      <label>שם<input type="text" name="name" autocomplete="username" required></label>
      <label>סיסמה<input type="password" name="password" autocomplete="current-password" required></label>
      <div class="error" id="err"></div>
      <button class="btn brand block" type="submit">כניסה</button>
    </form>`;
  document.getElementById('login').onsubmit = async (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    try {
      const r = await api('/api/login', { method: 'POST', body: { name: f.get('name'), password: f.get('password') } });
      me = r.user; await boot();
    } catch (err) { document.getElementById('err').textContent = err.message; }
  };
}

// ---------- first run (the install wizard sends the family here with #code=…) ----------
function showSetup(code) {
  $tabs.hidden = true; $avatar.hidden = true; $sync.hidden = true; document.getElementById('searchBtn').hidden = true;
  $app.innerHTML = `
    <div class="login-hero"><img class="logo" src="/icons/icon-192.png" alt=""><h2>ברוכים הבאים! 🎉</h2>
      <div class="muted">השרת שלכם מוכן. נשאר לבחור שם וסיסמה לכניסה לאפליקציה.</div></div>
    <form class="card form" id="setup" autocomplete="on">
      <label ${code ? 'hidden' : ''}>הקוד האישי מההתקנה<input type="text" name="code" value="${esc(code || '')}" autocomplete="off" required></label>
      <label>השם שלך<input type="text" name="name" autocomplete="username" required></label>
      <label>סיסמה לאפליקציה (8 תווים לפחות)<input type="password" name="password" autocomplete="new-password" minlength="8" required></label>
      <div class="error" id="err"></div>
      <button class="btn brand block" type="submit">המשך</button>
    </form>`;
  document.getElementById('setup').onsubmit = async (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    try {
      const r = await api('/api/setup', { method: 'POST', body: { code: f.get('code'), name: f.get('name'), password: f.get('password') } });
      me = r.user;
      location.hash = '#accounts';
      await boot();
    } catch (err) { document.getElementById('err').textContent = err.message; }
  };
}

// ---------- bank / card logins ----------
let accountsTimer = null;
async function screenAccounts(arg) {
  clearTimeout(accountsTimer);
  const [acc, st, bk] = await Promise.all([api('/api/accounts'), api('/api/status'), api('/api/bank-accounts').catch(() => ({ accounts: [] }))]);
  const runs = Object.fromEntries(st.providers.map((p) => [p.provider, p]));
  const busy = acc.syncing || st.running;
  const statusOf = (a) => {
    const r = runs[a.id];
    if (a.broken) return '<span class="bad">✗ צריך להגדיר מחדש</span>';
    if (!r) return busy ? '<span class="muted">🔄 מתחבר…</span>' : (a.company === 'hapoalim' ? '<span class="muted">📱 צריך קוד SMS</span>' : '<span class="muted">עוד לא סונכרן</span>');
    const when = (d) => new Date(d).toLocaleString('he-IL', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jerusalem' });
    return r.success ? `<span class="ok">✓ סונכרן ${when(r.started_at)}</span>${String(r.engine || '').startsWith('new') ? ' <span class="muted">· מנוע חדש</span>' : ''}`
      : `<span class="bad">✗ ${esc(syncErrorText(r))}</span>${r.last_ok_at ? `<br><span class="muted">סנכרון מוצלח אחרון: ${when(r.last_ok_at)}</span>` : ''}
        <br><a class="muted shot-link" href="/api/accounts/${esc(a.id)}/shot" target="_blank" rel="noopener">📸 מה האתר של הבנק הראה</a>
        ${a.source === 'app' && ['INVALID_PASSWORD', 'CHANGE_PASSWORD'].includes(r.error_type) && !busy ? `<br><button class="btn small" type="button" data-creds="${esc(a.id)}">🔑 עדכון סיסמה</button>` : ''}
        ${busy ? '' : `<br><button class="btn small retry-one" data-syncone="${esc(a.id)}" data-name="${esc(a.label)}">🔄 לנסות שוב רק את ${esc(a.label)}</button>`}`;
  };
  const times = (st.syncTimes || '').split(',').filter(Boolean);
  const fresh = !st.providers.some((p) => p.success);
  $app.innerHTML = `
    <div class="month-pick"><button class="round-btn" id="back" aria-label="חזרה">→</button><h2>🏦 בנק, אשראי וסנכרון</h2><span style="width:40px"></span></div>
    <div class="muted" style="margin:0 6px 12px;font-size:13px;line-height:1.6">מחברים כל חשבון פעם אחת. הסיסמאות נשמרות מוצפנות רק בשרת שלכם, והאפליקציה מושכת את ההוצאות לבד.</div>
    <button class="card sync-times" type="button" id="syncTimes"><span>🕐 סנכרון אוטומטי כל יום ב־<b class="num">${times.join(' · ')}</b></span><span class="quiet-link">שינוי</span></button>
    ${acc.accounts.length ? `<button class="btn ghost block" id="syncNow" style="margin-bottom:12px" ${busy ? 'disabled' : ''}>${busy ? '🔄 מסנכרן…' : '🔄 לסנכרן עכשיו'}</button>` : ''}
    <div class="card list">${acc.accounts.map((a) => `
      <div class="lrow acc"><span class="n">${a.kind === 'bank' ? '🏦' : '💳'} ${esc(a.label)} <button class="icon-btn" data-rename="${esc(a.id)}" data-cur="${esc(a.label)}" aria-label="שינוי שם" style="font-size:14px">✏️</button></span>
        <span style="display:flex;gap:6px">
          ${a.company === 'hapoalim' && !(runs[a.id]?.success) ? `<button class="btn small" data-pair="${a.id}">📱 חיבור</button>`
            : !busy && runs[a.id]?.success ? `<button class="icon-btn" data-syncone="${esc(a.id)}" data-name="${esc(a.label)}" aria-label="לסנכרן רק את ${esc(a.label)}">🔄</button>` : ''}
          ${a.source === 'app' ? `<button class="icon-btn" data-delacc="${a.id}" data-name="${esc(a.label)}" aria-label="מחיקה">🗑</button>` : ''}
        </span><small class="accst">${statusOf(a)}</small></div>
      <div class="pairbox" id="pair-${a.id}" hidden></div>`).join('') || '<div class="empty" style="padding:22px">עוד לא חיברתם חשבון</div>'}
    </div>
    ${acc.accounts.some((a) => a.source === 'env') ? `<div class="card" style="padding:14px 16px;margin-bottom:12px">
      <div style="font-weight:600;margin-bottom:4px">📥 חלק מהחשבונות מוגדרים בקובץ בשרת</div>
      <div class="hint" style="margin:0 0 10px">${esc(acc.accounts.filter((a) => a.source === 'env').map((a) => a.label).join(', '))} מוגדרים בקובץ ההגדרות (‎.env), ולכן אי אפשר למחוק אותם או לשנות להם סיסמה מכאן. אפשר להעביר אותם לאפליקציה – הסיסמאות נשמרות מוצפנות, וההיסטוריה והחיבור נשארים כמו שהם.</div>
      <button class="btn ghost block" id="importEnv">📥 להעביר לאפליקציה</button></div>` : ''}
    ${bk.accounts.length ? `<div class="section-title">חשבונות בנק</div>
    <div class="card list">${bk.accounts.map((b) => `
      <div class="lrow acc"><span class="n">${b.business ? '💼' : '🏦'} ${b.name ? `${esc(b.name)} <small class="muted">${esc(b.label)}</small>` : `${esc(b.label)} <small class="muted num">…${esc(String(b.account_number).slice(-4))}</small>`} <button class="icon-btn" data-acname="${esc(b.key)}" data-cur="${esc(b.name || '')}" aria-label="שם לחשבון" style="font-size:14px">✏️</button></span>
        <button class="btn small ${b.business ? 'brand' : 'ghost'}" data-biz="${esc(b.key)}" data-on="${b.business ? 1 : 0}">${b.business ? '💼 עסקי' : 'של הבית'}</button>
        <small class="accst muted">${b.business ? 'מחוץ לתקציב הבית – <a href="#business">למסך העסק ‹</a>' : 'בתקציב הבית'}${b.balance != null ? ` · יתרה <span class="num">${ils(b.balance)}</span>` : ''}</small></div>`).join('')}
    </div>
    <div class="hint" style="margin:-4px 6px 12px">חשבון עסקי לא נכנס לתקציב, לקטגוריות ולתחזית. כסף שעובר ממנו לחשבון הבית נספר כהכנסה – „משיכה מהעסק”. העברות בין חשבונות הבית לא נספרות כהוצאה או כהכנסה.</div>` : ''}
    <div id="addbox"></div>
    <div class="actions">
      <button class="btn brand block" id="addAcc">＋ הוספת בנק או כרטיס אשראי</button>
      ${fresh && acc.accounts.length ? '<a class="btn ghost block" href="#home">סיימתי – לאפליקציה</a>' : ''}
    </div>`;
  document.getElementById('back').onclick = () => (history.length > 1 ? history.back() : (location.hash = '#settings'));
  document.getElementById('addAcc').onclick = () => accountPicker(acc.companies);
  if (document.getElementById('importEnv')) document.getElementById('importEnv').onclick = async () => {
    if (!(await confirmSheet({ title: '📥 להעביר לאפליקציה?', text: 'הפרטים יועתקו מהקובץ בשרת לאפליקציה, מוצפנים. מאותו רגע האפליקציה משתמשת בהעתק שלה, ואפשר למחוק או לשנות סיסמה מכאן. אחר כך אפשר למחוק את השורות מהקובץ ‎.env – זה לא חובה.', ok: 'להעביר' }))) return;
    const r = await api('/api/accounts/import-env', { method: 'POST' });
    toast(r.moved.length ? `✅ הועברו ${r.moved.length} חשבונות` : 'אין מה להעביר'); render();
  };
  if (document.getElementById('syncNow')) document.getElementById('syncNow').onclick = async () => {
    await api('/api/sync-now', { method: 'POST' }); toast('🔄 מסנכרן… זה לוקח כמה דקות'); render();
  };
  $app.querySelectorAll('[data-acname]').forEach((b) => {
    b.onclick = () => formSheet({ title: '✏️ שם לחשבון', fields: [{ name: 'name', label: 'איך לקרוא לו באפליקציה', value: b.dataset.cur, placeholder: 'למשל: החשבון של גבריאלה' }],
      onSubmit: async (v) => {
        await api('/api/bank-accounts/name', { method: 'PUT', body: { account: b.dataset.acname, name: v.name } });
        await loadAcctNames(); toast('✅ נשמר'); render();
      } });
  });
  $app.querySelectorAll('[data-biz]').forEach((b) => {
    b.onclick = async () => {
      const on = b.dataset.on !== '1';
      if (!(await confirmSheet({ title: on ? '💼 חשבון עסקי?' : '🏦 חשבון של הבית?',
        text: on ? 'התנועות שלו ייצאו מהתקציב, מהקטגוריות ומהתחזית, ויופיעו במסך „העסק”. כסף שעובר ממנו לחשבון הבית ייספר כהכנסה.'
          : 'התנועות שלו ייכנסו לתקציב הבית כמו כל חשבון.', ok: on ? 'כן, עסקי' : 'כן, של הבית' }))) return;
      b.disabled = true;
      await api('/api/bank-accounts/business', { method: 'PUT', body: { account: b.dataset.biz, business: on } });
      toast(on ? '💼 סומן כעסקי' : '🏦 חזר לתקציב הבית'); render();
    };
  });
  $app.querySelectorAll('[data-syncone]').forEach((b) => {
    b.onclick = async () => {
      await api(`/api/accounts/${b.dataset.syncone}/sync`, { method: 'POST' });
      toast(`🔄 מסנכרן את ${b.dataset.name}… זה לוקח דקה-שתיים`); render();
    };
  });
  document.getElementById('syncTimes').onclick = () => syncTimesSheet(times, () => render());
  // new login details (a changed password, say) – any time, not only after the bank refused the old one
  const credsSheet = (id) => {
      const a = acc.accounts.find((x) => x.id === id);
      const c = acc.companies.find((x) => x.company === a?.company);
      if (!c) return;
      formSheet({
        title: `🔑 פרטי כניסה – ${a.label}`,
        // a bank password can be short – 'secret' (hidden, no length rule)
        fields: c.fields.map((f) => ({ name: f.name, label: `${f.label}${f.secret ? '' : ' (להשאיר ריק אם לא השתנה)'}`, type: f.secret ? 'secret' : 'text', required: f.secret, placeholder: f.secret ? 'הסיסמה החדשה' : '' })),
        intro: a.company === 'hapoalim' ? 'אחרי השמירה הבנק ישלח קוד ב־SMS – מקלידים אותו כאן, וזהו.' : '',
        onSubmit: async (v) => {
          await api(`/api/accounts/${a.id}/credentials`, { method: 'POST', body: { fields: v } });
          if (a.company === 'hapoalim') { // a new password: pair again with an SMS code, right away
            toast('🔑 נשמר – מתחבר לבנק…');
            if (location.hash === `#accounts/${a.id}`) render(); else location.hash = `#accounts/${a.id}`;
            return;
          }
          toast(`🔄 נשמר – מתחבר ל${a.label}…`); render();
        },
      });
  };
  $app.querySelectorAll('[data-creds]').forEach((b) => { b.onclick = () => credsSheet(b.dataset.creds); });
  const renameSheet = (id, cur) => {
      formSheet({ title: '✏️ שם לחשבון', fields: [{ name: 'label', label: 'איך לקרוא לו באפליקציה', value: cur, placeholder: 'למשל: כאל של דנה' }],
        onSubmit: async (v) => {
          await api('/api/account-labels', { method: 'POST', body: { id, label: v.label } });
          setProviders((await api('/api/me')).providers);
          toast('✅ נשמר'); render(); updateSyncChip();
        } });
  };
  // the pencil: the name, and (for an account set up in the app) the login details
  $app.querySelectorAll('[data-rename]').forEach((b) => {
    b.onclick = () => {
      const a = acc.accounts.find((x) => x.id === b.dataset.rename);
      if (a?.source !== 'app') { renameSheet(b.dataset.rename, b.dataset.cur); return; }
      const { close } = openSheet(`<h3>✏️ ${esc(b.dataset.cur)}</h3>
        <button type="button" class="btn ghost block" data-pick="name">✏️ שינוי השם באפליקציה</button>
        <button type="button" class="btn ghost block" data-pick="creds" style="margin-top:8px">🔑 עדכון סיסמה / פרטי כניסה</button>
        <button type="button" class="btn ghost block" data-pick="x" style="margin-top:8px">ביטול</button>`);
      document.querySelectorAll('#sheet [data-pick]').forEach((x) => {
        x.onclick = () => {
          close();
          setTimeout(() => {
            if (x.dataset.pick === 'name') renameSheet(b.dataset.rename, b.dataset.cur);
            else if (x.dataset.pick === 'creds') credsSheet(b.dataset.rename);
          }, 250);
        };
      });
    };
  });

  $app.querySelectorAll('[data-delacc]').forEach((b) => {
    b.onclick = async () => {
      if (!(await confirmSheet({ title: `להסיר את ${b.dataset.name}?`, text: 'ההוצאות שכבר נמשכו נשארות באפליקציה.', ok: 'הסרה', danger: true }))) return;
      await api(`/api/accounts/${b.dataset.delacc}`, { method: 'DELETE' });
      setProviders((await api('/api/me')).providers); render();
    };
  });
  $app.querySelectorAll('[data-pair]').forEach((b) => { b.onclick = () => pairFlow(b.dataset.pair); });
  if (arg && document.getElementById(`pair-${arg}`)) pairFlow(arg);
  // keep the statuses fresh while something is connecting
  if (busy || acc.accounts.some((a) => !runs[a.id] && a.company !== 'hapoalim')) {
    accountsTimer = setTimeout(() => { if (location.hash.startsWith('#accounts') && !document.querySelector('#addbox form, .pairbox:not([hidden])')) render(); }, 6000);
  }
}

/** The daily sync times: change, add (up to 6), remove (at least 1) */
function syncTimesSheet(cur, onDone) {
  let list = [...cur];
  const draw = () => list.map((t, i) => `<div class="st-row"><input type="time" value="${esc(t)}" data-i="${i}">
      ${list.length > 1 ? `<button type="button" class="icon-btn" data-rm="${i}" aria-label="הסרה">✕</button>` : ''}</div>`).join('');
  const { el, close } = openSheet(`<h3>🕐 מתי לסנכרן?</h3>
    <div class="hint" style="margin-top:-4px">כל יום, לפי שעון ישראל. עדיף שעה אחרי שהבנק מעדכן – למשל בוקר, צהריים וערב.</div>
    <div class="st-list">${draw()}</div>
    ${list.length < 6 ? '<button type="button" class="btn ghost small" data-add>＋ עוד שעה</button>' : ''}
    <div class="error" data-err></div>
    <button class="btn brand block" type="button" data-save>שמירה</button>
    <button class="btn ghost block" type="button" data-close>ביטול</button>`);
  const read = () => { list = [...el.querySelectorAll('.st-list input')].map((i) => i.value).filter(Boolean); };
  const bind = () => {
    el.querySelectorAll('[data-rm]').forEach((b) => { b.onclick = () => { read(); list.splice(Number(b.dataset.rm), 1); redraw(); }; });
  };
  const redraw = () => {
    el.querySelector('.st-list').innerHTML = draw();
    const add = el.querySelector('[data-add]');
    if (add) add.hidden = list.length >= 6;
    bind();
  };
  bind();
  el.querySelector('[data-add]')?.addEventListener('click', () => { read(); list.push('18:00'); redraw(); });
  el.querySelector('[data-close]').onclick = () => close();
  el.querySelector('[data-save]').onclick = async () => {
    read();
    try {
      const r = await api('/api/sync-times', { method: 'PUT', body: { times: list } });
      close(); toast(`✅ יסונכרן ב־${r.times.join(' · ')}`); setTimeout(onDone, 0);
    } catch (e) { el.querySelector('[data-err]').textContent = e.message; }
  };
}

function accountPicker(companies) {
  const box = document.getElementById('addbox');
  const group = (kind, title) => `<div class="section-title">${title}</div><div class="chips">${companies.filter((c) => c.kind === kind).map((c) =>
    `<button class="chip" data-co="${c.company}">${esc(c.label)}</button>`).join('')}</div>`;
  box.innerHTML = `<div class="card" style="padding:6px 14px 14px">${group('bank', '🏦 בנק')}${group('card', '💳 כרטיס אשראי')}</div>`;
  box.scrollIntoView({ behavior: 'smooth', block: 'start' });
  box.querySelectorAll('[data-co]').forEach((b) => { b.onclick = () => accountForm(companies.find((c) => c.company === b.dataset.co)); });
}

function accountForm(c) {
  const box = document.getElementById('addbox');
  box.innerHTML = `<form class="card form" id="accForm" autocomplete="off">
      <div style="font-weight:800;font-size:17px">${esc(c.label)}</div>
      <div class="muted" style="font-size:13px">אותם פרטים שמכניסים באתר של ${esc(c.label)}</div>
      ${c.fields.map((f) => `<label>${esc(f.label)}<input name="${f.name}" type="${f.secret ? 'password' : 'text'}" ${f.name === 'id' || f.name === 'nationalID' || f.name === 'card6Digits' ? 'inputmode="numeric"' : ''} autocomplete="off" required></label>`).join('')}
      <label>שם באפליקציה (לא חובה)<input name="__label" type="text" placeholder="למשל: ${esc(c.label)} של דנה"></label>
      <div class="error" id="accErr"></div>
      <button class="btn brand block" type="submit">שמירה וחיבור</button>
      <button class="btn ghost block" type="button" id="accCancel">ביטול</button>
    </form>`;
  box.scrollIntoView({ behavior: 'smooth', block: 'start' });
  document.getElementById('accCancel').onclick = () => { box.innerHTML = ''; };
  document.getElementById('accForm').onsubmit = async (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    const fields = Object.fromEntries(c.fields.map((x) => [x.name, f.get(x.name)]));
    const btn = e.target.querySelector('button[type=submit]'); btn.disabled = true;
    try {
      const r = await api('/api/accounts', { method: 'POST', body: { company: c.company, fields, label: f.get('__label') } });
      setProviders((await api('/api/me')).providers);
      toast(r.needsPairing ? '📱 עכשיו קוד SMS מהבנק' : '🔄 מתחבר… זה לוקח 1–3 דקות');
      location.hash = r.needsPairing ? `#accounts/${r.id}` : '#accounts';
      render();
    } catch (err) { document.getElementById('accErr').textContent = err.message; btn.disabled = false; }
  };
}

// Hapoalim: the bank sends an SMS code the first time this server logs in
async function pairFlow(id) {
  const box = document.getElementById(`pair-${id}`);
  if (!box) return;
  box.hidden = false;
  clearTimeout(accountsTimer);
  let st = await api(`/api/accounts/${id}/pair`, { method: 'POST' }).catch((e) => ({ status: 'failed', message: e.message }));
  const draw = () => {
    if (!box.isConnected) return;
    if (st.status === 'need_code') {
      box.innerHTML = `<form class="pairform" id="pf-${id}">
          <div>📱 ${st.attempt > 1 ? 'הקוד לא התקבל. הקלידו שוב (או קוד חדש):' : 'הבנק שלח לכם SMS עם קוד. הקלידו אותו כאן:'}</div>
          <input name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="10" required>
          <button class="btn brand" type="submit">שליחה</button></form>`;
      box.querySelector('input').focus();
      box.querySelector(`#pf-${id}`).onsubmit = async (e) => {
        e.preventDefault();
        st = await api(`/api/accounts/${id}/pair/code`, { method: 'POST', body: { code: new FormData(e.target).get('code') } }).catch((er) => ({ status: 'need_code', attempt: st.attempt, message: er.message }));
        draw(); poll();
      };
    } else if (st.status === 'ok') {
      box.innerHTML = `<div class="ok">✅ ${esc(st.message || 'מחובר')}. מושכים עכשיו את ההוצאות…</div>`;
      setTimeout(() => { location.hash = '#accounts'; render(); }, 2500);
    } else if (st.status === 'failed') {
      box.innerHTML = `<div class="bad">✗ ${esc(st.message || 'לא הצליח')}</div><button class="btn small" id="pr-${id}">לנסות שוב</button>`;
      box.querySelector(`#pr-${id}`).onclick = () => pairFlow(id);
    } else {
      box.innerHTML = '<div class="muted">🔄 מתחבר לבנק… (עד דקה)</div>';
    }
  };
  let timer = null;
  const poll = () => {
    clearTimeout(timer);
    if (!box.isConnected || st.status === 'ok' || st.status === 'failed' || st.status === 'need_code') return;
    timer = setTimeout(async () => { st = await api(`/api/accounts/${id}/pair`).catch(() => st); draw(); poll(); }, 2000);
  };
  draw(); poll();
}

// ---------- savings (pension, study fund… at Clal) ----------
const SAV_ICON = { pension: '🏦', study: '🎓', gemel: '💼', life: '🛡️' };
const dmy = (iso) => { const [y, m, d] = String(iso).slice(0, 10).split('-').map(Number); return `${d}.${m}.${String(y).slice(2)}`; };
const signedIls = (x) => `${x < 0 ? '−' : '+'}${ils(x)}`;
let savingsTimer = null;
// Opened from the Android app (a version that can read the SMS code): it adds ?app=otp to the address
try { if (new URLSearchParams(location.search).get('app') === 'otp') sessionStorage.setItem('otpApp', '1'); } catch { /* no storage */ }
const otpApp = () => { try { return sessionStorage.getItem('otpApp') === '1'; } catch { return false; } };
/** The Android app reads the SMS codes of this update and sends them itself (by the update's ticket),
 *  then comes back here. Opening it needs a tap – Chrome doesn't let a page open an app by itself. */
function readSmsInApp(st) {
  const back = encodeURIComponent(`${location.origin}/#savings`);
  location.href = `intent://otp?ticket=${encodeURIComponent(st.ticket)}&back=${back}#Intent;scheme=familybudget;package=com.familybudget.app;end`;
}

function savingsChart(history) {
  const pts = history.filter((h) => h.total > 0);
  if (pts.length < 2) return '';
  const W = 320; const H = 90; const pad = 6;
  const xs = pts.map((h) => new Date(h.at).getTime());
  const ys = pts.map((h) => h.total);
  const [x0, x1] = [Math.min(...xs), Math.max(...xs)];
  const [y0, y1] = [Math.min(...ys), Math.max(...ys)];
  const X = (x) => pad + ((x - x0) / ((x1 - x0) || 1)) * (W - 2 * pad);
  const Y = (y) => H - pad - ((y - y0) / ((y1 - y0) || 1)) * (H - 2 * pad);
  const d = pts.map((h, i) => `${i ? 'L' : 'M'}${X(xs[i]).toFixed(1)},${Y(h.total).toFixed(1)}`).join(' ');
  return `<svg class="sav-chart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">
      <path d="${d}" fill="none" stroke="var(--brand)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
      ${pts.map((h, i) => `<circle cx="${X(xs[i]).toFixed(1)}" cy="${Y(h.total).toFixed(1)}" r="3" fill="var(--brand)"/>`).join('')}
    </svg>
    <div class="sav-chart-x muted"><span>${dmy(pts[0].at)}</span><span>${dmy(pts.at(-1).at)}</span></div>`;
}

/** "הפקדות מול רווחים" of one product: what went in (deposits, transfers) and what the balance has beyond it */
function depositsBlock(x) {
  const d = x.deposits;
  if (!d) return '';
  const s = d.summary;
  const since = s ? (/^\d{4}-/.test(s.since) ? dmy(s.since) : s.since) : '';
  const sub = (label, v, cls = '') => (v ? `<div class="brow sub"><span>${label}</span><b class="num ${cls}">${ils(v)}</b></div>` : '');
  let head = '';
  if (s && s.adds_up) {
    const inPct = Math.max(0, Math.min(100, (s.moneyIn / x.balance) * 100));
    head = `<div class="dep-bar" aria-hidden="true"><i style="width:${inPct.toFixed(1)}%"></i></div>
      <div class="dep-legend"><span><b class="dot in"></b>${s.movedIn ? `נכנס מאז שהכסף עבר לכלל (${since})` : `הופקד מאז ${since}`}</span><b class="num">${ils(s.moneyIn)}</b></div>
      ${sub(`הפקדות${s.employee !== null ? ` <small class="muted">ממך ${ils(s.employee)} · מהמעסיק ${ils(s.employer)}</small>` : ''}`, s.deposits)}
      ${sub('העברות מקופות אחרות', s.transfersIn)}
      ${s.transfersOut ? `<div class="brow sub"><span>העברות החוצה</span><b class="num">−${ils(s.transfersOut)}</b></div>` : ''}
      <div class="dep-legend"><span><b class="dot gr"></b>${s.growth >= 0 ? 'רווח' : 'הפסד'} – מה שיש ביתרה מעבר לזה</span><b class="num ${s.growth >= 0 ? 'pos' : 'neg'}">${signedIls(s.growth)}</b></div>
      <div class="muted dep-note">${x.kind === 'pension' ? 'אחרי דמי ניהול ועלות הביטוחים שבקרן (חלק מכל הפקדה משלם עליהם).' : 'אחרי דמי ניהול.'}${s.movedIn ? ' מה שהכסף הרוויח לפני שעבר לכלל נכלל בסכום שעבר.' : ''}</div>`;
  } else if (s) {
    head = '<div class="muted dep-note">הסכומים שכלל מציגים כאן לא מסתדרים עם היתרה (ההעברות גדולות ממנה) – לכן לא מוצג חישוב. הפירוט למטה.</div>';
  }
  const years = d.years.length ? `<div class="sav-title">הפקדות בכל שנה <small class="muted">(ממך ומהמעסיק, בלי רווחים)</small></div>${d.years.slice().reverse().map((y) => `<div class="brow sub"><span>${esc(y.year)}${y.transfersIn ? ` <small class="muted">+ העברה ${ils(y.transfersIn)}</small>` : ''}</span><b class="num">${ils(y.deposits)}</b></div>`).join('')}` : '';
  const transfers = d.transfers?.length ? `<div class="sav-title">העברות מקופות אחרות</div>${d.transfers.map((t) => `<div class="brow sub"><span>${t.date ? dmy(t.date) : ''} ${esc(t.fund)}</span><b class="num">${ils(t.sum)}</b></div>`).join('')}` : '';
  const st = d.statement ? `<div class="sav-title">השנה הנוכחית לפי כלל${d.statement.to ? ` <small class="muted">עד ${dmy(d.statement.to)}</small>` : ''}</div>${d.statement.rows.filter((r) => Math.abs(r.total) >= 1).map((r) => `<div class="brow sub"><span>${esc(r.title)}</span><b class="num ${r.total < 0 ? 'neg' : ''}">${r.total < 0 ? '−' : ''}${ils(r.total)}</b></div>`).join('')}` : '';
  const fees = d.fees?.filter((f) => f.amount).map((f) => `<div class="brow sub"><span>דמי ניהול השנה${f.percent ? ` <small class="muted">${f.percent}%</small>` : ''}</span><b class="num">${ils(f.amount)}</b></div>`).join('') || '';
  return `<details class="sav-dep"><summary>הפקדות מול רווחים ‹</summary>${head}${st}${fees}${years}${transfers}</details>`;
}

// ---------- comparing the tracks with the market (Ministry of Finance data) ----------
const pct = (x, d = 1) => (x === null || x === undefined ? '—' : `${x > 0 ? '+' : ''}${Number(x).toFixed(d)}%`);
const feeTxt = (x) => (x === null || x === undefined ? '—' : `${Number(x).toFixed(2)}%`);
const periodTxt = (p) => (p ? `${String(p).slice(4)}/${String(p).slice(0, 4)}` : '');
const KIND_WORD = { pension: 'פנסיה', study: 'קרן השתלמות', gemel: 'קופת גמל', life: 'ביטוח' };
const chip = (tone, text) => `<span class="vchip ${tone}">${text}</span>`;
const shortName = (name) => String(name || '').replace(/\s*[-–]\s*/g, ' ');
async function screenCompare() {
  $app.innerHTML = '<div class="loading">טוען את נתוני משרד האוצר… (בפעם הראשונה עד חצי דקה)</div>';
  let v;
  let showAll = false; let minAge = 0;
  try { showAll = localStorage.getItem('cmpShowAll') === '1'; minAge = Number(localStorage.getItem('cmpMinAge')) || 0; } catch { /* no storage */ }
  const qs = new URLSearchParams({ ...(showAll ? { all: '1' } : {}), ...(minAge ? { minAge: String(minAge) } : {}) }).toString();
  try { v = await api(`/api/funds/compare${qs ? `?${qs}` : ''}`); } catch (e) {
    if (e.name === 'AbortError') throw e;
    $app.innerHTML = `<div class="card"><a href="#savings" class="muted">‹ חסכונות</a><div class="empty"><span class="big">📡</span>${esc(e.message)}</div></div>`;
    return;
  }
  const back = '<a href="#savings" class="muted">‹ חסכונות</a>';
  if (v.empty || !v.groups.length) { $app.innerHTML = `<div class="card cmp-head">${back}<div class="empty">עדיין אין נתונים מכלל – עדכנו קודם בלשונית החסכונות.</div></div>`; return; }
  const G = v.groups.filter((g) => g.found);
  const name = (g) => `${KIND_WORD[g.kind] || ''} · ${shortName(g.me.name)}`;
  const yrs = (n) => (n === 5 ? '5 השנים האחרונות' : n === 3 ? '3 השנים האחרונות' : 'השנה האחרונה');
  const inYrs = (n) => (n === 1 ? 'בשנה האחרונה' : `ב־${yrs(n)}`);

  // ---- the short answers ----
  const urgent = G.filter((g) => g.verdict.move === 'yes');
  const check = G.filter((g) => g.verdict.move === 'check');
  const qMove = urgent.length
    ? { tone: 'bad', a: 'כן, שווה לשקול', why: `${urgent.map((g) => shortName(g.me.name)).join(', ')} – לאורך זמן בשליש התחתון` }
    : check.length ? { tone: 'warn', a: 'לא דחוף', why: `שווה להציץ ב${check.map((g) => shortName(g.me.name)).join(', ')}` }
      : { tone: 'good', a: 'לא', why: 'אף מסלול לא מפגר לאורך זמן' };
  const co = v.company;
  const qCo = co ? { tone: co.answer === 'good' ? 'good' : co.answer === 'middle' ? 'warn' : 'bad', a: co.answer === 'good' ? 'כן' : co.answer === 'middle' ? 'בינונית' : 'חלשה', why: `המסלולים שלכם ב${esc(co.company)} בממוצע ${co.score >= 60 ? 'בצד הטוב' : co.score >= 35 ? 'באמצע' : 'בצד החלש'} מול החברות האחרות` } : null;
  const mg = v.mortgage;
  const qMort = !mg ? null : mg.rate === null || mg.rate === undefined
    ? { tone: 'muted', a: 'צריך את הריבית', why: 'הזינו את ריבית המשכנתא למטה' }
    : mg.answer === 'keep' ? { tone: 'good', a: 'לא, להשאיר', why: `הקרנות מרוויחות בממוצע ${mg.expected}% בשנה, המשכנתא עולה ${mg.rate}%` }
      : mg.answer === 'close' ? { tone: 'warn', a: 'שווה לשקול', why: `המשכנתא (${mg.rate}%) עולה יותר ממה שהקרנות הרוויחו בממוצע (${mg.expected}%)` }
        : { tone: 'warn', a: 'על הגבול', why: `${mg.expected}% מול ${mg.rate}% – הפער קטן` };
  const high = G.filter((g) => g.verdict.fees === 'high');
  const qFee = { tone: high.length ? 'warn' : 'good', a: high.length ? 'יש מה לשפר' : 'בסדר', why: high.length ? `גבוהים מהממוצע ב${high.map((g) => shortName(g.me.name)).join(', ')}` : 'לא גבוהים מהממוצע של מסלולים דומים' };
  const qa = (icon, q, x, href) => (x ? `<a class="qa" href="${href}"><span class="qi">${icon}</span><span class="qq"><b>${q}</b><small>${x.why}</small></span>${chip(x.tone, x.a)}</a>` : '');

  // ---- tracks as bars (one per track, its return over the period k); each bar opens the track ----
  const raceDg = (k) => (k === 'y3' || k === 'y5' ? 0 : 1);
  // the whole name, on its own line above the bar (names differ in their last words – those must show)
  const raceName = (f, g) => (f.id === g.me.id ? `אתם <small class="muted">· ${esc(shortName(f.name))}</small>` : esc(shortName(f.name)));
  const BEST_P = [['m1', 'החודש'], ['m3', '3 חודשים'], ['m6', 'חצי שנה'], ['y12', '12 חודשים'], ['y3', '3 שנים'], ['y5', '5 שנים']];
  const raceList = (list, g, k, { medals = false, num = null, sub = null } = {}) => {
    const meFull = { ...g.me, ...g.mine };
    const max = Math.max(...list.map((f) => Math.abs(f.v)), 0.1);
    return `<div class="race ${medals ? 'medals' : ''}">${list.map((f, i) => {
      const mine = f.id === g.me.id;
      const d = mine ? { ...meFull, ...f } : f;
      return `<details class="rdet"><summary class="rrow ${mine ? 'me' : ''}">
          <span class="rname">${medals ? `${['🥇', '🥈', '🥉'][i] || ''} ` : ''}${raceName(f, g)}${sub ? sub(f) : ''}</span><span class="rbar"><i class="${f.v < 0 ? 'neg' : ''}" style="width:${Math.max(4, (Math.abs(f.v) / max) * 100).toFixed(0)}%"></i></span>
          <b class="num">${num ? num(f) : pct(f.v, raceDg(k))}</b><span class="chev small">‹</span></summary>
          <div class="mt-body"><div style="font-weight:700;font-size:14px">${esc(shortName(d.name))}</div><div class="muted" style="font-size:12.5px">${esc(coName(d.company))}${d.sub ? ` · ${esc(d.sub)}` : ''}</div>
            ${profileBar(d.profile)}${stats(d)}${metricsGrid(d)}${spark(d.months)}${mine ? '' : vsMine({ ...d, mine: false }, g)}${pcList(d)}
            ${mine ? '' : `<div class="trk-acts">${pinOf(g)?.id === d.id ? '<button type="button" class="btn ghost small" data-unpin>✕ להפסיק להשוות מולו</button>' : `<button type="button" class="btn ghost small" data-pin="${esc(d.id)}">📌 להשוות מולו</button>`}${hideBtn(d)}</div>`}</div></details>`;
    }).join('')}</div>`;
  };
  const hideBtn = (f) => `<button type="button" class="btn ghost small" data-hide="${esc(f.id)}" data-hname="${esc(f.name)}" data-hco="${esc(f.company)}">🙈 להסתיר</button>`;
  // a track picked to compare with, besides yours – kept on this phone, per fund
  const pinKey = (g) => `cmpPin:${g.kind}:${g.me.id}`;
  const pinOf = (g) => { try { return JSON.parse(localStorage.getItem(pinKey(g)) || 'null'); } catch { return null; } };
  const setPin = (g, f) => { try { if (f) localStorage.setItem(pinKey(g), JSON.stringify(f)); else localStorage.removeItem(pinKey(g)); } catch { /* no storage */ } };
  // steadiness in plain words, next to the number: how smooth the ride was, and what its worst month looked like
  const rideOf = (f) => {
    if (f.sharpe == null) return '';
    const word = f.sharpe >= 1 ? '🟢 נסיעה חלקה' : f.sharpe >= 0.5 ? '🟡 נסיעה בינונית' : '🔴 נסיעה משקשקת';
    const ms = (f.months || []).filter((m) => m.y != null);
    const worst = ms.length ? Math.min(...ms.map((m) => m.y)) : null;
    const downs = ms.filter((m) => m.y < 0).length;
    return `<small class="rride">יציבות <b dir="ltr">${f.sharpe}</b> · ${word}${worst !== null && ms.length >= 6 ? ` · החודש הכי גרוע <b dir="ltr">${worst >= 0 ? '+' : ''}${Math.round(worst * 10) / 10}%</b> · ירד ב־${downs} מתוך ${ms.length} חודשים` : ''}</small>`;
  };
  const fx1 = (v, d = 1) => (v == null ? '—' : `${v >= 0 ? '+' : '−'}${Math.abs(Math.round(v * 10 ** d) / 10 ** d)}%`);
  const metricsGrid = (f, cons) => {
    const t = (lbl, v, hint, cls = '', ltr = true) => `<div class="mg-t ${cls}"><small>${lbl}</small><b class="num"${ltr ? ' dir="ltr"' : ''}>${v}</b><i>${hint}</i></div>`;
    const tiles = [
      f.sharpe != null && t('שארפ', `${f.est?.sharpe ? '≈' : ''}${f.sharpe}`, `רווח על כל התנודות · מעל 1 טוב${f.est?.sharpe ? ' · ≈ חישוב שלנו (משרד האוצר לא פרסם)' : ''}`, f.sharpe >= 1 ? 'good' : f.sharpe < 0.5 ? 'bad' : ''),
      f.sortino != null && t('סורטינו', f.sortino, 'רווח על כל הירידות בלבד · גבוה = יורד מעט', f.sortino >= 1.5 ? 'good' : f.sortino < 0.7 ? 'bad' : ''),
      f.dd != null && t('ירידה מקסימלית', fx1(f.dd), `מהשיא עד השפל · על ${f.riskMonths} חודשים${f.riskFrom ? ` מ־${f.riskFrom % 100}/${Math.floor(f.riskFrom / 100)}` : ''}${f.riskFrom > 202212 ? ' – בלי 2022, שנה של ירידות חדות' : ''}`, f.dd > -10 ? 'good' : f.dd < -20 ? 'bad' : ''),
      t('מבחן 2022', f.y2022 != null ? fx1(f.y2022) : 'לא היה קיים', f.y2022 != null ? `כל שנת 2022, שבה רוב השווקים ירדו${f.recover != null ? ` · מהירידה הכי עמוקה חזר לשיא אחרי ${f.recover} חודשים` : f.dd != null && f.dd < -1 ? ' · עוד לא חזר לשיא' : ''}` : 'אין לו נתונים מ־2022', f.y2022 == null ? '' : f.y2022 > -8 ? 'good' : f.y2022 < -15 ? 'bad' : '', f.y2022 != null),
      f.worst != null && t('החודש הכי גרוע', fx1(f.worst), `ירד ב־${f.downs} מתוך ${f.riskMonths} חודשים`),
      f.calmar != null && t('קלמר', f.calmar, 'תשואה לשנה ÷ הירידה המקסימלית · גבוה = שווה את הסיכון', f.calmar >= 1 ? 'good' : ''),
      f.alpha != null && t('אלפא', fx1(f.alpha, 2), 'כמה הרוויח מעבר לשוק עצמו (משרד האוצר)', f.alpha > 0 ? 'good' : f.alpha < 0 ? 'bad' : ''),
      cons && t('עקביות', `${cons.above}/${cons.of}`, 'חודשים מעל אמצע הקבוצה', cons.above / cons.of >= 0.6 ? 'good' : cons.above / cons.of < 0.4 ? 'bad' : '', false),
      f.fee != null && t('דמי ניהול', `${f.fee}%`, 'מהצבירה, ממוצע בפועל'),
      f.ageY != null && t('ותק', `${f.agePlus ? `${f.ageY}+` : f.ageY} ש׳`, f.agePlus ? `יש לו תשואה ל־${f.ageY} שנים` : 'כמה שנים יש לו נתונים', f.ageY >= 5 ? 'good' : f.ageY < 3 ? 'bad' : '', false),
      f.assets != null && t('גודל', `₪${f.assets >= 1000 ? `${Math.round(f.assets / 100) / 10} מיליארד` : `${Math.round(f.assets)} מיליון`}`, 'כמה כסף מנוהל בו', '', false),
    ].filter(Boolean);
    return tiles.length ? `<div class="mg">${tiles.join('')}</div>` : '';
  };
  const valOf = (f, k) => (f[k] ?? (k === 'm1' ? f.months?.at(-1)?.y ?? f.m1 : null));
  // ---- a track: what it holds, its numbers, pros and cons, the similar ones and other ways ----
  const profileBar = (pr) => {
    if (!pr || pr.stock === null) return '';
    const row = (lbl, v, cls) => (v === null || v === undefined ? '' : `<div class="pf-row"><span>${lbl}</span><span class="pf-bar"><i class="${cls}" style="width:${Math.max(2, Math.min(100, v)).toFixed(0)}%"></i></span><b class="num">${Math.round(v)}%</b></div>`);
    return `<div class="pf">${row('מניות', pr.stock, 's')}${row('בחו״ל', pr.foreign, 'f')}${row('במט״ח', pr.fx, 'x')}
      ${pr.guessed ? '<div class="pf-note">≈ הערכה לפי שם המסלול – משרד האוצר לא פרסם את התמהיל</div>' : ''}</div>`;
  };
  const stat = (lbl, v, extra = '') => `<div class="st"><small>${lbl}</small><b class="num ${typeof v === 'number' ? (v >= 0 ? 'pos' : 'neg') : ''}">${typeof v === 'number' ? pct(v, Math.abs(v) < 10 ? 1 : 0) : v}</b>${extra}</div>`;
  const stats = (f) => `<div class="tc-stats">
      ${stat('12 חודשים', f.y12 ?? '—')}${stat('3 שנים', f.y3 ?? '—')}${stat('5 שנים', f.y5 ?? '—')}
      ${stat('דמי ניהול', f.fee !== null && f.fee !== undefined ? `${f.fee}%` : '—')}${stat('תנודתיות', f.sd !== null && f.sd !== undefined ? `${f.sd}` : '—')}</div>`;
  const pcList = (x) => (x && (x.pros?.length || x.cons?.length) ? `<div class="pc">
      ${(x.pros || []).map((t) => `<div class="pc-i pro">✓ ${esc(t)}</div>`).join('')}
      ${(x.cons || []).map((t) => `<div class="pc-i con">! ${esc(t)}</div>`).join('')}</div>` : '');
  const alt = (f, title = '', g = null) => `<details class="alt">
      <summary><div class="alt-h"><span><b>${esc(shortName(f.name))}</b><small>${esc(String(f.company || '').replace(/\s*(בע"?מ|פנסיה וגמל|גמל ופנסיה|חברה לניהול.*)$/g, '').trim())}${title ? ` · ${esc(title)}` : ''}</small></span>
        <span class="alt-n"><b class="num ${(f.avg5 ?? f.y3 ?? f.y12 ?? 0) >= 0 ? 'pos' : 'neg'}">${f.avg5 !== null && f.avg5 !== undefined ? `${pct(f.avg5, 1)}<small>לשנה · 5 ש׳</small>` : f.y3 !== null && f.y3 !== undefined ? `${pct(f.y3, 0)}<small>3 שנים</small>` : `${pct(f.y12, 1)}<small>12 ח׳</small>`}</b></span></div></summary>
      <div class="mt-body">${f.sub ? `<div class="muted" style="font-size:12.5px">התמחות: ${esc(f.sub)}${f.assets ? ` · מנהל ${ils(f.assets * 1e6)}` : ''}</div>` : ''}
      ${profileBar(f.profile)}${stats(f)}${spark(f.months)}${g ? vsMine(f, g) : ''}${pcList(f)}</div></details>`;
  // 12 small bars: each month's return (the last one is this month)
  const spark = (ms = []) => {
    const v = ms.filter((x) => x.y !== null);
    if (v.length < 3) return '';
    const max = Math.max(...v.map((x) => Math.abs(x.y)), 0.1);
    const SHORT = ['ינו׳', 'פבר׳', 'מרץ', 'אפר׳', 'מאי', 'יוני', 'יולי', 'אוג׳', 'ספט׳', 'אוק׳', 'נוב׳', 'דצמ׳'];
    const mo = (p) => Number(String(p).slice(4));
    const yy = (p) => String(p).slice(2, 4);
    // names only at the two ends; a new year starts at the dashed line
    const lbl = (x, i) => (i === 0 || i === v.length - 1 ? `${SHORT[mo(x.p) - 1]} ${yy(x.p)}` : '');
    const first = v[0].p; const last = v.at(-1).p;
    return `<div class="tc-sub">חודש אחרי חודש <small>מ${MONTHS[mo(first) - 1]} ${String(first).slice(0, 4)} (מימין) עד ${MONTHS[mo(last) - 1]} ${String(last).slice(0, 4)} (משמאל)</small></div>
      <div class="spark">${v.map((x, i) => `<span class="${i > 0 && mo(x.p) === 1 ? 'ny' : ''}" title="${MONTHS[mo(x.p) - 1]} ${String(x.p).slice(0, 4)}: ${pct(x.y)}"><b class="u">${x.y >= 0 ? `<i style="height:${Math.max(4, (x.y / max) * 100).toFixed(0)}%"></i>` : ''}</b><b class="d">${x.y < 0 ? `<i style="height:${Math.max(4, (-x.y / max) * 100).toFixed(0)}%"></i>` : ''}</b>${lbl(x, i) ? `<small>${lbl(x, i)}</small>` : ''}</span>`).join('')}</div>`;
  };
  const vsMine = (f, g) => {
    if (f.mine) return '';
    // both numbers side by side: this track, then yours – green when this one earned more
    const d = (k, lbl, dg = 1) => (f[k] === null || f[k] === undefined || g.me[k] === null || g.me[k] === undefined ? ''
      : `<div class="bl"><span class="t">${lbl}</span><span class="vs"><b class="num ${f[k] >= g.me[k] ? 'pos' : 'neg'}">${pct(f[k], dg)}</b><small>מול</small><b class="num">${pct(g.me[k], dg)}</b><small>אצלכם</small></span></div>`);
    const fee = f.fee !== null && f.fee !== undefined && g.me.fee !== null && g.me.fee !== undefined
      ? `<div class="bl"><span class="t">דמי ניהול (ממוצע בקרן)</span><span class="vs"><b class="num">${f.fee}%</b><small>מול</small><b class="num">${g.me.fee}%</b><small>אצלכם</small></span></div>` : '';
    const rows = d('y12', '12 חודשים') + d('y3', '3 שנים', 0) + d('y5', '5 שנים', 0) + fee;
    return rows ? `<div class="tc-sub">המסלול הזה מול שלכם <small>ירוק – הוא הרוויח יותר, אדום – פחות</small></div><div class="bill-lines">${rows}</div>` : '';
  };
  // ---- the last month: who earned the most, in this company and in all of them (same kind of fund) ----
  const coName = (c) => String(c || '').replace(/\s*(בע"?מ|פנסיה וגמל|גמל ופנסיה|חברה לניהול.*)$/g, '').trim();
  // ---- if you changed the kind of investment: the best track of each other kind, average a year, next to yours ----
  const yrTxt = (y) => (y ? `${pct(y.v)}<small>לשנה · ${y.years === 1 ? '12 ח׳' : `${y.years} ש׳`}</small>` : '—');
  const otherWays = (g, open = false) => {
    if (!g.others?.length) return '';
    const mine = g.myYearly;
    const rows = g.others.map((o) => {
      const f = o.best;
      const same = mine && f.yr && mine.years === f.yr.years;
      const diff = same ? Math.round((f.yr.v - mine.v) * 10) / 10 : null;
      // side by side, every period: yours, the steadiest of this kind, and the one that earned the most
      const P = [['m3', '3 ח׳'], ['m6', 'חצי שנה'], ['y12', 'שנה'], ['y3', '3 ש׳'], ['y5', '5 ש׳']].filter(([k]) => f[k] != null || o.top?.[k]);
      const cell = (v, mineV) => (v == null ? '<td class="muted">–</td>'
        : `<td class="num ${v >= 0 ? 'pos' : 'neg'}${mineV != null && v > mineV ? ' win' : ''}" dir="ltr">${v >= 0 ? '+' : ''}${Math.round(v * 10) / 10}%</td>`);
      const tops = P.map(([k]) => o.top?.[k]);
      const oneTop = tops.every((t) => !t || t.id === f.id);
      const table = P.length ? `<table class="vs-t"><thead><tr><th></th>${P.map(([, l]) => `<th>${l}</th>`).join('')}</tr></thead><tbody>
          <tr class="me"><th>שלכם</th>${P.map(([k]) => cell(g.me?.[k], null)).join('')}</tr>
          <tr><th>${oneTop ? 'הכי טוב בסוג' : 'הכי יציב'}<small>${esc(shortName(f.name))}</small></th>${P.map(([k]) => cell(f[k], g.me?.[k])).join('')}</tr>
          ${oneTop ? '' : (() => {
            // one name in the row's title when it's the same track in every period; else the company under each number
            const ids = [...new Set(tops.filter(Boolean).map((t) => t.id))];
            const one = ids.length === 1 ? tops.find(Boolean) : null;
            return `<tr><th>הכי רווחי<small>${one ? esc(shortName(one.name)) : 'לפי תקופה'}</small></th>${P.map(([k], i) => (tops[i]
              ? `<td class="num ${tops[i].v >= 0 ? 'pos' : 'neg'}${g.me?.[k] != null && tops[i].v > g.me[k] ? ' win' : ''}" dir="ltr">${tops[i].v >= 0 ? '+' : ''}${Math.round(tops[i].v * 10) / 10}%${one ? '' : `<small dir="rtl">${esc(coName(tops[i].company))}</small>`}</td>` : '<td class="muted">–</td>')).join('')}</tr>`;
          })()}
        </tbody></table>
        <div class="muted vs-note">${oneTop ? 'אותו מסלול גם הכי רווחי וגם הכי יציב בסוג הזה.' : '"הכי יציב" – הרוויח הכי הרבה ביחס לתנודות (מדד שארפ). "הכי רווחי" – הרוויח הכי הרבה, בלי להתחשב בתנודות; בכל תקופה יכול להיות מסלול אחר.'} ירוק מודגש = יותר מכם.</div>` : '';
      return `<div class="alt-wrap">${table ? `<div class="alt-vs"><div class="alt-vs-h"><b>${esc(o.title)}</b><small>${o.count} מסלולים מהסוג הזה</small></div>${table}</div>` : ''}<details class="alt ow"><summary><div class="alt-h"><span><b>${table ? 'עוד על' : esc(o.title)}${table ? ` ${esc(shortName(f.name))}` : ''}</b><small>${table ? esc(coName(f.company)) : `הכי טוב בסוג: ${esc(shortName(f.name))} · ${esc(coName(f.company))}`}</small></span>
          <span class="alt-n"><b class="num ${(f.yr?.v ?? 0) >= 0 ? 'pos' : 'neg'}">${yrTxt(f.yr)}</b>${diff !== null ? `<small class="${diff >= 0 ? 'pos' : 'neg'}">${Math.abs(diff)}% ${diff >= 0 ? 'יותר' : 'פחות'} מכם</small>` : ''}</span></div></summary>
        <div class="mt-body"><div class="muted" style="font-size:12.5px">${esc(o.title)} · ${o.count} מסלולים מהסוג הזה בכל החברות · נבחר הטוב ביותר ביחס לתנודות</div>
          ${profileBar(f.profile)}${stats(f)}${spark(f.months)}${vsMine({ ...f, mine: false }, g)}${pcList(f)}</div></details></div>`;
    }).join('');
    if (open) {
      return `<div class="tc-sec">אם הייתם משנים את סוג ההשקעה <small>המסלול שלכם: <b>${esc(g.myKind || g.peerKind || 'סוג אחר')}</b>${mine ? ` · <span class="num" dir="ltr">${pct(mine.v)}</span> לשנה (${mine.years === 1 ? '12 ח׳' : `${mine.years} ש׳`})` : ''}</small></div>
        <div class="muted" style="font-size:12.5px;margin:4px 0 8px">לכל סוג השקעה – המסלול הכי טוב שלו (ביחס לתנודות), עם התשואה הממוצעת לשנה, ולידו כמה זה יותר או פחות מכם. להשוואה, לא המלצה: סוג עם יותר מניות מרוויח יותר לאורך זמן אבל גם יורד יותר בשנים רעות.</div>${rows}`;
    }
    return `<details class="ways"><summary class="tc-sec">🔀 אם הייתם משנים את סוג ההשקעה <span class="chev small">‹</span>
        <small>המסלול שלכם: <b>${esc(g.myKind || g.peerKind || 'סוג אחר')}</b>${mine ? ` · <span class="num" dir="ltr">${pct(mine.v)}</span> לשנה (${mine.years === 1 ? '12 ח׳' : `${mine.years} ש׳`})` : ''}</small></summary>
      <div class="muted" style="font-size:12.5px;margin:4px 0 8px">לכל סוג השקעה – המסלול הכי טוב שלו (ביחס לתנודות), עם התשואה הממוצעת לשנה, ולידו כמה זה יותר או פחות מכם. להשוואה, לא המלצה: סוג עם יותר מניות מרוויח יותר לאורך זמן אבל גם יורד יותר בשנים רעות.</div>
      ${rows}</details>`;
  };
  // ---- the mortgage ----
  const mortCard = !mg ? '' : `<div class="card tcard" id="mort">
    <div class="ttitle">🏠 לסגור את המשכנתא עם קרנות ההשתלמות?</div>
    <div class="muted tsub">כל קרנות ההשתלמות: ${ils(mg.balance)}${mg.proxy ? ' · למסלול החדש לקחנו את הממוצע של מסלולים דומים' : ''}</div>
    <form class="mrate" id="mrate"><label>ריבית המשכנתא שלכם (ממוצעת, בשנה)<span><input name="rate" inputmode="decimal" value="${mg.rate ?? ''}" placeholder="למשל 4.5"> %</span></label><button class="btn ghost small" type="submit">חישוב</button></form>
    ${mg.rate ? `<div class="mbars">
        <div><span>הקרנות מרוויחות בשנה (בממוצע)</span><span class="rbar"><i class="g" style="width:${Math.min(100, (mg.earnYear / Math.max(mg.earnYear, mg.costYear)) * 100).toFixed(0)}%"></i></span><b class="num">${ils(mg.earnYear)}</b></div>
        <div><span>אותו סכום במשכנתא עולה בשנה</span><span class="rbar"><i class="r" style="width:${Math.min(100, (mg.costYear / Math.max(mg.earnYear, mg.costYear)) * 100).toFixed(0)}%"></i></span><b class="num">${ils(mg.costYear)}</b></div>
      </div>
      <div class="mans">${mg.answer === 'keep' ? `🟢 <b>עדיף להשאיר.</b> בממוצע הקרנות הרוויחו ${mg.expected}% בשנה – יותר מה־${mg.rate}% שהמשכנתא עולה, והרווח בהשתלמות פטור ממס.`
        : mg.answer === 'close' ? `🟡 <b>שווה לשקול לסגור חלק.</b> המשכנתא עולה ${mg.rate}% בשנה בוודאות, והקרנות הרוויחו בממוצע רק ${mg.expected}%.`
          : `🟡 <b>על הגבול.</b> ${mg.expected}% מול ${mg.rate}% – הפער קטן. המשכנתא עולה בוודאות, התשואה לא מובטחת.`}</div>` : ''}
    <div class="muted cmp-fee">לפני שמחליטים: רק כסף שכבר נזיל (6 שנים) · בפירעון מוקדם יכולה להיות עמלה · זו ממוצע של העבר, לא הבטחה. כדאי לבדוק עם יועץ.</div>
  </div>`;

  // ---- what lower fees are worth: today a year, and after N years (the saving stays in and grows) ----
  const feeRows = G.map((g, i) => {
    const f = g.fees || {};
    const est = f.mine === null || f.mine === undefined;
    const cur = est ? f.fundAvg : f.mine;
    if (cur === null || cur === undefined || !g.balance) return null;
    const low = f.peersLow ?? f.peersAvg;
    const tgt = low !== null && low !== undefined && low < cur ? low : Math.max(0, Math.round((cur - 0.1) * 100) / 100);
    const dep = g.isPension || g.kind === 'pension';
    const dCur = dep ? f.fundDeposit : null;
    const dLow = dep ? f.peersDepositLow ?? f.peersDepositAvg : null;
    const dTgt = dCur !== null && dCur !== undefined ? (dLow !== null && dLow !== undefined && dLow < dCur ? dLow : dCur) : null;
    return { i, g, est, cur, tgt, dCur, dTgt, yearly: f.yearly || 0 };
  }).filter(Boolean);
  const feeCard = !feeRows.length ? '' : `<div class="card tcard" id="fees">
    <div class="ttitle">💸 כמה שווה להוריד דמי ניהול?</div>
    <div class="muted">מה שנחסך נשאר בקרן וממשיך להרוויח – לכן הפער גדל עם השנים</div>
    <div class="fee-total"><small>בעוד <span data-fy>20</span> שנה יהיה לכם בערך</small><b class="num" id="feeSum">—</b><small id="feeNow"></small></div>
    <div class="fee-ctl">
      <label>שנים <select id="feeYears">${[10, 15, 20, 25, 30, 35].map((y) => `<option ${y === 20 ? 'selected' : ''}>${y}</option>`).join('')}</select></label>
      <label>תשואה בשנה <select id="feeRet">${[3, 4, 5, 6, 7].map((r) => `<option value="${r}" ${r === 5 ? 'selected' : ''}>${r}%</option>`).join('')}</select></label>
    </div>
    ${feeRows.map((r) => `<div class="fee-row" data-i="${r.i}">
      <div class="fee-name"><b>${esc(shortName(r.g.me.name))}</b> <small class="muted">${esc(r.g.holders.join(' + '))} · ${ils(r.g.balance)}${r.yearly ? ` · מפקידים ~${ils(r.yearly)} בשנה` : ''}</small></div>
      <div class="fee-in">
        <label>מהצבירה עכשיו<input type="number" step="0.01" min="0" max="3" data-k="cur" value="${r.est ? '' : r.cur}" placeholder="לא ידוע"><small>%${r.est ? ' · הזינו מהדוח השנתי' : ' · לפי כלל'}</small></label>
        <label>היעד שלכם<input type="number" step="0.01" min="0" max="3" data-k="tgt" value="${r.tgt}"><small>%</small></label>
      </div>
      ${r.dCur !== null && r.dCur !== undefined ? `<div class="fee-in">
        <label>מההפקדה עכשיו<input type="number" step="0.1" min="0" max="6" data-k="dcur" value="" placeholder="לא ידוע"><small>% · הזינו מהדוח השנתי</small></label>
        <label>היעד שלכם<input type="number" step="0.1" min="0" max="6" data-k="dtgt" value="${r.dTgt}"><small>%</small></label>
      </div>` : ''}
      <div class="fee-out" data-out></div>
    </div>`).join('')}
    <div class="muted cmp-fee"><b>היעד שלכם</b> – כמה הייתם רוצים לשלם. מה שמולא מראש הוא רק הצעה: דמי הניהול הממוצעים של רבע המסלולים הזולים מבין המסלולים הדומים (משרד האוצר). דמי ניהול נקבעים לכל עמית בנפרד, אז אחרי שיחה עם החברה או עם יועץ – הזינו את מה שקיבלתם בפועל.<br>בפנסיה כלל לא מוסרת את דמי הניהול שלכם – הם בדוח השנתי או באזור האישי באתר.<br>חישוב משוער: תשואה קבועה, הפקדות כמו בשנה האחרונה, בלי עליות שכר.</div>
  </div>`;

  // ---- where we are: the main page, a fund's page (#compare/t0[/cmp|alt]), the fees or the mortgage ----
  const [, to, sub] = location.hash.split('/');
  const backMain = '<a href="#compare" class="muted">‹ כל הקרנות</a>';
  // a fund on the main page: name, money, the answer, its numbers, its place – a tap opens its page
  const fundSummary = (g, i) => {
    const t = g.verdict;
    const move = t.move === 'yes' ? ['bad', 'שווה לשקול מעבר'] : t.move === 'check' ? ['warn', 'לא דחוף'] : t.move === 'early' ? ['muted', 'מוקדם לשפוט'] : ['good', 'אין סיבה לעבור'];
    const stand = t.place ? `${t.third === 'top' ? '🥇 בין הטובים' : t.third === 'bottom' ? 'בתחתית' : 'באמצע'} – מקום ${t.place} מתוך ${t.of} מסלולים דומים, ${yrs(t.period)}` : '';
    return `<a class="card fsum" href="#compare/t${i}">
      <div class="tc-head"><div><div class="ttitle">${name(g)}</div><div class="muted tsub">${esc(g.holders.join(', '))} · ${ils(g.balance)}${g.myKind ? ` · ${esc(g.myKind)}` : ''}</div></div>${chip(move[0], move[1])}</div>
      <div class="tc-stats">${stat('12 חודשים', g.me.y12 ?? '—')}${stat('3 שנים', g.me.y3 ?? '—')}${stat('5 שנים', g.me.y5 ?? '—')}</div>
      ${stand ? `<div class="fsum-l">${stand}<span class="chev small">‹</span></div>` : ''}
    </a>`;
  };
  // ---- a fund's page: three tabs ----
  const SCOPES = (g) => [['sim', 'דומים לשלכם'], ['all', `כל ${esc(g.me.classification || 'הקרנות')}`], ['co', `רק ב${esc(coName(g.me.company))}`]];
  const cmpList = (g, scope, k) => {
    // similar: by what they hold; all / company: the same kind of fund
    const R = scope === 'sim' ? g.raceBy?.[k] : null;
    const B = scope !== 'sim' ? g.best?.[k] : null;
    if (!R && !B) return { list: [], of: 0, place: null };
    const top = R ? R.top : scope === 'all' ? B.all : B.company;
    const mineV = R ? R.mine : B.mine;
    const list = top.some((f) => f.id === g.me.id) || mineV === null || mineV === undefined ? top.map((f) => ({ ...f, v: f.v ?? f[k] })) : [...top.map((f) => ({ ...f, v: f.v ?? f[k] })), { ...g.me, ...g.mine, v: mineV }];
    return { list, of: R ? R.of : scope === 'all' ? B.of : B.ofCompany, place: R ? R.place : scope === 'all' ? B.place : B.placeCompany };
  };
  // who the comparison is for: ages (tracks for other ages are left out), hidden tracks, and "show everything"
  const fitBar = (g) => {
    const ages = (v.ages || []).filter((a) => g.holders.includes(a.label));
    const thisYear = new Date().getFullYear();
    const ageTxt = ages.map((a) => `${esc(a.label)} ${a.birth_year ? thisYear - a.birth_year : '—'}`).join(' · ');
    const missing = ages.some((a) => !a.birth_year);
    const n = (g.left?.age || 0) + (g.left?.hidden || 0);
    return `<div class="fit-bar">
      <div><span>🎂 ${ageTxt || 'גיל לא ידוע'}</span> <button type="button" class="linkish" data-ages>${missing ? 'להזין שנת לידה' : 'שינוי'}</button></div>
      <div class="muted">${g.showAll ? 'מוצגים כל המסלולים, גם כאלה שלא רלוונטיים' : n ? `הוצאו ${g.left.age ? `${g.left.age} מסלולים לגיל אחר או למקבלי קצבה` : ''}${g.left.age && g.left.hidden ? ' ו־' : ''}${g.left.hidden ? `${g.left.hidden} שהסתרתם` : ''}` : missing ? 'בלי גיל – מוצגים גם מסלולים לגילאים אחרים' : 'כל המסלולים רלוונטיים'}
        <label class="fit-all"><input type="checkbox" data-showall ${g.showAll ? 'checked' : ''}> להציג גם לא רלוונטיים</label></div>
      <div class="fit-age"><span>ותק מינימלי</span>${[[0, 'הכל'], [3, '3+ שנים'], [5, '5+ שנים']].map(([y, l]) => `<button type="button" data-minage="${y}" class="${(g.minAge || 0) === y ? 'on' : ''}">${l}</button>`).join('')}
        ${g.minAge && g.left?.young ? `<small class="muted">הוצאו ${g.left.young} מסלולים צעירים יותר</small>` : ''}</div>
      ${(v.hidden || []).length && !g.showAll ? `<details class="fit-hid"><summary>🙈 ${v.hidden.length} מוסתרים <span class="chev small">‹</span></summary>${v.hidden.map((h) => `<div class="fit-h"><span>${esc(shortName(h.name))} <small class="muted">${esc(coName(h.company))}</small></span><button type="button" class="btn ghost small" data-unhide="${esc(h.id)}">להחזיר</button></div>`).join('')}</details>` : ''}
    </div>`;
  };
  const fundPage = (g, i, tab) => {
    const t = g.verdict;
    const move = t.move === 'yes' ? ['bad', 'שווה לשקול מעבר', 'מפגר לאורך זמן מול מסלולים דומים']
      : t.move === 'check' ? ['warn', 'לא דחוף', t.third === 'bottom' ? 'בתחתית כרגע – שווה לעקוב' : 'דמי הניהול גבוהים – שווה לבקש הנחה']
        : t.move === 'early' ? ['muted', 'מוקדם לשפוט', 'מסלול חדש, אין עדיין 3 שנים'] : ['good', 'אין סיבה לעבור', 'לא מפגר מול מסלולים דומים'];
    const stand = t.third === 'top' ? `🥇 בין הטובים – מקום ${t.place} מתוך ${t.of}` : t.third === 'middle' ? `באמצע – מקום ${t.place} מתוך ${t.of}` : t.third === 'bottom' ? `בתחתית – מקום ${t.place} מתוך ${t.of}` : '';
    const leaderName = g.leaders[0] && g.leaders[0].id !== g.me.id ? shortName(g.leaders[0].name) : null;
    const money = t.money > 0 && leaderName ? `אם הכסף היה אצל ${esc(leaderName)} ${inYrs(t.period)} – בערך <b>${ils(t.money)}</b> יותר היום.` : t.place === 1 ? 'אתם המובילים בקבוצה 🎉' : '';
    const tabs = [['mine', 'המסלול שלכם'], ['cmp', 'השוואה'], ...(g.others?.length ? [['alt', 'חלופות']] : [])];
    const on = tabs.some(([k]) => k === tab) ? tab : 'mine';
    const per = String(g.me.period || '');
    const mLabel = per.length === 6 ? MONTHS[Number(per.slice(4)) - 1] : 'החודש';
    const periods = BEST_P.filter(([k]) => g.raceBy?.[k] || g.best?.[k]);
    const defPer = periods.some(([k]) => k === g.sortKey) ? g.sortKey : periods[0]?.[0];
    return `<div class="card tcard">
      ${backMain}
      <div class="tc-head" style="margin-top:8px"><div><div class="ttitle">${name(g)}</div><div class="muted tsub">${esc(g.holders.join(', '))} · ${ils(g.balance)}</div></div>${chip(move[0], move[1])}</div>
      <div class="tc-why muted">${move[2]}${stand ? ` · ${stand} (${yrs(t.period)})` : ''}</div>
      <div class="seg ftabs">${tabs.map(([k, l]) => `<button type="button" data-tab="${k}" class="${k === on ? 'on' : ''}">${l}</button>`).join('')}</div>
      <div data-panel="mine" ${on === 'mine' ? '' : 'hidden'}>
        <div class="tc-sec">מה יש במסלול${g.myKind ? ` <small>סוג ההשקעה: <b>${esc(g.myKind)}</b></small>` : ''}</div>
        ${profileBar(g.mine?.profile)}${stats(g.me)}${spark(g.me.months)}${pcList(g.mine)}
        ${money ? `<div class="tc-stand">${money}</div>` : ''}
      </div>
      <div data-panel="cmp" ${on === 'cmp' ? '' : 'hidden'}>
        ${fitBar(g)}
        <div class="tc-sub">לפי מה לדרג</div>
        <div class="seg cmp-by"><button type="button" data-by="score" class="on">⭐ ציון כולל</button><button type="button" data-by="ret">💰 תשואה</button><button type="button" data-by="steady">🛡️ יציבות</button><button type="button" data-by="wins">🏆 חודשים בראש</button></div>
        <div class="tc-sub">מול מי</div>
        <div class="seg cmp-scope">${SCOPES(g).map(([k, l], j) => `<button type="button" data-scope="${k}" class="${j ? '' : 'on'}">${l}</button>`).join('')}</div>
        <div class="cmp-per-w"><div class="tc-sub">באיזו תקופה</div>
        <div class="seg cmp-per">${periods.map(([k, l]) => `<button type="button" data-per="${k}" class="${k === defPer ? 'on' : ''}">${k === 'm1' ? esc(mLabel) : l}</button>`).join('')}</div></div>
        <div class="cmp-out"></div>
      </div>
      ${g.others?.length ? `<div data-panel="alt" ${on === 'alt' ? '' : 'hidden'}>${fitBar(g)}${otherWays(g, true)}</div>` : ''}
    </div>`;
  };
  const mLabelOf = (g) => { const p = String(g.me.period || ''); return p.length === 6 ? MONTHS[Number(p.slice(4)) - 1] : 'החודש'; };
  const drawCmp = (box, g) => {
    const scope = box.querySelector('.cmp-scope .on')?.dataset.scope || 'sim';
    const k = box.querySelector('.cmp-per .on')?.dataset.per || g.sortKey;
    const by = box.querySelector('.cmp-by .on')?.dataset.by || 'score';
    const perW = box.querySelector('.cmp-per-w'); if (perW) perW.hidden = by === 'score' || by === 'wins';
    const byRet = cmpList(g, scope, k);
    const steadyL = by === 'steady' ? cmpList(g, scope, 'sharpe') : null;
    const { list, of, place } = steadyL && steadyL.list.length ? steadyL : byRet;
    // the one that earned the most in this period, and how far each track is from it
    const lead = byRet.list.filter((f) => f.v !== null && f.v !== undefined).sort((a, b) => b.v - a.v)[0];
    const retOf = (f) => (by === 'steady' ? f[k] : f.v);
    const PL = { m1: mLabelOf(g), m3: '3 חודשים', m6: 'חצי שנה', y12: '12 חודשים', y3: '3 שנים', y5: '5 שנים' };
    // steady and earning: in the better quarter of both lists
    const q = (l) => new Set(l.slice(0, Math.max(3, Math.ceil(l.length / 4))).map((f) => f.id));
    const topRet = q(byRet.list); const topSteady = steadyL ? q(steadyL.list) : q(cmpList(g, scope, 'sharpe').list);
    const sub = (f) => {
      const r = retOf(f);
      const gap = lead && r !== null && r !== undefined && lead.id !== f.id ? Math.round((lead.v - r) * 10) / 10 : null;
      const both = topRet.has(f.id) && topSteady.has(f.id) ? '<span class="both">⭐ גם יציב וגם רווחי</span>' : '';
      const line = by === 'steady'
        ? `${PL[k]}: <b dir="ltr">${r === null || r === undefined ? '—' : pct(r, raceDg(k))}</b>${gap !== null ? ` · <span class="${gap > 0 ? 'neg' : 'pos'}">${Math.abs(gap)}% ${gap > 0 ? 'פחות' : 'יותר'} מהמוביל</span>` : lead?.id === f.id ? ' · <span class="pos">המוביל בתשואה</span>' : ''}`
        : `${gap !== null && gap > 0 ? `<span class="neg">${gap}% פחות מהמוביל</span>` : lead?.id === f.id ? '<span class="pos">המוביל</span>' : ''}`;
      return `<small class="rsub">${line}</small>${both}`;
    };
    const num = by === 'steady' ? (f) => (f.v == null ? '—' : String(Math.round(f.v * 100) / 100)) : null;
    const pin = pinOf(g);
    const myV = valOf({ ...g.me, ...g.mine }, k);
    const pinV = pin ? valOf(pin, k) : null;
    const diffTxt = (a, b, who) => { if (a == null || b == null) return ''; const d = Math.round((a - b) * 10) / 10; return `<span class="${d >= 0 ? 'pos' : 'neg'}">${d >= 0 ? '+' : '−'}${Math.abs(d)}% מול ${who}</span>`; };
    const subAll = (f) => {
      const r = valOf(f, k);
      const vs = [f.id !== g.me.id ? diffTxt(r, myV, 'שלכם') : '', pin && f.id !== pin.id ? diffTxt(r, pinV, '📌') : ''].filter(Boolean).join(' · ');
      return `${sub(f)}${vs ? `<small class="rsub">${vs}</small>` : ''}${rideOf(f)}`;
    };
    // the pinned track stays in the list, like yours
    const listP = pin && !list.some((f) => f.id === pin.id) ? [...list, { ...pin, v: by === 'steady' ? pin.sharpe : valOf(pin, k), pinned: true }] : list;
    const pinBar = pin ? `<div class="pin-bar">📌 משווים גם מול <b>${esc(shortName(pin.name))}</b> <small>${esc(coName(pin.company))}</small><button type="button" class="btn ghost small" data-unpin>✕</button></div>` : '';
    if (by === 'score') {
      const S = g.scores?.[scope];
      if (!S || !S.rows?.length) { box.querySelector('.cmp-out').innerHTML = `${pinBar}<div class="muted" style="padding:10px 0">אין מספיק נתונים לציון</div>`; return; }
      let rows = S.rows.slice();
      if (S.mine && !rows.some((r) => r.id === g.me.id)) rows.push({ ...S.mine, mineRow: true });
      const PARTS = [['rr', 'רווח/סיכון'], ['cons', 'עקביות'], ['prot', 'הגנה'], ['ret', 'תשואה'], ['trust', 'אמון']];
      const tone = (x) => (x >= 75 ? 'hi' : x >= 50 ? 'mid' : 'lo');
      const myScore = (S.mine || rows.find((r) => r.id === g.me.id))?.score;
      box.querySelector('.cmp-out').innerHTML = `${pinBar}
        ${S.place ? `<div class="tc-stand" style="margin:4px 0 8px">הציון שלכם <b>${myScore}</b> · מקום <b>${S.place}</b> מתוך ${S.of}</div>` : ''}
        <details class="sc-how"><summary>איך מחושב הציון? <span class="chev small">‹</span></summary><div class="muted">
          ציון מ־0 עד 100, מול הקבוצה שבחרתם ב"מול מי". כל חלק = איפה המסלול עומד בקבוצה (0 = אחרון, 100 = ראשון):
          <div class="sc-w"><b>35%</b> רווח לסיכון – מדד שארפ</div>
          <div class="sc-w"><b>25%</b> עקביות – בכמה חודשים מ־5 השנים האחרונות היה מעל אמצע הקבוצה</div>
          <div class="sc-w"><b>20%</b> הגנה בירידות – הירידה המקסימלית, החודש הכי גרוע ומבחן 2022 (5 השנים האחרונות)</div>
          <div class="sc-w"><b>10%</b> תשואה לאורך זמן – ${S.longRet === 'y5' ? '5 שנים' : '3 שנים'}</div>
          <div class="sc-w"><b>10%</b> אמון – ותק, גודל ודמי ניהול</div>
          הבדל קטן מאוד (למשל חצי אחוז בירידה) נחשב שווה – כדי שהבדל זניח לא ייראה כמו פער גדול. חלק בלי נתונים לא נספר, והציון נמשך לאמצע (⚠️ ציון חלקי) – כדי שמסלול חדש לא יעקוף מסלולים שנבדקו על הכל. ≈ = חישוב שלנו מהתשואות החודשיות, כשמשרד האוצר לא פרסם. הציון עוזר לבחור מה שווה לבדוק – הוא לא המלצה, ומבוסס על העבר.</div></details>
        <div class="sc-list">${rows.map((r, i) => {
          const isMe = r.id === g.me.id; const isPin = pin && r.id === pin.id;
          return `<details class="sc-row ${isMe ? 'me' : ''}${isPin ? ' pin' : ''}"><summary>
            <span class="sc-rank">${['🥇', '🥈', '🥉'][i] || (r.mineRow ? '' : i + 1)}</span>
            <span class="sc-name"><b>${isMe ? 'שלכם · ' : isPin ? '📌 ' : ''}${esc(shortName(r.name))}</b><small>${esc(coName(r.company))}${r[S.longRet] != null ? ` · ${S.longRet === 'y5' ? '5' : '3'} ש׳ <span dir="ltr">${r.est?.[S.longRet] ? '≈' : ''}${fx1(r[S.longRet], 0)}</span>` : ''}${r.sharpe != null ? ` · שארפ ${r.est?.sharpe ? '≈' : ''}${r.sharpe}` : ''}${r.ageY != null ? ` · ${r.agePlus ? `${r.ageY}+` : r.ageY} ש׳ ותק` : ''}</small>
              ${r.partial ? '<span class="sc-partial">⚠️ ציון חלקי · חסרים נתונים (מסלול חדש) – נמשך לאמצע</span>' : ''}
              <span class="sc-parts">${PARTS.map(([k, l]) => (r.parts[k] == null ? '' : `<span class="sp ${tone(r.parts[k])}" title="${l}"><em>${l}</em><i style="width:${Math.max(4, r.parts[k])}%"></i><u>${r.parts[k]}</u></span>`)).join('')}</span></span>
            <span class="sc-score ${tone(r.score)}">${r.score}</span></summary>
            <div class="mt-body">${metricsGrid(r, r.consist)}${profileBar(r.profile)}${spark(r.months)}${isMe ? '' : vsMine({ ...r, mine: false }, g)}${pcList(r)}
              ${isMe ? '' : `<div class="trk-acts">${isPin ? '<button type="button" class="btn ghost small" data-unpin>✕ להפסיק להשוות מולו</button>' : `<button type="button" class="btn ghost small" data-pin="${esc(r.id)}">📌 להשוות מולו</button>`}${hideBtn(r)}</div>`}</div></details>`;
        }).join('')}</div>
        <div class="muted" style="font-size:12px;margin:4px 0">לחיצה על מסלול – כל המדדים שלו, עם הסבר קצר לכל אחד${rows.length >= 30 ? ' · מוצגים 30 הראשונים' : ''}</div>`;
      return;
    }
    if (by === 'wins') {
      const W = g.wins?.[scope];
      if (!W || !W.periods?.length) { box.querySelector('.cmp-out').innerHTML = `${pinBar}<div class="muted" style="padding:10px 0">אין נתונים חודשיים</div>`; return; }
      // the pinned one: its row, and its wins counted against the same winners
      let rows = W.rows.slice();
      if (pin && !rows.some((r) => r.id === pin.id)) rows.push({ ...pin, wins: W.periods.filter((p) => { const m = (pin.months || []).find((x) => x.p === p); return m && W.winners[p] && m.y >= W.winners[p].y; }).length });
      const mon = (p) => MONTHS[(p % 100) - 1].slice(0, 3);
      const cellOf = (r, p) => {
        const m = (r.months || []).find((x) => x.p === p);
        if (!m || m.y == null) return '<td class="muted">–</td>';
        const won = W.winners[p] && (W.winners[p].id === r.id || m.y >= W.winners[p].y);
        return `<td class="num ${won ? 'won' : m.y < 0 ? 'neg' : ''}" dir="ltr">${m.y >= 0 ? '+' : ''}${Math.round(m.y * 10) / 10}</td>`;
      };
      box.querySelector('.cmp-out').innerHTML = `${pinBar}<div class="muted steady-note">בכל אחד מ־12 החודשים האחרונים – מי הרוויח הכי הרבה מבין ${W.of} המסלולים (${scope === 'sim' ? 'הדומים לשלכם' : scope === 'all' ? 'בכל הקרנות' : `ב${esc(coName(g.me.company))}`}). <span class="won-k">זהב</span> = ניצח באותו חודש. למעלה – מי שניצח הכי הרבה חודשים.</div>
        <div class="wins-wrap"><table class="wins-t"><thead><tr><th>מסלול</th><th>ניצח</th>${W.periods.map((p) => `<th>${mon(p)}</th>`).join('')}<th>שנה</th></tr></thead><tbody>
        ${rows.map((r) => `<tr class="${r.id === g.me.id ? 'me' : ''}${pin && r.id === pin.id ? ' pin' : ''}"><th>${r.id === g.me.id ? 'שלכם · ' : pin && r.id === pin.id ? '📌 ' : ''}${esc(shortName(r.name))}<small>${esc(coName(r.company))}</small></th>
          <td class="wins-n"><b>${r.wins}</b>/${W.periods.length}</td>${W.periods.map((p) => cellOf(r, p)).join('')}<td class="num" dir="ltr">${r.y12 == null ? '–' : `${r.y12 >= 0 ? '+' : ''}${Math.round(r.y12 * 10) / 10}%`}</td></tr>`).join('')}
        </tbody></table></div><div class="muted" style="font-size:12px;margin:4px 0">התשואה בכל חודש, באחוזים · אפשר לגלול את הטבלה הצידה</div>`;
      return;
    }
    const note = scope === 'sim' ? (g.similarBy === 'mix' ? 'מסלולים שמחזיקים בערך כמו שלכם (אחוז מניות וחו״ל), בכל החברות' : `מסלולים מסוג ${esc(g.peerKind)}, בכל החברות`)
      : scope === 'all' ? `כל המסלולים ב${esc(g.me.classification || 'סוג הקרן הזה')}, בכל החברות – גם כאלה שמשקיעים אחרת (יותר או פחות מניות)` : `כל המסלולים של ${esc(coName(g.me.company))} מאותו סוג קרן`;
    box.querySelector('.cmp-out').innerHTML = list.length ? `${pinBar}<div class="muted" style="font-size:12.5px;margin:6px 0">${note}</div>
      ${place ? `<div class="tc-stand" style="margin:4px 0 8px">אתם במקום <b>${place}</b> מתוך ${of}${k === 'm1' ? ' · חודש אחד הוא בעיקר מזל של השוק' : k === 'm3' || k === 'm6' ? ' · תקופה קצרה – מראה מה קרה לאחרונה, לא מי טוב לאורך זמן' : ''}</div>` : ''}
      ${by === 'steady' ? `<div class="muted steady-note">מדורג לפי <b>יציבות</b>: כמה תשואה המסלול נתן על כל יחידת סיכון (מדד שארפ של משרד האוצר, מחושב על כמה שנים – לא משתנה לפי התקופה שבחרתם). מתחת לכל מסלול: התשואה שלו ב${PL[k]} וכמה הוא רחוק מ${lead ? esc(shortName(lead.name)) : 'המוביל'}, שהרוויח הכי הרבה בתקופה הזו.</div>` : ''}
      ${raceList(listP, g, k, { medals: true, sub: subAll, num })}<div class="muted" style="font-size:12px;margin:4px 0">⭐ = ברבע העליון גם בתשואה וגם ביציבות · לחיצה על מסלול – כל הפרטים שלו ומה ההבדל מכם${list.length >= 30 ? ' · מוצגים 30 הראשונים' : ''}</div>`
      : '<div class="muted" style="padding:10px 0">אין נתונים לתקופה הזו</div>';
  };

  let body;
  if (to === 'fees') body = `<div class="card cmp-head">${backMain}</div>${feeCard || '<div class="card empty">אין נתונים על דמי ניהול</div>'}`;
  else if (to === 'mort') body = `<div class="card cmp-head">${backMain}</div>${mortCard || '<div class="card empty">אין נתונים</div>'}`;
  else if (/^t\d+$/.test(to || '') && G[Number(to.slice(1))]) body = fundPage(G[Number(to.slice(1))], Number(to.slice(1)), sub);
  else body = `
    <div class="card cmp-head">${back}
      <h2>מה כדאי לעשות עם הכסף?</h2>
      <div class="muted">תשובות קצרות על הנתונים שלכם · משרד האוצר, ${periodTxt(v.period)}</div>
      <div class="review-row">🔔 <span>בדיקה רבעונית בהתראה${v.review?.next ? ` · הבאה ב־${dmy(v.review.next.slice(0, 10))}` : ' · הראשונה בעוד 3 חודשים'}</span>
        <button type="button" class="quiet-link" id="reviewNow">לשלוח עכשיו</button></div>
      <div class="qas">
        ${qa('🧭', 'להעביר משהו דחוף?', qMove, `#compare/t${Math.max(0, G.indexOf(urgent[0] || check[0]))}`)}
        ${qa('🏢', `${co ? esc(co.company) : 'החברה'} טובה בשבילנו?`, qCo, '#compare/t0/cmp')}
        ${qa('🏠', 'לסגור משכנתא עם ההשתלמות?', qMort, '#compare/mort')}
        ${qa('💸', 'דמי הניהול בסדר?', qFee, feeRows.length ? '#compare/fees' : `#compare/t${Math.max(0, G.indexOf(high[0]))}`)}
      </div>
    </div>
    <div class="sgroup-t">הקרנות שלכם – לחיצה לפירוט והשוואה</div>
    ${G.map(fundSummary).join('')}
    ${v.groups.filter((g) => !g.found).map((g) => `<div class="card tcard"><div class="ttitle">${esc(g.track || g.kind)}</div><div class="muted">לא מצאתי את המסלול הזה בנתוני משרד האוצר.</div></div>`).join('')}
    <details class="card tcard how"><summary><b>איך החלטנו?</b> ‹</summary>
      <ul>
        <li><b>מרוויח או מפסיד</b> – התשואה הממוצעת לשנה בתקופה הארוכה ביותר שיש (5 שנים, אחרת 3).</li>
        <li><b>מסלולים דומים</b> – לפי מה שהמסלול מחזיק: אחוז המניות ואחוז ההשקעות בחו״ל (עד 12 ו־15 נקודות הפרש), בכל החברות ולא לפי השם – כי לאותו סוג מסלול קוראים אחרת בכל חברה. כשמשרד האוצר לא מפרסם את התמהיל – לפי סוג המסלול בשמו.</li>
        <li><b>מול אחרים</b> – שליש עליון / אמצע / שליש תחתון בקבוצת הדומים.</li>
        <li><b>יתרונות וחסרונות</b> – מחושבים מהמספרים: אחוז מניות (צמיחה מול תנודתיות), אחוז חו״ל (פיזור), מט״ח (שער הדולר), המקום בתשואה ל־3 ו־5 שנים, שארפ (תשואה ביחס לתנודות) ודמי ניהול – מול המסלולים הדומים.</li>
        <li><b>דרכים אחרות להשקיע</b> – בכל סוג (S&amp;P 500, מניות חו״ל, מניות ישראל, מאוזן, סולידי) המסלול עם התשואה הטובה ביחס לסיכון. להשוואה בלבד.</li>
        <li><b>להעביר "כן"</b> – רק אם המסלול בשליש התחתון גם ב־3 וגם ב־5 שנים, ומפגר ביותר מ־10% אחרי האמצע ב־5 שנים (או שגם דמי הניהול גבוהים). שנה אחת רעה לא מספיקה.</li>
        <li><b>דמי ניהול</b> – מה שאתם משלמים (לפי כלל) מול הממוצע של מסלולים דומים.</li>
        <li><b>משכנתא</b> – התשואה הממוצעת של הקרנות מול הריבית. "להשאיר" רק בפער של 2% ומעלה, כי הריבית ודאית והתשואה לא.</li>
      </ul>
      <div class="muted">תשואות העבר לא מבטיחות תשואות בעתיד. זה מידע להחלטה, לא ייעוץ השקעות. במעבר קרן פנסיה כדאי לבדוק גם את הכיסוי הביטוחי.</div>
    </details>`;
  $app.innerHTML = body;
  // a fund's page: its tabs (kept in the address, so Back goes to the main page), the two switches of the comparison
  if (/^t\d+$/.test(to || '') && G[Number(to.slice(1))]) {
    const g = G[Number(to.slice(1))];
    const box = $app.querySelector('[data-panel="cmp"]');
    if (box) drawCmp(box, g);
    $app.querySelectorAll('.ftabs button').forEach((b) => {
      b.onclick = () => {
        $app.querySelectorAll('.ftabs button').forEach((x) => x.classList.toggle('on', x === b));
        $app.querySelectorAll('[data-panel]').forEach((p) => { p.hidden = p.dataset.panel !== b.dataset.tab; });
        history.replaceState(history.state, '', `#compare/${to}${b.dataset.tab === 'mine' ? '' : `/${b.dataset.tab}`}`);
      };
    });
    // ages, hiding, showing everything – these change what the server compares, so the page is asked again
    const card = $app.querySelector('.tcard');
    card?.addEventListener('change', (e) => {
      if (!e.target.matches('[data-showall]')) return;
      try { localStorage.setItem('cmpShowAll', e.target.checked ? '1' : '0'); } catch { /* no storage */ }
      render();
    });
    card?.addEventListener('click', async (e) => {
      const ma = e.target.closest('[data-minage]');
      if (ma) { try { localStorage.setItem('cmpMinAge', ma.dataset.minage); } catch { /* no storage */ } render(); return; }
      if (e.target.closest('[data-ages]')) {
        const ages = (v.ages || []).filter((a) => g.holders.includes(a.label));
        formSheet({
          title: '🎂 שנת לידה',
          intro: 'כדי להוציא מההשוואה מסלולים לגילאים אחרים (למשל "לבני 60 ומעלה") ומסלולים למקבלי קצבה. כל גיל משפיע רק על הקרנות של אותו אדם.',
          fields: ages.map((a) => ({ name: `y${a.id}`, label: a.label, type: 'number', value: a.birth_year || '', placeholder: 'למשל 1991' })),
          submit: 'שמירה',
          onSubmit: async (vals) => {
            for (const a of ages) await api('/api/funds/ages', { method: 'POST', body: { id: a.id, birth_year: vals[`y${a.id}`] || null } });
            toast('✅ נשמר'); render();
          },
        });
        return;
      }
      const hb = e.target.closest('[data-hide]'); const uh = e.target.closest('[data-unhide]');
      if (!hb && !uh) return;
      e.preventDefault(); e.stopPropagation();
      if (hb) await api('/api/funds/hide', { method: 'POST', body: { id: hb.dataset.hide, name: hb.dataset.hname, company: hb.dataset.hco, hide: true } });
      else await api('/api/funds/hide', { method: 'POST', body: { id: uh.dataset.unhide, hide: false } });
      toast(hb ? '🙈 הוסתר – אפשר להחזיר מ"מוסתרים" למעלה' : '✅ הוחזר');
      render();
    });
    box?.addEventListener('click', (e) => {
      const pb = e.target.closest('[data-pin]'); const ub = e.target.closest('[data-unpin]');
      if (!pb && !ub) return;
      e.preventDefault();
      if (ub) { setPin(g, null); toast('✕ הוסר'); drawCmp(box, g); return; }
      const all = [...Object.values(g.raceBy || {}).flatMap((r) => r.top || []), ...Object.values(g.best || {}).flatMap((b) => [...(b.all || []), ...(b.company || [])]), ...(g.wins ? Object.values(g.wins).flatMap((w) => w.rows) : []), ...(g.scores ? Object.values(g.scores).flatMap((x) => x.rows || []) : [])];
      const f = all.find((x) => String(x.id) === pb.dataset.pin);
      if (!f) return;
      const { v, mine: _m, parts: _p, score: _s, consist: _c, ...keep } = f;
      setPin(g, keep); toast(`📌 משווים גם מול ${shortName(f.name)}`); drawCmp(box, g);
    });
    box?.querySelectorAll('.cmp-scope button, .cmp-per button, .cmp-by button').forEach((b) => {
      b.onclick = () => { b.parentElement.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); drawCmp(box, g); };
    });
  }
  // the fee sums: a year at a time – the balance grows by the return less the fee, the deposits less the deposit fee
  const feeCalc = () => {
    const box = document.getElementById('fees');
    if (!box) return;
    const years = Number(document.getElementById('feeYears').value) || 20;
    const ret = (Number(document.getElementById('feeRet').value) || 5) / 100;
    box.querySelectorAll('[data-fy]').forEach((e) => { e.textContent = years; });
    let total = 0; let now = 0;
    box.querySelectorAll('.fee-row').forEach((row) => {
      const r = feeRows.find((x) => String(x.i) === row.dataset.i);
      const val = (k, d) => { const e = row.querySelector(`[data-k="${k}"]`); const n = e ? parseFloat(e.value) : NaN; return Number.isFinite(n) ? n / 100 : d; };
      const fc = val('cur', null); const ft = val('tgt', fc); const dc = val('dcur', null); const dt = val('dtgt', dc);
      const hasDep = !!row.querySelector('[data-k="dcur"]');
      if (fc === null || (hasDep && dc === null)) {
        row.querySelector('[data-out]').innerHTML = '<span class="muted">הזינו את דמי הניהול שלכם עכשיו כדי לראות את החישוב</span>';
        return;
      }
      const grow = (f, df) => { let b = r.g.balance; for (let y = 0; y < years; y++) b = b * (1 + ret - f) + r.yearly * (1 - df); return b; };
      const gain = Math.round(grow(ft, dt) - grow(fc, dc));
      const first = Math.round(r.g.balance * (fc - ft) + r.yearly * (dc - dt));
      total += gain; now += first;
      row.querySelector('[data-out]').innerHTML = gain > 0
        ? `<span>בשנה הראשונה <b class="num">${ils(first)}</b></span><span>אחרי ${years} שנה <b class="num good">+${ils(gain)}</b></span>`
        : '<span class="muted">דמי הניהול כבר נמוכים – אין כאן הרבה לחסוך</span>';
    });
    document.getElementById('feeSum').textContent = total > 0 ? `+${ils(total)} יותר` : 'אין הבדל';
    document.getElementById('feeNow').textContent = total > 0 ? `כ־${ils(now)} בשנה הראשונה, וזה גדל` : '';
  };
  // what was typed stays for next time (on this phone)
  const feeBox = document.getElementById('fees');
  feeBox?.querySelectorAll('.fee-row').forEach((row) => {
    const g = feeRows.find((x) => String(x.i) === row.dataset.i)?.g;
    row.querySelectorAll('input[data-k]').forEach((inp) => {
      const key = `fee:${g?.me?.id}:${g?.kind}:${inp.dataset.k}`;
      try { const v = localStorage.getItem(key); if (v !== null && v !== '') inp.value = v; } catch { /* no storage */ }
      inp.addEventListener('change', () => { try { localStorage.setItem(key, inp.value); } catch { /* no storage */ } });
    });
  });
  feeBox?.addEventListener('input', feeCalc);
  feeCalc();
  document.getElementById('reviewNow')?.addEventListener('click', async (e) => {
    e.target.disabled = true;
    try { const r = await api('/api/funds/review', { method: 'POST' }); toast(r.ok ? `נשלח: ${r.title}` : 'אין עדיין נתונים לבדיקה'); screenCompare(); } catch (er) { toast(er.message); e.target.disabled = false; }
  });
  document.getElementById('mrate')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    try { await api('/api/funds/mortgage-rate', { method: 'POST', body: { rate: new FormData(e.target).get('rate') } }); location.hash = '#compare/mort'; screenCompare(); } catch (er) { toast(er.message); }
  });
  window.scrollTo(0, 0);
}

async function screenSavings() {
  clearTimeout(savingsTimer);
  const v = await api('/api/funds');
  const any = v.people.some((p) => p.updated_at);
  // the family's money by kind (pension, study funds…), and each person's
  const KIND_ORDER = ['pension', 'study', 'gemel', 'life'];
  const KIND_TITLE = { pension: 'פנסיה', study: 'קרנות השתלמות', gemel: 'קופות גמל', life: 'ביטוח' };
  const byKind = (list) => {
    const m = new Map();
    for (const x of list) {
      const k = KIND_ORDER.includes(x.kind) ? x.kind : 'gemel';
      if (!m.has(k)) m.set(k, { kind: k, total: 0, items: [] });
      const g = m.get(k); g.total += Number(x.balance) || 0; g.items.push(x);
    }
    return KIND_ORDER.filter((k) => m.has(k)).map((k) => m.get(k));
  };
  const family = byKind(v.people.flatMap((p) => (p.updated_at ? p.items : [])));
  const famTotal = family.reduce((a, g) => a + g.total, 0) || Number(v.total) || 0;
  const share = (x) => (famTotal ? Math.round((x / famTotal) * 100) : 0);
  const kindTiles = family.length ? `<div class="sh-kinds">${family.map((g) => `<div class="sh-k k-${g.kind}">
      <span class="sh-kn">${SAV_ICON[g.kind] || '💰'} ${KIND_TITLE[g.kind]}</span>
      <b class="num">${ils(g.total)}</b>
      <small>${share(g.total)}% · ${g.items.length === 1 ? 'קרן אחת' : `${g.items.length} קרנות`}</small></div>`).join('')}</div>
    <div class="sh-bar" aria-hidden="true">${family.map((g) => `<i class="k-${g.kind}" style="width:${share(g.total)}%"></i>`).join('')}</div>` : '';
  // a line only once there are updates a few days apart
  const hist = (v.history || []).filter((h) => h.total > 0);
  const spanDays = hist.length > 1 ? (new Date(hist.at(-1).at) - new Date(hist[0].at)) / 864e5 : 0;
  const item = (x, inGroup = false) => {
    const ch = x.prev && Math.abs(x.balance - x.prev.balance) >= 1 ? x.balance - x.prev.balance : null;
    const shortRef = x.ref && String(x.ref).length <= 10;
    // inside a merged track the track's name is above – each fund is named by its number
    const name = inGroup && shortRef ? `קרן מס׳ ${x.ref}` : x.track || x.title;
    const ref = !inGroup && shortRef ? `<span dir="ltr">${esc(x.ref)}</span>` : '';
    return `<div class="sp-item">
        <div class="sp-row"><span class="sp-name">${esc(name)}</span><b class="num">${ils(x.balance)}</b></div>
        <div class="sp-sub">${[ref, x.asOf ? `נכון ל־${dmy(x.asOf)}` : ''].filter(Boolean).join(' · ')}
          ${ch !== null ? `<span class="sp-ch ${ch >= 0 ? 'up' : 'down'}" title="מהעדכון הקודם">${ch >= 0 ? '▲' : '▼'} ${ils(ch)}</span>` : ''}</div>
        ${depositsBlock(x)}</div>`;
  };
  // funds on the same track (same fees – split only by employer and the like) shown as one, openable
  const byTrack = (list) => {
    const m = new Map();
    for (const x of list) {
      const k = (x.track || x.title || '').trim();
      if (!m.has(k)) m.set(k, { name: k, items: [] });
      m.get(k).items.push(x);
    }
    return [...m.values()];
  };
  const merged = (t) => {
    const sum = t.items.reduce((a, x) => a + (Number(x.balance) || 0), 0);
    const known = t.items.filter((x) => x.prev);
    const ch = known.length ? known.reduce((a, x) => a + (x.balance - x.prev.balance), 0) : null;
    const asOf = t.items.map((x) => x.asOf).filter(Boolean).sort().at(-1);
    return `<details class="sp-item sp-merged">
        <summary>
          <div class="sp-row"><span class="sp-name">${esc(t.name)}</span><b class="num">${ils(sum)}</b></div>
          <div class="sp-sub"><span class="sp-n">${t.items.length} קרנות</span>${asOf ? `<span>נכון ל־${dmy(asOf)}</span>` : ''}
            ${ch !== null && Math.abs(ch) >= 1 ? `<span class="sp-ch ${ch >= 0 ? 'up' : 'down'}" title="מהעדכון הקודם">${ch >= 0 ? '▲' : '▼'} ${ils(ch)}</span>` : ''}
            <span class="sp-open">לפירוט לפי קרן ‹</span></div>
        </summary>
        <div class="sp-parts">${t.items.map((x) => item(x, true)).join('')}</div>
      </details>`;
  };
  const person = (p, i) => {
    const groups = byKind(p.items);
    return `<div class="card sav-person">
      <div class="sp-head">
        <span class="sp-av av${i % 4}">${esc(String(p.label || '?').trim().charAt(0))}</span>
        <div class="sp-who"><b>${esc(p.label)}</b><small>${p.updated_at ? `עודכן ${whenShort(p.updated_at)}` : 'עוד לא עודכן'}</small></div>
        ${p.updated_at ? `<div class="sp-tot"><b class="num">${ils(p.total)}</b>${v.people.length > 1 ? `<small>${share(p.total)}% מהמשפחה</small>` : ''}</div>` : ''}
      </div>
      ${groups.map((g) => `<div class="sp-group">
        <div class="sp-gh"><span>${SAV_ICON[g.kind] || '💰'} ${KIND_TITLE[g.kind]}${g.items.length > 1 ? ` <small>${g.items.length}</small>` : ''}</span><b class="num">${ils(g.total)}</b></div>
        ${byTrack(g.items).map((t) => `${t.items.length === 1 ? item(t.items[0]) : merged(t)}
          <details class="sp-month" data-mk="${esc(`${p.id}|${g.kind}|${t.name}`)}" hidden><summary>📈 רווח או הפסד בכל חודש ‹</summary><div class="spm-body"></div></details>`).join('')}</div>`).join('') || '<div class="muted" style="padding:6px 4px">עוד לא עודכן – לחצו על „עדכון מכלל”</div>'}
      ${v.people.length > 1 ? `<button class="btn ghost small sp-upd" type="button" data-upd="${p.id}">🔄 עדכון ${esc(p.label)} בלבד</button>` : ''}
    </div>`;
  };
  $app.innerHTML = `
    <div class="card sav-hero">
      <div class="sh-lbl">סה״כ החסכונות של המשפחה</div>
      <div class="sh-total num">${any ? ils(famTotal) : '—'}</div>
      ${v.people.length > 1 && any ? `<div class="sh-who">${v.people.filter((p) => p.updated_at).map((p) => `<span>${esc(p.label)} <b class="num">${ils(p.total)}</b></span>`).join('<i>·</i>')}</div>` : ''}
      ${kindTiles}
      <div id="shMonth"></div>
      ${spanDays >= 7 ? `<div class="sh-chart">${savingsChart(v.history)}</div>` : ''}
    </div>
    <div class="sav-actions">
      ${v.people.length ? `<button class="btn brand block" id="savUpdate" type="button">🔄 עדכון מכלל</button>` : ''}
      ${any ? '<a class="btn ghost block" href="#compare">📊 מה כדאי לעשות עם הכסף?</a>' : ''}
      <div id="savJob"></div>
    </div>
    ${v.people.map(person).join('')}
    ${any ? '<div class="muted sav-note">השינוי מהעדכון הקודם כולל גם את ההפקדות החודשיות – הוא לא התשואה. היתרה בפנסיה מתעדכנת אצל כלל פעם בחודש.</div>' : ''}
    <div class="card set-sec" data-sec="clal">
      <button class="set-head" type="button"><span class="t">🔐 חיבורים לכלל</span><small>${v.people.length || 'אין'}</small><span class="chev">‹</span></button>
      <div class="set-body" ${v.people.length ? 'hidden' : ''}>
        ${v.people.map((p) => `<div class="brow"><span>${esc(p.label)} <small class="muted" dir="ltr">${esc(p.phone || '')}</small>${p.broken ? ' <small class="bad">פרטים פגומים – למחוק ולהוסיף מחדש</small>' : ''}</span>
          <button class="btn ghost small" type="button" data-del="${p.id}">מחיקה</button></div>`).join('')}
        <form class="card form" id="savAdd">
          <div class="hint">כניסה לאזור האישי של כלל: תעודת זהות ומספר הנייד שמוגדר שם. בכל עדכון כלל שולחים SMS עם קוד לנייד הזה. לא שומרים סיסמה.</div>
          <label>שם (למשל: שלי, של גבריאלה)<input name="label" required maxlength="30"></label>
          <label>תעודת זהות<input name="idNumber" inputmode="numeric" required maxlength="9" autocomplete="off"></label>
          <label>הנייד שמוגדר בכלל<input name="phone" inputmode="tel" required maxlength="10" placeholder="05XXXXXXXX" dir="ltr" autocomplete="off"></label>
          <button class="btn brand block" type="submit">הוספה</button>
        </form>
      </div>
    </div>`;
  const sec = $app.querySelector('[data-sec="clal"]');
  sec.querySelector('.set-head').onclick = () => { const b = sec.querySelector('.set-body'); b.hidden = !b.hidden; sec.classList.toggle('open', !b.hidden); };
  sec.classList.toggle('open', !sec.querySelector('.set-body').hidden);
  document.getElementById('savAdd').onsubmit = async (e) => {
    e.preventDefault();
    try {
      await api('/api/funds/logins', { method: 'POST', body: Object.fromEntries(new FormData(e.target)) });
      toast('נשמר'); screenSavings();
    } catch (er) { toast(er.message); }
  };
  $app.querySelectorAll('[data-del]').forEach((b) => { b.onclick = async () => {
    if (!confirm('למחוק את החיבור הזה ואת כל העדכונים שנשמרו ממנו?')) return;
    await api(`/api/funds/logins/${b.dataset.del}`, { method: 'DELETE' }); screenSavings();
  }; });
  if (any) fillMonthly();
  document.getElementById('savUpdate')?.addEventListener('click', () => savingsJobFlow(null));
  $app.querySelectorAll('[data-upd]').forEach((b) => { b.onclick = () => savingsJobFlow(Number(b.dataset.upd)); });
  // an update that is already running (the page was reopened)
  if (v.job && !['idle', 'ok', 'failed'].includes(v.job.status)) savingsJobFlow(null, v.job);
}

const MON_FULL = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'];
/** Each track's last months: green / red bars with the return and roughly what it was in ₪ */
async function fillMonthly() {
  const r = await api('/api/funds/monthly').catch(() => null);
  if (!r) return;
  const MON = ['ינו׳', 'פבר׳', 'מרץ', 'אפר׳', 'מאי', 'יוני', 'יולי', 'אוג׳', 'ספט׳', 'אוק׳', 'נוב׳', 'דצמ׳'];
  const lbl = (pp) => `${MON[(pp % 100) - 1]} ${String(Math.floor(pp / 100)).slice(2)}`;
  // the top: what all the funds made (or lost) – the last month, any month, or the last 12 – by kind
  const box = document.getElementById('shMonth');
  const all = Object.entries(r.tracks || {}).filter(([, t]) => t && t.months.length);
  if (box && all.length) {
    const periods = [...new Set(all.flatMap(([, t]) => t.months.map((m) => m.period)))].sort((a, b) => a - b).slice(-12);
    const last = periods.at(-1);
    const KN = { pension: '🏦 פנסיה', study: '🎓 השתלמות', gemel: '💼 גמל', life: '🛡️ ביטוח' };
    const sg = (x) => `${x >= 0 ? '+' : '−'}${ils(x)}`;
    const show = (sel) => {
      const byKind = {}; let sum = 0; let missing = 0;
      for (const [k, t] of all) {
        const kind = k.split('|')[1];
        const ms = sel === 'year' ? t.months.filter((m) => periods.includes(m.period)) : t.months.filter((m) => m.period === sel);
        if (!ms.length) { missing += 1; continue; }
        const g = ms.reduce((a, m) => a + m.gain, 0);
        byKind[kind] = (byKind[kind] || 0) + g; sum += g;
      }
      const title = sel === 'year' ? `${periods.length} החודשים האחרונים` : `${MON_FULL[(sel % 100) - 1]} ${Math.floor(sel / 100)}`;
      box.innerHTML = `<div class="sh-month">
          <div class="shm-pick">
            <button type="button" data-p="${last}" class="${sel === last ? 'on' : ''}">החודש האחרון</button>
            <button type="button" data-p="year" class="${sel === 'year' ? 'on' : ''}">12 חודשים</button>
            <select aria-label="חודש">${['<option value="">חודש אחר…</option>', ...periods.slice().reverse().map((pp) => `<option value="${pp}" ${sel === pp ? 'selected' : ''}>${MON_FULL[(pp % 100) - 1]} ${Math.floor(pp / 100)}</option>`)].join('')}</select>
          </div>
          <div class="shm-top"><span>${title}</span><b class="num ${sum >= 0 ? 'up' : 'down'}">${sg(sum)}</b></div>
          <div class="shm-kinds">${Object.entries(byKind).map(([k, x]) => `<span>${KN[k] || k} <b class="num">${sg(x)}</b></span>`).join('')}</div>
          ${sel === 'year' ? `<div class="shm-bars">${periods.map((pp) => {
            const g = all.reduce((a, [, t]) => a + (t.months.find((m) => m.period === pp)?.gain || 0), 0);
            return `<button type="button" class="shm-b ${g >= 0 ? 'up' : 'down'}" data-p="${pp}" title="${MON_FULL[(pp % 100) - 1]}"><i style="height:${Math.max(6, Math.min(100, (Math.abs(g) / Math.max(1, ...periods.map((q) => Math.abs(all.reduce((a, [, t]) => a + (t.months.find((m) => m.period === q)?.gain || 0), 0))))) * 100)).toFixed(0)}%"></i><small>${MON_FULL[(pp % 100) - 1].slice(0, 3)}</small></button>`;
          }).join('')}</div>` : ''}
          ${missing ? `<div class="shm-year">${missing} מסלולים עוד בלי נתון ל${sel === 'year' ? 'כל החודשים' : 'חודש הזה'}</div>` : ''}
          <div class="shm-note">רווח או הפסד בכל הקרנות יחד, לפי התשואה של משרד האוצר – הערכה, בלי ההפקדות</div>
        </div>`;
      box.querySelectorAll('[data-p]').forEach((b) => { b.onclick = () => show(b.dataset.p === 'year' ? 'year' : Number(b.dataset.p)); });
      box.querySelector('select').onchange = (e) => { if (e.target.value) show(Number(e.target.value)); };
    };
    show(last);
  }
  for (const el of document.querySelectorAll('.sp-month[data-mk]')) {
    const t = r.tracks?.[el.dataset.mk];
    if (!t) continue;
    const max = Math.max(...t.months.map((m) => Math.abs(m.gain)), 1);
    const down = t.months.filter((m) => m.pct < 0).length;
    const firstMove = t.moves?.at(-1);
    el.querySelector('.spm-body').innerHTML = `
      <div class="spm-sum"><b class="${t.total >= 0 ? 'pos' : 'neg'}">${t.total >= 0 ? '+' : '−'}${ils(t.total)}</b>
        <span>ב־${t.months.length} החודשים האחרונים (<span dir="ltr">${t.pct >= 0 ? '+' : ''}${t.pct}%</span>)${down ? ` · ${down} חודשים בירידה` : ' · אף חודש לא ירד'}</span></div>
      <div class="spm-bars">${t.months.slice().reverse().map((m) => `<div class="spm-row">
          <span class="spm-m">${lbl(m.period)}${m.tracks ? `<small class="spm-tr ${m.known ? '' : 'guess'}">${esc(m.tracks.join(' + '))}${m.known ? '' : ' ?'}</small>` : ''}</span>
          <span class="spm-track"><i class="${m.gain >= 0 ? 'up' : 'down'}" style="width:${Math.max(3, (Math.abs(m.gain) / max) * 100).toFixed(0)}%"></i></span>
          <span class="spm-v"><b class="num ${m.gain >= 0 ? 'pos' : 'neg'}">${m.gain >= 0 ? '+' : '−'}${ils(m.gain)}</b><small dir="ltr">${m.pct >= 0 ? '+' : ''}${Number(m.pct).toFixed(2)}%</small></span></div>`).join('')}</div>
      ${t.mixed ? `<div class="spm-note">🔀 הכסף עבר בין מסלולים (${(t.moves || []).map((mv) => dmy(mv.date)).filter((d, i, arr) => arr.indexOf(d) === i).join(', ')}). כל חודש מחושב לפי המסלולים שהכסף היה בהם, לפי מה שכלל מציגים: המסלולים של השנה הנוכחית ותאריכי המעברים. כשהכסף היה בכמה מסלולים בבת אחת – בחלקים שווים (כלל לא מפרטים כמה בכל אחד). חודש עם „?” – לפני ינואר, המסלול לא ידוע בוודאות.</div>`
        : firstMove ? `<div class="spm-note">🔀 היה מעבר מסלול ב־${dmy(firstMove.date)} – החודשים שלפניו מחושבים לפי המסלול הנוכחי, ולכן לא מדויקים.</div>` : ''}
      <div class="spm-note">התשואה החודשית של המסלול לפי משרד האוצר (אחרי דמי ניהול ממוצעים). הסכום בשקלים הוא הערכה: לפי היתרה שלכם היום, אחורה חודש אחר חודש, בניכוי ההפקדות (≈ ${ils(t.deposit)} בחודש).</div>`;
    el.hidden = false;
  }
}

async function savingsJobFlow(login, running = null) {
  const box = document.getElementById('savJob');
  if (!box) return;
  document.getElementById('savUpdate')?.setAttribute('disabled', '');
  let st = running || await api('/api/funds/update', { method: 'POST', body: login ? { login } : {} }).catch((e) => ({ status: 'failed', message: e.message, results: [] }));
  if (!running && otpApp() && st.ticket && !['ok', 'failed'].includes(st.status)) readSmsInApp(st);
  const who = () => (st.of > 1 && st.label ? ` – ${esc(st.label)} (${st.step}/${st.of})` : '');
  const draw = () => {
    if (!box.isConnected) return;
    if (st.status === 'need_code') {
      box.innerHTML = `<form class="pairform" id="savCode">
          <div>📱 ${st.attempt > 1 ? 'הקוד לא התקבל. הקלידו שוב:' : `כלל שלחו SMS עם קוד${who()}. הקלידו אותו כאן:`}</div>
          <input name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="10" required>
          <button class="btn brand" type="submit">שליחה</button>
          <button class="btn ghost small" type="button" id="savCancel">ביטול</button>
          ${otpApp() && st.ticket ? '<button class="btn ghost block" type="button" id="savSms">📱 לקרוא את הקוד מה־SMS</button>' : ''}</form>`;
      box.querySelector('#savSms')?.addEventListener('click', () => readSmsInApp(st));
      box.querySelector('input').focus();
      box.querySelector('#savCode').onsubmit = async (e) => {
        e.preventDefault();
        st = await api('/api/funds/update/code', { method: 'POST', body: { code: new FormData(e.target).get('code') } }).catch((er) => ({ ...st, message: er.message }));
        draw(); poll();
      };
      box.querySelector('#savCancel').onclick = async () => { st = await api('/api/funds/update/cancel', { method: 'POST' }).catch(() => st); draw(); poll(); };
    } else if (st.status === 'ok') {
      box.innerHTML = `<div class="ok">✅ עודכן</div>`;
      setTimeout(() => { if (location.hash === '#savings') screenSavings(); }, 1200);
    } else if (st.status === 'failed') {
      box.innerHTML = `<div class="bad">✗ ${esc(st.message || 'לא הצליח')}</div>`;
      document.getElementById('savUpdate')?.removeAttribute('disabled');
      if (st.results?.some((x) => x.ok)) setTimeout(() => { if (location.hash === '#savings') screenSavings(); }, 4000);
    } else {
      box.innerHTML = `<div class="muted">🔄 ${st.status === 'saving' ? 'שומר…' : st.status === 'details' ? esc(st.message || 'קורא מכלל…') : st.status === 'checking' ? 'בודק את הקוד…' : 'מתחבר לכלל… (עד דקה)'}${who()}</div>
        ${otpApp() && st.ticket && st.status === 'starting' ? '<button class="btn ghost block" type="button" id="savSms">📱 לקרוא את הקוד מה־SMS</button>' : ''}`;
      box.querySelector('#savSms')?.addEventListener('click', () => readSmsInApp(st));
    }
  };
  const poll = () => {
    clearTimeout(savingsTimer);
    if (!box.isConnected || ['ok', 'failed', 'need_code'].includes(st.status)) return;
    savingsTimer = setTimeout(async () => { st = await api('/api/funds/update').catch(() => st); draw(); poll(); }, 2000);
  };
  draw(); poll();
}

// ---------- home ----------
function daysLeftInMonth() {
  const today = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Jerusalem' }));
  const last = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
  return last - today.getDate() + 1;
}

function monthPicker(isNow) {
  return `<div class="month-pick">
      <button class="round-btn" id="prev" aria-label="חודש קודם">›</button>
      <h2>${monthLabel(month)}${monthMode === 'charge' ? '<small class="mode">לפי מועד החיוב</small>' : ''}</h2>
      <button class="round-btn" id="next" aria-label="חודש הבא" ${canGoNext() ? '' : 'disabled'}>‹</button>
    </div>
    ${month > openM ? '<div class="muted" style="text-align:center;font-size:12.5px;margin:-6px 0 10px">חודש הבא – מה שכבר מצטבר בו עד עכשיו</div>' : ''}`;
}
// one month past the open one: what's already piling up for the next bill
const canGoNext = () => month < shiftMonth(openM, 1);
function bindMonthPicker() {
  document.getElementById('prev').onclick = () => { month = shiftMonth(month, -1); render(); };
  document.getElementById('next').onclick = () => { if (canGoNext()) { month = shiftMonth(month, 1); render(); } };
}

async function screenHome() {
  const [s, inc, waiting, sav, fx, fc] = await Promise.all([api(`/api/summary?month=${month}`), api(`/api/income?month=${month}`), countWaiting(),
    api(`/api/savings?month=${month}`).catch(() => null), api(`/api/fixed?month=${month}`).catch(() => ({ items: [] })),
    api(`/api/forecast?month=${month}`).catch(() => null)]);
  const [plan, hist, unlinked, biz] = await Promise.all([
    fc?.future ? api(`/api/planned?month=${month}`).catch(() => null) : null,
    api(`/api/category-history?month=${month}`).catch(() => null),
    api('/api/unlinked-cards').then((r) => r.cards).catch(() => []),
    api('/api/biz/summary').catch(() => null)]);
  catHist = hist;
  fixedItems = fx.items;
  // the open month moves on by itself (charge day, new month) – an app left open keeps up
  if (sav?.open_month && sav.open_month !== openM) openM = sav.open_month;
  const t = s.total;
  const isNow = month >= openM;
  const push = await pushState().catch(() => 'unsupported');
  const daysLeft = month === openM ? daysLeftInMonth() : 0;
  // fixed payments still to come this month (not guessing purchases that haven't happened)
  const toCome = fc && fc.future ? Number(fc.fixed.pending || 0) : 0;

  $app.innerHTML = `
    ${push === 'off' ? `<div class="banner"><span class="em">🔔</span><span class="grow">לקבל התראה על כל הוצאה חדשה?</span><button class="act" id="bannerPush">הפעלה</button></div>` : ''}
    ${waiting ? `<a class="banner warm" href="#classify"><span class="em">📥</span><span class="grow">${waiting === 1 ? 'הוצאה אחת מחכה' : `${waiting} הוצאות מחכות`} לבחירת קטגוריה</span><span>‹</span></a>` : ''}
    ${(unlinked || []).map((c) => `<a class="banner warm" href="#accounts"><span class="em">💳</span><span class="grow">בבנק יש חיוב של ${esc(c.label)} (<span class="num">${ils(c.amount)}</span> ב־${dm(ilDate(c.date))}), אבל הכרטיס לא מחובר – העסקאות שלו חסרות כאן. לחיבור</span><span>‹</span></a>`).join('')}
    ${!Object.keys(PROVIDERS).length ? '<a class="banner warm" href="#accounts"><span class="em">🏦</span><span class="grow">חברו את הבנק וכרטיסי האשראי כדי שההוצאות יופיעו כאן</span><span>‹</span></a>' : ''}
    ${!s.categories.some((c) => c.budget !== null && c.name !== 'לקבועים') ? `<a class="banner" href="#settings/budget"><span class="em">💡</span><span class="grow">עוד לא הגדרתם תקציב לסופר, דלק ושאר הקטגוריות – הגדרות ← 💰 תקציב חודשי</span><span>‹</span></a>` : ''}
    ${monthPicker(isNow)}
    ${monthCard({ f: fc, t, inc, toCome, isNow, daysLeft, plan })}
    ${isNow ? bizHomeCard(biz) : ''}
    ${sav ? savingsCard(sav, { month, isOpen: month === openM, fc }) : ''}
    <div class="section-title">קטגוריות <small>${monthLabel(month)} · <button type="button" class="quiet-link" data-reorder="top" data-shown="${s.categories.filter(shownOnHome).map((c) => c.id).join(',')}">שינוי סדר</button></small></div>
    <div class="cats">${s.categories.filter(shownOnHome).map(catCard).join('')}</div>
    <button class="mc-add" type="button" id="homeAddCat" style="margin:4px 0 8px">＋ קטגוריה חדשה<small>למשל להפריד משהו מקטגוריה קיימת</small></button>`;
  document.getElementById('fcLog')?.addEventListener('click', () => forecastLogSheet(month));
  $app.querySelectorAll('[data-project-close]').forEach((b) => { b.onclick = (e) => { e.stopPropagation(); projectCloseSheet(b.dataset.projectClose, () => render()); }; });
  $app.querySelector('[data-plan-new]')?.addEventListener('click', () => planSheet({ month, onDone: () => render() }));
  $app.querySelectorAll('[data-plan]').forEach((b) => { b.onclick = () => planItemSheet(b.dataset.plan, month, () => render()); });
  $app.querySelectorAll('[data-editcat]').forEach((b) => { b.onclick = (e) => { e.stopPropagation(); editCategorySheet(b.dataset.editcat, () => render()); }; });
  $app.querySelectorAll('[data-reorder]').forEach((b) => { b.onclick = (e) => { e.stopPropagation(); reorderSheet(b.dataset.reorder, (b.dataset.shown || '').split(',').filter(Boolean), () => render()); }; });

  document.getElementById('homeAddCat')?.addEventListener('click', () => newCategorySheet({ onCreated: async (id, v) => {
    setTimeout(async () => {
      await (sheetBack || Promise.resolve());
      toast(`${v.icon} ${v.name} נוצרה · כדי להעביר אליה חיוב: לחיצה עליו ← בחירת הקטגוריה ← „לזכור”`);
      render();
    }, 0);
  } }));
  bindMonthPicker(isNow);
  document.getElementById('bannerPush')?.addEventListener('click', async () => { await enablePush(); render(); });
  bindAccordions($app);
}

/** On the home screen: "בזבוזים משתנים" when used; a project in months it was used (and in the open month while it runs) */
function shownOnHome(c) {
  if (c.is_fallback) return Boolean(c.lines);
  if (c.project) return Boolean(c.lines) || (!c.closed_at && month === openM);
  return true;
}

/** A project is over – or back on */
async function projectCloseSheet(id, onDone) {
  const c = categories.find((x) => String(x.id) === String(id));
  if (!c) return;
  if (c.closed_at) {
    if (!(await confirmSheet({ title: `לפתוח מחדש את „${c.name}”?`, text: 'הקטגוריה תחזור לבחירה ולמסך הבית, וחיובים מבתי העסק שלימדתם לה ייכנסו אליה שוב.', ok: 'פתיחה מחדש' }))) return;
  } else if (!(await confirmSheet({ title: `✓ „${c.name}” הסתיים?`, text: 'הקטגוריה תיעלם מהבחירה וממסך הבית. ההוצאות שלה נשארות בחודשים שבהם היו, וחיובים חדשים מאותם בתי עסק יחזרו להיכנס לקטגוריה הרגילה שלהם.', ok: 'סיום הפרויקט' }))) return;
  await api(`/api/categories/${c.id}`, { method: 'PUT', body: { closed: !c.closed_at } });
  await loadCategories();
  toast(c.closed_at ? '↩︎ נפתח מחדש' : '✓ הפרויקט הסתיים');
  onDone();
}

/** "2026-12-02" → "2.12" */
const dm = (iso) => { const [, m, d] = String(iso).slice(0, 10).split('-').map(Number); return `${d}.${m}`; };

// Forecast -----------------------------------------------------------------
let fixedItems = [];
// Savings ------------------------------------------------------------------
const MONTHS_SHORT = ['ינו׳', 'פבר׳', 'מרץ', 'אפר׳', 'מאי', 'יוני', 'יולי', 'אוג׳', 'ספט׳', 'אוק׳', 'נוב׳', 'דצמ׳'];
function savingsCard(v, { month: shown, isOpen = true, fc = null } = {}) {
  const open = openCats.has('savings');
  const sign = (x) => (x < 0 ? '−' : '+');
  const mName = (m) => MONTHS[Number(m.slice(5)) - 1];
  // this month's row shows the forecast (income incl. expected − expected expenses), not "so far"
  const months = v.months; // each month's number = its month card (forecast while it runs)
  const rows = months.filter((x) => x.income || x.expenses);
  const max = Math.max(...rows.map((x) => Math.abs(x.saved)), 1);
  const when = (d) => new Date(d).toLocaleString('he-IL', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jerusalem' });
  const f = v.forecast || null; // the server runs it to the end of the shown month (none for past months)
  const shownRow = months.find((x) => x.month === shown);
  let head;
  if (f && f.total !== null) {
    const monthDelta = fc?.future ? fc.left : null;
    head = `<div class="title"><div class="name">תחזית סוף החודש</div>
        <div class="sub">היום <span class="num">${v.bankTotal < 0 ? '−' : ''}${ils(v.bankTotal)}</span>${monthDelta !== null ? ` · ${mName(shown)} צפוי ${monthDelta < 0 ? 'לגרוע' : 'להוסיף'} <span class="num">${ils(monthDelta)}</span>` : ''}</div></div>
      <div class="left"><div class="v num ${f.total < 0 ? 'over' : 'good'}">${f.total < 0 ? '−' : ''}${ils(f.total)}</div><div class="k">בעו"ש ב־${dm(f.until)}</div></div>`;
    if (f.prevEnd) {
      const d = Math.round(f.total - f.prevEnd.total);
      head = head.replace('</div></div>\n      <div class="left">', `</div>
        <div class="sub prev-end">ב־${dm(f.prevEnd.until)} צפוי <span class="num">${f.prevEnd.total < 0 ? '−' : ''}${ils(f.prevEnd.total)}</span> · <b class="${d >= 0 ? 'good' : 'over'}">${d >= 0 ? '↑ שיפור' : '↓ ירידה'} של <span class="num">${ils(d)}</span></b></div></div>
      <div class="left">`);
    }
  } else if (shownRow && (shownRow.income || shownRow.expenses)) {
    head = `<div class="title"><div class="name">כמה נשאר בצד</div><div class="sub">ב${mName(shown)} ${shownRow.saved >= 0 ? 'נשאר בצד' : 'הוצאנו יותר מההכנסות'}</div></div>
      <div class="left"><div class="v num ${shownRow.saved < 0 ? 'over' : 'good'}">${sign(shownRow.saved)}${ils(shownRow.saved)}</div><div class="k">${shownRow.saved >= 0 ? 'חיסכון' : 'גירעון'}</div></div>`;
  } else {
    head = `<div class="title"><div class="name">כמה נשאר בצד</div><div class="sub">אין עדיין נתונים לחודש הזה</div></div><div class="left"></div>`;
  }
  // a month after this one: the end of this month, between its lines and the next month's
  const prevEndAfter = (li) => {
    const pe = f?.prevEnd; if (!pe) return '';
    const here = f.lines[li]; const next = f.lines[li + 1];
    if ((here.date || '') > pe.until || (next && (next.date || '9999') <= pe.until)) return '';
    return `<div class="brow total prev-end-row"><span>= צפוי ב־${dm(pe.until)} <small class="muted">סוף ${MONTHS[Number(pe.until.slice(5, 7)) - 1]}</small></span><b class="num ${pe.total < 0 ? 'neg' : 'good'}">${pe.total < 0 ? '−' : ''}${ils(pe.total)}</b></div>`;
  };
  return `<div class="card cat ${open ? 'open' : ''}" data-acc="savings">
    <div class="head">
      <div class="tile" style="background:#fff3d6">🏦</div>
      ${head}
      <span class="chev">‹</span>
    </div>
    <div class="acc-body" ${open ? '' : 'hidden'}>
      ${v.bank.length ? `<div class="bank">
        ${v.bank.map((b) => `<div class="brow"><span>🏦 ${v.bank.length > 1 ? acctHtml(b.provider, b.account_number) : 'יתרה בעו"ש'} <small class="muted">עודכן ${when(b.updated_at)}</small></span><b class="num ${b.balance < 0 ? 'neg' : ''}">${b.balance < 0 ? '−' : ''}${ils(b.balance)}</b></div>`).join('')}
        ${f ? `
        <div class="sav-title" style="margin-top:6px">עד סוף החודש</div>
        ${f.lines.map((l, li) => [(() => {
          const amt = `<b class="num ${l.amount >= 0 ? 'good' : ''}">${l.amount >= 0 ? '+' : '−'}${ils(l.amount)}</b>`;
          if (l.kind === 'cards' && l.date && (l.cards?.length || l.expected?.length || l.budget)) {
            const accts = [...new Set((l.cards || []).filter((c) => c.n && c.account?.length <= 4).map((c) => c.account))];
            const co = cardCompanies(l.cards, l.expected);
            return `<details class="fc-cards"><summary class="brow"><span>💳 ${co ? `חיוב ${esc(co)}` : esc(l.name)} <small class="muted">${dm(l.date)} ‹</small></span>${amt}</summary>
              ${l.n ? `<div class="brow sub"><span>כבר בכרטיסים <small class="muted">${l.n} עסקאות${accts.length ? ` · ${accts.join(', ')}` : ''}</small></span><b class="num">−${ils(l.known)}</b></div>` : ''}
              ${l.expected?.length ? `<div class="brow sub"><span>קבועים שעוד ייכנסו <small class="muted">${shortList(l.expected.map((e) => e.name), 3)}</small></span><b class="num">−${ils(l.expected.reduce((a, e) => a + e.amount, 0))}</b></div>` : ''}
              ${l.budget ? `<div class="brow sub"><span>עוד צפוי לפי התקציב <small class="muted">${l.budgetCats.map((c) => `${esc(c.name)} ${Math.round(c.left).toLocaleString('he-IL')}`).join(' · ')}</small></span><b class="num">−${ils(l.budget)}</b></div>` : ''}
            </details>`;
          }
          return `<div class="brow"><span>${l.amount >= 0 ? '➕' : esc(l.icon)} ${esc(l.name)} <small class="muted">${l.date ? (l.late ? `היה אמור ב־${dm(l.date)}` : dm(l.date)) : ''}${l.kind === 'cards' && l.n ? ` · ${l.n} עסקאות` : ''}${l.note ? `${l.date ? ' · ' : ''}${esc(l.note)}` : ''}</small></span>${amt}</div>`;
        })(), prevEndAfter(li)].join('')).join('') || '<div class="muted" style="font-size:13px;padding:4px">אין חיובים או הכנסות צפויים עד סוף החודש.</div>'}
        <div class="brow total"><span>= יתרה צפויה ב־${dm(f.until)}</span><b class="num ${f.total < 0 ? 'neg' : 'good'}">${f.total < 0 ? '−' : ''}${ils(f.total)}</b></div>
        <div class="muted" style="font-size:12px;line-height:1.6;padding:6px 4px 0">כולל משכורות שעוד לא נכנסו, חיובי כרטיסים לפי תאריך החיוב, וקבועים שיורדים ישר מהבנק (משכנתא, הלוואות). ${f.lines.some((l) => l.budget) ? 'מה שנשאר בתקציב המשתנים נכלל בחיובי הכרטיסים – כל קטגוריה בחיוב של הכרטיס שבו אתם משלמים עליה בדרך כלל' : 'לא כולל קניות שעוד לא נעשו'}${f.cardsLater ? `, וקניות של ${ils(f.cardsLater)} שיחויבו רק בחודש שאחרי` : ''}.</div>` : ''}
      </div>` : '<div class="muted" style="font-size:13px;padding:8px 4px">היתרה בעו"ש תופיע אחרי הסנכרון הבא.</div>'}
      <div class="sav-title">כמה נשאר בצד בכל חודש <small class="muted" style="font-weight:400">הכנסות פחות הוצאות</small></div>
      <div class="sav-bars">${rows.map((x) => `
        <div class="sav-row ${x.month === shown ? 'cur' : ''} ${x.partial ? 'partial' : ''}"><span class="m">${MONTHS_SHORT[Number(x.month.slice(5)) - 1]}${x.partial ? ' (חלקי)' : x.expected ? ' (צפוי)' : ''}</span>
          <div class="sb"><i class="${x.saved < 0 ? 'neg' : ''}" style="width:${x.partial ? 0 : (Math.abs(x.saved) / max) * 100}%"></i></div>
          <b class="num ${x.partial ? 'muted' : x.saved < 0 ? 'neg' : 'good'}">${sign(x.saved)}${ils(x.saved)}</b></div>`).join('') || '<div class="muted">אין עדיין נתונים</div>'}
      </div>
      ${v.closedCount ? `<div class="brow total"><span>סה״כ בחודשים שהסתיימו <small class="muted">${v.closedCount}</small></span><b class="num ${v.total < 0 ? 'neg' : 'good'}">${sign(v.total)}${ils(v.total)}</b></div>` : ''}
      ${rows.some((x) => x.expected) ? `<div class="brow"><span>כולל הצפי ל${rows.filter((x) => x.expected).map((x) => mName(x.month)).join(' ול')}</span><b class="num ${v.totalWithForecast < 0 ? 'neg' : 'good'}">${sign(v.totalWithForecast)}${ils(v.totalWithForecast)}</b></div>` : ''}
      <div class="muted" style="font-size:12px;line-height:1.6;padding:8px 4px 2px">כל חודש מראה את אותו מספר כמו כרטיס החודש שלו: סופי לחודש שהסתיים, צפוי לחודש שעוד רץ.${rows.some((x) => x.partial) ? ' חודש „חלקי” הוא החודש שבו התחיל המעקב – חסרים בו נתונים, ולכן הוא לא נכלל בסה״כ.' : ''}</div>
    </div>
  </div>`;
}

// Category cards -----------------------------------------------------------
/** Fixed sub-sections: a payment still to come first (by its date), then the rest, all-paid last */
function autoOrder(subs, itemsOf) {
  const rank = (x) => {
    const its = itemsOf(x.id);
    const waiting = its.filter((i) => ['pending', 'late'].includes(i.status));
    if (waiting.length) return [0, waiting.map((i) => i.bank_date || i.due_date || '9999').sort()[0]];
    if (its.length && its.every((i) => i.status === 'paid')) return [2, ''];
    return [1, ''];
  };
  return subs.map((x, i) => ({ x, i, r: rank(x) }))
    .sort((a, b) => a.r[0] - b.r[0] || (a.r[1] < b.r[1] ? -1 : a.r[1] > b.r[1] ? 1 : 0) || a.i - b.i).map((o) => o.x);
}

/** ↕️ the fixed sub-sections by hand: arrows, save – or back to automatic */
function reorderSheet(parentId, shown, onDone) {
  // start from the order on screen; sub-sections not shown this month keep their place after them
  const top = parentId === 'top'; // the categories themselves, as on the home screen
  const all = top ? topLevel() : childrenOf(Number(parentId));
  const first = shown.map((id) => all.find((c) => String(c.id) === String(id))).filter(Boolean);
  // the empty catch-all ("אחר") isn't on the home screen – not in the list either, it stays last
  const hidden = top ? all.filter((c) => c.is_fallback && !first.includes(c)) : [];
  const list = [...first, ...all.filter((c) => !first.includes(c) && !hidden.includes(c))];
  const draw = () => list.map((c, i) => `<div class="ro-row"><span>${esc(c.icon || '•')} ${esc(c.name)}</span>
      <button type="button" class="round-btn sm" data-up="${i}" ${i ? '' : 'disabled'} aria-label="למעלה">↑</button>
      <button type="button" class="round-btn sm" data-down="${i}" ${i < list.length - 1 ? '' : 'disabled'} aria-label="למטה">↓</button></div>`).join('');
  const { el, close } = openSheet(`<h3>↕️ ${top ? 'סדר הקטגוריות' : 'סדר התשלומים הקבועים'}</h3>
    <div class="hint" style="margin-top:-4px">${top ? 'כך הן יופיעו במסך הבית ובבחירת קטגוריה – לשניכם' : fixedOrderManual ? 'הסדר שקבעתם' : 'עכשיו: אוטומטי – מה שקרוב למעלה, מה ששולם למטה'}</div>
    <div class="ro-list">${draw()}</div>
    <button class="btn brand block" type="button" data-save>שמירת הסדר</button>
    ${fixedOrderManual && !top ? '<button class="btn ghost block" type="button" data-auto>↺ חזרה לסדר אוטומטי</button>' : ''}
    <button class="btn ghost block" type="button" data-close>ביטול</button>`);
  const box = el.querySelector('.ro-list');
  box.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    const i = Number(b.dataset.up ?? b.dataset.down); const j = b.dataset.up !== undefined ? i - 1 : i + 1;
    if (j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    box.innerHTML = draw();
  });
  el.querySelector('[data-save]').onclick = async () => {
    await api('/api/categories/order', { method: 'PUT', body: { ids: [...list, ...hidden].map((c) => c.id), top } });
    close(); toast('↕️ הסדר נשמר'); await loadCategories(); onDone?.();
  };
  el.querySelector('[data-auto]')?.addEventListener('click', async () => {
    await api('/api/categories/order', { method: 'PUT', body: { ids: null } });
    close(); toast('↺ סדר אוטומטי'); await loadCategories(); onDone?.();
  });
}

let catHist = null;
/** "↓ ₪640 less than usual by this point of the month" – compared with the months before */
function vsUsual(c, spent) {
  const h = catHist?.cats?.[c.id];
  if (!h || !catHist.months.length || h.avg < 1) return null;
  const partial = catHist.frac < 0.98;
  const base = partial ? h.avgToDate : h.avg;
  const diff = spent - base;
  const near = Math.abs(diff) < Math.max(40, base * 0.07);
  const when = partial ? 'עד היום בחודש' : catHist.months.length > 1 ? `מהממוצע (${catHist.months.length} חודשים)` : 'מהחודש הקודם';
  const text = near ? `≈ כמו הרגיל ${partial ? 'לתאריך הזה' : 'בחודשים קודמים'}`
    : diff < 0 ? `<b class="pos">↓ ${ils(-diff)} פחות</b> ${partial ? 'מהרגיל לתאריך הזה' : when}`
      : `<b>↑ ${ils(diff)} מעל</b> ${partial ? 'הרגיל לתאריך הזה' : when.replace(/^מה/, 'ה')}`;
  // spending faster than usual (for the date): the bar turns amber before the budget runs out
  return { base, text, up: !near && diff > 0 };
}
/** Six months of a category as small bars, the shown month's forecast dashed */
function histChart(c, spent) {
  const h = catHist?.cats?.[c.id];
  if (!h || !catHist.months.length) return '';
  const budget = c.budget;
  const proj = catHist.frac > 0.05 && catHist.frac < 0.98 ? Math.max(spent, spent / catHist.frac) : spent;
  const top = Math.max(budget || 0, proj, ...h.months.map((m) => m.spent), 1);
  const H = 84;
  const col = (v, label, cur = false) => {
    const over = budget && v > budget;
    const hgt = Math.max(2, Math.round((v / top) * H));
    const inner = cur
      ? `<div class="hb cur" style="height:${Math.max(2, Math.round((proj / top) * H))}px"><i style="height:${proj ? Math.round((spent / proj) * 100) : 0}%"></i></div>`
      : `<div class="hb ${over ? 'over' : ''}" style="height:${hgt}px"></div>`;
    return `<div class="hc">${inner}<span class="${cur ? 'cur' : ''}">${label}</span></div>`;
  };
  const short = (mo) => monthLabel(mo).split(' ')[0].replace(/^(\S{3})\S+$/, '$1׳');
  return `<div class="hist">
      <div class="hist-chart" style="height:${H + 18}px">
        ${budget ? `<div class="hist-budget" style="bottom:${18 + Math.round((budget / top) * H)}px"><span>תקציב ${ils(budget)}</span></div>` : ''}
        ${h.months.map((m) => col(m.spent, short(m.month))).join('')}${col(spent, short(month), true)}
      </div>
      <div class="hist-note">ממוצע <b class="num">${ils(h.avg)}</b> לחודש${catHist.frac < 0.98 ? ` · עד היום בחודש בדרך כלל <span class="num">${ils(h.avgToDate)}</span> · מקווקו = הצפי לסוף החודש` : ''}</div>
    </div>`;
}

function catCard(c) {
  if (c.project) return projectCard(c);
  const spent = Number(c.spent);
  const vs = vsUsual(c, spent);
  const hasBudget = c.budget !== null;
  const pct = hasBudget && c.budget ? (spent / c.budget) * 100 : 0;
  const left = hasBudget ? c.budget - spent : null;
  const subs = c.children.filter((x) => x.lines || x.budget !== null);
  const key = `cat-${c.id}`;
  const open = openCats.has(key);
  // Fixed expenses: expected payments live inside their sub-section, with a paid / expected indicator.
  const items = c.name === 'לקבועים' ? fixedItems : [];
  const itemsOf = (id) => items.filter((i) => i.category_id === id);
  const childIds = new Set(c.children.map((x) => x.id));
  const directItems = items.filter((i) => !childIds.has(i.category_id));
  const toPay = items.filter((i) => ['pending', 'late'].includes(i.status) && i.expected).reduce((a, i) => a + i.expected, 0);
  let subsShown = c.children.filter((x) => x.lines || x.budget !== null || itemsOf(x.id).length);
  // fixed: what's coming soonest on top, what's all paid at the bottom – unless the family set an order
  if (items.length && !fixedOrderManual) subsShown = autoOrder(subsShown, itemsOf);
  const body = c.children.length
    ? `${items.length ? fixedSummary(items) : ''}
      <div class="subs ${items.length ? 'with-head' : ''}">
        ${items.length ? `<div class="subs-head"><span>לפי נושא</span><button type="button" data-reorder="${c.id}" data-shown="${subsShown.map((x) => x.id).join(',')}">שינוי סדר</button></div>` : ''}
        ${subsShown.map((x) => subRow({ key: `cat-${x.id}`, icon: x.icon || '•', name: x.name, amount: x.spent, budget: x.budget, query: `category=${x.id}`, lines: x.lines, items: itemsOf(x.id) })).join('') || '<div class="muted" style="padding:6px">אין הוצאות החודש</div>'}
        ${c.direct_lines || directItems.length ? subRow({ key: `dir-${c.id}`, icon: '📎', name: 'בלי תת־נושא', amount: c.direct_spent, budget: null, query: `category=${c.id}&direct=1`, lines: c.direct_lines, items: directItems }) : ''}
      </div>`
    : `<div class="mini-list" data-load="category=${c.id}" data-weekly="1"></div>`;
  return `<div class="card cat ${open ? 'open' : ''}" data-acc="${key}">
    <div class="head">
      <div class="tile" style="background:${tileColor(c.id)}">${esc(c.icon || '📁')}</div>
      <div class="title">
        <div class="name-row"><span class="name">${esc(c.name)}</span>
          ${hasBudget ? `<span class="left-tag ${left < 0 ? 'bad' : 'ok'}">${left < 0 ? 'חריגה' : 'נשאר'} <span class="num">${ils(left)}</span></span>` : ''}</div>
        <div class="spent"><b class="num">${netAmt(spent)}</b> <span class="of">${hasBudget ? `מתוך <span class="num">${ils(c.budget)}</span>` : (c.is_fallback ? 'מחכה לסיווג' : `${c.lines} תנועות`)}</span></div>
      </div>
      <span class="chev">‹</span>
    </div>
    ${hasBudget ? `<div class="bar">${vs && c.budget ? `<b class="usual" style="right:${Math.min(99.5, (vs.base / c.budget) * 100)}%"></b>` : ''}<i class="${pct > 100.5 ? 'bad' : pct >= 85 || vs?.up ? 'warn' : ''}" style="width:${Math.min(100, pct)}%"></i></div>` : ''}
    ${vs ? `<div class="vs-usual ${vs.up && hasBudget ? 'up' : ''}">${vs.text}</div>` : ''}
    <div class="acc-body" ${open ? '' : 'hidden'}>${histChart(c, spent)}${body}
      ${c.name === 'לקבועים' ? '' : `<button type="button" class="cat-edit" data-editcat="${c.id}">✏️ עריכה · שם${c.is_fallback ? '' : ', תקציב'} ואייקון</button>`}</div>
  </div>`;
}

/** A temporary category (a renovation…): this month, and the whole project against its own budget */
function projectCard(c) {
  const spent = Number(c.spent);
  const total = Number(c.project_spent || 0);
  const pb = c.project_budget === null || c.project_budget === undefined ? null : Number(c.project_budget);
  const pct = pb ? (total / pb) * 100 : 0;
  const left = pb !== null ? pb - total : null;
  const key = `cat-${c.id}`;
  const open = openCats.has(key);
  const meta = categories.find((x) => x.id === c.id);
  const ended = c.closed_at ? `הסתיים ב־${dm(ilDate(c.closed_at))}` : '';
  const tag = pb !== null
    ? `<span class="left-tag ${left < 0 ? 'bad' : 'ok'}">${left < 0 ? 'חריגה' : 'נשאר'} <span class="num">${ils(left)}</span></span>`
    : `<span class="left-tag gray">${c.closed_at ? '✓ הסתיים' : '⏳ פרויקט'}</span>`;
  const startedOn = meta?.starts_on ? ` · מ־${dm(meta.starts_on)}` : '';
  return `<div class="card cat proj ${open ? 'open' : ''}" data-acc="${key}">
    <div class="head">
      <div class="tile" style="background:${tileColor(c.id)}">${esc(c.icon || '🛠️')}</div>
      <div class="title">
        <div class="name-row"><span class="name">${esc(c.name)}</span>${tag}</div>
        <div class="spent"><b class="num">${netAmt(spent)}</b> <span class="of">החודש</span></div>
        <div class="proj-total">כל הפרויקט: <span class="num">${ils(total)}</span>${pb !== null ? ` מתוך <span class="num">${ils(pb)}</span>` : ''}${startedOn}${pb !== null && c.closed_at ? ' · הסתיים' : ''}</div>
      </div>
      <span class="chev">‹</span>
    </div>
    ${pb ? `<div class="bar"><i class="${barClass(pct)}" style="width:${Math.min(100, pct)}%"></i></div>` : ''}
    <div class="acc-body" ${open ? '' : 'hidden'}>
      <div class="hint" style="padding:2px 4px 8px;font-size:13px">${ended ? `${ended}. ` : ''}בתחזית החודשית נספר רק מה שכבר יצא, לא כל תקציב הפרויקט.</div>
      <div class="mini-list" data-load="category=${c.id}" data-weekly="1"></div>
      <button type="button" class="cat-edit" data-editcat="${c.id}">✏️ עריכה · שם, תקציב הפרויקט ואייקון</button>
      <button type="button" class="cat-edit" data-project-close="${c.id}">${c.closed_at ? '↩︎ לפתוח מחדש' : '✓ הפרויקט הסתיים'}</button>
    </div>
  </div>`;
}

/** Delete a category: first choose where its charges (all months) and taught shops go */
async function deleteCategorySheet(id, onDone) {
  const c = categories.find((x) => x.id === Number(id));
  if (!c) return;
  const u = await api(`/api/categories/${c.id}?usage=1`);
  const gone = new Set([c.id, ...childrenOf(c.id).map((k) => k.id)]);
  const opts = [];
  for (const t of topLevel()) {
    if (gone.has(t.id) || t.name === 'הוצאות מתוכננות') continue;
    opts.push({ value: t.id, label: `${t.icon || '📁'} ${t.name}` });
    for (const k of childrenOf(t.id)) if (!gone.has(k.id)) opts.push({ value: k.id, label: `   ↳ ${k.icon || '•'} ${k.name}` });
  }
  const def = c.parent_id ?? categories.find((x) => x.name === 'בזבוזים משתנים' && !x.parent_id)?.id ?? opts[0]?.value;
  const what = [u.lines ? (u.lines === 1 ? 'הוצאה אחת' : `${u.lines} הוצאות (מכל החודשים)`) : '',
    u.rules ? (u.rules === 1 ? 'בית עסק אחד שלימדתם' : `${u.rules} בתי עסק שלימדתם`) : ''].filter(Boolean).join(u.rules === 1 ? ' ו' : ' ו־');
  formSheet({ title: `🗑 למחוק את „${c.name}”?`,
    intro: what ? `${what} יעברו לקטגוריה שתבחרו, וחיובים חדשים מאותם בתי עסק ימשיכו להיכנס אליה.` : 'אין בה הוצאות – אפשר למחוק בלי להעביר כלום.',
    fields: what ? [{ name: 'to', label: 'לאן להעביר?', type: 'select', value: def, options: opts }] : [],
    submit: 'מחיקה',
    onSubmit: async (v) => {
      await api(`/api/categories/${c.id}${v.to ? `?to=${v.to}` : ''}`, { method: 'DELETE' });
      await loadCategories();
      const to = categories.find((x) => String(x.id) === String(v.to));
      toast(`🗑 נמחקה${to ? ` · ההוצאות עברו ל${to.name}` : ''}`);
      setTimeout(onDone, 0);
    } });
}

/** Rename a category, change its budget or icon – straight from its card */
function editCategorySheet(id, onDone) {
  const c = categories.find((x) => x.id === Number(id));
  if (!c) return;
  formSheet({ title: `${c.icon || '📁'} ${c.name}`, fields: [
      { name: 'name', label: 'שם', value: c.name, required: true },
      ...(c.is_fallback ? [] : c.project
        ? [{ name: 'budget', label: 'תקציב לכל הפרויקט', type: 'number', value: c.project_budget ?? '', placeholder: '₪', hint: 'ריק = בלי תקציב' },
          { name: 'starts_on', label: 'הפרויקט התחיל ב־', type: 'date', value: c.starts_on || '', hint: 'חנויות שלימדתם לפרויקט ישלחו אליו רק קניות מהיום הזה' }]
        : [{ name: 'budget', label: 'תקציב חודשי', type: 'number', value: c.monthly_budget ?? '', placeholder: '₪', hint: 'ריק = בלי תקציב' }]),
      { name: 'icon', label: 'אייקון', type: 'emoji', value: c.icon || '📁' }],
    extra: c.is_fallback ? null : { label: '🗑 מחיקת הקטגוריה', onClick: () => deleteCategorySheet(c.id, onDone) },
    onSubmit: async (v) => {
      const body = { name: v.name.trim(), icon: v.icon };
      if (!c.is_fallback) body[c.project ? 'project_budget' : 'monthly_budget'] = v.budget === '' ? null : Number(v.budget);
      if (c.project && v.starts_on && v.starts_on !== c.starts_on) body.starts_on = v.starts_on;
      await api(`/api/categories/${c.id}`, { method: 'PUT', body });
      await loadCategories();
      toast('✅ נשמר');
      setTimeout(onDone, 0);
    } });
}

const FI_ICON = { paid: '✅', pending: '⏳', late: '⚠️', missed: '—', elsewhere: 'ℹ️' };

/** Top of the fixed category: what already left the bank, what's on the cards (and when it leaves), what's still to come */
function fixedSummary(items) {
  const sum = (xs, f) => xs.reduce((a, i) => a + (f(i) || 0), 0);
  const bank = items.filter((i) => i.status === 'paid' && i.paid_state !== 'card');
  const card = items.filter((i) => i.status === 'paid' && i.paid_state === 'card');
  const todo = items.filter((i) => ['pending', 'late'].includes(i.status) && i.expected);
  const cardDates = [...new Set(card.map((i) => i.bank_date).filter(Boolean))].sort();
  const row = (ic, label, n, amt) => `<div class="fs-row"><span>${ic} ${label} <small class="muted">(${n})</small></span><b class="num">${ils(amt)}</b></div>`;
  return `<div class="fixed-sum">
    ${bank.length ? row('✅', 'ירד מהבנק', bank.length, sum(bank, (i) => i.paid)) : ''}
    ${card.length ? row('💳', `בכרטיס, יורד מהבנק ${cardDates.length === 1 ? `ב־${dm(cardDates[0])}` : 'בחיוב הקרוב'}`, card.length, sum(card, (i) => i.paid)) : ''}
    ${todo.length ? row(todo.some((i) => i.status === 'late') ? '⚠️' : '⏳', 'עוד צפוי', todo.length, sum(todo, (i) => i.expected)) : row('🎉', 'הכל ירד', items.length, 0).replace(/<b class="num">.*?<\/b>/, '')}
  </div>`;
}
function fixedWhenText(i, many = i.lines.length > 1) {
  const d = (x) => (x ? dm(typeof x === 'string' ? x : new Date(x).toLocaleDateString('sv-SE', { timeZone: 'Asia/Jerusalem' })) : '');
  const card = i.via_bank === false;
  let when;
  if (i.status === 'paid') {
    const pre = many ? `${i.lines.length} חיובים · ` : '';
    when = i.paid_state === 'card'
      ? `${pre}נקנה בכרטיס ${d(i.paid_date)} · יורד מהבנק ב־${d(i.bank_date)}`
      : `${pre}ירד מהבנק ${d(i.bank_date || i.paid_date)}`;
  } else if (i.status === 'late') {
    when = `היה צפוי ${card ? 'בכרטיס ' : 'לרדת '}ב־${d(i.due_date)}`;
  } else if (i.status === 'elsewhere') {
    when = `חויב ${card ? 'בכרטיס ' : ''}ב־${d(i.elsewhere.date)} · נספר ב${MONTHS[Number(i.elsewhere.month.slice(5)) - 1]}`;
  } else if (i.status === 'missed') {
    when = 'לא ירד בחודש הזה';
  } else if (i.due_date) {
    when = card ? `צפוי בכרטיס ב־${d(i.due_date)}${i.bank_date && i.bank_date !== i.due_date ? ` · יורד מהבנק ב־${d(i.bank_date)}` : ''}` : `צפוי לרדת מהבנק ב־${d(i.due_date)}`;
    if (!i.pattern) when += ' · פייבוקס/ביט';
  } else when = 'עוד לא ירד';
  if (i.ends_month) when += ` · ${i.ends_month === month ? 'האחרון' : `עד ${monthLabel(i.ends_month)}`}`;
  return when;
}

const fixedRegistry = new Map(); // id → item, for opening a not-yet-charged payment
// ---------- bank loans ----------
let LOANS = new Map(); // loan number → the bank's details (name, balance, rate…)
let MORT = null; // the mortgage from Leumi's mortgages screen (balance, rate, each mortgage)
const isMortItem = (i) => /משכנת/.test(`${i.name} ${i.pattern || ''}`);
const loanName = (sn) => LOANS.get(String(sn))?.name || 'הלוואה';
const rateText = (l) => (l.rate === null || l.rate === undefined ? '' : Number(l.rate) === 0 ? 'ללא ריבית' : `ריבית ${l.rate}%`);
/** fixed payments of one loan (principal, interest) become one row; tapping it shows each line */
function groupLoanItems(items) {
  const by = new Map();
  for (const i of items) if (i.loan_sn) by.set(i.loan_sn, [...(by.get(i.loan_sn) || []), i]);
  const out = [];
  const done = new Set();
  for (const i of items) {
    const group = i.loan_sn ? by.get(i.loan_sn) : null;
    if (!group || group.length < 2) { out.push(i); continue; }
    if (done.has(i.loan_sn)) continue;
    done.add(i.loan_sn);
    const sum = (f) => Math.round(group.reduce((a, x) => a + (Number(x[f]) || 0), 0) * 100) / 100;
    const allPaid = group.every((x) => x.status === 'paid');
    const first = group.find((x) => x.status !== 'paid') || group[0];
    const interestPart = group.filter((x) => /רבית|ריבית/.test(x.name)).reduce((a, x) => a + (x.status === 'paid' ? x.paid : x.expected || 0), 0);
    out.push({
      ...first, id: `loan-${i.loan_sn}`, name: loanName(i.loan_sn), status: allPaid ? 'paid' : first.status,
      paid_state: allPaid ? (group.every((x) => x.paid_state === 'bank') ? 'bank' : 'card') : first.paid_state,
      paid: sum('paid'), expected: group.some((x) => x.expected !== null) ? sum('expected') : null, diff: sum('diff'),
      changed: Math.abs(sum('diff')) >= 1, lines: group.flatMap((x) => x.lines), interest: Math.round(interestPart * 100) / 100,
      notes: group.flatMap((x) => x.notes || []), note: null, installment: null, parts: group,
    });
  }
  return out;
}
const loanDate = (x) => (x ? new Date(`${x}T12:00:00Z`).toLocaleDateString('he-IL', { day: 'numeric', month: 'numeric', year: '2-digit' }) : '—');
/** the bank's details of a loan: how much is paid, balance, rate, end, payments left */
function loanFactsHtml(l, updatedAt) {
  const paid = Math.max(0, l.taken - l.balance);
  const facts = [
    ['יתרה לפירעון', ils2(l.balance)], ['סכום ההלוואה', ils2(l.taken)],
    ['ריבית', Number(l.rate) === 0 ? 'ללא ריבית' : `${l.rate}%${l.rate_type ? ` · ${l.rate_type.replace(/^מ\. /, '')}` : ''}`],
    ['נלקחה', loanDate(l.start)], ['מסתיימת', loanDate(l.end)], ['תשלומים שנשארו', l.left ?? '—'],
    ['התשלום הבא לפי הבנק', l.next_date ? `${loanDate(l.next_date)} · ${ils2(l.next_amount)}` : '—'],
    ...(l.payoff_fee ? [['עמלת פירעון מוקדם', l.payoff_fee]] : []), ...(l.arrears ? [['פיגור', ils2(l.arrears)]] : []),
  ];
  return `${l.taken ? `<div class="bar thin" style="margin:10px 0 4px"><i style="width:${Math.min(100, (paid / l.taken) * 100)}%"></i></div><div class="hint">שולמו ${ils2(paid)} מתוך ${ils2(l.taken)}</div>` : ''}
    <div class="bill-lines">${facts.map(([k, v]) => `<div class="bl"><span class="t">${esc(k)}</span><b class="num">${esc(String(v))}</b></div>`).join('')}</div>
    ${updatedAt ? `<div class="hint">לפי מסך ההלוואות של הבנק · עודכן ${new Date(updatedAt).toLocaleString('he-IL', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jerusalem' })}</div>` : ''}`;
}
/** every payment so far, principal and interest by month – each month opens its lines */
function loanHistoryHtml(history, { open = false } = {}) {
  if (!history.length) return '';
  const rows = history.map((h) => `<a class="bl" href="#tx/${h.ids[0]}" style="text-decoration:none;color:inherit"><span class="t">${monthLabel(h.month)}<small>קרן ${ils2(h.principal)}${h.interest ? ` · ריבית ${ils2(h.interest)}` : ''}</small></span><b class="num">${ils2(h.principal + h.interest)} ‹</b></a>`).join('');
  return open ? `<div class="bill-lines">${rows}</div>` : `<details class="details" style="margin-top:8px"><summary>כל התשלומים (${history.length})</summary><div class="bill-lines">${rows}</div></details>`;
}
/** A loan's own page (from its row in the fixed payments): this month's payment and its parts, the loan, its payments */
const durText = (n) => {
  const y = Math.floor(n / 12); const mo = n % 12;
  const ys = y === 0 ? '' : y === 1 ? 'שנה' : y === 2 ? 'שנתיים' : `${y} שנים`;
  const ms = mo === 0 ? '' : mo === 1 ? 'חודש' : mo === 2 ? 'חודשיים' : `${mo} חודשים`;
  return ys && ms ? `${ys} ו${ms}` : ys || ms || '0';
};
function mortTracksHtml(tracks) {
  const open = tracks.filter((t) => t.open);
  const closed = tracks.filter((t) => !t.open);
  const sum = open.reduce((a, t) => a + (t.balance || 0), 0) || 1;
  const row = (t) => `<details class="mtrack">
    <summary><span class="mt-n"><b>${esc(t.name)}</b><small>${t.formula ? esc(t.formula) : t.rate != null ? `${t.rate}%` : ''}${t.variable ? ' · משתנה' : ''}</small>
      ${t.open ? `<span class="supbar"><i style="width:${Math.round(((t.balance || 0) / sum) * 100)}%"></i></span>` : ''}</span>
      <span class="mt-v"><b class="num">${t.open ? ils(t.balance) : '—'}</b>${t.open && t.payment ? `<small>${ils(t.payment)} בחודש</small>` : ''}</span></summary>
    <div class="bill-lines">
      ${t.payment ? `<div class="bl"><span class="t">תשלום חודשי</span><b class="num">${ils2(t.payment)}</b></div>` : ''}
      ${t.principal ? `<div class="bl"><span class="t">קרן שנשארה</span><b class="num">${ils2(t.principal)}</b></div>` : ''}
      ${t.taken ? `<div class="bl"><span class="t">נלקח</span><b class="num">${ils(t.taken)}${t.date ? ` · ${loanDate(t.date)}` : ''}</b></div>` : ''}
      ${t.end ? `<div class="bl"><span class="t">${t.open ? 'מסתיים' : 'נסגר'}</span><b class="num">${loanDate(t.end)}</b></div>` : ''}
      ${t.startRate != null && t.startRate !== t.rate ? `<div class="bl"><span class="t">ריבית בהתחלה</span><b class="num">${t.startRate}%</b></div>` : ''}
      ${t.every ? `<div class="bl"><span class="t">הריבית מתעדכנת</span><b>כל ${esc(String(t.every).replace(/^60 חודשים$/, '5 שנים'))}</b></div>` : ''}
      ${t.table ? `<div class="bl"><span class="t">לוח סילוקין</span><b>${esc(t.table)}</b></div>` : ''}
      ${t.open ? `<div class="bl"><span class="t">עמלת פירעון מוקדם</span><b class="num">${t.fee ? ils2(t.fee) : 'אין'}</b></div>` : ''}
      ${t.payments?.length > 1 ? `<div class="bl"><span class="t">תשלומים אחרונים</span><b class="num" style="font-weight:500">${t.payments.slice(0, 6).map((p) => `${esc(p.month)}: ${ils2(p.amount)}`).join('<br>')}</b></div>` : ''}
    </div></details>`;
  return `<div class="lbl" style="margin-top:10px">מסלולים</div>${open.map(row).join('')}
    ${closed.length ? `<details class="mtrack closed"><summary><span class="mt-n"><small>${closed.length === 1 ? 'מסלול אחד נסגר' : `${closed.length} מסלולים נסגרו`}${closed[0].end ? ` ב־${loanDate(closed[0].end)}` : ''} (למשל במחזור)</small></span></summary>${closed.map(row).join('')}</details>` : ''}`;
}

async function screenMortgage() {
  const { data: d, history: h } = await api('/api/mortgage');
  MORT = d;
  const yr = (x) => (x ? new Date(`${x}T12:00:00Z`).toLocaleDateString('he-IL', { month: 'numeric', year: 'numeric' }) : '—');
  const fact = (t, v) => `<div class="bl"><span class="t">${t}</span><b class="num">${v}</b></div>`;
  const one = (m, i) => {
    const paidOff = m.taken && m.principal != null ? Math.max(0, Math.min(100, Math.round(((m.taken - m.principal) / m.taken) * 100))) : null;
    return `<div class="section-title">🏠 משכנתא ${d.mortgages.length > 1 ? i + 1 : ''} <small class="num">${esc(m.key)}</small></div>
    <div class="card bill">
      <div class="mg-top"><div><small>יתרה לסילוק היום</small><b class="num">${ils(m.balance)}</b></div><div><small>תשלום חודשי</small><b class="num">${m.payment ? ils2(m.payment) : '—'}</b></div><div><small>ריבית</small><b class="num">${m.rate != null ? `${m.rate}%` : '—'}</b></div></div>
      ${paidOff != null ? `<div class="mg-prog"><span class="supbar"><i style="width:${paidOff}%"></i></span><small>נשארה קרן של <span class="num">${ils(m.principal)}</span> מתוך <span class="num">${ils(m.taken)}</span> שנלקחו</small></div>` : ''}
      <div class="bill-lines">
        ${fact('נלקחה', `${ils(m.taken)} · ${loanDate(m.date)}`)}
        ${fact('מסתיימת', `${loanDate(m.end)}${m.left != null ? ` · עוד ${m.left} תשלומים (${durText(m.left)})` : ''}`)}
        ${m.day ? fact('יום החיוב', `${m.day} בכל חודש`) : ''}
        ${m.principal != null ? fact('קרן שנשארה', ils2(m.principal)) : ''}
        ${m.interestDue ? fact('ריבית שהצטברה מאז התשלום האחרון', ils2(m.interestDue)) : ''}
        ${fact('עמלת פירעון מוקדם היום', m.fee ? ils2(m.fee) : 'אין')}
        ${m.arrears ? fact('⚠️ פיגור בתשלומים', ils2(m.arrears)) : ''}
        ${m.left && m.payment ? fact('עוד צפוי לשלם (בערך)', `${ils(m.left * m.payment)}<small class="muted"> · מזה ריבית כ־${ils(Math.max(0, m.left * m.payment - (m.principal || m.balance)))}</small>`) : ''}
      </div>
      ${m.tracks?.length ? mortTracksHtml(m.tracks) : ''}
    </div>`;
  };
  const totalLeft = d ? d.mortgages.reduce((a, m) => a + (m.left && m.payment ? m.left * m.payment : 0), 0) : 0;
  $app.innerHTML = `
    <div class="month-pick"><button class="round-btn" id="back" aria-label="חזרה">→</button><h2>🏠 המשכנתא</h2><span style="width:40px"></span></div>
    ${d ? `<div class="card detail">
      <div class="tile" style="background:#e9f1ff">🏠</div>
      <div class="desc">בנק לאומי${d.mortgages.length > 1 ? ` · ${d.mortgages.length} משכנתאות` : ''}</div>
      <div class="amount num">${ils(d.total)}</div>
      <div class="info">יתרה לסילוק${d.rate ? ` · ריבית ממוצעת ${d.rate}%` : ''}<br>תשלום חודשי <b class="num">${ils2(d.monthly)}</b>${totalLeft ? ` · עד הסוף עוד כ־<b class="num">${ils(totalLeft)}</b>` : ''}</div>
    </div>
    ${d.mortgages.map(one).join('')}
    <div class="hint">לפי מסך המשכנתאות של לאומי · עודכן ${new Date(d.at).toLocaleString('he-IL', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jerusalem' })}. „עוד צפוי לשלם” – לפי התשלום האחרון, בלי שינויי ריבית ומדד.</div>
    <a class="card lrow" href="#compare/mort" style="margin:10px 0;text-decoration:none;color:inherit"><span class="n">💡 לסגור חלק מהמשכנתא עם קרנות ההשתלמות?</span><span>‹</span></a>`
    : '<div class="card"><div class="hint">⏳ פרטי המשכנתא מהבנק יופיעו אחרי הקריאה הבאה של מסך המשכנתאות בלאומי (פעם ביום, אחרי סנכרון).</div></div>'}
    ${h.length ? `<div class="section-title">🕘 התשלומים עד היום</div><div class="card bill"><div class="bill-lines">${h.map((x) => `<a class="bl" href="${x.ids.length === 1 ? `#tx/${x.ids[0]}` : `#tx/${x.ids[0]}`}" style="text-decoration:none;color:inherit"><span class="t">${monthLabel(x.month)}${x.ids.length > 1 ? ` <small class="muted">${x.ids.length} חיובים</small>` : ''}</span><b class="num">${ils2(x.amount)} ‹</b></a>`).join('')}</div></div>` : ''}`;
  document.getElementById('back').onclick = () => (history.length > 1 ? history.back() : (location.hash = '#home'));
}

async function screenLoan(sn) {
  const [{ items }, d] = await Promise.all([api(`/api/fixed?month=${month}`), api(`/api/loans/${sn}`)]);
  const parts = items.filter((x) => String(x.loan_sn) === String(sn));
  const it = groupLoanItems(parts).find((x) => String(x.loan_sn) === String(sn)) || null;
  const l = d.loan;
  const amount = it ? (it.status === 'paid' ? it.paid : it.expected) : null;
  const partRow = (x) => {
    const href = x.lines.length === 1 ? `#tx/${x.lines[0]}` : `#fixed/${x.id}`;
    return `<a class="bl" href="${href}" style="text-decoration:none;color:inherit"><span class="t">${esc(x.name)}<small>${x.status === 'paid' ? 'ירד' : 'צפוי'}</small></span><b class="num">${ils2(x.status === 'paid' ? x.paid : x.expected || 0)} ‹</b></a>`;
  };
  $app.innerHTML = `
    <div class="month-pick"><button class="round-btn" id="back" aria-label="חזרה">→</button><h2>הלוואה</h2><span style="width:40px"></span></div>
    <div class="card detail">
      <div class="tile" style="background:#e9f1ff">🏦</div>
      <div class="desc">${esc(l?.name || it?.name || 'הלוואה')}</div>
      <div class="amount num">${amount ? ils(amount) : '—'}${it && it.status !== 'paid' ? ' <span class="pill gray">צפוי</span>' : ''}</div>
      <div class="info">${it ? `${FI_ICON[it.status] || ''} ${fixedWhenText(it, false)}<br>` : ''}מספר הלוואה ${esc(String(sn))}${l ? ` · ${esc(rateText(l))}` : ''}<br>נספר בחודש <b>${monthLabel(month)}</b></div>
    </div>
    ${parts.length ? `<div class="section-title">💳 התשלום ב${monthLabel(month)}</div><div class="card bill"><div class="bill-lines">
      ${parts.map(partRow).join('')}${parts.length > 1 ? `<div class="bl total"><span class="t">סה״כ</span><b class="num">${ils2(amount || 0)}</b></div>` : ''}</div>
      <div class="hint">${parts.length > 1 ? 'לחיצה על חלק פותחת אותו – ההגדרות שלו או החיוב עצמו.' : 'לחיצה פותחת את הגדרות התשלום, או את החיוב אם כבר ירד.'}</div></div>` : ''}
    <div class="section-title">🏦 ההלוואה</div>
    <div class="card bill">${l ? loanFactsHtml(l, d.updated_at) : '<div class="hint">⏳ פרטי ההלוואה מהבנק יופיעו אחרי הקריאה הבאה של מסך ההלוואות (פעם ביום, אחרי סנכרון).</div>'}</div>
    ${d.history.length ? `<div class="section-title">🕘 התשלומים עד היום</div><div class="card bill">${loanHistoryHtml(d.history, { open: true })}</div>` : ''}`;
  document.getElementById('back').onclick = () => history.back();
}

/** under a loan line: the loan itself and this month's payment, principal + interest */
function loanCard(d) {
  const l = d.loan;
  const nm = { principal: 'קרן', interest: 'ריבית', loan_in: 'כסף ההלוואה שנכנס' };
  const pay = d.parts.filter((p) => p.part !== 'loan_in');
  return `<div class="section-title">🏦 ההלוואה</div>
    <div class="card bill">
      <a class="bill-head" href="#loan/${esc(d.sn)}" style="text-decoration:none;color:inherit"><span class="e">🏦</span><span class="t"><b>${esc(l?.name || 'הלוואה')} ‹</b><small>מספר הלוואה ${esc(d.sn)}${l ? ` · ${esc(rateText(l))}` : ''}</small></span></a>
      ${pay.length > 1 ? `<div class="lbl" style="font-weight:700;margin-top:4px">התשלום הזה</div><div class="bill-lines">
        ${pay.map((p) => `<a class="bl" href="#tx/${p.id}" style="text-decoration:none;color:inherit"><span class="t">${nm[p.part]}${String(p.id) === String(d.this_id) ? '<small>השורה הזו</small>' : ''}</span><b class="num">${ils2(p.amount)} ‹</b></a>`).join('')}
        <div class="bl total"><span class="t">סה״כ לתשלום</span><b class="num">${ils2(d.total)}</b></div></div>` : ''}
      ${l ? loanFactsHtml(l, d.updated_at) : '<div class="hint">⏳ פרטי ההלוואה מהבנק יופיעו אחרי הקריאה הבאה של מסך ההלוואות (פעם ביום, אחרי סנכרון).</div>'}
      ${d.history.length > 1 ? loanHistoryHtml(d.history) : ''}
    </div>`;
}

function fixedItemRow(i) {
  fixedRegistry.set(String(i.id), i);
  const many = i.lines.length > 1 && !(MORT && isMortItem(i));
  const mort = MORT && isMortItem(i);
  const tag = mort ? 'a href="#mortgage"' : !many && i.lines[0] ? `a href="#tx/${i.lines[0]}"` : 'div';
  const when = fixedWhenText(i, many);
  const icon = i.status === 'paid' && i.paid_state === 'card' ? '💳' : FI_ICON[i.status];
  const opens = !mort && !many && !i.lines[0];
  const row = `<${tag} class="fi ${i.status} ${many ? 'many' : ''} ${opens ? 'tap' : ''}" ${many ? `data-lines="${i.lines.join(',')}"` : ''} ${opens ? `data-fixitem="${i.loan_sn ? `loan-${i.loan_sn}` : i.id}" role="button"` : ''}><span class="st">${icon}</span>
    <span class="nm">${esc(i.name)}${(i.installment || i.interest > 0 || i.loan_sn || mort) ? `<span class="tg">${i.installment ? `<span class="pill gray">${i.installment}</span>` : ''}${i.interest > 0 ? `<span class="pill int" title="ריבית: ₪${Number(i.interest).toFixed(2)}">💸 ריבית ${i.parts ? ils(i.interest) : ''}</span>` : ''}${i.loan_sn && LOANS.get(i.loan_sn) ? `<span class="pill gray">${esc(rateText(LOANS.get(i.loan_sn)))}</span>` : ''}${mort ? `<span class="pill gray">🏠 יתרה ${ils(MORT.total)}${MORT.rate ? ` · ${MORT.rate}%` : ''}</span>` : ''}</span>` : ''}${i.note && !(i.notes || []).includes(i.note) ? `<span class="note-l">📝 ${esc(i.note)}</span>` : ''}${(i.notes || []).map((n) => `<span class="note-l">📝 ${esc(n)}</span>`).join('')}<small>${when}</small></span>
    <span class="am num ${i.changed ? 'changed' : ''}">${i.status === 'paid' ? ils(i.paid) : i.expected ? ils(i.expected) : '—'}${i.changed ? `<small>${i.diff > 0 ? '📈 +' : '📉 −'}${ils(Math.abs(i.diff))} · צפוי ${ils(i.expected)}</small>` : ''}</span>
    ${many || opens || mort ? '<span class="chev small">‹</span>' : ''}
  </${tag.split(' ')[0]}>`;
  return many ? `<div class="fi-wrap">${row}<div class="fi-lines" hidden></div></div>` : row;
}

// "שולמו" only when all of it already left the bank; a card purchase not yet charged → "חויבו"
function cntFlag(items) {
  const done = items.filter((i) => i.status === 'paid');
  return `<span class="cnt">${done.length}/${items.length} ${done.some((i) => i.paid_state === 'card') ? 'חויבו' : 'שולמו'}</span>`;
}
function subRow({ key, icon, name, amount, budget, query, lines, income, items = [], note = '' }) {
  items = groupLoanItems(items);
  const p = budget ? (amount / budget) * 100 : 0;
  const open = openCats.has(key);
  const waiting = items.filter((i) => ['pending', 'late'].includes(i.status));
  const waitSum = waiting.reduce((a, i) => a + (i.expected || 0), 0);
  const flag = !items.length ? '' : waiting.length
    ? (waiting.some((i) => i.status === 'late')
      ? `<span class="pend late">⚠️ באיחור · עוד <b>${ils(waitSum)}</b> צפוי</span>`
      : `<span class="pend">⏳ עוד <b>${ils(waitSum)}</b> צפוי</span>`)
    : '<span class="done">✅</span>';
  const extra = items.filter((i) => i.status === 'paid' && i.changed).reduce((a, i) => a + i.diff, 0);
  const diffFlag = Math.abs(extra) >= 1 ? `<span class="pend ${extra > 0 ? 'late' : ''}">${extra > 0 ? '📈 +' : '📉 −'}${ils(Math.abs(extra))}</span>` : '';
  const paidIds = items.flatMap((i) => i.lines);
  return `<div class="subacc ${open ? 'open' : ''}" data-acc="${key}">
    <div class="subrow head"><span class="e">${esc(icon)}</span>
      <div class="wrap"><div style="display:flex;justify-content:space-between;gap:8px"><span class="n">${esc(name)}${items.length ? '' : ` <span class="x">· ${lines}</span>`}${waiting.length ? '' : ` ${flag}`}</span>
        <span class="a num">${netAmt(amount)}${budget !== null && budget !== undefined ? ` <span class="x">/ ${ils(budget)}</span>` : ''}</span></div>
        ${items.length || diffFlag ? `<div class="sub-flags">${items.length ? cntFlag(items) : ''}${waiting.length ? flag : ''}${diffFlag}</div>` : ''}
        ${budget ? `<div class="bar thin"><i class="${income ? '' : items.length ? (p > 100.5 ? 'bad' : '') : barClass(p)}" style="width:${Math.min(100, p)}%"></i></div>` : ''}
        ${note ? `<div style="font-size:12px;margin-top:4px;color:var(--muted);font-weight:600">⏳ ${esc(note)}</div>` : ''}</div>
      <span class="chev small">‹</span></div>
    <div class="acc-body" ${open ? '' : 'hidden'}>
      ${items.length ? `<div class="fixed-items">${items.map(fixedItemRow).join('')}</div>` : ''}
      <div class="mini-list" data-load="${query}" data-skip="${paidIds.join(',')}" data-quiet="${items.length ? 1 : ''}"></div>
    </div>
  </div>`;
}

// A line in "לקבועים" that isn't an expected monthly payment (e.g. removed from the list):
// shown in the same list, marked as one-off, with a button to make it monthly.
// ---------- sheets (instead of the browser's prompt/confirm boxes) ----------
const EMOJIS = ['📁', '🛠️', '🔨', '💍', '🛒', '🍽️', '⛽', '🚗', '🚌', '🚆', '🅿️', '🏠', '💡', '📱', '🎓', '⚽', '🎨', '💇', '🐶', '👶', '💊', '🎁', '✈️', '🎮', '👕', '💰', '💼', '📌',
  '🏦', '💳', '🧾', '🛡️', '📞', '💧', '🏥', '📚', '🧹'];
let sheetBack = null;
function openSheet(inner, { onClose } = {}) {
  document.getElementById('sheet')?.remove();
  const el = document.createElement('div');
  el.id = 'sheet';
  el.innerHTML = `<div class="sheet-bg"></div><form class="sheet" autocomplete="off"><div class="grip"></div>${inner}</form>`;
  document.body.appendChild(el);
  // The phone's Back button closes the sheet (an extra history entry while it is open)
  let closed = false;
  const doClose = () => {
    closed = true;
    window.removeEventListener('popstate', onPop);
    el.classList.remove('on'); setTimeout(() => el.remove(), 200); onClose?.();
  };
  const onPop = () => { if (!closed) doClose(); };
  const close = () => {
    if (closed) return;
    doClose();
    if (history.state?.sheet) {
      sheetBack = new Promise((resolve) => {
        const done = () => { window.removeEventListener('popstate', done); sheetBack = null; resolve(); };
        window.addEventListener('popstate', done);
        history.back();
      });
    }
  };
  (sheetBack || Promise.resolve()).then(() => {
    if (closed) return;
    history.pushState({ ...(history.state || {}), sheet: true }, '');
    window.addEventListener('popstate', onPop);
  });
  requestAnimationFrame(() => el.classList.add('on'));
  el.querySelector('.sheet-bg').onclick = close;
  el.querySelectorAll('[data-close]').forEach((b) => {
    // a link that also closes the sheet: close first (its history entry goes), then go
    if (b.matches('a[href^="#"]')) {
      b.onclick = async (e) => { e.preventDefault(); const to = b.getAttribute('href'); close(); await (sheetBack || Promise.resolve()); location.hash = to; };
    } else b.onclick = close;
  });
  return { el, form: el.querySelector('form'), close };
}

/**
 * A small form in a bottom sheet. fields: [{ name, label, type: text|number|password|emoji|select, value, placeholder, options, hint, required }]
 * onSubmit(values) may throw – the message shows in the sheet.
 */
function formSheet({ title, intro = '', fields, submit = 'שמירה', onSubmit, extra = null }) {
  const field = (f) => {
    if (f.type === 'emoji') {
      const v = f.value || EMOJIS[0];
      return `<div class="lbl">${esc(f.label)}</div>
        <div class="emojis">${(EMOJIS.includes(v) ? EMOJIS : [v, ...EMOJIS]).map((e) => `<button type="button" class="emo ${e === v ? 'on' : ''}" data-emo="${esc(e)}">${esc(e)}</button>`).join('')}</div>
        <label class="emo-other">סמל אחר <small class="muted">– כל אימוג׳י מהמקלדת</small><input type="text" data-emo-other maxlength="16" autocomplete="off" placeholder="🙂" value=""></label>
        <input type="hidden" name="${f.name}" value="${esc(v)}" data-emo-val>`;
    }
    if (f.type === 'select') {
      return `<label>${esc(f.label)}<select name="${f.name}">${f.options.map((o) => `<option value="${esc(o.value)}" ${String(o.value) === String(f.value ?? '') ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}</select></label>${f.hint ? `<div class="hint">${esc(f.hint)}</div>` : ''}`;
    }
    const type = f.type === 'number' ? 'number' : f.type === 'password' || f.type === 'secret' ? 'password' : f.type === 'date' ? 'date' : 'text';
    return `<label>${esc(f.label)}<input name="${f.name}" type="${type}" ${type === 'number' ? 'inputmode="decimal" min="0" step="any"' : ''} ${f.required ? 'required' : ''}
      ${f.type === 'password' ? 'autocomplete="new-password" minlength="8"' : ''} placeholder="${esc(f.placeholder || '')}" value="${esc(f.value ?? '')}"></label>
      ${f.hint ? `<div class="hint">${esc(f.hint)}</div>` : ''}
      ${f.action ? `<button type="button" class="chip-btn" data-fill="${f.name}" data-val="${esc(f.action.value)}">${esc(f.action.label)}</button>` : ''}`;
  };
  const { el, form, close } = openSheet(`
    <h3>${esc(title)}</h3>${intro ? `<div class="hint" style="margin-top:-4px">${esc(intro)}</div>` : ''}
    ${fields.map(field).join('')}
    <div class="error" id="shErr"></div>
    <button class="btn brand block" type="submit">${esc(submit)}</button>
    ${extra ? `<button class="btn ghost block" type="button" data-extra>${esc(extra.label)}</button>` : ''}
    <button class="btn ghost block" type="button" data-close>ביטול</button>`);
  const ex = el.querySelector('[data-extra]');
  if (ex) ex.onclick = async () => { ex.disabled = true; close(); await (sheetBack || Promise.resolve()); await extra.onClick(); };
  el.querySelectorAll('[data-fill]').forEach((b) => {
    b.onclick = () => { const i = form.querySelector(`[name="${b.dataset.fill}"]`); i.value = b.dataset.val; b.remove(); i.focus(); };
  });
  el.querySelectorAll('[data-emo]').forEach((b) => {
    b.onclick = () => {
      el.querySelectorAll('[data-emo]').forEach((x) => x.classList.toggle('on', x === b));
      b.closest('form').querySelector('[data-emo-val]').value = b.dataset.emo;
      const o = b.closest('form').querySelector('[data-emo-other]'); if (o) o.value = '';
    };
  });
  // any emoji typed or pasted: its first character (a whole emoji, flags and skin tones included) is the icon
  el.querySelectorAll('[data-emo-other]').forEach((inp) => {
    inp.oninput = () => {
      const t = inp.value.trim();
      const first = t ? (typeof Intl.Segmenter === 'function' ? [...new Intl.Segmenter().segment(t)][0].segment : [...t][0]) : '';
      const f = inp.closest('form');
      if (!first) return;
      f.querySelector('[data-emo-val]').value = first;
      f.querySelectorAll('[data-emo]').forEach((x) => x.classList.remove('on'));
    };
  });
  form.onsubmit = async (e) => {
    e.preventDefault();
    const values = Object.fromEntries(new FormData(form));
    const btn = form.querySelector('button[type=submit]'); btn.disabled = true;
    try { await onSubmit(values); close(); } catch (err) { el.querySelector('#shErr').textContent = err.message; btn.disabled = false; }
  };
  setTimeout(() => form.querySelector('input:not([type=hidden]), select')?.focus(), 250);
}

/** Yes/no in a bottom sheet → Promise<boolean> */
function confirmSheet({ title, text = '', ok = 'אישור', danger = false }) {
  return new Promise((resolve) => {
    let answered = false;
    const { form, close } = openSheet(`
      <h3>${esc(title)}</h3>${text ? `<div class="hint" style="font-size:15px;color:var(--ink2)">${esc(text)}</div>` : ''}
      <button class="btn ${danger ? 'danger' : 'brand'} block" type="submit">${esc(ok)}</button>
      <button class="btn ghost block" type="button" data-close>ביטול</button>`, { onClose: () => { if (!answered) resolve(false); } });
    form.onsubmit = (e) => { e.preventDefault(); answered = true; resolve(true); close(); };
  });
}

// Bottom sheet: add a fixed payment (by a word in the charge, or PayBox/Bit marked by hand)
function fixedItemSheet({ manual = false, tx = null, item = null, onDone } = {}) {
  const top = topLevel().find((c) => c.name === 'לקבועים');
  if (item) manual = !item.pattern;
  const day = item ? (item.expected_day ?? '') : tx?.txn_date ? new Date(tx.txn_date).toLocaleDateString('en-GB', { day: 'numeric', timeZone: 'Asia/Jerusalem' }) : '';
  const amount = item ? (item.expected ?? '') : tx ? Math.round(Math.abs(Number(tx.budget_amount ?? tx.charged_amount))) : '';
  const name = item ? item.name : tx && !manual ? tx.description : '';
  const pattern = item ? (item.pattern || '') : tx && !manual ? tx.description : '';
  // installments: the last one is (total − this one) months after this one's month
  const instEnd = tx?.installment_total && tx.budget_date
    ? shiftMonth(ilDate(tx.budget_date).slice(0, 7), Number(tx.installment_total) - Number(tx.installment_number)) : null;
  const ends = item ? (item.ends_month || '') : (instEnd || '');
  const nowM = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Jerusalem' }).slice(0, 7);
  const endOpts = [...new Set([...Array.from({ length: 60 }, (_, k) => shiftMonth(nowM, k)), ...(ends ? [ends] : [])])].sort();
  const { el, form: f, close } = openSheet(`
      <h3>${item ? `✏️ ${esc(item.name)}` : '📋 תשלום קבוע חדש'}</h3>
      ${item ? `<div class="hint" style="margin-top:-4px">${FI_ICON[item.status] || ''} ${fixedWhenText(item)}${item.status === 'paid' ? ` · ${ils(item.paid)}` : item.expected ? ` · צפוי ${ils(item.expected)}` : ''}</div>` : ''}
      <label>שם<input name="name" type="text" required placeholder="למשל: חוג כדורגל, משכנתא, ועד בית" value="${esc(name)}"></label>
      <div class="hint" style="margin-top:-6px">השם הזה יופיע גם על החיובים עצמם, במקום הטקסט של חברת האשראי.</div>
      <div class="two">
        <label>סכום בחודש<input name="amount" type="number" inputmode="decimal" min="0" step="any" placeholder="₪" value="${amount}"></label>
        <label>יום בחודש<input name="day" type="number" inputmode="numeric" min="1" max="31" placeholder="לא חובה" value="${day}"></label>
      </div>
      <label>איך משולם<select name="payvia">
        ${[['', 'לזהות לבד לפי החיובים'], ['card', '💳 בכרטיס – יורד בחיוב הכרטיס'], ['bank', '🏦 ישירות מהבנק']].map(([v, l]) => `<option value="${v}" ${(item?.pay_via || '') === v ? 'selected' : ''}>${l}</option>`).join('')}
      </select></label>
      <label>עד חודש<select name="ends"><option value="">ללא סיום</option>${endOpts.map((m) => `<option value="${m}" ${m === ends ? 'selected' : ''}>${monthLabel(m)}</option>`).join('')}</select></label>
      ${instEnd && !item ? `<div class="hint" style="margin-top:-6px">תשלום ${tx.installment_number} מתוך ${tx.installment_total} – האחרון ב${monthLabel(instEnd)}</div>` : ''}
      <label>תת־נושא<select name="cat">${fixedCatOptions(item?.category_id ?? top?.id)}<option value="__new">＋ תת־נושא חדש…</option></select></label>
      <label class="newcat" hidden>שם התת־נושא החדש<input name="newcat" type="text" placeholder="למשל: חוגים, חיות מחמד"></label>
      <div class="lbl">איך מזהים את החיוב?</div>
      <div class="seg">
        <label><input type="radio" name="how" value="word" ${manual ? '' : 'checked'}><span>🔎 לפי מילה מהחיוב</span></label>
        <label><input type="radio" name="how" value="manual" ${manual ? 'checked' : ''}><span>📌 פייבוקס/ביט – מסמנים בעצמנו</span></label>
      </div>
      <label class="wordbox" ${manual ? 'hidden' : ''}>מילה שמופיעה בשורה בבנק/בכרטיס<input name="pattern" type="text" placeholder="למשל: הראל, פרטנר, עיריית" value="${esc(pattern)}"></label>
      <div class="hint">${manual ? 'כשההעברה תגיע, תסמנו אותה בלשונית לסיווג ← 📌 תשלום קבוע.' : 'כל חיוב שמכיל את המילה ייספר כתשלום הזה.'}</div>
      <div class="error" id="shErr"></div>
      <button class="btn brand block" type="submit">${item ? 'שמירה' : 'הוספה'}</button>
      ${item ? '<div id="shCharges" class="sh-charges"></div>' : ''}
      ${item ? '<button class="btn ghost block" type="button" id="shDel" style="color:var(--red)">🗑 הסרת התשלום</button>' : ''}
      <button class="btn ghost block" type="button" data-close>ביטול</button>`);
  if (item) {
    api(`/api/fixed-items/${item.id}/charges`).then(({ charges }) => {
      const box = el.querySelector('#shCharges');
      if (!box || !box.isConnected) return;
      box.innerHTML = charges.length ? `<div class="lbl">🧾 החיובים של התשלום הזה</div>
        ${charges.slice(0, 8).map((x) => `<button type="button" class="sim-row" data-gotx="${x.id}"><span class="d">${new Date(x.txn_date).toLocaleDateString('he-IL', { day: 'numeric', month: 'numeric', year: '2-digit', timeZone: 'Asia/Jerusalem' })}<small>${esc(x.description)}</small></span><b class="num">${ils(Math.abs(x.amount))}</b></button>`).join('')}
        ${charges.length > 8 ? `<div class="hint">ועוד ${charges.length - 8} חיובים קודמים</div>` : ''}`
        : '<div class="hint">🧾 עוד לא נמצאו חיובים של התשלום הזה.</div>';
      box.querySelectorAll('[data-gotx]').forEach((b) => { b.onclick = async () => { close(); await (sheetBack || Promise.resolve()); location.hash = `#tx/${b.dataset.gotx}`; }; });
    }).catch(() => {});
  }
  if (item) {
    f.pattern.dataset.touched = '1';
    el.querySelector('#shDel').onclick = async () => {
      close();
      if (!(await confirmSheet({ title: `להסיר את „${item.name}”?`, text: 'הוא לא יתווסף שוב לבד. החיובים עצמם נשארים.', ok: 'הסרה', danger: true }))) return;
      await api(`/api/fixed-items/${item.id}`, { method: 'DELETE' }); toast('הוסר'); onDone?.();
    };
  }
  f.querySelectorAll('input[name=how]').forEach((r) => { r.onchange = () => {
    const m = f.how.value === 'manual';
    f.querySelector('.wordbox').hidden = m;
    f.querySelector('.hint').textContent = m ? 'כשההעברה תגיע, תסמנו אותה בלשונית לסיווג ← 📌 תשלום קבוע.' : 'כל חיוב שמכיל את המילה ייספר כתשלום הזה.';
  }; });
  f.cat.onchange = () => {
    const isNew = f.cat.value === '__new';
    f.querySelector('.newcat').hidden = !isNew;
    if (isNew) f.newcat.focus();
  };
  f.name.oninput = () => { if (!f.pattern.dataset.touched) f.pattern.value = f.name.value; };
  f.pattern.oninput = () => { f.pattern.dataset.touched = '1'; };
  f.onsubmit = async (e) => {
    e.preventDefault();
    const isManual = f.how.value === 'manual';
    let catId = f.cat.value || null;
    if (catId === '__new') {
      const nm = f.newcat.value.trim();
      if (!nm) { el.querySelector('#shErr').textContent = 'כתבו שם לתת־הנושא החדש'; return; }
      try {
        const r = await api('/api/categories', { method: 'POST', body: { name: nm, icon: '📌', parent_id: top.id } });
        await loadCategories();
        catId = r.id ?? categories.find((c) => c.name === nm && String(c.parent_id) === String(top.id))?.id;
      } catch (err) { el.querySelector('#shErr').textContent = err.message; return; }
    }
    const body = { name: f.name.value.trim(), expected_amount: f.amount.value || null, expected_day: f.day.value || null,
      category_id: catId, manual: isManual, pattern: isManual ? null : (f.pattern.value.trim() || f.name.value.trim()), ends_month: f.ends.value || null, pay_via: f.payvia.value || null };
    if (tx) body.linkTx = tx.id;
    try {
      if (item) {
        await api(`/api/fixed-items/${item.id}`, { method: 'PUT', body });
        close(); toast('✅ נשמר'); onDone?.();
        return;
      }
      await api('/api/fixed-items', { method: 'POST', body });
      close(); toast(`📌 ${body.name} – נוסף לתשלומים הקבועים`); onDone?.();
    } catch (err) { el.querySelector('#shErr').textContent = err.message; }
  };
  if (!item) setTimeout(() => f.name.focus(), 250);
}

// Fixed payments grouped by sub-section, one compact row each
function fixedGroups(items) {
  const top = topLevel().find((c) => c.name === 'לקבועים');
  if (!top || !items.length) return '';
  const groups = [...childrenOf(top.id), top].map((c) => ({ c, list: items.filter((i) => String(i.category_id ?? top.id) === String(c.id)) }));
  const orphan = items.filter((i) => !groups.some((g) => g.list.includes(i)));
  if (orphan.length) groups.at(-1).list.push(...orphan);
  return groups.filter((g) => g.list.length).map(({ c, list }) => `
    <div class="fx-group">
      <button class="fx-gh" type="button" data-fold><span>${esc(c.icon || '📌')} ${c.id === top.id ? 'בלי תת־נושא' : esc(c.name)}</span><small>${list.length} · ${ils(list.reduce((a, i) => a + (i.expected || 0), 0))} <span class="fold">‹</span></small></button>
      ${list.map((i) => `
      <button class="fx-row" type="button" data-editfix="${i.id}" data-q="${esc(`${i.name} ${i.pattern || ''} ${c.name}`.toLowerCase())}">
        <span class="st">${FI_ICON[i.status] || '⏳'}</span>
        <span class="nm">${esc(i.name)}<small>${[i.expected ? ils(i.expected) : 'בלי סכום', i.expected_day ? `ב־${i.expected_day} לחודש` : null, i.pattern ? null : '📌 פייבוקס/ביט'].filter(Boolean).join(' · ')}</small></span>
        <span class="chev">‹</span>
      </button>`).join('')}
    </div>`).join('');
}

// Edit a saved shop: where it's counted, the word that identifies it, or forget it
function ruleSheet(r) {
  const opts = topLevel().filter((c) => !c.is_fallback).flatMap((t) => [
    `<option value="${t.id}" ${!r.exclude_reason && String(r.category_id) === String(t.id) ? 'selected' : ''}>${esc(t.icon || '📁')} ${esc(t.name)}</option>`,
    ...childrenOf(t.id).map((c) => `<option value="${c.id}" ${!r.exclude_reason && String(r.category_id) === String(c.id) ? 'selected' : ''}>　${esc(c.icon || '•')} ${esc(t.name)} › ${esc(c.name)}</option>`),
  ]).join('');
  const { el, form, close } = openSheet(`
    <h3>✏️ ${esc(r.merchant_pattern)}</h3>
    <div class="hint" style="margin-top:-4px">${r.uses ? `${r.uses} חיובים מבית העסק הזה` : ''}${r.created_by ? `${r.uses ? ' · ' : ''}נשמר ע״י ${esc(r.created_by)}` : ''}${r.instead_of ? `<br>בלי הכלל הזה הוא היה נספר ב„${esc(r.instead_of)}”` : ''}</div>
    <label>לאן לספור חיובים מבית העסק הזה<select name="cat">
      <option value="__exclude" ${r.exclude_reason ? 'selected' : ''}>🚫 לא לספור בהוצאות</option>${opts}</select></label>
    <label>מילה שמזהה את בית העסק<input name="merchant" type="text" value="${esc(r.merchant_pattern)}"></label>
    <div class="hint">כל חיוב שמכיל את המילה הזו${r.memo_pattern ? ` ואת „${esc(r.memo_pattern)}” בהערות` : ''}${r.account_number ? ` בכרטיס ${esc(r.account_number)}` : ''} ייספר כאן.</div>
    <div class="error" id="shErr"></div>
    <button class="btn brand block" type="submit">שמירה</button>
    <button class="btn ghost block" type="button" id="ruleForget" style="color:var(--red)">🗑 לשכוח את בית העסק</button>
    <button class="btn ghost block" type="button" data-close>ביטול</button>`);
  form.onsubmit = async (e) => {
    e.preventDefault();
    const v = form.cat.value;
    try {
      const res = await api(`/api/rules/${r.id}`, { method: 'PUT', body: v === '__exclude' ? { exclude: true, merchant_pattern: form.merchant.value } : { category_id: Number(v), merchant_pattern: form.merchant.value } });
      close(); toast(res.removed ? 'בזבוזים משתנים הוא ברירת המחדל – אין צורך לזכור' : '✅ נשמר'); render();
    } catch (err) { el.querySelector('#shErr').textContent = err.message; }
  };
  el.querySelector('#ruleForget').onclick = async () => {
    close();
    const ok = await confirmSheet({ title: `לשכוח את „${r.merchant_pattern}”?`, ok: 'לשכוח', danger: true,
      text: 'חיובים חדשים ממנו יסווגו כמו בית עסק רגיל: לפי מה שהאפליקציה מכירה, ואם לא – ב„בזבוזים משתנים”. חיובים שכבר סיווגתם ידנית לא ישתנו.' });
    if (!ok) return;
    await api(`/api/rules/${r.id}`, { method: 'DELETE' }); toast('נשכח'); render();
  };
}

// Saved rules grouped by where they send the shop
const isFixedRule = (r) => !r.exclude_reason && (r.parent_name === 'לקבועים' || r.category_name === 'לקבועים');
function ruleGroups(rules, { collapsed = false, cls = 'rule-group' } = {}) {
  if (!rules.length) return '';
  const target = (r) => (r.exclude_reason ? '🚫 לא נספרים בהוצאות'
    : `${r.parent_icon || r.category_icon || '📁'} ${r.parent_name ? `${r.parent_name} › ${r.category_name}` : (r.category_name || 'קטגוריה שנמחקה')}`);
  const groups = new Map();
  for (const r of rules) { const k = target(r); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(r); }
  return [...groups.entries()].sort((a, b) => b[1].length - a[1].length).map(([k, list]) => `
    <div class="fx-group ${cls} ${collapsed ? 'shut' : ''}">
      <button class="fx-gh" type="button" data-fold><span>${esc(k)}</span><small>${list.length} <span class="fold">‹</span></small></button>
      ${list.map((r) => `
      <button class="fx-row" type="button" data-rule="${r.id}" data-q="${esc(`${r.merchant_pattern} ${r.memo_pattern || ''} ${k}`.toLowerCase())}">
        <span class="nm">${esc(r.merchant_pattern)}<small>${[r.memo_pattern ? `עם „${esc(r.memo_pattern)}”` : null, r.account_number ? `רק בכרטיס ${esc(r.account_number)}` : null,
          r.instead_of ? `במקום „${esc(r.instead_of)}”` : null,
          r.uses ? `${r.uses} חיובים` : null, r.created_by ? `נשמר ע״י ${esc(r.created_by)}` : null].filter(Boolean).join(' · ')}</small></span>
        <span class="chev">‹</span>
      </button>`).join('')}
    </div>`).join('');
}

function fixedCatOptions(selected) {
  const top = topLevel().find((c) => c.name === 'לקבועים');
  if (!top) return '';
  return [top, ...childrenOf(top.id)].map((c) => `<option value="${c.id}" ${String(c.id) === String(selected) ? 'selected' : ''}>${esc(c.icon || '')} ${c.id === top.id ? 'בלי תת־נושא' : esc(c.name)}</option>`).join('');
}

function fixedExtraRow(t) {
  const refund = Number(t.budget_amount) < 0;
  const day = new Date(t.txn_date).toLocaleDateString('he-IL', { day: 'numeric', month: 'numeric', timeZone: 'Asia/Jerusalem' });
  return `<a class="fi paid" href="#tx/${t.id}"><span class="st">${refund ? '💚' : '✅'}</span>
    <span class="nm">${esc(t.description)}<small>${refund ? `זיכוי · ${day}` : `ירד ${day} · חד־פעמי`}</small></span>
    ${refund ? '' : `<button class="fixbtn" data-addfixed="${t.id}" type="button">📌 כל חודש</button>`}
    <span class="am num" ${refund ? 'style="color:var(--green)"' : ''}>${refund ? '+' : ''}${ils(t.budget_amount)}</span></a>`;
}

function miniRow(t, canFix = false) {
  const amt = t.exclude_reason === 'income' ? -Number(t.charged_amount) : Number(t.budget_amount ?? 0);
  const sub = [dayLabel(t.shown_date || t.txn_date), t.memo && t.memo.length < 40 ? t.memo : null, source(t)].filter(Boolean).join(' · ');
  return `<a class="mini" href="#tx/${t.id}"><div class="d"><div class="t"><span class="nm">${esc(txName(t))}</span></div>${tagsLine([t.status === 'pending' ? '<span class="pill gray">ממתינה</span>' : '', t.installment_total ? `<span class="pill gray">${t.installment_number}/${t.installment_total}</span>` : '', interestPill(t)])}
    ${origLine(t)}${noteLine(t)}<div class="s">${esc(sub)}</div></div>${canFix ? `<button class="fixbtn" data-addfixed="${t.id}" type="button">➕ קבוע</button>` : ''}<div class="a num ${amt < 0 ? 'refund' : ''}">${amt < 0 ? '+' : ''}${ils(amt)}</div></a>`;
}

// A category's lines grouped by week (newest first), each week opens in place.
function miniWeeks(rows) {
  const weeks = new Map();
  for (const t of [...rows].sort(byPurchaseDesc)) {
    const w = weekOf(purchaseDay(t));
    if (!weeks.has(w.key)) weeks.set(w.key, { ...w, rows: [], total: 0 });
    const g = weeks.get(w.key);
    g.rows.push(t);
    g.total += Number(t.budget_amount || 0);
  }
  return [...weeks.values()].map((w) => {
    const key = `mw-${w.key}-${rows[0].category_id}`;
    const open = openCats.has(key);
    return `<div class="mw ${open ? 'open' : ''}" data-key="${key}">
      <div class="mw-head"><span class="wn">${w.num}</span>
        <span class="wt">שבוע ${w.num} ב${w.monthName}<small><span class="num">${shortDate(w.start)}–${shortDate(w.end)}</span> · ${w.rows.length} תנועות</small></span>
        <b class="num">${ils(w.total)}</b><span class="chev small">‹</span></div>
      <div class="mw-body" ${open ? '' : 'hidden'}>${w.rows.map(miniRow).join('')}</div>
    </div>`;
  }).join('');
}

async function loadMini(el) {
  if (el.dataset.loaded) return;
  el.dataset.loaded = '1';
  el.innerHTML = '<div class="muted" style="padding:8px">טוען…</div>';
  try {
    const r = await api(`/api/transactions?month=${month}&${el.dataset.load}`);
    // lines already shown as an expected fixed payment above are not repeated
    // (ids come from the server as strings – compare as strings)
    const skip = new Set((el.dataset.skip || '').split(',').filter(Boolean).map(String));
    const rows = r.transactions.filter((t) => !skip.has(String(t.id)));
    if (el.dataset.weekly && rows.length) {
      el.innerHTML = miniWeeks(rows);
      el.querySelectorAll('.mw > .mw-head').forEach((h) => {
        h.onclick = (e) => {
          e.stopPropagation();
          const w = h.parentElement;
          const body = w.querySelector('.mw-body');
          body.hidden = !body.hidden;
          w.classList.toggle('open', !body.hidden);
          body.hidden ? openCats.delete(w.dataset.key) : openCats.add(w.dataset.key);
        };
      });
      return;
    }
    el.onclick = async (e) => {
      const b = e.target.closest('[data-addfixed]');
      if (!b) return;
      e.preventDefault(); e.stopPropagation();
      b.disabled = true;
      const r = await api('/api/fixed-items/from-tx', { method: 'POST', body: { txId: b.dataset.addfixed } });
      toast(r.added ? '📌 נוסף לתשלומים הקבועים' : 'כבר ברשימה');
      render();
    };
    el.innerHTML = rows.length
      ? rows.map((t) => (el.dataset.quiet ? fixedExtraRow(t) : miniRow(t))).join('')
      : (el.dataset.quiet ? '' : '<div class="muted" style="padding:8px">אין תנועות</div>');
  } catch (e) { el.innerHTML = `<div class="muted" style="padding:8px">${esc(e.message)}</div>`; delete el.dataset.loaded; }
}

function bindAccordions(root) {
  root.querySelectorAll('[data-fixitem]').forEach((r) => {
    r.onclick = (e) => {
      e.stopPropagation();
      // a loan's payment that hasn't come yet (principal + interest together): its own sheet
      if (r.dataset.fixitem.startsWith('loan-')) { location.hash = `#loan/${r.dataset.fixitem.slice(5)}`; return; }
      location.hash = `#fixed/${r.dataset.fixitem}`;
    };
  });
  root.querySelectorAll('.fi.many').forEach((r) => {
    r.onclick = async (e) => {
      e.stopPropagation();
      const box = r.nextElementSibling;
      box.hidden = !box.hidden;
      r.classList.toggle('open', !box.hidden);
      if (!box.hidden && !box.dataset.loaded) {
        box.dataset.loaded = '1';
        box.innerHTML = '<div class="muted" style="padding:6px">טוען…</div>';
        const res = await api(`/api/transactions?ids=${r.dataset.lines}`);
        box.innerHTML = res.transactions.map((t) => miniRow(t)).join('');
      }
    };
  });
  root.querySelectorAll('[data-acc]').forEach((acc) => {
    const head = acc.querySelector(':scope > .head');
    const body = acc.querySelector(':scope > .acc-body');
    if (!head || !body) return;
    const loadVisible = () => body.querySelectorAll(':scope > .mini-list, :scope > .subs > .mini-list').forEach(loadMini);
    if (!body.hidden) loadVisible();
    head.onclick = (e) => {
      e.stopPropagation();
      const key = acc.dataset.acc;
      const open = body.hidden;
      body.hidden = !open;
      acc.classList.toggle('open', open);
      open ? openCats.add(key) : openCats.delete(key);
      if (open) loadVisible();
    };
  });
}

// ---------- transactions ----------
function txTile(t) {
  if (t.exclude_reason === 'income') return `<div class="tile" style="background:#e8f7ee">${esc(t.income_icon || '💰')}</div>`;
  if (t.excluded) return '<div class="tile" style="background:#f0f1f6">🚫</div>';
  const top = topOf(t.category_id);
  return `<div class="tile" style="background:${tileColor(top?.id)}">${esc(t.category_icon || top?.icon || '❓')}</div>`;
}

/** Tags (ממתינה, 5/12, 💸 ריבית) on a line of their own, so the name isn't cut for them */
const tagsLine = (parts) => { const h = parts.filter(Boolean).join(''); return h ? `<div class="tg">${h}</div>` : ''; };

/** A payment that carries interest (a "קרדיט" installment deal) */
const interestPill = (t) => (Number(t.interest) > 0 ? `<span class="pill int" title="ריבית בתשלום הזה: ₪${Number(t.interest).toFixed(2)}">💸 ריבית</span>` : '');

/** A line's name: its fixed payment's name when the family gave one ("נטפליקס"), else the card text */
const txName = (t) => t.display_name || t.description || (t.status === 'pending' ? `ללא שם · ממתין לפרטים מ־${providerLabel(t.provider)}` : 'ללא שם');

/** The card company's own text, under a renamed line – what to look for on its site */
const origLine = (t) => (t.display_name ? `<div class="orig-l">${esc(t.description)}</div>` : '');

/** The family's own note under a line's name */
const noteLine = (t) => (t.note ? `<div class="note-l">📝 ${esc(t.note)}</div>`
  : t.item_note ? `<div class="note-l item">📝 ${esc(t.item_note)}</div>` : '');

/** The note on a fixed payment itself */
function fixedNoteSheet(it, onDone) {
  formSheet({
    title: '📝 הערה על התשלום',
    intro: `${it.name} – מופיעה בתשלום ובכל החיובים שלו`,
    fields: [{ name: 'note', label: 'הערה', value: it.note || '', placeholder: 'למשל: הפוליסה מתחדשת במרץ – לבדוק הצעה' }],
    submit: 'שמירה',
    onSubmit: async (v) => {
      await api(`/api/fixed-items/${it.id}`, { method: 'PUT', body: { note: v.note } });
      toast(v.note.trim() ? '📝 ההערה נשמרה' : 'ההערה נמחקה');
      onDone?.();
    },
    extra: it.note ? { label: 'מחיקת ההערה', onClick: async () => { await api(`/api/fixed-items/${it.id}`, { method: 'PUT', body: { note: '' } }); toast('ההערה נמחקה'); onDone?.(); } } : null,
  });
}

/** Write / change / remove the note on a line */
function noteSheet(t, onDone) {
  formSheet({
    title: '📝 הערה',
    intro: `${t.description} · ${ils(Math.abs(Number(t.budget_amount ?? t.charged_amount)))}`,
    fields: [{ name: 'note', label: 'על מה זה היה?', value: t.note || '', placeholder: 'למשל: מתנה ליום הולדת של נועה' }],
    submit: 'שמירה',
    onSubmit: async (v) => {
      const r = await api(`/api/transactions/${t.id}/note`, { method: 'PUT', body: { note: v.note } });
      t.note = r.note;
      toast(r.note ? '📝 ההערה נשמרה' : 'ההערה נמחקה');
      onDone?.(r.note);
    },
    extra: t.note ? { label: 'מחיקת ההערה', onClick: async () => { await api(`/api/transactions/${t.id}/note`, { method: 'PUT', body: { note: '' } }); t.note = null; toast('ההערה נמחקה'); onDone?.(null); } } : null,
  });
}

function txRow(t) {
  const isIncome = t.exclude_reason === 'income';
  const amt = isIncome ? -Number(t.charged_amount) : Number(t.budget_amount ?? 0);
  const cat = isIncome ? `הכנסה · ${t.income_name || 'אחרת'}` : t.excluded ? 'לא נספר' : (t.parent_name ? `${t.parent_name} · ${t.category_name}` : t.category_name || '');
  const sub = [cat, source(t), t.memo && t.memo.length < 30 ? t.memo : null].filter(Boolean).join(' · ');
  const pills = [
    t.status === 'pending' ? '<span class="pill gray">ממתינה</span>' : '',
    t.installment_total ? `<span class="pill gray">${t.installment_number}/${t.installment_total}</span>` : '',
    interestPill(t),
    t.is_estimate ? '<span class="pill gray">משוער</span>' : '',
  ].join('');
  return `<a class="tx ${t.excluded && !isIncome ? 'dim' : ''}" href="#tx/${t.id}">${txTile(t)}
    <div class="d"><div class="t"><span class="nm">${esc(txName(t))}</span></div>${tagsLine([pills])}${origLine(t)}${noteLine(t)}<div class="s">${esc(sub)}</div></div>
    <div class="a num ${amt < 0 ? 'refund' : ''}">${t.excluded && !isIncome ? '' : (amt < 0 ? '+' : '') + ils(amt)}</div></a>`;
}

// Lists are grouped by the day of the purchase (in charge-date months the budget
// date is the card's charge day, which would put everything on the 2nd).
const purchaseDay = (t) => ilDate(t.shown_date || t.txn_date); // installments: the day their bill cycle started
const byPurchaseDesc = (a, b) => (purchaseDay(b).localeCompare(purchaseDay(a)) || b.id - a.id);

function groupedList(txs) {
  if (!txs.length) return '<div class="empty"><span class="big">🫙</span>אין תנועות</div>';
  let out = ''; let last = '';
  for (const t of [...txs].sort(byPurchaseDesc)) {
    const d = purchaseDay(t);
    if (d !== last) { out += `${last ? '</div>' : ''}<div class="day">${dayLabel(t.shown_date || t.txn_date)}</div><div class="txs">`; last = d; }
    out += txRow(t);
  }
  return `${out}</div>`;
}

// Weeks (Sunday–Saturday, Israel). Label: week number within the month the week ends in.
function weekOf(ymd) {
  const d = new Date(`${ymd}T12:00:00Z`);
  const start = new Date(d.getTime() - d.getUTCDay() * 864e5);
  const end = new Date(start.getTime() + 6 * 864e5);
  const first = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), 1));
  const num = Math.floor((end.getUTCDate() + first.getUTCDay() - 1) / 7) + 1;
  const iso = (x) => x.toISOString().slice(0, 10);
  return { key: iso(start), start, end, num, monthName: MONTHS[end.getUTCMonth()] };
}
const shortDate = (d) => `${d.getUTCDate()}.${d.getUTCMonth() + 1}`;

function weeklyList(txs, amountOf) {
  if (!txs.length) return '<div class="empty"><span class="big">🫙</span>אין תנועות</div>';
  const weeks = new Map();
  for (const t of [...txs].sort(byPurchaseDesc)) {
    const w = weekOf(purchaseDay(t));
    if (!weeks.has(w.key)) weeks.set(w.key, { ...w, rows: [], total: 0 });
    const g = weeks.get(w.key);
    g.rows.push(t);
    g.total += amountOf(t);
  }
  const list = [...weeks.values()];
  const max = Math.max(...list.map((w) => Math.abs(w.total)), 1);
  return `<div class="weeks">${list.map((w) => {
    const key = `week-${w.key}`;
    const open = openCats.has(key);
    return `<div class="card week ${open ? 'open' : ''}" data-week="${key}">
      <div class="head">
        <div class="wk-num">${w.num}</div>
        <div class="title"><div class="name">שבוע ${w.num} ב${w.monthName}</div>
          <div class="sub"><span class="num">${shortDate(w.start)}–${shortDate(w.end)}</span> · ${w.rows.length} תנועות</div></div>
        <div class="left"><div class="k">סה״כ</div><div class="v num">${netAmt(w.total)}</div></div>
        <span class="chev">‹</span>
      </div>
      <div class="bar thin"><i style="width:${(Math.abs(w.total) / max) * 100}%"></i></div>
      <div class="acc-body" ${open ? '' : 'hidden'}>${groupedList(w.rows)}</div>
    </div>`;
  }).join('')}</div>`;
}
const closedWeeks = new Set();

async function screenCategory(id) {
  const [s, list, hist] = await Promise.all([api(`/api/summary?month=${month}`), api(`/api/transactions?month=${month}&category=${id}`),
    api(`/api/category-history?month=${month}`).catch(() => null)]);
  catHist = hist;
  let c = s.categories.find((x) => String(x.id) === String(id));
  let parent = null;
  if (!c) for (const t of s.categories) { const ch = t.children.find((x) => String(x.id) === String(id)); if (ch) { c = ch; parent = t; } }
  if (!c) { $app.innerHTML = '<div class="empty">לא נמצא</div>'; return; }
  const hasBudget = c.budget !== null;
  const pct = hasBudget && c.budget ? (c.spent / c.budget) * 100 : 0;
  $app.innerHTML = `
    <div class="month-pick"><button class="round-btn" id="back" aria-label="חזרה">→</button><h2>${monthLabel(month)}</h2><span style="width:40px"></span></div>
    <div class="card detail">
      <div class="tile" style="background:${tileColor(parent?.id ?? c.id)}">${esc(c.icon || '📁')}</div>
      <div class="desc">${parent ? `${esc(parent.name)} · ` : ''}${esc(c.name)}</div>
      <div class="amount num">${ils(c.spent)}</div>
      <div class="info">${hasBudget ? `${c.budget - c.spent >= 0 ? 'נשאר' : 'חריגה של'} <b class="num">${ils(c.budget - c.spent)}</b> מתוך <span class="num">${ils(c.budget)}</span>` : 'ללא תקציב'} · ${list.transactions.length} תנועות</div>
      ${hasBudget ? `<div class="bar"><i class="${barClass(pct)}" style="width:${Math.min(100, pct)}%"></i></div>` : ''}
      ${(() => { const v = vsUsual(c, Number(c.spent)); return v ? `<div class="vs-usual" style="text-align:center">${v.text}</div>` : ''; })()}
    </div>
    ${(() => { const ch = histChart(c, Number(c.spent)); return ch ? `<div class="card" style="padding:14px 16px">${ch}</div>` : ''; })()}
    ${groupedList(list.transactions)}`;
  document.getElementById('back').onclick = () => history.back();
}

let txFilter = 'spend';
let txAcct = '';
let txQuery = '';
let txGroup = 'week';
async function screenTransactions() {
  const list = await api(`/api/transactions?month=${month}&category=all`);
  const isNow = month >= openM;
  $app.innerHTML = `
    ${monthPicker(isNow)}
    <div class="search"><span>🔍</span><input type="search" id="q" placeholder="חיפוש בחודש הזה…" value="${esc(txQuery)}"><a href="#search" class="muted" style="font-size:13px;white-space:nowrap">בכל החודשים ‹</a></div>
    <div class="seg">
      <button data-f="spend" class="${txFilter === 'spend' ? 'on' : ''}">הוצאות</button>
      <button data-f="income" class="${txFilter === 'income' ? 'on' : ''}">הכנסות</button>
      <button data-f="excluded" class="${txFilter === 'excluded' ? 'on' : ''}">לא נספרו</button>
      <button data-f="all" class="${txFilter === 'all' ? 'on' : ''}">הכל</button>
    </div>
    ${(() => {
      const banks = [...new Map(list.transactions.filter((t) => isBank(t.provider)).map((t) => [`${t.provider}|${t.account_number}`, t])).values()];
      if (banks.length < 2) { txAcct = ''; return ''; }
      return `<div class="chips acct-chips"><button class="chip ${!txAcct ? 'on' : ''}" data-acct="">כל החשבונות</button>${banks.map((t) => {
        const k = `${t.provider}|${t.account_number}`;
        return `<button class="chip ${txAcct === k ? 'on' : ''}" data-acct="${esc(k)}">🏦 ${ACCT_NAMES[k] ? esc(ACCT_NAMES[k]) : `${esc(providerLabel(t.provider))} …${esc(String(t.account_number).slice(-4))}`}</button>`;
      }).join('')}<button class="chip ${txAcct === 'cards' ? 'on' : ''}" data-acct="cards">💳 כרטיסים</button></div>`;
    })()}
    <div class="seg small">
      <button data-g="week" class="${txGroup === 'week' ? 'on' : ''}">📅 לפי שבוע</button>
      <button data-g="day" class="${txGroup === 'day' ? 'on' : ''}">🗓️ לפי יום</button>
    </div>
    <div id="list"></div>`;
  const draw = () => {
    const q = txQuery.trim().toLowerCase();
    const rows = list.transactions.filter((t) =>
      (txFilter === 'all' || (txFilter === 'income' ? t.exclude_reason === 'income'
        : txFilter === 'excluded' ? (t.excluded && t.exclude_reason !== 'income') : !t.excluded)) &&
      (!q || `${t.description} ${t.memo ?? ''}`.toLowerCase().includes(q)) &&
      (!txAcct || (txAcct === 'cards' ? !isBank(t.provider) : `${t.provider}|${t.account_number}` === txAcct)));
    const amountOf = (t) => (t.exclude_reason === 'income' ? Number(t.charged_amount || 0)
      : t.excluded ? 0 : Number(t.budget_amount || 0));
    const total = rows.reduce((s, t) => s + amountOf(t), 0);
    const box = document.getElementById('list');
    box.innerHTML = `${rows.length && txFilter !== 'excluded' ? `<div class="section-title" style="margin-top:4px">${rows.length} תנועות <small class="num">סה״כ ${netAmt(total)}</small></div>` : ''}${txGroup === 'week' ? weeklyList(rows, amountOf) : groupedList(rows)}`;
    box.querySelectorAll('[data-week]').forEach((w) => {
      w.querySelector(':scope > .head').onclick = () => {
        const key = w.dataset.week;
        const body = w.querySelector(':scope > .acc-body');
        const open = body.hidden;
        body.hidden = !open;
        w.classList.toggle('open', open);
        if (open) { openCats.add(key); closedWeeks.delete(key); } else { openCats.delete(key); closedWeeks.add(key); }
      };
    });
  };
  draw();
  document.getElementById('q').oninput = (e) => { txQuery = e.target.value; draw(); };
  $app.querySelectorAll('[data-f]').forEach((b) => { b.onclick = () => { txFilter = b.dataset.f; $app.querySelectorAll('[data-f]').forEach((x) => x.classList.toggle('on', x === b)); draw(); }; });
  $app.querySelectorAll('[data-acct]').forEach((b) => { b.onclick = () => { txAcct = b.dataset.acct; $app.querySelectorAll('[data-acct]').forEach((x) => x.classList.toggle('on', x === b)); draw(); }; });
  $app.querySelectorAll('[data-g]').forEach((b) => { b.onclick = () => { txGroup = b.dataset.g; $app.querySelectorAll('[data-g]').forEach((x) => x.classList.toggle('on', x === b)); draw(); }; });
  bindMonthPicker(isNow);
}


// ---------- the business account (out of the household budget) ----------
// The business screens keep their own month: a calendar month (the household's charge-day month is not theirs)
let bizM = null;
const bizMonthNow = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Jerusalem' }).slice(0, 7);
const bizShift = (m, k) => { const [y, mo] = m.split('-').map(Number); return new Date(Date.UTC(y, mo - 1 + k, 15)).toISOString().slice(0, 7); };
const bsign = (n) => `${n < 0 ? '−' : n > 0 ? '+' : ''}${ils(Math.abs(n))}`;
let BIZ_CATS = [];
const bizCat = (id) => BIZ_CATS.find((c) => c.id === id) || null;

function bizTxRow(t) {
  const c = bizCat(t.category_id);
  const amt = Number(t.amount);
  const tag = t.transfer ? `<span class="pill gray">${t.transfer === 'from_home' ? '🏠 מהבית' : '🏠 לבית'}</span>`
    : `${c ? `<span class="pill ${t.category_auto ? 'gray' : ''}">${esc(c.icon || '')} ${esc(c.name)}</span>` : '<span class="pill warn">❓ בלי קטגוריה</span>'}${t.event_name ? `<span class="pill ev">🎉 ${esc(t.event_name)}</span>` : ''}`;
  return `<button type="button" class="tx biztx" data-biztx="${t.id}"><div class="tile" style="background:${amt > 0 ? '#e6f6ee' : '#f3f4fb'}">${t.transfer ? '🏠' : c?.icon || (amt > 0 ? '⬇️' : '⬆️')}</div>
    <div class="d"><div class="t"><span class="nm">${esc(t.description)}${t.memo ? ` <small class="muted">${esc(t.memo.slice(0, 30))}</small>` : ''}</span></div>
      <div class="s">${esc(dayLabel(t.txn_date))}</div><div class="tg">${tag}</div></div>
    <div class="a num ${amt > 0 ? 'good' : ''}">${bsign(amt)}</div></button>`;
}

/** What a business line is: category, event, supplier. */
async function bizTxSheet(t, onDone, { event = null } = {}) {
  const evs = (await api('/api/biz/events')).events;
  const today = ilDate(new Date().toISOString());
  const sorted = [...evs].sort((a, b) => (b.date >= today) - (a.date >= today) || (a.date >= today ? a.date.localeCompare(b.date) : b.date.localeCompare(a.date)));
  const amt = Number(t.amount);
  const kinds = amt > 0 ? ['income', 'expense'] : ['expense', 'income'];
  const cats = kinds.flatMap((k) => BIZ_CATS.filter((c) => c.kind === k));
  let cat = t.category_id; let ev = t.event_id || event || ''; let line = t.line_id || t.line_hint || '';
  const { el, form, close } = openSheet(`
    <h3>${esc(t.description)} <bdi class="num ${amt > 0 ? 'good' : ''}">${bsign(amt)}</bdi></h3>
    <div class="hint" style="margin-top:-4px">${esc(dayLabel(t.txn_date))}${t.memo ? ` · ${esc(t.memo)}` : ''}</div>
    ${t.transfer ? `<div class="hint">🏠 ${t.transfer === 'from_home' ? 'כסף שהגיע מחשבון הבית' : 'כסף שעבר לחשבון הבית'} – לא נספר כהכנסה או הוצאה של העסק.</div>` : ''}
    <div class="lbl">קטגוריה</div>
    <div class="chips wrap" id="bcats">${cats.map((c) => `<button type="button" class="chip ${c.id === cat ? 'on' : ''}" data-c="${c.id}">${esc(c.icon || '')} ${esc(c.name)}</button>`).join('')}
      <button type="button" class="chip" data-newcat>＋ חדשה</button></div>
    ${t.category_auto ? '<div class="hint">נבחרה לבד לפי תנועה דומה – אפשר לשנות</div>' : ''}
    <label>אירוע<select name="ev"><option value="">— לא שייך לאירוע —</option>${sorted.map((e) => `<option value="${e.id}" ${e.id === Number(ev) ? 'selected' : ''}>${esc(e.name)} · ${dm(e.date)}</option>`).join('')}</select></label>
    <div id="blines"></div>
    <button class="btn brand block" type="submit">שמירה</button>
    <a class="btn ghost block" href="#tx/${t.id}" data-close>לפרטי התנועה המלאים</a>
    <button class="btn ghost block" type="button" data-close>ביטול</button>`);
  const drawLines = async () => {
    const box = el.querySelector('#blines');
    if (!ev) { box.innerHTML = ''; line = ''; return; }
    const e = await api(`/api/biz/events/${ev}`);
    box.innerHTML = e.suppliers.length && amt < 0 ? `<label>לאיזה ספק?<select name="line"><option value="">— לא לספק מסוים —</option>${e.suppliers.map((x) => `<option value="${x.id}" ${x.id === Number(line) ? 'selected' : ''}>${esc(x.name)} · סוכם ${ils(x.amount)} · נשאר ${ils(x.left)}</option>`).join('')}</select></label>` : '';
    box.querySelector('select')?.addEventListener('change', (x) => { line = x.target.value; });
  };
  el.querySelectorAll('[data-c]').forEach((b) => { b.onclick = () => { cat = Number(b.dataset.c); el.querySelectorAll('[data-c]').forEach((x) => x.classList.toggle('on', x === b)); }; });
  el.querySelector('[data-newcat]').onclick = () => { close(); setTimeout(() => bizCatSheet(null, amt > 0 ? 'income' : 'expense', onDone), 250); };
  form.querySelector('[name=ev]').onchange = (x) => { ev = x.target.value; line = ''; drawLines(); };
  drawLines();
  form.onsubmit = async (x) => {
    x.preventDefault();
    await api(`/api/biz/tx/${t.id}`, { method: 'PUT', body: { category_id: cat || null, event_id: ev || null, line_id: line || null } });
    close(); toast('✅ נשמר'); onDone?.();
  };
}

function bizCatSheet(c, kind, onDone) {
  formSheet({ title: c ? '✏️ קטגוריה של העסק' : '＋ קטגוריה חדשה לעסק',
    fields: [{ name: 'icon', label: 'סמל', type: 'emoji', value: c?.icon }, { name: 'name', label: 'שם', value: c?.name || '', placeholder: 'למשל: מתנות למשתתפות', required: true },
      ...(c ? [] : [{ name: 'kind', label: 'סוג', type: 'select', value: kind, options: [{ value: 'expense', label: 'הוצאה' }, { value: 'income', label: 'הכנסה' }] }])],
    extra: c ? { label: '🗑 מחיקת הקטגוריה', onClick: async () => {
      if (!(await confirmSheet({ title: `למחוק את ${c.name}?`, text: 'התנועות שבה יחזרו להיות בלי קטגוריה.', ok: 'מחיקה', danger: true }))) return;
      await api(`/api/biz/categories/${c.id}`, { method: 'DELETE' }); onDone?.();
    } } : null,
    onSubmit: async (v) => {
      await api(c ? `/api/biz/categories/${c.id}` : '/api/biz/categories', { method: c ? 'PUT' : 'POST', body: v });
      toast('✅ נשמר'); setTimeout(() => onDone?.(), 0);
    } });
}

function bizEventSheet(e, onDone) {
  formSheet({ title: e ? '✏️ האירוע' : '🎉 אירוע חדש',
    fields: [{ name: 'name', label: 'שם', value: e?.name || '', placeholder: 'למשל: מסיבת חנוכה', required: true },
      { name: 'date', label: 'תאריך', type: 'date', value: e?.date || '', required: true },
      { name: 'venue', label: 'מקום', value: e?.venue || '', placeholder: 'לא חובה' },
      { name: 'note', label: 'הערה', value: e?.note || '', placeholder: 'לא חובה' }],
    extra: e ? { label: '🗑 מחיקת האירוע', onClick: async () => {
      if (!(await confirmSheet({ title: `למחוק את ${e.name}?`, text: 'התנועות לא נמחקות – רק השיוך שלהן לאירוע.', ok: 'מחיקה', danger: true }))) return;
      await api(`/api/biz/events/${e.id}`, { method: 'DELETE' }); location.hash = '#business/events';
    } } : null,
    onSubmit: async (v) => {
      const r = await api(e ? `/api/biz/events/${e.id}` : '/api/biz/events', { method: e ? 'PUT' : 'POST', body: v });
      setTimeout(() => (e ? onDone?.() : (location.hash = `#bizevent/${r.id}`)), 0);
    } });
}

function bizLineSheet(evId, l, onDone) {
  formSheet({ title: l ? '✏️ ספק' : '＋ ספק לאירוע', intro: 'כמה סוכם איתו – התשלומים אליו יורדו מזה, ותראו כמה נשאר לשלם',
    fields: [{ name: 'name', label: 'מי', value: l?.name || '', placeholder: 'למשל: דיג׳יי רון', required: true },
      { name: 'amount', label: 'כמה סוכם (₪)', type: 'number', value: l?.amount ?? '', required: true },
      { name: 'category_id', label: 'קטגוריה', type: 'select', value: l?.category_id ?? '', options: [{ value: '', label: '—' }, ...BIZ_CATS.filter((c) => c.kind === 'expense').map((c) => ({ value: c.id, label: `${c.icon || ''} ${c.name}` }))] }],
    extra: l ? { label: '🗑 הסרת הספק', onClick: async () => { await api(`/api/biz/lines/${l.id}`, { method: 'DELETE' }); onDone?.(); } } : null,
    onSubmit: async (v) => {
      await api(l ? `/api/biz/lines/${l.id}` : `/api/biz/events/${evId}/lines`, { method: l ? 'PUT' : 'POST', body: v });
      setTimeout(() => onDone?.(), 0);
    } });
}

function bizEventCard(e) {
  const today = ilDate(new Date().toISOString());
  return `<a class="card bizev" href="#bizevent/${e.id}">
    <div class="be-top"><span class="be-name">🎉 ${esc(e.name)}</span><span class="muted">${dm(e.date)}${e.date >= today ? '' : ' · עבר'}</span></div>
    ${e.venue ? `<div class="hint" style="margin:0">${esc(e.venue)}</div>` : ''}
    <div class="be-nums"><span>נכנס <b class="num good">${ils(e.income)}</b></span><span>יצא <b class="num">${ils(e.expenses)}</b></span><span>${e.profit >= 0 ? 'רווח' : 'הפסד'} <b class="num ${e.profit < 0 ? 'neg' : 'good'}">${ils(Math.abs(e.profit))}</b></span></div>
    ${e.toPay > 0 ? `<div class="be-owe">💳 נשאר לשלם לספקים <b class="num">${ils(e.toPay)}</b></div>` : ''}</a>`;
}

async function screenBusiness(arg) {
  const tab = arg === 'events' ? 'events' : arg === 'tx' ? 'tx' : 'home';
  bizM ||= bizMonthNow();
  const [r, evs] = await Promise.all([api(`/api/biz?month=${bizM}`), api('/api/biz/events')]);
  BIZ_CATS = r.categories;
  BIZ_NAME = r.name || null;
  const head = `<div class="month-pick" style="margin-bottom:4px"><button class="round-btn" id="back" aria-label="חזרה">→</button><h2>💼 ${esc(bizTitle())}</h2><button class="round-btn" id="bizName" aria-label="שם לעסק">✏️</button></div>`;
  if (!r.accounts.length) {
    $app.innerHTML = `${head}<div class="empty"><span class="big">💼</span>עוד לא סומן חשבון עסקי.<br><a href="#accounts">סימון בהגדרות ← בנק, אשראי וסנכרון ‹</a></div>`;
    document.getElementById('back').onclick = () => (history.length > 1 ? history.back() : (location.hash = '#home'));
    return;
  }
  const tabs = `<div class="seg ftabs">${[['home', 'סקירה', '#business'], ['events', `אירועים${evs.events.length ? ` (${evs.events.length})` : ''}`, '#business/events'], ['tx', 'תנועות', '#business/tx']]
    .map(([k, l, h]) => `<button type="button" class="${k === tab ? 'on' : ''}" data-tabto="${h}">${l}</button>`).join('')}</div>`;
  const mpick = `<div class="month-pick"><button class="round-btn" id="bmPrev" aria-label="חודש קודם">›</button><div><h2 style="margin:0">${monthLabel(bizM)}</h2></div>
    <button class="round-btn" id="bmNext" aria-label="חודש הבא" ${bizM >= bizMonthNow() ? 'disabled' : ''}>‹</button></div>`;
  const net = r.in - r.out;
  let body = '';
  if (tab === 'home') {
    const max = Math.max(1, ...r.months.map((x) => Math.max(x.in, x.out)));
    const today = ilDate(new Date().toISOString());
    const coming = evs.events.filter((e) => e.date >= today).sort((a, b) => a.date.localeCompare(b.date));
    body = `
      <div class="card biz">
        ${r.accounts.map((a) => `<div class="biz-head"><span>💼 ${a.name ? esc(a.name) : `${esc(providerLabel(a.provider))} <small class="muted num">…${esc(String(a.account_number).slice(-4))}</small>`}</span>
          ${a.balance != null ? `<span class="biz-bal num ${a.balance < 0 ? 'neg' : ''}">${a.balance < 0 ? '−' : ''}${ils(Math.abs(a.balance))}</span>` : ''}</div>`).join('')}
        <div class="biz-month">
          <div><small>נכנס</small><b class="num good">${ils(r.in)}</b></div>
          <div><small>יצא</small><b class="num">${ils(r.out)}</b></div>
          <div><small>${net >= 0 ? 'רווח' : 'הפסד'}</small><b class="num ${net < 0 ? 'neg' : 'good'}">${ils(Math.abs(net))}</b></div>
        </div>
        ${r.fromHome || r.toHome ? `<div class="hint" style="margin:-4px 0 8px">🏠 ${r.fromHome ? `מהבית לעסק <span class="num">${ils(r.fromHome)}</span>` : ''}${r.fromHome && r.toHome ? ' · ' : ''}${r.toHome ? `מהעסק לבית <span class="num">${ils(r.toHome)}</span>` : ''} – לא נספר כאן כהכנסה או הוצאה</div>` : ''}
        <div class="biz-bars">${r.months.map((x) => `<div class="bb ${x.month === bizM ? 'cur' : ''}">
            <div class="pair"><i class="in" style="height:${Math.round((x.in / max) * 100)}%"></i><i class="out" style="height:${Math.round((x.out / max) * 100)}%"></i></div>
            <small>${MONTHS_SHORT[Number(x.month.slice(5)) - 1]}</small></div>`).join('')}</div>
        <div class="hint">ירוק – נכנס · אפור – יצא</div>
      </div>
      ${r.uncategorized ? `<a class="banner warm" href="#business/tx" data-filter="none"><span class="em">❓</span><span class="grow">${r.uncategorized === 1 ? 'תנועה אחת' : `${r.uncategorized} תנועות`} בלי קטגוריה</span><span>‹</span></a>` : ''}
      <div class="section-title">אירועים קרובים <small><a href="#business/events">כל האירועים ‹</a></small></div>
      ${coming.slice(0, 3).map(bizEventCard).join('') || `<button class="mc-add" type="button" data-newev>＋ אירוע חדש<small>כל מסיבה בנפרד: הכנסות, הוצאות, רווח ומה נשאר לשלם</small></button>`}
      <div class="section-title">לפי קטגוריה <small>${monthLabel(bizM)}</small></div>
      <div class="card list">${r.byCat.map((c) => `<button type="button" class="lrow bizcat" data-catf="${c.id}"><span class="n">${esc(c.icon || '')} ${esc(c.name)} <small class="muted">${c.n}</small></span><b class="num ${c.kind === 'income' ? 'good' : ''}">${ils(c.amount)}</b></button>`).join('') || '<div class="empty" style="padding:16px">אין עדיין תנועות מסווגות בחודש הזה</div>'}</div>
      <button class="quiet-link" type="button" id="bizCats" style="margin:6px 4px">✏️ עריכת הקטגוריות של העסק</button>`;
  } else if (tab === 'events') {
    const today = ilDate(new Date().toISOString());
    const coming = evs.events.filter((e) => e.date >= today).sort((a, b) => a.date.localeCompare(b.date));
    const past = evs.events.filter((e) => e.date < today);
    const tot = (ls, k) => ls.reduce((a, e) => a + e[k], 0);
    body = `<button class="btn brand block" type="button" data-newev style="margin-bottom:12px">🎉 אירוע חדש</button>
      ${coming.length ? `<div class="section-title">קרובים</div>${coming.map(bizEventCard).join('')}` : ''}
      ${past.length ? `<div class="section-title">שעברו <small>רווח בסך הכול <span class="num">${ils(tot(past, 'profit'))}</span></small></div>${past.map(bizEventCard).join('')}` : ''}
      ${evs.events.length ? '' : '<div class="empty"><span class="big">🎉</span>עוד אין אירועים.<br>פותחים אירוע לכל מסיבה, ומצרפים אליו את התשלומים (מקדמה לדיג׳יי, אולם…) ואת ההכנסות.</div>'}`;
  } else {
    const f = sessionStorage.getItem('bizF') || '';
    const used = BIZ_CATS.filter((c) => r.transactions.some((t) => t.category_id === c.id));
    const shown = r.transactions.filter((t) => !f || (f === 'none' ? !t.transfer && t.category_id == null : t.category_id === Number(f)));
    body = `<div class="chips wrap" style="margin-bottom:10px"><button class="chip ${!f ? 'on' : ''}" data-f="">הכול</button>
        ${r.uncategorized ? `<button class="chip ${f === 'none' ? 'on' : ''}" data-f="none">❓ בלי קטגוריה (${r.uncategorized})</button>` : ''}
        ${used.map((c) => `<button class="chip ${f === String(c.id) ? 'on' : ''}" data-f="${c.id}">${esc(c.icon || '')} ${esc(c.name)}</button>`).join('')}</div>
      <div class="txs">${shown.map(bizTxRow).join('') || '<div class="empty" style="padding:16px">אין תנועות</div>'}</div>`;
  }
  $app.innerHTML = `${head}${tabs}${tab !== 'events' ? mpick : ''}${body}`;
  document.getElementById('back').onclick = () => (history.length > 1 ? history.back() : (location.hash = '#home'));
  document.getElementById('bizName')?.addEventListener('click', bizNameSheet);
  $app.querySelectorAll('[data-tabto]').forEach((a) => { a.onclick = (e) => { e.preventDefault(); history.replaceState(history.state, '', a.dataset.tabto); render(); }; });
  const go = (k) => { bizM = bizShift(bizM, k); render(); };
  document.getElementById('bmPrev')?.addEventListener('click', () => go(-1));
  document.getElementById('bmNext')?.addEventListener('click', () => go(1));
  $app.querySelectorAll('[data-newev]').forEach((b) => { b.onclick = () => bizEventSheet(null); });
  document.getElementById('bizCats')?.addEventListener('click', () => bizCatsSheet());
  $app.querySelectorAll('[data-filter]').forEach((a) => { a.addEventListener('click', () => sessionStorage.setItem('bizF', a.dataset.filter)); });
  $app.querySelectorAll('[data-catf]').forEach((b) => { b.onclick = () => { sessionStorage.setItem('bizF', b.dataset.catf); location.hash = '#business/tx'; }; });
  $app.querySelectorAll('[data-f]').forEach((b) => { b.onclick = () => { sessionStorage.setItem('bizF', b.dataset.f); render(); }; });
  $app.querySelectorAll('[data-biztx]').forEach((b) => { b.onclick = () => bizTxSheet(r.transactions.find((t) => t.id === Number(b.dataset.biztx)), () => render()); });
}

function bizNameSheet() {
  formSheet({ title: '✏️ שם לעסק', fields: [{ name: 'name', label: 'איך לקרוא לעסק באפליקציה', value: BIZ_NAME || '', placeholder: 'למשל: מסיבות של גבריאלה' }],
    onSubmit: async (v) => {
      const r = await api('/api/biz/name', { method: 'PUT', body: { name: v.name } });
      BIZ_NAME = r.name; toast('✅ נשמר'); setTimeout(() => render(), 0);
    } });
}

function bizCatsSheet() {
  const { el, close } = openSheet(`<h3>הקטגוריות של העסק</h3>
    ${['income', 'expense'].map((k) => `<div class="lbl">${k === 'income' ? 'הכנסות' : 'הוצאות'}</div>
      <div class="chips wrap">${BIZ_CATS.filter((c) => c.kind === k).map((c) => `<button type="button" class="chip" data-ec="${c.id}">${esc(c.icon || '')} ${esc(c.name)} ✏️</button>`).join('')}
        <button type="button" class="chip" data-nc="${k}">＋ חדשה</button></div>`).join('')}
    <button class="btn ghost block" type="button" data-close>סגירה</button>`);
  el.querySelectorAll('[data-ec]').forEach((b) => { b.onclick = () => { close(); setTimeout(() => bizCatSheet(bizCat(Number(b.dataset.ec)), null, () => render()), 250); }; });
  el.querySelectorAll('[data-nc]').forEach((b) => { b.onclick = () => { close(); setTimeout(() => bizCatSheet(null, b.dataset.nc, () => render()), 250); }; });
}

let evCatF = null; // event page: show only one category's lines
async function screenBizEvent(id) {
  const [e, r] = await Promise.all([api(`/api/biz/events/${id}`), api(`/api/biz?month=${bizMonthNow()}`)]);
  BIZ_CATS = r.categories;
  const evName = e.name;
  const row = (t) => bizTxRow({ ...t, event_name: null });
  $app.innerHTML = `
    <div class="month-pick" style="margin-bottom:4px"><button class="round-btn" id="back" aria-label="חזרה">→</button><h2>🎉 ${esc(evName)}</h2><button class="round-btn" id="evEdit" aria-label="עריכה">✏️</button></div>
    <div class="hint" style="text-align:center;margin:-4px 0 10px">${dm(e.date)}${e.venue ? ` · ${esc(e.venue)}` : ''}${e.note ? ` · ${esc(e.note)}` : ''}</div>
    <div class="card biz">
      <div class="biz-month">
        <div><small>נכנס</small><b class="num good">${ils(e.income)}</b></div>
        <div><small>יצא</small><b class="num">${ils(e.expenses)}</b></div>
        <div><small>${e.profit >= 0 ? 'רווח' : 'הפסד'}</small><b class="num ${e.profit < 0 ? 'neg' : 'good'}">${ils(Math.abs(e.profit))}</b></div>
      </div>
      ${e.toPay > 0 ? `<div class="be-owe">💳 נשאר לשלם לספקים <b class="num">${ils(e.toPay)}</b> · אחרי זה ${e.profit - e.toPay < 0 ? 'ההפסד' : 'הרווח'} יהיה <b class="num ${e.profit - e.toPay < 0 ? 'neg' : ''}">${ils(Math.abs(e.profit - e.toPay))}</b></div>` : ''}
    </div>
    ${e.byCat.length ? `<div class="section-title">לפי קטגוריה</div>
    <div class="card list">${e.byCat.map((c) => {
      const max = Math.max(1, ...e.byCat.map((x) => x.in + x.out + x.owed));
      const amt = c.in - c.out;
      return `<button type="button" class="lrow evcat ${evCatF === String(c.id) ? 'on' : ''}" data-evcat="${c.id ?? 'none'}"><span class="n">${esc(c.icon || '')} ${esc(c.name)}<small class="muted">${[c.n ? (c.n === 1 ? 'תנועה אחת' : `${c.n} תנועות`) : null, c.owed ? `עוד ${ils(c.owed)} לשלם` : null].filter(Boolean).join(' · ')}</small>
          <span class="supbar"><i style="width:${Math.round(((c.in + c.out) / max) * 100)}%;${c.in > c.out ? 'background:#3cb878' : ''}"></i></span></span>
        <b class="num ${amt > 0 ? 'good' : ''}">${amt > 0 ? '+' : ''}${c.n ? ils(Math.abs(amt)) : '—'}</b></button>`;
    }).join('')}</div>` : ''}
    <div class="section-title">ספקים <small>מה סוכם ומה שולם</small></div>
    <div class="card list">${e.suppliers.map((s) => `<button type="button" class="lrow sup" data-sup="${s.id}">
        <span class="n">${esc(bizCat(s.category_id)?.icon || '🤝')} ${esc(s.name)}<small class="muted"> שולם ${ils(s.paid)} מתוך ${ils(s.amount)}</small>
          <span class="supbar"><i style="width:${s.amount ? Math.min(100, Math.round((s.paid / s.amount) * 100)) : 0}%"></i></span></span>
        <b class="num ${s.left ? '' : 'good'}">${s.left ? `נשאר ${ils(s.left)}` : '✓ שולם'}</b></button>`).join('')}
      <button type="button" class="lrow" id="addSup"><span class="n">＋ ספק <small class="muted">דיג׳יי, אולם, צלם… וכמה סוכם</small></span></button></div>
    <div class="section-title" id="evTxs">התנועות של האירוע <small>${evCatF ? `<button type="button" class="quiet-link" id="evCatAll">${esc(evCatF === 'none' ? '❓ בלי קטגוריה' : `${bizCat(Number(evCatF))?.icon || ''} ${bizCat(Number(evCatF))?.name || ''}`)} ✕ להציג הכול</button>` : e.transactions.length}</small></div>
    <div class="txs">${e.transactions.filter((t) => !evCatF || (evCatF === 'none' ? t.category_id == null : t.category_id === Number(evCatF))).map(row).join('') || '<div class="empty" style="padding:16px">עוד לא צורפו תנועות. אפשר לבחור מההצעות למטה</div>'}</div>
    ${e.suggest.length ? `<div class="section-title">אולי שייך לאירוע? <small>תנועות מהתקופה שלפניו</small></div>
    <div class="txs">${e.suggest.map((t) => `<div class="sugrow">${row(t)}<button type="button" class="btn small brand" data-add="${t.id}" data-line="${t.line_hint || ''}">＋${t.line_hint ? ` ${esc(t.supplier)}` : ''}</button></div>`).join('')}</div>` : ''}`;
  document.getElementById('back').onclick = () => (history.length > 1 ? history.back() : (location.hash = '#business/events'));
  document.getElementById('evEdit').onclick = () => bizEventSheet(e, () => render());
  $app.querySelectorAll('[data-evcat]').forEach((b) => {
    b.onclick = () => {
      evCatF = evCatF === b.dataset.evcat ? null : b.dataset.evcat;
      render().then(() => document.getElementById('evTxs')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    };
  });
  document.getElementById('evCatAll')?.addEventListener('click', () => { evCatF = null; render(); });
  document.getElementById('addSup').onclick = () => bizLineSheet(e.id, null, () => render());
  $app.querySelectorAll('[data-sup]').forEach((b) => { b.onclick = () => bizLineSheet(e.id, e.suppliers.find((s) => s.id === Number(b.dataset.sup)), () => render()); });
  const all = [...e.transactions, ...e.suggest];
  $app.querySelectorAll('[data-biztx]').forEach((b) => { b.onclick = () => bizTxSheet(all.find((t) => t.id === Number(b.dataset.biztx)), () => render(), { event: e.id }); });
  $app.querySelectorAll('[data-add]').forEach((b) => {
    b.onclick = async () => {
      b.disabled = true;
      await api(`/api/biz/tx/${b.dataset.add}`, { method: 'PUT', body: { event_id: e.id, ...(b.dataset.line ? { line_id: b.dataset.line } : {}) } });
      toast(`✅ צורף ל${evName}`); render();
    };
  });
}

/** Home screen: the business at a glance – it affects the house */
function bizHomeCard(b) {
  if (!b?.on) return '';
  const warn = b.warn === 'minus' ? `<div class="bh-warn">⚠️ העסק במינוס – כדאי לבדוק אם צריך להעביר אליו כסף מהבית</div>`
    : b.warn === 'short' ? `<div class="bh-warn">⚠️ אחרי התשלומים לספקים של האירועים הקרובים (<span class="num">${ils(b.toPay)}</span>) העסק ירד ל<span class="num">${bsign(b.after)}</span></div>` : '';
  return `<a class="card bizhome ${b.warn ? 'warn' : ''}" href="#business">
    <div class="bh-top"><span class="bh-t">💼 ${esc(b.name || 'העסק')}</span>${b.balance != null ? `<span class="num bh-bal ${b.balance < 0 ? 'neg' : ''}">${b.balance < 0 ? '−' : ''}${ils(Math.abs(b.balance))}</span>` : ''}</div>
    <div class="bh-line">${MONTHS[Number(b.month.slice(5)) - 1]}: נכנס <b class="num good">${ils(b.in)}</b> · יצא <b class="num">${ils(b.out)}</b></div>
    ${b.next ? `<div class="bh-line">🎉 ${esc(b.next.name)} · ${dm(b.next.date)}${b.next.toPay ? ` · נשאר לשלם <b class="num">${ils(b.next.toPay)}</b>` : ''}</div>` : ''}
    ${warn}</a>`;
}

// ---------- search (all months) ----------
let searchQ = '';
async function screenSearch() {
  $app.innerHTML = `
    <div class="search"><span>🔍</span><input type="search" id="sq" placeholder="בית עסק, הערה, קטגוריה או סכום…" value="${esc(searchQ)}" autofocus></div>
    <div id="sres"><div class="empty"><span class="big">🔎</span>מחפשים בכל החודשים</div></div>`;
  const input = document.getElementById('sq');
  let timer;
  const run = async () => {
    searchQ = input.value;
    const q = searchQ.trim();
    const box = document.getElementById('sres');
    if (q.length < 2) { box.innerHTML = '<div class="empty"><span class="big">🔎</span>מחפשים בכל החודשים</div>'; return; }
    const r = await api(`/api/search?q=${encodeURIComponent(q)}`);
    if (!r.transactions.length) { box.innerHTML = '<div class="empty"><span class="big">🤷</span>לא נמצא</div>'; return; }
    const spend = r.transactions.filter((t) => !t.excluded).reduce((s, t) => s + Number(t.budget_amount || 0), 0);
    let html = `<div class="section-title" style="margin-top:4px">${r.transactions.length} תוצאות <small class="num">${ils(spend)}</small></div>`;
    let lastM = '';
    let chunk = [];
    const flush = () => { if (chunk.length) html += groupedList(chunk); chunk = []; };
    for (const t of r.transactions) {
      const m = ilDate(t.budget_date || t.txn_date).slice(0, 7);
      if (m !== lastM) { flush(); html += `<div class="month-head">${monthLabel(m)}</div>`; lastM = m; }
      chunk.push(t);
    }
    flush();
    box.innerHTML = html;
  };
  input.oninput = () => { clearTimeout(timer); timer = setTimeout(run, 250); };
  input.focus();
  if (searchQ) run();
}

/** "＋ קטגוריה חדשה" – from home, settings, or while choosing a category for a charge. onCreated(id, values) */
function newCategorySheet({ intro = '', submit = 'הוספה', onCreated }) {
  formSheet({ title: '＋ קטגוריה חדשה', intro, fields: [
      { name: 'name', label: 'שם', placeholder: 'למשל: תחבורה ציבורית, שיפוץ', required: true },
      { name: 'kind', label: 'סוג', type: 'select', value: 'regular', options: [
        { value: 'regular', label: '📆 קבועה – כל חודש' },
        { value: 'project', label: '⏳ זמנית – פרויקט (שיפוץ, חתונה…)' }],
        hint: 'פרויקט מופיע רק בחודשים שהיו בו הוצאות, עם תקציב אחד לכל הפרויקט, וכשהוא נגמר מסמנים „הסתיים”.' },
      { name: 'budget', label: 'תקציב', type: 'number', placeholder: '₪ – לא חובה', hint: 'בקבועה – לכל חודש. בפרויקט – לכל הפרויקט.' },
      { name: 'icon', label: 'אייקון', type: 'emoji', value: '📁' }],
    submit,
    onSubmit: async (v) => {
      const name = v.name.trim();
      if (categories.some((c) => c.name === name)) throw new Error('כבר יש קטגוריה בשם הזה');
      const project = v.kind === 'project';
      const r = await api('/api/categories', { method: 'POST', body: { name, icon: v.icon, project,
        [project ? 'project_budget' : 'monthly_budget']: v.budget || null } });
      await loadCategories();
      const id = r.id ?? categories.find((c) => c.name === name && !c.parent_id)?.id;
      await onCreated(id, { ...v, name });
    } });
}

// ---------- classify ----------
function chipsFor(txId, selectedId) {
  const sel = selectedId ? categories.find((c) => c.id === selectedId) : null;
  const selTop = sel ? (sel.parent_id ?? sel.id) : null;
  // "הוצאות מתוכננות" is reached by linking a charge to a plan, not as a category to pick
  const tops = topLevel({ closed: true }).filter((c) => !c.is_fallback && (c.name !== 'הוצאות מתוכננות' || c.id === selTop) && (!c.closed_at || c.id === selTop));
  let html = `<div class="chips">${tops.map((c) =>
    `<button class="chip ${c.id === selTop ? 'on' : ''}" data-tx="${txId}" data-cat="${c.id}"><span class="e">${esc(c.icon || '📁')}</span>${esc(c.name)}</button>`).join('')}
    <button class="chip ghost" data-newcat="1" data-txid="${txId}">＋ קטגוריה חדשה</button>
    <button class="chip ghost" data-tx="${txId}" data-exclude="1">🚫 לא לספור</button></div>`;
  const kids = selTop ? childrenOf(selTop) : [];
  if (kids.length) {
    html += `<div class="subchips"><div class="lbl">איזה תת־נושא?</div><div class="chips" style="margin-top:0">${kids.map((k) =>
      `<button class="chip ${k.id === selectedId ? 'on' : ''}" data-tx="${txId}" data-cat="${k.id}" data-final="1"><span class="e">${esc(k.icon || '•')}</span>${esc(k.name)}</button>`).join('')}
      <button class="chip ghost" data-tx="${txId}" data-cat="${selTop}" data-final="1">בלי תת־נושא</button>
      <button class="chip ghost" data-newsub="${selTop}" data-txid="${txId}">＋ תת־נושא חדש</button></div></div>`;
  }
  return html;
}

async function assign(txId, catId, { remember, exclude } = {}) {
  if (exclude) return api(`/api/transactions/${txId}/category`, { method: 'POST', body: { exclude: true } });
  return api(`/api/transactions/${txId}/category`, { method: 'POST', body: { categoryId: Number(catId), remember: remember ? 'merchant' : null } });
}

function bindChips(root, { onDone, rememberFn }) {
  root.querySelectorAll('[data-newcat]').forEach((b) => {
    b.onclick = () => {
      const txId = b.dataset.txid;
      const remember = rememberFn(txId);
      newCategorySheet({ intro: 'ההוצאה תסווג אליה מיד.', submit: 'הוספה וסיווג', onCreated: async (id, v) => {
        const a = await assign(txId, id, { remember });
        setTimeout(async () => {
          await (sheetBack || Promise.resolve());
          toast(`${v.icon} ${v.name}${a.remembered ? ' · נזכור לפעם הבאה' : ''}`);
          onDone(txId);
        }, 0);
      } });
    };
  });
  root.querySelectorAll('[data-newsub]').forEach((b) => {
    b.onclick = () => {
      const parentId = Number(b.dataset.newsub);
      const txId = b.dataset.txid;
      const remember = rememberFn(txId);
      let made = null;
      formSheet({ title: '＋ תת־נושא חדש', intro: `תחת „${categories.find((c) => c.id === parentId)?.name || ''}”. ההוצאה תסווג אליו מיד.`, fields: [
          { name: 'name', label: 'שם', placeholder: 'למשל: חוגים, ביטוחים', required: true },
          { name: 'icon', label: 'אייקון', type: 'emoji', value: '📌' }],
        submit: 'הוספה וסיווג',
        onSubmit: async (v) => {
          const r = await api('/api/categories', { method: 'POST', body: { name: v.name.trim(), icon: v.icon, parent_id: parentId } });
          await loadCategories();
          const id = r.id ?? categories.find((c) => c.name === v.name.trim() && c.parent_id === parentId)?.id;
          const a = await assign(txId, id, { remember });
          made = { icon: v.icon, name: v.name.trim(), remembered: a.remembered };
          setTimeout(async () => {
            await (sheetBack || Promise.resolve());
            toast(`${made.icon} ${made.name}${made.remembered ? ' · נזכור לפעם הבאה' : ''}`);
            onDone(txId);
          }, 0);
        } });
    };
  });
  root.querySelectorAll('.chip[data-tx]').forEach((b) => {
    b.onclick = async () => {
      const txId = b.dataset.tx;
      if (b.dataset.exclude) { await assign(txId, null, { exclude: true }); toast('🚫 לא ייספר בתקציב'); return onDone(txId); }
      const catId = Number(b.dataset.cat);
      const cat = categories.find((c) => c.id === catId);
      if (!b.dataset.final && childrenOf(catId).length) {
        // Categories with sub-sections (e.g. לקבועים): choose the sub-section first
        const holder = b.closest('[data-chips]');
        holder.innerHTML = chipsFor(txId, catId);
        return bindChips(holder, { onDone, rememberFn });
      }
      b.disabled = true;
      try {
        const r = await assign(txId, catId, { remember: rememberFn(txId) });
        toast(`${cat?.icon || '✅'} ${cat?.name || ''}${r.remembered ? ' · נזכור לפעם הבאה' : ''}`);
        onDone(txId);
      } catch (e) { toast(e.message); b.disabled = false; }
    };
  });
}

async function waitingList() {
  return (await api('/api/transactions?category=other&recent=1')).transactions;
}
async function countWaiting() {
  const [w, sg, dc] = await Promise.all([waitingList(), api('/api/planned-suggestions').catch(() => ({ suggestions: [] })),
    api('/api/dup-checks').catch(() => ({ checks: [] }))]);
  return w.length + sg.suggestions.length + dc.checks.length;
}
/** "The same purchase twice?" – a pending line next to a final one, or two final charges alike */
const dupQ = (d) => {
  const side = (x) => `<a href="#tx/${x.id}" class="dup-side"><b>${esc(x.description)}</b><small>${esc([dayLabel(x.txn_date), x.status === 'pending' ? 'ממתינה' : 'סופית', source(x)].join(' · '))}</small></a>`;
  return `<div class="card qcard dup-q" data-dq="${d.id}">
    <div class="top-row"><div class="t">${d.kind === 'double' ? '⚠️ ייתכן חיוב כפול' : '🔁 אותה קנייה פעמיים?'}</div><div class="amt num">${d.count > 2 ? `${d.count} × ` : ''}${ils(d.a.amount)}</div></div>
    <div class="dup-sides">${side(d.a)}${side(d.b)}</div>
    <div class="hint" style="margin:6px 0 8px">${d.kind === 'double' ? `${d.count > 2 ? `${d.count} חיובים סופיים` : 'שני חיובים סופיים'}, אותו כרטיס, אותו סכום ואותו בית עסק` : 'אישור שעוד ממתין, ולידו חיוב סופי באותו סכום – בשם אחר'}</div>
    <div class="chips">${d.kind === 'double'
      ? `<button class="chip" type="button" data-dans="different">✓ זה תקין</button><button class="chip" type="button" data-dans="double">⚠️ באמת כפול</button>`
      : `<button class="chip on" type="button" data-dans="same">✓ אותה קנייה</button><button class="chip" type="button" data-dans="different">שתי קניות</button>`}</div>
  </div>`;
};
function bindDupQ(root) {
  root.querySelectorAll('.dup-q [data-dans]').forEach((b) => {
    b.onclick = async () => {
      const card = b.closest('.dup-q');
      await api(`/api/dup-checks/${card.dataset.dq}`, { method: 'POST', body: { answer: b.dataset.dans } });
      toast({ same: '🔁 אוחד – נספר פעם אחת', different: '✓ נשאר כמו שהוא', double: '⚠️ סומן לבדיקה מול חברת האשראי' }[b.dataset.dans]);
      card.remove(); updateBadge();
      if (!document.querySelector('.qcard')) render();
    };
  });
}
const planQ = (sg) => `<div class="card qcard plan-q" data-pq="${sg.planned.id}-${sg.tx.id}">
    <div class="top-row"><a href="#tx/${sg.tx.id}" style="min-width:0"><div class="t">${esc(sg.tx.description)}</div>
      <div class="s">${esc([dayLabel(sg.tx.txn_date), source({ provider: sg.tx.provider, account_number: sg.tx.account_number })].join(' · '))}</div></a>
      <div class="amt num">${ils(sg.tx.amount)}</div></div>
    <div class="confirmrow"><span>🗓️ זו ההוצאה המתוכננת „${esc(sg.planned.name)}” (<span class="num">${ils(sg.planned.amount)}</span>)?</span>
      <button class="chip on" type="button" data-pyes="${sg.planned.id}" data-ptx="${sg.tx.id}">✓ כן</button>
      <button class="chip" type="button" data-pno="${sg.planned.id}" data-ptx="${sg.tx.id}">לא</button></div>
  </div>`;
function bindPlanQ(root) {
  const gone = (b) => { b.closest('.plan-q')?.remove(); updateBadge(); if (!document.querySelector('.qcard')) render(); };
  root.querySelectorAll('[data-pyes]').forEach((b) => {
    b.onclick = async () => {
      await api(`/api/planned/${b.dataset.pyes}/link`, { method: 'POST', body: { tx_id: Number(b.dataset.ptx) } });
      toast('🗓️ קושר להוצאה המתוכננת');
      document.getElementById(`q${b.dataset.ptx}`)?.remove(); // it no longer waits for a category
      root.querySelectorAll(`[data-ptx="${b.dataset.ptx}"]`).forEach((x) => x !== b && x.closest('.plan-q')?.remove());
      gone(b);
    };
  });
  root.querySelectorAll('[data-pno]').forEach((b) => {
    b.onclick = async () => { await api(`/api/planned/${b.dataset.pno}/reject`, { method: 'POST', body: { tx_id: Number(b.dataset.ptx) } }); gone(b); };
  });
}


async function screenClassify() {
  const [txs, { suggestions: plans }, { checks: dups }] = await Promise.all([waitingList(), api('/api/planned-suggestions').catch(() => ({ suggestions: [] })),
    api('/api/dup-checks').catch(() => ({ checks: [] }))]);
  const p2pIds = new Set(txs.filter((t) => /paybox|פייבוקס|(^|[^a-z])bit([^a-z]|$)|(^|\s)ביט(\s|$)/i.test(t.description)).map((t) => String(t.id)));
  const fixedItems = p2pIds.size ? (await api('/api/fixed').catch(() => ({ items: [] }))).items : [];
  if (!txs.length && (plans.length || dups.length)) {
    $app.innerHTML = `<div id="qlist">${dups.map(dupQ).join('')}${plans.map(planQ).join('')}</div>`;
    bindPlanQ($app); bindDupQ($app);
    return;
  }
  if (!txs.length) {
    $app.innerHTML = '<div class="empty"><span class="big">🎉</span>הכל מסווג!<br><span class="muted">כשתגיע הוצאה שלא זיהינו או שנספרה בבזבוזים, היא תופיע כאן לאישור</span></div>';
    return;
  }
  $app.innerHTML = `
    <div class="card toggle"><div class="txt">לזכור לפעם הבאה<small>הוצאות הבאות מאותו בית עסק יסווגו לבד</small></div>
      <label class="switch"><input type="checkbox" id="rememberAll" ${rememberDefault ? 'checked' : ''}><span></span></label></div>
    <div id="qlist">${dups.map(dupQ).join('')}${plans.map(planQ).join('')}${txs.map((t) => `
      <div class="card qcard" id="q${t.id}">
        <div class="top-row">
          <a href="#tx/${t.id}" style="min-width:0"><div class="t">${esc(txName(t))}</div>${origLine(t)}
            <div class="s">${esc([dayLabel(t.txn_date), source(t), t.memo].filter(Boolean).join(' · '))}</div></a>
          ${Number(t.budget_amount) < 0 ? `<div class="amt num" style="color:var(--green)">+${ils(t.budget_amount)}<small style="display:block;font-size:11px;font-weight:600;text-align:left">זיכוי</small></div>` : `<div class="amt num">${ils(t.budget_amount)}</div>`}
        </div>
        <button class="note-btn" type="button" data-note="${t.id}">${t.note ? `📝 ${esc(t.note)}` : '📝 להוסיף הערה – על מה זה היה?'}</button>
        ${!String(t.description || '').trim() ? `<div class="no-remember">🔕 ${t.status === 'pending'
          ? `אין שם בית עסק עדיין – בחרו קטגוריה בלי חשש. כשהחיוב הסופי יגיע מ־${esc(providerLabel(t.provider))} עם השם, הוא יחליף את השורה הזו וישמור את הקטגוריה שבחרתם. רק לא נזכור את זה לפעם הבאה.`
          : 'אין שם בית עסק – בחרו קטגוריה בלי חשש, רק לא נזכור את זה לפעם הבאה.'}</div>` : ''}
        ${t.to_confirm ? `<div class="confirmrow"><span>${esc(t.category_icon || '🛍️')} נספר ב„${esc(t.category_name)}” – נכון?</span>
          <button class="chip on" data-tx="${t.id}" data-cat="${t.category_id}" data-final="1">✓ כן</button></div>` : ''}
        ${p2pIds.has(String(t.id)) ? `<div class="fixrow" data-amount="${Math.round(t.budget_amount)}"><div class="lbl">📌 תשלום קבוע?</div>${fixChips(t, fixedItems)}</div>` : ''}
        <div data-chips>${chipsFor(t.id, null)}</div>
      </div>`).join('')}</div>`;
  document.getElementById('rememberAll').onchange = (e) => { rememberDefault = e.target.checked; };
  // PayBox / Bit (remembered by the memo, on the line itself) and lines with no shop name are never remembered from here
  const noName = new Set([...p2pIds, ...txs.filter((t) => !String(t.description || '').trim()).map((t) => String(t.id))]);
  bindChips($app, {
    rememberFn: (id) => rememberDefault && !noName.has(String(id)),
    onDone: removeCard,
  });
  bindFixChips($app, removeCard);
  bindPlanQ($app); bindDupQ($app);
  $app.querySelectorAll('[data-note]').forEach((b) => {
    b.onclick = () => {
      const t = txs.find((x) => String(x.id) === b.dataset.note);
      noteSheet(t, (note) => { b.textContent = note ? `📝 ${note}` : '📝 להוסיף הערה – על מה זה היה?'; });
    };
  });
  function removeCard(id) {
    {
      const el = document.getElementById(`q${id}`);
      el.style.transition = 'opacity .25s, transform .25s'; el.style.opacity = '0'; el.style.transform = 'scale(.97)';
      setTimeout(() => { el.remove(); if (!document.querySelector('.qcard')) render(); updateBadge(); }, 250);
    }
  }
}

// PayBox / Bit: link a transfer to a fixed payment (e.g. "לק או חוג") by hand
function fixChips(t, items) {
  const manual = items.filter((i) => !i.pattern || String(i.id) === String(t.fixed_item_id));
  return `<div class="chips fixchips">${manual.map((i) => `<button class="chip ${String(i.id) === String(t.fixed_item_id) ? 'on' : ''}" data-link="${t.id}" data-item="${i.id}" data-name="${esc(i.name)}">
      <span class="e">📌</span>${esc(i.name)}${i.expected ? ` <small class="muted">${ils(i.expected)}</small>` : ''}</button>`).join('')}
    <button class="chip ghost" data-link="${t.id}" data-item="new">＋ תשלום קבוע חדש</button>
    ${t.fixed_item_id ? `<button class="chip ghost" data-link="${t.id}" data-item="">✖ לא קבוע</button>` : ''}</div>`;
}
function bindFixChips(root, onDone) {
  root.querySelectorAll('[data-link]').forEach((b) => {
    b.onclick = async () => {
      const txId = b.dataset.link;
      if (b.dataset.item === 'new') {
        fixedItemSheet({ manual: true, tx: { id: txId, budget_amount: b.closest('[data-amount]')?.dataset.amount || '' }, onDone: () => onDone(txId) });
        return;
      } else {
        await api(`/api/transactions/${txId}/fixed`, { method: 'POST', body: { itemId: b.dataset.item || null } });
        toast(b.dataset.item ? `📌 ${b.dataset.name} – סומן כתשלום קבוע` : 'הוסר מהתשלומים הקבועים');
      }
      onDone(txId);
    };
  });
}

/** An installment deal: how much, how much is left, and what it costs in interest */
function dealCard(d) {
  const when = d.purchaseDate ? new Date(d.purchaseDate).toLocaleDateString('he-IL', { day: 'numeric', month: 'numeric', year: '2-digit' }) : null;
  const hasInterest = (d.interest || 0) > 0 || (d.interestTotal || 0) > 0;
  const row = (k, v, cls = '') => `<div class="brow ${cls}"><span>${k}</span><b class="num">${v}</b></div>`;
  return `<div class="card deal">
    <div class="sav-title">💳 עסקה בתשלומים${hasInterest ? ' <span class="pill" style="background:#fff1e0;color:#b45309">כולל ריבית</span>' : ''}</div>
    <div class="brow"><span>תשלום</span><b>${d.number} מתוך ${d.total}</b></div>
    ${d.amount ? row(`סכום העסקה${when ? ` <small class="muted">· ${when}</small>` : ''}`, ils(d.amount)) : ''}
    ${d.left !== null && d.left !== undefined ? row('נשאר לשלם', ils(d.left)) : ''}
    ${d.interest ? row('ריבית בתשלום הזה', `₪${Number(d.interest).toFixed(2)}`, 'warn') : ''}
    ${d.interestTotal ? row(`ריבית על כל העסקה <small class="muted">בערך · ${d.total} × ${ils(d.payment)} = ${ils(d.totalPaid)}</small>`, ils(d.interestTotal), 'warn') : ''}
    ${hasInterest && d.amount && d.interestTotal ? `<div class="muted" style="font-size:12px;line-height:1.5;padding:6px 4px 0">על עסקה של ${ils(d.amount)} תשלמו בערך ${ils(d.totalPaid)} – ${Math.round((d.interestTotal / d.amount) * 1000) / 10}% יותר. בעסקת „קרדיט” הריבית נוספת לכל תשלום; תשלומים רגילים (בלי ריבית) או חיוב רגיל זולים יותר.</div>` : ''}
  </div>`;
}

// ---------- bills from email (ועד, council, electricity) ----------
const ils2 = (x) => `${Number(x) < 0 ? '−' : ''}₪${Math.abs(Number(x)).toLocaleString('he-IL', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const billDate = (iso) => (iso ? new Date(`${String(iso).slice(0, 10)}T12:00:00Z`).toLocaleDateString('he-IL', { day: 'numeric', month: 'numeric', year: '2-digit' }) : '');
/** a bill's lines: what each part is for, with its amount */
function billLines(b) {
  if (b.format === 'payslip') return payslipLines(b);
  return `<div class="bill-lines">
    ${(b.items || []).map((i) => `<div class="bl"><span class="t">${esc(i.label)}${i.detail ? `<small>${esc(i.detail)}</small>` : ''}</span><b class="num ${Number(i.amount) < 0 ? 'pos' : ''}">${ils2(i.amount)}</b></div>`).join('')}
    ${b.total !== null && b.total !== undefined ? `<div class="bl total"><span class="t">סה״כ לחשבון</span><b class="num">${ils2(b.total)}</b></div>` : ''}
  </div>
  ${b.info?.water ? `<div class="hint">💧 ${esc(b.info.water)}</div>` : ''}
  ${b.info?.debt ? `<div class="hint" style="color:var(--red)">יתרת חוב: ${ils2(b.info.debt)}</div>` : ''}
  ${b.info?.partial || b.info?.unread ? '<div class="hint">⚠️ לא כל השורות נקראו מהקובץ – הסכומים המלאים בחשבון עצמו.</div>' : ''}`;
}
/** a payslip: what was paid, what was deducted, net – and the employer's deposits and days left */
function payslipLines(b) {
  const row = (i, cls = '') => `<div class="bl ${cls}"><span class="t">${esc(i.label)}</span><b class="num">${ils2(i.amount)}</b></div>`;
  const earn = (b.items || []).filter((i) => i.kind === 'earn');
  const ded = (b.items || []).filter((i) => i.kind === 'deduct');
  const dep = b.info?.employer_deposits || [];
  return `<div class="bill-lines">
    ${earn.map((i) => row(i)).join('')}
    ${b.info?.gross ? row({ label: 'ברוטו', amount: b.info.gross }, 'sub') : ''}
    ${ded.map((i) => row(i, 'ded')).join('')}
    ${b.total !== null && b.total !== undefined ? row({ label: 'נטו לתשלום', amount: b.total }, 'total') : ''}
  </div>
  ${dep.length ? `<div class="hint">🏦 המעסיק הפקיד בנוסף: ${dep.map((d) => `${esc(d.label)} ${ils2(d.amount)}`).join(' · ')}</div>` : ''}
  ${b.info?.days ? `<div class="hint">🏖️ ${esc(b.info.days)}</div>` : ''}
  ${b.info?.partial || b.info?.unread ? '<div class="hint">⚠️ לא כל השורות נקראו מהקובץ – הסכומים המלאים בתלוש עצמו.</div>' : ''}`;
}
/** under a charge: the bill it paid */
function billCard(b) {
  const part = b.payment_count > 1 && b.payment_index
    ? `<div class="hint" style="margin-top:8px">החיוב הזה הוא <b>תשלום ${b.payment_index} מתוך ${b.payment_count}</b> של החשבון (${ils2(b.this_amount)})</div>` : '';
  const slip = b.format === 'payslip';
  return `<div class="section-title">${slip ? '💼 תלוש השכר' : '📄 החשבון'}</div>
    <div class="card bill">
      <div class="bill-head"><span class="e">${esc(b.icon)}</span><span class="t"><b>${esc(b.source)}</b><small>${b.period ? `${slip ? 'לחודש' : 'לתקופה'} ${esc(b.period)} · ` : ''}התקבל ${billDate(b.received_at)}</small></span></div>
      ${billLines(b)}
      ${part}
      ${b.pages ? `<button class="btn ghost block" type="button" data-bill="${b.id}" style="margin-top:10px">👁️ ${slip ? 'לצפייה בתלוש' : 'לצפייה בחשבון'}</button>` : ''}
    </div>`;
}
/** the bill itself: its pages as pictures (a phone can't show a PDF inside the app), and the PDF to download */
async function billSheet(id) {
  const { bill: b } = await api(`/api/bills/${id}`);
  const pays = (b.payments || []).map((p, i) => `<div class="bl"><span class="t">${b.payments.length > 1 ? `תשלום ${i + 1} · ` : ''}${p.approx ? 'בערך ' : ''}${billDate(p.date)}${p.via ? `<small>${esc(p.via)}</small>` : ''}</span>
      ${p.tx_id ? `<a class="num" href="#tx/${p.tx_id}" data-close>${ils2(p.amount)} · ${p.income ? 'להפקדה' : 'לחיוב'} ‹</a>` : `<span class="num muted">${ils2(p.amount)} · ${p.income ? 'עוד לא נכנס' : 'עוד לא ירד'}</span>`}</div>`).join('');
  openSheet(`
    <h3>${esc(b.icon)} ${esc(b.source)}${b.period ? ` · ${esc(b.period)}` : ''}</h3>
    ${billLines(b)}
    ${pays ? `<div class="lbl" style="font-weight:700;margin-top:12px">תשלומים</div><div class="bill-lines">${pays}</div>` : ''}
    <div class="bill-pages">${Array.from({ length: b.pages || 0 }, (_, i) => `<img src="/api/bills/${b.id}/page/${i + 1}" alt="עמוד ${i + 1}" loading="lazy">`).join('')}</div>
    <a class="btn ghost block" href="/api/bills/${b.id}/pdf" target="_blank" rel="noopener">⬇️ פתיחת ה-PDF</a>
    <button class="btn ghost block" type="button" data-close>סגירה</button>`);
}
// the period switch of "מי הרוויח הכי הרבה" (month / 12 months / 3 / 5 years)
document.addEventListener('click', (e) => {
  const b = e.target.closest('.best-seg button');
  if (!b) return;
  const seg = b.parentElement;
  seg.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
  for (let el = seg.nextElementSibling; el && el.dataset.best; el = el.nextElementSibling) el.hidden = el.dataset.best !== b.dataset.k;
});
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-bill]');
  if (b) { e.preventDefault(); billSheet(b.dataset.bill).catch((err) => toast(err.message)); }
});

async function screenTx(id) {
  const [{ transaction: t, details, deal, canRemember, p2p, fixed, similar = [], plan, openPlans = [] }, { bills = [] }] = await Promise.all([
    api(`/api/transactions/${id}`), api(`/api/transactions/${id}/bills`).catch(() => ({ bills: [] }))]);
  const loanInfo = /הלו|רבית|ריבית/.test(t.description || '') ? (await api(`/api/transactions/${id}/loan`).catch(() => ({ loan: null }))).loan : null;
  if (loanInfo) loanInfo.this_id = t.id;
  const fixedItems = p2p ? (await api('/api/fixed').catch(() => ({ items: [] }))).items : [];
  const isCredit = Number(t.charged_amount) > 0 && (isBank(t.provider) || t.exclude_reason === 'income');
  const amt = isCredit ? -Number(t.charged_amount) : Number(t.budget_amount ?? 0);
  const reasons = { card_settlement: 'חיוב כרטיס מרוכז', income: 'הכנסה', loan_in: 'כסף של הלוואה שנכנס – חוב, לא הכנסה', internal_transfer: 'העברה בין החשבונות שלנו', user: 'סומן ידנית', cancelled: 'העסקה בוטלה – חברת האשראי כבר לא מציגה אותה' };
  const detailsHtml = details?.length ? `<details class="card details"><summary>פרטים נוספים מ${esc(providerLabel(t.provider))}</summary>
      <dl>${details.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl></details>` : '';
  $app.innerHTML = `
    <div class="month-pick"><button class="round-btn" id="back" aria-label="חזרה">→</button><h2>${isCredit ? 'פרטי הכנסה' : 'פרטי הוצאה'}</h2><span style="width:40px"></span></div>
    <div class="card detail">
      ${txTile(t)}
      <div class="desc">${esc(txName(t))}</div>
      ${t.display_name ? `<div class="muted" style="font-size:12.5px;margin-top:-4px">${esc(t.description)}</div>` : ''}
      <div class="amount num ${isCredit ? 'refund' : ''}" ${isCredit ? 'style="color:var(--green)"' : ''}>${t.excluded && !isCredit ? 'לא נספר' : (amt < 0 ? '+' : '') + ils(amt)}${t.is_estimate ? ' <span class="pill">משוער</span>' : ''}</div>
      <div class="info">
        ${dayLabel(t.txn_date)} · ${esc(source(t))}${t.status === 'pending' ? ' · ממתינה' : ''}
        ${t.installment_total ? ` · תשלום ${t.installment_number} מתוך ${t.installment_total}` : ''}
        ${t.memo ? `<br>${esc(t.memo)}` : ''}
        ${!t.excluded && t.category_name ? `<br>${esc(t.parent_name ? `${t.parent_name} · ${t.category_name}` : t.category_name)}${t.category_source === 'user' && t.categorized_by_name ? ` (סווג ע״י ${esc(t.categorized_by_name)})` : ''}${t.category_source === 'guess' ? '<br><span style="color:var(--amber)">🤖 בית עסק שעוד לא הכרנו – סווג לבזבוזים. אפשר לבחור קטגוריה למטה</span>' : ''}` : ''}
        ${t.budget_date && (!t.excluded || t.exclude_reason === 'income') ? `<br>נספר בחודש <b>${monthLabel(ilDate(t.budget_date).slice(0, 7))}</b>${t.status === 'pending' && monthMode === 'charge' && !isBank(t.provider) ? ' (צפי לפי מועד החיוב)' : ''}` : ''}
        ${t.exclude_reason === 'income' ? `<br>הכנסה: ${esc(t.income_name || 'הכנסות אחרות')}` : t.excluded ? `<br>לא נספר בתקציב: ${esc(reasons[t.exclude_reason] || t.exclude_reason)}` : ''}
      </div>
    </div>
    ${deal ? dealCard(deal) : ''}
    ${loanInfo ? loanCard(loanInfo) : ''}
    ${bills.map(billCard).join('')}
    <button class="card linkrow" type="button" id="noteBtn"><span class="ic">📝</span><span class="lr-t">${t.note ? `<b>${esc(t.note)}</b><small>הערה – לחיצה לעריכה</small>` : '<b>להוסיף הערה</b><small>על מה זה היה? תופיע ליד התשלום</small>'}</span><span class="chev">‹</span></button>
    ${!isCredit ? (fixed
      ? `<button class="card linkrow" type="button" id="openFixed"><span class="ic">📌</span><span class="lr-t"><b>תשלום קבוע: ${esc(fixed.name)}</b><small>סכום צפוי, יום בחודש, תת־נושא – לחיצה לעריכה</small></span><span class="chev">‹</span></button>`
      : !p2p ? `<button class="card linkrow" type="button" id="makeFixed"><span class="ic">📌</span><span class="lr-t"><b>להגדיר כתשלום קבוע</b><small>אם זה חיוב שחוזר כל חודש</small></span><span class="chev">‹</span></button>` : '') : ''}
    ${plan ? `<button class="card linkrow" type="button" id="openPlan"><span class="ic">🗓️</span><span class="lr-t"><b>הוצאה מתוכננת: ${esc(plan.name)}</b><small>תוכנן <span class="num">${ils(plan.amount)}</span> – לחיצה לפרטים</small></span><span class="chev">‹</span></button>`
      : openPlans.length ? `<div class="card" style="padding:10px 14px 12px"><div class="lbl" style="font-weight:700;margin-bottom:6px">🗓️ זו הוצאה שתכננתם?</div><div class="chips">${openPlans.map((x) => `<button class="chip" type="button" data-linkplan="${x.id}">${esc(x.name)} · <span class="num">${ils(x.amount)}</span></button>`).join('')}</div></div>` : ''}
    ${similar.length ? similarCard(t, similar, fixed) : ''}
    ${detailsHtml}
    ${isCredit ? await incomeChooser(t) : `
    ${p2p ? `<div class="section-title">📌 תשלום קבוע?</div>
    <div class="muted" style="margin:0 6px 8px;font-size:13px">למשל לק או חוג שמשלמים בפייבוקס – כך הוא ייכנס לתכנון החודשי.</div>
    <div class="card" style="padding:6px 14px 14px" data-amount="${Math.round(amt)}">${fixChips(t, fixedItems)}</div>` : ''}
    <div class="section-title">לאיזו קטגוריה?</div>
    ${canRemember ? `<div class="card toggle"><div class="txt">לזכור לפעם הבאה<small>${p2p ? `העברות עם ההערה „${esc(t.memo)}”` : `כל הוצאה ב„${esc(t.description)}”`}</small></div>
      <label class="switch"><input type="checkbox" id="remember" checked><span></span></label></div>`
      : (p2p ? '<div class="muted" style="margin:0 6px 10px;font-size:13px">פייבוקס/ביט מסווגים תמיד ידנית – רק ההעברה הזו.</div>' : '')}
    <div class="card" style="padding:6px 14px 14px" data-chips>${chipsFor(t.id, t.excluded ? null : t.category_id)}</div>`}`;
  document.getElementById('back').onclick = () => history.back();
  document.getElementById('noteBtn').onclick = () => noteSheet(t, () => render());
  document.getElementById('openFixed')?.addEventListener('click', async () => {
    const { items } = await api('/api/fixed');
    const item = items.find((x) => x.id === fixed.id);
    if (item) fixedItemSheet({ item, onDone: () => render() });
  });
  document.getElementById('makeFixed')?.addEventListener('click', () => fixedItemSheet({ tx: t, onDone: () => render() }));
  document.getElementById('openPlan')?.addEventListener('click', () => planItemSheet(plan.id, plan.month, () => render()));
  $app.querySelectorAll('[data-linkplan]').forEach((b) => {
    b.onclick = async () => { await api(`/api/planned/${b.dataset.linkplan}/link`, { method: 'POST', body: { tx_id: t.id } }); toast('🗓️ קושר להוצאה המתוכננת'); render(); };
  });
  $app.querySelector('#moreSimilar')?.addEventListener('click', (e) => { $app.querySelectorAll('.sim-row[hidden]').forEach((r) => { r.hidden = false; }); e.target.remove(); });
  const done = () => { history.length > 1 ? history.back() : (location.hash = '#home'); };
  if (isCredit) {
    $app.querySelectorAll('[data-src]').forEach((b) => {
      b.onclick = async () => {
        const remember = Boolean(document.getElementById('remember')?.checked);
        const body = b.dataset.src === 'not' ? { notIncome: true, remember } : { sourceId: b.dataset.src === 'other' ? null : Number(b.dataset.src), remember };
        await api(`/api/transactions/${t.id}/income`, { method: 'POST', body });
        toast(b.dataset.src === 'not' ? '🔁 לא נספר כהכנסה' : '💼 נשמר');
        done();
      };
    });
  } else {
    bindChips($app, { rememberFn: () => Boolean(document.getElementById('remember')?.checked), onDone: done });
    bindFixChips($app, () => render());
  }
}

/** Past charges like this one (same fixed payment, or same merchant name) */
function similarCard(t, list, fixed, { thisLabel = 'הפעם' } = {}) {
  const amts = list.map((x) => Math.abs(x.amount)).filter(Boolean);
  const avg = amts.length ? amts.reduce((a, x) => a + x, 0) / amts.length : 0;
  const cur = Math.abs(Number(t.budget_amount ?? -t.charged_amount));
  const diff = avg ? cur - avg : 0;
  const row = (x, i) => `<a class="sim-row" href="#tx/${x.id}" ${i >= 6 ? 'hidden' : ''}>
      <span class="d">${new Date(x.txn_date).toLocaleDateString('he-IL', { day: 'numeric', month: 'numeric', year: '2-digit', timeZone: 'Asia/Jerusalem' })}${x.status === 'pending' ? ' <span class="pill gray">ממתינה</span>' : ''}
        ${fixed && x.description !== t.description ? `<small>${esc(x.description)}</small>` : ''}</span>
      <b class="num">${ils(Math.abs(x.amount))}</b></a>`;
  return `<div class="section-title">🕘 חיובים דומים בעבר</div>
    <div class="card sim">
      <div class="sim-sum">${list.length} חיובים בשנה האחרונה · ממוצע <b class="num">${ils(avg)}</b>${Math.abs(diff) >= 1 ? ` · ${thisLabel} <b class="num" style="color:${diff > 0 ? 'var(--red)' : 'var(--green)'}">${diff > 0 ? '+' : '−'}${ils(diff)}</b>` : ` · ${thisLabel} כרגיל`}</div>
      ${list.map(row).join('')}
      ${list.length > 6 ? `<button class="btn ghost block" id="moreSimilar" type="button">עוד ${list.length - 6}</button>` : ''}
    </div>`;
}

/** A fixed payment that hasn't been charged yet – shown like an expense: details, category, past charges */
async function screenFixed(id) {
  const [{ items }, { charges }] = await Promise.all([api(`/api/fixed?month=${month}`), api(`/api/fixed-items/${id}/charges`)]);
  const it = items.find((x) => String(x.id) === String(id));
  if (!it) { $app.innerHTML = '<div class="card empty">התשלום לא נמצא</div>'; return; }
  const cat = categories.find((c) => c.id === it.category_id);
  const top = cat ? (cat.parent_id ? categories.find((c) => c.id === cat.parent_id) : cat) : null;
  const fixedTop = topLevel().find((c) => c.name === 'לקבועים');
  const amount = it.status === 'paid' ? it.paid : it.expected;
  const tops = topLevel().filter((c) => !c.is_fallback);
  const kids = fixedTop ? childrenOf(fixedTop.id) : [];
  $app.innerHTML = `
    <div class="month-pick"><button class="round-btn" id="back" aria-label="חזרה">→</button><h2>תשלום קבוע</h2><span style="width:40px"></span></div>
    <div class="card detail">
      <div class="tile" style="background:${tileColor(top?.id)}">${esc(cat?.icon || top?.icon || '📌')}</div>
      <div class="desc">${esc(it.name)}</div>
      <div class="amount num">${amount ? ils(amount) : '—'}${it.status !== 'paid' ? ' <span class="pill gray">צפוי</span>' : ''}</div>
      <div class="info">
        ${FI_ICON[it.status] || ''} ${fixedWhenText(it)}
        <br>${esc(top && cat && top.id !== cat.id ? `${top.name} · ${cat.name}` : cat?.name || '')}
        <br>נספר בחודש <b>${monthLabel(month)}</b>
      </div>
    </div>
    <button class="card linkrow" type="button" id="fxNote"><span class="ic">📝</span><span class="lr-t">${it.note ? `<b>${esc(it.note)}</b><small>הערה על התשלום – לחיצה לעריכה</small>` : '<b>להוסיף הערה</b><small>על התשלום עצמו – תופיע גם בכל החיובים שלו</small>'}</span><span class="chev">‹</span></button>
    <button class="card linkrow" type="button" id="fxSettings"><span class="ic">⚙️</span><span class="lr-t"><b>הגדרות התשלום</b><small>סכום צפוי, יום בחודש, איך מזהים את החיוב</small></span><span class="chev">‹</span></button>
    ${charges.length ? similarCard({ budget_amount: amount, description: it.name }, charges, { id: it.id, name: it.name }, { thisLabel: it.status === 'paid' ? 'הפעם' : 'הצפי' }) : '<div class="section-title">🕘 חיובים דומים בעבר</div><div class="card" style="padding:14px"><span class="muted">עוד לא נמצאו חיובים של התשלום הזה.</span></div>'}
    <div class="section-title">לאיזו קטגוריה?</div>
    <div class="card" style="padding:6px 14px 14px">
      <div class="chips">${tops.map((c) => `<button class="chip ${c.id === top?.id ? 'on' : ''}" data-ftop="${c.id}"><span class="e">${esc(c.icon || '📁')}</span>${esc(c.name)}</button>`).join('')}</div>
      ${top?.id === fixedTop?.id && kids.length ? `<div class="subchips"><div class="lbl">איזה תת־נושא?</div><div class="chips" style="margin-top:0">
        ${kids.map((k) => `<button class="chip ${k.id === cat?.id ? 'on' : ''}" data-fsub="${k.id}"><span class="e">${esc(k.icon || '•')}</span>${esc(k.name)}</button>`).join('')}
        <button class="chip ghost ${cat?.id === fixedTop.id ? 'on' : ''}" data-fsub="${fixedTop.id}">בלי תת־נושא</button>
        <button class="chip ghost" id="fxNewSub">＋ תת־נושא חדש</button></div></div>` : ''}
      <div class="hint" style="margin-top:10px">תת־נושא חל על התשלום, על החיובים שלו ועל הבאים. קטגוריה אחרת (לא „לקבועים”) – הוא כבר לא ייחשב תשלום קבוע.</div>
    </div>`;
  document.getElementById('back').onclick = () => history.back();
  document.getElementById('fxSettings').onclick = () => fixedItemSheet({ item: it, onDone: () => render() });
  document.getElementById('fxNote').onclick = () => fixedNoteSheet(it, () => render());
  $app.querySelector('#moreSimilar')?.addEventListener('click', (e) => { $app.querySelectorAll('.sim-row[hidden]').forEach((r) => { r.hidden = false; }); e.target.remove(); });
  const setSub = async (catId) => {
    await api(`/api/fixed-items/${it.id}`, { method: 'PUT', body: { category_id: catId } });
    await loadCategories();
    const c = categories.find((x) => x.id === Number(catId));
    toast(`${c?.icon || '📌'} ${c?.name || ''}`); render();
  };
  $app.querySelectorAll('[data-fsub]').forEach((b) => { b.onclick = () => setSub(Number(b.dataset.fsub)); });
  $app.querySelectorAll('[data-ftop]').forEach((b) => {
    b.onclick = async () => {
      const id2 = Number(b.dataset.ftop);
      if (id2 === fixedTop?.id) return setSub(fixedTop.id);
      const c = categories.find((x) => x.id === id2);
      if (!(await confirmSheet({ title: `להעביר ל„${c.name}”?`, text: `„${it.name}” כבר לא ייחשב תשלום קבוע. החיובים שלו, וכל חיוב הבא, ייספרו ב„${c.name}”.`, ok: 'העברה' }))) return;
      const r = await api(`/api/fixed-items/${it.id}/move`, { method: 'POST', body: { category_id: id2 } });
      toast(`${c.icon || '📁'} עבר ל${c.name}${r.moved ? ` · ${r.moved} חיובים` : ''}`);
      await (sheetBack || Promise.resolve());
      history.back();
    };
  });
  document.getElementById('fxNewSub')?.addEventListener('click', () => {
    formSheet({ title: '＋ תת־נושא חדש', intro: 'תחת „לקבועים”. התשלום יעבור אליו מיד.', fields: [
        { name: 'name', label: 'שם', placeholder: 'למשל: חוגים, ביטוחים', required: true },
        { name: 'icon', label: 'אייקון', type: 'emoji', value: '📌' }],
      submit: 'הוספה',
      onSubmit: async (v) => {
        const r = await api('/api/categories', { method: 'POST', body: { name: v.name.trim(), icon: v.icon, parent_id: fixedTop.id } });
        await loadCategories();
        const nid = r.id ?? categories.find((c) => c.name === v.name.trim() && c.parent_id === fixedTop.id)?.id;
        setTimeout(async () => { await (sheetBack || Promise.resolve()); setSub(nid); }, 0);
      } });
  });
}

async function incomeChooser(t) {
  const { sources } = await api('/api/income-sources');
  const who = (t.memo || '').match(/המבצע:\s*([^.]+)/)?.[1]?.trim();
  const cur = t.exclude_reason === 'income' ? (t.income_source_id ?? 'other') : 'not';
  return `<div class="section-title">איזו הכנסה זו?</div>
    <div class="card toggle"><div class="txt">לזכור לפעם הבאה<small>${who ? `כל מה שמגיע מ„${esc(who)}”` : `כל זיכוי „${esc(t.description)}”`}</small></div>
      <label class="switch"><input type="checkbox" id="remember" checked><span></span></label></div>
    <div class="card" style="padding:6px 14px 14px"><div class="chips">
      ${sources.map((s) => `<button class="chip ${cur === s.id ? 'on' : ''}" data-src="${s.id}"><span class="e">${esc(s.icon || '💰')}</span>${esc(s.name)}</button>`).join('')}
      <button class="chip ${cur === 'other' ? 'on' : ''}" data-src="other"><span class="e">➕</span>הכנסה אחרת</button>
      <button class="chip ghost ${cur === 'not' ? 'on' : ''}" data-src="not">🔁 לא הכנסה (כסף שלנו שעבר)</button>
    </div></div>`;
}

// ---------- settings ----------
const openSec = new Set(); // settings sections are closed by default
async function screenSettings(arg) {
  const [st, rules, inc, cfg, fx, us, wd, bk] = await Promise.all([api('/api/status'), api('/api/rules'), api('/api/income-sources'), api('/api/settings'), api('/api/fixed'), api('/api/users'),
    api('/api/widget-tokens').catch(() => ({ count: 0, apk: false })), api('/api/bank-accounts').catch(() => ({ accounts: [] }))]);
  const bl = await api('/api/bills').catch(() => ({ configured: false, bills: [] }));
  const biz = bk.accounts.filter((b) => b.business);
  const pushOn = await pushState();
  const tops = topLevel().filter((c) => !c.is_fallback);
  $app.innerHTML = `
    <div class="card set-sec ${openSec.has('push') ? 'open' : ''}" data-sec="push">
      <button class="set-head" type="button"><span class="t">🔔 התראות</span><small>${pushOn === 'on' ? 'פעילות' : 'כבויות'}</small><span class="chev">‹</span></button>
      <div class="set-body" ${openSec.has('push') ? '' : 'hidden'}>
    <div class="card form">
      <div>${pushOn === 'on' ? '✅ התראות פעילות במכשיר הזה' : pushOn === 'denied' ? '🚫 ההתראות חסומות בהגדרות של Chrome לאתר הזה' : pushOn === 'unsupported' ? 'המכשיר לא תומך בהתראות. באנדרואיד: Chrome ← ⋮ ← הוספה למסך הבית.' : 'ההתראות כבויות במכשיר הזה'}</div>
      ${pushOn === 'off' ? '<button class="btn brand block" id="enablePush">הפעלת התראות</button>' : ''}
      ${pushOn === 'on' ? '<button class="btn ghost block" id="testPush">🧪 שליחת התראה לדוגמה</button>' : ''}
    </div>
      </div>
    </div>
    <div class="card set-sec" data-sec="android">
      <button class="set-head" type="button"><span class="t">📱 אפליקציה לטלפון</span><small>${wd.count ? `${wd.count} מחוברים` : ''}</small><span class="chev">‹</span></button>
      <div class="set-body" hidden>
    <div class="card form">
      <div class="lbl" style="font-weight:700">1. התקנת האפליקציה (אנדרואיד)</div>
      <div class="hint">אותה אפליקציה בדיוק, עם אייקון משלה, בלי שורת כתובת – ועם ווידג׳ט למסך הבית.</div>
      ${wd.apk ? `<a class="btn brand block" href="/app.apk" download>⬇️ הורדת האפליקציה</a>
      <div class="hint">אחרי ההורדה: לפתוח את הקובץ ← לאשר „התקנה ממקור לא ידוע” לכרום. אם Play Protect שואל – „התקנה בכל זאת”. בפתיחה הראשונה מדביקים את הכתובת: <b dir="ltr">${esc(location.origin)}</b> <button class="btn ghost" type="button" id="copyOrigin" style="padding:4px 10px;font-size:13px">העתקה</button></div>`
        : '<div class="hint">⏳ קובץ ההתקנה עוד לא מוכן בשרת הזה.</div>'}
    </div>
    <div class="card form">
      <div class="lbl" style="font-weight:700">2. חיבור הווידג׳ט</div>
      <div class="hint">אחרי ההתקנה: לוחצים כאן מהטלפון, והאפליקציה תקבל קוד שמאפשר לווידג׳ט רק לקרוא את הסיכום (בלי לשנות כלום). אחר כך – לחיצה ארוכה על מסך הבית ← ווידג׳טים ← „התקציב שלנו”.</div>
      <button class="btn brand block" type="button" id="connectWidget">🧩 חיבור הווידג׳ט בטלפון הזה</button>
      ${wd.count ? `<button class="btn ghost block" type="button" id="revokeWidgets">ניתוק כל הווידג׳טים (${wd.count})</button>` : ''}
    </div>
      </div>
    </div>
    <div class="card set-sec ${openSec.has('mode') ? 'open' : ''}" data-sec="mode">
      <button class="set-head" type="button"><span class="t">📅 איך סופרים חודש</span><small>${cfg.month_mode === 'charge' ? 'לפי מועד החיוב' : 'לפי תאריך הרכישה'}</small><span class="chev">‹</span></button>
      <div class="set-body" ${openSec.has('mode') ? '' : 'hidden'}>
    <div class="card form">
      <div class="seg" style="margin:0">
        <button data-mode="charge" class="${cfg.month_mode === 'charge' ? 'on' : ''}">לפי מועד החיוב</button>
        <button data-mode="purchase" class="${cfg.month_mode === 'purchase' ? 'on' : ''}">לפי תאריך הרכישה</button>
      </div>
      <div class="muted" style="font-size:13px;line-height:1.6">${cfg.month_mode === 'charge'
        ? 'הוצאה בכרטיס נספרת בחודש שבו הכרטיס מחויב. עסקה ממתינה נספרת למועד החיוב הבא. הוצאות מהעו"ש נספרות ביום שירדו.'
        : 'כל הוצאה נספרת בחודש שבו נעשתה הקנייה (תשלומים – בחודש של כל תשלום).'}</div>
      ${cfg.month_mode === 'charge' && (cfg.billing || []).length ? `
      <div class="lbl" style="margin-top:14px;font-weight:700">יום החיוב של כל כרטיס</div>
      <div class="hint">זוהה אוטומטית לפי „תאריך החיוב” שחברת האשראי מדווחת על כל עסקה. לא נכון? לוחצים ומתקנים.</div>
      <div class="list" style="margin-top:6px">${cfg.billing.map((b) => `
        <button class="lrow billrow" type="button" data-key="${esc(b.key)}" data-day="${b.day}" data-auto="${b.auto_day ?? ''}" style="width:100%;text-align:start">
          <span class="n">💳 ${esc(providerLabel(b.provider))} ${esc(b.account)}
            <small class="muted" style="display:block;font-size:12px;font-weight:400">${b.manual !== null && b.manual !== undefined ? 'הוגדר ידנית'
              : b.auto_day === 0 ? `כל קנייה יורדת מהבנק כ־${Math.max(1, Math.round(b.gap_days))} ימים אחריה – נספרת ביום הקנייה`
              : `זוהה לפי ${b.hits} מתוך ${b.total} חיובים`}</small></span>
          <span class="num" style="font-weight:700">${b.day === 0 ? 'חיוב מיידי' : `ב־${b.day} לחודש`} ‹</span></button>`).join('')}</div>` : ''}
    </div>
      </div>
    </div>
    <div class="card set-sec ${openSec.has('budget') ? 'open' : ''}" data-sec="budget">
      <button class="set-head" type="button"><span class="t">💰 תקציב חודשי</span><small>${ils(tops.reduce((a, c) => a + (c.name === 'לקבועים' && fx.items.length ? fx.items.reduce((x, i) => x + (i.expected || 0), 0) : Number(c.monthly_budget || 0)), 0))} בחודש</small><span class="chev">‹</span></button>
      <div class="set-body" ${openSec.has('budget') ? '' : 'hidden'}>
    <div class="card list">${tops.map((c) => `
      ${c.project ? `
      <div class="lrow"><span class="n">${esc(c.icon || '')} ${esc(c.name)}<small class="muted" style="display:block;font-size:12px;font-weight:400">⏳ פרויקט – בלי תקציב חודשי${c.project_budget ? ` · ${ils(c.project_budget)} לכל הפרויקט` : ''}</small></span></div>` : c.name === 'לקבועים' && fx.items.length ? `
      <div class="lrow"><span class="n">${esc(c.icon || '')} ${esc(c.name)}<small class="muted" style="display:block;font-size:12px;font-weight:400">סכום התשלומים הקבועים (${fx.items.length})</small></span>
        <span class="num" style="font-weight:700">${ils(fx.items.reduce((a, i) => a + (i.expected || 0), 0))}</span></div>` : `
      <div class="lrow"><span class="n">${esc(c.icon || '')} ${esc(c.name)}</span>
        <input type="number" inputmode="numeric" min="0" step="any" data-budget="${c.id}" value="${c.monthly_budget ?? ''}" placeholder="—"></div>`}
      ${childrenOf(c.id).map((k) => `
      <div class="lrow child"><span class="n">${esc(k.icon || '•')} ${esc(k.name)}</span>
        <span style="display:flex;gap:6px;align-items:center">
          <input type="number" inputmode="numeric" min="0" step="any" data-budget="${k.id}" value="${k.monthly_budget ?? ''}" placeholder="—">
          <button class="icon-btn" data-delcat="${k.id}" aria-label="מחיקה">🗑</button></span></div>`).join('')}
      ${childrenOf(c.id).length ? `<div class="lrow child"><button class="btn ghost small" data-addsub="${c.id}">＋ תת־נושא ל${esc(c.name)}</button></div>` : ''}`).join('')}
    </div>
    <div class="actions">
      <button class="btn block" id="saveBudgets">שמירת תקציבים</button>
      <button class="btn ghost block" id="addCat">＋ קטגוריה חדשה</button>
    </div>
      </div>
    </div>
    <div class="card set-sec ${openSec.has('fixed') ? 'open' : ''}" data-sec="fixed">
      <button class="set-head" type="button"><span class="t">📋 תשלומים קבועים</span><small>${fx.items.length} · ${ils(fx.items.reduce((a, i) => a + (i.expected || 0), 0))} בחודש</small><span class="chev">‹</span></button>
      <div class="set-body" ${openSec.has('fixed') ? '' : 'hidden'}>
      <div class="fx-tools">
        <input type="search" id="fxSearch" placeholder="🔍 חיפוש תשלום" autocomplete="off">
        <button class="btn brand" id="addFixed" type="button">＋ חדש</button>
      </div>
      <div class="muted" style="font-size:12px;line-height:1.6;padding:2px 14px 6px">לוחצים על תשלום כדי לערוך. כל חודש בודקים: ✅ ירד · ⏳ עוד לא.</div>
      ${fixedGroups(fx.items) || '<div class="empty" style="padding:20px">עוד אין תשלומים קבועים.</div>'}
      <div class="empty" id="fxNone" hidden style="padding:18px">לא נמצא תשלום כזה. אפשר להוסיף אותו ב„＋ חדש”.</div>
      ${rules.rules.some((r) => isFixedRule(r) && !r.fixed_item) ? `
      <div class="sgroup-t" style="margin:18px 14px 4px">🔗 בתי עסק נוספים שנספרים בקבועים</div>
      <div class="muted" style="font-size:12px;padding:0 14px 4px">בלי סכום חודשי צפוי (למשל רישיון רכב פעם בשנה). לחיצה – לשנות או לשכוח.</div>
      ${ruleGroups(rules.rules.filter((r) => isFixedRule(r) && !r.fixed_item), { collapsed: false, cls: 'fx-extra' })}` : ''}
      <div class="actions">
        <button class="btn ghost block" id="detectFixed">🔍 חיפוש תשלומים חדשים בהיסטוריה</button>
      </div>
      </div>
    </div>
    <div class="card set-sec ${openSec.has('income') ? 'open' : ''}" data-sec="income">
      <button class="set-head" type="button"><span class="t">💼 הכנסות</span><small>צפוי ${inc.sources.some((x) => !x.expected_amount && x.estimate) ? '≈ ' : ''}${ils(inc.sources.reduce((a, x) => a + Number(x.expected_amount || x.estimate?.amount || 0), 0))}</small><span class="chev">‹</span></button>
      <div class="set-body" ${openSec.has('income') ? '' : 'hidden'}>
    <div class="muted" style="font-size:13px;line-height:1.5;padding:16px 16px 6px">כל הכנסה קבועה בשורה. לחיצה – עריכה: סכום, באיזה יום היא נכנסת ואיך מזהים אותה בבנק.</div>
    <div class="card list inc-list">${inc.sources.map((x) => {
      const day = x.expected_day || x.learned_day;
      return `<button class="inc-row" type="button" data-editsrc="${x.id}">
        <span class="tile">${esc(x.icon || '💰')}</span>
        <span class="n"><b>${esc(x.name)}</b>
          <small>${day ? `📅 נכנסת ב־${day} לחודש${x.expected_day ? '' : ' <span class="muted">(זוהה לבד)</span>'}` : '📅 יום כניסה לא ידוע'}${x.patterns ? ` · 🔎 ${esc(x.patterns.split('|').slice(0, 2).join(', '))}` : ' · <span style="color:var(--warn,#e08a12)">אין מילת זיהוי</span>'}</small></span>
        <span class="amt num">${x.expected_amount ? ils(x.expected_amount) : x.estimate ? `<span class="muted">≈ ${ils(x.estimate.amount)}</span><small class="muted" style="display:block;font-size:11px;font-weight:600">משוער</small>` : '—'}</span><span class="chev">‹</span>
      </button>`;
    }).join('')}
      <button class="inc-row add" type="button" id="addSrc"><span class="tile">＋</span><span class="n"><b>מקור הכנסה חדש</b></span></button>
    </div>
    <div class="card form" style="margin-top:12px">
      <div class="lbl" style="font-weight:700">📅 משכורת שנכנסת בסוף החודש</div>
      <div class="hint">משכורת שנכנסת ב־28.11 משלמת בפועל את דצמבר. מאיזה יום להעביר הכנסה לחודש הבא?</div>
      <select id="shiftDay" class="nice-select">
        <option value="0" ${!cfg.income_shift_day ? 'selected' : ''}>לא להעביר – כל הכנסה בחודש שבו נכנסה</option>
        ${[15, 18, 20, 22, 23, 24, 25, 26, 27, 28].map((d) => `<option value="${d}" ${cfg.income_shift_day === d ? 'selected' : ''}>מה־${d} בחודש ואילך ← לחודש הבא</option>`).join('')}
        ${cfg.income_shift_day && ![15, 18, 20, 22, 23, 24, 25, 26, 27, 28].includes(cfg.income_shift_day) ? `<option value="${cfg.income_shift_day}" selected>מה־${cfg.income_shift_day} בחודש ואילך ← לחודש הבא</option>` : ''}
      </select>
    </div>
      </div>
    </div>
    <div class="card set-sec ${openSec.has('users') ? 'open' : ''}" data-sec="users">
      <button class="set-head" type="button"><span class="t">👨‍👩‍👧 בני משפחה</span><small>${us.users.length}</small><span class="chev">‹</span></button>
      <div class="set-body" ${openSec.has('users') ? '' : 'hidden'}>
    <div class="card list">${us.users.map((u) => `
      <div class="lrow"><span class="n">${esc(u.name)}${String(u.id) === String(us.me) ? ' <small class="muted">(את/ה)</small>' : ''}</span></div>`).join('')}
    </div>
    <div class="muted" style="margin:0 6px 10px;font-size:13px">כל בן משפחה נכנס עם שם וסיסמה משלו, ורואה את אותם נתונים.</div>
    <div class="actions">
      <button class="btn ghost block" id="addUser">＋ בן משפחה</button>
      <button class="btn ghost block" id="myPassword">🔑 שינוי הסיסמה שלי</button>
    </div>
      </div>
    </div>
    <div class="card set-sec ${openSec.has('bills') ? 'open' : ''}" data-sec="bills">
      <button class="set-head" type="button"><span class="t">📄 חשבונות מהמייל</span><small>${bl.configured ? `${bl.bills.length} חשבונות` : 'לא מחובר'}</small><span class="chev">‹</span></button>
      <div class="set-body" ${openSec.has('bills') ? '' : 'hidden'}>
    <div class="card form">
      <div class="hint" style="font-size:14px;line-height:1.6">חשבונות שמגיעים במייל – הוועד המקומי (תקציבית), המועצה (שובר תקופתי) והחשמל של אמישראגז – נקראים לבד מ-Gmail. כל חשבון מופיע מתחת לחיוב ששילם אותו: ממה הוא מורכב, והקובץ עצמו. שובר של חודשיים מתחלק לשני החיובים החודשיים. גם תלושי שכר שמגיעים במייל (מיכפל) מופיעים מתחת להפקדת המשכורת.</div>
      ${bl.configured ? `
      <div>✅ מחובר ל-<b dir="ltr">${esc(bl.user)}</b></div>
      <div class="hint">${bl.last_fetch ? `נבדק לאחרונה ${new Date(bl.last_fetch).toLocaleString('he-IL', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jerusalem' })} · נבדק שוב בכל סנכרון` : '⏳ הבדיקה הראשונה רצה עכשיו – עוד רגע יופיעו כאן החשבונות'}</div>
      ${bl.error ? `<div class="error">${esc(bl.error.message)}</div>` : ''}
      <button class="btn brand block" type="button" id="billsFetch">🔄 לבדוק עכשיו</button>
      ${bl.from_env ? '' : '<button class="btn ghost block" type="button" id="billsOff">ניתוק</button>'}` : `
      <div class="hint">צריך <b>סיסמת אפליקציה</b> של Google (לא הסיסמה הרגילה): בחשבון Google ← אבטחה ← אימות דו-שלבי (חייב להיות פעיל) ← <a href="https://myaccount.google.com/apppasswords" target="_blank" rel="noopener">סיסמאות לאפליקציות</a> ← שם: „התקציב שלנו” ← יצירה. מעתיקים את 16 האותיות לכאן. הסיסמה נשמרת מוצפנת בשרת שלכם, והאפליקציה רק קוראת מיילים של החשבונות – לא שולחת ולא מוחקת.</div>
      <label>כתובת Gmail<input id="billsUser" type="text" inputmode="email" dir="ltr" placeholder="name@gmail.com" autocomplete="off"></label>
      <label>סיסמת אפליקציה<input id="billsPass" type="password" dir="ltr" placeholder="xxxx xxxx xxxx xxxx" autocomplete="new-password"></label>
      <div class="error" id="billsErr"></div>
      <button class="btn brand block" type="button" id="billsSave">חיבור</button>`}
    </div>
    ${bl.bills.length ? `<div class="card list">${bl.bills.map((b) => `
      <button class="lrow billrow" type="button" data-bill="${b.id}" style="width:100%;text-align:start">
        <span class="n">${esc(b.icon)} ${esc(b.source)}<small class="muted" style="display:block;font-size:12px;font-weight:400">${b.period ? `${esc(b.period)} · ` : ''}${b.payments.length && b.payments.every((p) => p.tx_id) ? (b.format === 'payslip' ? '✓ מקושר להפקדה' : '✓ מקושר לחיוב') : b.payments.some((p) => p.tx_id) ? `מקושר ${b.payments.filter((p) => p.tx_id).length} מתוך ${b.payments.length}` : 'עוד לא נמצא החיוב'}</small></span>
        <span class="num" style="font-weight:700">${b.total !== null ? ils2(b.total) : '—'} ‹</span></button>`).join('')}</div>` : ''}
      </div>
    </div>
    <div class="card set-sec ${openSec.has('rules') ? 'open' : ''}" data-sec="rules">
      <button class="set-head" type="button"><span class="t">🧠 בתי עסק שלימדתם</span><small>${rules.rules.filter((r) => !isFixedRule(r)).length}</small><span class="chev">‹</span></button>
      <div class="set-body" ${openSec.has('rules') ? '' : 'hidden'}>
    <div class="muted" style="font-size:13px;line-height:1.6;padding:8px 14px 0">בתי עסק שלימדתם את האפליקציה לסווג (בבחירת קטגוריה עם „לזכור”). בית עסק שלא מופיע כאן נספר לבד ב„בזבוזים משתנים”.</div>
    ${rules.rules.length ? `<div class="fx-tools"><input type="search" id="ruleSearch" placeholder="🔍 חיפוש בית עסק" autocomplete="off"></div>` : ''}
    ${ruleGroups(rules.rules.filter((r) => !isFixedRule(r)), { collapsed: true }) || '<div class="empty" style="padding:22px">עוד אין. כשבוחרים קטגוריה עם „לזכור”, בית העסק יופיע כאן.</div>'}
    <div class="empty" id="ruleNone" hidden style="padding:18px">לא נמצא בית עסק כזה</div>
      </div>
    </div>

    <div class="actions"><button class="btn ghost block" id="logout">יציאה (${esc(me.name)})</button>
      ${serverVersion ? `<div class="ver muted">גרסה ${esc(serverVersion.commit || serverVersion.build.slice(0, 7))} · עודכנה ${new Date(serverVersion.updated_at).toLocaleString('he-IL', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jerusalem' })}</div>` : ''}</div>`;

  // Settings = a menu (grouped like a phone's settings screen); each item opens its own page
  const secValue = (k) => ($app.querySelector(`.set-sec[data-sec="${k}"] .set-head small`)?.textContent || '').replace(/ בחודש$/, '').replace(/^צפוי /, '').replace('לפי תאריך הרכישה', 'לפי רכישה').replace('לפי מועד החיוב', 'לפי חיוב');
  const syncOk = st.providers.every((p) => p.success);
  const row = (href, icon, color, title, sub, value, warn = false) => `
    <a class="srow" href="${href}"><span class="ic" style="background:${color}">${icon}</span>
      <span class="stx"><b>${title}</b><small>${sub}</small></span>
      <span class="val ${warn ? 'bad' : ''}">${esc(value)}</span><span class="chev">‹</span></a>`;
  const menu = `
    <div class="profile card"><span class="av">${esc((me.name || '?').slice(0, 1))}</span>
      <span class="stx"><b>${esc(me.name)}</b><small>${us.users.length > 1 ? `${us.users.length} בני משפחה רואים את אותו תקציב` : 'רק את/ה מחובר/ת כרגע'}</small></span></div>
    <div class="sgroup-t">💸 התקציב וההוצאות</div>
    <div class="sgroup card">
      ${row('#settings/budget', '💰', '#fff4dc', 'תקציב חודשי', 'כמה מותר בכל קטגוריה', secValue('budget'))}
      ${row('#settings/fixed', '📋', '#e6f6ee', 'תשלומים קבועים', 'משכנתא, חשבונות, מנויים', secValue('fixed'))}
      ${row('#settings/income', '💼', '#eaf0ff', 'הכנסות', 'משכורות וקצבאות', secValue('income'))}
      ${row('#settings/rules', '🧠', '#fde8f1', 'בתי עסק שלימדתם', 'איזה בית עסק נספר באיזו קטגוריה', secValue('rules'))}
      ${row('#settings/mode', '📅', '#eef1fb', 'איך סופרים חודש', 'מתי הוצאה נספרת', secValue('mode'))}
      ${row('#settings/bills', '📄', '#eef6ff', 'חשבונות מהמייל', 'ועד, מועצה, חשמל ותלושי שכר', secValue('bills'))}
      ${biz.length ? row('#business', '💼', '#e9f1ff', bizTitle(), 'החשבון העסקי – מחוץ לתקציב', biz.some((b) => b.balance != null) ? ils(biz.reduce((a, b) => a + (b.balance || 0), 0)) : '') : ''}
    </div>
    <div class="sgroup-t">⚙️ האפליקציה</div>
    <div class="sgroup card">
      ${row('#accounts', '🏦', '#e7f3ff', 'בנק, אשראי וסנכרון', 'חשבונות מחוברים', syncOk ? '✓ תקין' : '✗ בעיה', !syncOk)}
      ${row('#settings/push', '🔔', '#fff0e0', 'התראות', 'הודעה על כל הוצאה חדשה', secValue('push'))}
      ${row('#settings/users', '👨‍👩‍👧', '#f1ebff', 'בני משפחה', 'מי נכנס לאפליקציה וסיסמאות', secValue('users'))}
      ${row('#settings/android', '📱', '#e3f6ef', 'אפליקציה לטלפון', 'אייקון משלה וווידג׳ט למסך הבית', secValue('android'))}
    </div>`;
  const secs = [...$app.querySelectorAll('.set-sec')];
  const logout = document.getElementById('logout').closest('.actions');
  if (!arg) {
    secs.forEach((x) => { x.hidden = true; });
    $app.insertAdjacentHTML('afterbegin', menu);
    logout.classList.add('logout');
  } else {
    const sec = secs.find((x) => x.dataset.sec === arg);
    if (!sec) { location.hash = '#settings'; return; }
    secs.forEach((x) => { x.hidden = x !== sec; });
    logout.hidden = true;
    const title = sec.querySelector('.set-head .t').textContent;
    sec.querySelector('.set-head').remove();
    sec.querySelector('.set-body').hidden = false;
    sec.classList.add('page');
    $app.insertAdjacentHTML('afterbegin', `<div class="month-pick"><button class="round-btn" id="setBack" aria-label="חזרה">→</button><h2>${esc(title)}</h2><span style="width:40px"></span></div>`);
    document.getElementById('setBack').onclick = () => (history.length > 1 ? history.back() : (location.hash = '#settings'));
  }
  document.getElementById('enablePush')?.addEventListener('click', async () => { await enablePush(); render(); });
  document.getElementById('billsSave')?.addEventListener('click', async (e) => {
    e.target.disabled = true;
    try {
      await api('/api/bills/settings', { method: 'PUT', body: { user: document.getElementById('billsUser').value, pass: document.getElementById('billsPass').value } });
      toast('📄 מחובר – מחפש חשבונות…'); render();
    } catch (err) { document.getElementById('billsErr').textContent = err.message; e.target.disabled = false; }
  });
  document.getElementById('billsFetch')?.addEventListener('click', async (e) => {
    e.target.disabled = true; e.target.textContent = '🔄 בודק…';
    try {
      const r = await api('/api/bills/fetch', { method: 'POST' });
      toast(r.running ? '⏳ עדיין בודק – אפשר לחזור לכאן עוד מעט' : r.added ? `📄 ${r.added} חשבונות חדשים` : 'אין חשבונות חדשים');
    } catch (err) { toast(err.message); }
    render();
  });
  document.getElementById('billsOff')?.addEventListener('click', async () => {
    if (!(await confirmSheet({ title: 'לנתק את Gmail?', text: 'חשבונות חדשים כבר לא ייקראו. החשבונות שכבר נשמרו נשארים.', ok: 'ניתוק', danger: true }))) return;
    await api('/api/bills/settings', { method: 'DELETE' }); toast('נותק'); render();
  });
  document.querySelectorAll('.billrow[data-key]').forEach((btn) => btn.addEventListener('click', () => {
    const auto = btn.dataset.auto;
    formSheet({ title: 'יום החיוב של הכרטיס', intro: `${btn.querySelector('.n').firstChild.textContent.trim()}${auto !== '' ? ` · זוהה אוטומטית: ${auto === '0' ? 'חיוב מיידי' : `ב־${auto}`}` : ''}`,
      fields: [{ name: 'day', label: 'מתי הכרטיס יורד מהבנק?', type: 'select', value: btn.dataset.day,
        options: [{ value: 0, label: 'חיוב מיידי – כל קנייה בנפרד (דביט)' }, ...Array.from({ length: 31 }, (_, i) => ({ value: i + 1, label: `פעם בחודש – ב־${i + 1} לחודש` }))] }],
      submit: 'שמירה',
      extra: btn.querySelector('small').textContent.trim().startsWith('הוגדר ידנית') ? { label: 'חזרה לזיהוי האוטומטי', onClick: async () => { await api('/api/settings', { method: 'PUT', body: { billing_day: { key: btn.dataset.key, day: null } } }); toast('חזר לזיהוי האוטומטי'); render(); } } : null,
      onSubmit: async (v) => {
        await api('/api/settings', { method: 'PUT', body: { billing_day: { key: btn.dataset.key, day: Number(v.day) } } });
        toast(Number(v.day) === 0 ? 'נשמר – חיוב מיידי' : `נשמר – ב־${v.day} לחודש`); setTimeout(render, 0);
      } });
  }));
  document.getElementById('copyOrigin')?.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(location.origin); toast('📋 הכתובת הועתקה'); } catch { toast(location.origin); }
  });
  document.getElementById('connectWidget')?.addEventListener('click', async () => {
    const { token } = await api('/api/widget-tokens', { method: 'POST' });
    const q = `server=${encodeURIComponent(location.origin)}&token=${encodeURIComponent(token)}`;
    const back = encodeURIComponent(`${location.origin}/#settings/android`);
    toast('פותח את האפליקציה…');
    location.href = `intent://connect?${q}#Intent;scheme=familybudget;package=${wd.package || 'com.familybudget.app'};S.browser_fallback_url=${back};end`;
  });
  document.getElementById('revokeWidgets')?.addEventListener('click', async () => {
    if (!(await confirmSheet({ title: 'לנתק את כל הווידג׳טים?', text: 'הווידג׳טים יפסיקו להתעדכן עד שתחברו אותם מחדש.', ok: 'ניתוק', danger: true }))) return;
    await api('/api/widget-tokens', { method: 'DELETE' }); toast('נותקו'); render();
  });
  document.getElementById('testPush')?.addEventListener('click', async () => {
    const r = await api('/api/push/test', { method: 'POST' }); toast(`🧪 נשלחה התראה לדוגמה ל־${r.sent} מכשירים`);
  });
  document.getElementById('saveBudgets').onclick = async () => {
    for (const inp of $app.querySelectorAll('[data-budget]')) {
      const c = categories.find((x) => String(x.id) === inp.dataset.budget);
      const v = inp.value === '' ? null : Number(inp.value);
      if ((c?.monthly_budget ?? null) !== v) await api(`/api/categories/${inp.dataset.budget}`, { method: 'PUT', body: { monthly_budget: v } });
    }
    await loadCategories(); toast('✅ התקציבים נשמרו');
  };
  $app.querySelectorAll('[data-addsub]').forEach((b) => {
    b.onclick = async () => {
      formSheet({ title: '＋ תת־נושא חדש', fields: [
          { name: 'name', label: 'שם', placeholder: 'למשל: חוגים, ביטוחים', required: true },
          { name: 'icon', label: 'אייקון', type: 'emoji', value: '📌' }],
        submit: 'הוספה',
        onSubmit: async (v) => { await api('/api/categories', { method: 'POST', body: { name: v.name, icon: v.icon, parent_id: Number(b.dataset.addsub) } }); await loadCategories(); render(); } });
    };
  });
  $app.querySelectorAll('[data-mode]').forEach((b) => {
    b.onclick = async () => {
      if (b.dataset.mode === cfg.month_mode) return;
      b.disabled = true;
      await api('/api/settings', { method: 'PUT', body: { month_mode: b.dataset.mode } });
      await loadSettings(); month = openM;
      toast(b.dataset.mode === 'charge' ? '📅 חודש לפי מועד החיוב' : '📅 חודש לפי תאריך הרכישה');
      render();
    };
  });
  document.getElementById('addFixed').onclick = () => fixedItemSheet({ onDone: render });
  $app.querySelectorAll('[data-editfix]').forEach((b) => {
    b.onclick = () => fixedItemSheet({ item: fx.items.find((i) => String(i.id) === b.dataset.editfix), onDone: render });
  });
  const fxSearch = document.getElementById('fxSearch');
  fxSearch.oninput = () => {
    const q = fxSearch.value.trim().toLowerCase();
    let any = false;
    $app.querySelectorAll('.fx-group').forEach((g) => {
      let shown = 0;
      g.querySelectorAll('.fx-row').forEach((r) => { const hit = !q || r.dataset.q.includes(q); r.hidden = !hit; if (hit) shown++; });
      g.hidden = !shown; if (shown) any = true;
    });
    document.getElementById('fxNone').hidden = any || !q;
  };
  document.getElementById('detectFixed').onclick = async () => {
    const r = await api('/api/fixed-items/detect', { method: 'POST' });
    toast(r.added ? `נוספו ${r.added} תשלומים` : 'לא נמצאו תשלומים חדשים'); render();
  };
  $app.querySelectorAll('[data-delfix]').forEach((b) => {
    b.onclick = async () => {
      if (!(await confirmSheet({ title: 'להסיר את התשלום הקבוע?', text: 'הוא לא יתווסף שוב לבד. החיובים עצמם נשארים.', ok: 'הסרה', danger: true }))) return;
      await api(`/api/fixed-items/${b.dataset.delfix}`, { method: 'DELETE' }); render();
    };
  });
  const incomeSheet = (src = null) => {
    const learned = src?.learned_day;
    formSheet({ title: src ? `${src.icon || '💰'} ${src.name}` : '💼 מקור הכנסה חדש',
      fields: [
        { name: 'name', label: 'שם', value: src?.name || '', placeholder: 'למשל: משכורת דנה, עבודה צדדית', required: true },
        { name: 'expected', label: 'כמה נכנס בחודש (בערך)', type: 'number', value: src?.expected_amount ?? '',
          placeholder: src?.estimate ? `≈ ${ils(src.estimate.amount)} – משוער` : '₪',
          hint: src?.estimate ? `ריק = הערכה לבד לפי ${src.estimate.months.length > 1 ? `ממוצע ${src.estimate.months.length} החודשים האחרונים` : 'החודש האחרון'} (${src.estimate.months.map((m) => ils(m.amount)).join(', ')}).` : 'אם לא יודעים – אפשר להשאיר ריק, וכשיהיו חודשים קודמים המערכת תעריך לבד.',
          action: src?.estimate && !src.expected_amount ? { label: `להשתמש ב־${ils(src.estimate.amount)}`, value: src.estimate.amount } : null },
        { name: 'day', label: 'באיזה יום בחודש היא נכנסת?', type: 'select', value: src?.expected_day ?? '',
          options: [{ value: '', label: learned ? `לזהות לבד (עכשיו: ב־${learned})` : 'לזהות לבד מהחודשים הקודמים' },
            ...Array.from({ length: 31 }, (_, i) => ({ value: i + 1, label: `ב־${i + 1} לחודש` }))],
          hint: 'משמש לצפי: עד היום הזה ההכנסה מוצגת כ„צפויה”.' },
        { name: 'patterns', label: 'איך מזהים אותה בבנק', value: src?.patterns || '', placeholder: 'למשל: שם המעסיק',
          hint: 'מילה שמופיעה בשורת הזיכוי בעו"ש. כמה אפשרויות – עם | ביניהן.' },
        { name: 'icon', label: 'אייקון', type: 'emoji', value: src?.icon || '💼' }],
      submit: src ? 'שמירה' : 'הוספה',
      extra: src ? { label: '🗑 מחיקת מקור ההכנסה', onClick: async () => {
        if (!(await confirmSheet({ title: 'למחוק את מקור ההכנסה?', text: 'הזיכויים שלו יעברו ל„הכנסות אחרות”.', ok: 'מחיקה', danger: true }))) return;
        await api(`/api/income-sources/${src.id}`, { method: 'DELETE' }); toast('נמחק'); render();
      } } : null,
      onSubmit: async (v) => {
        const body = { name: v.name.trim(), icon: v.icon, expected_amount: v.expected === '' ? null : Number(v.expected), patterns: v.patterns.trim(),
          expected_day: v.day === '' ? null : Number(v.day) };
        if (src) await api(`/api/income-sources/${src.id}`, { method: 'PUT', body });
        else await api('/api/income-sources', { method: 'POST', body });
        toast('✅ נשמר'); setTimeout(render, 0);
      } });
  };
  document.getElementById('addSrc').onclick = () => incomeSheet();
  $app.querySelectorAll('[data-editsrc]').forEach((b) => {
    b.onclick = () => incomeSheet(inc.sources.find((x) => String(x.id) === b.dataset.editsrc));
  });
  document.getElementById('shiftDay').onchange = async (e) => {
    await api('/api/settings', { method: 'PUT', body: { income_shift_day: Number(e.target.value) } });
    toast('✅ נשמר');
  };
  document.getElementById('addCat').onclick = () => newCategorySheet({ onCreated: () => setTimeout(render, 0) });
  $app.querySelectorAll('[data-delcat]').forEach((b) => {
    b.onclick = async () => {
      deleteCategorySheet(b.dataset.delcat, () => render());
    };
  });
  document.getElementById('addUser').onclick = async () => {
    formSheet({ title: '👨‍👩‍👧 בן משפחה חדש', intro: 'כל אחד נכנס עם שם וסיסמה משלו, ורואה את אותם נתונים.', fields: [
        { name: 'name', label: 'שם', required: true },
        { name: 'password', label: 'סיסמה (8 תווים לפחות)', type: 'password', required: true }],
      submit: 'הוספה',
      onSubmit: async (v) => { await api('/api/users', { method: 'POST', body: v }); toast(`✅ ${v.name} יכול/ה להיכנס עכשיו`); render(); } });
  };
  document.getElementById('myPassword').onclick = async () => {
    formSheet({ title: '🔑 סיסמה חדשה', fields: [{ name: 'password', label: 'סיסמה חדשה (8 תווים לפחות)', type: 'password', required: true }],
      onSubmit: async (v) => { await api('/api/users', { method: 'POST', body: { name: me.name, password: v.password } }); toast('🔑 הסיסמה עודכנה'); } });
  };
  $app.querySelectorAll('[data-rule]').forEach((b) => {
    b.onclick = () => ruleSheet(rules.rules.find((x) => String(x.id) === b.dataset.rule));
  });
  $app.querySelectorAll('[data-fold]').forEach((h) => { h.onclick = () => h.closest('.fx-group').classList.toggle('shut'); });
  const ruleSearch = document.getElementById('ruleSearch');
  if (ruleSearch) ruleSearch.oninput = () => {
    const q = ruleSearch.value.trim().toLowerCase();
    let any = false;
    $app.querySelectorAll('.rule-group').forEach((g) => {
      g.classList.toggle('shut', !q);
      let shown = 0;
      g.querySelectorAll('.fx-row').forEach((r) => { const hit = !q || r.dataset.q.includes(q); r.hidden = !hit; if (hit) shown++; });
      g.hidden = !shown; if (shown) any = true;
    });
    document.getElementById('ruleNone').hidden = any || !q;
  };
  document.getElementById('logout').onclick = async () => { await api('/api/logout', { method: 'POST' }); me = null; showLogin(); };
}

function syncErrorText(p) {
  const msg = p.error_message || '';
  if (/pair\.js|SMS/i.test(msg)) return 'הבנק מבקש שוב קוד SMS – הגדרות ← 🏦 בנק ואשראי ← 📱 חיבור';
  if (p.error_type === 'INVALID_PASSWORD') return 'שם המשתמש או הסיסמה שגויים – מעדכנים בעיפרון ✏️ ליד החשבון ולוחצים לנסות שוב';
  if (p.error_type === 'CHANGE_PASSWORD') return 'האתר מבקש להחליף סיסמה – מחליפים באתר, ואז מעדכנים בעיפרון ✏️ ליד החשבון';
  if (p.error_type === 'ACCOUNT_BLOCKED') return 'החשבון חסום באתר – צריך לפתוח אותו באתר';
  if (/timeout/i.test(`${p.error_type} ${msg}`)) return 'האתר לא ענה בזמן (קורה מדי פעם). ננסה שוב בסנכרון הבא';
  if (/ERR_|net::|ENOTFOUND|ECONN/i.test(msg)) return 'אין חיבור לאתר כרגע. ננסה שוב בסנכרון הבא';
  return `${p.error_type || 'שגיאה'} ${msg.slice(0, 140)}`;
}

// ---------- push ----------
async function pushState() {
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return 'unsupported';
  if (Notification.permission === 'denied') return 'denied';
  const reg = await navigator.serviceWorker.ready;
  const sub = await reg.pushManager.getSubscription();
  return sub && Notification.permission === 'granted' ? 'on' : 'off';
}
function b64ToUint8(b64) {
  const pad = '='.repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
}
async function enablePush() {
  try {
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') { toast('לא אושרו התראות'); return; }
    const reg = await navigator.serviceWorker.ready;
    const { key } = await api('/api/push/key');
    let sub = await reg.pushManager.getSubscription();
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToUint8(key) });
    await api('/api/push/subscribe', { method: 'POST', body: sub.toJSON() });
    toast('🔔 ההתראות הופעלו');
  } catch (e) { toast(`לא הצלחנו להפעיל התראות: ${e.message}`); }
}

// ---------- routing ----------
let fixedOrderManual = false;
async function loadCategories() {
  const [r, ln, mg] = await Promise.all([api('/api/categories'), api('/api/loans').catch(() => null), api('/api/mortgage').catch(() => null)]);
  MORT = mg?.data || null;
  categories = r.categories; fixedOrderManual = Boolean(r.fixed_order_manual);
  if (ln) LOANS = new Map(ln.loans.map((l) => [l.sn, l]));
  await loadAcctNames();
}
async function loadAcctNames() {
  const bk = await api('/api/bank-accounts').catch(() => null);
  if (bk) { ACCT_NAMES = Object.fromEntries(bk.accounts.filter((a) => a.name).map((a) => [a.key, a.name])); BIZ_NAME = bk.business_name || null; }
}
async function loadSettings() {
  const c = await api('/api/settings');
  monthMode = c.month_mode; openM = c.open_month;
  return c;
}

async function updateBadge() {
  try {
    const n = await countWaiting();
    $badge.hidden = !n; $badge.textContent = n;
  } catch { /* ignore */ }
}

const providerName = (id, label) => label || providerLabel(id);

async function updateSyncChip() {
  try {
    const st = await api('/api/status');
    const real = st.providers.filter((p) => p.error_type !== 'INTERRUPTED');
    // Warn only when it matters: something to do (SMS/password) or no success for 12+ hours.
    const stale = (p) => !p.last_ok_at || Date.now() - new Date(p.last_ok_at).getTime() > 12 * 3600e3;
    const actionable = (p) => /pair\.js|SMS/i.test(p.error_message || '') || ['INVALID_PASSWORD', 'CHANGE_PASSWORD', 'ACCOUNT_BLOCKED'].includes(p.error_type);
    const failed = real.filter((p) => !p.success && (actionable(p) || stale(p)));
    const last = real.filter((p) => p.success).map((p) => new Date(p.started_at)).sort((a, b) => b - a)[0];
    $sync.hidden = !(failed.length || last || st.running);
    $sync.textContent = st.running ? '🔄 מסנכרן…'
      : failed.length ? `⚠️ ${failed.map((p) => providerName(p.provider, p.label)).join(', ')} לא סונכרן`
      : last ? `🔄 ${last.toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jerusalem' })}` : '';
    $sync.onclick = () => { location.hash = '#accounts'; };
  } catch { /* ignore */ }
}

const TABS = { savings: 'savings', compare: 'savings', accounts: 'settings', search: 'transactions', home: 'home', month: 'home', cat: 'home', transactions: 'transactions', classify: 'classify', other: 'classify', settings: 'settings', status: 'settings' };
// Going back returns to the same place on the page (each history entry remembers its scroll)
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
let navIdx = 0;
const scrollMem = {};
const entryKey = () => `${history.state?.idx ?? 0}|${location.hash}`;
let curEntry = null;
let scrollTimer = null;
window.addEventListener('scroll', () => {
  clearTimeout(scrollTimer);
  scrollTimer = setTimeout(() => { if (curEntry) scrollMem[curEntry] = window.scrollY; }, 80);
}, { passive: true });

let renderSeq = 0;
let renderDone = 0;
async function render() {
  if (!me) return showLogin();
  // a newer page load wins: the older one's reads stop
  const seq = ++renderSeq;
  pageLoad?.abort();
  const ctrl = new AbortController();
  pageLoad = ctrl;
  // slow server: after a moment the old page fades and a small spinner shows that the tap was taken
  const slow = setTimeout(() => { if (seq === renderSeq) $app.classList.add('page-wait'); }, 250);
  // new history entry (a link) → numbered; an existing one (back/forward) keeps its number
  const returning = history.state && typeof history.state.idx === 'number';
  if (!returning) history.replaceState({ idx: ++navIdx }, '');
  else navIdx = Math.max(navIdx, history.state.idx);
  if (curEntry) scrollMem[curEntry] = window.scrollY;
  curEntry = entryKey();
  const target = returning ? scrollMem[curEntry] : undefined;
  // keep the page tall while it reloads, so the browser doesn't jump to the top
  document.body.style.minHeight = `${document.documentElement.scrollHeight}px`;
  const [name, arg] = (location.hash || '#home').slice(1).split('/');
  document.querySelectorAll('.tabs a').forEach((a) => a.classList.toggle('on', a.dataset.tab === TABS[name]));
  cacheHits.clear();
  cacheMode = true;
  try {
    if (name === 'cat') await screenCategory(arg);
    else if (name === 'classify' || name === 'other') await screenClassify();
    else if (name === 'transactions') await screenTransactions();
    else if (name === 'search') await screenSearch();
    else if (name === 'tx') await screenTx(arg);
    else if (name === 'fixed') await screenFixed(arg);
    else if (name === 'loan') await screenLoan(arg);
    else if (name === 'mortgage') await screenMortgage();
    else if (name === 'settings' || name === 'status') await screenSettings(arg);
    else if (name === 'accounts') await screenAccounts(arg);
    else if (name === 'business') await screenBusiness(arg);
    else if (name === 'bizevent') { if (screenBizEvent.last !== arg) evCatF = null; screenBizEvent.last = arg; await screenBizEvent(arg); }
    else if (name === 'savings') await screenSavings();
    else if (name === 'compare') await screenCompare();
    else await screenHome();
    cacheMode = false;
    if (seq === renderSeq && cacheHits.size) { const hits = [...cacheHits]; cacheHits.clear(); setTimeout(() => revalidate(hits, seq), 50); }
    if (seq !== renderSeq) {
      // an older page finished after a newer one: show the newer one again
      if (renderDone === renderSeq) render();
      return;
    }
    if (target !== undefined) restoreScroll(target);
    else { document.body.style.minHeight = ''; if (!['home', 'month', ''].includes(name) || !returning) window.scrollTo(0, 0); }
  } catch (e) {
    cacheMode = false;
    if (seq !== renderSeq || e.name === 'AbortError') return; // another page was opened meanwhile
    document.body.style.minHeight = '';
    if (e.message !== 'login') $app.innerHTML = `<div class="empty"><span class="big">😕</span>${esc(e.message)}</div>`;
  } finally {
    clearTimeout(slow);
    if (seq === renderSeq) { $app.classList.remove('page-wait'); renderDone = seq; if (pageLoad === ctrl) pageLoad = null; }
  }
  updateBadge();
}

// parts of a page load a moment later (lists inside categories) – keep trying briefly
function restoreScroll(y) {
  const key = curEntry;
  let tries = 0;
  const step = () => {
    if (curEntry !== key) return;
    window.scrollTo(0, y);
    if (Math.abs(window.scrollY - y) > 2 && tries++ < 12) setTimeout(step, 80);
    else document.body.style.minHeight = '';
  };
  step();
}

function setProviders(list) { PROVIDERS = Object.fromEntries((list || []).map((p) => [p.id, p])); }
async function boot() {
  await checkVersion(); // the version this page was loaded with
  if (!Object.keys(PROVIDERS).length) { try { setProviders((await api('/api/me')).providers); } catch { /* ignore */ } }
  $tabs.hidden = false;
  $avatar.hidden = false;
  document.getElementById('searchBtn').hidden = false;
  $avatar.textContent = me.name.trim().charAt(0);
  $avatar.onclick = () => { location.hash = '#settings'; };
  await Promise.all([loadCategories(), loadSettings()]);
  month = openM;
  if (!(await pendingNav())) render();
  updateSyncChip();
}

// A tapped notification: the service worker leaves its address; go there once (within a minute)
async function pendingNav() {
  try {
    if (!('caches' in window)) return false;
    const c = await caches.open('nav');
    const r = await c.match('/__pending_nav');
    if (!r) return false;
    await c.delete('/__pending_nav');
    const { url, t } = await r.json();
    if (Date.now() - t > 60000) return false;
    const u = new URL(url, location.origin);
    if (u.origin !== location.origin || !u.hash || u.hash === location.hash) return false;
    location.hash = u.hash;
    return true;
  } catch { return false; }
}

// ---- new version on the server → offer a refresh ----
let loadedBuild = null;
let serverVersion = null;
async function checkVersion() {
  try {
    const v = await fetch('/api/version', { credentials: 'same-origin', cache: 'no-store' }).then((r) => (r.ok ? r.json() : null));
    if (!v?.build) return;
    serverVersion = v;
    if (!loadedBuild) { loadedBuild = v.build; return; }
    if (v.build !== loadedBuild && !document.getElementById('newVer')) {
      document.body.insertAdjacentHTML('beforeend', `<button id="newVer" class="new-ver" type="button">✨ יש גרסה חדשה של האפליקציה · <b>רענון</b></button>`);
      document.getElementById('newVer').onclick = () => location.reload();
    }
  } catch { /* the server may be restarting */ }
}
setInterval(() => { if (!document.hidden && me) checkVersion(); }, 3 * 60 * 1000);

window.addEventListener('hashchange', render);
let hiddenAt = 0;
document.addEventListener('visibilitychange', async () => {
  if (document.hidden) { hiddenAt = Date.now(); return; }
  if (!me) return;
  checkVersion();
  if (await pendingNav()) return; // hashchange renders
  // a quick look at another app: nothing to reload (it only slowed the next tap)
  if (Date.now() - hiddenAt < 60 * 1000) return;
  render(); updateSyncChip();
});
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js');
  navigator.serviceWorker.addEventListener('message', (e) => {
    if (e.data?.type !== 'navigate') return;
    caches?.open('nav').then((c) => c.delete('/__pending_nav')).catch(() => {});
    location.href = e.data.url;
  });
}
(async () => {
  const code = (location.hash.match(/^#code=([\w-]+)/) || [])[1];
  if (code) history.replaceState(null, '', location.pathname);
  try { const r = await api('/api/me'); me = r.user; setProviders(r.providers); await boot(); } catch {
    if (me) return;
    const setup = await fetch('/api/setup').then((x) => x.json()).catch(() => null);
    if (setup?.needed && setup.withCode) showSetup(code); else showLogin();
  }
})();
