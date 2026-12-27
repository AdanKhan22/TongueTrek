import { useEffect, useRef } from "react";
import "./country.css";
import Flag from "../Common/Flag.jsx";
import Icon from "../Common/Icon.jsx";
import { TIERS, bestFor, bigNumber, inTen, languageById, placeById } from "../../lib/engine.js";
import { phrasesFor, say, useVoice } from "../../lib/speech.js";

const name = (id) => languageById.get(id).name;

function Phrase({ lang, text, sound, meaning }) {
  const voice = useVoice(lang);
  return (
    <li>
      <span>{meaning}</span>
      <b lang={lang} dir="auto">{text}</b>
      {sound && <i>{sound}</i>}
      {voice && <button aria-label={`Hear “${meaning}” in ${name(lang)}`} onClick={() => say(text, lang)}><Icon name="sound" /></button>}
    </li>
  );
}

export default function CountryCard({ id, spoken, relatives, score, onClose, onAdd }) {
  const place = placeById.get(id);
  const card = useRef(null);
  const best = bestFor(place, spoken, relatives);
  const via = new Map(score.via.map((v) => [v.id, v]));
  const local = place.langs.find(([l]) => phrasesFor(l) && !spoken.includes(l) && l !== "en") ?? place.langs.find(([l]) => phrasesFor(l));
  const [hello, thanks, helloSound, thanksSound] = local ? phrasesFor(local[0], id) : [];

  useEffect(() => {
    const esc = (e) => e.key === "Escape" && onClose();
    addEventListener("keydown", esc);
    return () => removeEventListener("keydown", esc);
  }, [onClose]);

  return (
    <article className="country" ref={card} aria-label={place.name}>
      <button className="country-close" onClick={onClose} aria-label="Close"><Icon name="close" /></button>
      <header>
        <Flag id={id} size={52} />
        <div>
          <h3>{place.name}</h3>
          <p>{bigNumber(place.pop)} people</p>
        </div>
      </header>
      {spoken.length > 0 && (
        <p className="verdict" data-tier={score.tier}>
          <b>{TIERS[score.tier]?.label ?? "Tricky"}.</b>{" "}
          {score.share >= 0.95 ? "Almost everyone here can chat with you." : score.share < 0.01 ? "Hardly anyone here shares a language with you yet." : `About ${inTen(score.share)} people here can chat with you.`}
        </p>
      )}
      <div className="country-body">
        <ul className="spoken">
          {place.langs.slice(0, 4).map(([l, percent]) => (
            <li key={l} data-yours={via.has(l)}>
              <span>{name(l)}{via.get(l)?.thanksTo && <small> via your {name(via.get(l).thanksTo)}</small>}</span>
              <span>{percent < 1 ? "<1" : Math.round(Math.min(percent, 100))}%</span>
              <i style={{ "--w": Math.min(percent, 100) / 100 }} />
            </li>
          ))}
        </ul>
        {local && (
          <ul className="phrases" aria-label={`Handy ${name(local[0])}`}>
            <Phrase lang={local[0]} text={hello} sound={helloSound} meaning="Hello" />
            <Phrase lang={local[0]} text={thanks} sound={thanksSound} meaning="Thanks" />
          </ul>
        )}
      </div>
      {best && (
        <p className="boost">
          <span>With {name(best.id)}, that becomes <b>{inTen(best.share)}</b>.</span>
          <button className="btn small" onClick={() => onAdd(best.id)}>Add {name(best.id)}</button>
        </p>
      )}
    </article>
  );
}
