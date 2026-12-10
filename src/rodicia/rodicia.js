// Kanál pre rodičov OK Častkovce – klikateľná ukážka. Rodič sa prihlási e-mailom (odkaz bez hesla), založí si jednoduchý
// účet (meno, fotka, dieťa a jeho kategória) a v kanáli svojej kategórie píše správy a harmonogram. Areál = 2D plán 5 ihrísk,
// klik na ihrisko ukáže jeho program v zvolený deň. Súperi = balík štadiónov súperov kategórie (vzdialenosť, kedy sa hrá,
// kedy vyraziť, zaujímavosť o mieste). Členské = platobné údaje a automatické maily 5 dní pred 15. a v deň splatnosti.
// Dáta: data.json (zápasy zo Sportnetu, ihriská súperov, areál, členské) – build.js writeParents(). Všetko, čo rodič zadá,
// je len v tomto prehliadači (localStorage). Ostrá verzia: Supabase Auth (magic link) + tabuľky s RLS (supabase/rodicia.sql).
const app = document.getElementById('app');
const sheetRoot = document.getElementById('sheet-root');
const toastEl = document.getElementById('toast');
const KEY = 'okc-rodicia-demo-v1';
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const clone = (o) => JSON.parse(JSON.stringify(o));
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const demoBar = document.querySelector('.demo-bar');
if (demoBar && 'ResizeObserver' in window) new ResizeObserver(() => document.documentElement.style.setProperty('--demo-h', demoBar.offsetHeight + 'px')).observe(demoBar);

// ---- ikony (Lucide, ISC) ----
const P = {
  home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M10 21v-6h4v6"/>',
  chat: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12"/><path d="M8.5 11h.01M12 11h.01M15.5 11h.01"/>',
  cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/><path d="M7.5 14h2M11 14h2M14.5 14h2M7.5 17.5h2M11 17.5h2"/>',
  map: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M12 4v16"/><circle cx="12" cy="12" r="3"/><path d="M3 9h3v6H3M21 9h-3v6h3"/>',
  route: '<circle cx="6" cy="19" r="2.5"/><circle cx="18" cy="5" r="2.5"/><path d="M8.5 19H17a3.5 3.5 0 0 0 0-7H7a3.5 3.5 0 0 1 0-7h8.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>', left: '<path d="m15 6-6 6 6 6"/>', right: '<path d="m9 6 6 6-6 6"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
  copy: '<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/>',
  check: '<path d="m5 12 5 5 9-10"/>',
  nav: '<path d="m3 11 18-8-8 18-2-8z"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  car: '<path d="M5 16V11l2-5h10l2 5v5"/><path d="M3 16h18v3h-3v-1.5H6V19H3z"/><circle cx="7.5" cy="13.5" r="1"/><circle cx="16.5" cy="13.5" r="1"/>',
  pin: '<path d="M12 21s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12"/><circle cx="12" cy="9" r="2.5"/>',
  bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 21h4"/>',
  out: '<path d="M15 4h4v16h-4"/><path d="M10 8l-4 4 4 4"/><path d="M6 12h10"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14"/>',
  dots: '<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>',
  send: '<path d="M4 12 20 4l-4 16-4-7z"/><path d="m12 13 8-9"/>',
  camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  euro: '<path d="M17 6.5A7 7 0 1 0 17 17.5"/><path d="M4 10h9M4 14h9"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M21.5 20a6.5 6.5 0 0 0-4-6"/>',
  ext: '<path d="M14 4h6v6"/><path d="M20 4 10 14"/><path d="M19 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5"/>',
  star: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
  shield: '<path d="M12 3 4 6v6c0 4.5 3.4 8.3 8 9 4.6-.7 8-4.5 8-9V6z"/><path d="m9 12 2 2 4-4"/>',
  pen: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
  pin: '<path d="M9 4h6l-1 6 4 4H6l4-4z"/><path d="M12 14v7"/>',
};
const ic = (n) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n]}</svg>`;

// ---- dátumy (slovenský čas) ----
const DNI = ['nedeľa', 'pondelok', 'utorok', 'streda', 'štvrtok', 'piatok', 'sobota'];
const DNI_K = ['ne', 'po', 'ut', 'st', 'št', 'pi', 'so'];
const MES = ['január', 'február', 'marec', 'apríl', 'máj', 'jún', 'júl', 'august', 'september', 'október', 'november', 'december'];
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const dt = (s) => new Date((s || '2000-01-01') + 'T12:00:00');
const addDays = (s, n) => { const d = dt(s); d.setDate(d.getDate() + n); return iso(d); };
const realToday = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Bratislava' });
const TODAY = /^\d{4}-\d{2}-\d{2}$/.test(new URLSearchParams(location.search).get('dnes') || '') ? new URLSearchParams(location.search).get('dnes') : realToday();
const fmtD = (s) => { const d = dt(s); return `${DNI_K[d.getDay()]} ${d.getDate()}. ${d.getMonth() + 1}.`; };
const fmtDL = (s) => { const d = dt(s); return `${DNI[d.getDay()]} ${d.getDate()}. ${d.getMonth() + 1}.`; };
const fmtDY = (s) => { const d = dt(s); return `${d.getDate()}. ${d.getMonth() + 1}. ${d.getFullYear()}`; };
const relDay = (s) => { const n = Math.round((dt(s) - dt(TODAY)) / 864e5); return n === 0 ? 'dnes' : n === 1 ? 'zajtra' : n === -1 ? 'včera' : n > 1 && n < 7 ? `o ${n} ${n < 5 ? 'dni' : 'dní'}` : null; };
const monday = (s) => { const d = dt(s); const k = (d.getDay() + 6) % 7; return addDays(s, -k); };
const toMin = (t) => { const [h, m] = String(t || '0:0').split(':').map(Number); return h * 60 + m; };
const fromMin = (m) => { m = ((m % 1440) + 1440) % 1440; return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`; };
const ago = (t) => { const min = Math.max(1, Math.round((Date.now() - t) / 6e4)); return min < 60 ? `pred ${min} min` : min < 1440 ? `pred ${Math.round(min / 60)} h` : `pred ${Math.round(min / 1440)} d`; };
const initials = (n) => String(n || '?').split(/\s+/).filter(Boolean).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
const pl = (n, a, b, c) => `${n} ${n === 1 ? a : n >= 2 && n <= 4 ? b : c}`;
const km = (x) => String(Math.round(x)).replace('.', ',');
const uid = () => Math.random().toString(36).slice(2, 10);

// ---- stav ukážky ----
let D = null;
const EMPTY = { stage: 'login', email: '', user: null, posts: [], entries: [], paid: {}, seeded: false, kid: 0, parents: [], coaches: [], cfg: {}, pitchCfg: {}, clubInfo: {}, seed2: false };
const S = load();
function load() { try { return { ...clone(EMPTY), ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return clone(EMPTY); } }
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { toast('Pamäť ukážky v prehliadači je plná – zmena platí len do obnovenia stránky'); } }
const UI = { week: 0, date: null, pitch: null, team: null, sort: 'date', draftKids: null, photo: undefined };
let toastT;
function toast(msg) { toastEl.textContent = msg; toastEl.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { toastEl.hidden = true; }, 3200); }

// ---- údaje ----
const team = (slug) => D.teams.find((t) => t.slug === slug) || { slug, short: slug || '—', sub: '' };
const tShort = (slug) => team(slug).short;
const tLong = (slug) => { const t = team(slug); return t.sub ? `${t.short} – ${t.sub}` : t.short; };
const pitch = (id) => { const p = D.areal.ihriska.find((x) => x.id === id); return p && S.pitchCfg?.[id] ? { ...p, ...S.pitchCfg[id] } : p; };
const kids = () => S.user?.kids || [];
const kid = () => kids()[Math.min(S.kid || 0, kids().length - 1)] || null;
// roly: rodič (kategórie svojich detí), tréner (kategórie, ktoré trénuje – tam upravuje všetko), správca klubu (celý klub)
const role = () => S.user?.role || 'rodic';
const isStaff = () => role() !== 'rodic';
const youthTeams = () => D.teams.filter((t) => t.slug !== 'a-muzstvo').map((t) => t.slug);
const coachTeams = () => (role() === 'spravca' ? youthTeams() : role() === 'trener' ? S.user.coach || [] : []);
const canManage = (team) => role() === 'spravca' || coachTeams().includes(team);
const roleLabel = (u) => (!u || !u.role || u.role === 'rodic' ? '' : u.role === 'spravca' ? 'Správca klubu' : `Tréner ${(u.coach || []).map((x) => tShort(x)).join(', ')}`);
const myTeams = () => [...new Set([...kids().map((k) => k.team), ...coachTeams()])];
const curTeam = () => (UI.team && myTeams().includes(UI.team) ? UI.team : kid()?.team || myTeams()[0]);
const me = () => ({ name: S.user.name, photo: S.user.photo || null, email: S.user.email, role: role(), coach: S.user.coach || [], sub: kids().map((k) => `${k.name.split(' ')[0]} (${tShort(k.team)})`).join(', ') });
const ground = (id) => (id && D.grounds[id]) || null;
const teamMatches = (slug) => D.matches.filter((m) => m.team === slug).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
const nextMatch = (slug) => teamMatches(slug).find((m) => m.date >= TODAY && !m.played);
const ourScore = (m) => { if (!m.score || /pripravka/.test(m.team)) return null; const [h, a] = m.score.split(':').map(Number); const o = m.home ? h : a, t = m.home ? a : h; return { o, t, r: o > t ? 'w' : o < t ? 'l' : 'd' }; };
// kedy vyraziť: výkop – čas jazdy – hodina na príchod, prezlečenie a rozcvičku; zaokrúhlené nadol na 5 minút
const leaveAt = (m, g) => (m?.time && g?.min ? fromMin(Math.floor((toMin(m.time) - g.min - 60) / 5) * 5) : null);
const navUrl = (g) => (g?.geo ? `https://www.google.com/maps/dir/?api=1&destination=${g.geo[1]},${g.geo[0]}` : null);
const wazeUrl = (g) => (g?.geo ? `https://waze.com/ul?ll=${g.geo[1]},${g.geo[0]}&navigate=yes` : null);
const SKIP = new Set(['fk', 'fc', 'tj', 'šk', 'mšk', 'ofk', 'mfk', 'pfk', 'škf', 'kfc', 'fkm', 'afc', 'pšc', 'zfc', 'mfc', 'ošk', 'futbal', 'futbalový', 'futbalová', 'klub', 'akadémia', 'škola']);
const abbr = (n) => { const w = String(n || '?').split(/[^\p{L}\d]+/u).filter((x) => x.length > 1 && !SKIP.has(x.toLowerCase())); return (w.length ? w.slice(0, 2).map((x) => x[0]).join('') : '?').toUpperCase(); };
const crest = (m, cls = '') => `<span class="crest ${cls}">${m?.crest ? `<img src="${esc(m.crest)}" alt="" width="46" height="46" loading="lazy">` : `<span>${esc(m?.noOpp ? '?' : abbr(m?.opp))}</span>`}</span>`;
// čas do <input type="time"> musí mať dve číslice hodiny (8:45 -> 08:45), inak ho prehliadač zahodí
const hm = (t) => (/^\d:\d\d$/.test(t || '') ? '0' + t : t || '');
const avatar = (p, cls = '') => `<span class="av ${cls}">${p?.photo ? `<img src="${esc(p.photo)}" alt="">` : esc(initials(p?.name))}</span>`;

// ukážkové tréningy (aby plán areálu nebol prázdny) – označené „ukážka“, rodičia ich prepíšu skutočnými
const TRAIN = {
  'u7-pripravka': [[1, '16:00', '17:00', 'multifunkcne'], [3, '16:00', '17:00', 'multifunkcne']],
  'u9-pripravka': [[1, '16:00', '17:15', 'umela'], [3, '16:00', '17:15', 'ihrisko5']],
  'u10-pripravka': [[2, '16:00', '17:15', 'umela'], [4, '16:00', '17:15', 'ihrisko5']],
  'u11-pripravka': [[2, '16:00', '17:30', 'umela'], [4, '16:00', '17:30', 'umela']],
  'u13-mladsi-ziaci': [[1, '16:30', '18:00', 'vedlajsie'], [3, '16:30', '18:00', 'umela']],
  'u13-mladsi-ziaci-b': [[2, '16:30', '18:00', 'vedlajsie'], [4, '16:30', '18:00', 'multifunkcne']],
  'u15-starsi-ziaci': [[1, '17:00', '18:30', 'umela'], [3, '17:00', '18:30', 'vedlajsie']],
  'u15-starsi-ziaci-b': [[2, '17:00', '18:30', 'umela'], [4, '17:00', '18:30', 'vedlajsie']],
  'u17-mladsi-dorast': [[1, '17:30', '19:00', 'hlavne'], [3, '17:30', '19:00', 'umela']],
  'u19-starsi-dorast': [[2, '17:30', '19:00', 'hlavne'], [4, '17:30', '19:00', 'umela']],
  'a-muzstvo': [[2, '18:30', '20:00', 'umela'], [4, '18:30', '20:00', 'umela'], [5, '18:00', '19:30', 'hlavne']],
};
function seed2() {
  if (S.seed2) return;
  const p = (name, email, kidName, team, ok, seq) => ({ id: uid(), name, email, ok, ts: Date.now() - 864e5 * (ok ? 20 : 1), kids: [{ id: uid(), name: kidName, team, seq }] });
  S.parents = [p('Peter Ukážkový', 'peter@example.com', 'Adam Ukážkový', 'u15-starsi-ziaci', false, 12), p('Mária Vzorová', 'maria@example.com', 'Ema Vzorová', 'u10-pripravka', false, 18),
    p('Ján Príkladný', 'jan@example.com', 'Samuel Príkladný', 'u13-mladsi-ziaci', true, 7), p('Lucia Ukážková', 'lucia@example.com', 'Nina Ukážková', 'u11-pripravka', true, 9), p('Tomáš Vzorový', 'tomas@example.com', 'Matej Vzorový', 'u15-starsi-ziaci', true, 15)];
  S.coaches = [{ id: uid(), name: 'Martin Trénerský', email: 'trener.u15@example.com', teams: ['u15-starsi-ziaci', 'u15-starsi-ziaci-b'], ok: true }, { id: uid(), name: 'Eva Prípravková', email: 'trenerka@example.com', teams: ['u10-pripravka', 'u11-pripravka'], ok: false }];
  S.seed2 = true; save();
}
function seed() {
  seed2();
  if (S.seeded) return;
  const mon = monday(TODAY);
  for (const [slug, rows] of Object.entries(TRAIN)) {
    for (let w = -1; w < 6; w++) for (const [dow, from, to, place] of rows) {
      const date = addDays(mon, w * 7 + dow - 1);
      if (D.matches.some((m) => m.team === slug && m.date === date)) continue;
      S.entries.push({ id: uid(), team: slug, date, from, to, type: 'trening', title: 'Tréning', place, note: '', by: { name: 'Tréner (ukážka)' }, demo: true, ts: Date.now() - 864e5 * 3 });
    }
  }
  for (const t of D.teams) S.posts.push({ id: uid(), team: t.slug, sys: true, by: { name: 'OK Častkovce', club: true }, text: `Vitajte v kanáli ${t.short}. Píšte sem dohody o odvozoch, zrazy a zmeny – a do harmonogramu všetko, čo má platiť pre celý tím.`, ts: Date.now() - 864e5 * 2 });
  S.seeded = true;
  save();
}

