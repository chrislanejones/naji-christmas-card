# Christmas card notes

A Merry Christmas card on the web. You click it, it opens, and Naji runs around his
snowy 3D world. Started 12-19-2026.

## Run it

```sh
pnpm dev
```

Then open http://localhost:5173/?to=Bob&from=Becky

How the code fits together: [docs/architecture.md](docs/architecture.md). What each thing costs: [docs/object-inventory.md](docs/object-inventory.md).
What's left: [docs/whats-left.md](docs/whats-left.md).

## What works now

| Piece | State |
|---|---|
| Cover | A 5 × 7 upright hard card on a green table, its cover standing a little open (more on hover). One big button: Naji in his hat, the name, and along the bottom "Click to open the card, play music and see Naji gallop" (phones say Tap). Up to 22 letters, and most couples, the name fits on one line; longer ones get smaller, then take two. The 3D card copies its front from this one as it takes over (`src/coverPicture.ts`), so nothing moves |
| Opening | The cover swings over to the left like a store card and the camera backs off to about 38°. The card lies open: a 10 × 7 spread, with the farm on a second hard board glued across both pages |
| Loading | A wreath with the percent, lying on the board right where the greeting will write itself in, lighting an eighth at a time. The show starts as soon as the farm is ready: the wreath fades and the farm pops up out of the board part by part |
| The run | **Done**: the first run, then 3 laps with a hop over the striped rail. The greeting settles at 26 s and he stops at the water trough at about 54 s |
| Naji | The real one, with his Santa hat and red blanket, lit live |
| Farm | Baked in Blender, the U road, snow falling over the board (none over the table), cut off at the board's edges |
| Greeting | Written into the snow by a pen as the camera hovers over it: "Merry Christmas / from Chris, Becky, Naji (the horse) and the cats" |
| Buttons | On the greeting: Explore, Meet Naji, About, Restart, Save card, and Music last. While the show plays: Restart, Skip to greeting, Music, and from the C of "Christmas" on Explore too. As the pen starts "cats" all six come up, and a slow ring flashes five times round Explore, or until it is pressed (three times with reduced motion). Restart goes back to the closed card, which waits to be opened again. All squares, icon over word, in one row at the top right; on upright phones two rows of three by the thumb |
| Explore | Ride Naji round the farm: arrow keys or WASD, a thumb pad on phones, drag to look. Phones have a second pad to look around, and Reset view between the two. Riding on, the view also rights itself. Down backs him up slowly. He bumps into trees, the trough and the barn, stops at the fence round the card's edge, hops the striped rail, and knocks the hay over. Visit the barn, in the hint, stands him at the red rope in front of Grandma's nativity, seen from just behind his ears, with one line under it; riding, looking or dragging goes on from there. Back to card or Escape |
| Save card | The card on paper, as a PDF of three Letter pages: the greeting, Chris and Becky, and Naji (`src/Save.tsx`; `public/christmas-card.pdf`, about 0.9 MB, fetched only when pressed). Phones get their share sheet, with Print and Save to Files; everything else downloads it. `node tools/print.mjs` makes it again, needed when the words change |
| Meet Naji | The camera comes down close to Naji and turns round him: a thumb, a mouse, two fingers sideways on a trackpad, the red stick on a ThinkPad (with its middle button) or the arrow keys. Pinch or scroll to come closer. If he is still running he turns an ear to you at once, pulls up, turns his head and breathes out at you; Back to card and he gallops on. The view turns slowly by itself, once he has said hello, until touched (not with reduced motion). Back to card or Escape |
| About | Fourteen short pages that never scroll, from Chris and Becky and how it was made to About Naji, turned with square Back, Previous and Next buttons or the arrow keys. It is on the card itself: the view goes white, the farm goes, and the board's right half turns over onto the left with the battery and the chip on its underside (only for looks). The camera pans, tilts and zooms in on the right page it uncovers, where About is. Phones, tablets and small windows skip all that (`handheld` in `src/device.ts`): white, then the page |
| Text-message preview | `public/preview.jpg`, 1200 × 630 |
| Reduced motion | Opens straight on the greeting, no laps (he stands at the water trough), snow stands still, the card swaps sides without turning |
| No WebGL or a failed download | A picture of the greeting, the words as text, Try again |

## Scene 3: what happens

| Seconds | You see |
|---|---|
| Before 0 | The cover swings open (1.8 s), the camera backs off to the back camera, the wreath loads on the board |
| 0 to 2 | Back camera: the ground rises, then the trees in a wave, the barn, the bushes, the fence and the hay. On upright phones the camera moves in on the barn meanwhile |
| 2.4 to 4 | The camera pans and tilts in close to the barn as the doors slide apart (2.4 to 3.4) |
| 3 to 6.2 | Close: Naji comes out of the barn and down the road |
| 6.2 | Cut to the back camera: the whole farm with him running |
| About 9 to 11.7 | Cut to the hay camera: he goes away round the hay bales and comes back past them. At about 10.4 he brushes the near stack and three bales tip over behind him |
| 11.7 to 12.5 | Back camera, the hill still empty |
| 12.5 to 14.1 | Wide and low: the words start writing themselves in, top line first (done at about 22). "Mer" in front, him coming down the hill behind it |
| 14.1 to 16.6 | Back camera as he comes round to the striped rail |
| 16.6 to 21.6 | As he hops the striped rail, a slow hover up and over the words, ending straight above them |
| 26 on | It holds on the greeting. He runs round the road at its edges, and hops at 27.3 and 38.1 |
| About 54 | Naji stops at the water trough |

