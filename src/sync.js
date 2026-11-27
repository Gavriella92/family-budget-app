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
  return (account.txns || []).map((t) => {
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
 * Save one provider's scrape result. Returns counts and the rows that are new
 * (new rows are what stage 3 will notify about).
 */
export async function storeScrapeResult(pool, providerCfg, result) {
  const rows = (result.accounts || []).flatMap((a) => normalizeAccount(providerCfg.company, providerCfg.kind, a));
  const batchKeys = new Set(rows.map((r) => r.dedupe_key));
  const client = await pool.connect();
  const inserted = [];
  let updated = 0;
  let promoted = 0;
  try {
    await client.query('BEGIN');
    for (const r of rows) {
      // 1) Already known → refresh mutable fields, keep category untouched.
      const upd = await client.query(
        `UPDATE transactions SET status=$2, processed_date=$3, memo=$4, charged_amount=$5,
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
              AND charged_amount=$3 AND description=$4
              AND txn_date BETWEEN ($5::timestamptz - interval '3 days') AND ($5::timestamptz + interval '3 days')
            ORDER BY txn_date LIMIT 5`,
          [r.provider, r.account_number, r.charged_amount, r.description, r.txn_date],
        );
        const match = cand.rows.find((c) => !batchKeys.has(c.dedupe_key));
        if (match) {
          await client.query(
            `UPDATE transactions SET dedupe_key=$2, identifier=$3, status='completed', processed_date=$4,
               memo=$5, raw=COALESCE($6, raw), updated_at=now() WHERE id=$1`,
            [match.id, r.dedupe_key, r.identifier, r.processed_date, r.memo, r.raw],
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
    for (const a of result.accounts || []) {
      if (a.balance === undefined || a.balance === null || Number.isNaN(Number(a.balance))) continue;
      await client.query(
        `INSERT INTO account_balances (provider, account_number, balance, updated_at) VALUES ($1, $2, $3, now())
         ON CONFLICT (provider, account_number) DO UPDATE SET balance = EXCLUDED.balance, updated_at = now()`,
        [providerCfg.company, a.accountNumber, Number(a.balance)]);
    }
    await client.query('COMMIT');
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
  return { accounts: (result.accounts || []).length, txnCount: rows.length, inserted, updated, promoted, rows };
}
