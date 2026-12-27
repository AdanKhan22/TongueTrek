import { useEffect, useMemo, useRef, useState } from "react";
import "./postcard.css";
import Icon from "../Common/Icon.jsx";
import { drawPostcard } from "./drawPostcard.js";
import { bigNumber, languageById } from "../../lib/engine.js";

export default function Postcard({ spoken, world }) {
  const canvas = useRef(null);
  const [copied, setCopied] = useState("");
  const names = useMemo(() => spoken.map((id) => languageById.get(id).name), [spoken]);

  useEffect(() => {
    let live = true;
    const draw = () => live && canvas.current && drawPostcard(canvas.current, { names, world });
    draw(); // straight away, then again once the lettering has loaded
    Promise.all(["800 60px", "600 30px"].map((f) => document.fonts.load(`${f} "Be Vietnam Pro"`))).then(draw, draw);
    return () => { live = false; };
  }, [names, world]);

  const download = () => canvas.current.toBlob((blob) => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "my-tonguetrek.png";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
  const copy = async () => {
    try { await navigator.clipboard.writeText(location.href.split("#")[0]); setCopied("Link copied"); }
    catch { setCopied("Copy it from the address bar"); }
    setTimeout(() => setCopied(""), 2500);
  };

  return (
    <section className="section" id="postcard">
      <h2>Send a postcard</h2>
      <p>Your world, ready to show off. The link opens this exact map, so friends can add their own languages.</p>
      <canvas ref={canvas} className="postcard" width="1200" height="630" role="img"
        aria-label={`Postcard: I speak ${names.join(", ")} and can chat with ${bigNumber(world.people)} people`} />
      <div className="postcard-actions">
        <button className="btn" onClick={download}><Icon name="download" /> Save the postcard</button>
        <button className="btn white" onClick={copy}><Icon name={copied === "Link copied" ? "check" : "link"} /> <span aria-live="polite">{copied || "Copy my link"}</span></button>
      </div>
    </section>
  );
}
