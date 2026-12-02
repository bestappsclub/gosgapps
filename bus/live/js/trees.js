// Trees from the map's own vector tiles: parks and woods get scattered trees, main roads get
// street trees on both sides. Grid-based with hashed jitter, so the same spot always gets the
// same tree as you pan.
import * as THREE from 'three';
import { toXY, toLngLat } from './network.js';

const ROAD_OFFSET = { motorway: 13, trunk: 11, primary: 10, secondary: 8, tertiary: 7 };

export function buildTrees(map, limit = 14000) {
  if (map.getZoom() < 14.3) return [];
  const b = map.getBounds();
  const [minX, minY] = toXY(b.getWest(), b.getSouth());
  const [maxX, maxY] = toXY(b.getEast(), b.getNorth());
  const pad = 250;
  const inView = (x, y) => x > minX - pad && x < maxX + pad && y > minY - pad && y < maxY + pad;

  const seen = new Set();
  const out = [];
  const add = (x, y, key, big = 1) => {
    if (seen.has(key) || out.length >= limit || !inView(x, y)) return;
    seen.add(key);
    const h = hash(key);
    const [lng, lat] = toLngLat(x, y);
    const g = 0.75 + h * 0.5;
    out.push({ lng, lat, s: (0.75 + hash(key + 'z') * 0.55) * big, r: h * 6.28,
      c: new THREE.Color(0.22 * g, 0.48 * g, 0.2 * g) });
  };

  const src = 'openmaptiles';
  const areas = [
    ...map.querySourceFeatures(src, { sourceLayer: 'park' }).map((f) => [f, 15, 0.85]),
    ...map.querySourceFeatures(src, { sourceLayer: 'landcover' })
      .filter((f) => f.properties.class === 'wood' || f.properties.class === 'grass')
      .map((f) => [f, f.properties.class === 'wood' ? 9 : 26, f.properties.class === 'wood' ? 1 : 0.4]),
  ];
  for (const [f, step, density] of areas) {
    const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates]
      : f.geometry.type === 'MultiPolygon' ? f.geometry.coordinates : [];
    for (const rings of polys) {
      const local = rings.map((r) => r.map(([lng, lat]) => toXY(lng, lat)));
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (const [x, y] of local[0]) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
      x0 = Math.max(x0, minX - pad); y0 = Math.max(y0, minY - pad);
      x1 = Math.min(x1, maxX + pad); y1 = Math.min(y1, maxY + pad);
      for (let gx = Math.floor(x0 / step); gx <= x1 / step; gx++) {
        for (let gy = Math.floor(y0 / step); gy <= y1 / step; gy++) {
          const key = `a${step}:${gx}:${gy}`;
          if (hash(key + 'd') > density) continue;
          const x = (gx + hash(key + 'x')) * step, y = (gy + hash(key + 'y')) * step;
          if (inside(x, y, local)) add(x, y, key, step === 9 ? 1.15 : 1);
        }
        if (out.length >= limit) return out;
      }
    }
  }

  const roads = map.querySourceFeatures(src, { sourceLayer: 'transportation' })
    .filter((f) => ROAD_OFFSET[f.properties.class] && !f.properties.brunnel);
  for (const f of roads) {
    const off = ROAD_OFFSET[f.properties.class];
    const lines = f.geometry.type === 'LineString' ? [f.geometry.coordinates]
      : f.geometry.type === 'MultiLineString' ? f.geometry.coordinates : [];
    for (const line of lines) {
      const pts = line.map(([lng, lat]) => toXY(lng, lat));
      for (let i = 0; i < pts.length - 1; i++) {
        const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
        const len = Math.hypot(bx - ax, by - ay);
        if (len < 1) continue;
        const nx = -(by - ay) / len, ny = (bx - ax) / len;
        for (let d = 0; d < len; d += 17) {
          const x = ax + ((bx - ax) * d) / len, y = ay + ((by - ay) * d) / len;
          for (const side of [-1, 1]) {
            const tx = x + nx * off * side, ty = y + ny * off * side;
            add(tx, ty, `r:${Math.round(tx / 9)}:${Math.round(ty / 9)}`, 0.85);
          }
        }
      }
    }
  }
  return out;
}

function inside(x, y, rings) {
  let c = false;
  for (const r of rings) {
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
      const [xi, yi] = r[i], [xj, yj] = r[j];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
    }
  }
  return c;
}

function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return ((h >>> 0) % 100000) / 100000;
}
