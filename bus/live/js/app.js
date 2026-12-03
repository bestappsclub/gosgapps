// GoSG Bus 3D demo: every Singapore bus route, with simulated buses gliding along the real roads.
// Static page (GitHub Pages). No API keys: arrival times here are simulated; the app has the live ones.
import { Network } from './network.js';
import { Sim } from './sim.js';
import { createScene3D } from './scene3d.js';
import { buildTrees } from './trees.js';
import { applyTheme } from './themes.js';
import { cameraAt, islandZoom, TOUR_STOP, CARD_AT, TOUR_END } from './tour.js';

const $ = (s) => document.querySelector(s);
const params = new URLSearchParams(location.search);
const FILM = params.has('film'); // frame-by-frame recording mode, driven by tools/record
const coarse = matchMedia('(pointer: coarse)').matches;
if (FILM) document.body.classList.add('film');

const THEME_HEADLIGHTS = { evening: 0.9, night: 1, day: 0 };
const state = { theme: params.get('theme') || 'evening', follow: null, stop: null, routeSvc: null, touring: false, speed: 1, stopBuses: [] };

const width = () => document.getElementById('map').clientWidth || innerWidth;
const start = cameraAt(0, width());
const map = new maplibregl.Map({
  container: 'map',
  style: 'https://tiles.openfreemap.org/styles/liberty',
  ...start,
  maxPitch: 85,
  pixelRatio: FILM ? devicePixelRatio : Math.min(devicePixelRatio, 2),
  canvasContextAttributes: { antialias: true },
  attributionControl: { compact: true, customAttribution: 'Bus routes: LTA DataMall via busrouter-sg' },
  fadeDuration: FILM ? 0 : 300,
});
if (!FILM) map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-right');

const [network] = await Promise.all([Network.load(), new Promise((r) => map.once('load', r))]);
const sim = new Sim(network);

// ---------- Layers ----------
const firstSymbol = map.getStyle().layers.find((l) => l.type === 'symbol')?.id;
map.addSource('sg-network', { type: 'geojson', data: {
  type: 'FeatureCollection',
  features: network.dirs.map((d) => ({ type: 'Feature', geometry: { type: 'LineString', coordinates: d.route.lnglats }, properties: {} })),
} });
map.addLayer({ id: 'sg-network', type: 'line', source: 'sg-network', maxzoom: 15.5, layout: { 'line-cap': 'round', 'line-join': 'round' },
  paint: { 'line-color': '#ffae5c', 'line-blur': 0.6,
    'line-width': ['interpolate', ['linear'], ['zoom'], 9, 0.7, 12, 1.2, 15, 2],
    'line-opacity': ['interpolate', ['linear'], ['zoom'], 9, 0.22, 12, 0.16, 14, 0.07, 15.5, 0] } }, 'building');
map.addSource('sg-route', { type: 'geojson', data: empty() });
map.addLayer({ id: 'sg-route-line', type: 'line', source: 'sg-route', layout: { 'line-cap': 'round', 'line-join': 'round' },
  paint: { 'line-color': '#ffb04a', 'line-width': ['interpolate', ['linear'], ['zoom'], 12, 2.5, 18, 9], 'line-opacity': 0.9 } }, 'building');

const stopFeatures = Object.entries(network.stops).map(([code, [lng, lat, name]]) => ({
  type: 'Feature', geometry: { type: 'Point', coordinates: [lng, lat] }, properties: { code, name } }));
map.addSource('sg-stops', { type: 'geojson', data: { type: 'FeatureCollection', features: stopFeatures } });
map.addLayer({ id: 'sg-stops', type: 'circle', source: 'sg-stops', minzoom: 14.5,
  paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 14.5, 2.5, 18, 7], 'circle-color': '#ffffff',
    'circle-stroke-color': '#1f8a4c', 'circle-stroke-width': 2.5, 'circle-pitch-alignment': 'map' } }, firstSymbol);
map.addSource('sg-focus', { type: 'geojson', data: empty() });
map.addLayer({ id: 'sg-focus-halo', type: 'circle', source: 'sg-focus',
  paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 14, 10, 18, 34], 'circle-color': '#ffd36b', 'circle-opacity': 0.28,
    'circle-blur': 0.4, 'circle-pitch-alignment': 'map' } }, firstSymbol);
map.addLayer({ id: 'sg-focus', type: 'circle', source: 'sg-focus',
  paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 14, 4, 18, 11], 'circle-color': '#ffffff',
    'circle-stroke-color': '#ffb04a', 'circle-stroke-width': 4, 'circle-pitch-alignment': 'map' } }, firstSymbol);

