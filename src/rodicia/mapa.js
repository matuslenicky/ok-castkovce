// 3D mapa výjazdov (MapLibre GL, vlastná kópia vo vendor/ kvôli CSP). Terén Slovenska z výškových dlaždíc (Terrain Tiles,
// AWS), podklad OpenFreeMap (OpenStreetMap), trasy autom z Častkoviec (OSRM, trasy.json) a nad každým štadiónom poradie
// výjazdu s dátumom. Po výbere sa kamera preletí po trase a zastaví sa nad štadiónom kolmo zhora na ortofote ZBGIS
// (© GKÚ Bratislava, NLC, CC BY 4.0). Kameru môže používateľ kedykoľvek chytiť – let sa preruší (MapLibre to robí sám).
let ml = null;
const STYLE = 'https://tiles.openfreemap.org/styles/positron';
const ORTO = 'https://zbgisws.skgeodesy.sk/zbgis_ortofoto_wms/service.svc/get?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=1&STYLES=&CRS=EPSG:3857&BBOX={bbox-epsg-3857}&WIDTH=512&HEIGHT=512&FORMAT=image/jpeg';
const DEM = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png';
const COLORS = { next: '#d2231a', future: '#262b74', past: '#8a8d94' };
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

function cssOnce() {
  if (document.querySelector('link[data-maplibre]')) return;
  const l = document.createElement('link');
  l.rel = 'stylesheet'; l.href = new URL('./vendor/maplibre-gl.css', import.meta.url).href; l.dataset.maplibre = '';
  document.head.append(l);
}
const webgl = () => { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; } };

