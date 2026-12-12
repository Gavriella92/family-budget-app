// Bills read from email: the PDF text → lines, total, payments; payments → the charges that paid them.
// The texts below are made up in the shape pdftotext -layout gives for each format.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import { parseTaktzivit, parseEpr, parseAmisragas, formatOf, sourceName, linkBills, billsOfTx } from '../src/bills.js';

const RLE = '‫'; const PDF = '‬'; const LRM = '‎'; const RLM = '‏';
const he = (s) => `${RLE}${s}${PDF}`;

const VAAD = `
                                                    ${he('ועד מקומי דוגמה')}
                                            ${he('פרטי הלקוח')}                         ${he('פרטי המסמך')}
                             ${he('ישראל ישראלי')}                                 ${he('כרטיס חיוב')}
                                                                    ${he('מס׳: 123456')}
                                                ${he('לחודש 11/26')}
${he('סה״כ')}                ${he('מחיר')}         ${he('כמות')}                         ${he('תיאור')}
${RLM}100.00${RLM}₪                                                     ${he('שמירה עבור 11/26')}
            ${he('מונה מים 1111 קריאה מ31/10/26: 500.5 צריכה: 20 מס\' נפשות: 4')}
${RLM}50.00${RLM}₪         ${RLM}5.00${RLM}₪         10                       ${he('מים תעריף א')}
${RLM}210.00${RLM}₪                 ${he("חישוב מיסים 100 מ''ר סה''כ + 205.00 ₪ הצמדה = 210.00 ₪")}
  ${RLM}360.00${RLM}₪                             ${he('סה״כ למסמך')}
${RLM}360.00${RLM}₪                   25.11.2026                ${he('תשלום צפוי באמצעות )( MAX VISA***1234')}
                                       ${he('תאריך אחרון לתשלום החשבון 25/11/26')}
`;

const COUNCIL = `
                                      ${he('11-12/26')}
                                  0.000        0.00                 120.00            ${he('מגורים 180 -')}           180
                 ${he('חיוב תקופתי 1000 11/26 הנחת הק 25')}                             ${he('ארנונה')}       1010                  1,000.00
                                         ${he('חיוב תקופתי')}                                ${he('ביוב')}      1020                    225.00
                                           ${he('הנחת ה.ק')}                                    0         0                    -25.00
                                            999999                                                                1,200.00
                                                                     23/11/2026
                                                                               ${he("הגביה בהו''ק חודשית ב 23/11/2026 וב15/12/2026")}
                                                                             ${he('.חיוב הביוב במגורים לפי צריכות של חודשים 08-09/26')}
   0.00       ${he('יתרת חוב ללא שובר זה:')}
                                                                ${he('בסך 1,200.00 הסכום יגבה בשני תשלומים תגבה לא לפני 23/11/26')}
`;

const ELEC = `
                                                                                                                  ${he('ריכוז חשבון החשמל')}
        ${he('בחשבון זה חסכת 50 ₪')}                                             ₪                    500.00                   ${he('סה"כ חיוב בגין צריכת חשמל')}
                                                                        ₪                    -35.00                               ${he('סה"כ הנחה')}
                                                                        ₪                      30.0                         ${he('חיובים/זיכויים נוספים')}
                                                                        ₪                    495.00                      ${he('סה"כ לתשלום לפני מע"מ')}
                                                                        ₪                     89.10                               ${he('מע״מ 18.00%')}
                                                                        ₪                    584.10                               ${he('סה"כ לתשלום')}
                                                         ${he('החשבון ישלח לחיוב כ-3 ימים לאחר מועד הפקת החשבונית באמצעות כרטיס אשראי המסתיים ב-1234')}
       465.00                    7.0%                 500.00             50.00                  1,000.00                  ${he('חיוב:31.10.26 - 01.10.26')}
`;

test('local committee bill: lines, total, the card payment', () => {
  const b = parseTaktzivit(VAAD);
  assert.equal(b.period, '11/26');
  assert.equal(b.total, 360);
  assert.deepEqual(b.items.map((i) => [i.label, i.amount]), [['שמירה', 100], ['מים תעריף א', 50], ['מיסי ועד', 210]]);
  assert.equal(b.items[1].detail, '10 מ"ק × ₪5');
  assert.equal(b.items[2].detail, '100 מ"ר');
  assert.deepEqual(b.payments, [{ date: '2026-11-25', amount: 360, via: 'MAX VISA 1234' }]);
});

