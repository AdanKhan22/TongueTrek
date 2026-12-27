# TongueTrek

**Where in the world can you talk?** Add the languages you speak and a globe lights up with the places where you can chat.

**[Try it live](https://adankhan22.github.io/TongueTrek/)**

![TongueTrek with English and Urdu added](docs/screenshot.png)

I started this in February 2024 as my second project while learning to code. The answers only ever showed up in the browser console, and then I left it. Now I'm rebuilding it into what I always wanted it to be. The original is still on the `master` branch.

## What it does

- **Lights up your world.** Drag the globe, zoom with the mouse wheel, or unroll it into a flat map.
- **Says how easy it would be.** Places are "Easy", "You'll manage" or "Bring a phrasebook", based on how many locals share a language with you.
- **Counts close relatives.** Urdu speakers can usually chat in Hindi, so India counts too. You can switch this off.
- **Shows what to learn next.** See which language would open up the most new places or people.
- **Teaches you hello.** Pick a country for a greeting and a thank you, read aloud if your device has the voice.
- **Makes a postcard.** Save your map as an image, or share a link that opens it.

## Run it

```bash
npm install
npm run dev
```

| Command | What it does |
| --- | --- |
| `npm test` | Tests the matching engine |
| `npm run lint` | Checks the code |
| `npm run data` | Rebuilds the language and map data |
| `npm run deploy` | Builds and publishes to GitHub Pages |

## Where the numbers come from

Speaker shares come from [Unicode CLDR](https://cldr.unicode.org/) and include second-language speakers. For some countries CLDR reports who could read an official language, not who speaks it. Where a published survey was far lower, `scripts/build-data.mjs` uses the survey and lists every correction.

They are estimates. If you speak several languages, nobody publishes how much their speakers overlap, so the app assumes they mix evenly.

Shapes are from [Natural Earth](https://www.naturalearthdata.com/) via `world-atlas`, flags from [flag-icons](https://flagicons.lipis.dev/), and the logo lettering is based on Fredoka (SIL Open Font License).
