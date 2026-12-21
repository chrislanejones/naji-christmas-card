# Christmas card notes

A Merry Christmas card on the web. You click it, it opens, and Naji runs around his
snowy 3D world. Started 12-19-2026.

## Run it

```sh
pnpm dev
```

Then open http://localhost:5173/?to=Bob

## What works now

| Piece | State |
|---|---|
| Cover | One big button: Naji in his hat, the name, "Click the card to open" (phones say Tap) |
| Loading | A wreath where the signature will be, lighting an eighth at a time as the files arrive. The show starts as soon as the farm is ready and the wreath fades off it |
| The run | **Done**: the first run, then 3 laps with a hop over the fence's bottom rail. The greeting settles at about 33 s and he stops at the water trough at about 54 s |
| Naji | The real one, with his Santa hat and red blanket, lit live |
| Farm | Baked in Blender, the U road, falling snow |
| Greeting | Written into the snow by a pen as the camera rises: "Merry Christmas / from Chris, Becky and Naji" |
| Buttons | Close (always), Skip to greeting (while it plays), then Replay, Explore, Meet Naji, How this was made (top left, clear of him) |
| Explore | Ride Naji round the farm: arrow keys or WASD, a thumb pad on phones, drag to look. Back to card or Escape |
| How this was made | The whole card turns over (it's hard board, with the battery on the back): the card's insides drawn on the left, the notes on the right |
| The wire | The wire from the back page runs round the farm along the outside edge of his road |
| Reduced motion | Opens straight on the greeting, no laps (he stands at the water trough), snow stands still, the card swaps sides without turning |
| No WebGL or a failed download | A picture of the greeting, the words as text, Try again |
| Other pages | The two small panels. The measuring page is not started |

## Scene 3: what happens

| Seconds | You see |
|---|---|
| 0 | Low by the barn, the doors nearly shut, the snow falling |
| 2.4 to 3.4 | The doors slide apart, like automatic doors |
| 3 to 5 | Naji comes out of the barn and through the gate |
| 5 to 12 | The camera rides beside him round the U and past the hay |
| 12.6 to 16.6 | Up by the field fence for the back stretch, then down low as he hops the bottom rail (16.6) |
| 17.8 to 23 | Lap 2 close-ups, about 2 s each: his face and hat, his hooves kicking up snow, beside him with the blanket |
| 23.1 | The camera rises |
| 24.8 | The words start writing themselves in, top line first |
| 27 to 32.8 | High over the farm, then it turns until the words fill the card |
| 32.8 on | It holds on the greeting. He passes at its lower-left and lower-right edges, never over the words, and hops at 27.3 and 38.1 |
| About 54 | Naji stops at the water trough |

- Where his hay was there is now a black plastic water trough, iced over, with an empty milk
  jug floating in it (half full of frozen water, no label). Horses knock the jug with their noses
  to break the ice, so it sits in a patch of open water. He stops and looks at it; he doesn't drink.
- The clock keeps counting after the greeting settles (`TIME.end`), until he stands at the water trough.
  Skip jumps to the greeting at any point and he finishes his laps underneath it.
- All the timing lives in `src/show.ts` (`TIME`, `LAPS`), and the shot marks are worked out from
  his run in `src/director.ts`. One clock drives everything, and React never redraws per frame.
- Blends between shots near him swing round him (angle, distance and height about his spot),
  so the camera never passes through him. Checked every 0.05 s from 3.5 to 24 s.
- The words fill the card with at least 8% of room at each side. An upright phone gets its own,
  higher view.

## The lettering and the farm

Built in Blender, in `~/repo-tools/blender-tools/projects/naji`. To rebuild everything the card
downloads, run this there:

```sh
./make_card.sh
```

It bakes the light into the farm and copies these into `public/` (about 3 minutes on the GPU,
over an hour on the CPU):

| File | What | Size |
|---|---|---|
| `farm.glb` | The farm, with the light painted on | **983 KB** |
| `greeting.glb` | The felt words, and when the pen reaches each part | **209 KB** |
| `card-shade.png` | The words' shadow on the snow | 141 KB |
| `scene.json` | His road and his run, frame by frame | 29 KB |
| `naji.glb` | Naji, with his hat and blanket | 652 KB |
| `opening.jpg`, `naji-hat.jpg`, `reveal-*.jpg` | Loading picture, cover art, the fallback greeting | 23 to 57 KB each |

To change the words, see the top of `card_naji.py` in the Naji folder. The cover uses the same
font, Pacifico.

The signature says "from Chris, Becky and Naji" since 12-21-2026. The second line is a little
smaller so it still fits beside the road.

## The arrow-key field

A quick page for trying Naji out, not part of the card. Run `pnpm dev`, then open
http://localhost:5173/play.html

| Do this | Happens |
|---|---|
| Hold an arrow key | He turns and gallops that way on the screen |
| Let go | He slows down and stands |
| Drag, scroll | Look around, zoom |

- To delete it, remove `play.html` and `src/play.tsx`. Keep `src/Naji.tsx`: the card needs it next.
- `pnpm build` leaves it out, so it never goes online with the card.
- The outdoor background downloads from the internet (1.6 MB) the first time.

## Names in the link

| Link | Cover says |
|---|---|
| `/` | Merry Christmas |
| `/?to=Bob` | Merry Christmas, Bob |
| `/?to=Bob+and+Sarah` | Merry Christmas, Bob and Sarah |

- Use `+` for a space.
- Only letters, spaces and simple punctuation get through, 40 characters at most.
- Anyone can change the name in the link, so keep private things out of it.
- Idea: put the name inside the 3D world too. Export one felt letter per file from Blender,
  then the page can spell any name.
- Idea: `&from=` or a short message per person.

## Pages to make

| Page | What goes on it |
|---|---|
| The card | What's here now, with the real Naji and his set |
| How I was made | The real horse, the felt, the skeleton, the stitches, the gallop |
| Measuring | Photo holding a credit card up to his body for scale |

### The measuring joke

I used a credit card, even though horses are measured in **hands**, and I have two of
those with me at all times. Gotta love English measurements.

| Unit | Size |
|---|---|
| 1 hand | **4 in** |
| 1 credit card, long side | 3.37 in |
| 1 hand in credit cards | about 1.2 |
| The Blender Naji, at the withers | about **14.1 to 14.3 hands**, or 17 credit cards |
| The **real** Naji, measured from two card photos | about **14 hands**, give or take 2 inches, or 16 to 17 credit cards |

- "14.2 hands" means 14 hands and 2 inches, not 14 and two tenths.
- The height is read off the 3D model. Swap in the real number if you know it.
- **Cover the card number** before the photo goes online. An old gift card works too.

## The web Naji

Built from the farm copy in `~/repo-tools/blender-tools/projects/naji`. To rebuild him, run this there:

```sh
./make_web.sh
```

| | In Blender | On the web |
|---|---|---|
| Triangles | about 630,000, plus all his fur | **39,000** |
| Hair | Real strands | 1,200 flat ribbons |
| Moves | The whole farm run | Gallop and stand, blended live |
| File | 153 MB with the farm | **0.64 MB** (`public/naji.glb`) |

The arrow-key page and the card share `src/Naji.tsx`. The card drives him from `scene.json`.

## Checked on 12-21-2026

Playwright in Chromium, on this laptop, without a real graphics card (SwiftShader). Speed numbers from it don't mean anything.

| Check | Result |
|---|---|
| Stays closed until you open it | Pass |
| Cover is one button with the name and the hint | Pass |
| Desktop says Click, phones say Tap | Pass |
| Enter and Space open it once | Pass |
| Close goes back to the same cover, focus too | Pass |
| Skip lands on the greeting | Pass |
| Replay twice starts from the top | Pass |
| Panels open, close, and give focus back | Pass |
| The greeting is in the page as text | Pass |
| Reduced motion opens on the greeting | Pass |
| Failed download shows the fallback, Try again loads it | Pass |
| Opened while still loading, waits, then plays | Pass |
| 390 × 844, 844 × 390, a long name at 390 | Pass |
| Turning the phone halfway through | Pass, it keeps playing |
| Arrow-key page | Pass, no errors |
| Side room at the end, 5 screen sizes | Pass, **8.5%** each side |
| The built copy served from `/christmas/` | Pass, every file loads |

Not checked yet:

- A real iPhone and Android phone.
- A real graphics card for the frame rate.
- A real web host. The subfolder check ran on this laptop.

## Code notes

- `eslint.config.js` turns off one React rule (`react-hooks/immutability`) for `World.tsx`,
  `Naji.tsx`, `Kicks.tsx` and `Wire.tsx`. Three.js objects change every frame on purpose, and that
  rule can't tell.
- Downloads go through `src/downloads.ts`, which counts bytes against the sizes Vite reads from
  `public/` at build time, so the wreath shows real progress without loading three.js.
- Explore reuses Naji's steering (`steer()` in `src/Naji.tsx`) and keeps him on the farm with
  `src/explore.ts`: a height grid from the `Farm ground` triangles, the farm's edge and the barn
  walls (the aisle is open from the big doors). Fences he can run through.
- The wire's color lives in `src/wire.ts`, shared by the back page and the farm.
- The 3D part is one big download (about 1 MB, 272 KB zipped). Vite warns about its size. It loads
  only after the cover is up.

## Putting it online

| Where | Notes |
|---|---|
| `christmas.chrislanejones.com` | Cleanest link to text someone |
| `chrislanejones.com/christmas/` | Also works, the build uses relative paths |

- `pnpm build` makes the `dist` folder to upload. Nothing is online yet.
- Needs a preview picture for text messages (an `og:image`). A render of Naji in his hat
  would do it. The preview will say the same thing for everyone unless a server fills in
  the name.
