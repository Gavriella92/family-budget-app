import { monthSummary, formatSummaryLine, findInSummary } from './budget.js';
import { sendToAll } from './push.js';
import { isBankId } from './providers.js';

const n = (x) => Math.round(Number(x)).toLocaleString('he-IL');
const MAX_SINGLE = 4; // more new lines than this in one sync → one combined notification

// One short line per category: "🛒 סופר: נשאר 1,200" / "⚠️ ביגוד ומסעדות: חריגה 230"
function statusLine(r) {
  const icon = r.icon ? `${r.icon} ` : '';
  if (r.budget === null) return `${icon}${r.name}: הוצא ‏${n(r.spent)}`;
  return r.remaining >= 0 ? `${icon}${r.name}: נשאר ‏${n(r.remaining)}` : `${icon}${r.name}: ⚠️ חריגה ‏${n(-r.remaining)}`;
}

function summaryLines(summary, skipId = null) {
  return summary
    .filter((r) => String(r.id) !== String(skipId))
    .filter((r) => r.budget !== null || (Number(r.spent) !== 0 && !r.is_fallback))
    .map(statusLine);
}

/** Build the notification for one new expense (exported for tests). */
export function buildExpenseMessage(row, summary) {
  const { top: cat, child } = findInSummary(summary, row.category_id);
  const amount = `‏${n(row.budget_amount)} ₪${row.is_estimate ? ' (משוער)' : ''}`;
  const where = `ב„${row.description}”`;
  if (!cat || cat.is_fallback) {
    return {
      title: `❓ ${amount} ${where}`,
      body: ['לאיזו קטגוריה? לחצו לבחירה', '', 'מצב החודש:', ...summaryLines(summary)].join('\n'),
      url: `/#tx/${row.id}`,
      tag: `tx-${row.id}`,
    };
  }
  const catName = `${cat.icon ? `${cat.icon} ` : ''}${cat.name}${child ? ` › ${child.name}` : ''}`;
  let status;
  if (cat.budget === null) status = `הוצאתם החודש ‏${n(cat.spent)} ₪`;
  else if (cat.remaining >= 0) status = `נוצלו ‏${n(cat.spent)} מתוך ‏${n(cat.budget)} · נשאר ‏${n(cat.remaining)} ₪`;
  else status = `נוצלו ‏${n(cat.spent)} מתוך ‏${n(cat.budget)} · ⚠️ חריגה ‏${n(-cat.remaining)} ₪`;
  const others = summaryLines(summary, cat.id);
  return {
    title: `${amount} ${where}`,
    body: [`${catName}`, status, ...(others.length ? ['', 'שאר הקטגוריות:', ...others] : [])].join('\n'),
    url: `/#tx/${row.id}`,
    tag: `tx-${row.id}`,
  };
}

/** Every other movement – money in, transfers between our accounts, the card bill, the business… (exported for tests) */
export function buildMovementMessage(r, { source = null, provider = '' } = {}) {
  const amt = Math.abs(Number(r.charged_amount) || Number(r.original_amount) || 0);
  const inflow = Number(r.charged_amount || r.original_amount) > 0;
  const memo = String(r.memo || '').trim();
  const desc = String(r.description || '').trim() || 'ללא שם';
  const where = provider ? `${provider}${r.account_number ? ` ${String(r.account_number).slice(-4)}` : ''}` : '';
  let title;
  let body;
  if (r.exclude_reason === 'income') {
    title = `💰 נכנסו ${n(amt)} ₪ · ${source ? source.name : desc}`;
    body = [source ? desc : null, memo || null, source ? `נספר כהכנסה „${source.name}”` : 'נספר ב„הכנסות אחרות” – לחיצה לשיוך'].filter(Boolean).join('\n');
  } else if (r.exclude_reason === 'internal_transfer') {
    title = `🔁 העברה בין החשבונות · ${inflow ? 'נכנסו' : 'יצאו'} ${n(amt)} ₪`;
    body = [desc, memo || null, where, 'לא נספר כהוצאה או הכנסה'].filter(Boolean).join('\n');
  } else if (r.exclude_reason === 'card_settlement') {
    title = `💳 חיוב כרטיס ירד מהבנק · ${n(amt)} ₪`;
    body = [desc, where, 'ההוצאות עצמן כבר נספרו בכרטיס'].filter(Boolean).join('\n');
  } else if (r.exclude_reason === 'business') {
    title = `💼 העסק · ${inflow ? 'נכנסו' : 'יצאו'} ${n(amt)} ₪`;
    body = [desc, memo || null, 'מחוץ לתקציב הבית'].filter(Boolean).join('\n');
  } else {
    title = `${inflow ? '➕ נכנסו' : '➖ יצאו'} ${n(amt)} ₪ · ${desc}`;
    body = [memo || null, where, 'לא נספר בתקציב'].filter(Boolean).join('\n');
  }
  return { title, body, url: `/#tx/${r.id}`, tag: `mv-${r.id}` };
}