// ---- udalosti (zápasy zo Sportnetu + harmonogram rodičov) ----
// dva domáce zápasy na tom istom ihrisku v prekrývajúcom sa čase = ihrisko zo Sportnetu je len predvolené
const clash = (m) => m.home && m.pitch && m.time && D.matches.some((z) => z !== m && z.home && z.pitch === m.pitch && z.date === m.date && z.time && Math.abs(toMin(z.time) - toMin(m.time)) < 100);
const TYPES = { trening: 'Tréning', zapas: 'Zápas / turnaj', zraz: 'Zraz / odchod', odvoz: 'Spolujazda', ine: 'Iné' };
function placeName(e) {
  if (e.place && pitch(e.place)) { const p = pitch(e.place); return `${p.cislo} · ${p.nazov}`; }
  if (e.place === 'vonku') return e.placeText || 'U súpera';
  return e.placeText || 'Iné miesto';
}
function events({ teams, date, from, to, pitchId, onlyAreal }) {
  const inRange = (d) => (date ? d === date : d >= from && d <= to);
  const out = [];
  for (const m of D.matches) {
    if (!inRange(m.date) || (teams && !teams.includes(m.team))) continue;
    if (pitchId && !(m.home && m.pitch === pitchId)) continue;
    if (onlyAreal && !m.home) continue;
    const g = ground(m.ground);
    out.push({ kind: 'match', id: m.id, team: m.team, date: m.date, from: m.time, to: m.time ? fromMin(toMin(m.time) + 105) : '', m, g,
      title: `${m.home ? 'OK Častkovce – ' + m.opp : m.opp + ' – OK Častkovce'}`,
      sub: m.home ? (m.pitch ? `${pitch(m.pitch).cislo} · ${pitch(m.pitch).nazov}` : 'Častkovce – ihrisko na Sportnete neuvedené') : g ? `${g.nazov}, ${g.obec} · ${km(g.km)} km` : 'vonku' });
  }
  for (const e of S.entries) {
    if (!inRange(e.date) || (teams && !teams.includes(e.team))) continue;
    if (pitchId && e.place !== pitchId) continue;
    if (onlyAreal && !pitch(e.place)) continue;
    out.push({ kind: 'entry', ...e, sub: placeName(e) });
  }
  return out.sort((a, b) => (a.date + (a.from || '99')).localeCompare(b.date + (b.from || '99')));
}
function evRow(e, { showTeam = false, showDate = false } = {}) {
  const mine = e.kind === 'entry' && e.by?.email === S.user?.email;
  const s = e.kind === 'match' && ourScore(e.m);
  return `<article class="ev${e.kind === 'match' ? ' ev--match' : ''}">
  <div class="ev-time">${esc(e.from || '—')}${e.to && e.kind === 'entry' ? `<small>do ${esc(e.to)}</small>` : ''}</div>
  <div><p class="ev-title">${esc(e.title)}</p><p class="ev-sub">${esc(e.sub)}${showDate ? ` · ${fmtD(e.date)}` : ''}</p>
    ${e.note ? `<p class="ev-sub">${esc(e.note)}</p>` : ''}
    <div class="ev-tags">${showTeam ? `<span class="tag tag--dark" style="background:var(--ink)">${esc(tShort(e.team))}</span>` : ''}${e.kind === 'match' ? `<span class="tag tag--red">${e.m.home ? 'Zápas doma' : 'Zápas vonku'}</span>${s ? `<span class="tag ${s.r === 'w' ? 'tag--green' : s.r === 'l' ? 'tag--red' : ''}">${s.o}:${s.t}</span>` : ''}${clash(e.m) ? '<span class="tag tag--amber">ihrisko potvrdí tréner</span>' : ''}<span class="tag">Sportnet</span>` : `<span class="tag tag--blue">${esc(TYPES[e.type] || 'Iné')}</span>${e.demo ? '<span class="tag tag--amber">ukážka</span>' : `<span class="tag">${esc(e.by?.name || '')}</span>`}`}
      ${e.kind === 'match' && !e.m.home && e.g ? `<a class="tag" href="#/superi/${encodeURIComponent(e.m.ground)}?t=${e.team}">Balík štadióna</a>` : ''}</div></div>
  ${e.kind === 'entry' && (mine || e.demo || canManage(e.team)) ? `<button class="icon-btn" type="button" data-act="entry-edit" data-id="${e.id}" aria-label="Upraviť: ${esc(e.title)} ${fmtD(e.date)}">${ic('dots')}</button>` : '<span></span>'}
</article>`;
}

// ---- členské ----
function fee(k) {
  const f = { ...(D.fees || {}), ...(S.cfg || {}), sumy: { ...(D.fees?.sumy || {}), ...(S.cfg?.sumy || {}) } }, day = Number(f.denSplatnosti) || 15, before = Number(f.pripomienkaDniVopred) || 5;
  const t = dt(TODAY);
  let y = t.getFullYear(), mo = t.getMonth();
  if (t.getDate() > day) { mo++; if (mo > 11) { mo = 0; y++; } }
  const due = iso(new Date(y, mo, day)), remind = addDays(due, -before);
  const ym = `${y}-${String(mo + 1).padStart(2, '0')}`;
  const sum = f.sumy?.[k.team];
  const vs = `${String(y).slice(2)}${String(mo + 1).padStart(2, '0')}${String(k.seq || 1).padStart(4, '0')}`;
  const ascii = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '');
  const msg = (f.sprava || 'Clenske {dieta} {mesiac}').replace('{dieta}', ascii(k.name)).replace('{mesiac}', `${String(mo + 1).padStart(2, '0')}/${y}`);
  return { due, remind, ym, month: `${MES[mo]} ${y}`, sum, vs, msg, iban: f.iban, prijemca: f.prijemca || 'Obecný klub Častkovce', paid: !!S.paid[`${k.id}:${ym}`], key: `${k.id}:${ym}` };
}
function feeCard(k, { compact = false } = {}) {
  const x = fee(k);
  const days = Math.round((dt(x.due) - dt(TODAY)) / 864e5);
  const st = x.paid ? '<span class="tag tag--green">Zaplatené</span>' : days === 0 ? '<span class="tag tag--red">Splatné dnes</span>' : `<span class="tag tag--amber">o ${pl(days, 'deň', 'dni', 'dní')}</span>`;
  const step = (date, label, extra = '') => `<li class="${TODAY > date || (TODAY === date && x.paid) ? 'done' : TODAY === date ? 'now' : ''}${extra}"><b>${fmtD(date).replace(/^\S+ /, '')}</b>${label}</li>`;
  const row = (label, val, copy, mono) => `<div class="pay-row"><dt>${label}</dt><dd class="${mono ? 'mono' : ''}">${val ? esc(val) : '<span class="ph">doplní klub</span>'}</dd>${val && copy ? `<button class="icon-btn" type="button" data-act="copy" data-v="${esc(val)}" aria-label="Kopírovať ${label}">${ic('copy')}</button>` : ''}</div>`;
  return `<section class="card" aria-labelledby="fee-${k.id}">
  <div class="fee-top"><div><p class="kicker">Členské · ${esc(k.name.split(' ')[0])} · ${esc(tShort(k.team))}</p><h2 class="h3" id="fee-${k.id}">Za ${esc(x.month)} – do ${fmtDY(x.due)}</h2>
    <p class="fee-sum${x.sum == null ? ' ph' : ''}">${x.sum == null ? 'suma podľa kategórie' : `${String(x.sum).replace('.', ',')} €`}</p></div>${st}</div>
  <ol class="timeline" aria-label="Pripomienky">${step(x.remind, 'pripomienka mailom')}${step(x.due, 'deň splatnosti a druhý mail')}<li class="${x.paid ? 'done' : ''}"><b>${x.paid ? 'hotovo' : '—'}</b>${x.paid ? 'zaplatené' : 'platba potvrdená'}</li></ol>
  ${compact ? '' : `<details class="pay-d"><summary class="link" style="display:inline-block;margin-top:10px;cursor:pointer">Platobné údaje</summary>
    <dl class="pay">${row('IBAN', x.iban, true, true)}${row('Príjemca', x.prijemca)}${row('Var. symbol', x.vs, true, true)}${row('Správa', x.msg, true)}</dl></details>`}
  <div class="card-actions">${x.paid ? `<button class="btn btn--ghost btn--sm" type="button" data-act="unpay" data-k="${x.key}">Zrušiť označenie</button>` : `<button class="btn btn--dark btn--sm" type="button" data-act="pay" data-k="${x.key}">${ic('check')}Zaplatil(a) som</button>`}<a class="btn btn--ghost btn--sm" href="#/maily/clenske-pripomienka">${ic('mail')}Ukážka mailu</a></div>
</section>`;
}

// ---- prihlásenie a prvé nastavenie ----
function viewLogin() {
  if (S.stage === 'sent') return `<main class="login" id="main"><div class="login-card">
  <div class="sent-ic">${ic('mail')}</div>
  <p class="kicker kicker--light">Skoro hotovo</p><h1 class="disp" tabindex="-1">Skontrolujte schránku</h1>
  <p class="lead">Na <b style="color:#fff">${esc(S.email)}</b> sme poslali odkaz na prihlásenie. Platí 1 hodinu – heslo netreba.</p>
  <button class="btn btn--block" type="button" data-act="magic">${ic('check')}Otvoriť odkaz z mailu (ukážka)</button>
  <p class="hint"><a class="link" style="color:var(--blue)" href="maily/ukazka-prihlasenie.html" target="_blank" rel="noopener">Ako vyzerá prihlasovací mail</a> · <button class="link" style="color:var(--blue)" type="button" data-act="change-mail">Iný e-mail</button></p>
</div></main>`;
  return `<main class="login" id="main"><div class="login-card">
  <img class="login-crest" src="${esc(D.club.crest)}" alt="" width="76" height="76">
  <p class="kicker kicker--light">OK Častkovce</p><h1 class="disp" tabindex="-1">Kanál pre rodičov</h1>
  <p class="lead">Harmonogram, ihriská v areáli, výjazdy k súperom a členské – všetko pre vašu kategóriu na jednom mieste.</p>
  <form data-form="login" novalidate>
    <label class="field"><span>Váš e-mail</span><input class="input" type="email" name="email" autocomplete="email" inputmode="email" required placeholder="meno@priklad.sk" value="${esc(S.email)}"></label>
    <p class="err" id="login-err" role="alert" hidden></p>
    <button class="btn btn--block" type="submit">${ic('mail')}Poslať prihlasovací odkaz</button>
  </form>
  <p class="hint">Bez hesla: pošleme vám odkaz, ktorým sa prihlásite. Nový rodič si po prvom prihlásení vytvorí účet.</p>
</div></main>`;
}
function kidFields(k, i, n) {
  // kanál je pre rodičov mládeže – A-mužstvo (dospelí) sa ako kategória dieťaťa nevyberá; staršie uložené ostane vybraté
  const opts = D.teams.filter((t) => t.slug !== 'a-muzstvo' || k.team === t.slug).map((t) => `<option value="${t.slug}"${k.team === t.slug ? ' selected' : ''}>${esc(tLong(t.slug))}</option>`).join('');
  return `<div class="child" data-kid="${i}">
  ${n > 1 ? `<button class="icon-btn" type="button" data-act="kid-del" data-i="${i}" aria-label="Odobrať dieťa ${i + 1}">${ic('x')}</button>` : ''}
  <label class="field"><span>Meno a priezvisko dieťaťa</span><input class="input" name="kid-name-${i}" autocomplete="off" required value="${esc(k.name)}" placeholder="napr. Tomáš Novák"></label>
  <label class="field"><span>Kategória</span><select class="select" name="kid-team-${i}" required><option value="">Vyberte kategóriu</option>${opts}</select></label>
</div>`;
}
function profileForm(isSetup) {
  const u = S.user || {};
  const ks = UI.draftKids || (u.kids?.length ? clone(u.kids) : [{ id: uid(), name: '', team: '' }]);
  UI.draftKids = ks;
  const photo = UI.photo !== undefined ? UI.photo : u.photo;
  const r = UI.draftRole || u.role || 'rodic', coach = UI.draftCoach || u.coach || [];
  return `<form data-form="profile" novalidate>
  <div class="avatar-pick">${avatar({ name: u.name || '?', photo })}
    <div><label class="btn btn--ghost btn--sm" style="cursor:pointer">${ic('camera')}${photo ? 'Zmeniť fotku' : 'Pridať fotku'}<input class="sr" type="file" name="photo" accept="image/*"></label>
    ${photo ? '<button class="link" type="button" data-act="photo-del" style="margin-left:10px">Odstrániť</button>' : ''}<p class="help" style="margin:6px 0 0">Nepovinné – nech vás ostatní rodičia spoznajú.</p></div></div>
  <label class="field"><span>Vaše meno a priezvisko</span><input class="input" name="name" autocomplete="name" required value="${esc(u.name || '')}" placeholder="napr. Jana Nováková"></label>
  <fieldset class="role-pick"><legend class="label">V klube som</legend><div class="seg">${Object.entries({ rodic: 'Rodič', trener: 'Tréner', spravca: 'Správca klubu' }).map(([v, l]) => `<input type="radio" name="role" id="role-${v}" value="${v}"${r === v ? ' checked' : ''}><label for="role-${v}">${l}</label>`).join('')}</div>
    <p class="help">Rolu tréner a správca klubu v ostrej verzii potvrdí klub. V ukážke si ich môžete vyskúšať.</p></fieldset>
  <fieldset class="coach-pick"><legend class="label">Trénujem</legend><div class="seg">${youthTeams().map((x) => `<input type="checkbox" name="coach" id="co-${x}" value="${x}"${coach.includes(x) ? ' checked' : ''}><label for="co-${x}">${esc(tShort(x))}</label>`).join('')}</div></fieldset>
  <p class="label" style="margin:4px 0 8px">Ste rodičom<span class="kids-opt"> (nepovinné)</span></p>
  <div id="kids">${ks.map((k, i) => kidFields(k, i, ks.length)).join('')}</div>
  <button class="btn btn--ghost btn--sm" type="button" data-act="kid-add" style="margin-bottom:16px">${ic('plus')}Ďalšie dieťa</button>
  ${isSetup ? `<label class="check"><input type="checkbox" name="consent" required><span>Súhlasím, aby klub moje údaje (meno, e-mail, fotka, dieťa a jeho kategória) používal na komunikáciu v kanáli a pripomienky členského. <a class="link" href="../ochrana-sukromia/" target="_blank" rel="noopener">Ochrana súkromia</a></span></label>` : ''}
  <p class="err" id="prof-err" role="alert" hidden style="margin-top:12px"></p>
  <button class="btn btn--block" type="submit" style="margin-top:16px">${isSetup ? 'Vytvoriť účet' : 'Uložiť'}</button>
</form>`;
}
function viewSetup() {
  return `<main class="login" id="main"><div class="login-card">
  <div class="steps" aria-hidden="true"><i class="on"></i><i class="on"></i></div>
  <p class="kicker kicker--light">Prihlásený: ${esc(S.email)}</p><h1 class="disp" tabindex="-1">Vytvorte si účet</h1>
  <p class="lead">Stačí meno a ktorého hráča ste rodič. Podľa kategórie vás pridáme do správneho kanála.</p>
  <div class="login-panel">${profileForm(true)}</div>
</div></main>`;
}

