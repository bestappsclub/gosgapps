// Turns raw GPS points into an evenly spaced, lightly smoothed track with stats.
// Distances are true metres (haversine); x/y are Web Mercator offsets from the track's
// origin in "metres at the origin", which is what the WebGL layer draws in.

const R = 6371008.8;
const rad = Math.PI / 180;

export function hav(a, b) {
  const dLat = (b.lat - a.lat) * rad, dLng = (b.lng - a.lng) * rad;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(s)));
}

export const mercX = (lng) => (lng + 180) / 360;
export const mercY = (lat) => (180 - (180 / Math.PI) * Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360))) / 360;

/**
 * @param {{lat:number,lng:number,ele:number|null,t:number|null}[]} raw
 * @param {{trim?:number}} opts trim = metres hidden at the start and the finish
 */
export function buildTrack(raw, opts = {}) {
  let pts = raw.filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng) && Math.abs(p.lat) <= 85 && Math.abs(p.lng) <= 180 && !(p.lat === 0 && p.lng === 0));
  if (pts.length < 2) throw new Error('This file has fewer than 2 GPS points.');

  // Times are only trusted if they mostly go forward.
  const timed = pts.filter((p) => p.t != null).length > pts.length * 0.9;
  let back = 0;
  if (timed) for (let i = 1; i < pts.length; i++) if (pts[i].t != null && pts[i - 1].t != null && pts[i].t < pts[i - 1].t) back++;
  const useTime = timed && back < pts.length * 0.01;

  // Drop GPS spikes (faster than 120 km/h between fixes, or a lone jump of >2 km).
  const clean = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i], q = clean[clean.length - 1];
    const d = hav(q, p);
    if (d < 0.3) continue;
    if (useTime && p.t != null && q.t != null && p.t > q.t && d / ((p.t - q.t) / 1000) > 33) continue;
    if (!useTime && d > 2000 && i < pts.length - 1 && hav(p, pts[i + 1]) > 2000) continue;
    clean.push(p);
  }
  pts = clean;
  if (pts.length < 2) throw new Error('This file has no movement in it.');

  // Moving time: pauses (slower than 0.5 m/s, or gaps over 30 s while barely moving) don't count.
  const cum = [0], moving = [0];
  for (let i = 1; i < pts.length; i++) {
    const d = hav(pts[i - 1], pts[i]);
    cum.push(cum[i - 1] + d);
    let mt = 0;
    if (useTime) {
      const dt = (pts[i].t - pts[i - 1].t) / 1000;
      if (dt > 0 && d / dt > 0.5 && !(dt > 30 && d / dt < 1)) mt = dt;
    }
    moving.push(moving[i - 1] + mt);
  }

  // Resample evenly along the distance.
  const rawTotal = cum[cum.length - 1];
  const step = Math.max(2.5, rawTotal / 4000);
  const n = Math.max(2, Math.floor(rawTotal / step) + 1);
  const lat = new Float64Array(n), lng = new Float64Array(n), ele = new Float64Array(n), mt = new Float64Array(n), wall = new Float64Array(n);
  const hasEle = pts.filter((p) => p.ele != null).length > pts.length * 0.8;
  let j = 0;
  for (let i = 0; i < n; i++) {
    const s = Math.min(i * step, rawTotal);
    while (j < pts.length - 2 && cum[j + 1] < s) j++;
    const u = (s - cum[j]) / Math.max(cum[j + 1] - cum[j], 1e-9);
    const a = pts[j], b = pts[j + 1];
    lat[i] = a.lat + (b.lat - a.lat) * u;
    lng[i] = a.lng + (b.lng - a.lng) * u;
    ele[i] = hasEle ? (a.ele ?? b.ele ?? 0) + ((b.ele ?? a.ele ?? 0) - (a.ele ?? b.ele ?? 0)) * u : 0;
    mt[i] = moving[j] + (moving[j + 1] - moving[j]) * u;
    wall[i] = useTime && a.t != null && b.t != null ? a.t + (b.t - a.t) * u : NaN;
  }

  // Light Gaussian smoothing (~6 m) to take out phone GPS wobble.
  const sig = Math.max(1, 6 / step);
  const sLat = gauss(lat, sig), sLng = gauss(lng, sig), sEle = gauss(ele, Math.max(2, 25 / step));

  // Optional privacy trim at both ends.
  let i0 = 0, i1 = n - 1;
  const trim = opts.trim || 0;
  if (trim > 0 && rawTotal > trim * 4) {
    i0 = Math.round(trim / step);
    i1 = n - 1 - Math.round(trim / step);
  }
  const m = i1 - i0 + 1;
  const T = {
    n: m, step,
    lat: sLat.slice(i0, i1 + 1), lng: sLng.slice(i0, i1 + 1), ele: sEle.slice(i0, i1 + 1),
    d: new Float64Array(m), x: new Float64Array(m), y: new Float64Array(m), mt: new Float64Array(m),
    hasTime: useTime, hasEle,
  };
  for (let i = 1; i < m; i++) T.d[i] = T.d[i - 1] + hav({ lat: T.lat[i - 1], lng: T.lng[i - 1] }, { lat: T.lat[i], lng: T.lng[i] });
  for (let i = 0; i < m; i++) T.mt[i] = mt[i0 + i] - mt[i0];
  T.total = T.d[m - 1];
  // Reported distance: raw fixes thinned to 5 m steps (close to what watch apps show; the
  // smoothed line used for drawing cuts corners a little). Replay distances are scaled to it.
  let rep = 0, last = null;
  for (let i = 0; i < pts.length; i++) {
    if (cum[i] < i0 * step || cum[i] > i1 * step) continue;
    if (!last) { last = pts[i]; continue; }
    const d = hav(last, pts[i]);
    if (d >= 5) { rep += d; last = pts[i]; }
  }
  T.distScale = rep > 0 ? rep / T.total : 1;
  T.movingTime = T.mt[m - 1];
  T.start = wall[i0];

  // Origin and local Mercator coordinates.
  let minLat = Infinity, maxLat = -Infinity, minLng = Infinity, maxLng = -Infinity;
  for (let i = 0; i < m; i++) {
    minLat = Math.min(minLat, T.lat[i]); maxLat = Math.max(maxLat, T.lat[i]);
    minLng = Math.min(minLng, T.lng[i]); maxLng = Math.max(maxLng, T.lng[i]);
  }
  T.bounds = [[minLng, minLat], [maxLng, maxLat]];
  T.center = [(minLng + maxLng) / 2, (minLat + maxLat) / 2];
  const ox = mercX(T.center[0]), oy = mercY(T.center[1]);
  const scale = 1 / (40075016.686 * Math.cos(T.center[1] * rad)); // mercator units per metre at the origin
  T.origin = { x: ox, y: oy, scale };
  for (let i = 0; i < m; i++) {
    T.x[i] = (mercX(T.lng[i]) - ox) / scale;
    T.y[i] = (oy - mercY(T.lat[i])) / scale;
  }

  // Elevation gain with a 2 m hysteresis.
  let gain = 0;
  if (hasEle) {
    let ref = T.ele[0];
    for (let i = 1; i < m; i++) {
      const e = T.ele[i];
      if (e > ref + 2) { gain += e - ref; ref = e; } else if (e < ref) ref = e;
    }
  }
  T.gain = gain;
  return T;
}

