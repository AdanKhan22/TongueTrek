import { useCallback, useEffect, useMemo, useState } from "react";
import Navbar from "./Components/Navbar/Navbar.jsx";
import Speak from "./Components/Speak/Speak.jsx";
import World from "./Components/World/World.jsx";
import Places from "./Components/Places/Places.jsx";
import LearnNext from "./Components/LearnNext/LearnNext.jsx";
import Postcard from "./Components/Postcard/Postcard.jsx";
import Origin from "./Components/Origin/Origin.jsx";
import { exploreWorld, languageById, nextLanguages } from "./lib/engine.js";

const fromUrl = () => {
  const q = new URLSearchParams(location.search);
  const spoken = [...new Set((q.get("speak") ?? "").split(","))].filter((id) => languageById.has(id));
  return { spoken, relatives: q.get("relatives") !== "0" };
};

export default function App() {
  const [{ spoken, relatives }, setTrip] = useState(fromUrl);
  const [selected, setSelected] = useState(null);
  const [preview, setPreview] = useState(null);

  // The URL is the save file: refresh it, bookmark it, send it to a friend.
  useEffect(() => {
    const q = new URLSearchParams();
    if (spoken.length) q.set("speak", spoken.join(","));
    if (!relatives) q.set("relatives", "0");
    const search = q.toString().replaceAll("%2C", ",");
    history.replaceState(null, "", `${location.pathname}${search && `?${search}`}${location.hash}`);
  }, [spoken, relatives]);

  const world = useMemo(() => exploreWorld(spoken, relatives), [spoken, relatives]);
  const next = useMemo(() => nextLanguages(spoken, relatives), [spoken, relatives]);
  const previewed = preview && next.find((n) => n.id === preview);

  const add = useCallback((id) => {
    setPreview(null);
    setTrip((t) => (t.spoken.includes(id) ? t : { ...t, spoken: [...t.spoken, id] }));
  }, []);
  const remove = useCallback((id) => {
    setPreview(null);
    setTrip((t) => ({ ...t, spoken: t.spoken.filter((x) => x !== id) }));
  }, []);
  const setRelatives = useCallback((on) => setTrip((t) => ({ ...t, relatives: on })), []);

  const started = spoken.length > 0;
  return (
    <>
      <Navbar started={started} />
      <main className="layout">
        <World {...{ spoken, relatives, world, previewed, selected, onSelect: setSelected, onAdd: add }} />
        <div className="story">
          <Speak {...{ spoken, relatives, world, onAdd: add, onRemove: remove, onRelatives: setRelatives }} />
          {started && (
            <>
              <Places {...{ world, selected, onSelect: setSelected }} />
              <LearnNext {...{ next, preview, onPreview: setPreview, onAdd: add }} />
              <Postcard {...{ spoken, world }} />
            </>
          )}
          <Origin />
        </div>
      </main>
    </>
  );
}