// ---- rozloženie ----
const NAV = [['#/', 'Prehľad', 'home', '/'], ['#/kanal', 'Kanál', 'chat', 'kanal'], ['#/harmonogram', 'Harmonogram', 'cal', 'harmonogram'], ['#/areal', 'Areál', 'map', 'areal'], ['#/superi', 'Výjazdy', 'route', 'superi']];
const SECNAME = { sprava: 'Správa', '/': 'Prehľad', kanal: 'Kanál', harmonogram: 'Harmonogram', areal: 'Areál', superi: 'Výjazdy', profil: 'Profil', maily: 'Maily' };
function shell(route, body) {
  const sec = route.split('/')[1] || '/';
  const cur = (k) => (k === sec || (k === '/' && sec === '/') ? ' aria-current="page"' : '');
  const nav = isStaff() ? [...NAV, ['#/sprava', 'Správa', 'shield', 'sprava']] : NAV;
  return `<div class="shell">
<header class="top"><div class="top-in">
  <a class="brand" href="#/"><img src="${esc(D.club.crest)}" alt="" width="38" height="38"><span><b>OK Častkovce</b><small>Kanál pre rodičov</small></span></a>
  <span class="crumb" aria-hidden="true">${esc(SECNAME[sec] || '')}<b>${esc(tShort(curTeam()))}</b></span>
  <span class="sp"></span>
  <a class="me" href="#/profil" aria-label="Môj profil – ${esc(S.user.name)}${isStaff() ? ', ' + esc(roleLabel(S.user)) : ''}"${sec === 'profil' ? ' aria-current="page"' : ''}>${isStaff() ? `<span class="me-badge">${role() === 'spravca' ? 'Správca' : 'Tréner'}</span>` : ''}${avatar(S.user)}</a>
</div></header>
<nav class="side" aria-label="Kanál pre rodičov">${nav.map(([h, l, i, k]) => `<a href="${h}"${cur(k)}>${ic(i)}${l}</a>`).join('')}<a href="#/profil"${cur('profil')}>${ic('users')}Profil</a>
  <p class="side-note">Údaje zo Sportnetu: ${D.updated ? fmtDY(D.updated.slice(0, 10)) : '—'}</p></nav>
<main class="main" id="main">${body}</main>
<nav class="tabs" style="--n:${nav.length}" aria-label="Kanál pre rodičov">${nav.map(([h, l, i, k]) => `<a class="tab" href="${h}"${cur(k)}>${ic(i)}<span>${l}</span></a>`).join('')}</nav>
</div>`;
}
const teamChips = (act, active, list = myTeams()) => (list.length > 1 ? `<div class="chips" role="group" aria-label="Kategória">${list.map((s) => `<button class="chip" type="button" data-act="${act}" data-t="${s}" aria-pressed="${s === active}">${esc(tShort(s))}</button>`).join('')}</div>` : '');

// ---- Prehľad ----
function viewHome() {
  const k = kid();
  const team = k?.team || curTeam();
  const ks = kids();
  const m = nextMatch(team);
  const g = m && !m.home ? ground(m.ground) : null;
  let matchCard;
  if (!m) matchCard = `<section class="card card--dark"><p class="kicker kicker--light">Najbližší zápas · ${esc(tShort(team))}</p><p class="match-opp">Zatiaľ nie je v rozpise</p><p class="match-meta">Keď ho zväz zverejní na Sportnete, objaví sa tu aj v harmonograme.</p></section>`;
  else {
    const rd = relDay(m.date);
    const leave = leaveAt(m, g);
    matchCard = `<section class="card card--dark" aria-labelledby="nm">
    <div class="card-head"><p class="kicker kicker--light" style="margin:0">Najbližší zápas · ${esc(tShort(team))}</p><span class="tag tag--dark">${m.home ? 'doma' : 'vonku'}</span></div>
    <div class="match">${crest(m)}<div><h2 class="match-opp" id="nm">${esc(m.opp)}</h2><p class="match-meta">${esc(fmtDL(m.date))}${rd ? ` (${rd})` : ''} · ${esc(m.time || 'čas neurčený')} · ${esc(m.comp)}</p></div></div>
    <dl class="facts">${m.home
      ? `<div><dt>Výkop</dt><dd>${esc(m.time || '—')}</dd></div>${m.pitch ? `<div><dt>Ihrisko</dt><dd>${pitch(m.pitch).cislo} · ${esc(pitch(m.pitch).nazov.split(' ')[0])}</dd></div>` : `<div><dt>Kolo</dt><dd>${esc(m.round || '—')}</dd></div>`}<div><dt>Kde</dt><dd>doma</dd></div>`
      : `<div><dt>Výkop</dt><dd>${esc(m.time || '—')}</dd></div><div><dt>Cesta</dt><dd>${g ? `${km(g.km)} km` : '—'}</dd></div><div><dt>Vyraziť</dt><dd>${leave || '—'}</dd></div>`}</dl>
    <div class="card-actions">${m.home ? `<a class="btn btn--sm" href="#/areal?d=${m.date}">${ic('map')}V areáli</a>` : `${g ? `<a class="btn btn--sm" href="#/superi/${encodeURIComponent(m.ground)}?t=${team}">${ic('route')}Výjazd na mape</a>` : ''}${navUrl(g) ? `<a class="btn btn--ghost btn--sm" href="${navUrl(g)}" target="_blank" rel="noopener">${ic('nav')}Navigovať</a>` : ''}`}</div>
  </section>`;
  }
  const week = events({ teams: [team], from: TODAY, to: addDays(TODAY, 7) }).slice(0, 4);
  const posts = S.posts.filter((p) => p.team === team).slice(-2).reverse();
  return `<div class="greet"><p class="kicker">${esc(fmtDL(TODAY))}</p><h1 class="disp" tabindex="-1">Ahoj, ${esc(S.user.name.split(' ')[0])}</h1></div>
${ks.length > 1 ? `<div class="chips" role="group" aria-label="Dieťa">${ks.map((x, i) => `<button class="chip" type="button" data-act="kid" data-i="${i}" aria-pressed="${x.id === k?.id}">${esc(x.name.split(' ')[0])} · ${esc(tShort(x.team))}</button>`).join('')}</div>` : ''}
${isStaff() ? staffCard() : ''}
<div class="dash"><div>
${matchCard}
${calendarCard(team)}
</div><div>
<section class="card" aria-labelledby="wk"><div class="card-head"><h2 class="h3" id="wk">Najbližších 7 dní <span class="count">${week.length}</span></h2><a class="link" href="#/harmonogram">Harmonogram</a></div>
  ${week.length ? week.map((e) => evRow(e, { showDate: true })).join('') : '<p class="muted" style="margin:0">Nič naplánované. Tréner alebo rodičia to doplnia v harmonograme.</p>'}</section>
<section class="card" aria-labelledby="ch"><div class="card-head"><h2 class="h3" id="ch">Kanál ${esc(tShort(team))}</h2><a class="link" href="#/kanal">Otvoriť</a></div>
  ${posts.map((p) => `<div style="display:flex;gap:10px;margin-top:10px">${p.by?.club ? `<span class="av av--club av--sm"><img src="${esc(D.club.crest)}" alt=""></span>` : avatar(p.by, 'av--sm')}<p style="margin:0;font-size:15px"><b>${esc(p.by?.name)}</b> <span class="muted small">${ago(p.ts)}</span><br>${esc(p.text.length > 140 ? p.text.slice(0, 140) + '…' : p.text)}</p></div>`).join('')}</section>
${k ? feeCard(k, { compact: true }) : ''}
</div></div>`;
}
// kalendár mesiaca na Prehľade: dnes = tmavomodrý štvorec, zápas = červená bodka, harmonogram = sivá; klik → týždeň v harmonograme
function calendarCard(slug) {
  const base = dt(TODAY); base.setDate(1); base.setMonth(base.getMonth() + (UI.cal || 0));
  const y = base.getFullYear(), mo = base.getMonth();
  const first = iso(new Date(y, mo, 1)), start = monday(first);
  const last = iso(new Date(y, mo + 1, 0));
  const end = addDays(monday(last), 6);
  const mDays = new Set(D.matches.filter((m) => m.team === slug && m.date >= start && m.date <= end).map((m) => m.date));
  const eDays = new Set(S.entries.filter((e) => e.team === slug && e.date >= start && e.date <= end).map((e) => e.date));
  const cells = [];
  for (let d = start; d <= end; d = addDays(d, 1)) {
    const out = dt(d).getMonth() !== mo, m = mDays.has(d), e = eDays.has(d);
    const what = [m && 'zápas', e && 'harmonogram'].filter(Boolean).join(' a ');
    cells.push(`<button class="cal-d${out ? ' out' : ''}${d === TODAY ? ' today' : ''}${m ? ' m' : ''}${e ? ' e' : ''}" type="button" data-act="week-of" data-d="${d}" data-t="${slug}" aria-label="${fmtDL(d)}${what ? ' – ' + what : ''}"${d === TODAY ? ' aria-current="date"' : ''}>${dt(d).getDate()}<i></i></button>`);
  }
  return `<section class="card" aria-labelledby="cal-h"><div class="cal-head"><h2 class="h3" id="cal-h">${MES[mo][0].toUpperCase() + MES[mo].slice(1)} ${y}</h2>
  <span><button class="icon-btn" type="button" data-act="cal" data-d="-1" aria-label="Predchádzajúci mesiac">${ic('left')}</button><button class="icon-btn" type="button" data-act="cal" data-d="1" aria-label="Ďalší mesiac">${ic('right')}</button></span></div>
  <div class="cal" role="group" aria-label="Kalendár ${esc(tShort(slug))}">${['Po', 'Ut', 'St', 'Št', 'Pi', 'So', 'Ne'].map((x) => `<span class="cal-dow" aria-hidden="true">${x}</span>`).join('')}${cells.join('')}</div>
  <p class="cal-legend"><span>zápas</span><span>harmonogram</span></p></section>`;
}


// ---- Kanál ----
function viewChannel() {
  const t = curTeam();
  const posts = S.posts.filter((p) => p.team === t);
  let lastDay = '';
  const feed = posts.map((p) => {
    const d = new Date(p.ts).toLocaleDateString('sv-SE');
    const dayH = d !== lastDay ? `<p class="feed-day">${d === realToday() ? 'Dnes' : fmtDL(d)}</p>` : '';
    lastDay = d;
    const mine = p.by?.email && p.by.email === S.user.email;
    return `${dayH}<div class="msg${mine ? ' msg--me' : ''}${p.sys ? ' msg--sys' : ''}">${p.by?.club ? `<span class="av av--club"><img src="${esc(D.club.crest)}" alt=""></span>` : avatar(p.by)}
      <div class="msg-b"><p class="msg-who"><b>${esc(mine ? 'Vy' : p.by?.name)}</b>${p.by?.role && p.by.role !== 'rodic' ? `<span class="badge">${p.by.role === 'spravca' ? 'Správca klubu' : 'Tréner'}</span>` : p.by?.sub && !mine ? `<span>rodič: ${esc(p.by.sub)}</span>` : ''}<span>${new Date(p.ts).toLocaleTimeString('sk-SK', { hour: '2-digit', minute: '2-digit' })}</span></p>
      <p class="msg-t">${esc(p.text)}</p>${p.card && /^#\//.test(p.card.href || '') ? `<a class="msg-card" href="${esc(p.card.href)}">${ic(p.card.icon || 'cal')}<span>${esc(p.card.text)}</span></a>` : ''}${!p.sys && (mine || canManage(p.team)) ? `<button class="msg-del" type="button" data-act="post-del" data-id="${p.id}" aria-label="Zmazať správu">${ic('trash')}</button>` : ''}</div></div>`;
  }).join('');
  return `<div class="page-head"><p class="kicker">Kanál kategórie</p><h1 class="disp" tabindex="-1">${esc(tLong(t))}</h1><p>Vidia ho rodičia hráčov tejto kategórie a tréneri.</p></div>
${teamChips('team', t)}
${posts.filter((p) => p.pin).map((p) => `<section class="pin" aria-label="Oznam"><p class="pin-h">${ic('pin')}<b>Oznam</b><span>${esc(p.by?.name || '')}${roleLabel(p.by) ? ' · ' + esc(roleLabel(p.by)) : ''}</span>${canManage(t) ? `<button class="link" type="button" data-act="post-unpin" data-id="${p.id}">Odopnúť</button>` : ''}</p><p class="msg-t">${esc(p.text)}</p></section>`).join('')}
<div class="feed" aria-live="polite">${feed || '<div class="empty"><b>Zatiaľ ticho</b>Napíšte prvú správu.</div>'}</div>
<div class="composer"><form data-form="post"><label class="sr" for="post-text">Správa do kanála ${esc(tShort(t))}</label><textarea class="textarea" id="post-text" name="text" rows="1" placeholder="Správa pre rodičov ${esc(tShort(t))}…" required></textarea>${canManage(t) ? '<label class="pin-tg" title="Pripnúť hore ako oznam"><input type="checkbox" name="pin"><span>Oznam</span></label>' : ''}<button class="btn" type="submit" aria-label="Poslať">${ic('send')}</button></form></div>`;
}

