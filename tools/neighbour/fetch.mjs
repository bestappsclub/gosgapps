// Fetches the open data behind /neighbour/town/<slug>/ into tools/neighbour/cache/<source>.json.
// Each source is fetched, parsed and checked on its own; a source that fails or looks wrong keeps its previous cache
// file, so a data.gov.sg outage never empties a page (build.mjs shows the older date instead).
// All sources: data.gov.sg, Singapore Open Data Licence v1.0. No API key needed (anonymous limits: be slow).
//   node tools/neighbour/fetch.mjs            # everything
//   node tools/neighbour/fetch.mjs daily      # only the daily brief sources
import fs from "node:fs";
import path from "node:path";

const CACHE = path.join(path.dirname(new URL(import.meta.url).pathname), "cache");
const RT = "https://api-open.data.gov.sg/v2/real-time/api/";
const DS = "https://api-open.data.gov.sg/v1/public/api/datasets/";
const UA = {"user-agent": "gosgapps.com town pages (GitHub Actions)", accept: "application/json"};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const round = (n) => Math.round(n * 1e5) / 1e5;

async function get(url, {json = true, tries = 4} = {}) {
  for (let i = 1; ; i++) {
    try {
      const r = await fetch(url, {headers: UA, signal: AbortSignal.timeout(30_000)});
      if (r.status === 429 || r.status >= 500) throw new Error(`${r.status}`);
      if (!r.ok) throw Object.assign(new Error(`${r.status}`), {fatal: true});
      return json ? await r.json() : await r.text();
    } catch (e) {
      if (e.fatal || i >= tries) throw new Error(`${url.slice(0, 90)} → ${e.message}`);
      await sleep(12_000 * i); // data.gov.sg anonymous limit is a few calls per 10 s
    }
  }
}
async function dataset(id, json = true) {
  const poll = await get(`${DS}${id}/poll-download`);
  if (poll.code !== 0 || !poll.data?.url) throw new Error(`dataset ${id}: ${JSON.stringify(poll).slice(0, 120)}`);
  return get(poll.data.url, {json});
}
/** data.gov.sg KML-derived GeoJSON keeps fields in an HTML table in Description. */
const kmlProps = (p) => p.Description ? Object.fromEntries([...p.Description.matchAll(/<th>(.*?)<\/th>\s*<td>(.*?)<\/td>/g)].map((m) => [m[1], m[2].trim()])) : p;
const pt = (f) => ({lat: round(f.geometry.coordinates[1]), lng: round(f.geometry.coordinates[0])});
const title = (s) => s.toLowerCase().replace(/\b([a-z])/g, (c) => c.toUpperCase()).replace(/\bMrt\b/g, "MRT").replace(/\bLrt\b/g, "LRT");
const addr = (p) => [p.ADDRESSBLOCKHOUSENUMBER, p.ADDRESSSTREETNAME].filter((x) => x && x !== "None").join(" ") + (p.ADDRESSPOSTALCODE ? `, Singapore ${p.ADDRESSPOSTALCODE}` : "");

function parseCSV(text) {
  const rows = []; let row = [], f = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true;
    else if (c === ",") { row.push(f); f = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; row.push(f); rows.push(row); row = []; f = ""; }
    else f += c;
  }
  if (f.length || row.length) { row.push(f); rows.push(row); }
  return rows.filter((r) => r.length > 1);
}
const dmy = (v) => { const m = /^\s*(\d{1,2})\/(\d{1,2})\/(\d{4})\s*$/.exec(v || ""); return m ? `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}` : null; };
const hawkerName = (n) => { const m = /^.+?\(([^()]+)\)\s*$/.exec(n.trim()); return m ? m[1].trim() : n.trim(); };