/**
 * Test notification that looks exactly like a real one: the latest real expense in a category
 * with a budget (not a fixed payment), shown against this month's numbers.
 */
export async function buildSampleMessage(pool) {
  const { rows } = await pool.query(
    `SELECT t.* FROM transactions t
       JOIN categories c ON c.id = t.category_id
       LEFT JOIN categories pc ON pc.id = c.parent_id
      WHERE NOT t.excluded AND t.budget_amount > 0 AND NOT c.is_fallback
        AND COALESCE(pc.name, c.name) <> 'לקבועים'
        AND COALESCE(pc.monthly_budget, c.monthly_budget) IS NOT NULL
      ORDER BY t.txn_date DESC, t.id DESC LIMIT 1`);
  const row = rows[0];
  if (!row) return null;
  const msg = buildExpenseMessage(row, await monthSummary(pool, row.budget_date || new Date()));
  return { ...msg, title: `🧪 דוגמה: ${msg.title}`, tag: 'test' };
}

export async function notifyNew(pool, { send = sendToAll, log = console.log } = {}) {
  const base = await pool.query(`SELECT value FROM app_meta WHERE key='notify_baseline'`);
  if (!base.rowCount) {
    await pool.query('UPDATE transactions SET notified_at = now() WHERE notified_at IS NULL');
    await pool.query(`INSERT INTO app_meta (key, value) VALUES ('notify_baseline', now()::text) ON CONFLICT (key) DO NOTHING`);
    log('Notifications: baseline set, existing lines will not be notified.');
    return { sent: 0, baseline: true };
  }
  const { rows } = await pool.query(
    `SELECT * FROM transactions WHERE notified_at IS NULL ORDER BY txn_date, id`,
  );
  const fresh = rows.filter((r) => !r.excluded && Number(r.budget_amount) > 0 &&
    new Date(r.txn_date) >= new Date(Date.now() - 10 * 24 * 3600 * 1000));
  const ids = rows.map((r) => r.id);
  // refunds on a card: tell, and name the charge it cancels when it's clear which one
  const credits = rows.filter((r) => !isBankId(r.provider) && Number(r.charged_amount || r.original_amount) > 0 &&
    new Date(r.txn_date) >= new Date(Date.now() - 10 * 24 * 3600 * 1000));
  for (const r of credits) {
    const amt = Number(r.charged_amount) || Number(r.original_amount);
    const word = String(r.description).trim().split(/\s+/).slice(0, 2).join(' ');
    const orig = (await pool.query(
      `SELECT id, txn_date FROM transactions WHERE provider=$1 AND id <> $2 AND description ILIKE $3
          AND abs(abs(COALESCE(NULLIF(charged_amount, 0), original_amount)) - $4) <= $4 * 0.05
          AND COALESCE(NULLIF(charged_amount, 0), original_amount) < 0 AND txn_date > now() - interval '120 days'
        ORDER BY txn_date DESC LIMIT 1`, [r.provider, r.id, `${word}%`, amt])).rows[0];
    const when = (d) => new Date(d).toLocaleDateString('he-IL', { day: 'numeric', month: 'numeric', timeZone: 'Asia/Jerusalem' });
    await send(pool, {
      title: `↩️ זיכוי ${n(amt)} ₪ · ${r.description}`,
      body: orig ? `מבטל את החיוב מ־${when(orig.txn_date)}` : 'הזיכוי יקטין את החיוב הבא בכרטיס',
      url: `/#tx/${r.id}`,
      tag: `credit-${r.id}`,
    });
  }
  // everything else that moved: money in, our own transfers, the card bill, the business – the family wants to know of each
  const told = new Set([...fresh, ...credits].map((r) => r.id));
  const moves = rows.filter((r) => !told.has(r.id) && Math.abs(Number(r.charged_amount) || Number(r.original_amount) || 0) >= 1 &&
    r.exclude_reason !== 'cancelled' && new Date(r.txn_date) >= new Date(Date.now() - 10 * 24 * 3600 * 1000));
  if (moves.length) {
    const sources = new Map((await pool.query('SELECT id, name FROM income_sources')).rows.map((x) => [String(x.id), x]));
    const { accountLabels, defaultLabel } = await import('./providers.js');
    const names = await accountLabels(pool);
    const label = (id) => names[id] || defaultLabel(id);
    if (moves.length <= MAX_SINGLE) {
      for (const r of moves) await send(pool, buildMovementMessage(r, { source: sources.get(String(r.income_source_id)) || null, provider: label(r.provider) }));
    } else {
      const inn = moves.filter((r) => Number(r.charged_amount || r.original_amount) > 0);
      const out = moves.filter((r) => Number(r.charged_amount || r.original_amount) < 0);
      const sum = (xs) => xs.reduce((a, r) => a + Math.abs(Number(r.charged_amount) || Number(r.original_amount) || 0), 0);
      await send(pool, {
        title: `${moves.length} תנועות נוספות בחשבון ובכרטיסים`,
        body: [inn.length ? `נכנסו ${n(sum(inn))} ₪ (${inn.length})` : null, out.length ? `יצאו ${n(sum(out))} ₪ (${out.length}) – לא נספרו כהוצאה` : null,
          ...moves.slice(0, 6).map((r) => `· ${String(r.description || '').trim() || 'ללא שם'} ${n(Math.abs(Number(r.charged_amount) || Number(r.original_amount) || 0))}`)].filter(Boolean).join('\n'),
        url: '/#transactions',
        tag: 'moves',
      });
    }
  }
  if (!fresh.length) {
    if (ids.length) await pool.query('UPDATE transactions SET notified_at = now() WHERE id = ANY($1::bigint[])', [ids]);
    return { sent: 0 };
  }
  // Each expense is shown against the month it counts in (with charge-date months,
  // a purchase today usually belongs to next month's bill).
  const summaries = new Map();
  const summaryFor = async (d) => {
    const key = new Date(d).toLocaleDateString('sv-SE', { timeZone: 'Asia/Jerusalem' }).slice(0, 7);
    if (!summaries.has(key)) summaries.set(key, await monthSummary(pool, d));
    return summaries.get(key);
  };
  const summary = await summaryFor(fresh.at(-1).budget_date || new Date());
  let sent = 0;
  if (fresh.length <= MAX_SINGLE) {
    for (const r of fresh) sent += (await send(pool, buildExpenseMessage(r, await summaryFor(r.budget_date || new Date())))).sent;
  } else {
    const total = fresh.reduce((s, r) => s + Number(r.budget_amount), 0);
    const unknown = fresh.filter((r) => findInSummary(summary, r.category_id).top?.is_fallback).length;
    sent += (await send(pool, {
      title: `${fresh.length} הוצאות חדשות · ‏${n(total)} ₪`,
      body: [unknown ? `${unknown} מהן מחכות לבחירת קטגוריה` : null, ...summaryLines(summary)].filter(Boolean).join('\n'),
      url: unknown ? '/#other' : '/#month',
      tag: 'batch',
    })).sent;
  }
  await pool.query('UPDATE transactions SET notified_at = now() WHERE id = ANY($1::bigint[])', [ids]);
  log(`Notifications: ${fresh.length} new expense(s), ${sent} push message(s) delivered`);
  return { sent };
}

