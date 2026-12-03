// The replay as a pure function of time: camera, how far the ribbon has grown, and the stats.
// Everything is precomputed at a fixed frame rate and interpolated, so the live player and the
// frame-by-frame video export see exactly the same motion.
//
// Shape: intro (whole route, swoop down) → chase (head of the ribbon, look-ahead heading,
// low-passed) → outro (pull back to the whole route, slow orbit, end card).

import { at, gauss, toLngLat } from './track.js';

export const FPS = 30;
const INTRO = 2.2, OUTRO = 3.8, HOLD = 0.5;
const REF_W = 540; // framing is designed at 540 CSS px wide; other widths shift the zoom
const MPP0 = 78271.517; // metres per CSS pixel at zoom 0 at the equator (512 px tiles)

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (u) => { u = clamp(u, 0, 1); return u * u * u * (u * (u * 6 - 15) + 10); };
const lerp = (a, b, u) => a + (b - a) * u;
const angLerp = (a, b, u) => a + ((((b - a) % 360) + 540) % 360 - 180) * u;

/** Replay length in seconds for an activity of `metres`: 14 s for a short walk, up to 26 s for a long ride. */
export const replaySeconds = (metres) => clamp(12 + 1.1 * (metres / 1000), 14, 26);

/**
 * @param T track from buildTrack
 * @param {{aspect:number}} o aspect = height / width of the video (16/9 or 5/4)
 */
