import { useEffect, useMemo, useRef, useState } from "react";
import "./world.css";
import { COLORS, Globe } from "../../lib/globe.js";
import { TIERS, languageById, placeById, places } from "../../lib/engine.js";
import { phone } from "../../lib/phone.js";
import { greeting } from "../../lib/speech.js";
import CountryCard from "../CountryCard/CountryCard.jsx";
import Icon from "../Common/Icon.jsx";

const HELLOS = [["FR", "fr"], ["IT", "it"], ["CN", "zh"], ["BR", "pt"], ["PK", "ur"], ["KE", "sw"], ["JP", "ja"], ["EG", "ar"], ["MX", "es"], ["US", "en"], ["ID", "id"], ["TR", "tr"], ["ZA", "zu"], ["AR", "es"], ["NZ", "mi"]];

/** On phones: the whole globe at the top of the page, a strip beside the lists, out of the way elsewhere. */
function useMode() {
  const [mode, setMode] = useState("full");
  useEffect(() => {
    const read = () => {
      const tall = innerHeight;
      const top = (id, none) => document.getElementById(id)?.getBoundingClientRect().top ?? none;
      const beside = top("places", Infinity) < tall * 0.5 && top("postcard", Infinity) > tall * 0.4;
      setMode(!phone.matches || scrollY < tall * 0.46 ? "full" : beside ? "strip" : "away");
    };
    read();
    addEventListener("scroll", read, { passive: true });
    addEventListener("resize", read);
    return () => { removeEventListener("scroll", read); removeEventListener("resize", read); };
  }, []);
  return mode;
}

/** Which greeting floats over which country. */
function pickHellos(spoken, scores, previewed) {
  if (previewed) {
    const text = greeting(previewed.id);
    const spots = previewed.unlocked.length ? previewed.unlocked : places.filter((p) => p.langs[0]?.[0] === previewed.id).map((p) => p.id);
    return text ? spots.slice(0, 5).map((id) => ({ id, lang: previewed.id, text: greeting(previewed.id, id) })) : [];
  }
  if (!spoken.length) return HELLOS.map(([id, lang]) => ({ id, lang, text: greeting(lang) }));
  const out = [];
  for (const lang of spoken) {
    if (!greeting(lang)) continue;
    let n = 0;
    for (const p of places) {
      if (n >= 5) break;
      const via = scores.get(p.id).via.filter((v) => !v.thanksTo).sort((a, b) => b.share - a.share)[0];
      if (via?.id === lang && via.share > 0.3) { out.push({ id: p.id, lang, text: greeting(lang, p.id) }); n++; }
    }
  }
  return out;
}

