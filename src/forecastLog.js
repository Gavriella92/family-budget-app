// "צפוי להישאר" history: every time the month's bottom line moves, write down which parts moved and why.
// A snapshot of the breakdown is kept per month; the next look (a sync, or opening the app) compares to it.
import { monthForecast } from './fixed.js';

const r2 = (x) => Math.round(Number(x) * 100) / 100;
const MONTH = `date_trunc('month', ($1::timestamptz) AT TIME ZONE 'Asia/Jerusalem') AT TIME ZONE 'Asia/Jerusalem'`;
const n = (x) => `₪${Math.round(Math.abs(Number(x))).toLocaleString('he-IL')}`;

/** The month's forecast as named parts (+ income, − expenses), plus what is needed to explain a change. */
export async function forecastParts(pool, fc, when) {
  const parts = {};
  for (const l of fc.income.lines) parts[`inc:${l.name}`] = { kind: 'inc', icon: l.icon || '💰', name: l.name, value: r2(l.value), arrived: l.arrived, expected: l.expected, actual: l.actual, estimated: l.estimated || undefined };
  const other = (await pool.query(
    `SELECT id, description, charged_amount FROM transactions WHERE excluded AND exclude_reason = 'income' AND income_source_id IS NULL
        AND budget_date >= ${MONTH} AND budget_date < ${MONTH} + interval '1 month'`, [when])).rows;
  parts['inc:other'] = { kind: 'inc-other', icon: '➕', name: 'הכנסות אחרות', value: r2(fc.income.other),
    lines: other.map((t) => ({ id: String(t.id), d: t.description, a: Number(t.charged_amount) })) };
  let itemsPaid = 0;
  for (const i of fc.fixedParts || []) {
    parts[`fix:${i.id}`] = { kind: 'fix', icon: '🧾', name: i.name, value: r2(i.value), paid: i.paid, expected: i.expected, tx: i.tx || null };
    if (i.paid !== null) itemsPaid += Number(i.paid);
  }
  parts['fix:other'] = { kind: 'fix-other', icon: '🧾', name: 'חיובים נוספים בקבועים', value: r2(fc.fixed.actual - itemsPaid) };
  let linkedHere = 0;
  for (const pl of fc.planned?.items || []) {
    parts[`plan:${pl.id}`] = { kind: 'plan', icon: '🗓️', name: pl.name, value: r2(pl.open + pl.counted), linked: pl.linked, amount: pl.amount, txAmount: pl.tx_amount };
    linkedHere += pl.counted;
  }
  if (fc.planned) parts['plan:other'] = { kind: 'plan-other', icon: '🗓️', name: 'הוצאות מתוכננות', value: r2(fc.planned.spent - linkedHere) };
  // each budget category's own lines, so a change can name the line that moved (and where to)
  const catLines = new Map();
  for (const t of (await pool.query(
    `SELECT t.id, t.description, t.budget_amount, COALESCE(c.parent_id, c.id) AS top FROM transactions t JOIN categories c ON c.id = t.category_id
      WHERE NOT t.excluded AND t.budget_date >= ${MONTH} AND t.budget_date < ${MONTH} + interval '1 month' ORDER BY t.id`, [when])).rows) {
    if (!catLines.has(String(t.top))) catLines.set(String(t.top), []);
    catLines.get(String(t.top)).push({ id: String(t.id), d: t.description, a: r2(t.budget_amount) });
  }
  for (const c of fc.categories) parts[`cat:${c.id}`] = { kind: 'cat', icon: c.icon || '🛒', name: c.name, value: r2(c.value), spent: r2(c.spent), budget: c.budget, lines: catLines.get(String(c.id)) || [] };
  return { left: r2(fc.left), cardsOpen: fc.cardsOpen, parts };
}

