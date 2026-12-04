// Worldpeek web: press Go, land on a random street. Mapillary (free client token, read-only by design) + Leaflet/OSM minimap.
// The home is gosgapps.com/worldpeek/ (AdSense is verified there); the old GitHub Pages address forwards, keeping #imageId.
if (location.hostname === 'bestappsclub.github.io') location.replace('https://gosgapps.com/worldpeek/' + location.hash);

const TOKEN = 'MLY|29236569932661005|cadde6f0af328a1c1a7608901eac281c';
const FIELDS = 'id,computed_geometry,is_pano,captured_at,creator';
const $ = (id) => document.getElementById(id);
const regionName = new Intl.DisplayNames([navigator.language || 'en'], { type: 'region' });
const flag = (cc) => cc.toUpperCase().replace(/./g, (ch) => String.fromCodePoint(127397 + ch.charCodeAt(0)));

let places = [], current = null, slideTimer = null, busy = false, again = false, revealed = false;
const visited = [];

// ---- Viewer and map
const viewer = new mapillary.Viewer({ accessToken: TOKEN, container: 'viewer', component: { cover: false } });
const map = L.map('map', { zoomControl: false, attributionControl: false, worldCopyJump: true }).setView([20, 0], 1);
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18 }).addTo(map);
const marker = L.circleMarker([0, 0], { radius: 7, color: '#fff', weight: 2, fillColor: '#ff7a59', fillOpacity: 1 });
window.addEventListener('resize', () => viewer.resize());

// ---- Random place: weighted by city radius, uniform point in the disk, then the nearest street photos.
function pickPlace() {
  const c = $('country').value;
  const pool = c ? places.filter((p) => p.c === c) : places;
  let t = Math.random() * pool.reduce((s, p) => s + p.r, 0);
  for (const p of pool) { t -= p.r; if (t <= 0) return p; }
  return pool[pool.length - 1];
}
function randomPoint(p) {
  const d = p.r * Math.sqrt(Math.random()), a = Math.random() * 2 * Math.PI;
  return { lat: p.lat + (d * Math.cos(a)) / 110.574, lon: p.lon + (d * Math.sin(a)) / (111.32 * Math.cos((p.lat * Math.PI) / 180)) };
}
function bbox(c, km) {
  const dLat = km / 110.574, dLon = km / (111.32 * Math.max(0.05, Math.cos((c.lat * Math.PI) / 180)));
  return [c.lon - dLon, c.lat - dLat, c.lon + dLon, c.lat + dLat].map((v) => v.toFixed(5)).join(',');
}
async function search(c, km, pano) {
  const q = new URLSearchParams({ access_token: TOKEN, fields: FIELDS, bbox: bbox(c, km), limit: '50' });
  if (pano) q.set('is_pano', 'true');
  try {
    const r = await fetch('https://graph.mapillary.com/images?' + q);
    return r.ok ? (await r.json()).data || [] : [];
  } catch { return []; }
}
async function findStreet() {
  const panoOnly = $('panoOnly').checked;
  for (let i = 0; i < 8; i++) {
    const p = pickPlace(), c = randomPoint(p);
    for (const km of [0.4, 1.2]) {
      let found = await search(c, km, true);
      if (!found.length && !panoOnly) found = await search(c, km, false);
      if (found.length) return { place: p, image: found[Math.floor(Math.random() * found.length)] };
    }
  }
  return null;
}