const s3d = createScene3D(map);
map.addLayer(s3d.layer, firstSymbol);
map.setLayoutProperty('building-3d', 'visibility', 'visible');
map.setPaintProperty('building-3d', 'fill-extrusion-vertical-gradient', true);
// Towers grow out of the ground as you zoom in, instead of popping in at z14.
map.setPaintProperty('building-3d', 'fill-extrusion-height', ['interpolate', ['linear'], ['zoom'], 14, 0, 15, ['get', 'render_height']]);
map.setPaintProperty('building-3d', 'fill-extrusion-base', ['interpolate', ['linear'], ['zoom'], 14, 0, 15, ['get', 'render_min_height']]);
for (const id of ['road_area_pattern', 'boundary_3', 'boundary_2', 'boundary_disputed']) {
  try { map.setLayoutProperty(id, 'visibility', 'none'); } catch {}
}
// Calm map: no POI icons, road shields or transit icons; place and street names only.
for (const l of map.getStyle().layers) {
  if (l.type === 'symbol' && /poi|shield|airport|aeroway|transit|station|ferry|one_?way|housenumber/.test(l.id)) {
    map.setLayoutProperty(l.id, 'visibility', 'none');
  }
}

// ---------- Theme ----------
function setTheme(name) {
  state.theme = name;
  const t = applyTheme(map, name);
  s3d.setLights(t.three);
  document.querySelectorAll('[data-theme-btn]').forEach((b) => b.classList.toggle('on', b.dataset.themeBtn === name));
  document.documentElement.dataset.mapTheme = name;
}
document.querySelectorAll('[data-theme-btn]').forEach((b) => b.addEventListener('click', () => setTheme(b.dataset.themeBtn)));
setTheme(state.theme);

// ---------- Trees ----------
const TREE_LIMIT = coarse ? 6000 : 14000;
function treesNow() {
  s3d.rebase();
  const z = map.getZoom();
  const grow = Math.min(Math.max((z - 14.3) / 0.9, 0), 1); // grow in instead of popping
  const trees = buildTrees(map, TREE_LIMIT);
  for (const t of trees) t.s *= grow;
  s3d.setTrees(trees);
}
let treeTimer;
const refreshTrees = () => { clearTimeout(treeTimer); treeTimer = setTimeout(treesNow, 120); };
if (!FILM) {
  map.on('moveend', refreshTrees);
  map.on('sourcedata', (e) => { if (e.sourceId === 'openmaptiles' && e.isSourceLoaded) refreshTrees(); });
}

// ---------- Scene update (shared by the live loop and the film recorder) ----------
/** Zoomed out, buses run as a timelapse so the island visibly flows. */
const speedFor = (z) => Math.min(Math.max(2 ** ((15.2 - z) * 1.6), 1), 500);

function updateScene(dt) {
  const z = map.getZoom();
  state.speed = speedFor(z);
  // Sub-step so a big timelapse step still flows smoothly past stops.
  for (let rem = dt * state.speed, n = 0; rem > 0 && n < 300; n++) { const h = Math.min(rem, 2); sim.step(h); rem -= h; }

  const b = map.getBounds();
  const padLng = (b.getEast() - b.getWest()) * 0.15, padLat = (b.getNorth() - b.getSouth()) * 0.15;
  const W = b.getWest() - padLng, E = b.getEast() + padLng, S = b.getSouth() - padLat, N = b.getNorth() + padLat;
  const size = Math.min(Math.max(1.9 * 2 ** (17 - z), 1.7), 9);
  const meshes = z >= 12.6;
  const headlights = THEME_HEADLIGHTS[state.theme] ?? 0;
  const visible = [], glow = [];
  const stopSet = new Set(state.stopBuses.map((x) => x.bus));
  // Headings turn with a little inertia (shortest way round) so bends read as steady turns and a
  // noisy tangent never twitches; real seconds, not timelapse seconds.
  const turn = 1 - Math.exp(-dt / 0.3);
  for (const bus of sim.buses) {
    const p = bus.d.route.pointAt(bus.s);
    bus.lng = p.lng; bus.lat = p.lat;
    bus.bearing = bus.lng && bus.bearing !== undefined && state.speed < 1.5
      ? bus.bearing + (((p.bearing - bus.bearing + 540) % 360) - 180) * turn
      : p.bearing;
    if (p.lng < W || p.lng > E || p.lat < S || p.lat > N) continue;
    // Zoomed out: one light per bus. Closer in: a headlight glow just ahead of each bus.
    if (z < 13.5) glow.push(p);
    else {
      const r = (p.bearing * Math.PI) / 180, ahead = 5.6 * size;
      glow.push({ lng: p.lng + (Math.sin(r) * ahead) / 111320 / 0.99972, lat: p.lat + (Math.cos(r) * ahead) / 110574 });
    }
    if (!meshes) continue;
    const sel = state.follow?.bus === bus || stopSet.has(bus) || (state.routeSvc && bus.d.svc === state.routeSvc);
    visible.push({ lng: p.lng, lat: p.lat, bearing: p.bearing, dd: bus.dd, tint: sel ? '#ffe08a' : null, ref: bus });
  }
  s3d.setBuses(visible, size);
  s3d.setGlow(glow, { opacity: z < 13.5 ? 1 : headlights, size: z < 13.5 ? 2.6 + Math.max(0, z - 9.5) * 0.9 : 7 + (z - 13.5) * 3.2 });
  state.visible = visible;

  const see = state.follow ? 0.45 : 0.94;
  if (state.buildingOpacity !== see) {
    state.buildingOpacity = see;
    map.setPaintProperty('building-3d', 'fill-extrusion-opacity', see);
  }
  if (state.follow) {
    // Follow camera: locked on the bus, heading turned toward the bus's heading with inertia
    // (time constant 1.2 s), never the long way round.
    const f = state.follow.bus;
    const cur = map.getBearing();
    const delta = ((f.bearing - cur + 540) % 360) - 180;
    map.jumpTo({ center: [f.lng, f.lat], bearing: cur + delta * (1 - Math.exp(-dt / 1.2)) });
  }
  updateMarkers();
  if (!FILM) {
    $('#count').textContent = `${sim.buses.length.toLocaleString()} buses on ${new Set(network.dirs.map((d) => d.svc)).size} routes`;
    const sp = $('#speed');
    sp.hidden = state.speed < 1.5;
    if (!sp.hidden) sp.textContent = `Timelapse ×${Math.round(state.speed)}`;
  }
}

