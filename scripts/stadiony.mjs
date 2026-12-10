// Štadióny súperov pre kanál rodičov -> data/stadiony.json
//   node scripts/stadiony.mjs          – doplní len zápasy vonku, ktoré ešte nemajú ihrisko, a chýbajúce vzdialenosti
//   FULL=1 node scripts/stadiony.mjs   – stiahne znova všetko
// Ihrisko (názov, adresa, GPS, kapacita, rozmery) a erb súpera sú z detailu zápasu na Sportnete (to isté verejné API ako
// scripts/sportnet.mjs). Vzdialenosť a čas jazdy autom z Častkoviec počíta verejný smerovač OSRM (posielajú sa len súradnice);
// keď nie je dostupný, odhad = vzdušná čiara × 1,3 a 75 km/h (pole "odhad": true).
// Pri domácich zápasoch sa ukladá len názov nášho ihriska (pole doma) – build.js ho priradí k ihrisku areálu (data/ihriska.json).
// Zaujímavosti o mieste sú ručne písané v data/mesta.json (kľúč = obec z adresy ihriska).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'data', 'stadiony.json');
const API = 'https://sutaze.api.sportnet.online/api/v2';
const HOME = [17.7835948, 48.6880059]; // Futbalový štadión Častkovce (geo zo Sportnetu)
const FULL = !!process.env.FULL;
// ihriská, ktoré na Sportnete nemajú GPS: stred obce (približne, stačí na vzdialenosť)
const GEO_OBCE = { 'Nová Dubnica': [18.1459, 48.9348] };
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));

async function json(url, tries = 3) {
  for (let i = 1; ; i++) {
    try {
      const r = await fetch(url, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(25000) });
      if (!r.ok) throw new Error(`${r.status} ${url}`);
      return await r.json();
    } catch (e) {
      if (i >= tries) throw e;
      await sleep(1500 * i);
    }
  }
}

const sn = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'sportnet.json'), 'utf8'));
const prev = !FULL && fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : { zapasy: {}, ihriska: {}, kluby: {} };
const out = { zdroj: 'Sportnet (ihriská, erby) + OSRM (vzdialenosť autom)', domov: HOME, zapasy: prev.zapasy || {}, ihriska: prev.ihriska || {}, kluby: prev.kluby || {} };

// vonku: ihrisko súpera + erb; doma: ktoré z našich ihrísk (Sportnet ho pri budúcich zápasoch v rozpise neuvádza, v detaile áno)
const away = sn.matches.filter((m) => m.opponent);
let fetched = 0;
for (const m of away) {
  if (out.zapasy[m.id]) continue;
  const d = await json(`${API}/matches/${m.id}`).catch((e) => { console.warn('  ! ' + e.message); return null; });
  fetched++;
  await sleep(250);
  if (!d) continue;
  const g = d.sportGround;
  const opp = (d.teams || []).find((t) => t.organization?._id !== 'ok-castkovce.futbalnet.sk');
  const klub = opp?.organization?._id || null;
  if (klub && !out.kluby[klub]) out.kluby[klub] = { nazov: opp.organization.organization_name || opp.organization.name, erb: opp.organization.logo_public_url || null };
  if (m.home) { out.zapasy[m.id] = { doma: g?.name || null, klub }; continue; }
  if (g?._id && !out.ihriska[g._id]) {
    out.ihriska[g._id] = {
      nazov: g.name, obec: g.city || '', ulica: [g.street, g.number].filter(Boolean).join(' ').trim(), psc: g.zip || '',
      geo: g.geo?.coordinates || null, typ: g.sportGroundType || '',
      kapacita: Number(g.additionalData?.totalCapacity) || null, sedenie: Number(g.additionalData?.seatingCapacity) || null,
      rozmer: g.additionalData?.length && g.additionalData?.width ? `${g.additionalData.length} × ${g.additionalData.width} m` : '',
      umela: /\bUT\b|umel/i.test(g.name || ''),
    };
  }
  out.zapasy[m.id] = { ihrisko: g?._id || null, klub };
}
console.log(`detaily zápasov: ${fetched} stiahnutých, ${Object.keys(out.zapasy).length} spolu, ${Object.keys(out.ihriska).length} ihrísk`);

// vzdialenosť autom (OSRM), jedno ihrisko za druhým, šetrne
const hav = (a, b) => { const R = 6371, r = Math.PI / 180, dLa = (b[1] - a[1]) * r, dLo = (b[0] - a[0]) * r; const x = Math.sin(dLa / 2) ** 2 + Math.cos(a[1] * r) * Math.cos(b[1] * r) * Math.sin(dLo / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(x)); };
for (const [id, g] of Object.entries(out.ihriska)) {
  if (!g.geo && GEO_OBCE[g.obec]) { g.geo = GEO_OBCE[g.obec]; g.geoObec = true; }
  if (!g.geo || (g.km && !g.odhad)) continue;
  try {
    const r = await json(`https://router.project-osrm.org/route/v1/driving/${HOME.join(',')};${g.geo.join(',')}?overview=false`);
    const rt = r.routes?.[0];
    if (!rt) throw new Error('bez trasy');
    g.km = Math.round(rt.distance / 100) / 10; g.min = Math.round(rt.duration / 60); delete g.odhad;
  } catch (e) {
    const km = hav(HOME, g.geo) * 1.3; g.km = Math.round(km); g.min = Math.round(km / 75 * 60); g.odhad = true;
    console.warn(`  ! OSRM ${g.nazov}: ${e.message} -> odhad`);
  }
  await sleep(1100);
}
fs.writeFileSync(OUT, JSON.stringify(out, null, 1));
const obce = [...new Set(Object.values(out.ihriska).map((g) => g.obec))].sort();
console.log(`obce (${obce.length}): ${obce.join(', ')}`);
