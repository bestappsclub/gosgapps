// Simulated buses for the whole island: every service direction gets buses spaced by a headway,
// driving along the real road line and stopping briefly at each stop. Used when there is no
// live LTA feed, and as the "living city" background everywhere else.

const rand = mulberry32(20261201);

// Motion limits, m/s²: gentle pull-away, firmer braking, and the deceleration into a stop.
const ACCEL = 0.9;
const BRAKE = 2.2;
const BRAKE_INTO_STOP = 0.9;

export class Sim {
  constructor(network) {
    this.buses = [];
    let id = 0;
    for (const d of network.dirs) {
      const headway = 6 + rand() * 9; // minutes
      const speed = 5.2 + rand() * 1.6; // m/s cruising (~20 km/h with traffic)
      const spacing = speed * headway * 60 * 0.75; // dwell time eats ~25%
      const n = Math.max(1, Math.round(d.route.length / spacing));
      const dd = rand() < 0.55; // roughly half the fleet is double-deck
      for (let k = 0; k < n; k++) {
        const s = ((k + rand() * 0.6) / n) * d.route.length;
        this.buses.push({
          id: id++, d, s, speed, v: speed, dwell: 0, dd,
          next: nextStopIndex(d.stopS, s),
          lng: 0, lat: 0, bearing: 0, live: false,
        });
      }
    }
    this.hidden = new Set(); // services whose sim buses are replaced by live ones
  }

  /**
   * One simulation step. Speed is a state, not a constant: each bus pulls away at up to
   * ACCEL m/s², cruises, and brakes into the next stop on a constant-deceleration curve
   * (v = √(2·a·d)), so position is C¹-smooth and stops read like a real bus pulling in.
   */
  step(dt) {
    for (const b of this.buses) {
      if (b.dwell > 0) { b.dwell -= dt; b.v = 0; continue; }
      const stopS = b.d.stopS;
      let target = b.speed;
      if (b.next < stopS.length) {
        const toStop = stopS[b.next] - b.s;
        target = Math.min(target, Math.sqrt(2 * BRAKE_INTO_STOP * Math.max(toStop, 0)) + 0.3);
      }
      const rate = target > (b.v ?? 0) ? ACCEL : BRAKE;
      b.v = (b.v ?? b.speed) + Math.max(-rate * dt, Math.min(rate * dt, target - (b.v ?? b.speed)));
      b.s += b.v * dt;
      if (b.next < stopS.length && b.s >= stopS[b.next] - 0.3) {
        b.s = stopS[b.next];
        b.next++;
        b.v = 0;
        b.dwell = 8 + rand() * 18;
      }
      if (b.s >= b.d.route.length) { b.s = 0; b.next = 0; b.v = 0; b.dwell = 30; }
    }
  }

  /** Simulated minutes to `stopCode` for buses of `svc` (up to 3). */
  etas(network, svc, stopCode) {
    const out = [];
    for (const b of this.buses) {
      if (b.d.svc !== svc) continue;
      const k = b.d.codes.indexOf(stopCode);
      if (k < 0) continue;
      const remaining = b.d.stopS[k] - b.s;
      if (remaining < 0) continue;
      const stopsBetween = k - b.next;
      out.push({ bus: b, sec: remaining / b.speed + Math.max(stopsBetween, 0) * 17 + Math.max(b.dwell, 0) });
    }
    return out.sort((a, b) => a.sec - b.sec).slice(0, 3);
  }
}

function nextStopIndex(stopS, s) {
  let k = 0;
  while (k < stopS.length && stopS[k] < s) k++;
  return k;
}

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
