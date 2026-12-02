// Bus network: stops, services and road-following route lines (busrouter-sg data, from LTA DataMall).
// All geometry maths is in local metres (equirectangular around Singapore) — accurate at city scale.

const LAT0 = 1.35;
const M_LAT = 110574;
const M_LNG = 111320 * Math.cos((LAT0 * Math.PI) / 180);
export const toXY = (lng, lat) => [lng * M_LNG, lat * M_LAT];
export const toLngLat = (x, y) => [x / M_LNG, y / M_LAT];

/** Google encoded polyline (precision 5) → [[lng, lat], ...] */
export function decodePolyline(str) {
  const out = [];
  let i = 0, lat = 0, lng = 0;
  while (i < str.length) {
    for (const which of [0, 1]) {
      let shift = 0, result = 0, b;
      do {
        b = str.charCodeAt(i++) - 63;
        result |= (b & 0x1f) << shift;
        shift += 5;
      } while (b >= 0x20);
      const d = result & 1 ? ~(result >> 1) : result >> 1;
      if (which === 0) lat += d; else lng += d;
    }
    out.push([lng / 1e5, lat / 1e5]);
  }
  return out;
}

/** One direction of one service as a line with distances along it. */
export class Route {
  constructor(lnglats) {
    const n = lnglats.length;
    this.x = new Float64Array(n);
    this.y = new Float64Array(n);
    this.cum = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      const [x, y] = toXY(lnglats[i][0], lnglats[i][1]);
      this.x[i] = x; this.y[i] = y;
      if (i) this.cum[i] = this.cum[i - 1] + Math.hypot(x - this.x[i - 1], y - this.y[i - 1]);
    }
    this.n = n;
    this.length = n ? this.cum[n - 1] : 0;
    this.lnglats = lnglats;
  }

  /** Position (local metres) at `s` metres along the line. */
  xyAt(s) {
    const { cum, x, y, n } = this;
    if (s <= 0) return [x[0], y[0], 0];
    if (s >= this.length) return [x[n - 1], y[n - 1], n - 2];
    let lo = 0, hi = n - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (cum[mid] <= s) lo = mid; else hi = mid;
    }
    const seg = cum[hi] - cum[lo] || 1;
    const t = (s - cum[lo]) / seg;
    return [x[lo] + t * (x[hi] - x[lo]), y[lo] + t * (y[hi] - y[lo]), lo];
  }

  /** {lng, lat, bearing°} at `s`; bearing is smoothed over ±`look` metres so turns look natural. */
  pointAt(s, look = 7) {
    const [x, y] = this.xyAt(s);
    const [ax, ay] = this.xyAt(s - look);
    const [bx, by] = this.xyAt(s + look);
    let bearing = (Math.atan2(bx - ax, by - ay) * 180) / Math.PI;
    if (bearing < 0) bearing += 360;
    const [lng, lat] = toLngLat(x, y);
    return { lng, lat, bearing };
  }

  /** Closest point on segments [i0, i1) to (px, py). */
  project(px, py, i0 = 0, i1 = this.n - 1) {
    let best = { s: 0, off: Infinity, i: 0 };
    const { x, y, cum } = this;
    for (let i = Math.max(0, i0); i < Math.min(i1, this.n - 1); i++) {
      const dx = x[i + 1] - x[i], dy = y[i + 1] - y[i];
      const len2 = dx * dx + dy * dy;
      let t = len2 ? ((px - x[i]) * dx + (py - y[i]) * dy) / len2 : 0;
      t = Math.min(Math.max(t, 0), 1);
      const off = Math.hypot(px - (x[i] + t * dx), py - (y[i] + t * dy));
      if (off < best.off) best = { s: cum[i] + t * (cum[i + 1] - cum[i]), off, i };
    }
    return best;
  }

  /** Like `project`, but among matches within `slack` m of the best, the one earliest along. */
  earliest(px, py, i0, i1, slack) {
    const best = this.project(px, py, i0, i1);
    for (let i = Math.max(0, i0); i < best.i; i++) {
      const p = this.project(px, py, i, i + 1);
      if (p.off <= best.off + slack && p.off < 60) return p;
    }
    return best;
  }
}

export class Network {
  static async load() {
    const get = async (name) => {
      try {
        const r = await fetch(`data/${name}.json`);
        if (r.ok) return r.json();
      } catch {}
      const r = await fetch(`https://data.busrouter.sg/v1/${name}.min.json`);
      return r.json();
    };
    const [stops, services, routes] = await Promise.all([get('stops'), get('services'), get('routes')]);
    return new Network(stops, services, routes);
  }

