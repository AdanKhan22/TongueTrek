import { useState } from "react";
import "./places.css";
import Flag from "../Common/Flag.jsx";
import { TIERS, inTen, places } from "../../lib/engine.js";

const REGIONS = ["Everywhere", "Africa", "Americas", "Asia", "Europe", "Oceania"];
const FIRST = 6;

function Tier({ tier, list, selected, onSelect }) {
  const [all, setAll] = useState(false);
  if (!list.length) return null;
  const shown = all ? list : list.slice(0, FIRST);
  return (
    <div className="tier" data-tier={tier}>
      <h3><i />{TIERS[tier].label} <span>{list.length}</span></h3>
      <p>{TIERS[tier].blurb}</p>
      <ul>
        {shown.map(({ place, score }) => (
          <li key={place.id}>
            <button aria-pressed={selected === place.id} onClick={() => onSelect(selected === place.id ? null : place.id)}>
              <Flag id={place.id} />
              <span>{place.name}</span>
              <small>{inTen(score.share)}</small>
            </button>
          </li>
        ))}
      </ul>
      {list.length > FIRST && (
        <button className="more" onClick={() => setAll(!all)}>{all ? "Show fewer" : `Show all ${list.length}`}</button>
      )}
    </div>
  );
}

export default function Places({ world, selected, onSelect }) {
  const [region, setRegion] = useState("Everywhere");
  const groups = { 3: [], 2: [], 1: [] };
  for (const place of places) {
    const score = world.scores.get(place.id);
    if (score.tier && (region === "Everywhere" || place.region === region)) groups[score.tier].push({ place, score });
  }
  const empty = !groups[1].length && !groups[2].length && !groups[3].length;
  return (
    <section className="section" id="places">
      <h2>Places where you&rsquo;ll be understood</h2>
      <p>Biggest first, with how many locals can chat with you. Pick one to see it up close.</p>
      <div className="pills regions" role="group" aria-label="Filter by continent">
        {REGIONS.map((r) => <button key={r} aria-pressed={r === region} onClick={() => setRegion(r)}>{r}</button>)}
      </div>
      {[3, 2, 1].map((t) => <Tier key={`${t}${region}`} tier={t} list={groups[t]} {...{ selected, onSelect }} />)}
      {empty && <p className="nothing">Nothing here yet. A new language would change that: <a href="#learn">see what to learn next</a>.</p>}
    </section>
  );
}
