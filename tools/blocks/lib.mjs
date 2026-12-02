// Shared helpers for the HDB block pages. Street keys use the same table as GoSG Map
// (offlineMapApp/tools/build_sgdata.mjs and the app's Swift search), so resale rows match the same blocks.
const ABBR = { avenue: "ave", street: "st", drive: "dr", road: "rd", crescent: "cres", close: "cl", central: "ctrl", north: "nth",
  south: "sth", jalan: "jln", bukit: "bt", kampong: "kg", lorong: "lor", tanjong: "tg", place: "pl", terrace: "ter", upper: "upp",
  commonwealth: "cwealth", gardens: "gdns", heights: "hts", park: "pk", market: "mkt", saint: "st", circle: "cir", square: "sq",
  industrial: "ind", estate: "est", centre: "ctr", center: "ctr" };
export const streetKey = (s) => s.toLowerCase().replace(/c'wealth/g, "cwealth").replace(/[^a-z0-9 ]+/g, " ").split(/\s+/).filter(Boolean).map((w) => ABBR[w] ?? w).join(" ");

/** Minimal RFC 4180 CSV parser → array of objects keyed by the header row. */
export function parseCSV(text) {
  const rows = [];
  let row = [], field = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else q = false; }
      else field += c;
    } else if (c === '"') q = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field); field = "";
      if (row.length > 1 || row[0] !== "") rows.push(row);
      row = [];
    } else field += c;
  }
  if (field !== "" || row.length) { row.push(field); rows.push(row); }
  const head = rows.shift().map((h) => h.replace(/^﻿/, "").trim());
  return rows.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ""])));
}
