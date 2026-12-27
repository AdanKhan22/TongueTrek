import { useMemo, useState } from "react";
import "./learn.css";
import { bigNumber, languageById, placeById } from "../../lib/engine.js";
import { greeting } from "../../lib/speech.js";

const name = (id) => languageById.get(id).name;
const SORTS = { people: (a, b) => b.people - a.people, places: (a, b) => b.unlocked.length - a.unlocked.length || b.people - a.people };
const value = (n, sort) => (sort === "people" ? n.people : n.unlocked.length);

export default function LearnNext({ next, preview, onPreview, onAdd }) {
  const [sort, setSort] = useState("places");
  const top = useMemo(() => {
    const out = [];
    for (const n of [...next].sort(SORTS[sort])) {
      // Hindi and Urdu open the same doors, so only show one of a pair.
      if (value(n, sort) > 0 && !out.some((o) => o.people === n.people)) out.push(n);
      if (out.length === 6) break;
    }
    return out;
  }, [next, sort]);
  if (!top.length) return null;
  const max = value(top[0], sort);
  const star = next.find((n) => n.id === preview) ?? top[0];

  return (
    <section className="section" id="learn">
      <h2>Learn one more, open up a lot more</h2>
      <p>These languages would add the most to your map. Tap one to see what it unlocks.</p>
      <div className="coach">
        <img src={`${import.meta.env.BASE_URL}guide-lady.png`} alt="" width="104" height="104" />
        <p key={star.id}>
          {greeting(star.id) && <b lang={star.id} dir="auto">{greeting(star.id)} </b>}
          {name(star.id)} would let you chat with {bigNumber(star.people)} more people
          {star.unlocked.length > 0 && <> and get by in {star.unlocked.length} more {star.unlocked.length === 1 ? "place" : "places"}</>}.
        </p>
      </div>
      <div className="pills" role="group" aria-label="Sort by">
        <button aria-pressed={sort === "places"} onClick={() => setSort("places")}>Most new places</button>
        <button aria-pressed={sort === "people"} onClick={() => setSort("people")}>Most new people</button>
      </div>
      <ul className="learn">
        {top.map((n) => {
          const on = preview === n.id;
          const spots = n.unlocked.map((id) => placeById.get(id).name);
          return (
            <li key={n.id} data-on={on}>
              <button className="learn-row" aria-expanded={on} onClick={() => onPreview(on ? null : n.id)}>
                <b>{name(n.id)}</b>
                <span>{sort === "people" ? `+${bigNumber(n.people)} people` : `+${n.unlocked.length} ${n.unlocked.length === 1 ? "place" : "places"}`}</span>
                <i style={{ "--w": value(n, sort) / max }} />
              </button>
              {on && (
                <div className="learn-more">
                  <p>{spots.length ? `${spots.slice(0, 6).join(", ")}${spots.length > 6 ? ` and ${spots.length - 6} more` : ""}.` : "More people to talk to in places you can already visit."}</p>
                  <button className="btn small" onClick={() => onAdd(n.id)}>Add to my languages</button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