// ---- Harmonogram ----
function viewSchedule() {
  const t = curTeam();
  const mon = addDays(monday(TODAY), UI.week * 7), sun = addDays(mon, 6);
  const evs = events({ teams: [t], from: mon, to: sun });
  const days = [];
  for (let i = 0; i < 7; i++) { const d = addDays(mon, i); const list = evs.filter((e) => e.date === d); if (list.length) days.push([d, list]); }
  const label = UI.week === 0 ? 'Tento týždeň' : UI.week === 1 ? 'Budúci týždeň' : UI.week === -1 ? 'Minulý týždeň' : `${fmtD(mon).replace(/^\S+ /, '')} – ${fmtD(sun).replace(/^\S+ /, '')}`;
  return `<div class="page-head"><p class="kicker">Harmonogram</p><h1 class="disp" tabindex="-1">${esc(tLong(t))}</h1><p>Zápasy sa doťahujú zo Sportnetu samé. Tréningy, zrazy a spolujazdy píšu rodičia a tréneri.</p></div>
${teamChips('team', t)}
<div class="week-nav"><button class="icon-btn" type="button" data-act="week" data-d="-1" aria-label="Predchádzajúci týždeň">${ic('left')}</button>
  <b>${label}<br><span class="muted small" style="font:500 14px var(--f);text-transform:none;letter-spacing:0">${fmtDY(mon).replace(/\s\d{4}$/, '')} – ${fmtDY(sun)}</span></b>
  <button class="icon-btn" type="button" data-act="week" data-d="1" aria-label="Ďalší týždeň">${ic('right')}</button></div>
${days.length ? days.map(([d, list]) => `<section class="day" aria-label="${fmtDL(d)}"><h2 class="day-h${d === TODAY ? ' today' : ''}"><b>${DNI[dt(d).getDay()]}</b><span>${fmtDY(d)}${d === TODAY ? ' · dnes' : ''}</span></h2>${list.map((e) => evRow(e)).join('')}</section>`).join('')
  : `<div class="empty"><b>V tomto týždni nič</b>Pridajte tréning, zraz alebo spolujazdu – uvidia to všetci rodičia ${esc(tShort(t))}.</div>`}
<div style="height:80px"></div>
<button class="fab" type="button" data-act="entry-new">${ic('plus')}Pridať</button>`;
}
function entryForm(e) {
  const isNew = !e.id;
  const teams = myTeams();
  const places = D.areal.ihriska.map((q) => pitch(q.id)).map((p) => `<option value="${p.id}"${e.place === p.id ? ' selected' : ''}>${p.cislo} · ${esc(p.nazov)}</option>`).join('');
  return `<form data-form="entry" novalidate>
  <input type="hidden" name="id" value="${esc(e.id || '')}">
  ${teams.length > 1 ? `<label class="field"><span>Kategória</span><select class="select" name="team">${teams.map((s) => `<option value="${s}"${e.team === s ? ' selected' : ''}>${esc(tLong(s))}</option>`).join('')}</select></label>` : `<input type="hidden" name="team" value="${teams[0]}">`}
  <fieldset style="border:0;padding:0;margin:0 0 16px"><legend class="label" style="margin-bottom:8px">Čo</legend><div class="seg">${Object.entries(TYPES).map(([k, l]) => `<input type="radio" name="type" id="ty-${k}" value="${k}"${(e.type || 'trening') === k ? ' checked' : ''}><label for="ty-${k}">${l}</label>`).join('')}</div></fieldset>
  <label class="field"><span>Názov</span><input class="input" name="title" value="${esc(e.title || '')}" placeholder="napr. Tréning, Zraz pred zápasom v Senici" required></label>
  <label class="field"><span>Dátum</span><input class="input" type="date" name="date" value="${esc(e.date || TODAY)}" required></label>
  <div class="row2"><label class="field"><span>Od</span><input class="input" type="time" name="from" value="${esc(hm(e.from) || '16:00')}" required></label><label class="field"><span>Do</span><input class="input" type="time" name="to" value="${esc(hm(e.to))}"></label></div>
  <label class="field"><span>Miesto</span><select class="select" name="place"><optgroup label="Areál Častkovce">${places}</optgroup><option value="vonku"${e.place === 'vonku' ? ' selected' : ''}>U súpera / mimo areálu</option><option value="ine"${e.place === 'ine' ? ' selected' : ''}>Iné miesto</option></select></label>
  <label class="field" data-placetext${pitch(e.place) || !e.place ? ' hidden' : ''}><span>Kde presne</span><input class="input" name="placeText" value="${esc(e.placeText || '')}" placeholder="napr. parkovisko pri obecnom úrade"></label>
  <label class="field"><span>Poznámka</span><textarea class="textarea" name="note" placeholder="napr. vziať chrániče, odvoz zabezpečí p. Novák (4 voľné miesta)">${esc(e.note || '')}</textarea></label>
  <p class="err" id="entry-err" role="alert" hidden></p>
  <button class="btn btn--block" type="submit">${isNew ? 'Pridať do harmonogramu' : 'Uložiť zmeny'}</button>
  ${isNew ? '' : `<button class="btn btn--ghost btn--block" type="button" data-act="entry-del" data-id="${esc(e.id)}" style="margin-top:10px;color:var(--red-d)">${ic('trash')}Odstrániť</button>`}
</form>`;
}

// ---- Areál ----
function arealEvents(date) { return events({ date, onlyAreal: true }); }
function planSvg(date) {
  const A = D.areal;
  const evs = arealEvents(date);
  const cnt = (id) => evs.filter((e) => (e.kind === 'match' ? e.m.pitch : e.place) === id).length;
  const photo = !!A.podklad;
  // na leteckej snímke výrez tesne okolo areálu (vyrez = [x, y, šírka, výška] v súradniciach plánu); značky sa zmenšia s výrezom
  const vb = photo && A.vyrez ? A.vyrez : [0, 0, 1000, 680];
  const z = Math.max(0.6, vb[2] / 1000);
  const stripes = (w, h, a, b) => { let s = ''; const n = Math.max(4, Math.round(w / 40)); for (let i = 0; i < n; i++) s += `<rect x="${-w / 2 + (i * w) / n}" y="${-h / 2}" width="${w / n + .5}" height="${h}" fill="${i % 2 ? a : b}"/>`; return s; };
  const lines = (w, h, big) => {
    const i = 7, W = w - 2 * i, H = h - 2 * i, st = 'fill="none" stroke="#fff" stroke-width="2.6" opacity=".9"';
    let s = `<rect x="${-W / 2}" y="${-H / 2}" width="${W}" height="${H}" ${st}/><line x1="0" y1="${-H / 2}" x2="0" y2="${H / 2}" ${st}/><circle r="${Math.min(H * .16, 30)}" ${st}/>`;
    if (big) { const bw = W * .15, bh = H * .55; s += `<rect x="${-W / 2}" y="${-bh / 2}" width="${bw}" height="${bh}" ${st}/><rect x="${W / 2 - bw}" y="${-bh / 2}" width="${bw}" height="${bh}" ${st}/>`; }
    return s;
  };
  const rot = (x, y, deg) => { const r = (deg * Math.PI) / 180; return [x * Math.cos(r) - y * Math.sin(r), x * Math.sin(r) + y * Math.cos(r)]; };
  const pitches = A.ihriska.map((p) => {
    const turf = /umel/i.test(p.povrch), unk = !/tráva/i.test(p.povrch);
    const [a, b] = unk ? ['#8c9a86', '#83917d'] : turf ? ['#23795a', '#1f6c50'] : ['#3d8a4c', '#367d44'];
    const n = cnt(p.id);
    // na zábere z dronu: obrys ihriska (body), inak nakreslené ihrisko s čiarami
    let shape, cx = p.x, cy = p.y, bx, by;
    if (photo && p.body?.length > 2) {
      const pts = p.body.map((q) => q.join(',')).join(' ');
      cx = p.body.reduce((s, q) => s + q[0], 0) / p.body.length; cy = p.body.reduce((s, q) => s + q[1], 0) / p.body.length;
      // odznak počtu hneď vedľa čísla ihriska, aby bolo jasné, ku ktorému patrí
      [bx, by] = [46 * z, -24 * z];
      shape = `<g class="pitch-press"><polygon class="pitch-bg" points="${pts}" fill="rgba(255,255,255,.14)" stroke="rgba(255,255,255,.85)" stroke-width="3"/><polygon class="sel" points="${pts}" fill="rgba(210,35,26,.16)" stroke="#d2231a" stroke-width="6"/></g>`;
    } else {
      [bx, by] = rot(p.w / 2 - 4, -p.h / 2 + 4, p.rot);
      shape = `<g transform="translate(${p.x} ${p.y}) rotate(${p.rot})"><g class="pitch-press">
    <rect class="pitch-bg" x="${-p.w / 2 - 4}" y="${-p.h / 2 - 4}" width="${p.w + 8}" height="${p.h + 8}" rx="6" fill="rgba(255,255,255,.6)"/>
    ${stripes(p.w, p.h, a, b)}${lines(p.w, p.h, p.w > 200)}
    <rect class="sel" x="${-p.w / 2 - 7}" y="${-p.h / 2 - 7}" width="${p.w + 14}" height="${p.h + 14}" rx="9" fill="none" stroke="#d2231a" stroke-width="7"/>
  </g></g>`;
    }
    return `<g class="pitch" role="button" tabindex="0" data-act="pitch" data-id="${p.id}" aria-pressed="${UI.pitch === p.id}" aria-label="Ihrisko ${p.cislo}: ${esc(p.nazov)}, ${esc(p.povrch)} – ${n ? pl(n, 'udalosť', 'udalosti', 'udalostí') : 'voľné'} ${fmtD(date)}">
  ${shape}
  <circle cx="${cx}" cy="${cy}" r="${30 * z}" fill="#121317" stroke="#fff" stroke-width="${3.5 * z}" pointer-events="none"/><text class="pitch-n" x="${cx}" y="${cy + 11 * z}" text-anchor="middle" style="font-size:${32 * z}px">${p.cislo}</text>
  ${n ? `<g pointer-events="none"><rect x="${cx + bx - 30 * z}" y="${cy + by - 20 * z}" width="${60 * z}" height="${40 * z}" rx="${20 * z}" fill="#d2231a" stroke="#fff" stroke-width="${3.5 * z}"/><text class="pitch-c" x="${cx + bx}" y="${cy + by + 8 * z}" text-anchor="middle" style="font-size:${24 * z}px">${n}×</text></g>` : ''}
</g>`;
  }).join('');
  const blds = photo ? '' : (A.budovy || []).map((b) => `<g transform="translate(${b.x} ${b.y}) rotate(${b.rot || 0})" aria-hidden="true"><rect x="${-b.w / 2}" y="${-b.h / 2}" width="${b.w}" height="${b.h}" rx="6" fill="#f7f6f2" stroke="#c9c6be" stroke-width="2"/><text y="8" text-anchor="middle" class="bld">${esc(b.nazov)}</text></g>`).join('');
  const bg = photo ? `<image href="../${esc(A.podklad)}" x="0" y="0" width="1000" height="680" preserveAspectRatio="xMidYMid slice"/>` : `
    <rect width="1000" height="680" fill="#e4e6da"/>
    <path d="M0 560 C 160 520 240 640 400 680 L0 680 Z" fill="#d9d2bf"/><path d="M1000 520 C 900 560 820 640 760 680 L1000 680Z" fill="#cfc6ae"/>
    <path d="M30 0 C 40 120 30 200 20 330 S 40 600 230 680" fill="none" stroke="#cdc9bd" stroke-width="30" stroke-linecap="round"/>
    <path d="M30 0 C 40 120 30 200 20 330 S 40 600 230 680" fill="none" stroke="#efeee9" stroke-width="22" stroke-linecap="round"/>
    ${[[940, 110, 36], [975, 185, 30], [905, 50, 32], [985, 40, 26], [820, 30, 28], [980, 255, 22], [890, 175, 20], [760, 260, 16]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#7f9b6a" opacity=".85"/>`).join('')}`;
  return `<svg viewBox="${vb.join(' ')}" role="group" aria-label="Plán areálu v Častkovciach – 5 ihrísk, ${fmtDL(date)}">${bg}${blds}${pitches}</svg>`;
}
function viewAreal() {
  const date = UI.date || TODAY;
  const strip = [];
  const near = Math.abs(dt(date) - dt(TODAY)) / 864e5 < 20;
  const start = addDays(near ? TODAY : date, -2);
  for (let i = 0; i < 24; i++) strip.push(addDays(start, i));
  const hasEv = (d) => arealEvents(d).length > 0;
  const evs = arealEvents(date);
  const nextHome = D.matches.filter((m) => m.home && m.date > TODAY).map((m) => m.date).sort()[0];
  const unassigned = events({ date, onlyAreal: true }).filter((e) => e.kind === 'match' && !e.m.pitch);
  const pitchRow = (p) => {
    const n = evs.filter((e) => (e.kind === 'match' ? e.m.pitch : e.place) === p.id).length;
    const cls = /umel/i.test(p.povrch) ? ' pl-n--turf' : !/tráva/i.test(p.povrch) ? ' pl-n--unk' : '';
    return `<button class="pl" type="button" data-act="pitch" data-id="${p.id}"><span class="pl-n${cls}">${p.cislo}</span><span><b>${esc(p.nazov)}</b><small>${esc(p.povrch)}${p.popis ? ' · ' + esc(p.popis) : ''}</small></span><span class="pl-c${n ? ' on' : ''}" aria-label="${n ? pl(n, 'udalosť', 'udalosti', 'udalostí') : 'voľné'}">${n || '–'}</span></button>`;
  };
  return `<div class="page-head"><p class="kicker">Areál Častkovce · 5 ihrísk</p><h1 class="disp" tabindex="-1">${esc(fmtDL(date))}</h1><p>Ťuknite na ihrisko a uvidíte, kto a kedy na ňom v tento deň je.</p></div>