// el = trvalý prvok mapy (presúva sa medzi prekresleniami stránky), home = [lon, lat], crest = erb klubu
export async function createMap(el, { home, crest, onSelect }) {
  if (!webgl()) throw new Error('webgl');
  cssOnce();
  ml = ml || (await import('./vendor/maplibre-gl.mjs'));
  // server ortofota ZBGIS odmieta veľa súbežných požiadaviek (HTTP/2 chyba) – menej naraz
  ml.setMaxParallelImageRequests?.(8);
  const touch = matchMedia('(pointer: coarse)').matches;
  const map = new ml.Map({
    container: el, style: STYLE, center: [18.9, 48.55], zoom: 6.4, pitch: 50, bearing: -12, maxPitch: 75,
    maxBounds: [[14.8, 46.6], [23.6, 50.4]], attributionControl: { compact: true }, cooperativeGestures: touch,
    locale: {
      'CooperativeGesturesHandler.MobileHelpText': 'Mapu posuniete dvoma prstami',
      'CooperativeGesturesHandler.WindowsHelpText': 'Mapu priblížite kolieskom s klávesom Ctrl',
      'CooperativeGesturesHandler.MacHelpText': 'Mapu priblížite kolieskom s klávesom ⌘',
      'NavigationControl.ZoomIn': 'Priblížiť', 'NavigationControl.ZoomOut': 'Oddialiť', 'NavigationControl.ResetBearing': 'Natočiť na sever',
      'AttributionControl.ToggleAttribution': 'Zdroje mapy',
    },
  });
  map.addControl(new ml.NavigationControl({ visualizePitch: true }), 'top-right');
  // dlaždica (ortofoto, terén, podklad) občas zlyhá na strane servera alebo siete – načíta sa pri ďalšom pohybe mapy, nie je to chyba stránky
  map.on('error', (e) => { if (e?.sourceId || e?.tile || /zbgisws.skgeodesy.sk|elevation-tiles|openfreemap/.test(String(e?.error?.url || e?.error?.message || ''))) return; console.error(e?.error || e); });

  let markers = [], flight = 0, ready = false, selected = null;
  const loaded = new Promise((ok) => map.on('load', ok));

  map.on('style.load', () => {
    const firstSymbol = map.getStyle().layers.find((l) => l.type === 'symbol')?.id;
    // farby podkladu bližšie k webu klubu (teplá svetlá plocha)
    for (const l of [...map.getStyle().layers]) {
      // americké diaľničné štíty štýlu majú chybný filter (varovania v konzole) a na Slovensku sa nepoužijú
      if (/shield/.test(l.id)) { map.removeLayer(l.id); continue; }
      // názvy miest po slovensky, kde ich OpenStreetMap má, inak miestny názov
      if (l.type === 'symbol' && map.getLayoutProperty(l.id, 'text-field')) map.setLayoutProperty(l.id, 'text-field', ['coalesce', ['get', 'name:sk'], ['get', 'name']]);
      if (l.type === 'background') map.setPaintProperty(l.id, 'background-color', '#efeee8');
      if (/^water/.test(l.id) && l.type === 'fill') map.setPaintProperty(l.id, 'fill-color', '#c9dceb');
    }
    map.addSource('dem', { type: 'raster-dem', tiles: [DEM], encoding: 'terrarium', tileSize: 256, maxzoom: 14, attribution: 'Terén: <a href="https://registry.opendata.aws/terrain-tiles/" target="_blank" rel="noopener">Terrain Tiles</a>' });
    map.addSource('dem-hs', { type: 'raster-dem', tiles: [DEM], encoding: 'terrarium', tileSize: 256, maxzoom: 14 });
    map.addLayer({ id: 'tienovanie', type: 'hillshade', source: 'dem-hs', paint: { 'hillshade-exaggeration': 0.7, 'hillshade-shadow-color': '#3e4350', 'hillshade-highlight-color': '#ffffff', 'hillshade-accent-color': '#8a8d94' } }, firstSymbol);
    map.setTerrain({ source: 'dem', exaggeration: 1.8 });
    map.addSource('orto', { type: 'raster', tiles: [ORTO], tileSize: 512, minzoom: 11, maxzoom: 19, attribution: 'Ortofoto © <a href="https://www.geoportal.sk/sk/zbgis/ortofotomozaika/" target="_blank" rel="noopener">GKÚ Bratislava, NLC</a> (CC BY 4.0)' });
    map.addLayer({ id: 'orto', type: 'raster', source: 'orto', minzoom: 12.5, paint: { 'raster-opacity': ['interpolate', ['linear'], ['zoom'], 12.5, 0, 14.5, 1], 'raster-fade-duration': 200 } }, firstSymbol);
    map.addSource('trasy', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    map.addLayer({ id: 'trasy-obrys', type: 'line', source: 'trasy', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': '#ffffff', 'line-width': ['interpolate', ['linear'], ['zoom'], 6, 4, 12, 9], 'line-opacity': ['case', ['get', 'dim'], 0.35, 0.95] } }, firstSymbol);
    map.addLayer({ id: 'trasy', type: 'line', source: 'trasy', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': ['get', 'farba'], 'line-width': ['interpolate', ['linear'], ['zoom'], 6, ['case', ['get', 'sel'], 3.6, 2.2], 12, ['case', ['get', 'sel'], 7, 4.5]], 'line-opacity': ['interpolate', ['linear'], ['zoom'], 13, ['case', ['get', 'dim'], 0.3, 1], 16, ['case', ['get', 'dim'], 0.15, 0.45]] } }, firstSymbol);
    try { map.setSky({ 'sky-color': '#b9d0e6', 'horizon-color': '#efeee8', 'fog-color': '#efeee8', 'sky-horizon-blend': 0.6, 'horizon-fog-blend': 0.7, 'fog-ground-blend': 0.3, 'atmosphere-blend': 0.6 }); } catch { /* staršia špecifikácia */ }
  });
  await loaded;
  ready = true;

  const homeEl = document.createElement('div');
  homeEl.className = 'mk-home';
  homeEl.innerHTML = `<img src="${esc(crest)}" alt="" width="34" height="34"><span>Častkovce</span>`;
  new ml.Marker({ element: homeEl, anchor: 'bottom' }).setLngLat(home).addTo(map);

  function draw(trips, routes) {
    markers.forEach((m) => m.remove()); markers = [];
    const feats = [];
    for (const t of trips) {
      if (!t.geo) continue;
      const line = routes[t.key];
      if (line) feats.push({ type: 'Feature', properties: { key: t.key, farba: COLORS[t.state], sel: selected === t.key, dim: !!selected && selected !== t.key }, geometry: { type: 'LineString', coordinates: line } });
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `mk mk--${t.state}${selected === t.key ? ' mk--sel' : ''}${selected && selected !== t.key ? ' mk--dim' : ''}`;
      b.setAttribute('aria-label', `${t.n}. výjazd: ${t.opp}, ${t.dateLong}`);
      const full = t.state !== 'past' || selected === t.key;
      b.innerHTML = `<span class="mk-n">${t.n}</span>${full ? `<span class="mk-t"><b>${esc(t.dateShort)}</b><small>${esc(t.week)}</small></span>` : ''}`;
      b.addEventListener('click', (e) => { e.stopPropagation(); onSelect(t.key); });
      markers.push(new ml.Marker({ element: b, anchor: 'bottom' }).setLngLat(t.geo).addTo(map));
    }
    map.getSource('trasy')?.setData({ type: 'FeatureCollection', features: feats });
  }
  function bounds(points) {
    const b = new ml.LngLatBounds(home, home);
    points.forEach((p) => p && b.extend(p));
    return b;
  }
  const pad = () => { const w = el.clientWidth; return w < 600 ? { top: 70, bottom: 40, left: 30, right: 30 } : { top: 90, bottom: 60, left: 70, right: 70 }; };

  return {
    // celá sezóna kategórie: trasy, značky, kamera nad všetkými štadiónmi
    show(trips, routes) {
      selected = null; draw(trips, routes);
      const ahead = trips.filter((t) => t.geo && t.state !== 'past');
      const pts = (ahead.length ? ahead : trips.filter((t) => t.geo)).map((t) => t.geo);
      flight++;
      map.fitBounds(bounds(pts), { padding: pad(), pitch: 58, bearing: -14, duration: reduced() ? 0 : 1800, maxZoom: 9.6 });
    },
    // jeden výjazd: let po trase, potom pohľad kolmo zhora na štadión
    select(key, trips, routes) {
      selected = key; draw(trips, routes);
      const t = trips.find((x) => x.key === key);
      if (!t?.geo) return;
      const id = ++flight;
      const line = routes[key] || [home, t.geo];
      const top = () => { if (id !== flight) return; map.flyTo({ center: t.geo, zoom: t.presne ? 16.6 : 13.2, pitch: t.presne ? 0 : 45, bearing: 0, duration: reduced() ? 0 : 2600, essential: false }); };
      if (reduced()) { top(); return; }
      map.fitBounds(bounds(line), { padding: pad(), pitch: 58, bearing: -20, duration: 1500, maxZoom: 12 });
      map.once('moveend', () => setTimeout(top, 250));
    },
    resize() { map.resize(); },
    isReady: () => ready,
    destroy() { map.remove(); },
  };
}