/** Why one part moved (exported for tests). Returns null when it didn't. */
export function explainPart(key, a, b, { closed = false, whereTo = {}, cameFrom = {} } = {}) {
  const was = a ? a.value : 0;
  const now = b ? b.value : 0;
  const diff = r2(now - was);
  if (Math.abs(diff) < 1) return null;
  const p = b || a;
  const isInc = p.kind === 'inc' || p.kind === 'inc-other';
  const delta = isInc ? diff : -diff; // effect on "צפוי להישאר"
  let why;
  let tx = null; // the line behind it, when there's exactly one
  if (p.kind === 'inc') {
    if (!a) why = 'מקור הכנסה חדש';
    else if (!b) why = 'מקור ההכנסה הוסר';
    else if (!a.arrived && b.arrived) why = b.expected ? `נכנס ${n(now)} במקום ${n(b.expected)} שציפינו` : `נכנס ${n(now)}`;
    else if (a.arrived && b.arrived) why = `הסכום שנכנס השתנה מ־${n(was)} ל־${n(now)}`;
    else if (a.arrived && !b.arrived) why = 'ההכנסה שויכה למקום אחר';
    else if (b.estimated && a.estimated) why = `ההערכה עודכנה לפי ההכנסות האחרונות: ${n(was)} → ${n(now)}`;
    else if (b.estimated) why = `הערכה לפי החודשים האחרונים: ${n(now)}`;
    else why = `הסכום הצפוי שונה מ־${n(was)} ל־${n(now)}`;
  } else if (p.kind === 'inc-other') {
    const seen = new Set((a?.lines || []).map((l) => l.id));
    const fresh = (b?.lines || []).filter((l) => !seen.has(l.id));
    if (fresh.length === 1) tx = fresh[0].id;
    why = fresh.length
      ? `${diff > 0 ? 'הכנסה לא צפויה' : 'שינוי בהכנסות'}: ${fresh.map((l) => `${l.d} ${n(l.a)}`).join(', ')}`
      : diff > 0 ? 'הכנסה נוספת שלא הייתה צפויה' : 'הכנסה הועברה למקור אחר או סומנה „לא הכנסה”';
  } else if (p.kind === 'fix') {
    if (!a) why = `תשלום קבוע חדש · ${n(now)}`;
    else if (!b) why = 'התשלום הקבוע הוסר מהרשימה';
    else if (a.paid === null && b.paid !== null) why = was < 1 ? `ירד ${n(b.paid)} – לא היה צפוי החודש` : `ירד ${n(b.paid)} במקום ${n(was)} שציפינו`;
    else if (a.paid !== null && b.paid !== null) why = `החיוב השתנה מ־${n(a.paid)} ל־${n(b.paid)}`;
    else if (now === 0) why = closed ? 'נספר בחודש אחר / כבר לא צפוי החודש' : 'כבר לא צפוי החודש';
    else if (b.estimated && a.estimated) why = `ההערכה עודכנה לפי ההכנסות האחרונות: ${n(was)} → ${n(now)}`;
    else if (b.estimated) why = `הערכה לפי החודשים האחרונים: ${n(now)}`;
    else why = `הסכום הצפוי שונה מ־${n(was)} ל־${n(now)}`;
  } else if (p.kind === 'plan') {
    if (!a) why = `הוצאה מתוכננת חדשה · ${n(b.amount)}`;
    else if (!b) why = 'ההוצאה המתוכננת נמחקה';
    else if (!a.linked && b.linked) why = now ? `החיוב הגיע: ${n(b.txAmount)} במקום ${n(a.amount)} שתוכנן` : 'החיוב הגיע ונספר בחודש אחר';
    else if (a.linked && !b.linked) why = 'הקישור לחיוב בוטל';
    else why = `הסכום המתוכנן שונה מ־${n(was)} ל־${n(now)}`;
  } else if (p.kind === 'plan-other') {
    why = diff > 0 ? 'חיוב שוייך להוצאה מתוכננת' : 'חיוב הוצא מהוצאות מתוכננות';
  } else if (p.kind === 'fix-other') {
    why = diff > 0 ? 'חיוב בקבועים שלא שייך לתשלום קבוע ברשימה' : 'חיוב בקבועים הועבר או בוטל';
  } else {
    // a budget category: counted as max(budget, spent) while the card bill is open
    if (!a) why = 'קטגוריה חדשה';
    else if (!b) why = 'הקטגוריה הוסרה';
    else if (a.budget !== b.budget) why = b.budget === null ? 'התקציב בוטל' : a.budget === null ? `נקבע תקציב ${n(b.budget)}` : `התקציב שונה מ־${n(a.budget)} ל־${n(b.budget)}`;
    else if (closed) why = 'חיוב הכרטיס של החודש נסגר – מה שנשאר בתקציב כבר לא יוצא';
    else {
      const d = lineChanges(a, b, whereTo, cameFrom);
      if (d && d.ids.length === 1) tx = d.ids[0];
      if (b.budget !== null && b.spent > b.budget && diff > 0) why = `חריגה מהתקציב · ירד ${n(b.spent)} מתוך ${n(b.budget)}${d ? `${d.text.includes('\n') ? '\n' : ' · '}${d.text}` : ''}`;
      else if (d) why = d.text;
      else if (diff < 0) why = 'הוצאה הועברה לקטגוריה אחרת או זוכתה';
      else why = `ירד ${n(b.spent)}`;
    }
  }
  if (!tx && p.kind === 'fix' && b?.tx && (a?.paid ?? null) !== (b?.paid ?? null)) tx = b.tx;
  const named = p.kind === 'cat' && a?.lines && b?.lines ? { lines: true } : {};
  return { key, icon: p.icon, name: p.name, delta: r2(delta), why, ...(tx ? { tx } : {}), ...named };
}