<div class="dates" role="group" aria-label="Deň">${strip.map((d) => `<button class="date${hasEv(d) ? ' has' : ''}" type="button" data-act="date" data-d="${d}" aria-pressed="${d === date}" aria-label="${fmtDL(d)}${hasEv(d) ? ', niečo sa deje' : ''}"><small>${d === TODAY ? 'dnes' : DNI_K[dt(d).getDay()]}</small><b>${dt(d).getDate()}</b><i></i></button>`).join('')}</div>
<div class="date-pick"><label class="sr" for="date-any">Iný dátum</label><input class="input" type="date" id="date-any" data-act-change="date-any" value="${date}">${nextHome ? `<button class="btn btn--ghost btn--sm" type="button" data-act="date" data-d="${nextHome}">Najbližší zápas doma · ${fmtD(nextHome)}</button>` : ''}</div>
<div class="plan">${planSvg(date)}<span class="plan-cap">${D.areal.podklad ? esc(D.areal.podkladPopis || 'Letecký pohľad') : 'Schematický plán'}</span></div>
<div class="pitches">${D.areal.ihriska.map((p) => pitchRow(pitch(p.id))).join('')}</div>
${unassigned.length ? `<section class="card"><h2 class="h3" style="margin-bottom:6px">Doma, ihrisko neurčené</h2><p class="muted small" style="margin:0 0 10px">Sportnet pri týchto zápasoch ihrisko zatiaľ neuvádza.</p>${unassigned.map((e) => evRow(e, { showTeam: true })).join('')}</section>` : ''}`;
}
function openPitch(id) {
  const p = pitch(id), date = UI.date || TODAY;
  UI.pitch = id;
  const evs = events({ date, pitchId: id });
  openSheet(`<div class="sheet-head"><div><p class="kicker">Ihrisko ${p.cislo} · ${esc(p.povrch)}</p><h2 class="h2" id="sheet-title">${esc(p.nazov)}</h2><p class="muted" style="margin:6px 0 0">${esc(fmtDL(date))}${p.popis ? ' · ' + esc(p.popis) : ''}</p></div><button class="icon-btn" type="button" data-act="sheet-close" aria-label="Zavrieť">${ic('x')}</button></div>`,
  `${evs.length ? evs.map((e) => evRow(e, { showTeam: true })).join('') : `<div class="empty" style="box-shadow:none"><b>Ihrisko je voľné</b>V tento deň tu nič nie je naplánované.</div>`}
  <button class="btn btn--block" type="button" data-act="entry-new" data-place="${p.id}" data-date="${date}" style="margin-top:12px">${ic('plus')}Pridať na toto ihrisko</button>`, () => { UI.pitch = null; syncPitchSel(); });
  syncPitchSel();
}
function syncPitchSel() { document.querySelectorAll('.pitch').forEach((g) => g.setAttribute('aria-pressed', String(g.dataset.id === UI.pitch))); }

// ---- Výjazdy (3D mapa + poradie výjazdov + balík štadióna) ----
function packs(slug) {
  const groups = new Map();
  for (const m of teamMatches(slug)) {
    if (m.home) continue;
    const key = m.ground || 'opp:' + m.opp;
    if (!groups.has(key)) groups.set(key, { key, g: ground(m.ground), opp: m.opp, noOpp: m.noOpp, crest: m.crest, matches: [] });
    groups.get(key).matches.push(m);
  }
  return [...groups.values()].map((x) => ({ ...x, next: x.matches.find((m) => m.date >= TODAY && !m.played), last: x.matches.filter((m) => m.played).at(-1) }));
}
const isoWeek = (s) => { const d = dt(s), t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())); const day = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - day); const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1)); return Math.ceil(((t - y0) / 864e5 + 1) / 7); };
const noYear = (s) => fmtDY(s).replace(/\s\d{4}$/, '');
const weekRange = (s) => { const mon = monday(s); return `${noYear(mon)} – ${noYear(addDays(mon, 6))}`; };
// všetky zápasy vonku v poradí sezóny: 1., 2., 3. výjazd …; najbližší je „next“
function trips(slug) {
  const ms = teamMatches(slug).filter((m) => !m.home);
  const nextIdx = ms.findIndex((m) => m.date >= TODAY && !m.played);
  return ms.map((m, i) => ({ n: i + 1, m, key: m.ground || 'opp:' + m.opp, g: ground(m.ground), state: i === nextIdx ? 'next' : i > nextIdx && nextIdx >= 0 ? 'future' : 'past' }));
}
// na mape jedna značka na štadión: najbližší budúci výjazd, inak posledný odohraný
function mapTrips(slug) {
  const by = new Map();
  for (const t of trips(slug)) {
    const cur = by.get(t.key);
    if (!cur || cur.state === 'past') by.set(t.key, t); // budúci má prednosť pred odohraným, z odohraných posledný
  }
  return [...by.values()].filter((t) => t.g?.geo).map((t) => ({
    key: t.key, n: t.n, state: t.state, geo: t.g.geo, presne: t.g.presne, opp: t.m.opp,
    dateShort: fmtD(t.m.date), dateLong: `${fmtDL(t.m.date)} ${t.m.time || ''}`.trim(), week: `${isoWeek(t.m.date)}. týždeň`,
  }));
}
const tableOf = (slug) => (/pripravka/.test(slug) ? null : D.tables?.[slug] || null);
const normN = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
function tableBlock(slug, opp) {
  const T = tableOf(slug);
  if (!T) return '';
  const o = T.rows.find((r) => normN(r.tim) === normN(opp));
  const us = T.rows.find((r) => r.klub === 'ok-castkovce.futbalnet.sk');
  if (!o) return '';
  const tile = (r, label, cls) => `<div class="pos ${cls}"><span class="pos-n">${r.poz}.</span><span><b>${esc(label)}</b><small>${r.body} b · skóre ${esc(r.skore)} · ${r.v}-${r.r}-${r.p}</small></span></div>`;
  return `<section class="card" aria-labelledby="tab-h"><p class="kicker">Tabuľka · ${esc(tShort(slug))}</p><h2 class="h3" id="tab-h">${esc(o.tim)}: ${o.poz}. miesto z ${T.rows.length}</h2>
  <div class="pos-row">${tile(o, 'Súper', 'pos--opp')}${us ? tile(us, 'OK Častkovce', 'pos--us') : ''}</div>
  <details class="tab-d"><summary class="link">Celá tabuľka</summary><table class="tab"><caption class="sr">${esc(T.sutaz)}</caption><thead><tr><th scope="col">#</th><th scope="col">Tím</th><th scope="col">Z</th><th scope="col">Skóre</th><th scope="col">B</th></tr></thead><tbody>
  ${T.rows.map((r) => `<tr${r === o ? ' class="is-opp"' : r === us ? ' class="is-us"' : ''}><td>${r.poz}</td><th scope="row">${esc(r.tim)}</th><td>${r.z}</td><td>${esc(r.skore)}</td><td><b>${r.body}</b></td></tr>`).join('')}</tbody></table>
  <p class="muted small" style="margin:8px 0 0">${esc(T.sutaz)} · Sportnet${D.tablesAt ? `, ${fmtDY(D.tablesAt.slice(0, 10))}` : ''}</p></details></section>`;
}
const tripPic = (t, x) => `<span class="trip-pic">${t.g?.foto ? `<img src="${esc(t.g.foto)}-s.webp" alt="" width="160" height="100" loading="lazy">` : crest(x || t.m, 'crest--line')}<b class="trip-n">${t.n}</b></span>`;
function tripCard(t, slug) {
  const m = t.m, g = t.g, s = ourScore(m), leave = t.state !== 'past' && leaveAt(m, g);
  return `<a class="trip trip--${t.state}" href="#/superi/${encodeURIComponent(t.key)}?t=${slug}">${tripPic(t)}
  <span class="trip-b"><span class="trip-w">${isoWeek(m.date)}. týždeň · ${esc(fmtD(m.date))}${m.time ? ` · ${esc(m.time)}` : ''}</span>
  <b class="trip-opp">${esc(m.opp)}</b>
  <span class="trip-s">${g ? `${km(g.km)} km · ${g.min} min` : 'ihrisko neuvedené'}${leave ? ` · vyraziť <b>${leave}</b>` : ''}${s ? ` · <b class="res res--${s.r}">${s.o}:${s.t}</b>` : t.state === 'past' ? ' · bez výsledku' : ''}</span></span></a>`;
}
function viewTrips(t, key) {
  const all = D.teams.filter((x) => D.matches.some((m) => m.team === x.slug && !m.home)).map((x) => x.slug);
  const others = all.filter((s) => !myTeams().includes(s));
  const list = trips(t);
  const chips = `<div class="chips" role="group" aria-label="Kategória">${[...myTeams(), ...(others.includes(t) ? [t] : [])].map((s) => `<button class="chip" type="button" data-act="team" data-t="${s}" aria-pressed="${s === t}">${esc(tShort(s))}</button>`).join('')}
  <label class="sr" for="other-team">Iná kategória</label><select class="select" id="other-team" data-act-change="team-other" style="width:auto;min-height:40px;border-radius:999px;padding:0 14px"><option value="">Iná kategória…</option>${others.map((s) => `<option value="${s}">${esc(tShort(s))}</option>`).join('')}</select></div>`;
  const side = key ? tripDetail(key, t) : tripList(list, t);
  return `<div class="page-head"><p class="kicker">Výjazdy · ${esc(tShort(t))}</p><h1 class="disp" tabindex="-1">${key ? 'Výjazd' : 'Mapa výjazdov'}</h1><p>${key ? 'Cesta, štadión zhora, tabuľka a čo je v harmonograme.' : 'Kam, kedy a v akom poradí cestujeme. Ťuknite na štadión na mape alebo v zozname.'}</p></div>
${chips}
<div class="vy${key ? ' vy--sel' : ''}">
  <div class="vy-map"><div id="map-slot" class="map-gl"></div>${key ? `<a class="map-back" href="#/superi?t=${t}">${ic('left')}Všetky výjazdy</a>` : ''}</div>
  <div class="vy-side">${side}</div>
</div>`;
}
function tripList(list, t) {
  if (!list.length) return '<div class="empty"><b>Žiadne zápasy vonku</b>Táto kategória zatiaľ nemá v rozpise zápas u súpera.</div>';
  const next = list.filter((x) => x.state === 'next'), fut = list.filter((x) => x.state === 'future'), past = list.filter((x) => x.state === 'past').reverse();
  const totalKm = [...next, ...fut].reduce((s, x) => s + (x.g ? x.g.km * 2 : 0), 0);
  return `<p class="muted small" style="margin:0 0 12px">${pl(list.length, 'výjazd', 'výjazdy', 'výjazdov')} v sezóne${totalKm ? ` · do konca ešte ~${km(totalKm)} km autom (tam aj späť)` : ''}</p>
  ${next.length ? `<h2 class="h3 trip-h">Najbližší výjazd</h2>${next.map((x) => tripCard(x, t)).join('')}` : ''}
  ${fut.length ? `<h2 class="h3 trip-h">Ďalšie výjazdy</h2>${fut.map((x) => tripCard(x, t)).join('')}` : ''}
  ${past.length ? `<details class="trip-past"${next.length || fut.length ? '' : ' open'}><summary class="h3 trip-h">Odohrané (${past.length})</summary>${past.map((x) => tripCard(x, t)).join('')}</details>` : ''}
  <p class="muted small" style="margin-top:16px">Rozpis, ihriská a tabuľky: Sportnet. Trasy a čas autom z Častkoviec: OpenStreetMap (OSRM). Pohľad zhora: ortofoto © GKÚ Bratislava, NLC (CC BY 4.0). „Vyraziť“ = výkop mínus cesta mínus hodina na príchod a rozcvičku.</p>`;
}
function tripDetail(key, t) {
  const x = packs(t).find((p) => p.key === key);
  if (!x) return `<div class="empty"><b>Výjazd sa nenašiel</b><a class="link" href="#/superi?t=${t}">Všetky výjazdy</a></div>`;
  const tr = trips(t).filter((z) => z.key === key);
  const cur = tr.find((z) => z.state !== 'past') || tr.at(-1);
  const g = x.g, m = cur?.m || x.next || x.last || x.matches.at(-1);
  const upcoming = !!(cur && cur.state !== 'past');
  const leave = upcoming && leaveAt(m, g);
  const s = !upcoming && ourScore(m);
  const dayEv = upcoming ? events({ teams: [t], date: m.date }) : [];
  const weekEv = upcoming ? events({ teams: [t], from: monday(m.date), to: addDays(monday(m.date), 6) }).filter((e) => e.date !== m.date) : [];
  const allM = x.noOpp ? x.matches : teamMatches(t).filter((z) => z.opp === x.opp || (x.g && z.ground === x.key));
  const place = g ? `${g.nazov}, ${g.obec}` : x.opp;
  return `<section class="card card--dark trip-head">
  <div class="match">${crest(x)}<div><p class="kicker kicker--light" style="margin-bottom:6px">${cur ? `${cur.n}. výjazd · ` : ''}${isoWeek(m.date)}. týždeň (${weekRange(m.date)})</p><h2 class="match-opp" style="font-size:27px">${esc(x.opp)}</h2><p class="match-meta">${g ? esc(g.nazov) : 'Ihrisko neuvedené'}</p></div></div>
  <dl class="facts"><div><dt>${upcoming ? 'Výkop' : 'Hralo sa'}</dt><dd>${esc(fmtD(m.date).replace(/^\S+ /, ''))} ${esc(m.time || '')}</dd></div><div><dt>Cesta</dt><dd>${g ? `${km(g.km)} km` : '—'}</dd></div><div><dt>${upcoming ? 'Vyraziť' : 'Výsledok'}</dt><dd>${upcoming ? leave || '—' : s ? `${s.o}:${s.t}` : '—'}</dd></div></dl>
  ${leave ? `<p class="trip-leave">${ic('clock')}<span>Z Častkoviec najneskôr o <b>${leave}</b> – cesta ~${g.min} min a hodina na príchod, prezlečenie a rozcvičku (${esc(fmtDL(m.date))}).</span></p>` : ''}
  <div class="card-actions">${navUrl(g) ? `<a class="btn btn--light btn--sm" href="${navUrl(g)}" target="_blank" rel="noopener">${ic('nav')}Google Mapy</a>` : ''}${wazeUrl(g) ? `<a class="btn btn--ghost btn--sm btn--on-dark" href="${wazeUrl(g)}" target="_blank" rel="noopener">Waze</a>` : ''}</div>
</section>
${g?.foto ? `<figure class="card top-view"><img src="${esc(g.foto)}.webp" alt="Štadión ${esc(g.nazov)} zhora" width="640" height="400" loading="lazy"><figcaption>Štadión zhora · ortofoto © GKÚ Bratislava, NLC (CC BY 4.0)</figcaption></figure>` : g && !g.presne ? '<p class="muted small card" style="padding:12px 16px">Presnú polohu ihriska na mape doplníme – Sportnet ju uvádza približne.</p>' : ''}
${upcoming ? `<section class="card" aria-labelledby="hd-h"><p class="kicker">Harmonogram · ${esc(fmtDL(m.date))}</p><h2 class="h3" id="hd-h">V deň zápasu</h2>
  <div style="margin-top:10px">${dayEv.map((e) => evRow(e)).join('')}</div>
  ${dayEv.filter((e) => e.kind === 'entry').length ? '' : '<p class="muted small" style="margin:4px 0 0">Zraz ani spolujazda zatiaľ nie sú v harmonograme – pridajte ich, uvidia ich všetci rodičia.</p>'}
  <div class="card-actions"><button class="btn btn--sm" type="button" data-act="entry-new" data-team="${t}" data-date="${m.date}" data-place="ine" data-placetext="Častkovce – štadión" data-type="zraz" data-title="${esc('Zraz – ' + x.opp)}" data-from="${leave ? leave.padStart(5, '0') : ''}">${ic('plus')}Zraz</button><button class="btn btn--ghost btn--sm" type="button" data-act="entry-new" data-team="${t}" data-date="${m.date}" data-place="vonku" data-placetext="${esc(place)}" data-type="odvoz" data-title="Spolujazda – voľné miesta v aute" data-from="${leave ? leave.padStart(5, '0') : ''}">${ic('car')}Ponúknuť spolujazdu</button><button class="btn btn--ghost btn--sm" type="button" data-act="share-pack" data-key="${esc(x.key)}" data-t="${t}">${ic('chat')}Do kanála</button></div>
  ${weekEv.length ? `<h3 class="label" style="margin:18px 0 8px">Ďalej v tom týždni</h3>${weekEv.map((e) => evRow(e, { showDate: true })).join('')}` : ''}
  <p style="margin:12px 0 0"><button class="link" type="button" data-act="week-of" data-d="${m.date}" data-t="${t}">Celý týždeň v harmonograme</button></p></section>` : ''}
