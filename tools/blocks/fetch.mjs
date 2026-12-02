// Monthly: downloads HDB "Resale flat prices based on registration date from Jan-2017 onwards" from data.gov.sg
// (public API, no key) and writes tools/blocks/data/resale.json for the block pages:
//   rows:  last 24 months of registered resale transactions per block
//   lease: lease commencement year and the month the 99-year lease ends, per block. Each resale row carries
//          "remaining_lease" ("61 years 04 months") at the sale month, which pins the end month exactly.
// Validates before writing: a bad or partial download keeps the previous resale.json and exits non-zero.
//
// Usage: node tools/blocks/fetch.mjs            (downloads)
//        RESALE_CSV=/path/to.csv node tools/blocks/fetch.mjs   (uses a local copy)
// Data: Singapore Open Data Licence v1.0, https://data.gov.sg/open-data-licence
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { streetKey, parseCSV } from "./lib.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const DATASET = "d_8b84c4ee58e3cfc0ece0d773c8ca6abc";
const UA = { "User-Agent": "gosgapps-block-pages/1.0" };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getJSON(url) {
  for (let i = 0; i < 12; i++) {
    const r = await fetch(url, { headers: UA }).catch(() => null);
    const j = r ? await r.json().catch(() => null) : null;
    if (j && j.code === 0) return j.data;
    if (j && j.code !== 24 && r.status !== 429 && r.status < 500) throw new Error(`${url}: ${JSON.stringify(j).slice(0, 200)}`);
    await sleep(11_000 + i * 2000); // anonymous rate limit: "try again in 10 seconds"
  }
  throw new Error(`gave up on ${url}`);
}

async function download() {
  const base = `https://api-open.data.gov.sg/v1/public/api/datasets/${DATASET}`;
  await getJSON(`${base}/initiate-download`).catch(() => null);
  for (let i = 0; i < 30; i++) {
    const d = await getJSON(`${base}/poll-download`);
    if (d.url && (!d.status || d.status === "DOWNLOAD_SUCCESS")) {
      for (let k = 0; k < 4; k++) {
        const r = await fetch(d.url).catch(() => null);
        if (r && r.ok) return await r.text();
        await sleep(5000);
      }
      throw new Error("download failed");
    }
    await sleep(3000);
  }
  throw new Error("no download url");
}

const text = process.env.RESALE_CSV ? readFileSync(process.env.RESALE_CSV, "utf8") : await download();
const rows = parseCSV(text);
const st = JSON.parse(readFileSync(join(HERE, "data/static.json"), "utf8"));
const keys = new Set(st.blocks.map((b) => b[0].toLowerCase() + "|" + streetKey(b[11])));

const mi = (ym) => { const [y, m] = ym.split("-").map(Number); return y * 12 + m - 1; };
const latest = rows.reduce((m, r) => (/^\d{4}-\d\d$/.test(r.month) ? Math.max(m, mi(r.month)) : m), 0);
const nowMI = mi(new Date().toISOString().slice(0, 7));
const ymOf = (x) => `${Math.floor(x / 12)}-${String((x % 12) + 1).padStart(2, "0")}`;
console.log(`downloaded ${(text.length / 1048576).toFixed(1)} MB, ${rows.length} rows, months ${rows[0]?.month} → ${ymOf(latest)} (today ${ymOf(nowMI)})`);
const problems = [];
if (rows.length < 200000) problems.push(`only ${rows.length} rows`);
if (nowMI - latest > 3) problems.push(`latest month ${ymOf(latest)} is more than 3 months old`);
for (const c of ["month", "flat_type", "block", "street_name", "storey_range", "floor_area_sqm", "lease_commence_date", "remaining_lease", "resale_price"]) {
  if (!(c in (rows[0] || {}))) problems.push(`missing column ${c}`);
}

const FLAT = { "1 ROOM": "1-room", "2 ROOM": "2-room", "3 ROOM": "3-room", "4 ROOM": "4-room", "5 ROOM": "5-room", EXECUTIVE: "Executive", "MULTI-GENERATION": "Multi-gen" };
const sales = {}, lease = {};
let matched = 0;
for (const r of rows) {
  const k = r.block.toLowerCase() + "|" + streetKey(r.street_name);
  if (!keys.has(k)) continue;
  const m = mi(r.month);
  const rl = /(\d+)\s*years?(?:\s*(\d+)\s*months?)?/.exec(r.remaining_lease || "");
  // First (oldest) sale wins, exactly like GoSG Map's build_sgdata.mjs, so the page and the app agree.
  if (rl && !lease[k]) lease[k] = [+r.lease_commence_date || 0, m + +rl[1] * 12 + +(rl[2] || 0)];
  if (m <= latest - 24) continue;
  const [lo, hi] = (r.storey_range.match(/\d+/g) || []).map(Number);
  (sales[k] ||= []).push([r.month, FLAT[r.flat_type] || r.flat_type, lo ? `${lo}–${hi}` : "", Math.round(+r.floor_area_sqm), Math.round(+r.resale_price)]);
  matched++;
}
for (const k in sales) sales[k].sort((a, b) => (a[0] < b[0] ? 1 : a[0] > b[0] ? -1 : b[4] - a[4]));
if (Object.keys(lease).length < 8000) problems.push(`lease for only ${Object.keys(lease).length} blocks`);
if (matched < 30000) problems.push(`only ${matched} recent sales matched`);
if (problems.length) {
  console.error("Not writing resale.json:", problems.join("; "));
  process.exit(1);
}
const latestYM = `${Math.floor(latest / 12)}-${String((latest % 12) + 1).padStart(2, "0")}`;
const out = { v: 1, dataset: DATASET, latest: latestYM, fetched: new Date().toISOString().slice(0, 10), sales, lease };
const file = join(HERE, "data/resale.json");
// Keep "fetched" unchanged when nothing else changed, so a no-op month makes no commit.
if (existsSync(file)) {
  const old = JSON.parse(readFileSync(file, "utf8"));
  if (JSON.stringify({ ...old, fetched: 0 }) === JSON.stringify({ ...out, fetched: 0 })) out.fetched = old.fetched;
}
writeFileSync(file, JSON.stringify(out));
console.log(`resale.json: ${rows.length} rows to ${latestYM}; ${matched} sales in the last 24 months on ${Object.keys(sales).length} blocks; lease for ${Object.keys(lease).length} blocks`);