// ---------- Live loop ----------
let last = performance.now();
let tourT = null;
function frame(now) {
  const dt = Math.min((now - last) / 1000, 0.1);
  last = now;
  if (tourT !== null) {
    tourT += dt;
    map.jumpTo(cameraAt(tourT, width()));
    if (tourT >= CARD_AT && state.stop !== TOUR_STOP) openStop(TOUR_STOP, { move: false });
    if (Math.floor(tourT * 3) !== Math.floor((tourT - dt) * 3) && map.getZoom() > 14.3) treesNow();
    if (tourT >= TOUR_END) endTour();
  }
  updateScene(dt);
  map.triggerRepaint();
  requestAnimationFrame(frame);
}

function startTour() {
  closeCard();
  state.follow = null;
  tourT = 0;
  document.body.classList.add('touring');
}
function endTour() {
  if (tourT === null) return;
  tourT = null;
  document.body.classList.remove('touring');
  refreshTrees();
}

if (!FILM) {
  const veil = $('#veil');
  veil.classList.add('gone');
  setTimeout(() => veil.remove(), 600);
  requestAnimationFrame(frame);
  // Play the flyover once the island's tiles are in, unless a deep link asked for a stop.
  const deep = params.get('stop');
  // After this module has finished evaluating: openStop uses `markers`/`cardTimer`, declared below.
  if (deep && network.stops[deep]) queueMicrotask(() => openStop(deep));
  else map.once('idle', () => startTour());
  const stopTour = () => { if (tourT !== null) { endTour(); } };
  map.getCanvasContainer().addEventListener('pointerdown', stopTour);
  map.getCanvasContainer().addEventListener('wheel', stopTour, { passive: true });
}

// ---------- Film hooks (used by marketing/threads/record.mjs) ----------
window.sg3d = {
  map, network, sim, s3d, state, openStop, closeCard, setTheme, cameraAt, islandZoom,
  /** Render the frame at time t (s) of the flyover; resolves once tiles are loaded and drawn. */
  async filmFrame(t, dt, cam) {
    map.jumpTo(cam || cameraAt(t, width()));
    await settle();
    if (map.getZoom() > 14.3) treesNow(); else s3d.setTrees([]);
    s3d.rebase();
    if (!cam && t >= CARD_AT && state.stop !== TOUR_STOP) openStop(TOUR_STOP, { move: false });
    updateScene(dt);
    await settle();
  },
  TOUR_STOP, CARD_AT,
};

function settle() {
  return new Promise((resolve) => {
    let done = false;
    const finish = () => { if (!done) { done = true; requestAnimationFrame(() => requestAnimationFrame(resolve)); } };
    map.once('idle', finish);
    setTimeout(finish, 20000);
    map.triggerRepaint();
  });
}

