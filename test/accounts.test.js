// Moving the .env logins into the app: same ids, app copy wins, a removed one does not come back from .env
import { test } from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import { migrate } from '../src/db.js';
import { configuredProviders, importEnvAccounts, ignoreEnv, nextAccountId } from '../src/providers.js';

const url = process.env.TEST_DATABASE_URL;
process.env.CREDENTIALS_KEY ||= 'a'.repeat(64);

test('.env logins move into the app and can then be removed', { skip: !url }, async () => {
  const pool = new pg.Pool({ connectionString: url });
  try {
    await migrate(pool);
    await pool.query(`DELETE FROM accounts; DELETE FROM app_meta WHERE key IN ('env_ignored', 'account_labels')`);
    const env = { HAPOALIM_USER_CODE: 'u', HAPOALIM_PASSWORD: 'p', CAL_USERNAME: 'a', CAL_PASSWORD: 'b', CAL_2_USERNAME: 'c', CAL_2_PASSWORD: 'd', CAL_2_LABEL: 'כאל גבריאלה' };
    let list = await configuredProviders(pool, env);
    assert.deepEqual(list.map((p) => [p.id, p.source]), [['hapoalim', 'env'], ['visaCal', 'env'], ['visaCal_2', 'env']]);

    assert.deepEqual(await importEnvAccounts(pool, env), ['hapoalim', 'visaCal', 'visaCal_2']);
    list = await configuredProviders(pool, env);
    assert.deepEqual(list.map((p) => [p.id, p.source, p.label]), [['hapoalim', 'app', 'בנק הפועלים'], ['visaCal', 'app', 'כאל'], ['visaCal_2', 'app', 'כאל גבריאלה']]);
    assert.deepEqual(list[0].credentials, { userCode: 'u', password: 'p' });
    assert.deepEqual(await importEnvAccounts(pool, env), []); // nothing twice

    // removed in the app → gone, even though .env still has it; adding Cal again reuses its id
    await pool.query(`DELETE FROM accounts WHERE id='visaCal'`);
    await ignoreEnv(pool, 'visaCal', env);
    assert.deepEqual((await configuredProviders(pool, env)).map((p) => p.id), ['hapoalim', 'visaCal_2']);
    assert.equal(await nextAccountId(pool, 'visaCal', env), 'visaCal');
  } finally { await pool.end(); }
});
