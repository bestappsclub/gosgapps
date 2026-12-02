// Scripted flyover: whole island → Marina Bay CBD → down Shenton Way to one bus stop.
// Used for the intro on page load and, frame by frame, for the promo video.
// Keyframes are [t seconds, lng, lat, zoom, pitch, bearing]; zoom 'I' = fit the island.

export const TOUR_STOP = '03129'; // UIC Bldg, Shenton Way: one of the busiest stops in the CBD
export const CARD_AT = 11.0; // seconds: open the stop's arrival card
export const TOUR_END = 12.6;

const KEYS = [
  [0.0, 103.818, 1.352, 'I', 28, 0],
  [3.2, 103.834, 1.326, 'I+0.55', 38, 8],
  [6.0, 103.8505, 1.2868, 13.1, 54, 20],
  [8.4, 103.8495, 1.2812, 15.3, 56, 26],
  [10.6, 103.8488, 1.2776, 16.5, 52, 28],
  [12.6, 103.84945, 1.27795, 16.95, 48, 30],
  [18.0, 103.8496, 1.27805, 17.1, 47, 40],
];

/** Zoom at which the island (≈0.42° of longitude) fills `widthPx` CSS pixels. */
export function islandZoom(widthPx) {
  const metres = 0.42 * 111320 * Math.cos((1.35 * Math.PI) / 180);
  return Math.log2((widthPx * 40075016 * Math.cos((1.35 * Math.PI) / 180)) / (512 * metres));
}

function resolve(widthPx) {
  const zi = islandZoom(widthPx);
  return KEYS.map(([t, lng, lat, z, p, b]) => [t, lng, lat,
    z === 'I' ? zi : typeof z === 'string' ? zi + parseFloat(z.slice(2)) : z, p, b]);
}

/** Camera at time t: cubic Hermite through the keyframes (smooth, no stops at keys). */
export function cameraAt(t, widthPx) {
  const K = resolve(widthPx);
  const n = K.length;
  if (t <= K[0][0]) return toCam(K[0]);
  if (t >= K[n - 1][0]) return toCam(K[n - 1]);
  let i = 0;
  while (K[i + 1][0] < t) i++;
  const tangent = (k) => {
    if (k === 0 || k === n - 1) return K[k].map(() => 0);
    return K[k].map((_, j) => (K[k + 1][j] - K[k - 1][j]) / (K[k + 1][0] - K[k - 1][0]));
  };
  const [a, b] = [K[i], K[i + 1]];
  const h = b[0] - a[0];
  const u = (t - a[0]) / h;
  const h00 = 2 * u ** 3 - 3 * u ** 2 + 1, h10 = u ** 3 - 2 * u ** 2 + u, h01 = -2 * u ** 3 + 3 * u ** 2, h11 = u ** 3 - u ** 2;
  const ma = tangent(i), mb = tangent(i + 1);
  return toCam(a.map((_, j) => h00 * a[j] + h10 * h * ma[j] + h01 * b[j] + h11 * h * mb[j]));
}

function toCam([, lng, lat, zoom, pitch, bearing]) {
  return { center: [lng, lat], zoom, pitch, bearing };
}
