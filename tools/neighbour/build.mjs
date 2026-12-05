// Builds the GoSG Neighbour pages on gosgapps.com:
//   /neighbour/                    landing page for the app + all 27 towns with today's one-line brief
//   /neighbour/town/<slug>/        "<Town> today": daily brief (NEA weather, PSI, dengue, hawker closures, holidays)
//                                  + evergreen info (MRT/LRT, hawker centres, CCs, libraries, sport centres, buses)
//   /sitemap-neighbour.xml
// Inputs: tools/neighbour/{config,towns,holidays}.json and cache/*.json (fetch.mjs). No network, no dependencies.
// Run by .github/workflows/neighbour-daily.yml every morning; locally: node tools/neighbour/fetch.mjs && node tools/neighbour/build.mjs
// It refuses to write anything if the evergreen data or the town list is missing, so a bad run never publishes
// an empty page (the previous pages stay up).
import fs from "node:fs";
import path from "node:path";

const HERE = path.dirname(new URL(import.meta.url).pathname);
const ROOT = path.resolve(HERE, "../..");
const SITE = "https://gosgapps.com";
const GA = "G-153BDPCC9N";
const load = (f) => JSON.parse(fs.readFileSync(path.join(HERE, f), "utf8"));
const CONFIG = load("config.json");
const {towns: TOWNS, osmDate: OSM_DATE} = load("towns.json");
const HOL = load("holidays.json");
const cache = (k) => { try { return load(`cache/${k}.json`); } catch { return null; } };
const C = Object.fromEntries(["forecast", "outlook", "psi", "dengue", "hawkers", "mrt", "cc", "libraries", "sport"].map((k) => [k, cache(k)]));
for (const k of ["hawkers", "mrt", "cc", "libraries", "sport"]) if (!C[k]) throw new Error(`missing cache/${k}.json: run fetch.mjs first`);
if (TOWNS.length < 27) throw new Error(`only ${TOWNS.length} towns`);

const NOW = process.env.BUILD_NOW ? Date.parse(process.env.BUILD_NOW) : Date.now();
const sg = (ms) => new Date(ms + 8 * 3600_000);
const TODAY = sg(NOW).toISOString().slice(0, 10);
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const WD = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const WDS = WD.map((d) => d.slice(0, 3));
const dayN = (d) => Math.round(Date.parse(`${d}T00:00:00Z`) / 86_400_000);
const addDays = (d, n) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const wd = (d) => new Date(`${d}T00:00:00Z`).getUTCDay();
const fmtDay = (d, withWd = false) => { const [y, m, dd] = d.split("-").map(Number); return `${withWd ? WDS[wd(d)] + " " : ""}${dd} ${MON[m - 1]}`; };
const fmtDate = (d) => { const [y, m, dd] = d.split("-").map(Number); return `${dd} ${MON[m - 1]} ${y}`; };
const fmtRange = (a, b) => (a === b ? fmtDay(a, true) : `${fmtDay(a, true)} – ${fmtDay(b, true)}`);
const fmtTime = (iso) => { const t = sg(Date.parse(iso)); let h = t.getUTCHours(); const m = t.getUTCMinutes(); const ap = h >= 12 ? "pm" : "am"; h = h % 12 || 12; return `${h}${m ? ":" + String(m).padStart(2, "0") : ""} ${ap}`; };
const isoDaySG = (iso) => sg(Date.parse(iso)).toISOString().slice(0, 10);
const age = (k) => (C[k] ? (NOW - Date.parse(C[k].fetched_at)) / 86_400_000 : Infinity);
const stale = (k) => age(k) > 2; // daily sources older than 2 days are labelled as such

