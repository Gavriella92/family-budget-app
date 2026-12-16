import { settlementRegex } from './config.js';

const ymd = (iso) => (iso ? new Date(iso).toISOString().slice(0, 10) : '');
const money = (n) => Number(n ?? 0).toFixed(2);
const clean = (s) => (s ?? '').toString().replace(/\s+/g, ' ').trim();

/**
 * Turn one scraped account into DB rows with a stable dedupe key.
 * - With an identifier (אסמכתא): provider|account|id|installment.
 * - Without one: provider|account|date|amount|description|installment|#n,
 *   where #n separates identical purchases on the same day (two coffees).
 */
export function normalizeAccount(provider, kind, account) {
  const settlement = settlementRegex();
  const seen = new Map();
  // The same line twice in one result (same reference number and installment) is one purchase –
  // the new engine lists a not-yet-billed purchase once per month it asks about.
  const ids = new Set();
  const txns = (account.txns || []).filter((t) => {
    if (t.identifier === undefined || t.identifier === null || `${t.identifier}` === '') return true;
    // everything the same – a different amount or billing date is another installment, kept
    const k = `${t.identifier}|${t.installments?.number ?? 0}|${t.chargedAmount}|${t.originalAmount}|${t.processedDate}|${t.date}`;
    if (ids.has(k)) return false;
    ids.add(k);
    return true;
  });
  return txns.map((t) => {
    const description = clean(t.description);
    const memo = clean(t.memo) || null;
    const inst = t.installments?.number ?? 0;
    let base;
    if (t.identifier !== undefined && t.identifier !== null && `${t.identifier}` !== '') {
      base = `${provider}|${account.accountNumber}|id:${t.identifier}|inst:${inst}`;
    } else {
      base = `${provider}|${account.accountNumber}|${ymd(t.date)}|${money(t.chargedAmount)}|${description}|inst:${inst}`;
    }
    const n = (seen.get(base) || 0) + 1;
    seen.set(base, n);
    const dedupeKey = n === 1 ? base : `${base}|#${n}`;

    const isSettlement = kind === 'bank' && Number(t.chargedAmount) < 0 && settlement.test(description);
    // Money coming INTO the bank (salary, allowances, Bit received) is income, not a refund.
    const isIncome = kind === 'bank' && Number(t.chargedAmount) > 0;

    return {
      provider,
      account_number: account.accountNumber,
      dedupe_key: dedupeKey,
      identifier: t.identifier != null ? `${t.identifier}` : null,
      txn_type: t.type ?? null,
      status: t.status ?? 'completed',
      txn_date: t.date,
      processed_date: t.processedDate ?? null,
      description,
      memo,
      original_amount: Number(t.originalAmount ?? t.chargedAmount ?? 0),
      original_currency: t.originalCurrency ?? null,
      charged_amount: Number(t.chargedAmount ?? 0),
      charged_currency: t.chargedCurrency ?? null,
      installment_number: t.installments?.number ?? null,
      installment_total: t.installments?.total ?? null,
      scraper_category: t.category ?? null,
      excluded: isSettlement || isIncome,
      exclude_reason: isSettlement ? 'card_settlement' : isIncome ? 'income' : null,
      raw: t.rawTransaction ?? null,
    };
  });
}

const UPSERT_COLUMNS = [
  'provider', 'account_number', 'dedupe_key', 'identifier', 'txn_type', 'status', 'txn_date',
  'processed_date', 'description', 'memo', 'original_amount', 'original_currency', 'charged_amount',
  'charged_currency', 'installment_number', 'installment_total', 'scraper_category', 'excluded',
  'exclude_reason', 'raw',
];

/**
 * When a login moves between engines (old browser engine ↔ new one), the same purchase can come
 * with a different reference number / date / wording / installment numbering, so its key changes.
 * Pair each line whose key isn't known with the existing line it is: same account, same amount, within
 * 3 days – preferring the same day and similar wording. One-to-one.
 * newRows: normalized rows not in the DB; oldRows: DB rows in the same dates not in this batch.
 * → [{ row, old }]
 */