- Where his hay was there is now a black plastic water trough, iced over, with an empty milk
  jug floating in it (half full of frozen water, no label). Horses knock the jug with their noses
  to break the ice, so it sits in a patch of open water. He stops and looks at it; he doesn't drink.
- The clock keeps counting after the greeting settles (`TIME.end`), until he stands at the water trough.
  Skip jumps to the greeting at any point and he finishes his laps underneath it.
- All the timing lives in `src/show.ts` (`TIME`, `LAPS`), and the shot marks are worked out from
  his run in `src/director.ts`. One clock drives everything, and React never redraws per frame.
- The camera mostly sits on the back camera, past the card's bottom edge, and cuts in close
  for a couple of seconds at a time (the barn, the hay, the hill), so nobody gets seasick.
- The last view looks straight down (88°) on the words with about 10% of room at each side, so
  a little of his road shows round them.
- The card's size and parts are in `src/card.ts`; the 3D card (boards, cover, shadow, the wreath
  on the board) is `src/CardModel.tsx`. See ADR-003.

## The lettering and the farm

Built in Blender, in a folder of its own that is not in this repo. To rebuild everything the card
downloads, run this there:

```sh
./make_card.sh
```

It bakes the light into the farm and copies these into `public/` (about 3 minutes on the GPU,
over an hour on the CPU):

**Then slim them.** The page needs the slim files: Blender's own have no pop-up or bumping data.
`make_card.sh` still copies its files straight into `public/`, so move them out first:

```sh
mkdir -p ~/card-raw && mv public/{farm,greeting,naji}.glb public/{card-shade.png,scene.json} ~/card-raw/
cd tools && npm install && node slim.mjs ~/card-raw ../public && node clothes.mjs ../public/naji.glb ../public/naji.glb
```

| File | What | From Blender | Slim |
|---|---|---|---|
| `farm.glb` | The farm, with the light painted on | 827 KB | **397 KB** |
| `greeting.glb` | The felt words, and when the pen reaches each part | 1,106 KB | **76 KB** |
| `card-shade.webp` | The words' shadow on the snow (`.png` from Blender) | 144 KB | 73 KB |
| `scene.json` | His road and his run, and what he can bump into, and where the icicles hang | 32 KB | 36 KB |
| `naji.glb` | Naji, with his hat, blanket and its straps | 652 KB | 655 KB |

`tools/slim.mjs` also paints over the black rim and black patches in the ground picture, and tags
every tree, fence, bush and bale. See ADR-004.

`tools/fence.mjs` (run by `slim.mjs`) makes the fence posts plain boxes, drops what is hidden inside them, and
sets the gate's level boards back so they don't flicker: 2,900 triangles to under 1,000.

`tools/yard.mjs` puts in the hen yard and the light hay bales, with their light from Blender. It also takes the caps off
the fence posts and takes out two trees and three bushes (6,750 triangles together). In the Naji folder run
`card_hens.py`, `card_hay.py` and then `yard_bake.py` on `naji-card.blend`, then `node yard.mjs <that folder>/.review/web-card`.
It works on the finished `public/farm.glb`. Not tried yet: `slim.mjs` on a farm baked after `card_hay.py`. It knows a
bale by having over 300 triangles, and the new ones have about 170.

`tools/tail.mjs` runs on `naji.glb` after naji-blender's make_web.sh: it swaps his tail for one made from photos of the real one
(3,672 triangles, was 6,146).

The barn is not from Blender any more: `src/barn.ts` builds it as the page loads, and `src/Barn.tsx` draws its boards, battens and grain.
- `tools/newbarn.mjs` (once, last in the chain, after `barn.mjs`, `stalls.mjs` and `trailer.mjs`) takes the old one out of `farm.glb`:
  walls, roof, snow, stalls, doors and strings of lights. `farm.glb` from commit 8fb2e00 is the one from before it.
- `tools/barnlight.mjs` (15 seconds) works out the new one's light with real rays: sky, sun, snow and the 19 Christmas bulbs, and nothing
  lit inside. It writes `barnLight` to `scene.json`: a color for each corner, a small map for the floor, and which triangles nobody sees.
  **Run it after every change to `src/barn.ts`**, or the light lands on the wrong boards (the console says so).

`tools/doors.mjs` runs before those and makes the barn doors plain boxes: 96 triangles each, was 768.

`tools/gate.mjs` (once, after `ringfence.mjs`) puts a plain metal gate in the fence by the trailer's hitch, chained shut. It never opens; nothing in `scene.json` knows of it.
`tools/icicles.mjs` (after yard.mjs) finds where icicles can hang and writes the list to `scene.json`.
`tools/snow.mjs` (after those) slims the snow on the trees and the barn, and the plain field round the farm.

