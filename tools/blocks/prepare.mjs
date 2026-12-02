// Copies the fields the HDB block pages need out of GoSG Map's bundled data into tools/blocks/data/static.json.
// Runs on the Mac only (the app lives in another repo); CI reads the committed static.json and never the app folder.
//
// Usage: node tools/blocks/prepare.mjs [path/to/offlineMapApp/Lorong/MapAssets]
// Default path: ../ExploreMeApp/offlineMapApp/Lorong/MapAssets (next to this repo).
//
// The app builds sg-blocks.json / sg-goto.json with offlineMapApp/tools/build_sgdata.mjs from data.gov.sg
// (HDB Property Information + HDB Existing Building footprints for positions and postal codes, HDB Carpark
// Information, LTA MRT Station Exit, MOE schools placed via OSM, MOH clinics, NEA hawker centres, NParks parks).
// Re-run this after the app's data is rebuilt (new blocks, car parks or schools); resale prices refresh monthly in CI.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const SRC = process.argv[2] || join(HERE, "../../../ExploreMeApp/offlineMapApp/Lorong/MapAssets");
const b = JSON.parse(readFileSync(join(SRC, "sg-blocks.json"), "utf8"));
const g = JSON.parse(readFileSync(join(SRC, "sg-goto.json"), "utf8"));

// Blocks: [blk, street (full), postal, lat, lon, year, storeys, dwellings, flags, townIdx, rooms|0, hdbStreet, leaseStart|0, leaseEndMI|0]
const blocks = b.blocks.filter((x) => /^\d{6}$/.test(x[2]));
if (blocks.length < 12000) throw new Error(`only ${blocks.length} blocks with postal codes; refusing to write`);

const goto = (src, test = () => true) => g.places.filter((p) => p[6] === src && test(p)).map((p) => [p[0], p[2], p[3], p[5]]);
const out = {
  v: 1,
  prepared: new Date().toISOString().slice(0, 10),
  appDataBuilt: b.built,
  towns: b.towns,
  blocks,
  // [code, address, lat, lon, type, system, shortTerm, freeParking, nightParking, decks, gantryHeight, basement]
  carparks: b.carparks,
  // [station, exit, lat, lon]
  exits: b.exits,
  // [name, lat, lon, postal]
  schools: b.schools,
  // [name, lat, lon, polyclinic 0|1]
  clinics: b.clinics,
  // [name, lat, lon, detail]
  hawkers: goto(5),
  parks: goto(1, (p) => p[5] === "Park"),
  attribution: b.attribution.replace(" accessed from", ", NEA Hawker Centres and NParks Parks accessed from"),
};
mkdirSync(join(HERE, "data"), { recursive: true });
writeFileSync(join(HERE, "data/static.json"), JSON.stringify(out));
console.log(`static.json: ${blocks.length} blocks, ${out.carparks.length} car parks, ${out.exits.length} MRT exits, ${out.schools.length} schools, ${out.clinics.length} clinics, ${out.hawkers.length} hawker centres, ${out.parks.length} parks (app data ${b.built})`);