export function pairForRekey(newRows, oldRows) {
  const amt = (x) => Math.round((Number(x.charged_amount) || Number(x.original_amount) || 0) * 100);
  const dayMs = 864e5;
  const cands = [];
  for (const n of newRows) {
    for (const o of oldRows) {
      if (o.account_number !== n.account_number) continue;
      // (installment numbers aren't compared: engines number them differently, and two
      // installments of one deal are a month apart anyway)
      if (amt(o) !== amt(n)) continue;
      const days = Math.abs(new Date(o.txn_date) - new Date(n.txn_date)) / dayMs;
      if (days > 3) continue;
      const desc = clean(o.description) === clean(n.description) ? 0 : similarMerchant(o.description, n.description) ? 3 : 20;
      const score = Math.round(days) * 10 + desc;
      if (score > 30) continue; // a different day AND different wording – not sure enough
      cands.push({ n, o, score });
    }
  }
  // best matches first; identical twins (two coffees that day) just pair up in order
  cands.sort((a, b) => a.score - b.score || new Date(a.n.txn_date) - new Date(b.n.txn_date));
  const usedN = new Set();
  const usedO = new Set();
  const pairs = [];
  for (const c of cands) {
    if (usedN.has(c.n) || usedO.has(c.o)) continue;
    usedN.add(c.n); usedO.add(c.o);
    pairs.push({ row: c.n, old: c.o });
  }
  return pairs;
}

/**
 * Save one provider's scrape result. Returns counts and the rows that are new
 * (new rows are what stage 3 will notify about).
 */