// ---------- Markers over the buses heading to the open stop ----------
const markers = new Map();
function updateMarkers() {
  const want = new Map();
  if (state.stop && map.getZoom() > 15) {
    for (const { bus, svc } of state.stopBuses) {
      const e = sim.etas(network, svc, state.stop).find((x) => x.bus === bus);
      if (!e) continue;
      const min = Math.round(e.sec / 60);
      want.set(`stop:${svc}`, { lng: bus.lng, lat: bus.lat, html: `<b>${esc(svc)}</b> ${min <= 0 ? 'Arr' : `${min} min`}`, cls: 'pill' });
    }
  }
  if (state.follow) {
    const f = state.follow.bus;
    want.set('follow', { lng: f.lng, lat: f.lat, html: `<b>${esc(f.d.svc)}</b> → ${esc(network.stopName(f.d.codes.at(-1)))}`, cls: 'pill follow' });
  }
  for (const [k, m] of markers) if (!want.has(k)) { m.remove(); markers.delete(k); }
  for (const [k, w] of want) {
    let m = markers.get(k);
    if (!m) {
      const el = document.createElement('div');
      el.appendChild(document.createElement('div'));
      m = new maplibregl.Marker({ element: el, anchor: 'bottom', offset: [0, -24] }).setLngLat([w.lng, w.lat]).addTo(map);
      markers.set(k, m);
    }
    m.setLngLat([w.lng, w.lat]);
    const pill = m.getElement().firstChild;
    if (pill.innerHTML !== w.html) pill.innerHTML = w.html;
    if (pill.className !== w.cls) pill.className = w.cls;
  }
}

// ---------- Interaction ----------
const stopFollow = () => { state.follow = null; };
map.on('dragstart', stopFollow);
map.on('wheel', stopFollow);

map.on('click', (e) => {
  if (tourT !== null) return;
  const hit = map.queryRenderedFeatures([[e.point.x - 10, e.point.y - 10], [e.point.x + 10, e.point.y + 10]], { layers: ['sg-stops'] });
  if (hit.length) return openStop(hit[0].properties.code);
  let best = null, bestD = 36;
  for (const v of state.visible || []) {
    const p = map.project([v.lng, v.lat]);
    const d = Math.hypot(p.x - e.point.x, p.y - e.point.y);
    if (d < bestD) { best = v.ref; bestD = d; }
  }
  if (best) openBus(best);
  else closeCard();
});
map.on('mouseenter', 'sg-stops', () => { map.getCanvas().style.cursor = 'pointer'; });
map.on('mouseleave', 'sg-stops', () => { map.getCanvas().style.cursor = ''; });

function showRoute(svc) {
  state.routeSvc = svc;
  const features = svc ? network.dirsFor(svc).map((d) => ({ type: 'Feature', geometry: { type: 'LineString', coordinates: d.route.lnglats }, properties: {} })) : [];
  map.getSource('sg-route').setData({ type: 'FeatureCollection', features });
}

function openBus(bus) {
  clearStop();
  showRoute(bus.d.svc);
  const next = bus.d.codes[Math.min(bus.next, bus.d.codes.length - 1)];
  card(`
    <div class="card-head"><span class="svc">${esc(bus.d.svc)}</span>
      <div><div class="title">To ${esc(network.stopName(bus.d.codes.at(-1)))}</div>
      <div class="sub">Next stop: ${esc(network.stopName(next))}</div></div></div>
    <div class="actions"><button id="follow-btn" class="primary">Ride along</button><button data-close>Close</button></div>`);
  $('#follow-btn').addEventListener('click', () => {
    state.follow = { bus };
    map.easeTo({ center: [bus.lng, bus.lat], zoom: 17.8, pitch: 68, bearing: bus.bearing, duration: 900 });
  });
}