  constructor(stops, services, routes) {
    this.stops = stops; // code → [lng, lat, name, road]
    this.services = services; // no → { name, routes: [[codes], [codes]] }
    this.dirs = []; // every service direction: { svc, dir, codes, route, stopS }
    this.stopServices = new Map(); // code → Set(svc)
    for (const [svc, info] of Object.entries(services)) {
      const lines = routes[svc] || [];
      info.routes.forEach((codes, dir) => {
        for (const c of codes) {
          if (!this.stopServices.has(c)) this.stopServices.set(c, new Set());
          this.stopServices.get(c).add(svc);
        }
        // The line for a direction isn't always at the same index or drawn the same way round,
        // so try every line both ways and keep the one the stops fit best, in order.
        let best = null;
        for (const enc of lines) {
          const pts = decodePolyline(enc);
          const ways = [pts, [...pts].reverse()];
          // A closed loop drawn from somewhere else: re-cut it to start at the first stop.
          const first = this.stops[codes[0]];
          const [sx, sy] = toXY(...pts[0]), [ex, ey] = toXY(...pts.at(-1));
          if (first && Math.hypot(sx - ex, sy - ey) < 300) {
            const [fx, fy] = toXY(first[0], first[1]);
            let bi = 0, bd = Infinity;
            pts.forEach(([lng, lat], i) => { const [x, y] = toXY(lng, lat); const d = Math.hypot(x - fx, y - fy); if (d < bd) { bd = d; bi = i; } });
            const cut = [...pts.slice(bi), ...pts.slice(1, bi + 1)];
            ways.push(cut, [...cut].reverse());
          }
          for (const way of ways) {
            const route = new Route(way);
            if (route.n < 2 || route.length < 200) continue;
            const stopS = this.#stopDistances(route, codes);
            const score = this.#fitScore(route, codes, stopS);
            if (!best || score < best.score) best = { route, stopS, score };
          }
        }
        if (best) this.dirs.push({ svc, dir, codes, route: best.route, stopS: best.stopS });
      });
    }
  }

  /** Metres along the route of each stop, searched forward so loop services stay in order. */
  #stopDistances(route, codes) {
    const out = new Float64Array(codes.length).fill(NaN);
    let seg = 0;
    codes.forEach((code, k) => {
      const st = this.stops[code];
      if (!st) return;
      const [px, py] = toXY(st[0], st[1]);
      // Interchanges: the line starts and ends there (on loops, both ends are the same place).
      const near = (i) => Math.hypot(route.x[i] - px, route.y[i] - py) < 300;
      if (k === 0 && near(0)) { out[k] = 0; return; }
      if (k === codes.length - 1 && near(route.n - 1)) { out[k] = route.length; return; }
      // Loop services pass the same road twice (out and back), so take the *earliest* good
      // match within the next few km rather than the closest one anywhere.
      let end = seg;
      while (end < route.n - 1 && route.cum[end] - route.cum[seg] < 4000) end++;
      let p = route.earliest(px, py, seg, end + 1, 30);
      if (p.off > 80) {
        const full = route.earliest(px, py, seg, route.n - 1, 30);
        if (full.off < p.off) p = full;
      }
      out[k] = p.s;
      seg = p.i;
    });
    // Fill gaps by neighbours so dwell logic never sees NaN.
    for (let k = 0; k < out.length; k++) if (Number.isNaN(out[k])) out[k] = k ? out[k - 1] : 0;
    return out;
  }

  /** Lower is better: stops far from the line, and stops out of order, cost points. */
  #fitScore(route, codes, stopS) {
    let score = 0;
    codes.forEach((code, k) => {
      const st = this.stops[code];
      if (!st) return;
      const [px, py] = toXY(st[0], st[1]);
      const [x, y] = route.xyAt(stopS[k]);
      score += Math.min(Math.hypot(x - px, y - py), 2000) / 50;
      if (k && stopS[k] < stopS[k - 1] - 20) score += 20;
    });
    return score;
  }

  dirsFor(svc) { return this.dirs.filter((d) => d.svc === svc); }

  /** Direction of `svc` that serves `stopCode` (prefers one where it's not the last stop). */
  dirServing(svc, stopCode, destCode) {
    const ds = this.dirsFor(svc).filter((d) => d.codes.includes(stopCode));
    return ds.find((d) => d.codes.at(-1) === destCode) || ds.find((d) => d.codes.at(-1) !== stopCode) || ds[0];
  }

  stopName(code) { return this.stops[code]?.[2] ?? code; }
}
