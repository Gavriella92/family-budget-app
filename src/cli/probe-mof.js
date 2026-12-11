// One-off look at the Ministry of Finance's public data (Gemel-Net / Pension-Net on data.gov.il), before
// building the comparison of tracks: which datasets there are, their fields, and the rows of our own funds.
// Nothing is saved or sent anywhere except these reads from data.gov.il.
// Usage on the server:  cd ~/family-budget && sudo docker compose run --rm sync node src/cli/probe-mof.js [fund codes…]
const API = process.env.MOF_API || 'https://data.gov.il/api/3/action'; // (another address: for testing)
const codes = process.argv.slice(2).length ? process.argv.slice(2) : ['15424', '1350'];
const get = async (path) => {
  const r = await fetch(`${API}/${path}`, { headers: { 'User-Agent': 'Mozilla/5.0 family-budget', Accept: 'application/json' } });
  if (!r.ok) throw new Error(`${r.status} ${path.slice(0, 80)}`);
  const j = await r.json();
  if (!j.success) throw new Error(`not success: ${path.slice(0, 80)}`);
  return j.result;
};
const short = (v) => (typeof v === 'string' ? v.slice(0, 40) : v);

const seen = new Map();
for (const q of ['gemelnet', 'pensyanet', 'גמל נט', 'פנסיה נט', 'קופות גמל תשואות', 'קרנות פנסיה תשואות']) {
  try {
    const r = await get(`package_search?q=${encodeURIComponent(q)}&rows=8`);
    for (const p of r.results) if (!seen.has(p.name)) seen.set(p.name, p);
  } catch (e) { console.log(`search "${q}": ${e.message}`); }
}
console.log(`${seen.size} datasets:\n`);
const resources = [];
for (const p of seen.values()) {
  console.log(`• ${p.name} – ${short(p.title)}`);
  for (const r of p.resources || []) {
    console.log(`    ${r.id} ${r.format || ''} ${r.datastore_active ? 'API' : ''} ${short(r.name || '')}`);
    if (r.datastore_active) resources.push({ id: r.id, name: `${p.name}/${short(r.name || '')}` });
  }
}
for (const r of resources.slice(0, 8)) {
  console.log(`\n══ ${r.name} (${r.id})`);
  try {
    const s = await get(`datastore_search?resource_id=${r.id}&limit=1`);
    console.log(`  rows: ${s.total}`);
    console.log(`  fields: ${s.fields.map((f) => f.id).filter((f) => f !== '_id').join(', ')}`);
    if (s.records[0]) console.log(`  example: ${JSON.stringify(Object.fromEntries(Object.entries(s.records[0]).map(([k, v]) => [k, short(v)])))}`);
    for (const c of codes) {
      const f = await get(`datastore_search?resource_id=${r.id}&q=${encodeURIComponent(c)}&limit=3&sort=_id desc`).catch(() => null);
      const hit = f?.records?.find((x) => Object.values(x).some((v) => String(v) === c));
      if (hit) console.log(`  ${c}: ${JSON.stringify(Object.fromEntries(Object.entries(hit).map(([k, v]) => [k, short(v)])))}`);
    }
  } catch (e) { console.log(`  ${e.message}`); }
}
process.exit(0);