`tools/ringfence.mjs` (last of all, since 12-23-2026) takes every old fence out, with its shadow and its icicles, and puts
one plain fence round the edge of the card: two brown boards, like the one round the far red barn. It also makes the striped
rail on two X's that Naji hops: a round PVC pipe with a red stripe wound round it. Together 1,002 triangles, where the old fences had 1,230, and one draw and one picture less.
The fence stops nothing by itself: the card's edge already keeps Naji in (`EDGE` in `src/explore.ts`). Its shadow is drawn by
the snow's shader (`RAILS` in `src/road.ts` has the same numbers as the tool).

`tools/trailer.mjs` (after doors.mjs, once, on fresh copies) takes out the fir behind the hay, evens the slope there,
swaps the fir's painted shadow for the trailer's shade, and writes `trailer` to `scene.json`: place, turn, lean and sizes.

His mane and tail are drawn in `src/strands.ts`: whole tips from afar, uneven roots, shine along the strands and a
breeze, at no extra triangles. The 3D view is opaque (`alpha: false`), or the page shows through the hair as pale specks.

`tools/clothes.mjs` dresses Naji: his blanket goes from 6,000 triangles to 1,800, it gets its straps (two
crossed under his belly, one round each hind leg), and his hat gets a plump cuff and pompom. The quilting,
the folds and the fluff are drawn by `src/cloth.ts` with light only, on high and medium devices.

Every stitch on the words was a little pillow of 18 triangles or more. `slim.mjs` retraces each as a flat dash of
four, and thins the letters: 10,000 triangles for the longer line, was 13,300.

| Other file | What | Size |
|---|---|---|
| `naji-cover.webp`, `reveal-*.webp` | Cover art, the fallback greeting | 25 to 56 KB each |

To change the words, see the top of `card_naji.py` in the Naji folder. The cover uses the same
font, Pacifico.

The signature says "from Chris, Becky, Naji (the horse)" and under it "and the cats" since 12-23-2026. New words only need
`web_farm.py -- --card --words` in the Naji folder, then `node slim.mjs <its folder> --words`. The second line is a little
smaller so it still fits beside the road.

## The arrow-key field

A quick page for trying Naji out, not part of the card. Run `pnpm dev`, then open
http://localhost:5173/play.html

| Do this | Happens |
|---|---|
| Hold an arrow key | He turns and gallops that way on the screen |
| Let go | He slows down and stands |
| Drag, scroll | Look around, zoom |

- To delete it, remove `play.html` and `src/play.tsx`. Keep `src/Naji.tsx`: the card needs it.
- `pnpm build` leaves it out, so it never goes online with the card.
- The outdoor background downloads from the internet (1.6 MB) the first time.

## Accessibility

- The closed card says opening it plays music, and its Music button turns that off before opening.
- Everything works with the keyboard. Escape closes About, Explore and the TV's game, and the arrow keys ride Naji.
- A hint goes after 15 seconds, but not while the mouse or the keyboard is on it.
- The focus ring is dark with a light band on both sides, so it shows on snow and in the dark barn. White in the TV's game.
- Screen readers hear who the card is for, that the show is playing, and the greeting. The farm has a written description,
  and going down to him says how to ride. The TV's game says which car, which place and who won. Racing it without seeing it
  isn't possible.
- At 400% zoom every button can be reached, and high contrast (forced colors) draws every button's edge.
- Nothing in the TV's game flashes more than three times a second.
- With reduced motion on, the show is skipped and the greeting is just there.
- On a phone, riding needs a finger on a pad: there is no way to do it with a screen reader or a switch yet.
- Checked with axe-core on every screen on 12-22-2026, and again with the TV's game on 12-24-2026: nothing found. Not tried with a real screen reader yet.

## Everyone's own link

Each person's card is at `christmas.chrislanejones.com/` and eight random characters, like `/7f3a9c2e`.

- Chris makes the links on the website: `/admin`, Christmas Cards. The names are in Convex there, not here.
- `src/link.ts` asks Convex who the code is for. No code, or a wrong one, shows a shut barn (`src/Door.tsx`).
- Opening the card tells Convex (`/christmas/opened`), and the admin page says Opened by that name. Google Analytics gets the rest, by `card_id` (the code): `card_opened`, `greeting_seen`, `card_finished` (watched to the end, not skipped) and the others in `src/count.ts`. Neither counts the admin's own Open button (`?look`).
- If Convex can't be reached within 4 seconds, the card opens without a name.
- The door keeps the names private and the card out of view. It isn't a lock: the card's files are still public.
- Search engines are asked not to list it (`vercel.json`, `index.html`).
- On our own computers there is no door, and `/?to=Bob&from=Becky` puts names on the cover. `?door` tests the door.
- Only letters, spaces and `. , & - '` get through, 40 characters at most.

## The web Naji

Built from the farm copy in the same Blender folder. To rebuild him, run this there:

```sh
./make_web.sh
```

| | In Blender | On the web |
|---|---|---|
| Triangles | about 630,000, plus all his fur | **35,000** |
| Hair | Real strands | 1,200 flat ribbons |
| Moves | The whole farm run | Gallop and stand, blended live |
| File | 153 MB with the farm | **0.64 MB** (`public/naji.glb`) |

The arrow-key page and the card share `src/Naji.tsx`. The card drives him from `scene.json`.

## Checked on 12-21-2026

Playwright in Chromium, on a laptop, without a real graphics card (SwiftShader). Speed numbers from it don't mean anything.

