// When the scheduler syncs (Israel time). Set from the app (app_meta 'sync_times');
// SYNC_TIMES in .env / the 3 defaults until the family changes them.
const DEFAULT = '07:40,13:40,20:40';
const HM = /^([01]\d|2[0-3]):[0-5]\d$/;

export function parseTimes(s) {
  const out = [...new Set(String(s || '').split(',').map((t) => t.trim()).map((t) => (/^\d:\d\d$/.test(t) ? `0${t}` : t)).filter((t) => HM.test(t)))];
  return out.sort();
}

export async function getSyncTimes(pool) {
  const row = (await pool.query(`SELECT value FROM app_meta WHERE key='sync_times'`)).rows[0];
  const t = parseTimes(row?.value);
  return t.length ? t : parseTimes(process.env.SYNC_TIMES || DEFAULT);
}

/** 1–6 times, "HH:MM", at least an hour apart (a sync takes a few minutes; the banks don't like being hammered). */
export async function setSyncTimes(pool, times) {
  const t = parseTimes((times || []).join(','));
  if (!t.length || t.length > 6 || t.length !== (times || []).length) throw new Error('שעות לא תקינות');
  const min = (x) => Number(x.slice(0, 2)) * 60 + Number(x.slice(3));
  for (let i = 1; i < t.length; i++) if (min(t[i]) - min(t[i - 1]) < 60) throw new Error('צריך לפחות שעה בין סנכרון לסנכרון');
  await pool.query(`INSERT INTO app_meta (key, value) VALUES ('sync_times', $1) ON CONFLICT (key) DO UPDATE SET value=$1`, [t.join(',')]);
  return t;
}
