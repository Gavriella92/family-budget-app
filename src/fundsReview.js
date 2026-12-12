// The quarterly look at the savings: one notification, every three months – each track against similar ones,
// the fees, and where the family's money is spread (shares / abroad / dollar). It says "nothing to do" when
// there is nothing to do; it marks a track only by the same fixed rules as the compare page.
const Q = 91 * 24 * 3600 * 1000;
const pc = (x) => `${Math.round(x)}%`;

/** From compareTracks' answer (with the balances) → the words of the notification */
export function reviewSummary(c) {
  const groups = (c.groups || []).filter((g) => g.found);
  if (!groups.length) return null;
  const lines = []; const flagged = [];
  const short = (g) => String(g.me.name || g.track || '').replace(/\s*[-–]\s*/g, ' ').replace(/\s+/g, ' ').trim();
  for (const g of groups) {
    const t = g.verdict;
    const where = t.third === 'top' ? 'בין הטובים' : t.third === 'middle' ? 'באמצע' : t.third === 'bottom' ? 'בתחתית' : '';
    const fee = t.fees === 'high' ? ' · ד״נ גבוהים' : '';
    const bad = t.move === 'yes' || t.fees === 'high';
    if (bad) flagged.push(short(g));
    lines.push(`${bad ? '⚠️' : t.move === 'check' ? '🟡' : '✓'} ${short(g)}${where ? ` – ${where}${t.place ? ` (${t.place}/${t.of})` : ''}` : ''}${fee}`);
  }
  // where the money is: weighted by balance, from what each track holds
  let w = 0; const sum = { stock: 0, foreign: 0, fx: 0 }; const wk = { stock: 0, foreign: 0, fx: 0 };
  for (const g of groups) {
    const p = g.mine?.profile; const b = Number(g.balance) || 0;
    if (!p || !b) continue;
    w += b;
    for (const k of ['stock', 'foreign', 'fx']) if (p[k] !== null && p[k] !== undefined) { sum[k] += p[k] * b; wk[k] += b; }
  }
  const spread = w ? ['stock', 'foreign', 'fx'].filter((k) => wk[k]).map((k) => `${pc(sum[k] / wk[k])} ${k === 'stock' ? 'מניות' : k === 'foreign' ? 'בחו״ל' : 'בדולר'}`).join(' · ') : '';
  const title = flagged.length ? `📊 בדיקת החסכונות: כדאי להציץ ב${flagged.length === 1 ? flagged[0] : `${flagged.length} מסלולים`}`
    : '📊 בדיקת החסכונות: הכול תקין – אין מה לעשות';
  const body = [...lines, spread ? `הפיזור שלכם: ${spread}` : null].filter(Boolean).join('\n');
  return { title, body, flagged };
}

/** Send the look now (and remember when) */
export async function sendReview(pool) {
  const { savingsView } = await import('./clal.js');
  const { mofData, compareTracks } = await import('./mof.js');
  const v = await savingsView(pool);
  const items = v.people.flatMap((pp) => pp.items.map((x) => ({
    kind: x.kind, track: x.track, fund: x.fund, balance: x.balance, whose: pp.label,
    myFee: x.deposits?.fees?.find((f) => f.percent)?.percent ?? null,
  })));
  if (!items.length) return null;
  const s = reviewSummary(compareTracks(await mofData(), items));
  if (!s) return null;
  const { sendToAll } = await import('./push.js');
  await sendToAll(pool, { title: s.title, body: s.body, url: '/#compare', tag: 'funds-review' });
  await pool.query(`INSERT INTO app_meta (key, value) VALUES ('funds_review_at', $1)
    ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`, [new Date().toISOString()]);
  return s;
}

/** Once a quarter (checked by the scheduler; the first one a quarter after the savings first came in) */
export async function maybeQuarterlyReview(pool, now = new Date()) {
  const last = (await pool.query(`SELECT value FROM app_meta WHERE key='funds_review_at'`)).rows[0]?.value;
  if (!last) {
    // start counting from now – the first look comes in three months
    const any = (await pool.query('SELECT 1 FROM savings_snapshots LIMIT 1')).rowCount;
    if (any) await pool.query(`INSERT INTO app_meta (key, value) VALUES ('funds_review_at', $1) ON CONFLICT (key) DO NOTHING`, [now.toISOString()]);
    return null;
  }
  if (now - new Date(last) < Q) return null;
  return sendReview(pool);
}

export const nextReview = (last) => (last ? new Date(new Date(last).getTime() + Q).toISOString() : null);
