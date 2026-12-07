// Choose the engine:  node src/cli/engine.js max new   |   node src/cli/engine.js all new   |   node src/cli/engine.js show
import { createPool } from '../db.js';
import { configuredProviders } from '../providers.js';
import { engineSettings, engineFor, setEngine } from '../engine/choose.js';

const [who, engine] = process.argv.slice(2);
const pool = createPool();
try {
  if (who && who !== 'show') await setEngine(pool, { account: who === 'all' ? null : who, engine });
  const s = await engineSettings(pool);
  for (const p of await configuredProviders(pool)) console.log(`${p.id.padEnd(14)} ${engineFor(s, p)}`);
} catch (e) { console.log(`✗ ${e.message}`); process.exitCode = 1; } finally { await pool.end(); }
