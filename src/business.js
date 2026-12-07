// Bank accounts that are not the household's (Gabriela's business account): synced as usual, but
// kept out of the budget – categories, alerts, the forecast and the household balance.
// And money moving between the family's own accounts, which is neither spending nor income.
// app_meta 'business_accounts': JSON ["<provider>|<account number>", …]

export const DRAW_SOURCE = 'משיכה מהעסק';
export const acctKey = (r) => `${r.provider}|${r.account_number}`;

export async function businessAccounts(pool) {
  const v = (await pool.query(`SELECT value FROM app_meta WHERE key='business_accounts'`)).rows[0]?.value;
  try { return new Set(JSON.parse(v || '[]')); } catch { return new Set(); }
}

export async function setBusiness(pool, key, on) {
  const s = await businessAccounts(pool);
  if (on) s.add(key); else s.delete(key);
  await pool.query(`INSERT INTO app_meta (key, value) VALUES ('business_accounts', $1) ON CONFLICT (key) DO UPDATE SET value=$1`, [JSON.stringify([...s])]);
  // money from the business into the house is income: "משיכה מהעסק"
  if (on) {
    await pool.query(
      `INSERT INTO income_sources (name, icon, sort_order) VALUES ($1, '💼', COALESCE((SELECT max(sort_order) + 1 FROM income_sources), 1))
       ON CONFLICT (name) DO NOTHING`, [DRAW_SOURCE]);
  }
  return s;
}

// a line that looks like money moved between accounts (not a payment to someone)
const TRANSFER_WORDS = /העבר|העב\.|הפקד|לחשבון|מחשבון|חשבון שלי|זיכוי מ|transfer/i;
const NOT_TRANSFER = /paybox|פייבוקס|(^|\s)bit(\s|$)|(^|\s)ביט(\s|$)|משכורת|כרטיס|ויזה|מסטרקרד|ישראכרט|מקס|כאל|הלוואה|משכנתא/i;

/**
 * Pairs of the family's bank lines that are one transfer: money out of one account and the same
 * amount into another, within 3 days, at least one side worded like a transfer. One-to-one.
 * rows: bank lines (any accounts). → Map id → { kind, partner }:
 *   'internal'  – between household accounts (both sides: not spending, not income)
 *   'draw'      – into the household from a business account (household side: income, משיכה מהעסק)
 *   'to_business' – from the household into a business account (household side: not spending)
 *   'business'  – the business side of either
 */
export function transferPairs(rows, business) {
  const cents = (r) => Math.round(Math.abs(Number(r.charged_amount)) * 100);
  const out = rows.filter((r) => Number(r.charged_amount) < 0);
  const inn = rows.filter((r) => Number(r.charged_amount) > 0);
  const cands = [];
  for (const i of inn) {
    for (const o of out) {
      if (acctKey(i) === acctKey(o) || cents(i) !== cents(o)) continue;
      const days = Math.abs(new Date(i.txn_date) - new Date(o.txn_date)) / 864e5;
      if (days > 3) continue;
      const text = `${i.description} ${i.memo ?? ''} | ${o.description} ${o.memo ?? ''}`;
      if (!TRANSFER_WORDS.test(text) || NOT_TRANSFER.test(text)) continue;
      cands.push({ i, o, days });
    }
  }
  cands.sort((a, b) => a.days - b.days);
  const used = new Set();
  const res = new Map();
  for (const { i, o } of cands) {
    if (used.has(i.id) || used.has(o.id)) continue;
    used.add(i.id); used.add(o.id);
    const ib = business.has(acctKey(i));
    const ob = business.has(acctKey(o));
    if (ib && ob) continue; // within the business – its own affair
    if (!ib && !ob) { res.set(i.id, { kind: 'internal', partner: o.id }); res.set(o.id, { kind: 'internal', partner: i.id }); }
    else if (ob) { res.set(i.id, { kind: 'draw', partner: o.id }); res.set(o.id, { kind: 'business', partner: i.id }); }
    else { res.set(o.id, { kind: 'to_business', partner: i.id }); res.set(i.id, { kind: 'business', partner: o.id }); }
  }
  return res;
}