test('council voucher: two months, split into the two monthly payments', () => {
  const b = parseEpr(COUNCIL);
  assert.equal(b.period, '11-12/26');
  assert.equal(b.total, 1200);
  assert.deepEqual(b.items.map((i) => [i.label, i.amount]), [['ארנונה', 1000], ['אגרת ביוב', 225], ['הנחת הוראת קבע', -25]]);
  assert.equal(b.items[0].detail, '120 מ"ר');
  assert.deepEqual(b.payments.map((p) => [p.date, p.amount]), [['2026-11-23', 600], ['2026-12-15', 600]]);
  assert.equal(b.info.debt, 0);
});

test('electricity: the summary lines add up to the total, kWh on the usage line', () => {
  const b = parseAmisragas(ELEC, { received: '2026-11-16' });
  assert.equal(b.total, 584.1);
  assert.equal(b.period, '01.10–31.10.26');
  assert.deepEqual(b.items.map((i) => i.amount), [500, -35, 30, 89.1]);
  assert.equal(Math.round(b.items.reduce((a, i) => a + i.amount, 0) * 100) / 100, 584.1);
  assert.match(b.items[0].detail, /קוט"ש/);
  assert.deepEqual(b.payments, [{ date: '2026-11-19', amount: 584.1, via: 'כרטיס 1234', approx: true }]);
});

test('which mails are bills', () => {
  assert.equal(formatOf('sender@send.tak.co.il', 'כרטיס חיוב לחודש 11/26 ממתין לצפייה'), 'taktzivit');
  assert.equal(formatOf('ShomronShovar@eprsys.co.il', 'שובר תקופתי מועצה'), 'epr');
  assert.equal(formatOf('doNotReply@eprsys.co.il', 'התחברות מהירה - תיק תושב'), null);
  assert.equal(formatOf('NOREPLY@amisragas.co.il', 'חשבון חשמל - אמישראגז Energy'), 'amisragas');
  assert.equal(formatOf('invoice11@amisragas.co.il', 'לקוח יקר, מצורף הסכם'), null);
  assert.equal(sourceName('epr', 'מחלקת הגביה מועצה אזורית דוגמה'), 'מועצה אזורית דוגמה');
});

// ---- linking payments to charges (needs a throwaway Postgres: TEST_DATABASE_URL=…) ----
const url = process.env.TEST_DATABASE_URL;
let pool;
before(async () => {
  if (!url) return;
  pool = new pg.Pool({ connectionString: url });
  const { migrate } = await import('../src/db.js');
  await migrate(pool);
  await pool.query('TRUNCATE bills');
});
after(async () => pool && pool.end());

test('each payment is linked to its own charge', { skip: !url }, async () => {
  const tx = async (provider, date, amount, extra = {}) => (await pool.query(
    `INSERT INTO transactions (provider, account_number, dedupe_key, status, txn_date, description, original_amount, charged_amount, exclude_reason)
     VALUES ($1, '1234', $2, 'completed', $3, 'x', $4, $4, $5) RETURNING id`,
    [provider, `bills-test-${Math.random()}`, date, -amount, extra.exclude ?? null])).rows[0].id;
  const nov = await tx('hapoalim', '2026-11-23T10:00:00Z', 600);
  const dec = await tx('hapoalim', '2026-12-16T10:00:00Z', 600);
  await tx('hapoalim', '2026-11-24T10:00:00Z', 600, { exclude: 'card_settlement' });
  const vaad = await tx('max', '2026-11-25T10:00:00Z', 360);
  await pool.query(`INSERT INTO bills (message_id, format, source, received_at, total, payments) VALUES
    ('m1', 'epr', 'מועצה', '2026-11-08', 1200, '[{"date":"2026-11-23","amount":600},{"date":"2026-12-15","amount":600}]'),
    ('m2', 'taktzivit', 'ועד', '2026-11-09', 360, '[{"date":"2026-11-25","amount":360}]')`);
  assert.equal(await linkBills(pool), 3);
  const [c1] = await billsOfTx(pool, nov);
  assert.equal(c1.payment_index, 1);
  assert.equal(c1.payment_count, 2);
  assert.equal((await billsOfTx(pool, dec))[0].payment_index, 2);
  assert.equal((await billsOfTx(pool, vaad))[0].source, 'ועד');
  // a charge that's gone (pending replaced by final) is unlinked and the payment looks again
  await pool.query('DELETE FROM transactions WHERE id=$1', [vaad]);
  const vaad2 = await tx('max', '2026-11-26T10:00:00Z', 360);
  assert.equal(await linkBills(pool), 1);
  assert.equal((await billsOfTx(pool, vaad2)).length, 1);
});
