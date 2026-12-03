// GoSG run replay: GPX/TCX/FIT → 3D city flyover → MP4/WebM, all in the browser.
// The activity file is read with FileReader APIs and never sent anywhere. The only network
// requests are the map tiles (OpenFreeMap), the libraries, and site analytics (no route data).
import { parseFile, parseGpx } from './parse.js';
import { buildTrack } from './track.js';
import { buildTimeline, FPS } from './timeline.js';
import { drawOverlay } from './overlay.js';
import { THEMES, applyTheme } from './themes.js';
import { createRibbon } from './ribbon.js';
import { pickMethod, encode } from './export.js';

const ML = 'https://unpkg.com/maplibre-gl@5.6.0/dist/maplibre-gl';
const $ = (s) => document.querySelector(s);
const coarse = matchMedia('(pointer: coarse)').matches;
const lowMem = coarse || (navigator.deviceMemory && navigator.deviceMemory <= 4);
const KIND_LABEL = { run: 'Run', walk: 'Walk', ride: 'Ride' };
const ASPECT = { '916': 16 / 9, '45': 5 / 4 };

const ui = {
  stage: $('#stage'), mapEl: $('#map'), hud: $('#hud'), veil: $('#veil'), big: $('#bigplay'),
  play: $('#play'), scrub: $('#scrub'), clock: $('#clock'), status: $('#status'), file: $('#file'),
  title: $('#title'), trim: $('#trim'), make: $('#make'), quality: $('#quality'), progress: $('#progress'),
  bar: $('#progress .fill'), pct: $('#progress .pct'), cancel: $('#cancel'), result: $('#result'),
  video: $('#result video'), dl: $('#download'), share: $('#share'), note: $('#result .note'), drop: $('#tool'),
};

const state = {
  activity: null, track: null, tl: null, theme: 'dusk', format: '916', kind: 'run', units: 'km',
  playing: false, t: 0, last: 0, exporting: false, cancelled: false, sample: true, kindAuto: true,
};
let map = null, ribbon = null, mapReady = null;

// ---------------- UI wiring (works before the map has loaded) ----------------
ui.quality.value = lowMem ? '720' : '1080';
document.querySelectorAll('[data-set]').forEach((b) => b.addEventListener('click', () => setOption(b.dataset.set, b.dataset.value)));
ui.file.addEventListener('change', () => { if (ui.file.files[0]) openFile(ui.file.files[0]); ui.file.value = ''; });
$('#sample').addEventListener('click', () => loadSample(true));
ui.title.addEventListener('input', () => { drawHud(); });
ui.trim.addEventListener('change', () => { if (state.activity) rebuild(); });
ui.play.addEventListener('click', togglePlay);
ui.big.addEventListener('click', () => { if (state.t >= (state.tl?.duration ?? 0) - 0.05) state.t = 0; play(); });
ui.scrub.addEventListener('input', () => { if (!state.tl) return; pause(); state.t = (ui.scrub.value / 1000) * state.tl.duration; render(); });
ui.make.addEventListener('click', makeVideo);
ui.cancel.addEventListener('click', () => { state.cancelled = true; });
for (const ev of ['dragenter', 'dragover']) ui.drop.addEventListener(ev, (e) => { e.preventDefault(); ui.drop.classList.add('dragging'); });
for (const ev of ['dragleave', 'drop']) ui.drop.addEventListener(ev, (e) => { e.preventDefault(); if (ev === 'dragleave' && ui.drop.contains(e.relatedTarget)) return; ui.drop.classList.remove('dragging'); });
ui.drop.addEventListener('drop', (e) => { const f = e.dataTransfer?.files?.[0]; if (f) openFile(f); });

function setOption(key, value) {
  if (state.exporting) return;
  if (key === 'kind') state.kindAuto = false;
  state[key] = value;
  document.querySelectorAll(`[data-set="${key}"]`).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.value === value)));
  if (key === 'theme') { ui.stage.dataset.theme = value; if (map) setTheme(value); }
  if (key === 'format') {
    ui.stage.dataset.format = value;
    if (map) { map.resize(); sizeHud(); }
    if (state.track) { const r = state.t / state.tl.duration; state.tl = buildTimeline(state.track, { aspect: ASPECT[value] }); state.t = r * state.tl.duration; }
  }
  render();
}

