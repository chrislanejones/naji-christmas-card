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
| Card that opens and closes | Done |
| Name from the link | Done, on the cover |
| Cursive lettering in 3D | Done: "Merry Christmas" on candy canes, "from Chris, Becky and Naji" on a snowbank |
| 3D world | **Stand-in**: ring road, pine, falling snow, drag to look around |
| Naji | **Ready** in `src/Naji.tsx`, but the card still shows the box horse |
| Other pages | Not started |

## The lettering

Built in Blender, in `~/repo-tools/blender-tools/projects/naji`. To change the words, run this there:

```sh
./make_greeting.sh --top "Merry Christmas" --low "from Chris, Becky and Naji"
```

It writes `public/greeting.glb` (under 0.5 MB). The cover uses the same font, Pacifico.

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

Next for the card: swap `<StandInHorse />` in `src/World.tsx` for `<Naji />`, then bring in the farm.
`web_farm.py` in the Naji folder makes a light farm with the sunlight painted in, and the film's
camera moves as plain numbers. It has only had a quick, low-quality test.

## Putting it online

| Where | Notes |
|---|---|
| `christmas.chrislanejones.com` | Cleanest link to text someone |
| `chrislanejones.com/christmas/` | Also works, the build uses relative paths |

- `pnpm build` makes the `dist` folder to upload.
- Needs a preview picture for text messages (an `og:image`). A render of Naji in his hat
  would do it. The preview will say the same thing for everyone unless a server fills in
  the name.