export default function World({ spoken, relatives, world, previewed, selected, onSelect, onAdd }) {
  const canvas = useRef(null);
  const globe = useRef(null);
  const bubbles = useRef(new Map());
  const hellosRef = useRef([]);
  const lastSpoken = useRef(null);
  const [view, setView] = useState("globe");
  const [tip, setTip] = useState(null);
  const mode = useMode();
  const hellos = useMemo(() => pickHellos(spoken, world.scores, previewed), [spoken, world, previewed]);

  useEffect(() => { hellosRef.current = hellos; globe.current?.wake(); }, [hellos]);

  useEffect(() => {
    const g = new Globe(canvas.current, {
      onPick: onSelect,
      onHover: (id, at) => setTip(id ? { id, at } : null),
      onFrame: (globe) => {
        const placed = [];
        // The menu and map buttons float over the globe, so bubbles steer clear of them.
        const origin = canvas.current.getBoundingClientRect();
        const taken = [...document.querySelectorAll(".navbar a, .world-tools button")].map((el) => el.getBoundingClientRect()).filter((b) => b.width);
        const blocked = (x, y, w, h) => taken.some((b) => {
          const [left, top] = [x - 14 + origin.left, y - 14 - h + origin.top];
          return left < b.right + 6 && left + w > b.left - 6 && top < b.bottom + 4 && top + h + 14 > b.top - 4;
        });
        for (const { id } of hellosRef.current) {
          const el = bubbles.current.get(id);
          if (!el) continue;
          const at = placeById.get(id).at;
          const [x, y] = globe.projection(at) ?? [-999, -999];
          const w = el.offsetWidth;
          const fits = x > 10 && x + w < globe.w && y > 60 && y < globe.h - 20;
          const show = fits && globe.visible(at, 0.3) && id !== globe.selected && !blocked(x, y, w, el.offsetHeight) && !placed.some(([a, b, c]) => x < a + c + 14 && a < x + w + 14 && Math.abs(y - b) < 58);
          if (show) placed.push([x, y, w]);
          el.style.translate = `${x}px ${y}px`;
          el.dataset.show = show;
        }
      },
    });
    globe.current = g;
    return () => g.destroy();
  }, [onSelect]);

  // Light the world.
  useEffect(() => {
    const unlocked = new Set(previewed?.unlocked);
    globe.current.light((id) => (unlocked.has(id) ? COLORS.preview : COLORS.tier[world.scores.get(id).tier]));
  }, [world, previewed]);

  // Added a language? Turn to the biggest place that speaks it.
  useEffect(() => {
    const before = lastSpoken.current;
    lastSpoken.current = spoken;
    const fresh = spoken.find((id) => !before?.includes(id));
    if (!fresh) return;
    const home = places
      .map((p) => ({ p, reach: p.pop * ((p.langs.find((l) => l[0] === fresh)?.[1] ?? 0) / 100) }))
      .sort((a, b) => b.reach - a.reach)[0].p;
    onSelect(null);
    globe.current.flyTo(home.at);
  }, [spoken, onSelect]);

  useEffect(() => { if (previewed?.unlocked.length) globe.current.flyTo(placeById.get(previewed.unlocked[0]).at); }, [previewed]);
  useEffect(() => {
    globe.current.select(selected);
    if (!selected) return;
    // On wide screens the card sits over the lower half, so aim below the country to lift it clear.
    const [lon, lat] = placeById.get(selected).at;
    globe.current.flyTo([lon, phone.matches ? lat : lat - 24]);
  }, [selected]);
  useEffect(() => { globe.current.setHold(Boolean(selected || previewed || mode === "away")); }, [selected, previewed, mode]);
  useEffect(() => { globe.current.setView(view); }, [view]);

  const tipScore = tip && world.scores.get(tip.id);
  return (
    <section className="world" data-mode={mode} aria-label="World map">
      <canvas ref={canvas} role="img" aria-label={spoken.length ? `Globe with ${world.talkable} places lit up where you could get by. The same places are listed under Your places.` : "A globe waiting to light up"} />
      <div className="hellos" aria-hidden="true">
        {hellos.map((h) => (
          <div key={h.id} className="hello" data-show="false" ref={(el) => { el ? bubbles.current.set(h.id, el) : bubbles.current.delete(h.id); }}>
            <span lang={h.lang} dir="auto">{h.text}</span>
          </div>
        ))}
      </div>
      {tip && !selected && placeById.has(tip.id) && (
        <div className="tip" style={{ translate: `${tip.at[0]}px ${tip.at[1]}px` }}>
          {placeById.get(tip.id).name}{spoken.length > 0 && <span>{TIERS[tipScore.tier]?.label ?? "Tricky"}</span>}
        </div>
      )}

      <div className="world-tools">
        <div className="pills" role="group" aria-label="Map style">
          <button aria-pressed={view === "globe"} onClick={() => setView("globe")}>Globe</button>
          <button aria-pressed={view === "map"} onClick={() => setView("map")}>Flat map</button>
        </div>
        <div className="zoom">
          <button aria-label="Zoom in" onClick={() => globe.current.zoomBy(1.6)}><Icon name="plus" /></button>
          <button aria-label="Zoom out" onClick={() => globe.current.zoomBy(1 / 1.6)}><Icon name="minus" /></button>
        </div>
      </div>
      {spoken.length > 0 && !selected && (
        <ul className="legend" data-preview={Boolean(previewed)}>
          {previewed
            ? <li><i style={{ background: COLORS.preview }} />{previewed.unlocked.length ? `${languageById.get(previewed.id).name} would open these up` : `${languageById.get(previewed.id).name} adds people, not new places`}</li>
            : [3, 2, 1].map((t) => <li key={t}><i style={{ background: COLORS.tier[t] }} />{TIERS[t].label}</li>)}
        </ul>
      )}
      {selected && <CountryCard key={selected} {...{ id: selected, spoken, relatives, score: world.scores.get(selected), onClose: () => onSelect(null), onAdd }} />}
    </section>
  );
}
