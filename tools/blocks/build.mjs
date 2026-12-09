// Builds one static page per HDB block at /map/b/<postal>/, plus /map/b/ (towns), /map/b/<town>/ (streets → blocks)
// and /map/b/<town>/<street>/ (block table), and sitemap-blocks-*.xml. No dependencies, no network.
// Inputs: tools/blocks/data/static.json (prepare.mjs), tools/blocks/data/resale.json (fetch.mjs), bus/data/stops.json.
// Usage: node tools/blocks/build.mjs [--only=560406,560407]   (--only writes just those block pages, for checks)
import { readFileSync, writeFileSync, mkdirSync, rmSync, existsSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { streetKey } from "./lib.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "../..");
const SITE = "https://gosgapps.com";
const APP = "https://apps.apple.com/sg/app/id6840488990?pt=127920570&ct=";
const ONLY = (process.argv.find((a) => a.startsWith("--only=")) || "").slice(7).split(",").filter(Boolean);

const st = JSON.parse(readFileSync(join(HERE, "data/static.json"), "utf8"));
const rs = JSON.parse(readFileSync(join(HERE, "data/resale.json"), "utf8"));
const stops = JSON.parse(readFileSync(join(ROOT, "bus/data/stops.json"), "utf8")).stops;
const stopPages = new Set(existsSync(join(ROOT, "bus/stop")) ? readdirSync(join(ROOT, "bus/stop")) : []);
const townPages = new Set(existsSync(join(ROOT, "neighbour/town")) ? readdirSync(join(ROOT, "neighbour/town")) : []);
if (st.blocks.length < 12000 || Object.keys(rs.lease).length < 8000) throw new Error("input data looks incomplete; not building");

// ---------------------------------------------------------------- helpers
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const slug = (s) => s.toLowerCase().replace(/[''’.]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const money = (n) => "S$" + Math.round(n).toLocaleString("en-US");
const km = (m) => (m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1)} km`);
const walk = (m) => Math.max(1, Math.round((m * 1.3) / 80)); // straight line × 1.3 for paths, 80 m a minute
const toR = Math.PI / 180;
const dist = (a, b, c, d) => { const x = (d - b) * toR * Math.cos(((a + c) / 2) * toR), y = (c - a) * toR; return Math.sqrt(x * x + y * y) * 6371000; };
const median = (a) => { const s = [...a].sort((x, y) => x - y), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const ymLabel = (ym) => { const [y, m] = ym.split("-").map(Number); return `${MON[m - 1]} ${y}`; };
const miLabel = (mi) => `${MON[mi % 12]} ${Math.floor(mi / 12)}`;
const natural = (a, b) => (parseInt(a, 10) - parseInt(b, 10)) || a.localeCompare(b);
const clip = (s, n) => (s.length <= n ? s : s.slice(0, s.lastIndexOf(" ", n - 1)).replace(/[,;:·–-]\s*$/, "") + "…");
const minify = (h) => h.replace(/\n\s*/g, "").replace(/>\s+</g, "><");

// "ANG MO KIO AVE 10" → "Ang Mo Kio Ave 10" (H1/title form, as people type it); full names come from the app data.
const SHORT = { AVE: "Ave", ST: "St", RD: "Rd", DR: "Dr", CRES: "Cres", CL: "Cl", CTRL: "Central", NTH: "North", STH: "South", JLN: "Jalan",
  BT: "Bukit", KG: "Kampong", LOR: "Lorong", TG: "Tanjong", PL: "Place", TER: "Terrace", UPP: "Upper", "C'WEALTH": "Commonwealth",
  GDNS: "Gardens", HTS: "Heights", PK: "Park", MKT: "Market", CIR: "Circle", SQ: "Square", CTR: "Centre" };
const shortStreet = (s) => s.split(/\s+/).map((w, i, all) => {
  if (w === "ST." || (w === "ST" && i === 0 && all.length > 1)) return "St.";
  if (SHORT[w]) return SHORT[w];
  return w.charAt(0) + w.slice(1).toLowerCase();
}).join(" ").replace(/\bMc([a-z])/g, (_, c) => "Mc" + c.toUpperCase());
const sname = (s) => s.replace(/\bChij\b/g, "CHIJ").replace(/(?<=\S )(Of|The|And)\b/g, (w) => w.toLowerCase());
const cap = (s) => s.toLowerCase().replace(/(^|[\s(/-])([a-z])/g, (_, p, c) => p + c.toUpperCase());

// Spatial grid (~1.1 km cells) for "nearest X".
function grid(items, lat = 1, lon = 2) {
  const g = new Map();
  for (const it of items) { const k = `${Math.floor(it[lat] * 90)}|${Math.floor(it[lon] * 90)}`; (g.get(k) || g.set(k, []).get(k)).push(it); }
  return (la, lo, radius) => {
    const r = Math.ceil(radius / 1230) , ci = Math.floor(la * 90), cj = Math.floor(lo * 90), out = [];
    for (let i = ci - r; i <= ci + r; i++) for (let j = cj - r; j <= cj + r; j++) for (const it of g.get(`${i}|${j}`) || []) {
      const d = dist(la, lo, it[lat], it[lon]); if (d <= radius) out.push([d, it]);
    }
    return out.sort((a, b) => a[0] - b[0]);
  };
}
const nearCarparks = grid(st.carparks, 2, 3), nearExits = grid(st.exits, 2, 3), nearSchools = grid(st.schools), nearClinics = grid(st.clinics);
const nearHawkers = grid(st.hawkers), nearParks = grid(st.parks), nearStops = grid(stops, 3, 4), nearBlocks = grid(st.blocks, 3, 4);
const nearest = (fn, la, lo, radii = [500, 1500, 4000]) => { for (const r of radii) { const x = fn(la, lo, r); if (x.length) return x; } return []; };

// ---------------------------------------------------------------- model
const now = new Date();
const asOfMI = now.getUTCFullYear() * 12 + now.getUTCMonth();
const asOf = miLabel(asOfMI);
const ROOM_NAMES = ["1-room", "2-room", "3-room", "4-room", "5-room", "Executive", "Multi-gen", "Studio", "1-room rental", "2-room rental", "3-room rental", "Other rental"];
const USES = [[1, "homes"], [2, "shops or offices"], [4, "a market or hawker centre"], [8, "a multi-storey car park"], [16, "a precinct pavilion"]];
const towns = st.towns.map((name) => ({ name, slug: slug(name.replace("/", " ")), streets: new Map() }));

const blocks = st.blocks.map((b) => {
  const [blk, full, postal, lat, lon, year, storeys, units, flags, ti, rooms, hdb, ls, le] = b;
  const key = blk.toLowerCase() + "|" + streetKey(hdb);
  const lease = rs.lease[key] || (le ? [ls, le] : null);
  const street = shortStreet(hdb);
  const town = towns[ti];
  const o = { blk: blk.toUpperCase(), full, postal, lat, lon, year, storeys, units, flags, town, rooms, hdb, street, lease, sales: rs.sales[key] || [],
    url: `/map/b/${postal}/`, name: `Blk ${blk.toUpperCase()} ${street}` };
  o.res = (flags & 1) === 1;
  o.index = o.res || (flags & 4) === 4; // homes or a hawker centre: worth a search result; others are noindex
  const sk = slug(street);
  if (!town.streets.has(sk)) town.streets.set(sk, { name: street, slug: sk, blocks: [] });
  o.streetObj = town.streets.get(sk);
  o.streetObj.blocks.push(o);
  return o;
});
for (const t of towns) for (const s of t.streets.values()) s.blocks.sort((a, b) => natural(a.blk, b.blk));

function leaseInfo(o) {
  if (!o.lease) return null;
  const left = o.lease[1] - asOfMI;
  return { start: o.lease[0], end: miLabel(o.lease[1]), y: Math.floor(left / 12), m: left % 12, left };
}
const leftText = (l) => `${l.y} year${l.y === 1 ? "" : "s"}${l.m ? ` ${l.m} month${l.m === 1 ? "" : "s"}` : ""}`;
function salesSummary(o) {
  const by = new Map();
  for (const s of o.sales) (by.get(s[1]) || by.set(s[1], []).get(s[1])).push(s);
  const order = ["1-room", "2-room", "3-room", "4-room", "5-room", "Executive", "Multi-gen"];
  return [...by].sort((a, b) => order.indexOf(a[0]) - order.indexOf(b[0])).map(([t, rows]) => ({ t, n: rows.length, med: median(rows.map((r) => r[4])), sqm: median(rows.map((r) => r[3])) }));
}
const roomMix = (o) => (o.rooms ? o.rooms.map((n, i) => (n ? `${ROOM_NAMES[i]} ${n}` : "")).filter(Boolean).join(", ") : "");
const uses = (o) => USES.filter(([f]) => o.flags & f).map(([, t]) => t);

const LICENCE = `Contains information from HDB, LTA, MOE, MOH, NEA and NParks datasets (<a href="/map/b/#data">list</a>) accessed from data.gov.sg under the <a href="https://data.gov.sg/open-data-licence">Singapore Open Data Licence v1.0</a>, and LTA DataMall bus stops. Some positions © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors.`;
const DATASETS = "HDB Property Information, HDB Existing Building, HDB Carpark Information, HDB Resale Flat Prices (from Jan 2017), HDB Carpark Availability (live), LTA MRT Station Exit, MOE General Information of Schools, MOH CHAS Clinics, MOH Polyclinics, NEA Hawker Centres and NParks Parks, from data.gov.sg; LTA DataMall Bus Stops; school and some block positions from OpenStreetMap (ODbL).";
const ld = (o) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, "\\u003c")}</script>`;
const crumbsLD = (items) => ({ "@type": "BreadcrumbList", itemListElement: items.map(([name, url], i) => ({ "@type": "ListItem", position: i + 1, name, item: SITE + url })) });
const crumbsHTML = (items) => `<nav class="crumb">${items.map(([n, u], i) => (i < items.length - 1 ? `<a href="${u}">${esc(n)}</a>` : esc(n))).join(" › ")}</nav>`;

function page({ title, desc, path, body, lds, noindex, ct }) {
  if ([...title].length > 60) throw new Error(`title too long (${title.length}): ${title}`);
  if ([...desc].length > 155) throw new Error(`description too long (${desc.length}): ${desc}`);
  return minify(`<!doctype html><html lang="en-SG"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}"><link rel="canonical" href="${SITE}${path}">
${noindex ? '<meta name="robots" content="noindex,follow">' : ""}<meta name="apple-itunes-app" content="app-id=6840488990">
<meta property="og:type" content="website"><meta property="og:site_name" content="GoSG Map"><meta property="og:title" content="${esc(title)}">
<meta property="og:url" content="${SITE}${path}"><meta property="og:image" content="${SITE}/map/img/og-card.jpg">
<link rel="icon" href="/map/img/icon.jpg"><link rel="stylesheet" href="/map/b/b.css">${lds.map(ld).join("")}</head><body>
<header><div class="w"><a class="logo" href="/map/"><img src="/map/img/icon.jpg" alt="" width="28" height="28">GoSG Map</a><a class="get" href="${esc(APP + ct)}">Get the app</a></div></header>
<main class="w">${body}</main>
<footer class="w"><p><b>Not affiliated with HDB or any government agency.</b> GoSG Map is an independent app by <a href="/">Best Apps Club</a>. Open data can lag or differ from official records.</p>
<p>${LICENCE}</p><p><a href="/map/b/">All HDB blocks</a> · <a href="/map/">GoSG Map</a> · <a href="/bus/">GoSG Bus</a> · <a href="/neighbour/">GoSG Neighbour</a></p></footer>
<script src="/map/b/b.js" defer></script></body></html>`);
}

// ---------------------------------------------------------------- block page
const APPLE = `<i class="apl"></i>`; // logo drawn by b.css (mask), so it is not repeated in every page

function svgMap(o, pts) {
  // Schematic map: ~900 m × 500 m around the block, north up. Grey squares are the nearest other blocks; no tiles, no requests.
  const W = 400, H = 230, mPerPx = 2.3, cos = Math.cos(o.lat * toR);
  const xy = (la, lo) => [Math.round(W / 2 + ((lo - o.lon) * toR * cos * 6371000) / mPerPx), Math.round(H / 2 - ((la - o.lat) * toR * 6371000) / mPerPx)];
  const inside = ([x, y]) => x > 8 && x < W - 8 && y > 8 && y < H - 8;
  let sq = "", lab = "", k = "";
  for (const [, b] of nearBlocks(o.lat, o.lon, 450).slice(0, 22)) {
    if (b[2] === o.postal) continue;
    const p = xy(b[3], b[4]); if (!inside(p)) continue;
    sq += `M${p[0] - 5} ${p[1] - 5}h10v10h-10z`;
    lab += `<text x="${p[0]}" y="${p[1] + 15}">${esc(b[0].toUpperCase())}</text>`;
  }
  for (const [la, lo, label, kind] of pts) {
    const p = xy(la, lo); if (!inside(p)) continue;
    k += `<g class="k${kind}"><circle cx="${p[0]}" cy="${p[1]}" r="8"/><text x="${p[0]}" y="${p[1] + 4}">${label}</text></g>`;
  }
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Sketch map of ${esc(o.name)} and what is around it"><path class="ob" d="${sq}"/><g class="ol">${lab}<text x="${W - 14}" y="20">N ↑</text><text x="34" y="${H - 16}">200 m</text></g>${k}`
    + `<rect x="${W / 2 - 9}" y="${H / 2 - 9}" width="18" height="18" rx="3" class="me"/><text x="${W / 2}" y="${H / 2 + 26}" class="ml">${esc(o.blk)}</text><path class="sc" d="M12 ${H - 12}h${Math.round(200 / mPerPx)}"/></svg>`;
}

function blockPage(o) {
  const L = leaseInfo(o), S = salesSummary(o);
  const cps = nearCarparks(o.lat, o.lon, 500).slice(0, 4);
  const cpList = cps.length ? cps : nearest(nearCarparks, o.lat, o.lon, [1000]).slice(0, 1);
  // MRT: nearest exit per station, then up to 2 stations within 1.5 km.
  const seen = new Map();
  for (const [d, e] of nearest(nearExits, o.lat, o.lon, [1500, 4000])) if (!seen.has(e[0])) seen.set(e[0], [d, e]);
  const mrt = [...seen.values()].slice(0, 2).filter((x, i) => i === 0 || x[0] <= 1500);
  const bus = nearest(nearStops, o.lat, o.lon, [400, 1000]).slice(0, 3);
  const sch = nearSchools(o.lat, o.lon, 2000);
  const s1 = sch.filter(([d]) => d <= 1000), s2 = sch.filter(([d]) => d > 1000);
  const hawk = nearest(nearHawkers, o.lat, o.lon, [1500, 5000]).slice(0, 2);
  const cl = nearest(nearClinics, o.lat, o.lon, [800, 2000]);
  const poly = nearest(nearClinics, o.lat, o.lon, [3000, 8000]).filter(([, c]) => c[3] === 1)[0];
  const gps = cl.filter(([, c]) => c[3] === 0).slice(0, 3);
  const parks = nearest(nearParks, o.lat, o.lon, [1200, 3000]).slice(0, 2);
  const t = o.town, sObj = o.streetObj;
  const addr = `${o.blk} ${o.full}, Singapore ${o.postal}`;
  const name = o.name;

  // ---- title & description (unique: postal code is in both)
  const tails = o.res ? [" – lease, resale, parking", " – lease & resale", ""] : [" – location, parking & MRT", " – parking & MRT", ""];
  const title = tails.map((x) => `${name} (S${o.postal})${x}`).find((x) => x.length <= 60) || `Blk ${o.blk} (S${o.postal}) ${o.street}`.slice(0, 60);
  const bits = [];
  if (o.year) bits.push(`built ${o.year}`);
  if (o.storeys) bits.push(`${o.storeys} storeys`);
  if (o.units) bits.push(`${o.units} flats`);
  if (L && L.left > 0) bits.push(`lease to ${L.end.slice(-4)}`);
  const top = S.slice().sort((a, b) => b.n - a.n)[0];
  if (top) bits.push(`${top.t} median ${money(top.med)}`);
  const lead = `${o.blk} ${o.street}, Singapore ${o.postal}: `;
  const tail = o.res ? ". Parking, MRT, schools within 1 km." : ". Map, car parks, nearest MRT and bus stop.";
  let desc = lead + bits.join(", ") + tail;
  while (desc.length > 155 && bits.length) { bits.pop(); desc = lead + bits.join(", ") + tail; }
  if (desc.length > 155) desc = clip(desc, 155);

  // ---- in short
  const u = uses(o);
  let short = `${name} is an HDB block in ${t.name}`;
  if (o.year) short += `, completed in ${o.year}`;
  if (o.storeys) short += `, ${o.storeys} storeys`;
  if (o.units) short += ` with ${o.units} flats`;
  short += ".";
  if (u.length && !(u.length === 1 && u[0] === "homes")) short += ` It has ${u.join(", ").replace(/, ([^,]*)$/, " and $1")}.`;
  if (L) short += L.left > 0 ? ` Its lease runs to ${L.end}: ${leftText(L)} left as of ${asOf}.` : ` Its 99-year lease ended in ${L.end}.`;
  if (mrt[0]) short += ` Nearest MRT: ${mrt[0][1][0]} (exit ${mrt[0][1][1]}), about ${km(mrt[0][0])} away.`;
  if (S.length) short += ` ${o.sales.length} resale flat${o.sales.length === 1 ? "" : "s"} registered in the last 24 months.`;

  // ---- facts
  const facts = [["Address", `${esc(addr)} <button class="copy" data-copy="${esc(addr)}">Copy</button>`], ["Postal code", o.postal], ["Town", `<a href="/map/b/${t.slug}/">${esc(t.name)}</a>`]];
  if (o.year) facts.push(["Year completed", o.year]);
  if (o.storeys) facts.push(["Storeys", o.storeys]);
  if (o.units) facts.push(["Flats", `${o.units}${roomMix(o) ? ` (${roomMix(o)})` : ""}`]);
  if (u.length) facts.push(["Used for", cap(u.join(", ")).replace(/^./, (c) => c.toUpperCase())]);
  if (L) {
    facts.push(["Lease start", `${L.start} (99-year lease)`]);
    facts.push(["Lease ends", L.end]);
    facts.push(["Remaining lease", L.left > 0 ? `${leftText(L)} <small>as of ${asOf}</small>` : "Ended"]);
  } else facts.push(["Remaining lease", `<small>No resale since 2017, so it isn't in the public resale data. Your HDB account has the official figure.</small>`]);

  // ---- map points
  const pts = [];
  cpList.forEach(([, c]) => pts.push([c[2], c[3], "P", "p"]));
  mrt.forEach(([, e]) => pts.push([e[2], e[3], "M", "m"]));
  bus.slice(0, 2).forEach(([, b]) => pts.push([b[3], b[4], "B", "b"]));
  s1.slice(0, 3).forEach(([, s]) => pts.push([s[1], s[2], "S", "s"]));
  hawk.slice(0, 1).forEach(([, h]) => pts.push([h[1], h[2], "H", "h"]));

  const ll = `${o.lat},${o.lon}`;
  const q = encodeURIComponent(`${o.blk} ${o.full} Singapore ${o.postal}`);
  let b = crumbsHTML([["GoSG Map", "/map/"], ["HDB blocks", "/map/b/"], [t.name, `/map/b/${t.slug}/`], [sObj.name, `/map/b/${t.slug}/${sObj.slug}/`], [`Blk ${o.blk}`, o.url]]);
  b += `<h1>${esc(name)} <span class="pc">(S${o.postal})</span></h1><p class="sub">${esc(addr)}</p>`;
  b += `<p class="short">${esc(short)}</p>`;
  b += `<div class="acts"><a class="btn" href="${esc(APP + "seo-block")}">${APPLE}Open in GoSG Map</a><a class="b2" href="https://maps.apple.com/?ll=${ll}&amp;q=${encodeURIComponent("Blk " + o.blk)}">Apple Maps</a><a class="b2" href="https://www.google.com/maps/search/?api=1&amp;query=${ll}">Google Maps</a></div>`;
  b += `<div class="card map" data-ll="${ll}" data-name="${esc("Blk " + o.blk)}">${svgMap(o, pts)}<p class="leg"><i class="me"></i>Blk ${esc(o.blk)} <i class="kp"></i>Car park <i class="km"></i>MRT exit <i class="kb"></i>Bus stop <i class="ks"></i>Primary school <i class="kh"></i>Hawker <button class="mapbtn" type="button">Interactive map</button></p></div>`;

  b += `<h2>Block facts</h2><div class="card"><dl class="facts">${facts.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join("")}</dl></div>`;

  // Resale
  b += `<h2>Recent resale prices</h2>`;
  if (S.length) {
    b += `<div class="card"><table><tr><th>Flat type</th><th>Median price</th><th>Median size</th><th>Sales</th></tr>${S.map((x) => `<tr><td>${x.t}</td><td>${money(x.med)}</td><td>${Math.round(x.sqm)} m²</td><td>${x.n}</td></tr>`).join("")}</table>`;
    const rows = o.sales.slice(0, 8);
    b += `<h3>Latest registered sales</h3><table><tr><th>Month</th><th>Type</th><th>Storey</th><th>Size</th><th>Price</th></tr>${rows.map((r) => `<tr><td>${ymLabel(r[0])}</td><td>${r[1]}</td><td>${r[2]}</td><td>${r[3]} m²</td><td>${money(r[4])}</td></tr>`).join("")}</table>`;
    if (o.sales.length > rows.length) b += `<p class="note">And ${o.sales.length - rows.length} earlier sale${o.sales.length - rows.length === 1 ? "" : "s"} in the last 24 months.</p>`;
    b += `<p class="note">Registered resale transactions from ${ymLabel(o.sales[o.sales.length - 1][0])} to ${ymLabel(o.sales[0][0])} (HDB resale data on data.gov.sg, to ${ymLabel(rs.latest)}). Medians, not valuations.</p></div>`;
  } else b += `<div class="card"><p class="note">No registered resale for this block in the 24 months to ${ymLabel(rs.latest)}. See other blocks on <a href="/map/b/${t.slug}/${sObj.slug}/">${esc(sObj.name)}</a>.</p></div>`;

  // Parking
  b += `<h2>Car parks for Blk ${esc(o.blk)}</h2>`;
  if (cpList.length) {
    b += `<div class="card"><table><tr><th>Car park</th><th>Free parking</th><th>Night</th><th>Height</th><th>Free lots</th></tr>${cpList.map(([d, c]) => {
      const fp = c[7] === "NO" ? "No" : esc(c[7].replace(/ FR /, " ").toLowerCase().replace(/\bsun\b/, "Sun").replace(/\bph\b/, "PH").replace(/-/g, "–"));
      return `<tr><td><b>${esc(c[0])}</b> ${esc(cap(c[1]))}<br><small>${esc(c[4].charAt(0) + c[4].slice(1).toLowerCase())} · ${km(d)}</small></td><td>${fp}</td><td>${c[8] === "YES" ? "Yes" : "No"}</td><td>${c[10] && c[10] < 9 ? c[10].toFixed(2) + " m" : "–"}</td><td class="lots" data-cp="${esc(c[0])}">–</td></tr>`;
    }).join("")}</table><p class="note">HDB Carpark Information. Free lots are loaded live from data.gov.sg in your browser and update about every minute.</p></div>`;
  } else b += `<div class="card"><p class="note">No HDB car park within 1 km in HDB's car park list.</p></div>`;

  // Getting there
  b += `<h2>Getting there</h2><div class="card"><ul class="list">`;
  for (const [d, e] of mrt) b += `<li><b>${esc(e[0])}</b> exit ${esc(e[1])}: ${km(d)}, about ${walk(d)} min walk</li>`;
  for (const [d, s] of bus) {
    const n = `${esc(s[1])} (${s[0]})`;
    b += `<li>Bus stop ${stopPages.has(s[0]) ? `<a href="/bus/stop/${s[0]}/">${n}</a>` : n} on ${esc(s[2])}: ${km(d)}</li>`;
  }
  b += `</ul><p class="note">Straight-line distance; walking times assume paths 30% longer at 80 m a minute.</p></div>`;

  // Schools
  b += `<h2>Primary schools within 1 km and 2 km</h2><div class="card">`;
  const schoolLi = ([d, s]) => `<li>${esc(sname(s[0]))}: ${km(d)}${Math.abs(d - 1000) <= 100 || Math.abs(d - 2000) <= 100 ? ` <span class="warn">near the ${d < 1500 ? "1" : "2"} km line; check OneMap</span>` : ""}</li>`;
  b += `<h3>Within 1 km</h3>${s1.length ? `<ul class="list">${s1.map(schoolLi).join("")}</ul>` : `<p class="note">None.</p>`}`;
  b += `<h3>1 to 2 km</h3>${s2.length ? `<ul class="list">${s2.map(schoolLi).join("")}</ul>` : `<p class="note">None.</p>`}`;
  b += `<p class="note">Measured in a straight line from the middle of the block to the school. For Primary 1 registration MOE uses SLA's official home-to-school distance, which can differ; check the address on <a href="https://www.onemap.gov.sg/">OneMap</a>.</p></div>`;

  // Nearby
  b += `<h2>Nearby</h2><div class="card"><ul class="list">`;
  for (const [d, h] of hawk) b += `<li>Hawker centre: <b>${esc(h[0])}</b>, ${km(d)}${townPages.has(t.slug) ? ` · <a href="/neighbour/town/${t.slug}/">cleaning closures in ${esc(t.name)}</a>` : ""}</li>`;
  if (poly) b += `<li>Polyclinic: ${esc(poly[1][0])}, ${km(poly[0])}</li>`;
  if (gps.length) b += `<li>CHAS clinics: ${gps.map(([d, c]) => `${esc(c[0])} (${km(d)})`).join(", ")}</li>`;
  for (const [d, p] of parks) b += `<li>Park: ${esc(p[0])}, ${km(d)}</li>`;
  b += `</ul></div>`;

  // Same street
  const sb = sObj.blocks, i = sb.indexOf(o);
  const around = sb.filter((x) => x !== o).sort((a, c) => Math.abs(sb.indexOf(a) - i) - Math.abs(sb.indexOf(c) - i)).slice(0, 10).sort((a, c) => natural(a.blk, c.blk));
  if (around.length) {
    b += `<h2>Other blocks on ${esc(sObj.name)}</h2><p class="chips">${around.map((x) => `<a href="${x.url}">${esc(x.blk)}</a>`).join("")}</p>`;
    if (sb.length > around.length + 1) b += `<p><a href="/map/b/${t.slug}/${sObj.slug}/">All ${sb.length} blocks on ${esc(sObj.name)}</a> · <a href="/map/b/${t.slug}/">All blocks in ${esc(t.name)}</a></p>`;
    else b += `<p><a href="/map/b/${t.slug}/">All blocks in ${esc(t.name)}</a></p>`;
  }

  // App CTA
  b += `<div class="card cta"><b>Going to Blk ${esc(o.blk)}? GoSG Map finds it for you.</b><p>Every block number printed on the map, the car park to use, live free lots and a drop-off pin to send to a Grab driver or delivery rider. Works offline. Free for iPhone and iPad.</p><a class="btn" href="${esc(APP + "seo-block-cta")}">${APPLE}Download on the App Store</a></div>`;

  // FAQ
  const faq = [];
  faq.push([`What is the remaining lease of ${name}?`, L ? (L.left > 0 ? `The 99-year lease started in ${L.start} and ends in ${L.end}, so about ${leftText(L)} are left as of ${asOf}. This comes from the remaining lease recorded in HDB's registered resale transactions; the official figure for a flat is in the owner's HDB account.` : `The 99-year lease ended in ${L.end}.`) : `It isn't in the public resale data because no flat in this block has been resold since 2017. The official figure is in the owner's HDB account.`]);
  if (mrt[0]) faq.push([`What is the nearest MRT station to ${name}?`, `${mrt[0][1][0]}, exit ${mrt[0][1][1]}, about ${km(mrt[0][0])} in a straight line (around ${walk(mrt[0][0])} minutes on foot).${mrt[1] ? ` ${mrt[1][1][0]} is ${km(mrt[1][0])} away.` : ""}`]);
  faq.push([`Which primary schools are within 1 km of ${name}?`, s1.length ? `${s1.map(([d, s]) => `${sname(s[0])} (${km(d)})`).join(", ")}, measured in a straight line. MOE uses SLA's home-to-school distance for P1 registration, so check on OneMap.` : `None in a straight line. Within 2 km: ${s2.slice(0, 5).map(([d, s]) => `${sname(s[0])} (${km(d)})`).join(", ") || "none"}. MOE uses SLA's distance for P1 registration, so check on OneMap.`]);
  faq.push([`What is the recent resale price at ${name}?`, S.length ? `In the 24 months to ${ymLabel(rs.latest)}: ${S.map((x) => `${x.t} median ${money(x.med)} (${x.n} sale${x.n === 1 ? "" : "s"})`).join("; ")}. From HDB's registered resale transactions on data.gov.sg.` : `No flat in this block was resold in the 24 months to ${ymLabel(rs.latest)}.`]);
  b += `<h2>Questions</h2>${faq.map(([qq, a]) => `<details><summary>${esc(qq)}</summary><p>${esc(a)}</p></details>`).join("")}`;
  b += `<p class="upd">Resale data to ${ymLabel(rs.latest)} · lease as of ${asOf} · block data ${st.appDataBuilt} · page built ${now.toISOString().slice(0, 10)}</p>`;

  const place = { "@type": o.res ? "ApartmentComplex" : "Place", "@id": SITE + o.url + "#place", name, url: SITE + o.url,
    address: { "@type": "PostalAddress", streetAddress: `${o.blk} ${o.full}`, postalCode: o.postal, addressLocality: "Singapore", addressCountry: "SG" },
    geo: { "@type": "GeoCoordinates", latitude: o.lat, longitude: o.lon }, containedInPlace: { "@type": "Place", name: `${t.name}, Singapore` } };
  if (o.res && o.units) place.numberOfAccommodationUnits = o.units;
  const lds = [{ "@context": "https://schema.org", "@graph": [place,
    crumbsLD([["GoSG Map", "/map/"], ["HDB blocks", "/map/b/"], [t.name, `/map/b/${t.slug}/`], [sObj.name, `/map/b/${t.slug}/${sObj.slug}/`], [`Blk ${o.blk}`, o.url]]),
    { "@type": "FAQPage", mainEntity: faq.map(([qq, a]) => ({ "@type": "Question", name: qq, acceptedAnswer: { "@type": "Answer", text: a } })) }] }];
  return page({ title, desc, path: o.url, body: b, lds, noindex: !o.index, ct: "seo-block-nav" });
}

// ---------------------------------------------------------------- index pages
const SEARCH = `<form class="find" action="/map/b/" data-find><label for="pc">Postal code</label><input id="pc" name="pc" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" placeholder="e.g. 560406" required><button>Go</button><span class="err" hidden>No HDB block with that postal code.</span></form>`;

function rootPage() {
  const list = towns.filter((t) => t.streets.size).map((t) => {
    const n = [...t.streets.values()].reduce((a, s) => a + s.blocks.length, 0);
    return `<li><a href="/map/b/${t.slug}/">${esc(t.name)}</a> <small>${n.toLocaleString("en-US")} blocks</small></li>`;
  }).join("");
  const total = blocks.length.toLocaleString("en-US");
  const body = crumbsHTML([["GoSG Map", "/map/"], ["HDB blocks", "/map/b/"]]) + `<h1>Every HDB block in Singapore</h1>
<p class="short">Look up any of Singapore's ${total} HDB blocks by postal code or browse by town and street. Each block page shows the year it was completed, storeys and flats, remaining lease, recent resale prices, the car parks that serve it with live free lots, the nearest MRT exit and bus stop, and primary schools within 1 km and 2 km. From official open data on data.gov.sg.</p>
${SEARCH}<h2>HDB towns</h2><ul class="cols">${list}</ul><h2 id="data">Where the data comes from</h2><p class="note">${DATASETS} Resale prices are HDB's registered resale transactions (to ${ymLabel(rs.latest)}), refreshed monthly; the remaining lease is worked out from the remaining lease recorded in those transactions. Primary school distances are straight-line; MOE uses SLA's home-to-school distance for P1 registration. Lift lobbies and letter boxes are not in any public data.</p>
<div class="card cta"><b>Find the block, not the one next to it</b><p>GoSG Map prints every block number on the map, shows the car park to use and makes a drop-off pin to send. Free for iPhone and iPad.</p><a class="btn" href="${esc(APP + "seo-block-index")}">${APPLE}Download on the App Store</a></div>`;
  const ldb = [{ "@context": "https://schema.org", ...crumbsLD([["GoSG Map", "/map/"], ["HDB blocks", "/map/b/"]]) }];
  return page({ title: "HDB blocks in Singapore by postal code, town & street", desc: `All ${total} HDB blocks in Singapore: remaining lease, resale prices, car parks with live lots, nearest MRT and schools within 1 km. Search by postal code.`, path: "/map/b/", body, lds: ldb, ct: "seo-block-index" });
}

function townPage(t) {
  const streets = [...t.streets.values()].sort((a, b) => a.name.localeCompare(b.name));
  const n = streets.reduce((a, s) => a + s.blocks.length, 0);
  const body = crumbsHTML([["GoSG Map", "/map/"], ["HDB blocks", "/map/b/"], [t.name, `/map/b/${t.slug}/`]]) + `<h1>HDB blocks in ${esc(t.name)}</h1>
<p class="short">${n.toLocaleString("en-US")} HDB blocks on ${streets.length} streets in ${esc(t.name)}. Pick a block for its postal code, remaining lease, recent resale prices, car parks, nearest MRT and primary schools within 1 km.${townPages.has(t.slug) ? ` For today's weather, hawker closures and MRT status, see <a href="/neighbour/town/${t.slug}/">${esc(t.name)} today</a>.` : ""}</p>
${SEARCH}${streets.map((s) => `<h2 id="${s.slug}"><a href="/map/b/${t.slug}/${s.slug}/">${esc(s.name)}</a> <small>${s.blocks.length}</small></h2><p class="chips">${s.blocks.map((x) => `<a href="${x.url}">${esc(x.blk)}</a>`).join("")}</p>`).join("")}`;
  const title = [`HDB blocks in ${t.name} – postal codes, lease, resale`, `HDB blocks in ${t.name} by street`].find((x) => x.length <= 60);
  return page({ title, desc: clip(`All ${n} HDB blocks in ${t.name} by street: postal code, remaining lease, resale prices, car parks, nearest MRT and schools.`, 155), path: `/map/b/${t.slug}/`, body,
    lds: [{ "@context": "https://schema.org", ...crumbsLD([["GoSG Map", "/map/"], ["HDB blocks", "/map/b/"], [t.name, `/map/b/${t.slug}/`]]) }], ct: "seo-block-town" });
}

function streetPage(t, s) {
  const rows = s.blocks.map((o) => {
    const L = leaseInfo(o), S = salesSummary(o);
    const top = S.slice().sort((a, b) => b.n - a.n)[0];
    return `<tr><td><a href="${o.url}">Blk ${esc(o.blk)}</a></td><td>${o.postal}</td><td>${o.year || "–"}</td><td>${o.storeys || "–"}</td><td>${o.units || "–"}</td><td>${L ? L.end.slice(-4) : "–"}</td><td>${top ? `${top.t} ${money(top.med)}` : "–"}</td></tr>`;
  }).join("");
  const p = `/map/b/${t.slug}/${s.slug}/`;
  const body = crumbsHTML([["GoSG Map", "/map/"], ["HDB blocks", "/map/b/"], [t.name, `/map/b/${t.slug}/`], [s.name, p]]) + `<h1>HDB blocks on ${esc(s.name)}</h1>
<p class="short">${s.blocks.length} HDB block${s.blocks.length === 1 ? "" : "s"} on ${esc(s.name)}, ${esc(t.name)}, with postal codes, year completed, storeys, flats, the year the lease ends and the median resale price of the most traded flat type in the last 24 months.</p>
<div class="card"><table><tr><th>Block</th><th>Postal</th><th>Built</th><th>Storeys</th><th>Flats</th><th>Lease ends</th><th>Median resale</th></tr>${rows}</table><p class="note">Resale: HDB registered transactions to ${ymLabel(rs.latest)}. Lease end from the remaining lease in those records.</p></div>
<p><a href="/map/b/${t.slug}/">All blocks in ${esc(t.name)}</a></p>`;
  const title = [`${s.name} HDB blocks – postal codes, lease, resale`, `${s.name} HDB blocks & postal codes`, `${s.name} HDB blocks`].find((x) => x.length <= 60) || clip(s.name, 60);
  const desc = clip(`HDB blocks on ${s.name}, ${t.name}: ${s.blocks.slice(0, 6).map((o) => o.blk).join(", ")}${s.blocks.length > 6 ? " and more" : ""}. Postal codes, year built, lease end and recent resale prices.`, 155);
  return { html: page({ title, desc, path: p, body, lds: [{ "@context": "https://schema.org", ...crumbsLD([["GoSG Map", "/map/"], ["HDB blocks", "/map/b/"], [t.name, `/map/b/${t.slug}/`], [s.name, p]]) }], ct: "seo-block-street", noindex: !s.blocks.some((o) => o.index) }), path: p, index: s.blocks.some((o) => o.index) };
}

// ---------------------------------------------------------------- write
const OUT = join(ROOT, "map/b");
const write = (p, html) => { const d = join(ROOT, p); mkdirSync(d, { recursive: true }); writeFileSync(join(d, "index.html"), html); };
if (ONLY.length) {
  for (const o of blocks.filter((x) => ONLY.includes(x.postal))) { write(o.url, blockPage(o)); console.log("wrote", o.url); }
  process.exit(0);
}
// Build everything in memory first, so a crash writes nothing.
const pages = [];
pages.push(["/map/b/", rootPage(), true]);
for (const t of towns) if (t.streets.size) {
  pages.push([`/map/b/${t.slug}/`, townPage(t), true]);
  for (const s of t.streets.values()) { const x = streetPage(t, s); pages.push([x.path, x.html, x.index]); }
}
for (const o of blocks) pages.push([o.url, blockPage(o), o.index]);
const small = pages.filter(([, h]) => h.length < 3000);
if (small.length) throw new Error(`${small.length} pages under 3 KB, e.g. ${small[0][0]}; not writing`);
const urls = new Set(pages.map(([p]) => p));
if (urls.size !== pages.length) throw new Error("duplicate page paths");

// Keep the shared assets (b.css, b.js) and replace every generated directory.
for (const e of existsSync(OUT) ? readdirSync(OUT, { withFileTypes: true }) : []) if (e.isDirectory()) rmSync(join(OUT, e.name), { recursive: true });
let bytes = 0;
for (const [p, h] of pages) { write(p, h); bytes += h.length; }

// Sitemaps: indexable pages only, 10,000 URLs per file (limit is 50,000). lastmod = data month, not build time.
for (const f of readdirSync(ROOT)) if (/^sitemap-blocks-\d+\.xml$/.test(f)) rmSync(join(ROOT, f));
const lastmod = `${rs.latest}-01` > now.toISOString().slice(0, 10) ? now.toISOString().slice(0, 10) : `${rs.latest}-01`;
const idx = pages.filter(([, , i]) => i).map(([p]) => p);
const files = [];
for (let i = 0; i < idx.length; i += 10000) {
  const f = `sitemap-blocks-${files.length + 1}.xml`;
  files.push(f);
  writeFileSync(join(ROOT, f), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${idx.slice(i, i + 10000).map((p) => `<url><loc>${SITE}${p}</loc><lastmod>${lastmod}</lastmod></url>`).join("\n")}\n</urlset>\n`);
}
console.log(`wrote ${pages.length} pages (${blocks.length} blocks, ${idx.length} indexable), ${(bytes / 1048576).toFixed(1)} MB, avg ${(bytes / pages.length / 1024).toFixed(1)} KB; sitemaps ${files.join(", ")}; resale to ${rs.latest}, lease as of ${asOf}`);

// HDB insights page (/hdbinsights/) from the same data, then AdSense in every page (pub-4700173493911987)
import("node:child_process").then((cp) => cp.execFileSync("node", [new URL("./insights.mjs", import.meta.url).pathname], { stdio: "inherit" }) && 0 || cp.execFileSync("python3", [new URL("../adsense.py", import.meta.url).pathname], { stdio: "inherit" }));