/**
 * The lines that left, joined or changed in a category between two snapshots, in words. null when unknown (an old snapshot).
 * One line: "רמי לוי ₪90 · הועבר ל„X”". Several: grouped by where they came from / went to, one row per shop with
 * what it did to this category ("מוחמד חמדאן – 8 × זיכוי ₪299 + זיכוי ₪251 = +₪2,643"), rows on their own lines.
 */
export function lineChanges(a, b, whereTo = {}, cameFrom = {}) {
  if (!a?.lines || !b?.lines) return null;
  const was = new Map(a.lines.map((l) => [l.id, l]));
  const now = new Map(b.lines.map((l) => [l.id, l]));
  const amt = (x) => (x < 0 ? `זיכוי ${n(x)}` : n(x));
  const signed = (x) => `${x < 0 ? '−' : '+'}${n(x)}`;
  const moved = []; // { l, via, sign } – sign: what the line does to this category (+1 joined: costs it, -1 left: frees it)
  const changed = [];
  const ids = [];
  for (const l of b.lines) {
    const p = was.get(l.id);
    if (!p) { moved.push({ l, via: cameFrom[l.id] ? `הגיע מ„${cameFrom[l.id]}”` : '', sign: 1 }); ids.push(l.id); }
    else if (Math.abs(p.a - l.a) >= 1) { changed.push(`${l.d}: ${n(p.a)} → ${n(l.a)}`); ids.push(l.id); }
  }
  for (const l of a.lines) if (!now.has(l.id)) { moved.push({ l, via: whereTo[l.id] || 'הוסר', sign: -1 }); ids.push(l.id); }
  if (!moved.length && !changed.length) return null;
  if (moved.length + changed.length === 1) {
    if (changed.length) return { text: changed[0], ids };
    const { l, via } = moved[0];
    return { text: `${l.d} ${amt(l.a)}${via ? ` · ${via}` : ''}`, ids };
  }
  // group by where from / where to, then by shop (same order as they came)
  const groups = new Map();
  for (const m of moved) {
    const key = `${m.sign}|${m.via}`;
    if (!groups.has(key)) groups.set(key, { via: m.via, sign: m.sign, shops: new Map() });
    const g = groups.get(key);
    if (!g.shops.has(m.l.d)) g.shops.set(m.l.d, []);
    g.shops.get(m.l.d).push(m.l.a);
  }
  const rows = [];
  const MAX_SHOPS = 6;
  for (const g of groups.values()) {
    const shops = [...g.shops].map(([d, list]) => {
      // equal amounts together, bigger first: "8 × זיכוי ₪299 + זיכוי ₪251"
      const by = new Map();
      for (const x of list) { const k = Math.round(x * 100); by.set(k, (by.get(k) || 0) + 1); }
      const parts = [...by].sort((p, q) => Math.abs(q[0]) - Math.abs(p[0])).map(([k, c]) => `${c > 1 ? `${c} × ` : ''}${amt(k / 100)}`);
      const sum = list.reduce((x, y) => x + y, 0);
      // effect on this category's "left": a charge joining takes from it, a refund joining adds to it
      const effect = -g.sign * sum;
      return `${d} – ${parts.join(' + ')}${list.length > 1 ? ` = ${signed(effect)}` : ''}`;
    });
    const shown = shops.slice(0, MAX_SHOPS);
    if (shops.length > MAX_SHOPS) shown.push(`ועוד ${shops.length - MAX_SHOPS}`);
    if (g.via) rows.push(`${g.via}:`, ...shown.map((x) => `· ${x}`));
    else rows.push(...shown.map((x) => `· ${x}`));
  }
  rows.push(...changed.map((x) => `· ${x}`));
  return { text: rows.join('\n'), ids };
}