/** One notification per failing login per day. */
export async function notifyFailures(pool, results, { send = sendToAll } = {}) {
  const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Jerusalem' });
  for (const r of results.filter((x) => !x.success)) {
    // A one-off timeout fixes itself on the next try: only bother you if it keeps failing
    // (no success for 12 hours) or if you need to do something (SMS code, password).
    const transient = !r.hint && /timeout|GENERIC/i.test(`${r.errorType} ${r.errorMessage}`) && r.errorType !== 'INVALID_PASSWORD';
    if (transient) {
      const ok = (await pool.query(
        `SELECT 1 FROM sync_runs WHERE provider=$1 AND success AND started_at > now() - interval '12 hours' LIMIT 1`, [r.provider.id])).rowCount;
      if (ok) continue;
    }
    const key = `fail_notified:${r.provider.id}:${today}`;
    const ins = await pool.query(`INSERT INTO app_meta (key, value) VALUES ($1, 'x') ON CONFLICT (key) DO NOTHING`, [key]);
    if (!ins.rowCount) continue;
    const sms = Boolean(r.hint);
    await send(pool, {
      title: `הסנכרון של ${r.provider.label} נכשל`,
      body: sms
        ? 'הבנק מבקש שוב קוד SMS. בשרת: sudo docker compose run --rm worker node src/cli/pair.js ' + r.provider.id
        : `${r.errorType}${r.errorMessage ? ` – ${r.errorMessage}`.slice(0, 120) : ''}. ננסה שוב בסנכרון הבא.`,
      url: '/#status',
      tag: `fail-${r.provider.id}`,
    });
  }
}