// ---- Showing a street
function nearestPlace(lat, lon) {
  let best = null, bd = Infinity;
  for (const p of places) { const d = (p.lat - lat) ** 2 + ((p.lon - lon) * Math.cos((lat * Math.PI) / 180)) ** 2; if (d < bd) { bd = d; best = p; } }
  return best;
}
function showInfo(img, place) {
  const [lon, lat] = img.computed_geometry?.coordinates || [img.lon, img.lat];
  place = place || nearestPlace(lat, lon);
  current = { id: img.id, lat, lon, place };
  const hide = $('hide').checked && !revealed;
  $('place').hidden = false;
  $('flag').textContent = hide ? '❓' : flag(place.c);
  $('name').textContent = hide ? 'Where in the world?' : `${place.n}, ${regionName.of(place.c)}`;
  const year = img.captured_at ? new Date(img.captured_at).getFullYear() : '';
  $('credit').textContent = ['Mapillary', img.creator?.username && '@' + img.creator.username, year].filter(Boolean).join(' · ');
  $('reveal').hidden = !hide;
  $('mapbox').classList.toggle('hidden', hide);
  marker.setLatLng([lat, lon]).addTo(map);
  if (!hide) map.setView([lat, lon], $('mapbox').classList.contains('big') ? 12 : 4);
  window.history.replaceState(null, '', '#' + img.id);
  document.title = hide ? 'Worldpeek — where is this?' : `${place.n} — Worldpeek`;
}
async function go() {
  if (!places.length) return;
  if (busy) { again = true; return; } // a filter changed mid-search: search again with it
  busy = true; $('go').disabled = true; $('status').hidden = false; $('status').textContent = 'Finding a street…';
  revealed = false;
  const hit = await findStreet();
  if (hit) {
    if (current) visited.push(current.id);
    try { await viewer.moveTo(hit.image.id); $('status').hidden = true; showInfo(hit.image, hit.place); track('go'); }
    catch { $('status').textContent = 'That one did not load. Press Go again.'; }
  } else $('status').textContent = 'No street found this time. Press Go again.';
  busy = false; $('go').disabled = false;
  if (again) { again = false; go(); }
}
async function openId(id) {
  $('status').hidden = false;
  try {
    const r = await fetch(`https://graph.mapillary.com/${id}?access_token=${encodeURIComponent(TOKEN)}&fields=${FIELDS}`);
    const img = await r.json();
    if (!img.id) throw 0;
    await viewer.moveTo(img.id); $('status').hidden = true; showInfo(img);
  } catch { go(); }
}
// Walking along the street changes the image: keep the label, map and link in step.
viewer.on('image', (e) => {
  if (!current || e.image.id === current.id) return;
  const ll = e.image.lngLat;
  showInfo({ id: e.image.id, lon: ll.lng, lat: ll.lat, captured_at: e.image.capturedAt, creator: { username: e.image.creatorUsername } }, current.place);
});

// ---- Controls
function toast(t) { const el = $('toast'); el.textContent = t; el.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => (el.hidden = true), 1800); }
function track(name) { try { window.gtag && gtag('event', name); } catch {} }
$('go').onclick = go;
$('country').onchange = go;
$('hide').onchange = () => { revealed = false; if (current) showInfo({ id: current.id, lat: current.lat, lon: current.lon }, current.place); };
$('reveal').onclick = () => { revealed = true; showInfo({ id: current.id, lat: current.lat, lon: current.lon }, current.place); };
$('slide').onchange = (e) => { clearInterval(slideTimer); if (e.target.checked) { slideTimer = setInterval(go, 15000); toast('A new street every 15 seconds'); } };
$('mapToggle').onclick = () => { $('mapbox').classList.toggle('big'); setTimeout(() => { map.invalidateSize(); if (current) map.setView([current.lat, current.lon], $('mapbox').classList.contains('big') ? 12 : 4); }, 280); };
$('share').onclick = async () => {
  const url = location.href;
  try { if (navigator.share && matchMedia('(pointer:coarse)').matches) await navigator.share({ title: 'Worldpeek', url }); else { await navigator.clipboard.writeText(url); toast('Link copied'); } } catch {}
};
document.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'SELECT' || e.target.tagName === 'INPUT') return;
  if (e.code === 'Space' || e.key === 'Enter') { e.preventDefault(); go(); }
  if (e.key === 'Backspace' && visited.length) { e.preventDefault(); openId(visited.pop()); }
});

// ---- Start
fetch('places.json').then((r) => r.json()).then((list) => {
  places = list;
  const codes = [...new Set(list.map((p) => p.c))].sort((a, b) => regionName.of(a).localeCompare(regionName.of(b)));
  for (const c of codes) $('country').add(new Option(`${flag(c)} ${regionName.of(c)}`, c));
  const id = location.hash.slice(1);
  /^\d+$/.test(id) ? openId(id) : go();
});

// ---- One ad, beside the viewer (bottom strip on phones). Never refreshed by Go or the slideshow.
// AD_SLOT: a display ad unit id from AdSense (Ads › By ad unit). Empty → our own card until it's set.
const AD_CLIENT = 'ca-pub-4700173493911987', AD_SLOT = '3409378808';
(function ads() {
  const rail = document.querySelector('.rail'), slot = $('adslot');
  if (innerWidth <= 1000) rail.classList.add('mobile');
  const local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  if (AD_SLOT && !local) {
    slot.innerHTML = `<ins class="adsbygoogle" style="display:block" data-ad-client="${AD_CLIENT}" data-ad-slot="${AD_SLOT}" data-ad-format="auto" data-full-width-responsive="true"></ins>`;
    try { (window.adsbygoogle = window.adsbygoogle || []).push({}); } catch {}
  } else {
    rail.querySelector('.adlabel').textContent = 'Get the app';
    slot.innerHTML = `<a class="house" href="https://apps.apple.com/app/id6842810893?ct=web-rail" target="_blank" rel="noopener"><img src="https://gosgapps.com/worldpeek/icon.jpg" alt=""><b>Worldpeek for iPhone</b><span>A new street every swipe, a daily mystery drop, guess the country.</span></a>`;
  }
  requestAnimationFrame(() => { viewer.resize(); map.invalidateSize(); });
})();