/** Where lines that left a category went: another category, the fixed payments, "not counted"… */
async function whereLinesWent(client, ids, snap, month) {
  const res = {};
  const inPart = new Map();
  for (const p of Object.values(snap.parts)) for (const l of p.lines || []) inPart.set(l.id, p);
  const ask = [];
  for (const id of ids) {
    const p = inPart.get(id);
    if (p && p.kind === 'cat') res[id] = `הועבר ל„${p.name}”`;
    else if (p && p.kind === 'inc-other') res[id] = 'סומן כהכנסה';
    else ask.push(id);
  }
  if (!ask.length) return res;
  const rows = (await client.query(
    `SELECT t.id, t.excluded, t.exclude_reason, to_char(t.budget_date AT TIME ZONE 'Asia/Jerusalem', 'YYYY-MM') AS mo,
            c.name AS cat, pc.name AS top, f.name AS fixed, CASE WHEN t.category_source = 'user' THEN u.name END AS who
       FROM transactions t LEFT JOIN categories c ON c.id = t.category_id LEFT JOIN categories pc ON pc.id = c.parent_id
       LEFT JOIN fixed_items f ON f.id = t.fixed_item_id LEFT JOIN users u ON u.id = t.categorized_by
      WHERE t.id = ANY($1::bigint[])`, [ask])).rows;
  const why = { income: 'סומן כהכנסה', internal_transfer: 'סומן העברה בין החשבונות', business: 'חשבון עסקי', cancelled: 'בוטל בחברת האשראי',
    card_settlement: 'חיוב כרטיס – לא נספר', user: 'סומן „לא נספר”' };
  for (const r of rows) {
    const top = r.top || r.cat;
    let w;
    if (r.excluded) w = why[r.exclude_reason] || 'לא נספר';
    else if (r.mo && r.mo !== month) w = `עבר ל${monthName(r.mo)}`;
    else if (top === 'לקבועים') w = r.fixed ? `שויך לקבוע „${r.fixed}”` : 'הועבר לקבועים';
    else if (top) w = `הועבר ל„${top}”`;
    else w = 'הוסר';
    res[String(r.id)] = r.who ? `${w} (${r.who})` : w;
  }
  for (const id of ask) if (!res[id]) res[id] = 'נמחק';
  return res;
}
const MONTHS = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'];
const monthName = (mo) => `${MONTHS[Number(mo.slice(5, 7)) - 1]} ${mo.slice(0, 4)}`;