/** Alert when a fixed payment left with a different amount than expected (once per item, month and amount). */
export async function notifyFixedChanges(pool, opts = {}) {
  let { send = sendToAll } = opts;
  const { log = console.log } = opts;
  const { fixedStatus } = await import('./fixed.js');
  const now = new Date();
  const months = [now, new Date(now.getTime() - 20 * 864e5)];
  // First run: remember what's already there without sending (no burst of old alerts).
  const first = (await pool.query(`INSERT INTO app_meta (key, value) VALUES ('fixed_alert_baseline', now()::text) ON CONFLICT (key) DO NOTHING`)).rowCount > 0;
  if (first && !opts.forceSend) send = async () => ({ sent: 0 });
  let sent = 0;
  for (const m of months) {
    for (const it of await fixedStatus(pool, m)) {
      if (it.status !== 'paid' || !it.big) continue;
      // only about a charge that just came in – an old one looks "different" once the expected
      // amount is updated (by the family or by detection), and that's not news
      const fresh = (await pool.query(
        `SELECT max(first_seen_at) > now() - interval '2 days' AS fresh FROM transactions WHERE id = ANY($1::bigint[])`,
        [it.lines.map(Number)])).rows[0]?.fresh;
      if (!fresh) continue;
      const key = `fixed_alert:${it.id}:${m.toISOString().slice(0, 7)}:${it.paid}`;
      const ins = await pool.query(`INSERT INTO app_meta (key, value) VALUES ($1, 'x') ON CONFLICT (key) DO NOTHING`, [key]);
      if (!ins.rowCount) continue;
      const more = it.diff > 0;
      sent += (await send(pool, {
        title: `${more ? '📈' : '📉'} ${it.name}: ${more ? 'יותר' : 'פחות'} מהרגיל`,
        body: `ירד ‏${n(it.paid)} ₪ במקום ‏${n(it.expected)} ₪ (${more ? '+' : '−'}${n(Math.abs(it.diff))} ₪)`,
        url: it.lines[0] ? `/#tx/${it.lines[0]}` : '/#home',
        tag: `fixed-${it.id}`,
      })).sent;
    }
  }
  if (sent) log(`Fixed-payment alerts sent: ${sent}`);
}

/** Purchases the card company cancelled (they stopped showing up): one message each. */
export async function notifyCancelled(pool, lines, { send = sendToAll } = {}) {
  for (const l of lines) {
    await send(pool, {
      title: `❌ בוטל: ${l.description} · ${n(l.amount)} ₪`,
      body: 'חברת האשראי כבר לא מציגה את העסקה – הוסרה מהחודש ומהצפי',
      url: `/#tx/${l.id}`,
      tag: `cancel-${l.id}`,
    });
  }
}

/** Two final charges alike: maybe charged twice by mistake */
export async function notifyDuplicates(pool, list, { send = sendToAll } = {}) {
  for (const d of list) {
    await send(pool, {
      title: `⚠️ ייתכן חיוב כפול: ${d.b.description}`,
      body: `${n(Math.abs(Number(d.a.charged_amount) || Number(d.a.original_amount)))} ₪ ${d.count > 2 ? `${d.count} פעמים` : 'פעמיים'} באותו כרטיס – כדאי לבדוק ב„לסיווג”`,
      url: '/#classify',
      tag: `dup-${d.id}`,
    });
  }
}
