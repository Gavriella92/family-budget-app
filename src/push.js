import webpush from 'web-push';

let configured = false;

/** VAPID keys are generated once and kept in the DB. */
export async function vapidPublicKey(pool) {
  await configure(pool);
  return (await pool.query(`SELECT value FROM app_meta WHERE key='vapid_public'`)).rows[0].value;
}

async function configure(pool) {
  if (configured) return;
  const get = async (k) => (await pool.query('SELECT value FROM app_meta WHERE key=$1', [k])).rows[0]?.value;
  let pub = await get('vapid_public');
  let priv = await get('vapid_private');
  if (!pub || !priv) {
    const keys = webpush.generateVAPIDKeys();
    await pool.query(`INSERT INTO app_meta (key, value) VALUES ('vapid_public', $1), ('vapid_private', $2) ON CONFLICT (key) DO NOTHING`, [keys.publicKey, keys.privateKey]);
    pub = await get('vapid_public');
    priv = await get('vapid_private');
  }
  webpush.setVapidDetails(process.env.VAPID_SUBJECT || 'mailto:family-budget@example.com', pub, priv);
  configured = true;
}

/** Send to every subscribed device (both of you). Dead subscriptions are removed. */
export async function sendToAll(pool, payload) {
  await configure(pool);
  const subs = (await pool.query('SELECT * FROM push_subscriptions')).rows;
  let sent = 0;
  for (const s of subs) {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: s.keys }, JSON.stringify(payload), { TTL: 24 * 3600, urgency: 'normal' });
      await pool.query('UPDATE push_subscriptions SET last_ok_at = now() WHERE id = $1', [s.id]);
      sent++;
    } catch (e) {
      if (e.statusCode === 404 || e.statusCode === 410) await pool.query('DELETE FROM push_subscriptions WHERE id = $1', [s.id]);
      else console.error(`push to subscription ${s.id} failed: ${e.statusCode ?? ''} ${e.message}`);
    }
  }
  return { sent, devices: subs.length };
}