function status(msg, err = false) { ui.status.textContent = msg || ''; ui.status.classList.toggle('err', err); }

async function openFile(file) {
  if (state.exporting) return;
  status(`Reading ${file.name}…`);
  try {
    const act = await parseFile(file);
    state.sample = false;
    useActivity(act);
    track('run_file', { file_type: (file.name.match(/\.(gpx|tcx|fit)/i)?.[1] || 'other').toLowerCase() });
  } catch (e) {
    status(e.message || 'Could not read this file.', true);
  }
}

async function loadSample(user) {
  if (state.exporting) return;
  status('Loading the sample run…');
  try {
    const text = await (await fetch('sample-marina-bay.gpx')).text();
    state.sample = true;
    useActivity(parseGpx(text, 'sample'));
    if (user) track('run_sample');
  } catch {
    status('Could not load the sample. Check your connection.', true);
  }
}

function useActivity(act) {
  state.activity = act;
  ui.title.value = act.name || 'My run';
  rebuild();
}

function rebuild() {
  const act = state.activity;
  try {
    state.track = buildTrack(act.points, { trim: ui.trim.checked ? 200 : 0 });
  } catch (e) { status(e.message, true); return; }
  const T = state.track;
  if (state.kindAuto) {
    const speed = T.hasTime && T.movingTime ? T.total / T.movingTime : 0;
    const k = act.type || (speed > 4.6 ? 'ride' : speed && speed < 1.9 ? 'walk' : 'run');
    state.kind = k;
    document.querySelectorAll('[data-set="kind"]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.value === k)));
  }
  state.tl = buildTimeline(T, { aspect: ASPECT[state.format] });
  state.t = 0;
  ribbon?.setTrack(T);
  const km = ((T.total * T.distScale) / 1000).toFixed(2);
  status(`${state.sample ? 'Sample: ' : ''}${km} km${T.hasTime ? '' : ' · no times in this file, so only distance is shown'} · ${Math.round(state.tl.duration)} s video${state.sample ? '' : ' · your file stayed on this device'}`);
  ui.make.disabled = false;
  ui.result.hidden = true;
  if (map) { render(); play(); } else ensureMap();
}

// ---------------- Map ----------------
function loadScript(src) {
  return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.append(s); });
}

function ensureMap() {
  if (mapReady) return mapReady;
  const css = document.createElement('link');
  css.rel = 'stylesheet'; css.href = `${ML}.css`;
  document.head.append(css);
  mapReady = loadScript(`${ML}.js`).then(() => new Promise((resolve) => {
    map = new maplibregl.Map({
      container: ui.mapEl, style: 'https://tiles.openfreemap.org/styles/liberty',
      center: [103.858, 1.285], zoom: 14, pitch: 45, maxPitch: 85, interactive: false,
      pixelRatio: Math.min(devicePixelRatio, 2), fadeDuration: 0,
      canvasContextAttributes: { antialias: true },
      attributionControl: false,
    });
    const attrib = new maplibregl.AttributionControl({ compact: true });
    map.addControl(attrib, 'top-right');
    map.once('load', () => {
      styleMap();
      // the credit is also drawn into every video frame; keep the control folded to its (i) button
      ui.mapEl.querySelector('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show');
      ribbon = createRibbon();
      const firstSymbol = map.getStyle().layers.find((l) => l.type === 'symbol')?.id;
      map.addLayer(ribbon.layer, firstSymbol);
      setTheme(state.theme);
      if (state.track) ribbon.setTrack(state.track);
      ui.veil.hidden = true;
      ui.stage.classList.add('ready');
      sizeHud();
      new ResizeObserver(() => { if (!state.exporting) { map.resize(); sizeHud(); render(); } }).observe(ui.stage);
      requestAnimationFrame(loop);
      resolve(map);
      if (state.track) { render(); play(); }
    });
    map.on('error', (e) => console.warn('map', e?.error?.message || e));
  })).catch(() => { status('The 3D map could not load. Check your connection and reload.', true); });
  return mapReady;
}