const SOURCES = {
  // ---- daily ----
  forecast: {daily: true, min: 20, async run() {
    const d = (await get(`${RT}two-hr-forecast`)).data;
    const item = d.items[0], by = new Map(item.forecasts.map((f) => [f.area, f.forecast]));
    return {period: item.valid_period?.text || "", start: item.valid_period?.start || "", issued: item.update_timestamp || item.timestamp || "",
      areas: d.area_metadata.map((a) => ({name: a.name, lat: a.label_location.latitude, lng: a.label_location.longitude, forecast: by.get(a.name) || ""})).filter((a) => a.forecast)};
  }, count: (x) => x.areas.length},
  outlook: {daily: true, min: 3, async run() {
    const r = (await get(`${RT}twenty-four-hr-forecast`)).data.records[0];
    return {updated: r.updatedTimestamp, low: r.general.temperature.low, high: r.general.temperature.high, general: r.general.forecast.text,
      humidity: r.general.relativeHumidity, wind: r.general.wind,
      periods: r.periods.map((p) => ({start: p.timePeriod.start, end: p.timePeriod.end, regions: Object.fromEntries(Object.entries(p.regions).map(([k, v]) => [k, v.text]))}))};
  }, count: (x) => x.periods.length},
  psi: {daily: true, min: 5, async run() {
    const d = (await get(`${RT}psi`)).data, it = d.items[0];
    return {time: it.timestamp, regions: d.regionMetadata.filter((r) => r.name !== "national").map((r) => ({name: r.name, lat: r.labelLocation.latitude, lng: r.labelLocation.longitude, psi: it.readings.psi_twenty_four_hourly[r.name]}))};
  }, count: (x) => x.regions.length},
  dengue: {daily: true, min: 0, async run() {
    const g = await dataset("d_dbfabf16158d1b0e1c420627c0819168");
    if (!Array.isArray(g.features)) throw new Error("dengue: no features");
    let updated = null;
    const clusters = g.features.map((f) => {
      const rings = f.geometry.type === "Polygon" ? f.geometry.coordinates : f.geometry.coordinates.flat();
      const pts = rings.flat();
      const lng = pts.reduce((s, p) => s + p[0], 0) / pts.length, lat = pts.reduce((s, p) => s + p[1], 0) / pts.length;
      const spread = Math.max(...pts.map((p) => Math.hypot((p[0] - lng) * 111320 * Math.cos(lat * Math.PI / 180), (p[1] - lat) * 110574)));
      const s = String(f.properties.FMEL_UPD_D || "");
      if (s.length >= 8) { const iso = `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`; if (!updated || iso > updated) updated = iso; }
      return {locality: String(f.properties.LOCALITY || "").trim(), cases: +f.properties.CASE_SIZE || 0, lat: round(lat), lng: round(lng), spread: Math.round(spread)};
    });
    return {updated, clusters};
  }, count: (x) => x.clusters.length},
  hawkers: {daily: true, min: 80, async run() {
    const rows = parseCSV(await dataset("d_bda4baa634dd1cc7a6c7cad5f19e2d68", false));
    const h = rows[0], c = (n) => h.indexOf(n);
    return {centres: rows.slice(1).flatMap((r) => {
      const lat = +r[c("latitude_hc")], lng = +r[c("longitude_hc")];
      if (!r[c("name")] || !lat || !lng) return [];
      const closures = [];
      for (const q of [1, 2, 3, 4]) { const f = dmy(r[c(`q${q}_cleaningstartdate`)]), t = dmy(r[c(`q${q}_cleaningenddate`)]) || f; if (f && t) closures.push({from: f, to: t, reason: "cleaning"}); }
      const wf = dmy(r[c("other_works_startdate")]), wt = dmy(r[c("other_works_enddate")]) || wf;
      if (wf && wt) closures.push({from: wf, to: wt, reason: "works", note: (r[c("remarks_other_works")] || "").replace(/^nil$/i, "")});
      return [{name: hawkerName(r[c("name")]), fullName: r[c("name")].trim(), lat: round(lat), lng: round(lng), address: (r[c("address_myenv")] || "").trim(),
        food: +r[c("no_of_food_stalls")] || 0, market: +r[c("no_of_market_stalls")] || 0, status: (r[c("status")] || "").trim(), closures}];
    })};
  }, count: (x) => x.centres.length},
  // ---- evergreen (change a few times a year) ----
  mrt: {min: 150, async run() {
    const g = await dataset("d_b39d3a0871985372d7e1637193335da5");
    const by = new Map();
    for (const f of g.features) {
      const raw = String(f.properties.STATION_NA || "").trim(), kind = /LRT STATION$/i.test(raw) ? "LRT" : "MRT";
      const n = title(raw.replace(/ (MRT|LRT) STATION$/i, "")).replace(/^One-north$/i, "one-north").replace(/Harbourfront/i, "HarbourFront");
      if (!n) continue;
      const k = `${n}|${kind}`;
      (by.get(k) || by.set(k, []).get(k)).push(pt(f));
    }
    return {stations: [...by].map(([k, ps]) => ({name: k.split("|")[0], kind: k.split("|")[1], lat: round(ps.reduce((s, p) => s + p.lat, 0) / ps.length), lng: round(ps.reduce((s, p) => s + p.lng, 0) / ps.length), exits: ps.length}))};
  }, count: (x) => x.stations.length},
  cc: {min: 80, async run() {
    const g = await dataset("d_f706de1427279e61fe41e89e24d440fa");
    return {places: g.features.map((f) => { const p = kmlProps(f.properties); return {name: String(p.NAME || "").replace(/\s*\(U\/C\)\s*$/, " (under construction)"), kind: p.DESCRIPTION, address: addr(p), url: p.HYPERLINK || "", ...pt(f)}; }).filter((p) => p.name && p.kind === "CC")};
  }, count: (x) => x.places.length},
  libraries: {min: 20, async run() {
    const g = await dataset("d_27b8dae65d9ca1539e14d09578b17cbf");
    return {places: g.features.map((f) => { const p = kmlProps(f.properties); return {name: p.NAME, address: [p.ADDRESSBUILDINGNAME, addr(p)].filter(Boolean).join(", "), ...pt(f)}; }).filter((p) => p.name)};
  }, count: (x) => x.places.length},
  sport: {min: 20, async run() {
    const g = await dataset("d_9b87bab59d036a60fad2a91530e10773");
    return {places: g.features.map((f) => { const p = f.properties; return {name: String(p.VENUE || "").trim(), address: [p.ADDRESSBLOCKHOUSENUMBER, p.ADDRESSSTREETNAME].filter(Boolean).join(" ") + (p.POSTAL_CODE ? `, Singapore ${p.POSTAL_CODE}` : ""), ...pt(f)}; }).filter((p) => p.name)};
  }, count: (x) => x.places.length},
};

const only = process.argv[2] === "daily" ? Object.keys(SOURCES).filter((k) => SOURCES[k].daily) : Object.keys(SOURCES);
fs.mkdirSync(CACHE, {recursive: true});
let ok = 0, failed = [];
for (const key of only) {
  const s = SOURCES[key];
  try {
    const data = await s.run();
    const n = s.count(data);
    if (!(n >= s.min)) throw new Error(`only ${n} records (expected ≥ ${s.min})`);
    fs.writeFileSync(path.join(CACHE, `${key}.json`), JSON.stringify({fetched_at: new Date().toISOString(), data}) + "\n");
    console.log(`ok   ${key}: ${n}`); ok++;
  } catch (e) {
    failed.push(key); console.warn(`FAIL ${key}: ${String(e.message || e).slice(0, 200)} (keeping previous cache)`);
  }
  await sleep(6_000);
}
console.log(`${ok} fetched, ${failed.length} kept from cache${failed.length ? `: ${failed.join(", ")}` : ""}`);