${tableBlock(t, x.opp)}
${clubBlock(x, t, g)}
<section class="card"><h2 class="h3">Zápasy ${esc(tShort(t))} s týmto súperom</h2><ul class="mlist">${allM.map((z) => { const sc = ourScore(z); return `<li><span><b>${esc(fmtDL(z.date))}</b> ${esc(z.time || '')}<small>${z.home ? 'doma v Častkovciach' : 'vonku'} · ${esc(z.comp)}</small></span>${sc ? `<span class="score score--${sc.r}">${sc.o}:${sc.t}</span>` : z.played ? '<span class="score">–</span>' : `<span class="tag tag--blue">${relDay(z.date) || 'čaká'}</span>`}</li>`; }).join('')}</ul></section>`;
}

// ---- info o klube súpera (Výjazdy): údaje Sportnetu, naša bilancia so súperom vo všetkých kategóriách, zaujímavosť ----
function clubBlock(x, t, g) {
  const id = x.matches.find((m) => m.club)?.club;
  const c = (id && D.clubs?.[id]) || null;
  const o = (id && S.clubInfo?.[id]) || {};
  const fakt = o.fakt ?? c?.fakt ?? '';
  const tip = o.tip ?? g?.tip ?? '';
  const vs = id ? D.matches.filter((m) => m.club === id) : [];
  const sc = vs.map(ourScore).filter(Boolean);
  const w = sc.filter((r) => r.r === 'w').length, d = sc.filter((r) => r.r === 'd').length, l = sc.filter((r) => r.r === 'l').length;
  const cats = [...new Set(vs.map((m) => tShort(m.team)))];
  const adresa = g ? [g.ulica, `${g.psc} ${g.obec}`].filter((v) => v.trim()).join(', ') : '';
  return `<section class="card" aria-labelledby="club-h"><p class="kicker">O klube</p>
  <div class="match" style="margin-top:6px">${crest(x, 'crest--line')}<div><h2 class="h3" id="club-h">${esc(c?.nazov || x.opp)}</h2><p class="muted small" style="margin:2px 0 0">${esc([c?.zvaz, g?.obec].filter(Boolean).join(' · '))}</p></div></div>
  ${fakt ? `<div class="fact"><b>Vedeli ste?</b><p>${esc(fakt)}</p></div>` : ''}
  <dl class="kv">
    ${c?.druzstva?.length ? `<div><dt>Družstvá v sezóne</dt><dd>${c.druzstva.length}</dd></div>` : ''}
    ${vs.length ? `<div><dt>Hrajú s nami</dt><dd>${esc(cats.join(', '))}</dd></div>` : ''}
    ${sc.length ? `<div><dt>Naša bilancia tento rok</dt><dd>${w}&#8239;V · ${d}&#8239;R · ${l}&#8239;P</dd></div>` : ''}
    ${vs.length ? `<div><dt>Zápasy s nimi</dt><dd>${pl(vs.length, 'zápas', 'zápasy', 'zápasov')}</dd></div>` : ''}
    ${g ? `<div><dt>Ihrisko</dt><dd>${esc(g.nazov)}${adresa ? `<br><span class="muted small">${esc(adresa)}</span>` : ''}</dd></div><div><dt>Povrch</dt><dd>${g.umela ? 'umelá tráva' : 'tráva'}${g.rozmer ? ` · ${esc(g.rozmer)}` : ''}${g.kapacita ? ` · ${g.kapacita.toLocaleString('sk-SK')} miest` : ''}</dd></div>` : ''}
  </dl>
  ${tip ? `<div class="leave">${ic('car')}<span><b>Na cestu:</b> ${esc(tip)}</span></div>` : ''}
  ${canManage(t) && id ? `<div class="card-actions"><button class="btn btn--ghost btn--sm" type="button" data-act="club-edit" data-id="${esc(id)}" data-key="${esc(x.key)}">${ic('pen')}Upraviť info o klube</button></div>` : !fakt ? '<p class="muted small" style="margin:10px 0 0">Zaujímavosť o klube doplní tréner.</p>' : ''}
  <p class="muted small" style="margin:10px 0 0">V = výhry, R = remízy, P = prehry všetkých našich družstiev proti tomuto klubu (Sportnet; prípravky sa nepočítajú).</p></section>`;
}

// ---- Správa (tréner: svoje kategórie, správca klubu: celý klub) ----
const pendingParents = () => S.parents.filter((p) => !p.ok && p.kids.some((k) => canManage(k.team)));
function staffCard() {
  const n = pendingParents().length, cn = role() === 'spravca' ? S.coaches.filter((c) => !c.ok).length : 0;
  return `<a class="card staff" href="#/sprava">${ic('shield')}<span class="grow"><b>${esc(roleLabel(S.user))}</b><small>${n || cn ? [n && pl(n, 'rodič čaká', 'rodičia čakajú', 'rodičov čaká') + ' na schválenie', cn && pl(cn, 'tréner čaká', 'tréneri čakajú', 'trénerov čaká')].filter(Boolean).join(' · ') : 'Nikto nečaká na schválenie'}</small></span><span class="count">${n + cn}</span>${ic('right')}</a>`;
}
function viewAdmin() {
  if (!isStaff()) return '<div class="empty"><b>Správa je len pre trénerov a správcu klubu</b>Rolu nastavíte v profile.</div>';
  const spr = role() === 'spravca';
  const pend = pendingParents();
  const okP = S.parents.filter((p) => p.ok && p.kids.some((k) => canManage(k.team)));
  const kidsTxt = (p) => p.kids.map((k) => `${esc(k.name)} · ${esc(tShort(k.team))}`).join(', ');
  const pRow = (p, pending) => `<li><span class="av av--sm">${esc(initials(p.name))}</span><span class="grow"><b>${esc(p.name)}</b><small>${kidsTxt(p)}</small></span>${pending ? `<button class="btn btn--sm" type="button" data-act="par-ok" data-id="${p.id}">Schváliť</button><button class="icon-btn" type="button" data-act="par-no" data-id="${p.id}" aria-label="Zamietnuť: ${esc(p.name)}">${ic('x')}</button>` : `<button class="icon-btn" type="button" data-act="par-no" data-id="${p.id}" aria-label="Odobrať z kanála: ${esc(p.name)}">${ic('trash')}</button>`}</li>`;
  let left = `<section class="card" aria-labelledby="ap-h"><h2 class="h3" id="ap-h">Rodičia na schválenie <span class="count">${pend.length}</span></h2>
    ${pend.length ? `<ul class="list">${pend.map((p) => pRow(p, true)).join('')}</ul>` : '<p class="muted" style="margin:8px 0 0">Nikto nečaká. Nový rodič sa objaví tu a do kanála sa dostane po schválení.</p>'}</section>
  <section class="card" aria-labelledby="ok-h"><h2 class="h3" id="ok-h">Rodičia v kanáli <span class="count">${okP.length}</span></h2>
    ${okP.length ? `<ul class="list">${okP.map((p) => pRow(p, false)).join('')}</ul>` : '<p class="muted" style="margin:8px 0 0">Zatiaľ nikto.</p>'}</section>
  <section class="card"><h2 class="h3">Čo môžete upravovať</h2><div class="list">
    <a class="li" href="#/harmonogram"><span class="grow"><b>Harmonogram</b><small>všetky udalosti ${spr ? 'všetkých kategórií' : 'vašich kategórií'} – ťuknite na ••• pri udalosti</small></span>${ic('right')}</a>
    <a class="li" href="#/kanal"><span class="grow"><b>Kanál</b><small>mazať správy, pripnúť dôležitý oznam hore</small></span>${ic('right')}</a>
    <a class="li" href="#/superi"><span class="grow"><b>Výjazdy</b><small>pri každom súperovi zaujímavosť o klube a tip na cestu</small></span>${ic('right')}</a>
  </div></section>`;
  let right = '';
  if (spr) {
    const f = { ...(D.fees || {}), ...(S.cfg || {}), sumy: { ...(D.fees?.sumy || {}), ...(S.cfg?.sumy || {}) } };
    const allKids = [...S.parents.filter((p) => p.ok).flatMap((p) => p.kids.map((k) => ({ ...k, rodic: p.name }))), ...kids().map((k) => ({ ...k, rodic: S.user.name }))];
    const month = allKids.length ? fee(allKids[0]).month : '';
    right += `<section class="card" aria-labelledby="cf-h"><h2 class="h3" id="cf-h">Členské</h2><form data-form="cfg" novalidate style="margin-top:12px">
      <label class="field"><span>IBAN klubu</span><input class="input" name="iban" value="${esc(f.iban || '')}" placeholder="SK00 0000 0000 0000 0000 0000" autocomplete="off" inputmode="text"></label>
      <label class="field"><span>Príjemca</span><input class="input" name="prijemca" value="${esc(f.prijemca || 'Obecný klub Častkovce')}"></label>
      <div class="row2"><label class="field"><span>Deň splatnosti</span><input class="input" type="number" name="den" min="1" max="28" value="${Number(f.denSplatnosti) || 15}"></label><label class="field"><span>Pripomienka dní vopred</span><input class="input" type="number" name="dni" min="1" max="14" value="${Number(f.pripomienkaDniVopred) || 5}"></label></div>
      <p class="label" style="margin:4px 0 8px">Mesačná suma podľa kategórie (€)</p>
      <div class="sumy">${youthTeams().map((t) => `<label class="field"><span>${esc(tShort(t))}</span><input class="input" name="suma-${t}" inputmode="decimal" value="${f.sumy?.[t] ?? ''}" placeholder="€"></label>`).join('')}</div>
      <p class="err" id="cfg-err" role="alert" hidden></p>
      <button class="btn btn--block" type="submit">Uložiť členské</button>
      <p class="help" style="margin:10px 0 0">Kým nie je vyplnený IBAN a suma kategórie, automatické maily sa neposielajú.</p></form></section>
    <section class="card" aria-labelledby="pl-h"><h2 class="h3" id="pl-h">Platby za ${esc(month)}</h2>
      <ul class="list">${allKids.map((k) => { const x = fee(k); return `<li><span class="grow"><b>${esc(k.name)}</b><small>${esc(tShort(k.team))} · VS ${esc(x.vs)} · ${x.sum == null ? 'suma nenastavená' : String(x.sum).replace('.', ',') + ' €'}</small></span>${x.paid ? `<button class="btn btn--ghost btn--sm" type="button" data-act="unpay" data-k="${x.key}">${ic('check')}Zaplatené</button>` : `<button class="btn btn--sm" type="button" data-act="pay" data-k="${x.key}">Potvrdiť platbu</button>`}</li>`; }).join('')}</ul>
      <p class="help" style="margin:8px 0 0">Platbu potvrdíte podľa výpisu z účtu. Kto nezaplatí do splatnosti, dostane druhý mail.</p></section>
    <section class="card" aria-labelledby="tr-h"><h2 class="h3" id="tr-h">Tréneri</h2><ul class="list">${S.coaches.map((c) => `<li><span class="av av--sm" style="background:var(--navy-d)">${esc(initials(c.name))}</span><span class="grow"><b>${esc(c.name)}</b><small>${esc(c.teams.map((x) => tShort(x)).join(', '))}${c.ok ? '' : ' · čaká na schválenie'}</small></span>${c.ok ? `<button class="icon-btn" type="button" data-act="coach-no" data-id="${c.id}" aria-label="Odobrať trénera ${esc(c.name)}">${ic('trash')}</button>` : `<button class="btn btn--sm" type="button" data-act="coach-ok" data-id="${c.id}">Schváliť</button><button class="icon-btn" type="button" data-act="coach-no" data-id="${c.id}" aria-label="Zamietnuť ${esc(c.name)}">${ic('x')}</button>`}</li>`).join('')}</ul></section>
    <section class="card" aria-labelledby="ih-h"><h2 class="h3" id="ih-h">Ihriská v areáli</h2><form data-form="pitches" novalidate style="margin-top:10px">
      ${D.areal.ihriska.map((q) => { const p = pitch(q.id); return `<fieldset class="pitch-ed"><legend class="label">Ihrisko ${p.cislo}</legend><div class="row2"><label class="field"><span>Názov</span><input class="input" name="n-${p.id}" value="${esc(p.nazov)}"></label><label class="field"><span>Povrch</span><input class="input" name="p-${p.id}" value="${esc(p.povrch)}"></label></div><label class="field"><span>Poznámka</span><input class="input" name="d-${p.id}" value="${esc(p.popis || '')}"></label></fieldset>`; }).join('')}
      <button class="btn btn--block" type="submit">Uložiť ihriská</button></form></section>`;
  }
  return `<div class="page-head"><p class="kicker">${esc(roleLabel(S.user))}</p><h1 class="disp" tabindex="-1">Správa kanála</h1><p>${spr ? 'Celý klub: rodičia, tréneri, členské, platby a ihriská.' : 'Vaše kategórie: rodičia, harmonogram, správy a info k výjazdom.'}</p></div>
<div class="dash"><div>${left}</div><div>${right || `<section class="card"><h2 class="h3">Vaše kategórie</h2><p style="margin:8px 0 0">${coachTeams().map((x) => `<span class="badge" style="margin:0 6px 6px 0">${esc(tLong(x))}</span>`).join('')}</p><p class="muted small" style="margin:8px 0 0">Ďalšiu kategóriu pridáte v profile, v ostrej verzii ju potvrdí správca klubu.</p></section>`}</div></div>
<p class="muted small">Rodičia a tréneri v zoznamoch sú ukážkoví.</p>`;
}

// mapa: jeden trvalý prvok, ktorý sa po každom prekreslení vloží späť (MapLibre sa neštartuje znova)
let MAP = null, mapEl = null, mapInit = null, ROUTES = null, mapState = '', mapTeam = null;
async function mountMap(t, key) {
  const slot = app.querySelector('#map-slot');
  if (!slot) return;
  if (!mapEl) { mapEl = document.createElement('div'); mapEl.className = 'map-gl'; mapEl.setAttribute('role', 'region'); mapEl.setAttribute('aria-label', '3D mapa výjazdov'); }
  slot.replaceWith(mapEl);
  mapTeam = t;
  try {
    if (!mapInit) mapInit = (async () => {
      ROUTES = await fetch('trasy.json').then((r) => r.json()).catch(() => ({}));
      const { createMap } = await import('./mapa.js');
      MAP = await createMap(mapEl, { home: D.club.home || [17.7836, 48.688], crest: D.club.crest, onSelect: (k) => { location.hash = `#/superi/${encodeURIComponent(k)}?t=${mapTeam}`; } });
    })();
    await mapInit;
  } catch {
    mapEl.innerHTML = '<p class="map-off">3D mapa sa v tomto prehliadači nedá zobraziť. Všetky výjazdy sú v zozname.</p>';
    return;
  }
  MAP.resize();
  const st = `${t}|${key || ''}`;
  if (st === mapState) return;
  mapState = st;
  const mt = mapTrips(t);
  if (key) MAP.select(key, mt, ROUTES); else MAP.show(mt, ROUTES);
}

