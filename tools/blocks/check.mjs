// Checks every generated block page: title ≤ 60 and description ≤ 155 (unescaped), both unique; JSON-LD parses and
// has the expected types; every internal link resolves to a file in the repo; tags balance. Exits 1 on any problem.
// Usage: node tools/blocks/check.mjs
import { readFileSync, existsSync, readdirSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../..");
const unesc = (s) => s.replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#39;/g, "'").replace(/&amp;/g, "&");
const files = [];
(function walk(d) { for (const e of readdirSync(d, { withFileTypes: true })) { const p = join(d, e.name); if (e.isDirectory()) walk(p); else if (e.name === "index.html") files.push(p); } })(join(ROOT, "map/b"));

const problems = [], titles = new Map(), descs = new Map(), linkOK = new Map();
const VOID = new Set(["meta", "link", "img", "br", "input", "hr", "source", "path", "rect", "circle", "line"]);
const resolves = (href) => {
  if (linkOK.has(href)) return linkOK.get(href);
  const p = href.split(/[?#]/)[0];
  const f = join(ROOT, p);
  const ok = p.endsWith("/") ? existsSync(join(f, "index.html")) : existsSync(f) && statSync(f).isFile();
  linkOK.set(href, ok); return ok;
};
for (const f of files) {
  const h = readFileSync(f, "utf8"), rel = f.slice(ROOT.length);
  const bad = (m) => problems.push(`${rel}: ${m}`);
  const t = unesc((h.match(/<title>([^<]*)<\/title>/) || [])[1] || ""), d = unesc((h.match(/<meta name="description" content="([^"]*)"/) || [])[1] || "");
  if (!t || [...t].length > 60) bad(`title ${t.length}: ${t}`);
  if (!d || [...d].length > 155) bad(`description ${d.length}`);
  if (titles.has(t)) bad(`duplicate title with ${titles.get(t)}`); else titles.set(t, rel);
  if (descs.has(d)) bad(`duplicate description with ${descs.get(d)}`); else descs.set(d, rel);
  if ((h.match(/<h1>/g) || []).length !== 1) bad("needs exactly one h1");
  for (const m of h.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    try {
      const j = JSON.parse(m[1]);
      const types = (j["@graph"] || [j]).map((x) => x["@type"]);
      if (!types.includes("BreadcrumbList")) bad("JSON-LD without BreadcrumbList");
      if (/\/map\/b\/\d{6}\//.test(rel) && !(types.includes("FAQPage") && (types.includes("ApartmentComplex") || types.includes("Place")))) bad(`block JSON-LD types ${types}`);
    } catch (e) { bad("JSON-LD does not parse: " + e.message); }
  }
  for (const m of h.matchAll(/href="(\/[^"]*)"/g)) if (!resolves(unesc(m[1]))) bad(`broken link ${m[1]}`);
  // Tag balance (ignores void elements and the inline SVG's self-closing shapes).
  const stack = [];
  for (const m of h.replace(/<script[\s\S]*?<\/script>/g, "").matchAll(/<(\/?)([a-zA-Z][a-zA-Z0-9]*)[^>]*?(\/?)>/g)) {
    const [, close, tag, self] = m, n = tag.toLowerCase();
    if (VOID.has(n) || self || n === "!doctype") continue;
    if (!close) stack.push(n);
    else if (stack.pop() !== n) { bad(`unbalanced </${n}>`); break; }
  }
  if (stack.length) bad(`unclosed ${stack.join(",")}`);
}
const shown = problems.slice(0, 30);
console.log(`${files.length} pages checked, ${linkOK.size} distinct internal links, ${problems.length} problems`);
for (const p of shown) console.log("  " + p);
process.exit(problems.length ? 1 : 0);