export function buildTimeline(T, o) {
  const D = replaySeconds(T.total);
  const total = INTRO + D + OUTRO;
  const refH = REF_W * o.aspect;
  const lat0 = T.center[1];
  const zoomFor = (mpp) => Math.log2((MPP0 * Math.cos((lat0 * Math.PI) / 180)) / mpp);
  const v = T.total / D; // ground metres per video second

  // Distance along the route at replay time u ∈ [0, D]: trapezoid speed, eased in and out.
  const ramp = Math.min(1.4 / D, 0.3);
  const F = (x) => x < ramp ? (x * x) / (2 * ramp) : x > 1 - ramp ? 1 - ramp - ((1 - x) ** 2) / (2 * ramp) : ramp / 2 + (x - ramp);
  const progress = (u) => (T.total * F(clamp(u / D, 0, 1))) / (1 - ramp);

  // ---- Chase camera, one sample per frame ----
  const groundW = clamp(v * 3.0, 300, 3000); // metres across the screen at the head
  const chaseZoom = zoomFor(groundW / REF_W);
  const ahead = clamp(v * 1.6, 45, 4000), behind = clamp(v * 0.5, 12, 1200);
  const lead = groundW * 0.5 * o.aspect / (16 / 9); // keeps the head in the lower part of the frame
  const N = Math.ceil(D * FPS) + 1;
  const hx = new Float64Array(N), hy = new Float64Array(N), brg = new Float64Array(N), dist = new Float64Array(N);
  let prev = null;
  for (let f = 0; f < N; f++) {
    const s = progress(f / FPS);
    dist[f] = s;
    const h = at(T, s), a = at(T, s + ahead), b = at(T, s - behind);
    hx[f] = h.x; hy[f] = h.y;
    let bearing = (Math.atan2(a.x - b.x, a.y - b.y) * 180) / Math.PI;
    if (prev != null) bearing = prev + ((((bearing - prev) % 360) + 540) % 360 - 180); // unwrap
    brg[f] = prev = bearing;
  }
  const brgS = gauss(brg, 1.1 * FPS); // zero-phase low-pass: no lag, no wobble
  const cx = new Float64Array(N), cy = new Float64Array(N);
  for (let f = 0; f < N; f++) {
    // gentle cinematic sway so the camera never feels locked to the runner
    const sway = 7 * Math.sin((f / FPS) * 0.5);
    brgS[f] += sway;
    const r = (brgS[f] * Math.PI) / 180;
    cx[f] = hx[f] + Math.sin(r) * lead;
    cy[f] = hy[f] + Math.cos(r) * lead;
  }
  const cxS = gauss(cx, 0.35 * FPS), cyS = gauss(cy, 0.35 * FPS);

  const chase = (u) => {
    const fi = clamp(u * FPS, 0, N - 1), i = Math.min(Math.floor(fi), N - 2), k = fi - i;
    const x = lerp(cxS[i], cxS[i + 1], k), y = lerp(cyS[i], cyS[i + 1], k);
    return { center: toLngLat(T, x, y), zoom: chaseZoom, pitch: 62, bearing: lerp(brgS[i], brgS[i + 1], k), dist: lerp(dist[i], dist[i + 1], k) };
  };

  // ---- Overview cameras: whole route, rotated to a bearing, fitted to the frame ----
  const overview = (bearing, pitch, fill) => {
    const r = (bearing * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r);
    let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
    for (let i = 0; i < T.n; i += 2) {
      const sx = T.x[i] * c - T.y[i] * s, sy = T.x[i] * s + T.y[i] * c;
      a0 = Math.min(a0, sx); a1 = Math.max(a1, sx); b0 = Math.min(b0, sy); b1 = Math.max(b1, sy);
    }
    const tilt = 1 / Math.cos((pitch * Math.PI) / 180) ** 0.55;
    const mpp = Math.max((a1 - a0) / (REF_W * fill), ((b1 - b0) * tilt) / (refH * fill * 0.72), 0.6);
    const mx = ((a0 + a1) / 2) * c + ((b0 + b1) / 2) * s, my = -((a0 + a1) / 2) * s + ((b0 + b1) / 2) * c;
    return { center: toLngLat(T, mx, my), zoom: Math.min(zoomFor(mpp), chaseZoom - 0.4), pitch, bearing };
  };
  const startBrg = brgS[0], endBrg = brgS[N - 1];
  const ovA = overview(startBrg, 42, 0.78);
  const ovB = overview(endBrg - 24, 50, 0.8);

  const blend = (A, B, u) => ({
    center: [lerp(A.center[0], B.center[0], u), lerp(A.center[1], B.center[1], u)],
    zoom: lerp(A.zoom, B.zoom, u), pitch: lerp(A.pitch, B.pitch, u), bearing: angLerp(A.bearing, B.bearing, u),
  });

  /** Everything needed to draw time t (seconds from the start of the video). */
  function frame(t, widthCss = REF_W) {
    let cam, s, endCard = 0, phase;
    if (t < INTRO) {
      phase = 'intro';
      const drift = { ...ovA, bearing: ovA.bearing - 6 + 6 * smooth(t / INTRO) };
      cam = t < HOLD ? drift : blend(drift, chase(0), smooth((t - HOLD) / (INTRO - HOLD)));
      s = 0;
    } else if (t < INTRO + D) {
      phase = 'chase';
      cam = chase(t - INTRO);
      s = cam.dist;
    } else {
      phase = 'outro';
      const u = t - INTRO - D;
      const orbit = { ...ovB, bearing: ovB.bearing + 5 * u };
      cam = blend(chase(D), orbit, smooth(u / 2.2));
      s = T.total;
      endCard = smooth((u - 1.5) / 0.8);
    }
    const h = at(T, s);
    return {
      t, phase, dist: s, shown: s * T.distScale, head: h, endCard,
      ghost: phase === 'intro' ? 0.5 + 0.5 * smooth(t / 0.8) : phase === 'chase' ? 1 : 1 - smooth((t - INTRO - D) / 1.5),
      cam: { center: cam.center, zoom: cam.zoom + Math.log2(widthCss / REF_W), pitch: cam.pitch, bearing: cam.bearing },
      // metres per reference pixel (frame width = 540 ref px), so ribbon sizes scale with the frame
      mpp: (MPP0 * Math.cos((lat0 * Math.PI) / 180)) / 2 ** cam.zoom,
    };
  }
  return { duration: total, replay: D, intro: INTRO, outro: OUTRO, frame, refW: REF_W };
}