export async function storeScrapeResult(pool, providerCfg, result) {
  const rows = (result.accounts || []).flatMap((a) => normalizeAccount(providerCfg.company, providerCfg.kind, a));
  let batchKeys = new Set(rows.map((r) => r.dedupe_key));
  let cancelled = [];
  const client = await pool.connect();
  const inserted = [];
  let updated = 0;
  let promoted = 0;
  let rekeyed = 0;
  try {
    await client.query('BEGIN');
    // 0) First sync on another engine than last time: move existing lines to the new keys
    //    instead of adding them again (see pairForRekey).
    if (result.engine && providerCfg.id) {
      const last = (await client.query(
        'SELECT engine FROM sync_runs WHERE provider=$1 AND success ORDER BY started_at DESC LIMIT 1', [providerCfg.id])).rows[0];
      if (rows.length && (last?.engine || 'old') !== result.engine) {
        const known = new Set((await client.query('SELECT dedupe_key FROM transactions WHERE dedupe_key = ANY($1::text[])', [[...batchKeys]])).rows.map((x) => x.dedupe_key));
        const from = new Date(Math.min(...rows.map((r) => new Date(r.txn_date).getTime())));
        const old = (await client.query(
          `SELECT id, dedupe_key, account_number, txn_date, charged_amount, original_amount, description FROM transactions
            WHERE provider=$1 AND status <> 'cancelled' AND txn_date >= $2 AND NOT (dedupe_key = ANY($3::text[]))`,
          [providerCfg.company, from, [...batchKeys]])).rows;
        for (const { row, old: o } of pairForRekey(rows.filter((r) => !known.has(r.dedupe_key)), old)) {
          await client.query('UPDATE transactions SET dedupe_key=$2, identifier=$3, installment_number=$4, installment_total=$5, updated_at=now() WHERE id=$1',
            [o.id, row.dedupe_key, row.identifier, row.installment_number, row.installment_total]);
          rekeyed++;
        }
      }
    }
    // 0b) A bank repeats a standing order's reference number every month (Hapoalim): a line whose key
    //     already belongs to a charge on another date is another month's charge – never write over it.
    //     Two lines with one reference number on one day (the two parts of a mortgage, say) where the
    //     second shows up only in a later sync: each line first takes the stored line of ITS amount, and
    //     only then a line left over – else the new one could take the other's row and one of them is lost.
    if (providerCfg.kind === 'bank') {
      const taken = new Set();
      const refs = rows.filter((r) => r.identifier && r.status === 'completed');
      const findSame = async (r, exactOnly) => (await client.query(
        `SELECT dedupe_key FROM transactions
          WHERE provider=$1 AND account_number=$2 AND identifier=$3 AND COALESCE(installment_number, 0)=$4 AND status='completed'
            AND abs(extract(epoch FROM txn_date - $5::timestamptz)) <= 3 * 86400 AND NOT (dedupe_key = ANY($6::text[]))
            AND ($8::boolean IS FALSE OR abs(charged_amount - $7::numeric) < 0.01)
          ORDER BY abs(charged_amount - $7::numeric) < 0.01 DESC, abs(extract(epoch FROM txn_date - $5::timestamptz)), id LIMIT 1`,
        [r.provider, r.account_number, r.identifier, r.installment_number || 0, r.txn_date, [...taken], r.charged_amount, exactOnly])).rows[0];
      const placed = new Set();
      // 1) the same amount: surely the same line
      for (const r of refs) {
        const same = await findSame(r, true);
        if (same) { r.dedupe_key = same.dedupe_key; taken.add(same.dedupe_key); placed.add(r); }
      }
      // 2) the rest: a stored line left over (the bank changed its amount), else a line of its own
      for (const r of refs) {
        if (placed.has(r)) continue;
        const same = await findSame(r, false);
        if (same) r.dedupe_key = same.dedupe_key;
        else if (taken.has(r.dedupe_key) || (await client.query(
          `SELECT 1 FROM transactions WHERE dedupe_key=$1 AND status='completed'
              AND abs(extract(epoch FROM txn_date - $2::timestamptz)) > 5 * 86400`, [r.dedupe_key, r.txn_date])).rowCount) {
          // its key belongs to another month's charge (or to the other line of this day): a new line of its own
          let k = `${r.dedupe_key.replace(/\|#\d+$/, '').replace(/\|d:\d{4}-\d{2}-\d{2}$/, '')}|d:${ymd(r.txn_date)}`;
          for (let n = 2; taken.has(k) || (await client.query('SELECT 1 FROM transactions WHERE dedupe_key=$1', [k])).rowCount; n++) {
            k = `${k.replace(/\|#\d+$/, '')}|#${n}`;
          }
          r.dedupe_key = k;
        }
        taken.add(r.dedupe_key);
      }
      batchKeys = new Set(rows.map((r) => r.dedupe_key));
    }
    for (const r of rows) {
      // 1) Already known → refresh mutable fields, keep category untouched.
      const upd = await client.query(
        `UPDATE transactions SET status=$2, processed_date=$3, memo=COALESCE($4, memo), charged_amount=$5,
           original_amount=$6, scraper_category=COALESCE($7, scraper_category), raw=COALESCE($8, raw),
           excluded = CASE WHEN category_source = 'user' THEN excluded ELSE $9 END,
           exclude_reason = CASE WHEN category_source = 'user' THEN exclude_reason ELSE $10 END,
           updated_at=now()
         WHERE dedupe_key=$1 RETURNING id`,
        [r.dedupe_key, r.status, r.processed_date, r.memo, r.charged_amount, r.original_amount,
          r.scraper_category, r.raw, r.excluded, r.exclude_reason],
      );
      if (upd.rowCount) { updated++; continue; }

      // 2) A pending purchase that has now been completed (key changed because an
      //    identifier/processed date appeared). Match it and promote in place.
      if (r.status === 'completed') {
        const cand = await client.query(
          `SELECT id, dedupe_key FROM transactions
            WHERE provider=$1 AND account_number=$2 AND status='pending'
              AND (CASE WHEN charged_amount = 0 THEN original_amount ELSE charged_amount END) = $3 AND description=$4
              AND txn_date BETWEEN ($5::timestamptz - interval '3 days') AND ($5::timestamptz + interval '3 days')
            ORDER BY txn_date LIMIT 5`,
          [r.provider, r.account_number, Number(r.charged_amount) || Number(r.original_amount), r.description, r.txn_date],
        );
        const match = cand.rows.find((c) => !batchKeys.has(c.dedupe_key));
        if (match) {
          await client.query(
            // the real amounts too: Max lists a pending line with charged amount 0
            `UPDATE transactions SET dedupe_key=$2, identifier=$3, status='completed', processed_date=$4,
               memo=$5, raw=COALESCE($6, raw), charged_amount=$7, original_amount=$8, updated_at=now() WHERE id=$1`,
            [match.id, r.dedupe_key, r.identifier, r.processed_date, r.memo, r.raw, r.charged_amount, r.original_amount],
          );
          promoted++;
          continue;
        }
      }

      // 3) Brand new.
      const vals = UPSERT_COLUMNS.map((c) => r[c]);
      const ph = UPSERT_COLUMNS.map((_, i) => `$${i + 1}`).join(',');
      const ins = await client.query(
        `INSERT INTO transactions (${UPSERT_COLUMNS.join(',')}) VALUES (${ph})
         ON CONFLICT (dedupe_key) DO NOTHING RETURNING id`,
        vals,
      );
      if (ins.rowCount) inserted.push({ id: ins.rows[0].id, ...r });
    }
    const jumps = [];
    const { businessAccounts } = await import('./business.js');
    const business = await businessAccounts(client);
    for (const a of result.accounts || []) {
      if (a.balance === undefined || a.balance === null || Number.isNaN(Number(a.balance))) continue;
      // Money the bank already counts in the balance but doesn't list yet (a salary that is
      // "ממתין לביצוע" can be missing from the list for a few hours): balance change that the
      // new lines don't explain.
      if (providerCfg.kind === 'bank' && !business.has(`${providerCfg.company}|${a.accountNumber}`)) {
        const prev = (await client.query('SELECT balance FROM account_balances WHERE provider=$1 AND account_number=$2',
          [providerCfg.company, a.accountNumber])).rows[0];
        if (prev) {
          const newSum = inserted.filter((r) => r.account_number === a.accountNumber).reduce((x, r) => x + Number(r.charged_amount), 0);
          const jump = Math.round((Number(a.balance) - Number(prev.balance) - newSum) * 100) / 100;
          if (jump >= 500) jumps.push({ provider: providerCfg.company, account: a.accountNumber, amount: jump, at: new Date().toISOString() });
        }
      }
      await client.query(
        `INSERT INTO account_balances (provider, account_number, balance, updated_at) VALUES ($1, $2, $3, now())
         ON CONFLICT (provider, account_number) DO UPDATE SET balance = EXCLUDED.balance, updated_at = now()`,
        [providerCfg.company, a.accountNumber, Number(a.balance)]);
    }
    if (jumps.length) {
      const was = (await client.query(`SELECT value FROM app_meta WHERE key='balance_jumps'`)).rows[0]?.value;
      let list = [];
      try { list = JSON.parse(was || '[]'); } catch { /* start over */ }
      list = [...list, ...jumps].filter((j) => Date.now() - new Date(j.at) < 40 * 864e5).slice(-20);
      await client.query(`INSERT INTO app_meta (key, value) VALUES ('balance_jumps', $1)
        ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`, [JSON.stringify(list)]);
    }
    const dropped = await dropSettledPendings(client, providerCfg.company, batchKeys);
    if (dropped.length) {
      const taken = new Map(dropped.map((d) => [String(d.completedId), d]));
      for (let i = inserted.length - 1; i >= 0; i--) {
        const d = taken.get(String(inserted[i].id));
        if (d?.notified) inserted.splice(i, 1); // already told the family about the pending one
      }
    }
    if (providerCfg.kind === 'bank') {
      // Only card companies drop cancelled purchases from their pending list. A bank's "ממתין
      // לביצוע" line (a salary on its day) leaves the list once it's processed – never "cancelled".
      // Undo what an earlier version marked here.
      await client.query(`UPDATE transactions SET excluded=false, exclude_reason=NULL, missed_syncs=0, updated_at=now()
                           WHERE provider=$1 AND exclude_reason='cancelled'`, [providerCfg.company]);
    } else {
      cancelled = await markVanishedPendings(client, providerCfg.company, result, batchKeys);
    }
    await client.query('COMMIT');
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
  return { accounts: (result.accounts || []).length, txnCount: rows.length, inserted, updated, promoted, rekeyed, rows, cancelled };
}

const normDesc = (d) => String(d || '').trim().toLowerCase().replace(/\s+/g, ' ');
const ilDay = (d) => new Date(d).toLocaleDateString('en-CA', { timeZone: 'Asia/Jerusalem' });
const DAY = 86400000;
// Max reports a pending purchase with charged amount 0 (nothing charged yet) – the real amount is the original one
const amountOf = (t) => Math.abs(Number(t.charged_amount)) || Math.abs(Number(t.original_amount)) || 0;

/**
 * Card companies (Cal especially) keep listing a purchase as "pending" for a while after the
 * real charge has already appeared, sometimes with a slightly different amount (online
 * groceries: authorization vs. final total) or a day later. Such a pending line is a duplicate:
 * remove it, keeping the family's classification on the real charge.
 *  A) same card + shop + amount + day                         → duplicate
 *  B) the bank stopped listing the pending line, and a charge from the same shop came up to
 *     4 days later within ±20%                                → it became that charge
 *  C) still listed, ≥ ₪100, the charge came 0–3 days later within ±10% → same order, final amount
 */
/** Clean duplicates already stored (run at startup), without assuming anything vanished from the bank. */
/**
 * Once: a bank line that a later month's charge (same reference number) wrote over keeps the old date
 * with the new charge's details – put it on the date the bank sent. Returns the lines fixed.
 */
export async function repairRepeatedRefs(pool) {
  const { rows } = await pool.query(
    `UPDATE transactions SET txn_date = (to_date(raw->>'eventDate', 'YYYYMMDD')::timestamp AT TIME ZONE 'Asia/Jerusalem'), updated_at = now()
      WHERE provider ~ '^hapoalim' AND raw->>'eventDate' ~ '^[0-9]{8}$'
        AND abs(extract(epoch FROM txn_date - (to_date(raw->>'eventDate', 'YYYYMMDD')::timestamp AT TIME ZONE 'Asia/Jerusalem'))) > 5 * 86400
      RETURNING id`);
  return rows.map((r) => r.id);
}

export async function cleanupPendings(pool) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const provs = (await client.query(`SELECT DISTINCT provider FROM transactions WHERE status='pending'`)).rows.map((r) => r.provider);
    const keys = new Set((await client.query(`SELECT dedupe_key FROM transactions WHERE status='pending'`)).rows.map((r) => r.dedupe_key));
    let n = 0;
    for (const p of provs) n += (await dropSettledPendings(client, p, keys)).length;
    await client.query('COMMIT');
    return n;
  } catch (e) { await client.query('ROLLBACK'); throw e; } finally { client.release(); }
}