function styleMap() {
  map.setLayoutProperty('building-3d', 'visibility', 'visible');
  map.setPaintProperty('building-3d', 'fill-extrusion-vertical-gradient', true);
  map.setPaintProperty('building-3d', 'fill-extrusion-height', ['interpolate', ['linear'], ['zoom'], 14, 0, 15, ['get', 'render_height']]);
  map.setPaintProperty('building-3d', 'fill-extrusion-base', ['interpolate', ['linear'], ['zoom'], 14, 0, 15, ['get', 'render_min_height']]);
  for (const id of ['road_area_pattern', 'boundary_3', 'boundary_2', 'boundary_disputed']) {
    try { map.setLayoutProperty(id, 'visibility', 'none'); } catch {}
  }
  for (const l of map.getStyle().layers) {
    if (l.type === 'symbol' && /poi|shield|airport|aeroway|transit|station|ferry|one_?way|housenumber|label_country|label_city_capital/.test(l.id)) map.setLayoutProperty(l.id, 'visibility', 'none');
  }
}

function setTheme(name) {
  const t = applyTheme(map, name);
  try { map.setPaintProperty('building-3d', 'fill-extrusion-opacity', name === 'day' ? 0.88 : 0.9); } catch {}
  ribbon.set({ colors: t.ribbon, additive: t.ribbon.additive });
  map.triggerRepaint();
}

// ---------------- Playback ----------------
function play() { if (!state.tl) return; if (state.t >= state.tl.duration - 0.05) state.t = 0; state.playing = true; state.last = performance.now(); syncButtons(); }
function pause() { state.playing = false; syncButtons(); }
function togglePlay() { state.playing ? pause() : play(); }
function syncButtons() {
  ui.play.setAttribute('aria-label', state.playing ? 'Pause' : 'Play');
  ui.play.dataset.playing = String(state.playing);
  ui.big.hidden = state.playing || !state.tl || state.exporting;
}

function loop(now) {
  requestAnimationFrame(loop);
  if (!state.playing || state.exporting || !state.tl) return;
  const dt = Math.min((now - state.last) / 1000, 0.1);
  state.last = now;
  state.t += dt;
  if (state.t >= state.tl.duration) { state.t = state.tl.duration; pause(); }
  render();
}

function stageWidth() { return ui.stage.clientWidth || 540; }

function apply(f) {
  ribbon.set({ progress: f.dist, ghost: f.ghost, mpp: f.mpp, head: f.head, headAlpha: 1 });
  map.jumpTo(f.cam);
  map.triggerRepaint();
}

function render() {
  if (!state.tl || !map || !ribbon) return;
  const f = state.tl.frame(state.t, state.exporting ? 540 : stageWidth());
  apply(f);
  drawHud(f);
  ui.scrub.value = String(Math.round((state.t / state.tl.duration) * 1000));
  ui.clock.textContent = `${state.t.toFixed(1)} / ${state.tl.duration.toFixed(1)} s`;
}

function info() {
  const T = state.track;
  const when = T.hasTime && Number.isFinite(T.start)
    ? new Date(T.start).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) : '';
  return {
    title: ui.title.value.trim() || 'My run', sub: [when, KIND_LABEL[state.kind]].filter(Boolean).join(' · '),
    kind: state.kind, units: state.units, total: T.total * T.distScale, movingTime: T.movingTime, gain: T.gain, hasTime: T.hasTime, hasEle: T.hasEle,
  };
}

function sizeHud() {
  const r = ui.stage.getBoundingClientRect(), dpr = Math.min(devicePixelRatio, 2);
  ui.hud.width = Math.round(r.width * dpr); ui.hud.height = Math.round(r.height * dpr);
}

let lastFrame = null;
function drawHud(f = lastFrame) {
  if (!f || !state.track) return;
  lastFrame = f;
  const ctx = ui.hud.getContext('2d');
  ctx.clearRect(0, 0, ui.hud.width, ui.hud.height);
  drawOverlay(ctx, ui.hud.width, ui.hud.height, info(), f);
}

