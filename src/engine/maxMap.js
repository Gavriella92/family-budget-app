// Max lines from the new engine, read the way the old engine (israeli-bank-scrapers 6.13,
// lib/scrapers/max.js + lib/helpers/transactions.js) read them – so they come out identical:
// same reference numbers ("<arn>_<installment>"), charge date, installments, pending status,
// memo and raw details (interest). Runs inside the engine worker (TZ=Asia/Jerusalem).

// the old engine's plan names (MaxPlanName)
const NORMAL_PLANS = new Set(['חיוב עסקות מיידי', 'רגילה', 'חיוב חודשי', 'דחוי חודש', 'דחוי לחיוב החודשי', 'מימון לרכישה עתידית', 'תשלום חודשי',
  'דחוי חודש תשלומים', 'עסקת 30 פלוס', 'דחוי חודשיים', "דחוי 2 ח' תשלומים", 'סל מצטבר', 'אינטרנט/חו"ל', 'חודשי + ריבית', 'פריסת העסקה הדחויה',
  'כרטיס חליפי', 'פרעון מוקדם', 'דמי כרטיס', 'חיוב ארנק מטח', 'חלוקת חיוב חודשי']);
const INSTALLMENT_PLANS = new Set(['תשלומים', 'קרדיט', 'קרדיט-מחוץ למסגרת']);

function installmentsOf(comments) {
  if (!comments) return undefined;
  const m = String(comments).match(/\d+/g);
  if (!m || m.length < 2) return undefined;
  return { number: parseInt(m[0], 10), total: parseInt(m[1], 10) };
}

function typeOf(planName, planTypeId) {
  const name = String(planName || '').replace('\t', ' ').trim();
  if (NORMAL_PLANS.has(name)) return 'normal';
  if (INSTALLMENT_PLANS.has(name)) return 'installments';
  if (planTypeId === 2 || planTypeId === 3) return 'installments';
  return 'normal'; // (the old engine threw on an unknown plan; a normal line is the safer reading)
}

function currencyOf(id) {
  return { 376: 'ILS', 840: 'USD', 978: 'EUR' }[id];
}

function memoOf({ comments, fundsTransferReceiverOrTransfer, fundsTransferComment, promotionClub, promotionAmount }) {
  let memo = comments;
  if (fundsTransferReceiverOrTransfer) {
    memo = comments ? `${comments} ${fundsTransferReceiverOrTransfer}` : fundsTransferReceiverOrTransfer;
    memo = fundsTransferComment ? `${memo}: ${fundsTransferComment}` : memo;
  }
  const promotion = [promotionClub, promotionAmount].filter((v) => v != null && v !== '').join(': ');
  return promotion ? [memo, promotion].filter(Boolean).join(' | ') : memo;
}

function clean(v) {
  if (Array.isArray(v)) return v.map(clean);
  if (v && typeof v === 'object') {
    return Object.fromEntries(Object.entries(v)
      .filter(([, x]) => !(x === null || x === undefined || x === '' || (Array.isArray(x) && x.length === 0)))
      .map(([k, x]) => [k, clean(x)]));
  }
  return v;
}

const iso = (s) => new Date(s).toISOString();

/** like moment(date).add(n, 'month') in local time (the 31st → the month's last day) */
function addMonths(isoDate, n) {
  const d = new Date(isoDate);
  const day = d.getDate();
  const t = new Date(d.getFullYear(), d.getMonth() + n, 1, d.getHours(), d.getMinutes(), d.getSeconds(), d.getMilliseconds());
  const last = new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate();
  t.setDate(Math.min(day, last));
  return t.toISOString();
}

export function mapMaxRow(raw) {
  const pending = raw.paymentDate === null || raw.paymentDate === undefined;
  const installments = installmentsOf(raw.comments);
  const arn = raw.dealData?.arn;
  return {
    type: typeOf(raw.planName, raw.planTypeId),
    date: iso(raw.purchaseDate),
    processedDate: iso(pending ? raw.purchaseDate : raw.paymentDate),
    originalAmount: -raw.originalAmount,
    originalCurrency: raw.originalCurrency,
    chargedAmount: -raw.actualPaymentAmount,
    chargedCurrency: currencyOf(raw.paymentCurrency),
    description: String(raw.merchantName ?? '').trim(),
    memo: memoOf(raw),
    installments,
    identifier: installments ? `${arn}_${installments.number}` : arn,
    status: pending ? 'pending' : 'completed',
    rawTransaction: clean(raw),
  };
}

/** txns from the new engine (each with rawTransaction = Max's own row) → the old engine's lines */
export function remapMax(txns, startDate) {
  const start = new Date(startDate).getTime();
  return txns
    .map((t) => t.rawTransaction)
    .filter((raw) => raw && raw.planName) // summary rows have no plan
    .map(mapMaxRow)
    .map((t) => (t.type === 'installments' && t.installments?.number > 1
      ? { ...t, date: addMonths(t.date, t.installments.number - 1) } // installment N is "bought" N-1 months later
      : t))
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
    .filter((t) => new Date(t.date).getTime() >= start);
}
