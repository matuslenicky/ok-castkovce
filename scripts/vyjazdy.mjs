// Podklady pre 3D mapu výjazdov v kanáli rodičov:
//   data/trasy.json    – trasa autom z Častkoviec ku každému ihrisku súpera (OSRM, zjednodušená čiara), z data/stadiony.json
//   data/tabulky.json  – tabuľka súťaže každého nášho tímu zo Sportnetu (poradie súpera v tabuľke)
//   media/stadiony/    – ortofoto ihriska zhora (ZBGIS, © GKÚ Bratislava, NLC, licencia CC BY 4.0), potom
//                        python -I scripts/images.py ich nespracúva – webp robí scripts/stadiony-foto.py
//   node scripts/vyjazdy.mjs            – doplní chýbajúce
//   FULL=1 node scripts/vyjazdy.mjs     – všetko znova (tabuľky sa sťahujú vždy)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const API = 'https://sutaze.api.sportnet.online/api/v2';
const WMS = 'https://zbgisws.skgeodesy.sk/zbgis_ortofoto_wms/service.svc/get';
const FULL = !!process.env.FULL;
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
const rd = (f, d) => (fs.existsSync(path.join(ROOT, 'data', f)) ? JSON.parse(fs.readFileSync(path.join(ROOT, 'data', f), 'utf8')) : d);
async function get(url, as = 'json', tries = 3) {
  for (let i = 1; ; i++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(30000) });
      if (!r.ok) throw new Error(`${r.status} ${url.slice(0, 120)}`);
      return as === 'json' ? await r.json() : Buffer.from(await r.arrayBuffer());
    } catch (e) {
      if (i >= tries) throw e;
      await sleep(1500 * i);
    }
  }
}

const st = rd('stadiony.json', { ihriska: {}, domov: null });
const sn = rd('sportnet.json', { matches: [], teams: {} });
const HOME = st.domov || [17.7835948, 48.6880059];
// ručné spresnenie polohy (data/ihriska-oprava.json) – ortofoto a trasa idú k skutočnému ihrisku
const opr = rd('ihriska-oprava.json', { geo: {} });
const geoOf = (id, g) => opr.geo?.[id] || g.geo;

// ---- trasy ----
const trasy = FULL ? {} : rd('trasy.json', {});
let n = 0;
for (const [id, g] of Object.entries(st.ihriska)) {
  if (!g.geo || trasy[id]) continue;
  try {
    const r = await get(`https://router.project-osrm.org/route/v1/driving/${HOME.join(',')};${g.geo.join(',')}?overview=simplified&geometries=geojson`);
    const c = r.routes?.[0]?.geometry?.coordinates;
    if (c?.length) { trasy[id] = c.map(([x, y]) => [Math.round(x * 1e5) / 1e5, Math.round(y * 1e5) / 1e5]); n++; }
  } catch (e) { console.warn('  ! trasa', g.nazov, e.message); }
  await sleep(1100);
}
fs.writeFileSync(path.join(ROOT, 'data', 'trasy.json'), JSON.stringify(trasy));
console.log(`trasy: ${n} nových, ${Object.keys(trasy).length} spolu, ${(JSON.stringify(trasy).length / 1024).toFixed(0)} kB`);