let cardTimer;
function openStop(code, { move = true } = {}) {
  clearStop();
  state.stop = code;
  const [lng, lat, name, road] = network.stops[code];
  map.getSource('sg-focus').setData({ type: 'FeatureCollection', features: [{ type: 'Feature', geometry: { type: 'Point', coordinates: [lng, lat] }, properties: {} }] });
  if (move) map.easeTo({ center: [lng, lat], zoom: Math.max(map.getZoom(), 17), pitch: Math.max(map.getPitch(), 55), duration: 900 });
  const services = [...(network.stopServices.get(code) || [])];
  const render = () => {
    // Like the app: services in number order, next three buses each.
    const rows = services.sort((a, b) => parseInt(a) - parseInt(b) || a.localeCompare(b))
      .map((svc) => ({ svc, etas: sim.etas(network, svc, code) }))
      .filter((r) => r.etas.length);
    const shown = rows.slice(0, FILM ? 5 : 12);
    state.stopBuses = shown.filter((r) => r.etas[0].sec < 300).map((r) => ({ svc: r.svc, bus: r.etas[0].bus }));
    const li = shown.map((r) => {
      const mins = r.etas.map((e) => Math.round(e.sec / 60));
      const txt = mins.map((m) => (m <= 0 ? '<b>Arr</b>' : `<b>${m}</b>`)).join(' · ');
      return `<li><span class="svc sm">${esc(r.svc)}</span><span class="dest">${esc(destFor(r.svc, code))}</span><span class="eta">${txt}${mins.at(-1) > 0 ? ' <small>min</small>' : ''}</span></li>`;
    }).join('');
    card(`
      <div class="card-head"><span class="stopicon">${code}</span>
        <div><div class="title">${esc(name)}</div><div class="sub">${esc(road)} · ${services.length} services</div></div></div>
      <ul class="arrivals">${li || '<li class="muted">No buses right now.</li>'}</ul>
      <div class="card-foot"><span class="tag">Simulated times</span>
        <a href="https://apps.apple.com/sg/app/id6758246086?ct=threads-live" data-cta="card">Live times in GoSG Bus →</a></div>
      ${FILM ? '' : '<div class="actions"><button data-close>Close</button></div>'}`);
  };
  render();
  cardTimer = setInterval(render, 1000);
}

function destFor(svc, code) {
  const d = network.dirServing(svc, code);
  return d ? network.stopName(d.codes.at(-1)) : '';
}

function clearStop() {
  clearInterval(cardTimer);
  state.stop = null;
  state.stopBuses = [];
  map.getSource('sg-focus').setData(empty());
}

function card(html) {
  const el = $('#card');
  el.innerHTML = html;
  el.hidden = false;
  el.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', closeCard));
}
function closeCard() {
  $('#card').hidden = true;
  clearStop();
  showRoute(null);
}

// ---------- Search ----------
const input = $('#search');
const results = $('#results');
if (input) {
  input.addEventListener('input', () => {
    const q = input.value.trim().toLowerCase();
    if (!q) { results.innerHTML = ''; return; }
    const items = [];
    if (network.services[q.toUpperCase()]) items.push({ kind: 'svc', id: q.toUpperCase(), label: `Bus ${q.toUpperCase()}`, sub: network.services[q.toUpperCase()].name });
    for (const [code, [, , name, road]] of Object.entries(network.stops)) {
      if (items.length >= 6) break;
      if (code.startsWith(q) || name.toLowerCase().includes(q)) items.push({ kind: 'stop', id: code, label: name, sub: `${code} · ${road}` });
    }
    results.innerHTML = items.map((it, i) => `<li data-i="${i}"><b>${esc(it.label)}</b><small>${esc(it.sub)}</small></li>`).join('');
    results.querySelectorAll('li').forEach((li) => li.addEventListener('click', () => pick(items[li.dataset.i])));
  });
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') results.querySelector('li')?.click(); });
  input.addEventListener('focus', endTour);
}

function pick(it) {
  results.innerHTML = '';
  input.value = '';
  input.blur();
  endTour();
  if (it.kind === 'stop') return openStop(it.id);
  showRoute(it.id);
  const coords = network.dirsFor(it.id).flatMap((d) => d.route.lnglats);
  const bounds = coords.reduce((b, c) => b.extend(c), new maplibregl.LngLatBounds(coords[0], coords[0]));
  map.fitBounds(bounds, { padding: 60, pitch: 45, duration: 1200 });
  const bus = sim.buses.find((b) => b.d.svc === it.id);
  if (bus) openBus(bus);
}

$('#replay')?.addEventListener('click', startTour);
$('#ride')?.addEventListener('click', () => {
  endTour();
  const b = map.getBounds();
  const near = sim.buses.filter((x) => b.contains([x.lng, x.lat]) && x.d.route.length > 8000);
  const pool = near.length ? near : sim.buses.filter((x) => x.d.route.length > 8000);
  const bus = pool[Math.floor(Math.random() * pool.length)];
  openBus(bus);
  state.follow = { bus };
  map.easeTo({ center: [bus.lng, bus.lat], zoom: 17.6, pitch: 68, bearing: bus.bearing, duration: 1200 });
});
document.addEventListener('click', (e) => {
  const a = e.target.closest('[data-cta]');
  if (a && window.gtag) gtag('event', 'app_store_click', { placement: a.dataset.cta, page: 'bus_live' });
});

function empty() { return { type: 'FeatureCollection', features: [] }; }
function esc(s) { return String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]); }
