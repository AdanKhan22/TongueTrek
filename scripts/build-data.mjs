// Builds src/data/world.js, src/data/map.json and public/flags from open data:
//   Unicode CLDR (speakers per territory) and Natural Earth via world-atlas (shapes).
// Run with: npm run data
import { createRequire } from "node:module";
import { copyFileSync, mkdirSync, writeFileSync } from "node:fs";
import { feature } from "topojson-client";
import { presimplify, simplify, quantile, filter, filterWeight } from "topojson-simplify";
import { quantize } from "topojson-client";
import { geoArea, geoCentroid } from "d3-geo";

const require = createRequire(import.meta.url);
const supp = (f) => require(`cldr-core/supplemental/${f}.json`).supplemental;
const territories = supp("territoryInfo").territoryInfo;
const codes = supp("codeMappings").codeMappings;
const contains = supp("territoryContainment").territoryContainment;
const names = (f) => require(`cldr-localenames-full/main/en/${f}.json`).main.en.localeDisplayNames[f];
const langNames = names("languages");
const placeNames = names("territories");
const round = (n, d) => +n.toFixed(d);

// Varieties a speaker of the main language is counted under.
const MERGE = {
  arz: "ar", ary: "ar", arq: "ar", aeb: "ar", apc: "ar", apd: "ar", ajp: "ar",
  acm: "ar", ayl: "ar", ars: "ar", mey: "ar", shu: "ar",
  lah: "pa", nb: "no", nn: "no", tl: "fil", fuv: "ff", tw: "ak", hnj: "hmn", mww: "hmn",
};
// For official languages CLDR often reports who could read them, not who speaks them.
// Where a published survey or census figure is far lower, use that instead. Sources: Wikipedia's
// "List of countries by English-speaking population", "Geographical distribution of French
// speakers" and "Languages of Guinea-Bissau", which cite them.
const CORRECT = {
  "TZ:en": 22, "BW:en": 38, "MW:en": 4, "MU:en": 16, "SZ:en": 48, "IL:en": 32,
  "BI:fr": 8.5, "CM:fr": 41, "GW:pt": 30,
};
// Left out: no survey backs English in SD, ER or ET, and PH is not 31% Spanish-speaking.
const DROP = new Set(["PH:es", "SD:en", "ER:en", "ET:en"]);
const RENAME = { ny: "Chichewa", bn: "Bengali", or: "Odia", ff: "Fulani", no: "Norwegian", zh: "Mandarin Chinese", rn: "Kirundi" };

// Places CLDR counts that Natural Earth folds into another country's shape.
const POINTS = {
  XK: [20.9, 42.6], GF: [-53.1, 4], GP: [-61.55, 16.25], MQ: [-61, 14.65],
  TV: [179.2, -8.52], RE: [55.5, -21.1], YT: [45.15, -12.8], GI: [-5.35, 36.14], BQ: [-68.27, 12.18],
};
// Uninhabited or military-only.
const SKIP = new Set(["IO", "TF", "GS", "HM"]);
const PLACE_NAMES = { CD: "DR Congo", CG: "Congo", TR: "Turkey", CI: "Ivory Coast" };
const CONTINENT = { "002": "Africa", "019": "Americas", 142: "Asia", 150: "Europe", "009": "Oceania" };
const continentOf = {};
const walk = (code, label) => {
  for (const c of contains[code]?._contains ?? []) contains[c] ? walk(c, label) : (continentOf[c] ??= label);
};
for (const [code, label] of Object.entries(CONTINENT)) walk(code, label);
continentOf.XK ??= "Europe";

