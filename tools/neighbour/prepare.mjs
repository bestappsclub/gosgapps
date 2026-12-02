// One-off (re-run when towns, anchors or bus stops change): builds tools/neighbour/towns.json and holidays.json
// from the GoSG Neighbour backend sources (read only) and the GoSG Bus SEO cache. Run on the Mac, not in CI:
//   node tools/neighbour/prepare.mjs
// Inputs (override with env): NEIGHBOUR_SRC=…/nextdoorClone/backend, BUS_CACHE=…/marketing/seo/cache/bus.json
import fs from "node:fs";
import path from "node:path";

const HERE = path.dirname(new URL(import.meta.url).pathname);
const SRC = process.env.NEIGHBOUR_SRC || "/Users/iz/dev/ExploreMeApp/nextdoorClone/backend";
const BUS = process.env.BUS_CACHE || "/Users/iz/dev/ExploreMeApp/marketing/seo/cache/bus.json";
const read = (p) => fs.readFileSync(path.join(SRC, p), "utf8");

// Towns: names from migrations 0002/0007, centre + radius from 0003/0007 (the same values the app's brief uses).
const towns = new Map();
for (const f of ["migrations/0002_seed_communities.sql", "migrations/0007_all_hdb_towns.sql", "migrations/0003_neighbourhoods.sql"]) {
  const sql = read(f);
  for (const m of sql.matchAll(/\('c[0-9a-f-]+', '([a-z-]+)', 'town', '([^']+)', '([^']+)'\)/g)) towns.set(m[1], {slug: m[1], name: m[2], zh: m[3]});
  for (const m of sql.matchAll(/center_lat = ([\d.]+), center_lng = ([\d.]+), radius_m = (\d+) WHERE slug = '([a-z-]+)'/g)) {
    Object.assign(towns.get(m[4]) ?? {}, {lat: +m[1], lng: +m[2], radius: +m[3]});
  }
}
// MRT/LRT lines per town (today.ts TOWN_LINES).
const today = read("src/today.ts");
const linesSrc = /TOWN_LINES[^=]*=\s*(\{[\s\S]*?\n\});/.exec(today)[1];
const LINES = Function(`return ${linesSrc}`)();
// OSM anchors (townAnchors.ts): only the polyclinic is used, as "nearest polyclinic"; ODbL.
const anchorsSrc = read("src/townAnchors.ts");
const ANCHORS = Function(`return ${/TOWN_ANCHORS[^=]*=\s*(\{[\s\S]*?\n\});/.exec(anchorsSrc)[1]}`)();
const OSM_DATE = /ANCHORS_OSM_DATE = "([^"]+)"/.exec(anchorsSrc)[1];

const metres = (a, b) => {
  const R = 6371000, r = Math.PI / 180;
  const x = (b.lng - a.lng) * r * Math.cos(((a.lat + b.lat) / 2) * r), y = (b.lat - a.lat) * r;
  return Math.round(Math.hypot(x, y) * R);
};

// Bus: interchanges/terminals and stops at MRT/LRT stations inside the town radius, with the number of services.
const bus = JSON.parse(fs.readFileSync(BUS, "utf8"));
const svcCount = (code) => new Set((bus.hours[code] || []).map((r) => r.split("|")[0])).size;
const stops = bus.stops.map(([code, name, road, lat, lng]) => ({code, name, road, lat, lng}));

const out = [];
for (const t of towns.values()) {
  if (!t.lat) throw new Error(`no centre for ${t.slug}`);
  const inside = stops.filter((s) => metres(t, s) <= t.radius);
  const pick = inside.filter((s) => /\b(Int|Ter|Stn|Interchange|Terminal)\b/i.test(s.name) && !/(Fire|Sub|Police|Petrol|Power)[ -]?Stn/i.test(s.name))
    .map((s) => ({code: s.code, name: s.name, road: s.road, services: svcCount(s.code), d: metres(t, s)}))
    .sort((a, b) => /\b(Int|Ter)\b/.test(b.name) - /\b(Int|Ter)\b/.test(a.name) || a.d - b.d)
    .slice(0, 10);
  const poly = ANCHORS[t.slug]?.polyclinic;
  out.push({
    slug: t.slug, name: t.name, zh: t.zh, lat: t.lat, lng: t.lng, radius: t.radius,
    lines: LINES[t.slug] || [],
    polyclinic: poly ? {name: poly.name, lat: poly.lat, lng: poly.lng, d: metres(t, poly)} : null,
    busStops: pick.map(({d, ...s}) => s),
    busStopCount: inside.length,
  });
}
for (const t of out) {
  t.nearby = out.filter((o) => o !== t).map((o) => ({slug: o.slug, d: metres(t, o)})).sort((a, b) => a.d - b.d).slice(0, 5).map((o) => o.slug);
}
out.sort((a, b) => a.name.localeCompare(b.name));
fs.writeFileSync(path.join(HERE, "towns.json"), JSON.stringify({osmDate: OSM_DATE, busUpdated: bus.updated, towns: out}, null, 1) + "\n");

// Holidays (holidays.ts): MOM public holidays + MOE school vacations, shared with GoSG Holiday.
const hol = read("src/holidays.ts");
const arr = (name) => Function(`return ${new RegExp(`${name}[^=]*=\\s*(\\[[\\s\\S]*?\\n\\]);`).exec(hol)[1]}`)();
fs.writeFileSync(path.join(HERE, "holidays.json"), JSON.stringify({
  checked: /HOLIDAYS_CHECKED = "([^"]+)"/.exec(hol)[1], publicHolidays: arr("PUBLIC_HOLIDAYS"), schoolBreaks: arr("SCHOOL_BREAKS"),
}, null, 1) + "\n");
console.log(`towns.json: ${out.length} towns; holidays.json written`);
for (const t of out) console.log(t.slug.padEnd(16), t.radius, t.lines.join(","), "| stops:", t.busStops.map((s) => s.name).join("; ").slice(0, 110));