// ---- tabuľky (súťaž tímu = súťaž posledného ligového zápasu, nie pohár) ----
const tabulky = {};
for (const slug of Object.keys(sn.teams || {})) {
  const ms = sn.matches.filter((m) => m.team === slug && m.played && !/cup|pohár/i.test(`${m.competition} ${m.part}`)).sort((a, b) => b.date.localeCompare(a.date));
  if (!ms.length) continue;
  try {
    const d = await get(`${API}/matches/${ms[0].id}`);
    const c = d.competitionId || d.competition?._id, p = d.partId || d.competitionPart?._id;
    const r = await get(`${API}/public/competitions/${c}/parts/${p}/results`);
    const rows = (r.results || []).map((x, i) => ({
      poz: i + 1, tim: x.team?.name || '', klub: x.team?.organization?._id || '',
      z: x.stats?.matches?.played ?? 0, v: x.stats?.matches?.won ?? 0, r: x.stats?.matches?.draw ?? 0, p: x.stats?.matches?.lost ?? 0,
      skore: `${x.stats?.goals?.given ?? 0}:${x.stats?.goals?.received ?? 0}`, body: x.stats?.points ?? 0,
    }));
    // prípravky výsledky nemajú – tabuľka samých núl nedáva zmysel
    if (rows.length && rows.some((x) => x.z > 0 && (x.body > 0 || x.skore !== '0:0'))) tabulky[slug] = { sutaz: d.competitionPart?.name || d.competition?.name || ms[0].competition, rows };
  } catch (e) { console.warn('  ! tabuľka', slug, e.message); }
  await sleep(400);
}
tabulky._stiahnute = new Date().toISOString();
fs.writeFileSync(path.join(ROOT, 'data', 'tabulky.json'), JSON.stringify(tabulky, null, 1));
console.log(`tabuľky: ${Object.keys(tabulky).length - 1} tímov`);

// ---- ortofoto zhora (640 × 400 px, okolo bodu ihriska ~440 × 275 m) ----
const dir = path.join(ROOT, 'media', 'stadiony');
fs.mkdirSync(dir, { recursive: true });
const merc = ([lo, la]) => [lo * 20037508.34 / 180, Math.log(Math.tan(Math.PI / 4 + la * Math.PI / 360)) * 6378137];
let f = 0;
const shots = [...Object.entries(st.ihriska).map(([id, g]) => [id, geoOf(id, g)]), ['castkovce', HOME]];
for (const [id, geo] of shots) {
  const file = path.join(dir, id + '.jpg');
  if (!geo || (!FULL && fs.existsSync(file))) continue;
  const [x, y] = merc(geo), w = 330, h = 206;
  const url = `${WMS}?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=1&STYLES=&CRS=EPSG:3857&BBOX=${[x - w, y - h, x + w, y + h].map(Math.round).join(',')}&WIDTH=640&HEIGHT=400&FORMAT=image/jpeg`;
  try { fs.writeFileSync(file, await get(url, 'buf')); f++; } catch (e) { console.warn('  ! ortofoto', id, e.message); }
  await sleep(300);
}
console.log(`ortofoto: ${f} nových v media/stadiony/`);

// ---- kluby súperov: regionálny zväz a družstvá v aktuálnej sezóne (Sportnet) -> data/kluby.json ----
const SEZONA = sn.season || '2026/2027';
const kluby = FULL ? {} : rd('kluby.json', {});
let kn = 0;
for (const [id, k] of Object.entries(st.kluby || {})) {
  if (kluby[id]?.sezona === SEZONA) continue;
  try {
    const ppo = await get(`https://api.sportnet.online/v1/ppo/${encodeURIComponent(id)}`);
    const rel = (ppo.parent_relations || []).map((r) => r.name || '');
    const zvaz = rel.find((n) => /^(Bratislavský|Západoslovenský|Stredoslovenský|Východoslovenský) futbalový zväz/.test(n)) || rel.find((n) => /futbalový zväz/i.test(n) && !/^Slovenský/.test(n)) || '';
    const t = await get(`${API}/public/${encodeURIComponent(id)}/teams?limit=200`);
    const druzstva = [...new Set((t.teams || []).filter((x) => x.season?.name === SEZONA).map((x) => x.displayName || x.name))];
    kluby[id] = { nazov: k.nazov, zvaz, druzstva, sezona: SEZONA };
    kn++;
  } catch (e) { console.warn('  ! klub', k.nazov, e.message); }
  await sleep(350);
}
fs.writeFileSync(path.join(ROOT, 'data', 'kluby.json'), JSON.stringify(kluby, null, 1));
console.log(`kluby: ${kn} nových, ${Object.keys(kluby).length} spolu`);