/** Compare the month's forecast with its last snapshot; write the change (if any) and the new snapshot. */
export async function recordForecast(pool, fc, when, { duringSync = false } = {}) {
  if (!fc?.future) return null;
  // while a sync is storing lines and classifying them, the numbers are half-way (a credit not yet
  // marked as income, say) – a look then would log a change and its undoing a minute later
  if (!duringSync && (await syncRunning(pool))) return null;
  const snap = await forecastParts(pool, fc, when);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`forecast:${fc.month}`]);
    const prev = (await client.query('SELECT "left", parts FROM forecast_snaps WHERE month=$1', [fc.month])).rows[0];
    let change = null;
    if (prev && Math.abs(Number(prev.left) - snap.left) >= 1) {
      const closed = prev.parts.cardsOpen === true && snap.cardsOpen === false;
      const keys = new Set([...Object.keys(prev.parts.parts || {}), ...Object.keys(snap.parts)]);
      const gone = []; const cameFrom = {};
      const before = new Map();
      for (const p of Object.values(prev.parts.parts || {})) for (const l of p.lines || []) before.set(l.id, p);
      for (const k of keys) {
        const a = prev.parts.parts?.[k]; const b = snap.parts[k];
        if (a?.kind !== 'cat' || !a.lines || !b?.lines) continue;
        const now = new Set(b.lines.map((l) => l.id));
        for (const l of a.lines) if (!now.has(l.id)) gone.push(l.id);
        const had = new Set(a.lines.map((l) => l.id));
        for (const l of b.lines) if (!had.has(l.id) && before.get(l.id)?.kind === 'cat') cameFrom[l.id] = before.get(l.id).name;
      }
      const whereTo = gone.length ? await whereLinesWent(client, gone, snap, fc.month) : {};
      const items = [...keys].map((k) => explainPart(k, prev.parts.parts?.[k], snap.parts[k], { closed, whereTo, cameFrom })).filter(Boolean)
        .sort((x, y) => Math.abs(y.delta) - Math.abs(x.delta));
      change = (await client.query('INSERT INTO forecast_changes (month, before, after, items) VALUES ($1, $2, $3, $4) RETURNING id, at',
        [fc.month, prev.left, snap.left, JSON.stringify(items)])).rows[0];
    }
    const stored = { cardsOpen: snap.cardsOpen, parts: snap.parts };
    if (!prev || change || JSON.stringify(prev.parts) !== JSON.stringify(stored)) {
      await client.query(`INSERT INTO forecast_snaps (month, at, "left", parts) VALUES ($1, now(), $2, $3)
        ON CONFLICT (month) DO UPDATE SET at=now(), "left"=EXCLUDED."left", parts=EXCLUDED.parts`, [fc.month, snap.left, JSON.stringify(stored)]);
    }
    await client.query('COMMIT');
    return change;
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {});
    throw e;
  } finally {
    client.release();
  }
}

const SYNC_LOCK = 7314201; // runner.js holds it for the length of a sync
async function syncRunning(pool) {
  return (await pool.query(
    `SELECT EXISTS (SELECT 1 FROM pg_locks WHERE locktype = 'advisory' AND granted AND classid = 0 AND objid = $1 AND objsubid = 1) AS on`,
    [SYNC_LOCK])).rows[0].on;
}

/** The open month(s) after a sync: so a change gets the sync's time even if nobody opens the app. */
export async function recordAfterSync(pool) {
  const { budgetContext, openMonth } = await import('./classify.js');
  const ctx = await budgetContext(pool);
  const om = openMonth(ctx);
  const cal = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Jerusalem' }).slice(0, 7);
  for (const mo of [...new Set([cal, om])]) {
    const when = new Date(`${mo}-15T12:00:00+02:00`);
    await recordForecast(pool, await monthForecast(pool, when, { currentMonth: om }), when, { duringSync: true });
  }
}

export async function forecastLog(pool, month) {
  const rows = (await pool.query('SELECT id, at, before, after, items, restored FROM forecast_changes WHERE month=$1 ORDER BY at, id LIMIT 300', [month])).rows
    .map((r) => ({ id: r.id, at: r.at, before: Number(r.before), after: Number(r.after), items: r.items, restored: r.restored }));
  return mergeClose(rows).reverse().slice(0, 100);
}

/** Changes a few minutes apart are one event (a sync in steps): add them up, drop what cancelled out. */
export function mergeClose(rows, gapMs = 10 * 60e3) {
  const out = [];
  for (const r of rows) {
    const last = out.at(-1);
    if (last && !last.restored && !r.restored && new Date(r.at) - new Date(last.at) <= gapMs) {
      const byKey = new Map(last.items.map((i) => [i.key || i.name, { ...i }]));
      for (const i of r.items) {
        const k = i.key || i.name;
        const x = byKey.get(k);
        if (x) {
          x.delta = r2(x.delta + i.delta);
          x.why = x.lines && i.lines && x.why !== i.why ? `${x.why}\n${i.why}` : i.why;
          if (x.tx !== i.tx) delete x.tx;
          x.lines = Boolean(x.lines && i.lines);
        } else byKey.set(k, { ...i });
      }
      last.items = [...byKey.values()].filter((i) => Math.abs(i.delta) >= 1).sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));
      last.after = r.after; last.at = r.at; last.id = r.id;
    } else out.push({ ...r, items: [...r.items] });
  }
  return out.map((r) => ({ ...r, delta: r2(r.after - r.before) })).filter((r) => Math.abs(r.delta) >= 1 || r.items.length);
}
