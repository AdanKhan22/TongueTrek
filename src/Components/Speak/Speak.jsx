import { useEffect, useId, useMemo, useRef, useState } from "react";
import "./speak.css";
import Icon from "../Common/Icon.jsx";
import { phone } from "../../lib/phone.js";
import { bigNumber, languageById, relativesOf, searchLanguages, worldPopulation } from "../../lib/engine.js";

const name = (id) => languageById.get(id).name;

function useRolling(target) {
  const [shown, setShown] = useState(target);
  const from = useRef(target);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { from.current = target; setShown(target); return; }
    const start = from.current;
    const t0 = performance.now();
    let raf = requestAnimationFrame(function tick(t) {
      const k = Math.min((t - t0) / 900, 1);
      from.current = start + (target - start) * (1 - (1 - k) ** 4);
      setShown(from.current);
      if (k < 1) raf = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(raf);
  }, [target]);
  return shown;
}

const outOf = (people) => {
  const n = worldPopulation / people;
  return n < 1.5 ? "most people" : n < 2.500 ? "every second person" : `1 in ${Math.round(n)} people`;
};

export default function Speak({ spoken, relatives, world, onAdd, onRemove, onRelatives }) {
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState(false);
  const input = useRef(null);
  const listId = useId();
  const people = useRolling(world.people);
  const found = useMemo(() => searchLanguages(query, spoken), [query, spoken]);
  const showList = open && query.trim() !== "";

  const quick = useMemo(() => {
    const mine = (navigator.languages ?? []).map((l) => l.split("-")[0].toLowerCase()).map((l) => (l === "nb" || l === "nn" ? "no" : l));
    return [...new Set([...mine, "en", "ur", "es", "fr", "ar", "hi", "zh"])].filter((id) => languageById.has(id));
  }, []);
  const suggestions = quick.filter((id) => !spoken.includes(id)).slice(0, 5);

  const choose = (id) => {
    onAdd(id);
    setQuery("");
    setActive(0);
    if (phone.matches) {
      // Put the keyboard away and go watch the globe light up.
      input.current?.blur();
      scrollTo({ top: 0 });
    } else input.current?.focus({ preventScroll: true });
  };
  const onFocus = () => {
    setOpen(true);
    // Leave room for the suggestions above the on-screen keyboard, once it has slid in.
    if (phone.matches || innerHeight <= 500) setTimeout(() => document.activeElement === input.current && input.current.parentElement.scrollIntoView({ block: "start" }), 250);
  };
  const onKey = (e) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      setOpen(true);
      if (found.length) setActive((a) => (a + (e.key === "ArrowDown" ? 1 : found.length - 1)) % found.length);
    } else if (e.key === "Enter" && !e.nativeEvent.isComposing) {
      e.preventDefault();
      if (found[active]) choose(found[active].id);
    } else if (e.key === "Escape") setOpen(false);
    else if (e.key === "Backspace" && !query && spoken.length) onRemove(spoken.at(-1));
  };
  const kin = [...relativesOf(spoken)];

  return (
    <section className="speak" id="top">
      {spoken.length ? (
        <>
          <h1>You can chat with <em>{bigNumber(people)}</em> people.</h1>
          <p className="lead">
            That&rsquo;s about {outOf(world.people)} on Earth. You&rsquo;d get by in{" "}
            <b>{world.talkable} {world.talkable === 1 ? "place" : "countries and territories"}</b>.
          </p>
        </>
      ) : (
        <>
          <h1>Where in the world can you talk?</h1>
          <p className="lead">Add the languages you speak and watch the places where you can chat light up.</p>
        </>
      )}
      <p className="sr" role="status">
        {spoken.length ? `${bigNumber(world.people)} people, ${world.talkable} places.` : ""}
      </p>

      <div className="speak-bubble" onClick={(e) => e.target === e.currentTarget && input.current.focus()}>
        <label htmlFor="speak-input">I speak</label>
        {spoken.map((id) => (
          <button key={id} className="chip" onClick={() => onRemove(id)} aria-label={`Remove ${name(id)}`}>
            {name(id)} <Icon name="close" size={16} />
          </button>
        ))}
        <input
          id="speak-input" ref={input} type="text" autoComplete="off" autoCorrect="off" autoCapitalize="off" enterKeyHint="done" spellCheck="false"
          role="combobox" aria-expanded={showList} aria-controls={listId} aria-autocomplete="list"
          aria-activedescendant={showList && found[active] ? `${listId}-${found[active].id}` : undefined}
          placeholder={spoken.length ? "and…" : "Urdu, Spanish…"}
          value={query}
          onChange={(e) => { setQuery(e.target.value); setActive(0); setOpen(true); }}
          onFocus={onFocus} onBlur={() => setOpen(false)} onKeyDown={onKey}
        />
        <ul id={listId} role="listbox" aria-label="Languages" className="options" hidden={!showList}>
          {found.map((l, i) => (
            <li key={l.id} id={`${listId}-${l.id}`} role="option" aria-selected={i === active}
              onPointerDown={(e) => e.preventDefault()} onPointerMove={() => setActive(i)} onClick={() => choose(l.id)}>
              <b>{l.name}</b>
              <span lang={l.id} dir="auto">{l.native}</span>
              <small>{bigNumber(l.total)} speakers</small>
            </li>
          ))}
          {!found.length && <li className="none">We don&rsquo;t know that one. Check the spelling, or try its English name.</li>}
        </ul>
      </div>

      <div className="quick">
        <span>Quick add</span>
        <div className="pills">
          {suggestions.map((id) => (
            <button key={id} onClick={() => onAdd(id)}>{name(id)}</button>
          ))}
        </div>
      </div>

      {kin.length > 0 && (
        <label className="kin">
          <input type="checkbox" checked={relatives} onChange={(e) => onRelatives(e.target.checked)} />
          <span>Count close relatives. {kin.slice(0, 2).map(([rel, own]) => `${name(own)} speakers can usually chat in ${name(rel)}`).join(", and ")}.</span>
        </label>
      )}
      {spoken.length > 0 && <a className="btn go" href="#places">Show me where</a>}
    </section>
  );
}
