// Builds /hdbinsights/: HDB resale insights for Singapore from the same data as the block pages.
// Inputs: tools/blocks/data/static.json (prepare.mjs) and tools/blocks/data/resale.json (fetch.mjs, last 24 months).
// No dependencies, no network. Charts are inline SVG; the town table sorts with a few lines of inline JS.
// Usage: node tools/blocks/insights.mjs   (run after fetch.mjs each month; build.mjs runs it too)
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { streetKey } from "./lib.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "../..");
const SITE = "https://gosgapps.com";
const PATH = "/hdbinsights/";
const APP = "https://apps.apple.com/sg/app/id6840488990?pt=127920570&ct=";
const st = JSON.parse(readFileSync(join(HERE, "data/static.json"), "utf8"));
const rs = JSON.parse(readFileSync(join(HERE, "data/resale.json"), "utf8"));

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const slug = (s) => s.toLowerCase().replace(/[''’.]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const money = (n) => "S$" + Math.round(n).toLocaleString("en-US");
const mill = (n) => (n >= 1e6 ? `S$${(n / 1e6).toFixed(2)}M` : `S$${Math.round(n / 1000)}k`);
const median = (a) => { const s = [...a].sort((x, y) => x - y), n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : 0; };
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const ymLabel = (ym) => { const [y, m] = ym.split("-").map(Number); return `${MON[m - 1]} ${y}`; };
const mi = (ym) => { const [y, m] = ym.split("-").map(Number); return y * 12 + m - 1; };
const PSF = 10.7639; // sq ft per m²
const minify = (h) => h.replace(/\n\s*/g, "").replace(/>\s+</g, "><");
const SHORT = { AVE: "Ave", ST: "St", RD: "Rd", DR: "Dr", CRES: "Cres", CL: "Cl", CTRL: "Central", NTH: "North", STH: "South", JLN: "Jalan",
  BT: "Bukit", KG: "Kampong", LOR: "Lorong", TG: "Tanjong", PL: "Place", TER: "Terrace", UPP: "Upper", "C'WEALTH": "Commonwealth",
  GDNS: "Gardens", HTS: "Heights", PK: "Park", MKT: "Market", CIR: "Circle", SQ: "Square", CTR: "Centre" };
const shortStreet = (s) => s.split(/\s+/).map((w, i, all) => (w === "ST." || (w === "ST" && i === 0 && all.length > 1) ? "St." : SHORT[w] || w.charAt(0) + w.slice(1).toLowerCase())).join(" ");

// ---------------------------------------------------------------- flatten sales
const blockOf = new Map();
for (const b of st.blocks) {
  const [blk, , postal, , , year, , , , ti, , hdb] = b;
  blockOf.set(blk.toLowerCase() + "|" + streetKey(hdb), { blk: blk.toUpperCase(), postal, year, town: st.towns[ti], street: shortStreet(hdb) });
}
const sales = []; // {b, ym, type, storey, sqm, price, left (months of lease left at sale)}
for (const [k, rows] of Object.entries(rs.sales)) {
  const b = blockOf.get(k); if (!b) continue;
  const L = rs.lease[k];
  for (const [ym, type, storey, sqm, price] of rows) sales.push({ b, ym, type, storey, sqm, price, left: L ? L[1] - mi(ym) : null });
}
if (sales.length < 30000) throw new Error(`only ${sales.length} sales; not building`);
const months = [...new Set(sales.map((s) => s.ym))].sort();
const first = months[0], last = rs.latest;
const lastMonths = months.slice(-12);
const recent = sales.filter((s) => lastMonths.includes(s.ym));

// ---------------------------------------------------------------- numbers
const millions = sales.filter((s) => s.price >= 1e6);
const top = [...sales].sort((a, b) => b.price - a.price || (a.ym < b.ym ? 1 : -1));
const record = top[0];
const four = (rows) => rows.filter((s) => s.type === "4-room");
const med4 = median(four(recent).map((s) => s.price));
const byMonth = months.map((ym) => {
  const r = sales.filter((s) => s.ym === ym);
  return { ym, n: r.length, mil: r.filter((s) => s.price >= 1e6).length, med4: median(four(r).map((s) => s.price)), psf: median(r.map((s) => s.price / (s.sqm * PSF))) };
});
const partial = last === new Date().toISOString().slice(0, 7); // registrations for this month are still coming in
const full = partial ? byMonth.slice(0, -1) : byMonth;
const yoy = (() => { const a = full.slice(-3), b = full.slice(-15, -12); if (b.length < 3) return null;
  const x = median(a.map((m) => m.med4)), y = median(b.map((m) => m.med4)); return { x, y, pct: ((x - y) / y) * 100 }; })();

const TYPES = ["3-room", "4-room", "5-room", "Executive"];
const towns = [...new Set(sales.map((s) => s.b.town))].map((t) => {
  const r = recent.filter((s) => s.b.town === t);
  const o = { t, n: r.length, mil: r.filter((s) => s.price >= 1e6).length, psf: median(r.map((s) => s.price / (s.sqm * PSF))) };
  for (const ty of TYPES) { const x = r.filter((s) => s.type === ty); o[ty] = x.length >= 5 ? median(x.map((s) => s.price)) : 0; }
  return o;
}).filter((o) => o.n >= 20).sort((a, b) => b.psf - a.psf);

// Remaining lease at sale vs price per sq ft (4-room and 5-room, last 12 months).
const BANDS = [[90, 99, "90+ years"], [80, 89, "80–89"], [70, 79, "70–79"], [60, 69, "60–69"], [50, 59, "50–59"], [0, 49, "under 50"]];
const leaseBands = BANDS.map(([lo, hi, label]) => {
  const r = recent.filter((s) => s.left != null && (s.type === "4-room" || s.type === "5-room") && s.left / 12 >= lo && s.left / 12 < hi + 1);
  return { label, n: r.length, psf: median(r.map((s) => s.price / (s.sqm * PSF))), med: median(r.map((s) => s.price)) };
}).filter((x) => x.n >= 20);

// Blocks with the most million-dollar sales (24 months).
const milBlocks = [...millions.reduce((m, s) => { const k = s.b.postal; const o = m.get(k) || { b: s.b, n: 0, max: 0 }; o.n++; o.max = Math.max(o.max, s.price); return m.set(k, o); }, new Map()).values()]
  .sort((a, b) => b.n - a.n || b.max - a.max).slice(0, 12);

// Best value: lowest price per sq ft for 4-room in each town with lease 60+ years left at sale (last 12 months), per town.
const value = towns.map((t) => {
  const r = four(recent).filter((s) => s.b.town === t.t && s.left != null && s.left >= 60 * 12);
  if (r.length < 10) return null;
  return { t: t.t, n: r.length, med: median(r.map((s) => s.price)), psf: median(r.map((s) => s.price / (s.sqm * PSF))) };
}).filter(Boolean).sort((a, b) => a.med - b.med).slice(0, 8);

// ---------------------------------------------------------------- charts (inline SVG, no libraries)
function bars(data, val, label, { h = 180, fmt = String, hl = -1 } = {}) {
  const W = 640, pad = 28, padR = 16, bw = (W - pad - padR) / data.length, max = Math.max(...data.map(val)) || 1;
  let g = "";
  data.forEach((d, i) => {
    const v = val(d), bh = Math.round((v / max) * (h - 40)), x = pad + i * bw, y = h - 22 - bh;
    g += `<rect x="${(x + 2).toFixed(1)}" y="${y}" width="${(bw - 4).toFixed(1)}" height="${bh}" rx="2"${i === hl ? ' class="hl"' : ""}><title>${esc(label(d))}: ${esc(fmt(v))}</title></rect>`;
    if (data.length <= 12 || (i % 3 === 0 && i < data.length - 2) || i === data.length - 1) g += `<text x="${(x + bw / 2).toFixed(1)}" y="${h - 6}">${esc(label(d).replace(/^(\w{3}) \d{2}(\d{2})$/, "$1 ’$2"))}</text>`;
    if (i === data.length - 1 || v === max) g += `<text class="v" x="${(x + bw / 2).toFixed(1)}" y="${y - 4}">${esc(fmt(v))}</text>`;
  });
  return `<svg class="chart" viewBox="0 0 ${W} ${h}" role="img">${g}</svg>`;
}
function line(data, val, label, { h = 200, fmt = String } = {}) {
  const W = 640, pad = 34, padR = 22, vals = data.map(val), lo = Math.min(...vals) * 0.97, hi = Math.max(...vals) * 1.01;
  const X = (i) => pad + (i * (W - pad - padR)) / (data.length - 1), Y = (v) => 12 + (1 - (v - lo) / (hi - lo)) * (h - 44);
  const d = data.map((p, i) => `${i ? "L" : "M"}${X(i).toFixed(1)} ${Y(val(p)).toFixed(1)}`).join("");
  let t = "";
  data.forEach((p, i) => { if ((i % 3 === 0 && i < data.length - 2) || i === data.length - 1) t += `<text x="${X(i).toFixed(1)}" y="${h - 6}">${esc(label(p).replace(/^(\w{3}) \d{2}(\d{2})$/, "$1 ’$2"))}</text>`; });
  const a = data[0], z = data[data.length - 1];
  t += `<text class="v" x="${X(0) - 4}" y="${Y(val(a)) + 18}" text-anchor="start">${esc(fmt(val(a)))}</text><text class="v" x="${X(data.length - 1)}" y="${Y(val(z)) - 8}" text-anchor="end">${esc(fmt(val(z)))}</text>`;
  return `<svg class="chart" viewBox="0 0 ${W} ${h}" role="img"><path class="ln" d="${d}"/>${data.map((p, i) => `<circle cx="${X(i).toFixed(1)}" cy="${Y(val(p)).toFixed(1)}" r="3"><title>${esc(label(p))}: ${esc(fmt(val(p))) }</title></circle>`).join("")}${t}</svg>`;
}

// ---------------------------------------------------------------- page
const blockLink = (b) => `<a href="/map/b/${b.postal}/">Blk ${esc(b.blk)} ${esc(b.street)}</a>`;
const span = `${ymLabel(first)} to ${ymLabel(last)}`;
const yr = `${ymLabel(lastMonths[0])} to ${ymLabel(last)}`;
const topTown = towns[0];
const cheapest = value[0];
const faq = [
  ["What is the most expensive HDB flat ever sold?", `In the HDB resale data from ${ymLabel(first)} to ${ymLabel(last)}, the highest price is ${money(record.price)} for a ${record.type} flat on storey ${record.storey} at Blk ${record.b.blk} ${record.b.street} (${record.b.town}), registered in ${ymLabel(record.ym)}.`],
  ["How many HDB flats sold for S$1 million or more?", `${millions.length.toLocaleString("en-US")} resale flats were registered at S$1 million or more from ${ymLabel(first)} to ${ymLabel(last)}, ${recent.filter((s) => s.price >= 1e6).length.toLocaleString("en-US")} of them in the last 12 months.`],
  ["What does a 4-room HDB resale flat cost now?", `The median 4-room resale price for ${yr} is ${money(med4)} across Singapore.${yoy ? ` The median of the latest three full months is ${money(yoy.x)}, ${yoy.pct >= 0 ? "up" : "down"} ${Math.abs(yoy.pct).toFixed(1)}% on the same three months a year earlier.` : ""} Prices vary a lot by town, lease left and storey.`],
  ["Which HDB town is the most expensive?", `By median price per square foot over ${yr}, ${topTown.t} is the most expensive town at S$${Math.round(topTown.psf)} psf.${cheapest ? ` The lowest median 4-room price with at least 60 years of lease left is in ${cheapest.t} (${money(cheapest.med)}).` : ""}`],
  ["Does the remaining lease affect HDB resale prices?", `Yes. For 4-room and 5-room flats sold over ${yr}, ${leaseBands.map((b) => `${b.label} left: S$${Math.round(b.psf)} psf`).join("; ")}. Older flats are cheaper per square foot, though location matters too.`],
];

let b = `<nav class="crumb"><a href="/">GoSG Apps</a> › HDB insights</nav>
<h1>HDB resale insights: what flats really sell for</h1>
<p class="short">Before you view a flat or name your price, see what similar flats actually sold for. Every HDB resale registered from ${span}: record sales, million-dollar flats, prices by town and how much the remaining lease costs you. From HDB's open data, updated monthly.</p>
<div class="stats">
<div><b>${sales.length.toLocaleString("en-US")}</b><span>flats resold in 24 months</span></div>
<div><b>${millions.length.toLocaleString("en-US")}</b><span>sold for S$1M or more</span></div>
<div><b>${mill(record.price)}</b><span>record: Blk ${esc(record.b.blk)} ${esc(record.b.street)}</span></div>
<div><b>${mill(med4)}</b><span>median 4-room, last 12 months</span></div>
</div>
<form class="find" action="/map/b/" data-find><label for="pc">Check a block</label><input id="pc" name="pc" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" placeholder="Postal code, e.g. 141096" required><button>Go</button><span class="err" hidden>No HDB block with that postal code.</span></form>
<p class="note">Each block page shows its remaining lease, every recent sale, car parks, the nearest MRT and primary schools within 1 km.</p>

<h2>Million-dollar HDB flats, month by month</h2>
<div class="card">${bars(byMonth, (m) => m.mil, (m) => ymLabel(m.ym), { hl: partial ? byMonth.length - 1 : -1 })}
<p class="note">Resale flats registered at S$1 million or more each month.${partial ? ` ${ymLabel(last)} is still coming in.` : ""} ${((recent.filter((s) => s.price >= 1e6).length / recent.length) * 100).toFixed(1)}% of resales in the last 12 months crossed S$1M.</p></div>

<h2>The 4-room price, month by month</h2>
<div class="card">${line(full, (m) => m.med4, (m) => ymLabel(m.ym), { fmt: mill })}
<p class="note">Median price of 4-room resale flats registered each month across Singapore.${yoy ? ` Latest three full months: ${money(yoy.x)}, ${yoy.pct >= 0 ? "up" : "down"} ${Math.abs(yoy.pct).toFixed(1)}% on a year earlier.` : ""}</p></div>

<h2>The 20 highest HDB resale prices</h2>
<div class="card"><table><tr><th>Block</th><th class="hide-s">Town</th><th>Flat</th><th>Storey</th><th>Price</th><th class="hide-s">Month</th></tr>
${top.slice(0, 20).map((s) => `<tr><td>${blockLink(s.b)}</td><td class="hide-s">${esc(s.b.town)}</td><td>${s.type}, ${s.sqm} m²</td><td>${s.storey}</td><td><b>${money(s.price)}</b></td><td class="hide-s">${ymLabel(s.ym)}</td></tr>`).join("")}</table>
<p class="note">Registered resale transactions, ${span}. Open a block to see every sale there.</p></div>

<h2>Blocks with the most million-dollar sales</h2>
<div class="card"><table><tr><th>Block</th><th>Town</th><th>S$1M+ sales</th><th>Highest</th></tr>
${milBlocks.map((x) => `<tr><td>${blockLink(x.b)}</td><td>${esc(x.b.town)}</td><td>${x.n}</td><td>${money(x.max)}</td></tr>`).join("")}</table>
<p class="note">${span}.</p></div>

<h2>Prices by town</h2>
<div class="card"><table class="sort"><thead><tr><th>Town</th><th data-n>Price psf</th><th data-n>3-room</th><th data-n>4-room</th><th data-n>5-room</th><th data-n>Executive</th><th data-n>S$1M+</th><th data-n>Sales</th></tr></thead><tbody>
${towns.map((t) => `<tr><td><a href="/map/b/${slug(t.t.replace("/", " "))}/">${esc(t.t)}</a></td><td data-v="${Math.round(t.psf)}">S$${Math.round(t.psf)}</td>${TYPES.map((ty) => `<td data-v="${Math.round(t[ty])}">${t[ty] ? mill(t[ty]) : "–"}</td>`).join("")}<td data-v="${t.mil}">${t.mil}</td><td data-v="${t.n}">${t.n.toLocaleString("en-US")}</td></tr>`).join("")}</tbody></table>
<p class="note">Medians over ${yr}; a dash means fewer than 5 sales. Tap a column to sort.</p></div>

<h2>What the remaining lease costs you</h2>
<div class="card">${bars(leaseBands, (x) => Math.round(x.psf), (x) => x.label, { fmt: (v) => `S$${v}` })}
<p class="note">Median price per square foot of 4-room and 5-room flats by lease left at the time of sale, ${yr}. A flat with 50-something years left sells for about ${Math.round((1 - leaseBands.at(-1).psf / leaseBands[0].psf) * 100)}% less per square foot than a new one.</p></div>
${value.length ? `<h2>Where a 4-room costs least</h2>
<div class="card"><table><tr><th>Town</th><th>Median 4-room</th><th>Price psf</th><th>Sales</th></tr>
${value.map((v) => `<tr><td><a href="/map/b/${slug(v.t.replace("/", " "))}/">${esc(v.t)}</a></td><td>${money(v.med)}</td><td>S$${Math.round(v.psf)}</td><td>${v.n}</td></tr>`).join("")}</table>
<p class="note">4-room flats with at least 60 years of lease left at sale, ${yr}.</p></div>` : ""}

<div class="card cta"><b>Viewing a flat this weekend? Check the block first.</b><p>GoSG Map shows any block's remaining lease, every recent sale, primary schools within 1 km and 2 km, parking and the nearest hawker on one page, and you can share it with family. Free, works offline.</p><a class="btn" href="${esc(APP + "hdbinsights")}"><i class="apl"></i>Download on the App Store</a></div>

<h2>Questions</h2>${faq.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join("")}
<h2 id="data">About this data</h2>
<p class="note">HDB "Resale flat prices based on registration date from Jan-2017 onwards" on data.gov.sg (Singapore Open Data Licence v1.0), the last 24 months, matched to HDB Property Information for town and postal code. Prices are registered transactions, not valuations. Remaining lease is worked out from the lease recorded in those transactions. Price per square foot uses the floor area in the record (1 m² = 10.76 sq ft).</p>
<p class="upd">Resale data to ${ymLabel(last)} · fetched ${rs.fetched} · page built ${new Date().toISOString().slice(0, 10)}</p>`;

const title = "HDB resale prices & record sales in Singapore";
const desc = `Every HDB resale from ${ymLabel(first)} to ${ymLabel(last)}: record ${mill(record.price)} sale, ${millions.length.toLocaleString("en-US")} million-dollar flats, prices by town and by lease left.`.slice(0, 155);
const lds = [{ "@context": "https://schema.org", "@graph": [
  { "@type": "Dataset", name: "HDB resale insights", description: desc, url: SITE + PATH, creator: { "@type": "Organization", name: "Best Apps Club" },
    isBasedOn: "https://data.gov.sg/datasets/d_8b84c4ee58e3cfc0ece0d773c8ca6abc/view", license: "https://data.gov.sg/open-data-licence", temporalCoverage: `${first}/${last}`, spatialCoverage: "Singapore" },
  { "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "GoSG Apps", item: SITE + "/" }, { "@type": "ListItem", position: 2, name: "HDB insights", item: SITE + PATH }] },
  { "@type": "FAQPage", mainEntity: faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) }] }];
const ld = (o) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, "\\u003c")}</script>`;

const html = minify(`<!doctype html><html lang="en-SG"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}"><link rel="canonical" href="${SITE}${PATH}">
<meta name="apple-itunes-app" content="app-id=6840488990"><meta property="og:type" content="website"><meta property="og:site_name" content="GoSG Map">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${SITE}${PATH}"><meta property="og:image" content="${SITE}/map/img/og-card.jpg">
<link rel="icon" href="/map/img/icon.jpg"><link rel="stylesheet" href="/map/b/b.css">
<style>.stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:10px;margin:18px 0}.stats div{background:var(--card,#fff);border-radius:14px;padding:14px;box-shadow:0 1px 3px #0001}.stats b{display:block;font-size:1.5rem;color:#0e7c6b}.stats span{font-size:.85rem;opacity:.75}
.chart{width:100%;height:auto;display:block}.chart rect{fill:#0e7c6b}.chart rect.hl{fill:#0e7c6b66}.chart text{font-size:11px;text-anchor:middle;fill:currentColor;opacity:.7}.chart text.v{font-weight:600;opacity:1}.chart .ln{fill:none;stroke:#0e7c6b;stroke-width:2.5}.chart circle{fill:#0e7c6b}
table.sort th[data-n]{cursor:pointer;white-space:nowrap}table.sort th[data-n]:after{content:" ↕";opacity:.4}td,th{font-variant-numeric:tabular-nums}.card{overflow-x:auto;max-width:100%}.card table{display:block;overflow-x:auto;max-width:100%}@media (max-width:560px){.hide-s{display:none}.card td a{white-space:normal}}
@media (prefers-color-scheme:dark){.stats div{background:#1c1c1e}.stats b{color:#4fd1b5}.chart rect,.chart circle{fill:#4fd1b5}.chart .ln{stroke:#4fd1b5}}</style>
${lds.map(ld).join("")}</head><body>
<header><div class="w"><a class="logo" href="/map/"><img src="/map/img/icon.jpg" alt="" width="28" height="28">GoSG Map</a><a class="get" href="${esc(APP + "hdbinsights-top")}">Get the app</a></div></header>
<main class="w">${b}</main>
<footer class="w"><p><b>Not affiliated with HDB or any government agency.</b> GoSG Map is an independent app by <a href="/">Best Apps Club</a>. Open data can lag or differ from official records.</p>
<p>Contains information from HDB datasets accessed from data.gov.sg under the <a href="https://data.gov.sg/open-data-licence">Singapore Open Data Licence v1.0</a>.</p>
<p><a href="/map/b/">All HDB blocks</a> · <a href="/map/">GoSG Map</a> · <a href="/bus/">GoSG Bus</a> · <a href="/neighbour/">GoSG Neighbour</a></p></footer>
<script src="/map/b/b.js" defer></script>
<script>document.querySelectorAll("table.sort").forEach(t=>t.querySelectorAll("th[data-n]").forEach(h=>{let d=-1;h.onclick=()=>{const i=[...h.parentNode.children].indexOf(h),b=t.tBodies[0];d=-d;[...b.rows].sort((x,y)=>d*(+y.cells[i].dataset.v-+x.cells[i].dataset.v)).forEach(r=>b.appendChild(r))}}))</script>
</body></html>`);

if (title.length > 60 || desc.length > 155) throw new Error("title or description too long");
mkdirSync(join(ROOT, "hdbinsights"), { recursive: true });
writeFileSync(join(ROOT, "hdbinsights/index.html"), html);
console.log(`hdbinsights: ${sales.length} sales ${first}→${last}, record ${money(record.price)} at Blk ${record.b.blk} ${record.b.street}, ${millions.length} ≥S$1M, ${towns.length} towns, ${(html.length / 1024).toFixed(1)} KB`);
