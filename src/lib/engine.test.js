import test from "node:test";
import assert from "node:assert/strict";
import { exploreWorld, nextLanguages, searchLanguages, bestFor, placeById, places, languageById, inTen } from "./engine.js";
import { readFileSync } from "node:fs";

const phrases = JSON.parse(readFileSync(new URL("../data/phrases.json", import.meta.url)));

const tier = (langs, id, rel) => exploreWorld(langs, rel).scores.get(id).tier;

test("typing any case finds the language (the 2024 bug)", () => {
  for (const q of ["urdu", "URDU", "Urdu", " urdu "]) assert.equal(searchLanguages(q)[0].id, "ur");
  assert.equal(searchLanguages("farsi")[0].id, "fa");
  assert.equal(searchLanguages("espanol")[0].id, "es");
  assert.equal(searchLanguages("اردو")[0].id, "ur");
  assert.equal(searchLanguages("urdu", ["ur"]).length, 0);
});
test("Albanian finds Albania and Bulgarian finds Bulgaria", () => {
  assert.equal(tier(["sq"], "AL"), 3);
  assert.equal(tier(["bg"], "BG"), 3);
});
test("Turkish is easy in Turkey, not in Germany", () => {
  assert.equal(tier(["tr"], "TR"), 3);
  assert.equal(tier(["tr"], "DE"), 0);
});
test("no languages means an unlit world", () => {
  const w = exploreWorld([]);
  assert.equal(w.people, 0);
  assert.equal(w.talkable, 0);
});
test("relatives help but never reach Easy alone, and can be turned off", () => {
  assert.ok(exploreWorld(["ur"]).scores.get("IN").share > exploreWorld(["ur"], false).scores.get("IN").share);
  assert.equal(tier(["ms"], "ID"), 2);
  assert.equal(tier(["ms"], "ID", false), 0);
});
test("shares stay in range and adding a language never hurts", () => {
  const a = exploreWorld(["en"]);
  const b = exploreWorld(["en", "fr", "ar"]);
  for (const p of places) {
    const [x, y] = [a.scores.get(p.id), b.scores.get(p.id)];
    assert.ok(y.share >= x.share && y.share <= 1 && y.tier >= x.tier, p.id);
  }
});
test("next languages never suggest one you speak, and gains are real", () => {
  const next = nextLanguages(["en"]);
  assert.ok(!next.some((n) => n.id === "en"));
  assert.ok(next.every((n) => n.people >= 0));
  assert.ok(next.find((n) => n.id === "es").unlocked.includes("AR"));
});
test("best language for Japan is Japanese", () => assert.equal(bestFor(placeById.get("JP"), ["en"]).id, "ja"));
test("official on paper is not the same as spoken", () => {
  assert.ok(tier(["en"], "TZ") < 2);
  assert.equal(tier(["en"], "SD"), 0);
  assert.ok(tier(["fr"], "BI") < 2);
});
test("wording", () => {
  assert.equal(inTen(0.98), "almost everyone");
  assert.equal(inTen(0.78), "8 in 10");
  assert.equal(inTen(0.05), "1 in 20");
});
test("every phrase belongs to a language in the picker", () => {
  assert.deepEqual(Object.keys(phrases).filter((id) => !languageById.has(id.split("-")[0])), []);
});