/**
 * The same merchant on a pending line and its final line. Card companies often write it
 * differently: "PAYBOX" → "PAYBOX TEL AVIV IL", or cut a long name at another length.
 */
export function sameMerchant(a, b) {
  const x = normDesc(a);
  const y = normDesc(b);
  if (x === y) return true;
  const [s, l] = x.length <= y.length ? [x, y] : [y, x];
  if (s.length >= 5 && l.startsWith(s)) return true;
  let i = 0;
  while (i < s.length && s[i] === l[i]) i++;
  return i >= 12;
}

// words that say nothing about which shop it is
const GENERIC = new Set(['בעמ', 'בע"מ', 'סניף', 'ישראל', 'בישראל', 'תל', 'אביב', 'ירושלים', 'חיפה', 'קניון', 'מרכז', 'שירותי', 'חברת', 'ltd', 'com', 'www', 'the', 'israel', 'tel', 'aviv']);
const words = (d) => normDesc(d).replace(/["'״׳()\[\].,\-_*/\\]/g, ' ').split(' ').filter((w) => w.length >= 4 && !GENERIC.has(w) && !/^\d+$/.test(w));
/** Two names of the same shop written differently ("אבולעפיה האופים בעזריאלי" / "האופים בעזריאלי"): a shared real word */
export function similarMerchant(a, b) {
  const wa = new Set(words(a));
  return words(b).some((w) => wa.has(w));
}

/** Max's own code for the shop (raw.merchantData.merchant) – the same on the approval and on the final charge, whatever the name */
const merchantCode = (r) => {
  const m = String(r?.raw?.merchantData?.merchant ?? '').trim();
  return /[1-9]/.test(m) ? m.replace(/^0+/, '') : null;
};

export async function dropSettledPendings(client, provider, batchKeys = new Set()) {
  const pend = (await client.query(
    `SELECT * FROM transactions WHERE provider=$1 AND status='pending' AND txn_date > now() - interval '60 days' ORDER BY txn_date`,
    [provider])).rows;
  if (!pend.length) return [];
  const comp = (await client.query(
    `SELECT * FROM transactions WHERE provider=$1 AND status='completed' AND txn_date > now() - interval '65 days'`,
    [provider])).rows;
  const used = new Set();
  const dropped = [];
  for (const p of pend) {
    const pa = amountOf(p);
    const pt = new Date(p.txn_date).getTime();
    const stale = !batchKeys.has(p.dedupe_key);
    // the same shop – or a shop name written differently, at exactly the same amount within 3 days
    // a pending line with no name (Max sends some blank): the final charge on the same card, same amount, within 3 days
    const blank = !normDesc(p.description);
    // the surest sign: the card company's own shop code, the same card and the exact amount, within a week either way
    // (an online purchase abroad can carry a purchase date before its approval, and another name)
    const code = merchantCode(p);
    const sameShop = (c) => code && merchantCode(c) === code && Math.abs(amountOf(c) - pa) < 0.005
      && Math.abs(new Date(c.txn_date).getTime() - pt) <= 7 * DAY;
    const cands = comp.filter((c) => !used.has(c.id) && c.account_number === p.account_number
      && (sameShop(c) || (blank
        ? Math.abs(amountOf(c) - pa) < 0.5 && (new Date(c.txn_date) - pt) >= -DAY && (new Date(c.txn_date) - pt) <= 3 * DAY
        : sameMerchant(c.description, p.description)
          || (similarMerchant(c.description, p.description) && amountOf(c) === amountOf(p) && Math.abs(new Date(c.txn_date) - new Date(p.txn_date)) <= 3 * DAY))));
    const score = (c) => {
      if (sameShop(c)) return 0.1 + Math.abs(new Date(c.txn_date).getTime() - pt) / DAY / 100;
      const ca = amountOf(c);
      const diff = pa ? Math.abs(ca - pa) / pa : (ca ? 1 : 0);
      const dt = (new Date(c.txn_date).getTime() - pt) / DAY;
      if (ca === pa && ilDay(c.txn_date) === ilDay(p.txn_date)) return 0;
      if (blank) return stale && dt >= -1 && dt <= 3 ? 0.5 + Math.abs(dt) / 10 : null;
      if (stale && ilDay(c.txn_date) >= ilDay(p.txn_date) && dt <= 4 && diff <= 0.2) return 1 + diff;
      if (!stale && pa >= 100 && dt >= -0.5 && dt <= 3 && diff <= 0.1) return 2 + diff;
      return null;
    };
    const best = cands.map((c) => ({ c, s: score(c) })).filter((x) => x.s !== null).sort((a, b) => a.s - b.s)[0];
    if (!best) continue;
    const c = best.c;
    used.add(c.id);
    if (p.category_source === 'user' && c.category_source !== 'user') {
      await client.query(
        `UPDATE transactions SET category_id=$2, category_source='user', excluded=$3, exclude_reason=$4,
           fixed_item_id=COALESCE(fixed_item_id, $5), income_source_id=COALESCE(income_source_id, $6), categorized_by=$7, rule_id=NULL, updated_at=now()
         WHERE id=$1`,
        // a pending line we marked "cancelled" was only waiting for this final one – not excluded
        [c.id, p.category_id, p.exclude_reason === 'cancelled' ? false : p.excluded, p.exclude_reason === 'cancelled' ? null : p.exclude_reason,
          p.fixed_item_id, p.income_source_id, p.categorized_by]);
    } else if (p.fixed_item_id && !c.fixed_item_id) {
      await client.query('UPDATE transactions SET fixed_item_id=$2 WHERE id=$1', [c.id, p.fixed_item_id]);
    }
    if (p.notified_at && !c.notified_at) await client.query('UPDATE transactions SET notified_at=$2 WHERE id=$1', [c.id, p.notified_at]);
    if (p.note && !c.note) await client.query('UPDATE transactions SET note=$2 WHERE id=$1', [c.id, p.note]);
    await client.query('DELETE FROM transactions WHERE id=$1', [p.id]);
    dropped.push({ pendingId: p.id, completedId: c.id, notified: Boolean(p.notified_at) });
  }
  return dropped;
}

/**
 * A cancelled purchase simply disappears from the card company's pending list. A pending line
 * missing from two successful syncs in a row (its account was scraped, its date inside the
 * window) counts as cancelled: kept but left out of the budget (exclude_reason 'cancelled').
 * If it shows up again it comes back as it was. Returns the newly cancelled lines.
 */
export async function markVanishedPendings(client, provider, result, batchKeys) {
  const out = [];
  for (const a of result.accounts || []) {
    const txns = a.txns || [];
    if (!txns.length) continue; // nothing scraped for this account – can't tell
    const from = new Date(Math.min(...txns.map((t) => new Date(t.date).getTime())));
    const { rows } = await client.query(
      `SELECT id, dedupe_key, description, charged_amount, original_amount, missed_syncs, exclude_reason
         FROM transactions WHERE provider=$1 AND account_number=$2 AND status='pending' AND txn_date >= $3`,
      [provider, a.accountNumber, from]);
    for (const r of rows) {
      if (batchKeys.has(r.dedupe_key)) {
        if (r.exclude_reason === 'cancelled') {
          await client.query(`UPDATE transactions SET missed_syncs=0, excluded=false, exclude_reason=NULL, updated_at=now() WHERE id=$1`, [r.id]);
        } else if (r.missed_syncs) await client.query('UPDATE transactions SET missed_syncs=0 WHERE id=$1', [r.id]);
        continue;
      }
      if (r.exclude_reason === 'cancelled') continue;
      const missed = r.missed_syncs + 1;
      if (missed >= 2) {
        await client.query(`UPDATE transactions SET missed_syncs=$2, excluded=true, exclude_reason='cancelled', updated_at=now() WHERE id=$1`, [r.id, missed]);
        out.push({ id: r.id, description: r.description, amount: Math.abs(Number(r.charged_amount)) || Math.abs(Number(r.original_amount)) || 0 });
      } else await client.query('UPDATE transactions SET missed_syncs=$2 WHERE id=$1', [r.id, missed]);
    }
  }
  return out;
}