// ---- Profil a maily ----
function viewProfile() {
  const u = S.user;
  const n = u.notif || {};
  const sw = (k, label, sub) => `<li><span class="grow"><b>${label}</b><small>${sub}</small></span><span class="switch"><input type="checkbox" data-act-change="notif" data-k="${k}"${n[k] !== false ? ' checked' : ''} aria-label="${label}"><i></i></span></li>`;
  return `<div class="page-head"><p class="kicker">Profil</p><h1 class="disp" tabindex="-1">Môj účet</h1></div>
<section class="card"><div class="prof">${avatar(u)}<div style="min-width:0"><h2 class="h3">${esc(u.name)}</h2><p class="muted" style="margin:2px 0 0;overflow-wrap:anywhere">${esc(u.email)}</p>${isStaff() ? `<p style="margin:6px 0 0"><span class="badge">${esc(roleLabel(u))}</span></p>` : ''}</div></div>
  <ul class="list" style="margin-top:12px">${kids().map((k) => `<li><span class="av av--sm" style="background:var(--red)">${esc(initials(k.name))}</span><span class="grow"><b>${esc(k.name)}</b><small>${esc(tLong(k.team))}</small></span></li>`).join('')}</ul>
  <div class="card-actions"><button class="btn btn--ghost btn--sm" type="button" data-act="profile-edit">Upraviť profil</button>${isStaff() ? `<a class="btn btn--sm" href="#/sprava">${ic('shield')}Správa kanála</a>` : ''}</div></section>
${kids().map((k) => feeCard(k)).join('')}
<section class="card"><h2 class="h3" style="margin-bottom:4px">Upozornenia mailom</h2><ul class="list">
  ${sw('fees', 'Členské', `${(D.fees.denSplatnosti || 15) - (D.fees.pripomienkaDniVopred || 5)}. v mesiaci a v deň splatnosti (${D.fees.denSplatnosti || 15}.)`)}
  ${sw('schedule', 'Zmeny v harmonograme', 'keď niekto pridá alebo zmení udalosť mojej kategórie')}
  ${sw('chat', 'Nové správy v kanáli', 'raz denne súhrn')}
</ul></section>
<section class="card"><h2 class="h3" style="margin-bottom:4px">Šablóny mailov</h2><p class="muted small" style="margin:0 0 6px">Takto vyzerajú automatické maily. IBAN a sumy doplní klub.</p>
  <div class="list">${D.mails.map((m) => `<a class="li" href="#/maily/${m.id}"><span class="grow"><b>${esc(m.title)}</b><small>${esc(m.when)}</small></span>${ic('right').replace('<svg', '<svg width="20" height="20"')}</a>`).join('')}</div></section>
<div class="card-actions" style="margin-bottom:24px"><button class="btn btn--ghost" type="button" data-act="logout">${ic('out')}Odhlásiť sa</button><button class="btn btn--ghost" type="button" data-act="reset" style="color:var(--red-d)">Vymazať ukážku</button></div>`;
}
function viewMail(id) {
  const m = D.mails.find((x) => x.id === id) || D.mails[0];
  const k = kid() || { name: 'Tomáš', team: 'u11-pripravka' };
  const x = fee(k);
  const subj = m.subject.replace('{mesiac}', x.month).replace('{splatnost}', fmtDY(x.due));
  return `<p style="margin:0 0 10px"><a class="link" href="#/profil" style="display:inline-flex;align-items:center;gap:4px;min-height:44px">${ic('left').replace('<svg', '<svg width="18" height="18"')}Profil</a></p>
<div class="page-head"><p class="kicker">Automatický mail · ${esc(m.when)}</p><h1 class="disp" tabindex="-1">${esc(m.title)}</h1></div>
<div class="chips" role="group" aria-label="Šablóna">${D.mails.map((z) => `<a class="chip" href="#/maily/${z.id}"${z.id === m.id ? ' aria-current="true"' : ''}>${esc(z.title)}</a>`).join('')}</div>
<p class="mail-subj"><span>Predmet:</span> <b>${esc(subj)}</b><br><span>Od:</span> OK Častkovce · <span>Komu:</span> ${esc(S.user?.email || '')}</p>
<iframe class="mail-frame" src="maily/ukazka-${esc(m.id)}.html" title="Ukážka mailu: ${esc(m.title)}"></iframe>
<p class="muted small">Ukážka s vymysleným rodičom. Šablóna: <code>src/rodicia/maily/${esc(m.id)}.html</code> – premenné {{meno}}, {{dieta}}, {{suma}}, {{iban}}, {{vs}} … doplní odosielací skript.</p>`;
}

// ---- vysúvací panel: ťahá sa prstom 1:1, pustený pokračuje rýchlosťou prsta, pružina bez prekmitu ----
function spring({ from, to, v = 0, response = 0.38, damping = 1, onUpdate, onDone }) {
  if (reduced.matches) { onUpdate(to); onDone?.(); return { stop() {} }; }
  const k = (2 * Math.PI / response) ** 2, c = (4 * Math.PI * damping) / response;
  let x = from, vel = v, last = performance.now(), raf, stopped = false;
  const step = (t) => {
    if (stopped) return;
    const dt = Math.min(0.032, (t - last) / 1000); last = t;
    vel += (-k * (x - to) - c * vel) * dt; x += vel * dt;
    if (Math.abs(x - to) < 0.5 && Math.abs(vel) < 8) { onUpdate(to); onDone?.(); return; }
    onUpdate(x); raf = requestAnimationFrame(step);
  };
  raf = requestAnimationFrame(step);
  return { stop() { stopped = true; cancelAnimationFrame(raf); } };
}
const project = (v, d = 0.998) => ((v / 1000) * d) / (1 - d);
const rubber = (o, dim, c = 0.55) => (o * dim * c) / (dim + c * Math.abs(o));
let SH = null;
// kľúč prvku na obnovenie fokusu po prekreslení (ten istý data-act a údaje, alebo aspoň tie isté údaje – pay -> unpay)
function focusKeys(el) {
  if (!el || el === document.body || !app.contains(el)) return [];
  if (el.id) return [`#${CSS.escape(el.id)}`];
  if (!el.dataset.act) return [];
  const data = ['id', 't', 'd', 'i', 'k'].filter((k) => el.dataset[k] != null).map((k) => `[data-${k}="${CSS.escape(el.dataset[k])}"]`).join('');
  return [`[data-act="${CSS.escape(el.dataset.act)}"]${data}`, ...(data ? [data] : [])];
}
const refocus = (keys) => { for (const k of keys) { const el = app.querySelector(k); if (el) { el.focus({ preventScroll: true }); return true; } } return false; };
function openSheet(head, body, onClose) {
  closeSheet(true);
  const opener = document.activeElement;
  const openerKeys = focusKeys(opener);
  sheetRoot.innerHTML = `<div class="scrim" data-act="sheet-close"></div><div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title"><div class="sheet-grab">${head}</div><div class="sheet-body">${body}</div></div>`;
  const sheet = sheetRoot.querySelector('.sheet'), scrim = sheetRoot.querySelector('.scrim');
  app.inert = true;
  const H = () => sheet.offsetHeight;
  let y = H(), anim = null;
  const apply = (v) => { y = v; sheet.style.transform = `translateY(${v}px)`; scrim.style.opacity = String(Math.max(0, Math.min(1, 1 - v / H()))); };
  apply(y);
  anim = spring({ from: y, to: 0, onUpdate: apply });
  SH = { sheet, onClose, opener, openerKeys, get y() { return y; }, apply, setAnim(a) { anim?.stop(); anim = a; }, stop() { anim?.stop(); } };
  const t = sheet.querySelector('#sheet-title'); if (t) { t.tabIndex = -1; t.focus({ preventScroll: true }); }
  // ťahanie za hlavičku
  const grab = sheet.querySelector('.sheet-grab');
  let drag = null;
  grab.addEventListener('pointerdown', (e) => {
    // počas zatváracej animácie (SH už patrí inému alebo žiadnemu panelu) sa nechytá
    if (SH?.sheet !== sheet || e.target.closest('button, a, input, select, textarea')) return;
    SH.stop(); grab.setPointerCapture(e.pointerId);
    drag = { y0: y, p0: e.clientY, hist: [[e.timeStamp, e.clientY]] };
  });
  grab.addEventListener('pointermove', (e) => {
    if (!drag) return;
    let ny = drag.y0 + e.clientY - drag.p0;
    if (ny < 0) ny = -rubber(-ny, H());
    apply(ny);
    drag.hist.push([e.timeStamp, e.clientY]); if (drag.hist.length > 6) drag.hist.shift();
  });
  const end = () => {
    if (!drag) return;
    const h = drag.hist, a = h[0], b = h[h.length - 1];
    const v = b[0] - a[0] > 0 ? ((b[1] - a[1]) / (b[0] - a[0])) * 1000 : 0;
    drag = null;
    if (SH?.sheet !== sheet) return;
    if (y + project(v) > H() * 0.45) closeSheet(false, v);
    else SH.setAnim(spring({ from: y, to: 0, v, damping: 0.85, onUpdate: apply }));
  };
  grab.addEventListener('pointerup', end); grab.addEventListener('pointercancel', end);
}
function closeSheet(instant = false, v = 0) {
  if (!SH) return;
  const s = SH; SH = null;
  // fokus späť na prvok, ktorý panel otvoril; ak ho medzitým prekreslenie nahradilo, na jeho nový ekvivalent, inak na nadpis
  const done = () => {
    sheetRoot.innerHTML = ''; app.inert = false; s.onClose?.();
    if (s.opener && document.contains(s.opener)) s.opener.focus({ preventScroll: true });
    else if (!refocus(s.openerKeys)) focusTitle();
  };
  if (instant) { s.stop(); done(); return; }
  s.setAnim(spring({ from: s.y, to: s.sheet.offsetHeight + 20, v, onUpdate: s.apply, onDone: done }));
}
addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && SH) closeSheet();
  const g = e.target.closest?.('.pitch');
  if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openPitch(g.dataset.id); }
});

// ---- smerovanie ----
let lastRoute = '';
function route() { const h = location.hash.slice(1) || '/'; const [p, q] = h.split('?'); return { path: p || '/', q: new URLSearchParams(q || '') }; }
function render() {
  if (!D) return;
  const { path, q } = route();
  if (!S.user || S.stage !== 'app') { app.innerHTML = S.stage === 'setup' ? viewSetup() : viewLogin(); focusTitle(); return; }
  seed();
  if (q.get('t') && D.teams.some((t) => t.slug === q.get('t'))) UI.team = q.get('t');
  if (q.get('d') && /^\d{4}-\d{2}-\d{2}$/.test(q.get('d'))) UI.date = q.get('d');
  const parts = path.split('/').filter(Boolean);
  let body, mapArgs = null;
  switch (parts[0]) {
    case 'kanal': body = viewChannel(); break;
    case 'harmonogram': body = viewSchedule(); break;
    case 'areal': body = viewAreal(); break;
    case 'superi': { const tt = UI.team && D.teams.some((t) => t.slug === UI.team) ? UI.team : curTeam(); const k = parts[1] ? (() => { try { return decodeURIComponent(parts[1]); } catch { return '\u0000'; } })() : null; body = viewTrips(tt, k); mapArgs = [tt, k]; break; }
    case 'profil': body = viewProfile(); break;
    case 'sprava': body = viewAdmin(); break;
    case 'maily': body = viewMail(parts[1]); break;
    default: body = viewHome();
  }
  const changed = path !== lastRoute;
  const scrollY = window.scrollY;
  const keep = changed ? [] : focusKeys(document.activeElement); // čip, týždeň, deň… ostane vo fokuse aj po prekreslení
  app.innerHTML = shell(path, body);
  if (mapArgs) mountMap(...mapArgs);
  if (keep.length) refocus(keep);
  if (changed) {
    lastRoute = path;
    if (parts[0] === 'kanal') requestAnimationFrame(() => window.scrollTo(0, document.body.scrollHeight));
    else window.scrollTo(0, 0);
    focusTitle();
  } else window.scrollTo(0, scrollY);
}
function focusTitle() { const h = app.querySelector('h1[tabindex="-1"]'); if (h) h.focus({ preventScroll: true }); }
addEventListener('hashchange', render);

