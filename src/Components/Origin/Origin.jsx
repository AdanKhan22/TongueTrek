import "./origin.css";
import { cldrVersion, languages, places } from "../../lib/engine.js";

export default function Origin() {
  return (
    <section className="section origin" id="about">
      <h2>I&rsquo;m remaking my second project</h2>
      <p>
        I started TongueTrek in February 2024, when I was learning to code. The search kind of worked, but the answers
        only ever showed up in the browser console, and then I left it. I found it again on my GitHub, and now
        I&rsquo;m rebuilding it into what I always wanted it to be. This picture has been here since the start.
      </p>
      <img src={`${import.meta.env.BASE_URL}globe.png`} alt="The original TongueTrek illustration: four people greeting each other in different languages across a blue world map" width="1166" height="800" loading="lazy" />
      <details>
        <summary>Where do the numbers come from?</summary>
        <p>
          Speaker shares for {places.length} countries and territories and {languages.length} languages come from{" "}
          <a href="https://cldr.unicode.org/">Unicode CLDR {cldrVersion}</a>. They include people who speak a language as a
          second one, and they are estimates: some countries count carefully, others rarely.
          Where a survey clearly disagreed with CLDR, I used the survey.
        </p>
        <p>
          If you speak several languages, nobody publishes how much their speakers overlap, so I assume they mix evenly.
          &ldquo;Easy&rdquo; means at least 6 in 10 people, &ldquo;You&rsquo;ll manage&rdquo; at least 3 in 10. Cities and tourist
          spots are often easier than the average suggests.
        </p>
        <p>
          Shapes are from <a href="https://www.naturalearthdata.com/">Natural Earth</a>, which draws borders as they are
          controlled on the ground. They aren&rsquo;t a statement about who should own what.
        </p>
      </details>
      <p className="made">I&rsquo;m Adan. You can follow the rebuild <a href="https://github.com/AdanKhan22/TongueTrek">on GitHub</a>.</p>
    </section>
  );
}
