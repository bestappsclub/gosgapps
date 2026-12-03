// Activity file parsers: GPX, TCX and FIT, all in the browser. Nothing is uploaded.
// Each returns { name, type, points: [{ lat, lng, ele|null, t|null (ms) }] }.

export async function parseFile(file) {
  const name = file.name || '';
  const lower = name.toLowerCase();
  let buf = await file.arrayBuffer();
  if (lower.endsWith('.gz')) buf = await gunzip(buf);
  const bytes = new Uint8Array(buf);
  if (lower.replace(/\.gz$/, '').endsWith('.fit') || isFit(bytes)) return parseFit(buf, name);
  const text = new TextDecoder().decode(bytes);
  if (/<TrainingCenterDatabase/i.test(text.slice(0, 2000)) || lower.includes('.tcx')) return parseTcx(text, name);
  return parseGpx(text, name);
}

async function gunzip(buf) {
  if (typeof DecompressionStream === 'undefined') throw new Error('This browser cannot open .gz files. Unzip it first.');
  const stream = new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Response(stream).arrayBuffer();
}

const isFit = (b) => b.length > 12 && b[8] === 0x2e && b[9] === 0x46 && b[10] === 0x49 && b[11] === 0x54; // ".FIT"

function xml(text) {
  const doc = new DOMParser().parseFromString(text, 'application/xml');
  if (doc.getElementsByTagName('parsererror').length) throw new Error('This file is not valid XML.');
  return doc;
}
const tags = (el, name) => el.getElementsByTagNameNS('*', name);
const first = (el, name) => tags(el, name)[0];
const num = (el, name) => { const e = first(el, name); const v = e ? parseFloat(e.textContent) : NaN; return Number.isFinite(v) ? v : null; };
const time = (el, name) => { const e = first(el, name); const v = e ? Date.parse(e.textContent.trim()) : NaN; return Number.isFinite(v) ? v : null; };

export function parseGpx(text, fileName = '') {
  const doc = xml(text);
  let nodes = [...tags(doc, 'trkpt')];
  if (!nodes.length) nodes = [...tags(doc, 'rtept')];
  if (!nodes.length) throw new Error('No track points found in this GPX file.');
  const points = [];
  for (const p of nodes) {
    const lat = parseFloat(p.getAttribute('lat')), lng = parseFloat(p.getAttribute('lon'));
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    points.push({ lat, lng, ele: num(p, 'ele'), t: time(p, 'time') });
  }
  const trk = first(doc, 'trk');
  const name = (trk && first(trk, 'name')?.textContent) || first(doc, 'name')?.textContent || stripExt(fileName);
  const type = (trk && first(trk, 'type')?.textContent) || '';
  return { name: name.trim(), type: kind(type), points };
}

export function parseTcx(text, fileName = '') {
  const doc = xml(text);
  const points = [];
  for (const p of tags(doc, 'Trackpoint')) {
    const lat = num(p, 'LatitudeDegrees'), lng = num(p, 'LongitudeDegrees');
    if (lat == null || lng == null) continue;
    points.push({ lat, lng, ele: num(p, 'AltitudeMeters'), t: time(p, 'Time') });
  }
  if (!points.length) throw new Error('No GPS points found in this TCX file (indoor activity?).');
  const act = first(doc, 'Activity');
  return { name: stripExt(fileName), type: kind(act?.getAttribute('Sport') || ''), points };
}