// ---- akcie ----
function readPhoto(file) {
  return new Promise((ok, fail) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      const s = 320, c = document.createElement('canvas'); c.width = c.height = s;
      const r = Math.max(s / img.width, s / img.height), w = img.width * r, h = img.height * r;
      c.getContext('2d').drawImage(img, (s - w) / 2, (s - h) / 2, w, h);
      URL.revokeObjectURL(url); ok(c.toDataURL('image/jpeg', 0.82));
    };
    img.onerror = () => { URL.revokeObjectURL(url); fail(new Error('obrázok')); };
    img.src = url;
  });
}
function readKids(form) {
  return UI.draftKids.map((k, i) => ({ ...k, name: (form.elements[`kid-name-${i}`]?.value || '').trim(), team: form.elements[`kid-team-${i}`]?.value || '' }));
}
// po zmene fotky prekresliť formulár profilu bez straty rozpísaných údajov a s fokusom na výbere fotky
function replaceProfileForm(f) {
  UI.draftKids = readKids(f);
  UI.draftRole = f.elements.role?.value; UI.draftCoach = [...f.querySelectorAll('input[name=coach]:checked')].map((i) => i.value);
  const keep = { name: f.elements.name.value, consent: f.elements.consent?.checked };
  const box = document.createElement('div'); box.innerHTML = profileForm(S.stage === 'setup'); const nf = box.firstElementChild;
  nf.elements.name.value = keep.name; if (nf.elements.consent) nf.elements.consent.checked = !!keep.consent;
  f.replaceWith(nf);
  nf.elements.photo.focus({ preventScroll: true });
}
function rerenderKids(form) {
  const box = form.querySelector('#kids');
  box.innerHTML = UI.draftKids.map((k, i) => kidFields(k, i, UI.draftKids.length)).join('');
}
function newEntry(preset = {}) {
  const t = preset.team || curTeam();
  openSheet(`<div class="sheet-head"><div><p class="kicker">Harmonogram ${esc(tShort(t))}</p><h2 class="h2" id="sheet-title">Nová udalosť</h2></div><button class="icon-btn" type="button" data-act="sheet-close" aria-label="Zavrieť">${ic('x')}</button></div>`, entryForm({ team: t, ...preset }));
}
document.addEventListener('click', async (e) => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const a = el.dataset.act;
  if (a === 'sheet-close') return closeSheet();
  if (a === 'magic') { S.stage = S.user?.name ? 'app' : 'setup'; if (!S.user) S.user = null; save(); UI.draftKids = null; UI.photo = undefined; return render(); }
  if (a === 'change-mail') { S.stage = 'login'; save(); return render(); }
  if (a === 'kid-add') { const f = el.closest('form'); UI.draftKids = readKids(f); UI.draftKids.push({ id: uid(), name: '', team: '' }); rerenderKids(f); f.querySelector(`[name="kid-name-${UI.draftKids.length - 1}"]`).focus(); return; }
  if (a === 'kid-del') { const f = el.closest('form'); UI.draftKids = readKids(f); UI.draftKids.splice(Number(el.dataset.i), 1); rerenderKids(f); return; }
  if (a === 'photo-del') { UI.photo = null; replaceProfileForm(el.closest('form')); return; }
  if (a === 'kid') { S.kid = Number(el.dataset.i); UI.team = null; save(); return render(); }
  if (a === 'team') { UI.team = el.dataset.t; if (route().path.startsWith('/superi')) { location.hash = '#/superi?t=' + el.dataset.t; return; } return render(); }
  if (a === 'week') { UI.week += Number(el.dataset.d); return render(); }
  if (a === 'date') { UI.date = el.dataset.d; history.replaceState(null, '', '#/areal?d=' + el.dataset.d); render(); app.querySelector(`.date[data-d="${el.dataset.d}"]`)?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: reduced.matches ? 'auto' : 'smooth' }); return; }
  if (a === 'pitch') return openPitch(el.dataset.id);
  if (a === 'entry-new') { const d = el.dataset; return newEntry({ team: d.team || undefined, date: d.date, place: d.place, placeText: d.placetext, type: d.type, title: d.title, from: d.from || undefined }); }
  if (a === 'entry-edit') { const x = S.entries.find((z) => z.id === el.dataset.id); if (!x) return; openSheet(`<div class="sheet-head"><div><p class="kicker">Harmonogram ${esc(tShort(x.team))}</p><h2 class="h2" id="sheet-title">Upraviť udalosť</h2></div><button class="icon-btn" type="button" data-act="sheet-close" aria-label="Zavrieť">${ic('x')}</button></div>`, entryForm(x)); return; }
  if (a === 'entry-del') { S.entries = S.entries.filter((z) => z.id !== el.dataset.id); save(); closeSheet(); toast('Udalosť odstránená'); return render(); }
  if (a === 'copy') { try { await navigator.clipboard.writeText(el.dataset.v); toast('Skopírované'); } catch { toast(el.dataset.v); } return; }
  if (a === 'pay' || a === 'unpay') { if (a === 'pay') S.paid[el.dataset.k] = Date.now(); else delete S.paid[el.dataset.k]; save(); toast(a === 'pay' ? 'Označené ako zaplatené – v ostrej verzii to potvrdí klub podľa výpisu' : 'Označenie zrušené'); return render(); }
  if (a === 'post-del') { const p = S.posts.find((x) => x.id === el.dataset.id); if (p && (p.by?.email === S.user.email || canManage(p.team))) { S.posts = S.posts.filter((x) => x !== p); save(); toast('Správa zmazaná'); render(); } return; }
  if (a === 'post-unpin') { const p = S.posts.find((x) => x.id === el.dataset.id); if (p && canManage(p.team)) { p.pin = false; save(); render(); } return; }
  if (a === 'par-ok' || a === 'par-no') { const p = S.parents.find((x) => x.id === el.dataset.id); if (!p) return; if (a === 'par-ok') { p.ok = true; toast(`${p.name} je v kanáli`); } else { S.parents = S.parents.filter((x) => x !== p); toast('Odobraté z kanála'); } save(); return render(); }
  if (a === 'coach-ok' || a === 'coach-no') { const c = S.coaches.find((x) => x.id === el.dataset.id); if (!c || role() !== 'spravca') return; if (a === 'coach-ok') { c.ok = true; toast(`${c.name} je tréner ${c.teams.map((x) => tShort(x)).join(', ')}`); } else { S.coaches = S.coaches.filter((x) => x !== c); toast('Tréner odobratý'); } save(); return render(); }
  if (a === 'club-edit') { const id = el.dataset.id, c = D.clubs?.[id] || {}, o = S.clubInfo[id] || {}, g = ground(el.dataset.key); openSheet(`<div class="sheet-head"><div><p class="kicker">Info o klube</p><h2 class="h2" id="sheet-title">${esc(c.nazov || '')}</h2></div><button class="icon-btn" type="button" data-act="sheet-close" aria-label="Zavrieť">${ic('x')}</button></div>`, `<form data-form="club" novalidate><input type="hidden" name="id" value="${esc(id)}"><label class="field"><span>Zaujímavosť o klube</span><textarea class="textarea" name="fakt" placeholder="napr. úspech klubu, známy odchovanec, výročie">${esc(o.fakt ?? c.fakt ?? '')}</textarea></label><label class="field"><span>Tip na cestu</span><textarea class="textarea" name="tip" placeholder="napr. parkovanie za tribúnou, vchod z bočnej ulice">${esc(o.tip ?? g?.tip ?? '')}</textarea></label><button class="btn btn--block" type="submit">Uložiť</button></form>`); return; }
  if (a === 'cal') { UI.cal = (UI.cal || 0) + Number(el.dataset.d); return render(); }
  if (a === 'week-of') { UI.team = el.dataset.t; UI.week = Math.round((dt(monday(el.dataset.d)) - dt(monday(TODAY))) / (7 * 864e5)); location.hash = '#/harmonogram'; return; }
  if (a === 'share-pack') {
    const x = packs(el.dataset.t).find((p) => p.key === el.dataset.key); if (!x) return;
    const m = x.next, g = x.g, lv = m && leaveAt(m, g);
    S.posts.push({ id: uid(), team: el.dataset.t, by: me(), text: `Výjazd: ${x.opp}, ${m ? fmtDL(m.date) + ' o ' + (m.time || '?') : ''}.${g ? ` ${km(g.km)} km, ~${g.min} min autom.` : ''}${lv ? ` Vyraziť najneskôr o ${lv}.` : ''} Kto má voľné miesto v aute?`, card: { icon: 'route', text: `Balík štadióna – ${g ? g.nazov : x.opp}`, href: `#/superi/${encodeURIComponent(x.key)}?t=${el.dataset.t}` }, ts: Date.now() });
    save(); UI.team = el.dataset.t; location.hash = '#/kanal'; toast('Poslané do kanála'); return;
  }
  if (a === 'profile-edit') { UI.draftKids = null; UI.photo = undefined; UI.draftRole = UI.draftCoach = undefined; openSheet(`<div class="sheet-head"><div><p class="kicker">Profil</p><h2 class="h2" id="sheet-title">Upraviť profil</h2></div><button class="icon-btn" type="button" data-act="sheet-close" aria-label="Zavrieť">${ic('x')}</button></div>`, profileForm(false)); return; }
  if (a === 'logout') { closeSheet(true); S.stage = 'login'; save(); location.hash = '#/'; return render(); }
  if (a === 'reset') { localStorage.removeItem(KEY); location.hash = ''; location.reload(); }
});
document.addEventListener('change', async (e) => {
  const el = e.target;
  if (el.name === 'photo' && el.files?.[0]) {
    const f = el.closest('form');
    try { UI.photo = await readPhoto(el.files[0]); } catch { el.value = ''; toast('Fotku sa nepodarilo načítať – vyberte obrázok JPG alebo PNG'); return; }
    if (document.contains(f)) replaceProfileForm(f);
    return;
  }
  if (el.name === 'place') { const box = el.form.querySelector('[data-placetext]'); if (box) box.hidden = !!pitch(el.value); return; }
  const act = el.dataset.actChange;
  if (act === 'date-any' && el.value) { UI.date = el.value; history.replaceState(null, '', '#/areal?d=' + el.value); return render(); }
  if (act === 'sort') { UI.sort = el.value; return render(); }
  if (act === 'team-other' && el.value) { UI.team = el.value; if (route().path.startsWith('/superi')) { location.hash = '#/superi?t=' + el.value; return; } return render(); }
  if (act === 'notif') { S.user.notif = { ...(S.user.notif || {}), [el.dataset.k]: el.checked }; save(); toast(el.checked ? 'Zapnuté' : 'Vypnuté'); }
});
document.addEventListener('submit', (e) => {
  const f = e.target, kind = f.dataset.form;
  if (!kind) return;
  e.preventDefault();
  f.querySelectorAll('[aria-invalid]').forEach((x) => { x.removeAttribute('aria-invalid'); x.removeAttribute('aria-describedby'); });
  // chyba: oznámi ju čítačka (role=alert), pole je označené a odkazuje na text chyby
  const err = (id, msg, field) => { const p = document.getElementById(id); p.textContent = msg; p.hidden = false; if (field) { field.setAttribute('aria-invalid', 'true'); field.setAttribute('aria-describedby', id); field.focus(); } };
  if (kind === 'login') {
    const v = f.elements.email.value.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) return err('login-err', 'Zadajte platnú e-mailovú adresu.', f.elements.email);
    if (S.user && S.user.email !== v) { S.user = null; S.posts = []; S.entries = []; S.paid = {}; S.seeded = false; }
    S.email = v; S.stage = 'sent'; save(); return render();
  }
  if (kind === 'profile') {
    const name = f.elements.name.value.trim();
    const roleV = f.elements.role?.value || 'rodic';
    const coach = [...f.querySelectorAll('input[name=coach]:checked')].map((i) => i.value);
    let ks = readKids(f);
    if (roleV !== 'rodic') ks = ks.filter((k) => k.name || k.team); // tréner a správca nemusia mať dieťa v klube
    if (name.length < 3) return err('prof-err', 'Napíšte svoje meno a priezvisko.', f.elements.name);
    if (roleV === 'trener' && !coach.length) return err('prof-err', 'Vyberte, ktoré kategórie trénujete.', f.querySelector('input[name=coach]'));
    const bad = ks.findIndex((k) => k.name.length < 3 || !k.team);
    if (bad >= 0) return err('prof-err', `Doplňte meno a kategóriu dieťaťa${ks.length > 1 ? ` č. ${bad + 1}` : ''}.`, f.elements[ks[bad].name.length < 3 ? `kid-name-${bad}` : `kid-team-${bad}`]);
    if (f.elements.consent && !f.elements.consent.checked) return err('prof-err', 'Bez súhlasu nemôžeme účet vytvoriť.', f.elements.consent);
    let seq = Math.max(41, ...kids().map((k) => k.seq || 0));
    const photo = UI.photo !== undefined ? UI.photo : S.user?.photo || null;
    S.user = { ...(S.user || {}), email: S.email, name, photo, role: roleV, coach: roleV === 'trener' ? coach : [], kids: ks.map((k) => ({ ...k, seq: k.seq || ++seq })), notif: S.user?.notif || { fees: true, schedule: true, chat: false } };
    const first = S.stage === 'setup';
    S.stage = 'app'; S.kid = 0; UI.draftKids = null; UI.photo = undefined; UI.draftRole = UI.draftCoach = undefined; UI.team = null; save();
    closeSheet(true);
    if (first) { location.hash = '#/'; toast(`Vitajte, ${name.split(' ')[0]}!`); }
    else toast('Profil uložený');
    return render();
  }
  if (kind === 'club') {
    const id = f.elements.id.value;
    S.clubInfo[id] = { fakt: f.elements.fakt.value.trim(), tip: f.elements.tip.value.trim() };
    save(); closeSheet(); toast('Info o klube uložené'); return render();
  }
  if (kind === 'cfg') {
    const iban = f.elements.iban.value.replace(/\s+/g, '').toUpperCase();
    if (iban && !/^SK\d{22}$/.test(iban)) return err('cfg-err', 'IBAN má tvar SK + 22 číslic (napr. SK12 3456 …).', f.elements.iban);
    const den = Number(f.elements.den.value), dni = Number(f.elements.dni.value);
    if (!(den >= 1 && den <= 28)) return err('cfg-err', 'Deň splatnosti musí byť 1 až 28.', f.elements.den);
    if (!(dni >= 1 && dni < den)) return err('cfg-err', 'Pripomienka musí prísť aspoň deň pred splatnosťou.', f.elements.dni);
    const sumy = {};
    for (const t of youthTeams()) { const v = f.elements['suma-' + t].value.replace(',', '.'); if (v !== '') sumy[t] = Number(v); }
    S.cfg = { iban: iban ? iban.replace(/(.{4})/g, '$1 ').trim() : null, prijemca: f.elements.prijemca.value.trim() || 'Obecný klub Častkovce', denSplatnosti: den, pripomienkaDniVopred: dni, sumy };
    save(); toast('Členské uložené'); return render();
  }
  if (kind === 'pitches') {
    for (const p of D.areal.ihriska) S.pitchCfg[p.id] = { nazov: f.elements['n-' + p.id].value.trim() || p.nazov, povrch: f.elements['p-' + p.id].value.trim() || p.povrch, popis: f.elements['d-' + p.id].value.trim() };
    save(); toast('Ihriská uložené'); return render();
  }
  if (kind === 'post') {
    const text = f.elements.text.value.trim();
    if (!text) return;
    S.posts.push({ id: uid(), team: curTeam(), by: me(), text, ts: Date.now(), pin: !!f.elements.pin?.checked && canManage(curTeam()) });
    save(); render(); requestAnimationFrame(() => { window.scrollTo(0, document.body.scrollHeight); document.getElementById('post-text')?.focus(); });
    return;
  }
  if (kind === 'entry') {
    const v = Object.fromEntries(new FormData(f));
    if (!v.title.trim()) return err('entry-err', 'Napíšte názov udalosti.', f.elements.title);
    if (!v.date) return err('entry-err', 'Vyberte dátum.', f.elements.date);
    if (!v.from) return err('entry-err', 'Zadajte čas začiatku.', f.elements.from);
    if (v.to && toMin(v.to) <= toMin(v.from)) return err('entry-err', 'Koniec musí byť po začiatku.', f.elements.to);
    const data = { team: v.team, date: v.date, from: v.from, to: v.to, type: v.type, title: v.title.trim(), place: v.place, placeText: pitch(v.place) ? '' : v.placeText.trim(), note: v.note.trim() };
    const old = v.id && S.entries.find((z) => z.id === v.id);
    if (old) Object.assign(old, data, { by: me(), demo: false, ts: Date.now() });
    else S.entries.push({ id: uid(), ...data, by: me(), ts: Date.now() });
    S.posts.push({ id: uid(), team: v.team, by: me(), text: `${old ? 'Zmenil(a) v harmonograme' : 'Pridal(a) do harmonogramu'}: ${data.title}`, card: { icon: 'cal', text: `${fmtDL(data.date)} · ${data.from}${data.to ? '–' + data.to : ''} · ${placeName(data)}`, href: '#/harmonogram' }, ts: Date.now() });
    save(); closeSheet();
    // presuň harmonogram na týždeň udalosti
    UI.week = Math.round((dt(monday(data.date)) - dt(monday(TODAY))) / (7 * 864e5)); UI.team = v.team;
    toast(old ? 'Zmena uložená' : 'Pridané do harmonogramu');
    return render();
  }
});
// pole správy rastie s textom
document.addEventListener('input', (e) => { if (e.target.id === 'post-text') { e.target.style.height = 'auto'; e.target.style.height = Math.min(140, e.target.scrollHeight) + 'px'; } });
document.addEventListener('keydown', (e) => { if (e.target.id === 'post-text' && e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); e.target.form.requestSubmit(); } });

// zápasy bez súpera na Sportnete (turnaje prípravok) – nech nikde nie je prázdny názov
fetch('data.json').then((r) => r.json()).then((d) => { for (const m of d.matches) if (!m.opp) { m.opp = 'Súper neuvedený'; m.noOpp = true; } D = d; render(); }).catch(() => { app.innerHTML = '<p class="boot">Údaje sa nepodarilo načítať.</p>'; });