// --- shapes
const atlas = require("world-atlas/countries-50m.json");
const alpha2 = Object.fromEntries(
  Object.entries(codes).filter(([k, v]) => territories[k] && v._numeric).map(([k, v]) => [v._numeric, k]).reverse()
);
const geoms = atlas.objects.countries.geometries;
for (const g of geoms) {
  g.id = alpha2[g.id] ?? (g.properties.name === "Kosovo" ? "XK" : undefined);
  delete g.properties;
}
atlas.objects = { countries: { type: "GeometryCollection", geometries: geoms.filter((g) => g.id !== "AQ") } };
const full = feature(atlas, atlas.objects.countries).features;
const shape = {};
for (const f of full) {
  if (!f.id || shape[f.id]) continue;
  const parts = f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates;
  const biggest = parts
    .map((coordinates) => ({ type: "Polygon", coordinates }))
    .sort((a, b) => geoArea(b) - geoArea(a))[0];
  shape[f.id] = { at: geoCentroid(biggest), area: geoArea(f) };
}
const pre = presimplify(atlas);
const cut = quantile(pre, 0.16);
const light = simplify(pre, cut);
const slim = quantize(filter(light, filterWeight(light, cut)), 1e4);
writeFileSync("src/data/map.json", JSON.stringify(slim));

// --- places and languages
const places = [];
const speakers = {};
const official = new Set();
for (const [id, t] of Object.entries(territories)) {
  const at = shape[id]?.at ?? POINTS[id];
  const pop = +t._population;
  if (!at || !pop || !t.languagePopulation || !continentOf[id] || SKIP.has(id)) continue;
  const share = {};
  const off = new Set();
  for (const [tag, v] of Object.entries(t.languagePopulation)) {
    const base = tag.split("_")[0];
    const lang = MERGE[base] ?? base;
    if (DROP.has(`${id}:${lang}`)) continue;
    share[lang] = CORRECT[`${id}:${lang}`] ?? Math.max(share[lang] ?? 0, +v._populationPercent);
    if (v._officialStatus && +v._populationPercent > 0) { off.add(lang); official.add(lang); }
  }
  for (const [l, p] of Object.entries(share)) speakers[l] = (speakers[l] ?? 0) + (pop * p) / 100;
  const name = PLACE_NAMES[id] ?? placeNames[id === "US" || id === "GB" ? id : `${id}-alt-short`] ?? placeNames[id];
  places.push({ id, name, pop, region: continentOf[id], at: at.map((n) => round(n, 2)), dot: !shape[id] || shape[id].area < 7.5e-5, share, off });
}
const languages = Object.keys(speakers)
  .filter((l) => langNames[l] && (speakers[l] > 1e6 || official.has(l)))
  .map((id) => {
    let native = "";
    try { native = new Intl.DisplayNames([id], { type: "language", fallback: "none" }).of(id) ?? ""; } catch { /* no data */ }
    const name = RENAME[id] ?? langNames[id];
    if (native === langNames[id] && id !== "en") native = "";
    return { id, name, native, total: Math.round(speakers[id]) };
  })
  .sort((a, b) => b.total - a.total);
const listed = new Set(languages.map((l) => l.id));
for (const p of places) {
  p.langs = Object.entries(p.share)
    .filter(([l, v]) => listed.has(l) && v >= 0.05)
    .sort((a, b) => b[1] - a[1])
    .map(([l, v]) => [l, round(v, 1), ...(p.off.has(l) ? [1] : [])]);
  delete p.share; delete p.off;
}
places.sort((a, b) => b.pop - a.pop);
writeFileSync("src/data/world.js", `// Generated by scripts/build-data.mjs\nexport default ${JSON.stringify({ cldr: supp("territoryInfo").version._cldrVersion, languages, places })};\n`);

mkdirSync("public/flags", { recursive: true });
for (const p of places) copyFileSync(`node_modules/flag-icons/flags/4x3/${p.id.toLowerCase()}.svg`, `public/flags/${p.id.toLowerCase()}.svg`);
console.log(`${places.length} places, ${languages.length} languages, ${JSON.stringify(slim).length >> 10} KB map`);
console.log("no shape or point:", Object.keys(territories).filter((k) => !places.some((p) => p.id === k)).join(" "));
