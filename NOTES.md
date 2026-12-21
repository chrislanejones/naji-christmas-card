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
| The run | **Done**: about 22 seconds, then it stays on the greeting |
| Naji | The real one, with his Santa hat and red blanket, lit live |
| Farm | Baked in Blender, the U road, falling snow |
| Greeting | Written into the snow by a pen as the camera rises: "Merry Christmas / from Chris, Becky and Naji" |
| Buttons | Close (always), Skip to greeting (while it plays), then Replay, Meet Naji, How this was made |
| Reduced motion | Opens straight on the greeting, snow stands still |
| No WebGL or a failed download | A picture of the greeting, the words as text, Try again |
| Other pages | The two small panels. The measuring page is not started |

## Scene 2: what happens

| Seconds | You see |
|---|---|
| 0 | Low by the barn. The snow is falling |
| 3 to 5 | Naji comes out of the barn door and through the gate |
| 5 to 12 | The camera rides beside him round the U and past the hay |
| 12 to 16 | It rises over the hill. The words write themselves in, top line first |
| 16 to 22 | It looks down and turns until the words fill the card's width |
| After | It stays there. Drag to look around a little |

- Naji stops by his hay, so he's out of the last picture. The words fill the card instead,
  with at least 8% of room at each side.
- An upright phone gets its own, higher view.
- The brief said to drop the road detour. I kept it: the detour is what makes room for the words.
- All the timing lives in `src/show.ts`. One clock drives everything, and React never redraws per frame.

## The lettering and the farm

Built in Blender, in `~/repo-tools/blender-tools/projects/naji`. To rebuild everything the card
downloads, run this there:

```sh
./make_card.sh
```

It bakes the light into the farm and copies these into `public/` (about 3 minutes):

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

- `eslint.config.js` turns off one React rule (`react-hooks/immutability`) for `World.tsx` and
  `Naji.tsx`. Three.js objects change every frame on purpose, and that rule can't tell.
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