// ---------------- Export ----------------
async function makeVideo() {
  if (!state.track || state.exporting) return;
  await ensureMap();
  const outW = Number(ui.quality.value) === 720 ? 720 : 1080;
  const aspect = ASPECT[state.format];
  const outH = Math.round((outW * aspect) / 2) * 2;
  const method = await pickMethod(outW, outH, FPS);
  if (!method) { status('This browser cannot record video. Try Chrome or Safari.', true); return; }

  pause();
  state.exporting = true; state.cancelled = false;
  ui.result.hidden = true; ui.progress.hidden = false; ui.make.disabled = true; ui.big.hidden = true;
  ui.stage.classList.add('exporting');
  const cssW = 540, cssH = Math.round(cssW * aspect);
  const fit = stageWidth() / cssW;
  Object.assign(ui.mapEl.style, { width: `${cssW}px`, height: `${cssH}px`, transform: `scale(${fit})`, transformOrigin: '0 0' });
  map.setPixelRatio(outW / cssW);
  map.resize();

  const canvas = document.createElement('canvas');
  canvas.width = outW; canvas.height = outH;
  const ctx = canvas.getContext('2d', { alpha: false });
  const frames = Math.ceil(state.tl.duration * FPS);
  const inf = info();
  const started = performance.now();
  const idle = () => new Promise((r) => { let done = false; const fin = () => { if (!done) { done = true; r(); } }; map.once('idle', fin); setTimeout(fin, 8000); });

  const draw = async (i) => {
    state.t = i / FPS;
    const f = state.tl.frame(state.t, cssW);
    apply(f);
    map.redraw();
    if (!map.loaded()) { await idle(); map.redraw(); }
    ctx.drawImage(map.getCanvas(), 0, 0, outW, outH);
    drawOverlay(ctx, outW, outH, inf, f);
    drawHud(f);
    ui.scrub.value = String(Math.round((state.t / state.tl.duration) * 1000));
  };
  const onProgress = (p) => {
    const pct = Math.round(p * 100);
    ui.bar.style.width = `${pct}%`;
    const el = (performance.now() - started) / 1000;
    const left = p > 0.04 ? Math.max(0, el / p - el) : null;
    ui.pct.textContent = `${pct}%${left != null ? ` · about ${Math.ceil(left)} s left` : ''}`;
  };

  let blob = null, error = null;
  try {
    blob = await encode({ canvas, width: outW, height: outH, fps: FPS, frames, method, draw, onProgress, isCancelled: () => state.cancelled });
  } catch (e) { error = e; console.error(e); }

  Object.assign(ui.mapEl.style, { width: '', height: '', transform: '', transformOrigin: '' });
  map.setPixelRatio(Math.min(devicePixelRatio, 2));
  map.resize();
  sizeHud();
  state.exporting = false;
  ui.stage.classList.remove('exporting');
  ui.progress.hidden = true; ui.make.disabled = false;
  render(); syncButtons();

  if (error) { status(`Export failed: ${error.message || error}. Try 720p.`, true); return; }
  if (!blob) { status('Export cancelled.'); return; }
  const ext = method.ext;
  const name = `${slug(inf.title)}-3d-replay.${ext}`;
  const url = URL.createObjectURL(blob);
  ui.video.src = url;
  ui.dl.href = url; ui.dl.download = name;
  ui.note.textContent = `${outW}×${outH} · ${(frames / FPS).toFixed(1)} s · ${(blob.size / 1e6).toFixed(1)} MB · ${ext.toUpperCase()}${ext === 'webm' ? ' (Instagram may need MP4: open this page in Safari or Chrome to get MP4)' : ''}`;
  const file = new File([blob], name, { type: blob.type });
  ui.share.hidden = !(navigator.canShare && navigator.canShare({ files: [file] }));
  ui.share.onclick = () => navigator.share({ files: [file], title: inf.title, text: 'Made with GoSG Map · gosgapps.com/run' }).catch(() => {});
  ui.result.hidden = false;
  ui.result.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  status(`Video ready in ${Math.round((performance.now() - started) / 1000)} s.`);
  window.__lastExport = { blob, name, method: method.kind, width: outW, height: outH, frames };
  track('run_export', { format: state.format, method: method.kind, ext, quality: outW });
}

const slug = (s) => s.toLowerCase().normalize('NFKD').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'run';
function track(name, params = {}) { try { window.gtag?.('event', name, params); } catch {} }

// ---------------- Start: after the page is interactive ----------------
const start = () => { if (!state.activity) loadSample(false); else ensureMap(); };
const whenIdle = (fn) => ('requestIdleCallback' in window ? requestIdleCallback(fn, { timeout: 2500 }) : setTimeout(fn, 1200));
if (document.readyState === 'complete') whenIdle(start); else addEventListener('load', () => whenIdle(start), { once: true });

window.runReplay = { state, get map() { return map; }, makeVideo, loadSample, setOption };