| Check | Result |
|---|---|
| Stays closed until you open it | Pass |
| Cover is one button with the name and the hint | Pass |
| Desktop says Click, phones say Tap | Pass |
| Enter and Space open it once | Pass |
| Close goes back to the same cover, focus too | Pass |
| Skip lands on the greeting | Pass |
| Restart twice starts from the top | Pass |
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

### Everyone gets everything (12-22-2026)

Every device gets the whole card. `src/steady.ts` times the frames as it runs and eases off only what that device can't
keep up with. It uses nothing from this card or three.js, so it can go into other projects as it is.

| Frames a second, over 2 seconds | What happens |
|---|---|
| 55 and up | After 12 smooth seconds one step comes back: snow and shadow first, then sharpness. If that was too much, it waits twice as long next time, up to 4 minutes |
| 40 to 54 | Stays as it is |
| 30 to 39 | A little less sharp: 2, 1.75, 1.5, 1.25, 1 pixels for each one on the page |
| 20 to 29 | Less sharp, half the falling snow and snow bits, and the neighbors plainer |
| Under 20 | Also no neighbors and nothing in the background, only sky and snow, his shadow every second frame, and no lens flare or hoof shades |

- The hens, his breath, the ice, the hay and the trees always stay.
- A new scene, loading, another tab and turning the phone don't count. Nor does the odd slow frame.
- Three hitches of 100 ms or more in five seconds do count, however good the average is. If easing off didn't help, it is undone.
- Under 15 with everything left out, for ten seconds: it offers the still card, once.
- Some phones hold the screen to 30 to save the battery. Drawing less doesn't help there, so it notices and puts it all back.
- `src/quality.ts` guesses only how sharp to start: 2, 1.5 or 1.
- The TV, sign and ball come for everyone when Explore is pressed, except with data saver on.

For testing, `?extras=medium` or `?extras=slow` on the link leaves things out for good. Nobody gets those by themselves:

| | Everyone | Only with `?extras=medium` or `slow` |
|---|---|---|
| Pop-up | The barn folds up like a box, trees swing up from flat, snow shakes off | Each part grows up |
| Hay | He can knock bales about, and the third or fourth good knock breaks one into 6 flakes to kick around. Three tip over in the show | Medium: he can knock them about, but they never break. Slow: solid |
| Barn | Once Explore is pressed: a small framed Naji in his stall, the "Horses > Reindeer" sign, and a 1990s TV (below) | None of it, and nothing downloaded |
| Water tank | Frozen over, cracked only by the jug (`src/IceSheet.tsx`). Each bump runs the cracks further and frees the pieces under them, and more vapor rises. A gallop (4 m/s) once it is cracked, or 8 bumps, knocks it right over, and the water spreads over the snow | Still |
| Hens | Five, round their house behind the barn (`src/Hens.tsx`, `src/flock.ts`). They peck and stroll and run from him. The first one stays near the eggs. In Explore one or two at a time wander toward the field, about 2 m at most, and come home. In Explore, when he comes near, they duck under the fence and stand on the edge of the card until he is about 5 m off (the first one stays by the eggs) | None. The lit hen house and the eggs in it are there for everyone |
| Wheelbarrow | By the barn's near side, with a heap of manure, a dusting of snow and a shovel on top (`src/Barrow.tsx`, `src/muck.ts`), about 6,100 triangles. Each lump is 2 triangles, a flat square drawn as a ball. He knocks it over, and it is back when Explore starts again | Medium: the same. Slow: it stays put, on a simpler wheel |
| Road and snow up close | Grit, stones, worn tracks, crisp edges and glints, all in the ground's shader (`src/road.ts`): no triangles, no download. It finds the dirt by its color in `farm-ground` | The same on medium. Slow: the plain picture |
| Kicked-up snow | Each hoof throws clods back and a low puff of powder; on the road some is dirt, and in the barn it is all dust (`src/Kicks.tsx`). Dots, so no triangles: the page sends 8 numbers a hoofbeat and the shader makes 44 flakes of them | Medium: 28 flakes. Slow: 12 |
| Icicles | 126 on the barn, the hen house and the rail he hops, 2 triangles each and one draw: a flat strip that faces you, with rippled clear ice drawn on it (`src/Icicles.tsx`). In Explore the ones he can reach break off, fall and shatter, and hang there again next time | Slow: they stay put |
| Slopes | His body stays stiff and tips to suit all four legs, and each foot goes to the ground under it (`src/legs.ts`) | The same, but riding on Low he tips with the hill in one piece |
| Bushes | He steps on them: they go flat with a puff of snow and spring back (`src/bushes.ts`) | The same |
| His bored twitch | Standing still, his head goes once round like a joystick, back almost to the saddle, then he is himself again (`src/twitch.ts`). At random, 3 to 6 and a half minutes apart, and it stops at once if he is asked to go | The same |
| Hoofprints | One where each hoof lands, in the show and in Explore, none in the barn (`src/Prints.tsx`). The last 640 stay, and a restart starts with fresh snow | Medium: the last 240. Slow: none |
| Vapor | His breath, and off the open water (`src/Vapors.tsx`) | Medium: his breath. Slow: none |
| Speed | After about a second and a half of straight galloping he goes up to 40% faster | One gallop |
| The striped rail | He takes the hop by himself when he is near it and heading for it, lined up between its X's | He goes over it only if he lines himself up |
| Riding into the barn | Yes | Yes |
| Hills while riding | Feet on the ground front and back | Medium: the same. Slow: he tips in one piece, the old way |

