# Merry Christmas from Naji

A Christmas card you open in the browser. It unfolds into a small 3D farm where Naji, a chestnut horse in a Santa hat,
gallops round the snow and writes the greeting. Then you can take the reins and ride him yourself.

**[Open the card](https://christmas.chrislanejones.com)**

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/readme/naji.webp" alt="Naji, a chestnut horse in a Santa hat and a red quilted blanket, on a snowy lane in front of a red barn with Christmas lights">
      <br><b>Meet Naji</b><br>He pulls up, looks round at you and breathes out. Snow settles on his back while he stands.
    </td>
    <td width="50%" valign="top">
      <img src="docs/readme/greeting.webp" alt="The farm from above, with Merry Christmas from Chris, Becky, Naji (the horse) and the cats written in red icing on the snow">
      <br><b>The greeting</b><br>He gallops the words into the snow, in red icing with white sprinkles.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/readme/hens.webp" alt="Hens in the snow, with their footprints, by their little red hen house and a brown fence">
      <br><b>The hens</b><br>Five of them, with opinions. They scatter if he comes too fast.
    </td>
    <td width="50%" valign="top">
      <img src="docs/readme/farm.webp" alt="Snowy hay bales by the lane, a trailer with its ramp down, a white farmhouse and a silo behind, and red letters in the snow">
      <br><b>Explore</b><br>Knock over the hay, walk up the trailer's ramp, crack the ice, and look for the hidden treat.
    </td>
  </tr>
</table>

## Run it

You need Node and [pnpm](https://pnpm.io).

```bash
pnpm install
```

```bash
pnpm dev
```

| Command | What it does |
|---|---|
| `pnpm build` | Puts the finished site in `dist` |
| `pnpm typecheck` and `pnpm lint` | Check the code |
| `pnpm test` | Unit tests: the clock, where you are, his run, riding, the ground, putting the farm back, easing off |
| `pnpm test:browser` | The whole card in Chromium, by keyboard, mouse and touch, on six phone sizes, with failures and leaks. Once first: `pnpm exec playwright install chromium` |
| `node tests/measure.mjs` | Counts draws, triangles, frame times and hitches, with `pnpm dev` running |

## How it is made

- React, [React Three Fiber](https://r3f.docs.pmnd.rs) and three.js, in TypeScript, built with Vite.
- Naji and the farm were modeled in Blender. The firs, leaves, feathers, buckles and snow are drawn by code while the card
  opens, so they add nothing to download but the code itself.
- The songs are traditional carols. The other sounds, from hooves to hens, are made in the browser.
- Every device gets the whole card. If frames get slow, it draws a little less sharp, then with less snow and a plainer background, and brings it back when it can (`src/steady.ts`). If that is not enough, it offers a still picture.
- It counts visits with Google Analytics, by the random code in each link, never a name (`src/count.ts`).
- Opening a card tells my own private list that it was opened (`tellOpened` in `src/link.ts`).
- It works with a keyboard, a mouse or two thumbs, and it keeps still if your device asks for less motion.

## Where things are

```text
christmas-card/
├── index.html              the page
├── play.html               a bare field for trying Naji out (dev only)
├── src/
│   ├── main.tsx            starts here: whose card is it?
│   ├── App.tsx             the page around the 3D view
│   ├── page/               its parts
│   │   ├── flow.ts         where you are in the card: one pure reducer
│   │   ├── Cover.tsx       the closed card
│   │   ├── Bar.tsx         every button
│   │   ├── Hints.tsx       how to ride, how to look round
│   │   ├── Fallback.tsx    the picture card, when there is no 3D
│   │   └── useMusic.ts, useFade.ts
│   ├── World.tsx           the canvas. All of three.js loads behind it
│   ├── world/              the farm, put together
│   │   ├── Farm.tsx        makes the parts and calls them in order each frame
│   │   ├── clock.ts        moves the one clock
│   │   ├── showRun.ts      Naji's run in the show
│   │   ├── riding.ts       riding him: reins.ts, bumps.ts, hop.ts, seat.ts
│   │   ├── cardCamera.ts   the camera in the show
│   │   ├── rideCamera.ts   the camera down there with him
│   │   ├── yard.ts         all he can knock about, and putting it back
│   │   └── Land, Light, Snow, Words, Depth, Ease, Lost (.tsx)
│   ├── show.ts             the clock's times, and what Restart and the rest do to it
│   ├── director.ts         the camera shots, worked out from his run
│   ├── explore.ts          the ground's height and what is solid
│   ├── quality.ts          how much a device gets, with device.ts and steady.ts
│   ├── count.ts            counts visits, and never says whose
│   ├── Naji.tsx            the horse, with gaits.ts, legs.ts, alive.ts, ears.ts, strands.ts ...
│   ├── Hens.tsx, Trailer.tsx, Outhouse.tsx ...   one file for each thing on the farm
│   └── sound.ts            the songs, and every other sound made from nothing
├── public/                 models, pictures, songs, and scene.json: his road and all that is solid
├── tests/
│   ├── unit/               Vitest
│   ├── browser/            Playwright
│   └── measure.mjs         what the card costs
├── tools/                  what turns Blender's files into the small ones in public/
└── docs/
    ├── architecture.md     how it fits together, the frame order, who owns what
    ├── object-inventory.md everything on the farm and what it costs
    ├── measurements.md     before and after each big change
    └── adr/                decisions, and why
```

New here? Start with [docs/architecture.md](docs/architecture.md). [NOTES.md](NOTES.md) has the small details of every thing on the farm.