const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const minify = (h) => h.replace(/\n\s*/g, "").replace(/>\s+</g, "><").trim() + "\n";
const jsonld = (o) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, "\\u003c")}</script>`;
const gtag = `<script async src="https://www.googletagmanager.com/gtag/js?id=${GA}"></script><script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','${GA}',{allow_google_signals:false,allow_ad_personalization_signals:false});</script>`;
const crumbs = (items) => ({"@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: items.map(([name, url], i) => ({"@type": "ListItem", position: i + 1, name, item: SITE + url}))});
const metres = (a, b) => { const R = 6371000, r = Math.PI / 180; const x = (b.lng - a.lng) * r * Math.cos(((a.lat + b.lat) / 2) * r), y = (b.lat - a.lat) * r; return Math.round(Math.hypot(x, y) * R); };
const km = (m) => (m < 950 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1)} km`);
const plain = (s) => s.replace(/&amp;/g, "&").replace(/&[a-z]+;/g, "x");
const cut = (s, n) => (plain(s).length <= n ? s : s.slice(0, s.lastIndexOf(" ", n - 1)) + "…");
const andJoin = (a) => (a.length < 2 ? a.join("") : `${a.slice(0, -1).join(", ")} and ${a[a.length - 1]}`);
const plural = (n, one, many = one + "s") => `${n} ${n === 1 ? one : many}`;

// ---------- app CTA (one flag in config.json) ----------
const STORE = (ct) => `https://apps.apple.com/sg/app/id${CONFIG.appId}?pt=127920570&ct=${ct}`;
const APPLE = '<svg viewBox="0 0 24 24" aria-hidden="true" width="20" height="20" fill="currentColor"><path d="M16.37 12.6c-.02-2.2 1.8-3.26 1.88-3.31-1.03-1.5-2.62-1.7-3.18-1.73-1.35-.14-2.65.8-3.33.8-.69 0-1.75-.78-2.88-.76-1.48.02-2.85.86-3.61 2.19-1.54 2.67-.39 6.62 1.11 8.79.73 1.06 1.6 2.25 2.75 2.2 1.1-.04 1.52-.71 2.85-.71 1.33 0 1.7.71 2.87.69 1.19-.02 1.94-1.08 2.66-2.14.84-1.23 1.18-2.42 1.2-2.48-.03-.01-2.3-.88-2.32-3.54zM14.2 6.1c.6-.73 1.01-1.75.9-2.76-.87.04-1.92.58-2.54 1.31-.56.65-1.05 1.69-.92 2.68.97.08 1.96-.49 2.56-1.23z"/></svg>';
const ctaButton = (ct) => CONFIG.live
  ? `<a class="btn" href="${esc(STORE(ct))}">${APPLE}Download on the App Store</a>`
  : `<span class="btn soon" aria-disabled="true">${APPLE}Coming soon to the App Store</span>`;
const headerCta = (ct) => CONFIG.live ? `<a class="get" href="${esc(STORE(ct))}">Get the app</a>` : `<a class="get" href="/neighbour/#app">Coming soon</a>`;
const banner = CONFIG.live ? `<meta name="apple-itunes-app" content="app-id=${CONFIG.appId}">` : "";

// ---------- daily brief logic (mirrors nextdoorClone/backend/src/brief.ts + today.ts) ----------
const FORECAST_ZH = {"Fair": "晴", "Partly Cloudy": "局部多云", "Cloudy": "多云", "Light Rain": "小雨", "Moderate Rain": "中雨", "Heavy Rain": "大雨", "Passing Showers": "阵雨", "Light Showers": "小阵雨", "Showers": "阵雨", "Heavy Showers": "大阵雨", "Thundery Showers": "雷阵雨", "Heavy Thundery Showers": "强雷阵雨", "Hazy": "烟霾", "Windy": "有风"};
const WET = /rain|shower|thunder/i;
const nearest = (c, list) => list.reduce((best, x) => { const d = metres(c, x); return d < best.d ? {x, d} : best; }, {x: null, d: Infinity});
const psiBand = (v) => (v <= 50 ? "Good" : v <= 100 ? "Moderate" : v <= 200 ? "Unhealthy" : v <= 300 ? "Very unhealthy" : "Hazardous");
const PSI_REGIONS = [{name: "north", lat: 1.41803, lng: 103.82}, {name: "south", lat: 1.29587, lng: 103.82}, {name: "east", lat: 1.35735, lng: 103.94}, {name: "west", lat: 1.35735, lng: 103.7}, {name: "central", lat: 1.35735, lng: 103.82}];
const regionOf = (t) => nearest(t, PSI_REGIONS).x.name;
const clusterNear = (t, c) => metres(t, c) - c.spread <= t.radius;
const inside = (t, list) => list.map((x) => ({...x, d: metres(t, x)})).filter((x) => x.d <= t.radius).sort((a, b) => a.d - b.d);
const periodLabel = (p) => `${fmtTime(p.start)}–${fmtTime(p.end)}${isoDaySG(p.start) !== TODAY ? ` (${fmtDay(isoDaySG(p.start), true)})` : ""}`.replace(/12 pm/g, "noon").replace(/12 am/g, "midnight");

function brief(t) {
  const region = regionOf(t);
  const out = {region};
  if (C.forecast) {
    const a = nearest(t, C.forecast.data.areas).x;
    out.area = a.name;
    out.now = {forecast: a.forecast, period: C.forecast.data.period, issued: C.forecast.data.issued || C.forecast.fetched_at};
  }
  if (C.outlook) {
    const o = C.outlook.data;
    out.outlook = {low: o.low, high: o.high, general: o.general, updated: o.updated, humidity: o.humidity,
      periods: o.periods.filter((p) => Date.parse(p.end) > NOW).map((p) => ({label: periodLabel(p), text: p.regions[region] || ""}))};
    if (!out.outlook.periods.length) out.outlook.periods = o.periods.map((p) => ({label: periodLabel(p), text: p.regions[region] || ""}));
  }
  if (C.psi) { const r = C.psi.data.regions.find((x) => x.name === region); if (r) out.psi = {value: r.psi, band: psiBand(r.psi), time: C.psi.data.time}; }
  if (C.dengue) {
    out.dengue = {updated: C.dengue.data.updated, clusters: C.dengue.data.clusters.filter((c) => clusterNear(t, c)).sort((a, b) => b.cases - a.cases)};
  }
  const centres = inside(t, C.hawkers.data.centres);
  out.centres = centres;
  const horizon = addDays(TODAY, 7);
  out.closures = centres.flatMap((c) => c.closures.filter((x) => x.to >= TODAY && x.from <= horizon).map((x) => ({...x, name: c.name, ongoing: x.from <= TODAY})))
    .sort((a, b) => a.from.localeCompare(b.from) || a.name.localeCompare(b.name));
  out.nextClosure = centres.flatMap((c) => c.closures.filter((x) => x.from > horizon).map((x) => ({...x, name: c.name}))).sort((a, b) => a.from.localeCompare(b.from))[0] || null;
  return out;
}

function comingUp() {
  const items = [];
  for (const h of HOL.publicHolidays) {
    const lieu = wd(h.date) === 0 ? addDays(h.date, 1) : null;
    if ((lieu || h.date) < TODAY) continue;
    const days = dayN(h.date) - dayN(TODAY);
    if (days > 60) break;
    items.push(days <= 0 ? `Public holiday today: <b>${esc(h.en)}</b>${lieu && lieu !== TODAY ? ` (Monday ${fmtDay(lieu)} is a holiday in lieu)` : ""}`
      : `<b>${esc(h.en)}</b> (${esc(h.zh)}), ${WD[wd(h.date)]} ${fmtDay(h.date)}: in ${plural(days, "day")}${lieu ? `; Monday ${fmtDay(lieu)} is a holiday in lieu` : ""}`);
    break;
  }
  const sb = HOL.schoolBreaks.find((b) => b.to >= TODAY);
  if (sb) items.push(sb.from <= TODAY ? `<b>${esc(sb.en)}</b> until ${WD[wd(sb.to)]} ${fmtDay(sb.to)}` : `<b>${esc(sb.en)}</b> start ${WD[wd(sb.from)]} ${fmtDay(sb.from)}`);
  return items;
}

/** One line for the town list on /neighbour/. */
function oneLine(t, b) {
  const parts = [];
  const w = b.outlook?.periods.find((p) => p.text)?.text || b.now?.forecast;
  if (w) parts.push(w.replace(/ \((Day|Night)\)/, ""));
  if (b.dengue) parts.push(b.dengue.clusters.length ? plural(b.dengue.clusters.length, "dengue cluster") : "no dengue clusters");
  parts.push(b.closures.length ? `${plural(new Set(b.closures.map((c) => c.name)).size, "hawker centre")} closed this week` : "no hawker closures");
  return parts.join(" · ");
}

// ---------- shared page chrome ----------
const LICENCE = 'Contains information from NEA, LTA, NLB, PA and SportSG datasets accessed from <a href="https://data.gov.sg" rel="nofollow">data.gov.sg</a> (weather, PSI, dengue clusters, dates of hawker centre closure, hawker centres, MRT station exits, libraries, community clubs, sport facilities), made available under the terms of the <a href="https://data.gov.sg/open-data-licence" rel="nofollow">Singapore Open Data Licence version 1.0</a>. Public holidays from MOM, school holidays from MOE. Polyclinic locations © <a href="https://www.openstreetmap.org/copyright" rel="nofollow">OpenStreetMap</a> contributors (ODbL). GoSG Neighbour is independent and not affiliated with NEA, LTA, HDB or any government agency.';

function page({title, desc, url, body, ld, extraHead = ""}) {
  return `<!doctype html><html lang="en-SG"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title><meta name="description" content="${desc}"><link rel="canonical" href="${SITE}${url}">${banner}
<meta property="og:type" content="website"><meta property="og:site_name" content="GoSG Neighbour"><meta property="og:locale" content="en_SG">
<meta property="og:title" content="${title}"><meta property="og:description" content="${desc}"><meta property="og:url" content="${SITE}${url}">
<meta property="og:image" content="${SITE}/neighbour/img/og-card.jpg"><meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/neighbour/img/icon.jpg"><link rel="stylesheet" href="/neighbour/n.css">${ld.map(jsonld).join("")}${extraHead}${gtag}</head>
<body><header><div class="w"><a class="logo" href="/neighbour/"><img src="/neighbour/img/icon.jpg" alt="" width="28" height="28">GoSG Neighbour</a>${headerCta("seo-town-nav")}</div></header>
<main class="w">${body}</main>
<footer class="w"><p><a href="/neighbour/">GoSG Neighbour</a> · <a href="/neighbour/#towns">All 27 towns</a> · <a href="/neighbour/support.html">Support</a> · <a href="/neighbour/privacy.html">Privacy</a> · <a href="/neighbour/terms.html">Terms</a></p><p>More GoSG apps: <a href="/bus/">GoSG Bus</a> · <a href="/map/">GoSG Map</a> · <a href="/explore/">GoSG Explore</a> · <a href="/holiday/">GoSG Holiday</a> · <a href="/psle/">PSLE Guide</a> · <a href="/">All apps by Best Apps Club</a></p><p>${LICENCE}</p></footer></body></html>`;
}

const appCard = (t, ct) => `<section class="card cta" id="app"><h2>${t ? `${esc(t.name)} in your pocket` : "Get GoSG Neighbour"}</h2>
<p>GoSG Neighbour shows this brief for ${t ? esc(t.name) : "your HDB town"} every morning, live through the day: rain at the nearest gauge, MRT disruptions on your lines, hawker closures and dengue near your block. Then ask your neighbours about tuition, lost and found, PSLE or a good plumber, anonymously. Free, iPhone.</p>
<p>${ctaButton(ct)}</p>${CONFIG.live ? "" : '<p class="small">Not on the App Store yet. This page is updated every morning meanwhile.</p>'}</section>`;

// ---------- town page ----------
function townPage(t, b, bySlug) {
  const url = `/neighbour/town/${t.slug}/`;
  const r = t.radius;
  const rText = `within ${km(r)} of the town centre`;
  const stations = inside({...t, radius: r}, C.mrt.data.stations);
  const ccs = inside(t, C.cc.data.places);
  const libsIn = inside(t, C.libraries.data.places);
  const lib = libsIn.length ? libsIn : [nearest(t, C.libraries.data.places)].map(({x, d}) => ({...x, d}));
  const sportIn = inside(t, C.sport.data.places);
  const sport = sportIn.length ? sportIn : [nearest(t, C.sport.data.places)].map(({x, d}) => ({...x, d}));
  const LINES = {NSL: "North-South Line", EWL: "East-West Line", NEL: "North East Line", CCL: "Circle Line", DTL: "Downtown Line", TEL: "Thomson-East Coast Line", BPL: "Bukit Panjang LRT", SLRT: "Sengkang LRT", PLRT: "Punggol LRT"};
  const lines = t.lines.map((l) => LINES[l] || l);
  const nClosedTowns = new Set(b.closures.map((c) => c.name)).size;
  const wetToday = b.outlook?.periods.some((p) => WET.test(p.text));

  // --- brief sections ---
  const sec = [];
  // Weather
  {
    const rows = [];
    if (b.now) rows.push(`<li><span class="k">${fmtTime(b.now.issued)} forecast, ${esc(b.area)}</span><span id="now" data-area="${esc(b.area)}">${esc(b.now.forecast)}${b.now.period ? ` · ${esc(b.now.period)}` : ""}</span></li>`);
    if (b.outlook) {
      rows.push(...b.outlook.periods.map((p) => `<li><span class="k">${esc(p.label)}</span><span>${esc(p.text)}${FORECAST_ZH[p.text.replace(/ \((Day|Night)\)/, "")] ? ` <span class="zh">${FORECAST_ZH[p.text.replace(/ \((Day|Night)\)/, "")]}</span>` : ""}</span></li>`));
      rows.push(`<li><span class="k">Temperature</span><span>${b.outlook.low}–${b.outlook.high}°C${b.outlook.humidity ? `, humidity ${b.outlook.humidity.low}–${b.outlook.humidity.high}%` : ""}</span></li>`);
    }
    if (b.psi) rows.push(`<li><span class="k">24-hour PSI (${b.region})</span><span>${b.psi.value} · ${b.psi.band}</span></li>`);
    const when = [stale("forecast") || stale("outlook") ? `last available ${fmtDate(isoDaySG(C.outlook?.fetched_at || C.forecast?.fetched_at))}` : ""].filter(Boolean).join("");
    sec.push(rows.length ? `<section class="card"><h2>Weather in ${esc(t.name)}</h2><ul class="kv">${rows.join("")}</ul>
<p class="src">NEA 24-hour forecast for the ${b.region} region and 2-hour forecast for ${esc(b.area || t.name)}${when ? ` (${when})` : ""}. <span id="live"></span></p></section>`
      : `<section class="card"><h2>Weather in ${esc(t.name)}</h2><p>The NEA forecast was not available when this page was built. See <a href="https://www.nea.gov.sg/weather" rel="nofollow">nea.gov.sg/weather</a>.</p></section>`);
  }
  // Dengue
  if (b.dengue) {
    const cl = b.dengue.clusters;
    sec.push(`<section class="card"><h2>Dengue clusters near ${esc(t.name)}</h2>${cl.length
      ? `<p><b>${plural(cl.length, "active dengue cluster")}</b> ${cl.length === 1 ? "reaches" : "reach"} ${rText}.</p><table><thead><tr><th>Cluster (NEA locality)</th><th>Cases</th><th>Alert</th></tr></thead><tbody>${cl.map((c) => `<tr><td>${esc(c.locality)}</td><td class="n">${c.cases}</td><td>${c.cases >= 10 ? '<span class="tag red">Red</span>' : '<span class="tag amber">Yellow</span>'}</td></tr>`).join("")}</tbody></table><p class="small">Red: high-risk area with 10 or more cases; yellow: fewer than 10 (NEA). Check for stagnant water at home: flower-pot plates, pails, roof gutters.</p>`
      : `<p><b>No active dengue clusters</b> ${rText}.</p>`}<p class="src">NEA dengue clusters${b.dengue.updated ? `, updated ${fmtDate(b.dengue.updated)}` : ""}. Map: <a href="https://www.nea.gov.sg/dengue-zika/dengue/dengue-clusters" rel="nofollow">nea.gov.sg</a>.</p></section>`);
  }
  // Hawker closures
  {
    const list = b.closures;
    sec.push(`<section class="card"><h2>Hawker centres closed this week</h2>${list.length
      ? `<ul class="list">${list.map((c) => `<li><b>${esc(c.name)}</b>: ${c.ongoing ? "closed" : "closes"} ${fmtRange(c.from, c.to)} <span class="small">(${c.reason === "cleaning" ? "quarterly cleaning" : "repairs or upgrading works"})</span></li>`).join("")}</ul>`
      : b.centres.length ? `<p>No closures at the ${plural(b.centres.length, "hawker centre")} ${rText} between ${fmtDay(TODAY, true)} and ${fmtDay(addDays(TODAY, 7), true)}.</p>` : `<p>There is no NEA hawker centre ${rText}.</p>`}
${b.nextClosure ? `<p class="small">Next closure after this week: ${esc(b.nextClosure.name)}, ${fmtRange(b.nextClosure.from, b.nextClosure.to)}.</p>` : ""}<p class="src">NEA dates of hawker centre closure${stale("hawkers") ? `, last available ${fmtDate(isoDaySG(C.hawkers.fetched_at))}` : ""}.</p></section>`);
  }
  // Coming up
  const cu = comingUp();
  if (cu.length) sec.push(`<section class="card"><h2>Coming up</h2><ul class="list">${cu.map((x) => `<li>${x}</li>`).join("")}</ul><p class="src">MOM public holidays and MOE school calendar. All dates: <a href="/holiday/">GoSG Holiday</a>.</p></section>`);

  // --- evergreen ---
  const ever = [];
  ever.push(`<section><h2>MRT and LRT stations in ${esc(t.name)}</h2>${lines.length ? `<p>${esc(t.name)} is served by the ${andJoin(lines)}.</p>` : `<p>${esc(t.name)} has no MRT station yet; the Jurong Region Line is under construction. Buses run from Tengah Bus Interchange.</p>`}
${stations.length ? `<div class="chips">${stations.map((s) => `<span class="chip">${esc(s.name)} <small>${s.kind}</small></span>`).join("")}</div><p class="small">${plural(stations.length, "station")} ${rText} (LTA station exits).</p>` : ""}</section>`);
  if (b.centres.length) {
    const year = TODAY.slice(0, 4);
    ever.push(`<section><h2>Hawker centres in ${esc(t.name)}</h2><div class="card tight"><table><thead><tr><th>Hawker centre</th><th>Food stalls</th><th>Cleaning closures (rest of ${year} and beyond)</th></tr></thead><tbody>${b.centres.map((c) => {
      const next = c.closures.filter((x) => x.to >= TODAY).map((x) => `${fmtRange(x.from, x.to)}${x.reason === "works" ? " (works)" : ""}`);
      return `<tr><td><b>${esc(c.name)}</b><br><small>${esc(c.address)}</small></td><td class="n">${c.food || "—"}</td><td>${next.length ? next.join("<br>") : "None scheduled"}</td></tr>`;
    }).join("")}</tbody></table></div><p class="small">${plural(b.centres.length, "NEA hawker centre")} ${rText}. Quarterly cleaning usually closes a centre for 1 to 5 days; stalls may also close on their own rest days.</p></section>`);
  }
  const placeList = (list, withLink) => `<ul class="list">${list.map((p) => `<li><b>${withLink && p.url ? `<a href="${esc(p.url)}" rel="nofollow">${esc(p.name)}</a>` : esc(p.name)}</b>${p.address ? `, ${esc(p.address)}` : ""} <small>${km(p.d)} from the town centre</small></li>`).join("")}</ul>`;
  ever.push(`<section><h2>Community, health and libraries</h2>
${ccs.length ? `<h3>Community clubs (${ccs.length})</h3>${placeList(ccs.slice(0, 12), true)}` : ""}
<h3>${libsIn.length ? "Public libraries" : "Nearest public library"}</h3>${placeList(lib, false)}
${t.polyclinic ? `<h3>Nearest polyclinic</h3><ul class="list"><li><b>${esc(t.polyclinic.name)}</b> <small>${km(t.polyclinic.d)} from the town centre</small></li></ul>` : ""}
<h3>${sportIn.length ? "ActiveSG sport centres" : "Nearest ActiveSG sport centre"}</h3>${placeList(sport, false)}</section>`);
  if (t.busStops.length) {
    ever.push(`<section><h2>Buses in ${esc(t.name)}</h2><p>Bus interchanges and stops at the MRT stations, with every bus service, first and last bus times and live arrivals:</p>
<ul class="list">${t.busStops.map((s) => `<li><a href="/bus/stop/${s.code}/"><span class="code">${s.code}</span>${esc(s.name)}</a> <small>${esc(s.road)} · ${plural(s.services, "service")}</small></li>`).join("")}</ul>
<p class="small">${t.busStopCount.toLocaleString("en")} bus stops ${rText}. Live arrivals for any stop: <a href="/bus/bus-times.html">GoSG Bus web</a> or the <a href="/bus/">GoSG Bus app</a>.</p></section>`);
  }
  // /map/b/<slug>/ is generated by tools/blocks/build.mjs (every HDB block in the town, by street); link it once it exists.
  const blockIndex = fs.existsSync(new URL(`../../map/b/${t.slug}/index.html`, import.meta.url));
  ever.push(`<section><h2>Find a block in ${esc(t.name)}</h2><p>Looking for a block number or a postal code in ${esc(t.name)}? ${blockIndex ? `<a href="/map/b/${t.slug}/">Every HDB block in ${esc(t.name)}</a>, by street: postal code, remaining lease, recent resale prices, car parks and schools within 1 km. On the go, ` : ""}<a href="/map/">Find any HDB block → GoSG Map</a>: the block on the map, the car parks that serve it with live free lots, and a drop-off pin to share.</p></section>`);
  const near = t.nearby.map((s) => bySlug.get(s)).filter(Boolean);
  ever.push(`<section><h2>Towns near ${esc(t.name)}</h2><div class="chips">${near.map((n) => `<a class="chip" href="/neighbour/town/${n.slug}/">${esc(n.name)} today</a>`).join("")}</div></section>`);

  // --- FAQ ---
  const dengueA = b.dengue ? (b.dengue.clusters.length ? `Yes. NEA lists ${plural(b.dengue.clusters.length, "active dengue cluster")} reaching ${rText}${b.dengue.updated ? ` (NEA data updated ${fmtDate(b.dengue.updated)})` : ""}: ${b.dengue.clusters.slice(0, 3).map((c) => `${c.locality} (${c.cases} cases)`).join("; ")}.` : `No. NEA lists no active dengue cluster ${rText}${b.dengue.updated ? ` (NEA data updated ${fmtDate(b.dengue.updated)})` : ""}.`) : null;
  const hawkA = b.closures.length ? `This week: ${b.closures.map((c) => `${c.name}, ${fmtRange(c.from, c.to)}`).join("; ")}. The table above lists every scheduled closure.` : b.centres.length ? `None of the ${plural(b.centres.length, "NEA hawker centre")} ${rText} is closed between ${fmtDay(TODAY)} and ${fmtDay(addDays(TODAY, 7))}.${b.nextClosure ? ` The next closure is ${b.nextClosure.name}, ${fmtRange(b.nextClosure.from, b.nextClosure.to)}.` : ""}` : null;
  const faq = [
    dengueA && [`Is there a dengue cluster in ${t.name} now?`, dengueA],
    hawkA && [`Which hawker centres in ${t.name} are closed this week?`, hawkA],
    [`Will it rain in ${t.name} today?`, b.outlook ? `NEA's 24-hour forecast for the ${b.region} region, which includes ${t.name}: ${b.outlook.periods.map((p) => `${p.label}: ${p.text}`).join("; ")}. ${wetToday ? "Bring an umbrella." : ""}`.trim() : `Check NEA's 2-hour forecast for ${b.area || t.name} at nea.gov.sg.`],
    [`Which MRT lines serve ${t.name}?`, lines.length ? `The ${andJoin(lines)}.${stations.length ? ` Stations ${rText}: ${stations.map((s) => s.name).join(", ")}.` : ""}` : `None yet. ${t.name} is waiting for the Jurong Region Line; until then, buses run from the town's bus interchange.`],
    t.polyclinic && [`Where is the nearest polyclinic to ${t.name}?`, `${t.polyclinic.name}, about ${km(t.polyclinic.d)} from the town centre.`],
    [`What is GoSG Neighbour?`, `A free iPhone app for Singapore HDB towns by Best Apps Club: "Today in ${t.name}" each morning from official data (weather, PSI, MRT status on your lines, hawker closures, dengue, holidays), then anonymous questions to neighbours. ${CONFIG.live ? "It is on the App Store." : "It is coming soon to the App Store."}`],
  ].filter(Boolean);

  const title = cut(`${t.name} today: weather, hawker closures, dengue`, 60);
  const desc = esc(cut(`${t.name} (${t.zh}) today, ${fmtDay(TODAY)}: NEA weather and PSI, dengue clusters, hawker centres closed this week, MRT stations, CCs and libraries. Updated every morning.`, 155));
  const wx = [...new Set((b.outlook?.periods || []).map((p) => p.text.replace(/ \((Day|Night)\)/, "").toLowerCase()).filter(Boolean))];
  const inShort = `${t.name} (${t.zh}) is an HDB town in Singapore${lines.length ? ` on the ${andJoin(lines)}` : ""}. Brief for ${fmtDay(TODAY, true)}: ${wx.length ? `NEA forecasts ${wx.join(", then ")}` : "weather from NEA below"}${b.outlook ? ` (${b.outlook.low}–${b.outlook.high}°C)` : ""}; ${b.dengue ? (b.dengue.clusters.length ? `${plural(b.dengue.clusters.length, "dengue cluster")} nearby; ` : "no dengue clusters nearby; ") : ""}${nClosedTowns ? `${plural(nClosedTowns, "hawker centre")} closed this week.` : "no hawker centre closures this week."}`;
  const dateMod = new Date(NOW).toISOString();
  const ld = [
    crumbs([["GoSG Neighbour", "/neighbour/"], ["Towns", "/neighbour/#towns"], [`${t.name} today`, url]]),
    {"@context": "https://schema.org", "@type": "WebPage", "@id": `${SITE}${url}#page`, url: SITE + url, name: `${t.name} today`, description: plain(desc), inLanguage: "en-SG", dateModified: dateMod,
      about: {"@type": "Place", name: t.name, alternateName: t.zh, geo: {"@type": "GeoCoordinates", latitude: t.lat, longitude: t.lng}, containedInPlace: {"@type": "Country", name: "Singapore"}},
      publisher: {"@type": "Organization", "@id": `${SITE}/#org`, name: "Best Apps Club", url: `${SITE}/`}},
    {"@context": "https://schema.org", "@type": "FAQPage", mainEntity: faq.map(([q, a]) => ({"@type": "Question", name: q, acceptedAnswer: {"@type": "Answer", text: a}}))},
  ];
  const live = `<script>(function(){var e=document.getElementById('now'),l=document.getElementById('live');if(!e||!window.fetch)return;fetch('https://api-open.data.gov.sg/v2/real-time/api/two-hr-forecast').then(function(r){return r.json()}).then(function(d){var i=d.data.items[0],f=i.forecasts.filter(function(x){return x.area===e.dataset.area})[0];if(!f)return;e.textContent=f.forecast+(i.valid_period&&i.valid_period.text?' · '+i.valid_period.text:'');e.previousSibling.textContent='Now (live), '+e.dataset.area;l.textContent='The first line is live from NEA as you read.'}).catch(function(){})})();</script>`;
  const body = `<nav class="crumb"><a href="/neighbour/">GoSG Neighbour</a> › <a href="/neighbour/#towns">Towns</a> › ${esc(t.name)}</nav>
<h1>${esc(t.name)} today</h1><p class="sub"><span lang="zh-Hans">${esc(t.zh)}</span> · ${WD[wd(TODAY)]}, ${fmtDate(TODAY)} · HDB town brief</p>
<div class="short"><b>In short:</b> ${esc(inShort)}</div>
${sec.join("")}
${appCard(t, "seo-town")}
${ever.join("")}
<section><h2>Questions about ${esc(t.name)}</h2>${faq.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join("")}</section>
<p class="upd">Last updated ${fmtDate(TODAY)}, ${fmtTime(dateMod)} SGT. The brief is rebuilt every morning from official open data; places are ${rText} unless marked nearest. Bus stop data: LTA DataMall (${esc((load("towns.json").busUpdated || "").slice(0, 10))}).</p>${live}`;
  return page({title: esc(title), desc, url, body, ld});
}

// ---------- landing ----------
function landing(rows) {
  const url = "/neighbour/";
  const title = "GoSG Neighbour: today in your HDB town, Singapore";
  const desc = "Free iPhone app for Singapore HDB towns: weather, PSI, MRT status, hawker closures and dengue near you each morning, then ask your neighbours.";
  const faq = [
    ["What is GoSG Neighbour?", `GoSG Neighbour is a free iPhone app by Best Apps Club for people living in Singapore's 24 HDB towns and 3 estates. Every morning it shows "Today in <your town>" from official open data, then lets you ask neighbours anonymously about tuition, PSLE, lost and found or recommendations. ${CONFIG.live ? "It is on the App Store." : "It is coming soon to the App Store."}`],
    ["Where does the data come from?", "NEA via data.gov.sg (2-hour and 24-hour forecasts, rain gauges, PSI, UV, dengue clusters, hawker centre closures), LTA DataMall (train service alerts), MOM public holidays and the MOE school calendar. Every card shows its source and how fresh it is."],
    ["Is it anonymous?", "Yes. Posts show an alias, never your name, street or email. Neighbour posts are not published on this website."],
    ["Which towns are covered?", "All 27: " + rows.map((r) => r.t.name).join(", ") + "."],
    ["How often are these town pages updated?", "Every morning around 6 am Singapore time. The 2-hour forecast line on each town page also updates live from NEA while you read."],
  ];
  const ld = [
    crumbs([["GoSG apps", "/"], ["GoSG Neighbour", url]]),
    {"@context": "https://schema.org", "@type": "MobileApplication", "@id": `${SITE}${url}#app`, name: "GoSG Neighbour", operatingSystem: "iOS", applicationCategory: "SocialNetworkingApplication",
      url: SITE + url, image: `${SITE}/neighbour/img/og-card.jpg`, description: desc, inLanguage: ["en", "zh-Hans"], dateModified: new Date(NOW).toISOString(),
      ...(CONFIG.live ? {downloadUrl: `https://apps.apple.com/sg/app/id${CONFIG.appId}`, offers: {"@type": "Offer", price: "0", priceCurrency: "SGD"}} : {}),
      author: {"@id": `${SITE}/#org`}, publisher: {"@type": "Organization", "@id": `${SITE}/#org`, name: "Best Apps Club", url: `${SITE}/`}},
    {"@context": "https://schema.org", "@type": "ItemList", name: "Singapore HDB towns today", itemListElement: rows.map((r, i) => ({"@type": "ListItem", position: i + 1, name: `${r.t.name} today`, url: `${SITE}/neighbour/town/${r.t.slug}/`}))},
    {"@context": "https://schema.org", "@type": "FAQPage", mainEntity: faq.map(([q, a]) => ({"@type": "Question", name: q, acceptedAnswer: {"@type": "Answer", text: a}}))},
  ];
  const shots = [["s1.jpg", "Today in Tampines: weather, MRT, hawker centres"], ["s2.jpg", "Hawker centre closures near you"], ["s3.jpg", "All 27 HDB towns and estates"]];
  const body = `<section class="hero"><img src="/neighbour/img/icon.jpg" alt="GoSG Neighbour icon" width="88" height="88"><div><h1>GoSG Neighbour: today in your HDB town</h1><p class="sub"><span lang="zh-Hans">GoSG 邻里：组屋市镇今日</span></p>${ctaButton("seo-neighbour-hero")}</div></section>
<div class="short"><b>In short:</b> GoSG Neighbour is a free iPhone app by Best Apps Club for Singapore's HDB towns. Pick your town and see what matters around your block today: will it rain, PSI, are the trains on your lines OK, which hawker centre is closed, any dengue nearby, and the next public or school holiday. All from official data, each card with its source and age. Then ask your neighbours, anonymously. ${CONFIG.live ? "" : "Coming soon to the App Store."}</div>
<div class="shots">${shots.map(([f, a]) => `<img src="/neighbour/img/${f}" alt="${esc(a)}" width="300" height="652" loading="lazy">`).join("")}</div>
<section class="card"><h2>What it does</h2><ul class="list">
<li><b>Today in your town:</b> NEA 2-hour forecast for your area, rain at the nearest gauges, today's outlook and temperature, PSI and UV.</li>
<li><b>Hawker centres this week:</b> cleaning and works closures near you, and the next closure date.</li>
<li><b>MRT and roads:</b> disruptions and advisories on the lines that serve your town.</li>
<li><b>Dengue:</b> active NEA clusters near you, with case counts, on a map.</li>
<li><b>Coming up:</b> the next public holiday (with in-lieu Mondays) and school holidays.</li>
<li><b>Ask your neighbours:</b> Schools &amp; PSLE, Tuition, Lost &amp; found, Makan, Pets, Seniors and more. Anonymous by default; no names, streets or emails.</li></ul></section>
<section id="towns"><h2>Today in each town · ${fmtDay(TODAY, true)}</h2><p class="small">Rebuilt every morning from NEA data. Tap a town for the full brief, hawker centre closure dates, MRT stations, CCs, libraries and buses.</p>
<ul class="towns">${rows.map(({t, b}) => `<li><a href="/neighbour/town/${t.slug}/"><b>${esc(t.name)}</b> <span lang="zh-Hans">${esc(t.zh)}</span><small>${esc(oneLine(t, b))}</small></a></li>`).join("")}</ul></section>
${appCard(null, "seo-neighbour-bottom")}
<section><h2>At a glance</h2><table class="kv2"><tbody>
<tr><th>Developer</th><td>Best Apps Club, Singapore</td></tr><tr><th>Price</th><td>Free</td></tr><tr><th>Platform</th><td>iPhone (iOS)</td></tr>
<tr><th>Languages</th><td>English, Simplified Chinese</td></tr><tr><th>Availability</th><td>${CONFIG.live ? `<a href="${esc(STORE("seo-neighbour-glance"))}">App Store (Singapore)</a>` : "Coming soon to the App Store"}</td></tr>
<tr><th>Data</th><td>NEA and LTA via data.gov.sg and LTA DataMall, MOM, MOE (Singapore Open Data Licence)</td></tr>
<tr><th>Privacy</th><td>Posts are anonymous; your home check-in keeps only the date, never your location</td></tr></tbody></table></section>
<section><h2>Questions</h2>${faq.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join("")}</section>
<section><h2>More GoSG apps</h2><ul class="list"><li><a href="/bus/">GoSG Bus</a>: live bus arrivals for every stop in Singapore.</li><li><a href="/map/">GoSG Map</a>: find any HDB block by Blk number or postal code.</li><li><a href="/explore/">GoSG Explore</a>: family days out.</li><li><a href="/holiday/">GoSG Holiday</a>: public and school holidays.</li><li><a href="/psle/">PSLE Guide</a>: secondary school choices from PSLE scores.</li></ul></section>
<p class="upd">Last updated ${fmtDate(TODAY)}.</p>`;
  return page({title: esc(title), desc: esc(desc), url, body, ld});
}

// ---------- write ----------
const bySlug = new Map(TOWNS.map((t) => [t.slug, t]));
const rows = TOWNS.map((t) => ({t, b: brief(t)}));
const pages = [["neighbour/index.html", landing(rows)], ...rows.map(({t, b}) => [`neighbour/town/${t.slug}/index.html`, townPage(t, b, bySlug)])];
for (const [, html] of pages) if (html.length < 4000 || !html.includes("</html>")) throw new Error("page too small; not writing");
fs.rmSync(path.join(ROOT, "neighbour/town"), {recursive: true, force: true});
let bytes = 0;
for (const [rel, html] of pages) {
  const p = path.join(ROOT, rel);
  fs.mkdirSync(path.dirname(p), {recursive: true});
  const out = minify(html);
  fs.writeFileSync(p, out); bytes += out.length;
}
fs.writeFileSync(path.join(ROOT, "sitemap-neighbour.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
  [`<url><loc>${SITE}/neighbour/</loc><lastmod>${TODAY}</lastmod><changefreq>daily</changefreq><priority>0.8</priority></url>`,
    ...TOWNS.map((t) => `<url><loc>${SITE}/neighbour/town/${t.slug}/</loc><lastmod>${TODAY}</lastmod><changefreq>daily</changefreq></url>`)].join("\n") + "\n</urlset>\n");
console.log(`neighbour: ${pages.length} pages, ${(bytes / 1024).toFixed(0)} KB, ${TODAY}; sources: ${Object.entries(C).map(([k, v]) => `${k}=${v ? v.fetched_at.slice(0, 16) : "none"}`).join(" ")}`);

// AdSense in every page (pub-4700173493911987)
import("node:child_process").then((cp) => cp.execFileSync("python3", [new URL("../adsense.py", import.meta.url).pathname], { stdio: "inherit" }));