/** Minimal FIT decoder: reads record messages (global 20) for position, altitude and time. */
export function parseFit(buf, fileName = '') {
  const v = new DataView(buf);
  const headerSize = v.getUint8(0);
  const dataSize = v.getUint32(4, true);
  const end = Math.min(headerSize + dataSize, buf.byteLength);
  const defs = {};
  const points = [];
  let sport = '';
  let lastTs = 0;
  let o = headerSize;
  const FIT_EPOCH = 631065600; // 1989-12-31T00:00:00Z in Unix seconds
  while (o < end) {
    const h = v.getUint8(o++);
    if (h & 0x80) { // compressed timestamp header: data message
      const local = (h >> 5) & 0x3, offset = h & 0x1f;
      const def = defs[local];
      if (!def) throw new Error('This FIT file is damaged.');
      const ts = (lastTs & ~0x1f) + offset + (offset < (lastTs & 0x1f) ? 0x20 : 0);
      lastTs = ts;
      o = readData(def, o, ts);
      continue;
    }
    const local = h & 0x0f;
    if (h & 0x40) { // definition message
      const little = v.getUint8(o + 1) === 0;
      const global = v.getUint16(o + 2, little);
      const n = v.getUint8(o + 4);
      o += 5;
      const fields = [];
      for (let i = 0; i < n; i++, o += 3) fields.push({ num: v.getUint8(o), size: v.getUint8(o + 1), base: v.getUint8(o + 2) });
      let devSize = 0;
      if (h & 0x20) {
        const nd = v.getUint8(o++);
        for (let i = 0; i < nd; i++, o += 3) devSize += v.getUint8(o + 1);
      }
      defs[local] = { little, global, fields, devSize };
    } else {
      const def = defs[local];
      if (!def) throw new Error('This FIT file is damaged.');
      o = readData(def, o, null);
    }
  }

  function readData(def, o, compressedTs) {
    const rec = {};
    for (const f of def.fields) {
      if (def.global === 20 || def.global === 12 || def.global === 18) rec[f.num] = readField(f, o, def.little);
      o += f.size;
    }
    o += def.devSize;
    if (rec[253] != null) lastTs = rec[253];
    if (def.global === 20) {
      const ts = rec[253] ?? compressedTs;
      const la = rec[0], lo = rec[1];
      if (la != null && lo != null) {
        const ele = rec[78] != null ? rec[78] / 5 - 500 : rec[2] != null ? rec[2] / 5 - 500 : null;
        points.push({ lat: la * (180 / 2 ** 31), lng: lo * (180 / 2 ** 31), ele, t: ts != null ? (ts + FIT_EPOCH) * 1000 : null });
      }
    } else if (!sport) { // sport message (12) field 0, session message (18) field 5
      const s = def.global === 12 ? rec[0] : rec[5];
      if (s != null) sport = ({ 1: 'running', 2: 'cycling', 11: 'walking', 17: 'hiking' })[s] || '';
    }
    return o;
  }

  function readField(f, o, little) {
    const t = f.base & 0x1f;
    try {
      switch (t) {
        case 0x00: case 0x02: case 0x0a: { const x = v.getUint8(o); return x === 0xff || (t === 0x0a && x === 0) ? null : x; }
        case 0x01: { const x = v.getInt8(o); return x === 0x7f ? null : x; }
        case 0x03: { if (f.size < 2) return null; const x = v.getInt16(o, little); return x === 0x7fff ? null : x; }
        case 0x04: case 0x0b: { if (f.size < 2) return null; const x = v.getUint16(o, little); return x === 0xffff || (t === 0x0b && x === 0) ? null : x; }
        case 0x05: { if (f.size < 4) return null; const x = v.getInt32(o, little); return x === 0x7fffffff ? null : x; }
        case 0x06: case 0x0c: { if (f.size < 4) return null; const x = v.getUint32(o, little); return x === 0xffffffff || (t === 0x0c && x === 0) ? null : x; }
        default: return null;
      }
    } catch { return null; }
  }

  if (!points.length) throw new Error('No GPS points found in this FIT file (indoor activity?).');
  return { name: stripExt(fileName), type: kind(sport), points };
}

function kind(s) {
  s = String(s).toLowerCase();
  if (/bik|cycl|ride|biking/.test(s)) return 'ride';
  if (/walk|hik/.test(s)) return 'walk';
  if (/run/.test(s)) return 'run';
  return '';
}
const stripExt = (n) => n.replace(/\.(gpx|tcx|fit)(\.gz)?$/i, '').replace(/[_-]+/g, ' ').trim();