/** Interpolated sample at distance s (metres along the track). */
export function at(T, s) {
  if (s <= 0) return sample(T, 0, 0);
  if (s >= T.total) return sample(T, T.n - 2, 1);
  // d is nearly uniform: start from the estimate, then walk.
  let i = Math.min(T.n - 2, Math.max(0, Math.floor((s / T.total) * (T.n - 1))));
  while (i > 0 && T.d[i] > s) i--;
  while (i < T.n - 2 && T.d[i + 1] < s) i++;
  const u = (s - T.d[i]) / Math.max(T.d[i + 1] - T.d[i], 1e-9);
  return sample(T, i, u);
}

function sample(T, i, u) {
  const L = (a) => a[i] + (a[i + 1] - a[i]) * u;
  return { x: L(T.x), y: L(T.y), lat: L(T.lat), lng: L(T.lng), mt: L(T.mt), ele: L(T.ele) };
}

/** Local Mercator metres → [lng, lat]. */
export function toLngLat(T, x, y) {
  const mx = T.origin.x + x * T.origin.scale;
  const my = T.origin.y - y * T.origin.scale;
  const lng = mx * 360 - 180;
  const lat = (360 / Math.PI) * Math.atan(Math.exp(((180 - my * 360) * Math.PI) / 180)) - 90;
  return [lng, lat];
}

export function gauss(arr, sigma) {
  const n = arr.length, out = new Float64Array(n);
  const r = Math.ceil(sigma * 3);
  const w = [];
  for (let k = -r; k <= r; k++) w.push(Math.exp(-(k * k) / (2 * sigma * sigma)));
  for (let i = 0; i < n; i++) {
    let s = 0, ws = 0;
    for (let k = -r; k <= r; k++) {
      const j = i + k;
      if (j < 0 || j >= n) continue;
      s += arr[j] * w[k + r]; ws += w[k + r];
    }
    out[i] = s / ws;
  }
  return out;
}
