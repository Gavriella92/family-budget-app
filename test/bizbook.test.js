// The business book: categories learned by wording, events with suppliers (what's left to pay), suggestions
// near the event date, home↔business transfers kept out of the business's income and expenses.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import { migrate } from '../src/db.js';
import { ruleKey, bizLines, bizEvent, setBizTx, bizSummary, bizMonth, eventsWithTotals } from '../src/bizbook.js';

const url = process.env.TEST_DATABASE_URL;

test('rule key: wording without numbers; PayBox/Bit also by who', () => {
  assert.equal(ruleKey({ description: 'אולמי הגן 12345', memo: 'x' }), 'אולמי הגן');
  assert.equal(ruleKey({ description: 'פייבוקס', memo: 'דיג׳יי רון' }), 'פייבוקס|דיג יי רון');
});

test('events: suppliers, paid and left, suggestions, learning, transfers apart', { skip: !url }, async () => {
  const pool = new pg.Pool({ connectionString: url });
  try {
    await migrate(pool);
    await pool.query(`DELETE FROM biz_tx; DELETE FROM biz_rules; DELETE FROM biz_events; DELETE FROM transactions WHERE provider IN ('leumi', 'hapoalim') AND dedupe_key LIKE 'bz-%'`);
    await pool.query(`INSERT INTO app_meta (key, value) VALUES ('business_accounts', '["leumi|8_61"]') ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value`);
    const today = new Date();
    const d = (k) => new Date(today.getTime() + k * 864e5).toISOString();
    const ins = async (key, prov, acct, k, desc, amt, memo = null) => (await pool.query(
      `INSERT INTO transactions (provider, account_number, dedupe_key, status, txn_date, description, memo, original_amount, charged_amount)
       VALUES ($1, $2, $3, 'completed', $4, $5, $6, $7, $7) RETURNING id`, [prov, acct, `bz-${key}`, d(k), desc, memo, amt])).rows[0].id * 1;
    const dj = await ins('dj', 'leumi', '8_61', -1, 'פייבוקס', -1000, 'דיג׳יי רון');
    const hall = await ins('hall', 'leumi', '8_61', -1, 'אולמי הגן 555', -2500);
    const tickets = await ins('tk', 'leumi', '8_61', 0, 'ביט', 6000, 'נועה');
    await ins('home-out', 'hapoalim', '1844', 0, 'העברה לחשבון', -3000);
    const fromHome = await ins('home-in', 'leumi', '8_61', 0, 'העברה מחשבון', 3000);
    const cats = Object.fromEntries((await pool.query('SELECT name, id FROM biz_categories')).rows.map((r) => [r.name, r.id]));

    const lines = await bizLines(pool);
    assert.equal(lines.find((t) => t.id === fromHome).transfer, 'from_home');

    const ev = (await pool.query(`INSERT INTO biz_events (name, event_date) VALUES ('מסיבת חנוכה', (now() + interval '10 days')::date) RETURNING id`)).rows[0].id;
    const djLine = (await pool.query(`INSERT INTO biz_event_lines (event_id, name, category_id, amount) VALUES ($1, 'דיג׳יי', $2, 3000) RETURNING id`, [ev, cats['דיג׳יי ומוזיקה']])).rows[0].id;

    let e = await bizEvent(pool, ev);
    assert.deepEqual(e.suggest.map((t) => t.id).sort(), [dj, hall, tickets].sort()); // not the transfer
    await setBizTx(pool, dj, { event_id: ev, line_id: djLine });
    await setBizTx(pool, hall, { event_id: ev, category_id: cats['אולם ומקום'] });
    await setBizTx(pool, tickets, { event_id: ev, category_id: cats['הכנסות מאירועים'] });
    e = await bizEvent(pool, ev);
    assert.deepEqual([e.income, e.expenses, e.profit, e.toPay], [6000, 3500, 2500, 2000]);
    assert.equal(e.suppliers[0].paid, 1000);
    const djc = e.byCat.find((c) => c.name === 'דיג׳יי ומוזיקה');
    assert.deepEqual([djc.out, djc.owed, djc.n], [1000, 2000, 1]);
    assert.equal(e.byCat.find((c) => c.name === 'הכנסות מאירועים').in, 6000);
    assert.equal(e.transactions.find((t) => t.id === dj).category_id, cats['דיג׳יי ומוזיקה']); // from its supplier line

    // the next payment to the same DJ: category learned, and suggested as the DJ again
    const dj2 = await ins('dj2', 'leumi', '8_61', 2, 'פייבוקס', -2000, 'דיג׳יי רון');
    const l2 = (await bizLines(pool)).find((t) => t.id === dj2);
    assert.equal(l2.category_id, cats['דיג׳יי ומוזיקה']);
    assert.equal(l2.category_auto, true);
    assert.equal((await bizEvent(pool, ev)).suggest[0].line_hint, djLine);

    const s = await bizSummary(pool);
    assert.equal(s.next.id, ev);
    assert.equal(s.toPay, 2000);
    const mo = await bizMonth(pool);
    assert.equal(mo.fromHome >= 3000, true);
    assert.equal(mo.in >= 6000 && !mo.transactions.some((t) => t.transfer && t.category_id), true);
    assert.equal((await eventsWithTotals(pool))[0].lines, 3);
  } finally {
    // leave the shared test database as it was (other test files run alongside)
    await pool.query(`DELETE FROM biz_tx; DELETE FROM biz_rules; DELETE FROM biz_events; DELETE FROM transactions WHERE dedupe_key LIKE 'bz-%'; DELETE FROM app_meta WHERE key='business_accounts'`);
    await pool.end();
  }
});
