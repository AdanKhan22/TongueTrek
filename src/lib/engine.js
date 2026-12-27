// The matching engine: languages in, a talkable world out. No React in here.
import world from "../data/world.js";

export const languages = world.languages;
export const places = world.places;
export const cldrVersion = world.cldr;
export const languageById = new Map(languages.map((l) => [l.id, l]));
export const placeById = new Map(places.map((p) => [p.id, p]));
export const worldPopulation = places.reduce((sum, p) => sum + p.pop, 0);

// Pairs whose speakers can generally hold a spoken conversation without study.
const RELATIVES = [
  ["hi", "ur"], ["id", "ms"], ["sr", "hr"], ["sr", "bs"], ["hr", "bs"], ["cs", "sk"],
  ["no", "sv"], ["no", "da"], ["fa", "tg"], ["bg", "mk"], ["tr", "az"], ["rw", "rn"], ["zu", "xh"],
];

export const TIERS = {
  3: { label: "Easy", blurb: "Most people you meet will understand you.", min: 0.6 },
  2: { label: "You'll manage", blurb: "Plenty of people to talk to, just not everyone.", min: 0.3 },
  1: { label: "Bring a phrasebook", blurb: "You'll find someone, with a bit of patience.", min: 0.08 },
};

const tierOf = (p) => (p >= 0.6 ? 3 : p >= 0.3 ? 2 : p >= 0.08 ? 1 : 0);

/** Languages understood thanks to a close relative: Map(relative -> the one you speak). */
export function relativesOf(spoken) {
  const found = new Map();
  for (const [a, b] of RELATIVES) {
    if (spoken.includes(a) && !spoken.includes(b)) found.set(b, a);
    if (spoken.includes(b) && !spoken.includes(a)) found.set(a, b);
  }
  return found;
}

/**
 * How well you'd do in one place.
 * Census data doesn't say which speakers overlap, so we treat languages as
 * independent: the result is always between the best single one and their sum.
 * Relatives count, but on their own can't lift a place to "Easy".
 */
export function scorePlace(place, spoken, relatives = new Map()) {
  let missDirect = 1;
  let missAll = 1;
  const via = [];
  for (const [id, percent] of place.langs) {
    const direct = spoken.includes(id);
    if (!direct && !relatives.has(id)) continue;
    const share = Math.min(percent, 100) / 100;
    if (direct) missDirect *= 1 - share;
    missAll *= 1 - share;
    via.push({ id, share, thanksTo: direct ? null : relatives.get(id) });
  }
  const share = 1 - missAll;
  return { share, tier: Math.max(tierOf(1 - missDirect), Math.min(tierOf(share), 2)), via };
}

export function exploreWorld(spoken, useRelatives = true) {
  const relatives = useRelatives ? relativesOf(spoken) : new Map();
  const scores = new Map();
  let people = 0;
  let talkable = 0;
  for (const place of places) {
    const score = scorePlace(place, spoken, relatives);
    scores.set(place.id, score);
    people += place.pop * score.share;
    if (score.tier >= 2) talkable++;
  }
  return { scores, people, talkable };
}

/** For every language you don't speak: what would learning it add? */
export function nextLanguages(spoken, useRelatives = true) {
  const now = exploreWorld(spoken, useRelatives);
  return languages
    .filter((l) => !spoken.includes(l.id) && l.total > 3e6)
    .map((l) => {
      const then = exploreWorld([...spoken, l.id], useRelatives);
      const unlocked = places
        .filter((p) => then.scores.get(p.id).tier >= 2 && now.scores.get(p.id).tier < 2)
        .map((p) => p.id);
      return { id: l.id, people: then.people - now.people, unlocked };
    });
}

/** The single language that would help most in one place. */
export function bestFor(place, spoken, useRelatives = true) {
  const now = scorePlace(place, spoken, useRelatives ? relativesOf(spoken) : new Map());
  let best = null;
  for (const [id] of place.langs) {
    if (spoken.includes(id)) continue;
    const next = [...spoken, id];
    const then = scorePlace(place, next, useRelatives ? relativesOf(next) : new Map());
    if (then.share - now.share > 0.1 && (!best || then.share > best.share)) best = { id, share: then.share };
  }
  return best;
}

const plain = (s) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();
const ALIASES = {
  fil: "tagalog pilipino", fa: "farsi dari", zh: "mandarin putonghua", yue: "guangdonghua",
  id: "bahasa", ms: "bahasa malay", bn: "bangla", my: "myanmar", el: "hellenic", he: "ivrit",
  ps: "pushto pukhto", ny: "nyanja chewa", ak: "twi", pa: "panjabi", or: "oriya", ff: "fula",
};

/** Case- and accent-insensitive search over English names, native names and aliases. */
export function searchLanguages(query, exclude = []) {
  const q = plain(query);
  if (!q) return [];
  return languages
    .filter((l) => !exclude.includes(l.id))
    .map((l) => {
      const all = [plain(l.name), plain(l.native), ...(ALIASES[l.id]?.split(" ") ?? [])].filter(Boolean);
      const rank = all.includes(q) ? 0
        : all.some((n) => n.startsWith(q)) ? 1
        : all.some((n) => n.split(/[\s-]/).some((w) => w.startsWith(q))) ? 2
        : 9;
      return { l, rank };
    })
    .filter((x) => x.rank < 9)
    .sort((a, b) => a.rank - b.rank || b.l.total - a.l.total)
    .slice(0, 7)
    .map((x) => x.l);
}

export function bigNumber(n) {
  if (n >= 1e9) return `${(n / 1e9).toFixed(1).replace(/\.0$/, "")} billion`;
  if (n >= 1e6) return `${Math.round(n / 1e6)} million`;
  if (n >= 1e3) return `${Math.round(n / 1e3)} thousand`;
  return String(Math.round(n));
}

/** "8 in 10", "1 in 12": how a person would say it. */
export function inTen(share) {
  if (share >= 0.95) return "almost everyone";
  if (share >= 0.095) return `${Math.max(1, Math.round(share * 10))} in 10`;
  if (share >= 0.01) return `1 in ${Math.round(1 / share)}`;
  return "hardly anyone";
}