- **In the barn** (`src/BarnSign.tsx`, `src/BarnTv.tsx`): the code and the 45 KB picture are fetched the first
  time Explore is pressed, unless data saver is on (`treats()` in `src/quality.ts`). The TV
  is made in code, with no picture file. It shows the title of a game, Donkey vs Horses. When he stops
  in front of it, facing it, the view slides to the screen and the game takes over (`src/watch.ts`, `src/page/Arcade.tsx`), on
  curved glass drawn by a plain 2D canvas, while the 3D view rests. Exit or Escape goes back, and it won't start again until he has
  turned away or gone. The game is `src/tvGame.ts`, fetched only when it starts (the
  TV's title is `src/tvArt.ts`), with no pictures to download: the title gives away nothing about cars, on
  purpose. Pick the small car (less
  horsepower, turns well) or the big one (more, fast but heavy), and win three races against three donkeys, each harder. Only
  first place goes on. The car drives itself and you steer: bends push it out, snow is slow, hay makes the horse stop to eat,
  ice slides, carrots are a turbo, and donkeys block. `tests/unit/tvgame.test.ts` has a robot driver that checks it can be lost
  and won: run it after changing `CARS` or `RACE`. Its beeps follow the Sounds button. With reduced motion the TV holds still and there is no game. Its cabinet stays shut.
- **Where to stand for the TV's game**: a beam and a round light on the barn floor (`standHere` in `src/BarnTv.tsx`). It grows as he comes, and its ring
  fills while he stands there facing the TV (`WAIT` in `src/watch.ts`), then the game starts.
- **The ball** (`src/Ball.tsx`): waits by the barn corner that faces the water tank, for the same devices and
  fetched the same way as the TV. He bumps it. It rolls down hills, bounces off whatever is solid, can go
  through the barn doors, and hops the striped rail if he hits it hard. Back to card puts it back.
- **Sound** (`src/sound.ts`): the songs are two recordings of a small sampled orchestra, arranged and made by `tools/music.py`:
  Jingle Bells as a sleigh ride (`public/jingle-bells.mp3`, 550 KB) as the card is clicked open, and a galloping Joy to the
  World (`public/joy-to-the-world.mp3`, 580 KB) in Explore. Each is fetched when first wanted. If one won't come,
  the old chiptune plays instead. A song plays once, then the button says Play again. Turning it off sticks for the
  visit. All other sounds are made in code: wind, hooves on snow, road and barn floor, breath, snorts
  (with a puff of breath to match), a nicker for the treat, buckles, hens near and startled, hay, bushes, ice, and
  whatever he bumps into. The barn rings and shuts the wind out. They play in Explore and Meet Naji, on to begin with, and
  have their own button there.
  Fast and medium devices get sound. The icons are Lucide's.
- **Touch screens** have two pads in Explore (`src/Pad.tsx`): left (with the arrows) rides, right (the eye)
  looks around while it is held, further round the further it is pushed, and lets go to follow him again. The camera keeps itself
  close behind him (`glance` in `src/world/rideCamera.ts` is how far you look away from there), and looking never steers him.
  A small push of the left pad is slower. To a side he goes round in a curve, straight back turns him round. On an upright phone the camera rides 9.7 m behind him, not 6.5 (`src/world/rideCamera.ts`), and goes back there after the barn or a tree has pushed it in.
- **The water tank**, once tipped and empty, slides, spins and tumbles when he hits it (`kickTank` in `src/ice.ts`).
- Restart goes back to the closed card, which waits for a click.
- Hills: `src/world/seat.ts` stands his front and back feet on the ground and eases the bumps.
  `src/Naji.tsx` shears him to the slope so his legs stay upright. Riding, he goes a little slower up
  hills and at full speed down. On fast devices each leg also reaches the ground under its own hoof (`reach`).
- The story pictures are in `public/made/` (20 webp files, about 900 KB). Each is fetched as
  its page in About comes up, one page ahead. They come from the photos and renders in `naji-blender`, and from the card.
- **In the barn** the camera stays behind him too, inside the walls, with a wider view. The barn is always drawn whole, and no wall ever
  comes between the camera and him (`see` in `src/explore.ts`, tested from everywhere he can stand): it looks through the open doorway, or stops
  short of the wall. With a wall close behind him it goes up and looks over his back. Slicing the barn open like a doll's house was tried, and
  looked broken. On the left pad he only walks in there.
- **Trees and the card's edge, where the fence is** (`goAlong` in `src/explore.ts`) turn him along them before he touches, and round the end.
  He keeps to the side he picked, so he doesn't shake.
- **His tail** (`TAIL` in `src/Naji.tsx`) is let down a little at each joint, on top of the run from Blender, which held it
  up like a hook.
- **The barn's walls** (`keepOut` in `src/explore.ts`) stop all of him, nose to tail, on every device. `guide`
  lines him up with the doorway going in or out, and turns him along a wall he runs into, so he doesn't get stuck.
- **The tank going over** is in `src/ice.ts` (the fall), `src/pop.ts` (moves its points) and `src/Spill.tsx`
  (the puddle). Back to card stands it up again.
- **Naji's shadow** lands on a see-through copy of the ground, because the ground's own light is baked in. Only the
  triangles within 6 m of him are in the copy (`src/world/Land.tsx`), not the whole ground.
- The horse head on Explore is ours (`src/Icons.tsx`): Lucide has no horse.
- `slim.mjs` turns the tank's water the right way up. Blender exports it facing down.

Checked again after the pop-up, bumping, peel-back and slimming, the same day and the same way (no real
graphics card): cover, Skip, Restart, Explore, How this was made, open again, turning the
screen, reduced motion, failed download and Try again. All pass.

Not checked yet:

- A real iPhone and Android phone. iOS 15 is the oldest the build is made for (`vite.config.ts`): old iPhones stop there. In the styles, no `not (...)` in a media query: Safari before 16.4 skips the whole rule.
- A real graphics card for the frame rate.

### Better birds, and a farm that answers him (12-22-2026, latest)

- **Hens** (`src/Hens.tsx`): rounder, with feathers that overlap like shingles, long wing quills, tail feathers with round
  ends, a hooked beak, an amber eye and real toes. White, red, golden, barred, and black with a green shine. About 2,000
  triangles each, still one draw. `quill` says where every point is among the feathers; the fragment shader draws them.
- **Martins** (`src/Martins.tsx`): males glossy violet-blue, hens gray-brown with a pale belly. Each wing has two shapes, open
  and `folded`. They sit up on real feet, turn their heads in quick steps and tidy their feathers.
- **Hen tracks** (`src/tracks.ts`): a tiny three-toed print at every step. The last 520 stay.
- **Trees** (`src/trees.ts`): he runs into one, it shivers (`pop.ts`), and its snow comes down, a little of it on him. A tree
  knocked again right away has less to give; it is full again after 45 seconds.
- **Martin house**: when he goes by, one bird takes a turn in the air and sits down again, at most every 11 seconds.
  Running into the pole still sends two of them right off. Every sixth knock or so (five to seven, `src/temper.ts`) one of them
  has had enough: it flies at his face, puffed up and glaring, and scolds him for eight seconds. Then four minutes of peace at
  least. Not with reduced motion.
- **The other horse** (`src/Friend.tsx`): once it has said hello it grazes, and lifts its head when Naji comes over to its
  side of the farm. He looks back.
- **In the barn**: hens, birds and the other horse come through the wall at less than half as loud and dull (`yard` and `wall`
  in `sound.ts`), as the wind already did. The lamps make his breath golden, fading out within 2 meters of the walls.
- **The nativity** (`src/Nativity.tsx`, `public/nativity.glb`): the lit plastic one from Grandma's yard, in the stall without
  Naji's portrait. `tools/nativity.mjs` took it from 9,800 triangles to 2,464 and from four draws to one. It is fetched (127 KB)
  only once Explore is pressed. A red rope hangs across the
  opening and Naji stays out of that stall (`STALLS` in `src/explore.ts`). He can look in over the rope.
- **The outhouse** (`src/Outhouse.tsx`): when he goes by close in front, it rocks, the door creaks open a little and claps shut. From the
  hens' side you can see the toilet in there. Once he runs into it the door opens and stays open, and there is a framed sign
  over the toilet: "Please flush twice. It's a long way to Washington." The door has gaps between its boards, and a crescent moon sawn through it, so you
  can look in; the other walls are tight. It leans: it has stood there a long time. The lantern's light is only colors. The inside is drawn from within 15 meters, or while the door is open.
- **The Blue Ridge** (`public/blue-ridge.webp`, 101 KB): the real mountains by Afton and Crozet, Virginia, all the way round, drawn by
  `tools/ridge.py` from the measured height of the land (open Terrain Tiles on AWS; for Virginia the data comes from the US
  Geological Survey). They are twice as steep as they really are, with winter woods, snow and blue air. The sky's shader looks each
  spot up once, so they cost no triangles. Until the picture is there, and with `?extras=slow`, there are plain hills.
- **The water tank**: bumped, it rocks on its edge in one piece, ice and jug with it (`rockTank` in `src/ice.ts`). Tipped over it
  is empty: the water's face goes, and `makeLining` in `src/Spill.tsx` shows its inside, with the line where the water stood.
- **Five in the afternoon**: most of the neighbors' windows are dark, five are lit (`windows` in `src/house.ts`), and nothing is
  lit in the barn. Only the Christmas lights along its front are on. Two old green lamps are off (`src/Barn.tsx`): a
  gooseneck screwed to a square of white boards over the doorway, and one on a cord inside.
- **The hat's ear holes** (`hole` in `src/cloth.ts`): the cloth is left out round each ear by its shader, with white fluff at the edge.
  The hat leans over onto his right ear (on your left as he faces you), so it is pressed in there and that hole is closed off lower, or it would run up past the ear's tip.
- **The martins' pole** never goes through him (`clearOf` in `src/world/bumps.ts`): it is so thin that it slipped in between the two circles
  he is for everything else, so for the pole he has his measured outline, nose to tail.
- **The carrot** in the hay (`skin` in `src/Treat.tsx`) has the short dark lines carrots have in cartoons, drawn as the page loads.
- **The firs far off** are one surface for each tier now (`fir` in `src/house.ts`). Two cones nearly in the same place flickered.
- **The hay bales** (`src/bale.ts`): straw drawn as the page loads (no download), slices, two strings of twine, loose straws and
  a soft pillow of snow. The farm's bales, the two on the trailer and the slices of a broken bale all use it. The plain boxes
  in `farm.glb` are swapped out when it loads; only their tags (`_POP`, `_CAP`) are still used.
- **Pictures**: all WebP, squeezed as far as you can't see it, also the ones inside the `.glb` files. Only `preview.jpg` is a
  JPEG, because some messaging apps don't show a WebP in a link preview.
- Reduced motion: no tree snow, the outhouse stays shut, and no bird takes off as he goes by.

### Naji feels alive, the stalls are open, and the trailer gives (12-22-2026, earlier)

- **The small things** (`src/alive.ts`, after `src/twitch.ts` in `Naji.tsx`; it steps aside while the bored head circle runs):
  ears that turn and flick each by itself, a weight shift every 9 to 21 seconds with the free hind foot resting on its toe, his nose down
  in the snow, and a head shake once enough snow lies on him. The first of these that has something to say gets his head:
  the other horse, hens in a fright, a falling icicle or the martins, you in Meet Naji, the snow.
- **Hello**: come to Meet Naji and the ear on your side is on you at once, even at a gallop. He pulls up in about two seconds (`src/world/showRun.ts`,
  not over the striped rail: he hops it first), turns to the camera, blinks twice and breathes out a cloud. Leave, and he goes on with his run, that much later.
- **Grandma's nativity**: `src/world/rideCamera.ts` has that view, and `ROPE` in `src/world/places.ts` is where he stands and where the camera is. `mood.gaze` is what he looks at.
- **What he hears** goes through `src/mood.ts`: anything with a place calls `hear(what, x, z)`. His breath and his chest read it too.
- **His ears** (`src/ears.ts`) come out through holes in the sides of his hat. In Blender they are folded down inside it, so these are
  made here from the same measurements and hang on his head joint.
- **Blinking and breathing** (`src/breathes.ts`) are in the shaders, as his file has no bones for them: lids over the eyes, ribs out and in.
- **Snorts**: standing as before, and now at a walk too, with a nod.
- **The other horse** calls, Naji whinnies back, she calls again, and he answers again (`src/Friend.tsx`, `sound.answer`).
- **The trailer** (`src/sag.ts`): the back of the bed and the top of the ramp sink on their springs under him, most by the tailgate.
  The hitch, the front, the wheels and the ramp's foot stay. Hooves on it ring hollow (`sound.step(…, "metal")`).
- **No stall doors** (`tools/stalls.mjs`, after `barn.mjs`, once): both are cut out of `farm.glb`, and he can walk into the one with his portrait.
- **The invitation**: as soon as the show is over, a hint asks "Want to run around with Naji?", with a Let's go button, for 15 seconds, once each time the card is opened, and not if they have already been somewhere.
- **Hints** show for 15 seconds each time you press Explore or Meet Naji. Once closed with the x they stay away. On phones the one for the right pad has its own 15.
- Reduced motion: he only blinks.

### A bigger barn, the card's edge and the neighbors (12-22-2026, later)

- **The barn** (`tools/barn.mjs`, last in the chain, once, on fresh copies): the stalls' side is a foot further out and the
  stalls with it, so the aisle and the doorway are wider. It is turned to 17 degrees. The road's start, the painted ground, the
  icicles and the two fences that end at it went along. `barnSize` in `scene.json` has the new sizes.
- **No more spinning in there**: when the walls keep the view from swinging round behind him, he turns to where you point and
  goes (`src/world/reins.ts`).
- **The doors** (`src/doors.ts`, `buildDoor` in `src/barn.ts`): two sliding ones on a rail. In the show they open as he sets off. Riding, they
  open as he, the camera or his ball comes near, stay open while he is in there, and shut when he has gone. With less motion they stand
  open. The two and their rail are 260 triangles, and two more draws. Their light is the front wall's, so no new run of `tools/barnlight.mjs`.
- **A new barn** (`src/barn.ts`, about 4,800 triangles; the old one was about 2,900 without real rafters): timbers, stalls, light switch, roof
  and a square tower on top, open below. In there, look up past the lowest view (drag up, or the right pad) and the view tips up to the
  rafters and into the tower (`src/world/rideCamera.ts`). It levels again when he rides off. The plank floor is drawn on the ground by
  `src/road.ts`, so his shadow lands on it; with `?extras=slow` it is the old plain floor. No snow falls under the roof.
- **The card stays in view** under the winter sky: its cream face and green edge lie in the snow (`makeMeadow` in `src/Sky.tsx`).
- **The neighbors** (`src/house.ts`): a gravel turning circle 20 feet off the card by the trailer, its road to a white house with
  a silo, and far behind them a yellow house, a water tower and, to the north, a red barn. On High there is a large shed by the turning circle too. One draw; the road is painted by the
  snow's shader. He can't leave the card.
- **The outhouse** (`src/Outhouse.tsx`, place in `src/privy.ts`): brown, between the hens and the fir, and solid.

### Movement, snow, trees, hens and small things (12-22-2026, last)

All of it is drawn by code as the farm loads. No new picture or model is downloaded.

- **How he moves** (`src/gaits.ts`): his walk and trot are worked out from his own legs, and he changes from one to the next by the
  speed he really covers, so his feet slide about half as much as before.
- **Snow that settles** (`src/settle.ts`): it gathers on Naji while he stands or walks and flies off in clumps when he gallops
  (`src/world/Light.tsx`, `dust` in `src/Bits.tsx`). It also lies on the trailer and the outhouse. The falling flakes are
  uneven clumps of different sizes that turn as they fall. Low has the flakes only.
- **Trees**: real firs (`src/firs.ts`) and leaves for the round ones (`src/leaves.ts`), on High and Medium.
- **The hens** (`src/Hens.tsx`): fuller shapes, fan tails, pointed combs, and feathers drawn by their shader. One is barred.
- **Buckles** (`src/buckles.ts`), High only: they take the place of the plain ones in his file, and show the sky like brass.
- **The milk jug** (`src/jug.ts`) replaces the one in `farm.glb`. A gallon of whole milk as sold in the southeast US, its MILK sticker drawn in code. Once the tank goes over it is loose,
  and he can kick it about (`src/rolling.ts`).
- **The other horse** (`src/Friend.tsx`), High only: some time from 6 to 11 minutes after the card is opened, at random (in Explore or Meet Naji), a bay horse in the mist, about 770 triangles, slides out in the
  yard of the far red barn, calls for about ten seconds and then stands there. It never leaves its fence.
- **Neighbors**: a square fence round the far barn, the water tower further off, and a smaller shed, further off, with no windows.
- **One place in every scene** (`src/Sky.tsx`): once the farm has popped up, the snow and the neighbors stay for every view after
  it, the greeting from above and About too. Only the closed card lies on the green table.
- **The martin house** (`src/Martins.tsx`, place in `src/privy.ts`): on a tall pole in the near corner on the right. Naji can run
  into the pole but not knock it down. It shivers, and two of its six birds fly off and come back about 20 seconds later.
- **Slower devices**: `src/world/Ease.tsx` uses `src/steady.ts`, see "Everyone gets everything".

### Winter sky, light, turns and the trailer (12-22-2026)

- **The sky** (`src/Sky.tsx`, colors in `src/air.ts`) comes in when the camera is low or Naji is out. The green table stays
  for the closed card and the opening. The sun you see is painted lower than the real
  light (`SEEN` and `SUN`), so the shadows didn't have to move. The lens flare is High only.
- **The light** is late afternoon while he is out (`src/world/Light.tsx`). `src/glow.ts` gives Naji a sun rim, a bounce
  off the snow, sky in his eyes and, on High, light off the tank's ice. `src/HoofShades.tsx`: soft shade under each hoof, High only.
- **About faces**: down and a side turns him right round, a side alone is a tight turn, straight down backs him up
  (`src/world/reins.ts`). On the thumb pad any pull back turns him round, so there is no backing up there.
  `roomy` in `src/explore.ts` steps him to where there is room, off a tree or to the barn's open side.
- **Solid things** (`skirted` in `src/explore.ts`): he keeps a little off, less at trees and the
  trailer, and eases out if he is closer. His turning builds up and eases off (`rate`), so nothing jerks.
- **The trailer** (`src/Trailer.tsx`): 7 feet, one axle, open sides, ramp down, a hitch and no truck. It leans with the hill.
  Its boards, tread plate and tires are pictures drawn as it loads. About 5,600 triangles on High. Naji can walk up the
  ramp and back down (`onTrailer` in `src/explore.ts`); its sides, front board and hitch are solid. He can knock its two bales off (`src/load.ts`, `src/hay.ts`), but the trailer never moves. On Low the ramp is closed to him.

## Code notes

- `eslint.config.js` turns off one React rule (`react-hooks/immutability`) for `src/world/`,
  `Naji.tsx`, `Kicks.tsx` and `CardModel.tsx`. Three.js objects change every frame on purpose, and that
  rule can't tell.
- Downloads go through `src/downloads.ts`, which counts bytes against the sizes Vite reads from
  `public/` at build time, so the wreath shows real progress without loading three.js.
- Explore reuses Naji's steering (`steer()` in `src/Naji.tsx`) and keeps him on the farm with
  `src/explore.ts`: a height grid from the `Farm ground` triangles, the farm's edge, the barn
  walls (the aisle is open from the big doors), and circles and thick lines for everything else.
  The hay is `src/hay.ts`.
- The pop-up is `src/pop.ts`: one number folds the whole farm in the shader.
- The 3D part is one big download (about 1 MB, 272 KB zipped). Vite warns about its size. It loads
  only after the cover is up.

## Putting it online

| Where | Notes |
|---|---|
| `christmas.chrislanejones.com` | Cleanest link to text someone |
| `chrislanejones.com/christmas/` | Also works, the build uses relative paths |

- `pnpm build` makes the `dist` folder to upload.
- `src/Treat.tsx`: the carrot in the first bale he breaks. `onFound` in `src/world/Farm.tsx` sends the big words to the page.
- `vercel.json` has Vercel build only `main`: branches starting `claude/` are skipped, because the free
  plan allows a limited number of deployments a day, shared by every project.
- The text-message preview needs the card's full address. Vercel fills it in by itself. Anywhere
  else, build with `CARD_URL=https://christmas.chrislanejones.com/ pnpm build`.
- The preview says the same thing for everyone unless a server fills in the name.
