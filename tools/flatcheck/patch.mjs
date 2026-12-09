// Refreshes the HDB resale prices in two app data feeds from tools/blocks/data/resale.json (written by
// tools/blocks/fetch.mjs):
//   flatcheck/data/flat-data.json  SG Flat Check (iOS + Android check the manifest daily)
//   map/data/sg-blocks.json        GoSG Map (iOS checks the manifest weekly)
// Both share the same blocks/resale layout. Everything else in the files (blocks, condos, amenities, car parks)
// is rebuilt on the Mac (hdbFlatCheck/tools/refresh.sh, offlineMapApp/tools/publish_data.mjs).
// Apps use a newer file from the next launch, only if its sha256 matches the manifest.
//   node tools/blocks/fetch.mjs && node tools/flatcheck/patch.mjs
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { streetKey } from '../blocks/lib.mjs';

const root = path.join(path.dirname(new URL(import.meta.url).pathname), '..', '..');
const resale = JSON.parse(fs.readFileSync(path.join(root, 'tools', 'blocks', 'data', 'resale.json'), 'utf8'));
const fail = (m) => { console.error('resale patch:', m); process.exit(1); };
const mi = (ym) => { const [y, m] = ym.split('-').map(Number); return y * 12 + m - 1; };

function patch(label, dataDir, name) {
const file = path.join(dataDir, name);
if (!fs.existsSync(file)) { console.log(`${label}: ${file} not published yet, skipped`); return; }
const data = JSON.parse(fs.readFileSync(file, 'utf8'));
const latest = mi(resale.latest);
if (latest < mi(data.resaleLatest)) fail(`resale ${resale.latest} is older than the feed's ${data.resaleLatest}`);
// "4-room" → index of "4 ROOM" in flatTypes ("Multi-gen" → "MULTI-GENERATION").
const typeIndex = (t) => {
  const u = t.toUpperCase().replace('-ROOM', ' ROOM').replace('MULTI-GEN', 'MULTI-GENERATION');
  let i = data.flatTypes.indexOf(u);
  if (i < 0) { data.flatTypes.push(u); i = data.flatTypes.length - 1; }
  return i;
};

const newResale = {};
let sales = 0, leases = 0;
data.blocks.forEach((b, id) => {
  const key = `${String(b[0]).toLowerCase()}|${streetKey(b[11])}`;
  const rows = resale.sales[key];
  if (rows?.length) {
    newResale[id] = rows.map(([ym, type, storeys, sqm, price]) =>
      [mi(ym) - latest, typeIndex(type), parseInt(storeys, 10) || 0, sqm, price]).sort((a, c) => c[0] - a[0]);
    sales += rows.length;
  }
  const l = resale.lease[key];
  if (l && b.length >= 14 && !b[13]) { b[12] = l[0]; b[13] = l[1]; leases++; }
});
if (Object.keys(newResale).length < 8000 || sales < 30000) fail(`too little: ${Object.keys(newResale).length} blocks, ${sales} sales`);

const unchanged = data.resaleLatest === resale.latest && JSON.stringify(data.resale) === JSON.stringify(newResale);
if (unchanged) { console.log(`${label}: resale unchanged, nothing to publish`); return; }
data.resale = newResale;
data.resaleLatest = resale.latest;
data.built = new Date().toISOString().slice(0, 10); // the apps compare this date; keep "built" right after "v"
const text = JSON.stringify(data);
fs.writeFileSync(file, text);
const buf = Buffer.from(text);
// Keep the manifest's other files (GoSG Map lists several); replace only this one.
const mf = path.join(dataDir, 'manifest.json');
const manifest = fs.existsSync(mf) ? JSON.parse(fs.readFileSync(mf, 'utf8')) : { v: 1, files: {} };
manifest.published = data.built;
manifest.files[name] = { date: data.built, sha256: crypto.createHash('sha256').update(buf).digest('hex'), size: buf.length };
fs.writeFileSync(mf, JSON.stringify(manifest, null, 1));
console.log(`${label}: ${sales} resales on ${Object.keys(newResale).length} blocks to ${resale.latest}; ${leases} leases filled; built ${data.built}`);
}

patch('flatcheck', path.join(root, 'flatcheck', 'data'), 'flat-data.json');
patch('map', path.join(root, 'map', 'data'), 'sg-blocks.json');
