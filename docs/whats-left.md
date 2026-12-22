# What's left

Updated 12-22-2026. `main` in `christmas-card` has everything below.

## Left before it goes out

| # | Task | Why | Size |
|---|---|---|---|
| 1 | Try it on a real iPhone and a real Android phone | Every check so far ran on a computer with no graphics card | Your phone, 10 min |
| 2 | Private links: turn them on | Built. Needs the Convex deploy, the website push, then this card pushed, in that order | Small |
| 3 | Text yourself the link | To see the preview picture in Messages. It needs the real address | 1 min |
| 4 | Listen to the music and the Explore sounds | Checked by measuring the notes, not by ear | 2 min |
| 5 | Measuring page (the credit card and hands joke) | Not started. Needs the photo, with the card number covered | Medium |

## Done in this round

| Piece | What changed |
|---|---|
| Upright phones | The card goes edge to edge, seen more from above, and the camera moves in on the barn as the farm grows |
| Dark outline | Gone. It was baked into the ground picture, and `tools/slim.mjs` paints over it |
| Text-message preview | `public/preview.jpg`, Naji by the fence |
| Lighter for phones | See the table below |
| Staggered pop-up | Ground, trees in a wave, barn, bushes, fences, hay |
| Explore: bumping | Trees, bushes, fences, trough and barn are solid. He hops the low rail. Hay gets knocked over, and is stacked again when you go back to the card |
| Explore: controls | Down backs him up slowly without spinning. The view swings round behind him |
| How this was made | The peel-back: farm folds flat, the board's right half turns over, new chip board |
| `&from=` | "from Becky" on the cover |
| Long names | Everything on the cover is sized from the card, so it fits on short screens |
| Close the card | Fixed an old error that happened each time the card was closed |
| Second round, 12-22-2026 | Replay from the closed card, hay that breaks, sloshing ice, fold-up barn and trees, better hills, the riding hint closes, and a 15-picture "How this was made". See "Fast devices get more" in NOTES.md |
| Signature, hat and blanket, 12-22-2026 | "from Chris, Becky, Naji and the cats", from a new Blender bake, and it starts writing as he comes round to the jump. Quilted blanket with straps, fluffy hat. The two bushes by the barn moved to the empty front right corner. The triangle button is gone, and the riding hint leaves after 20 seconds |
| Barn sign and sound, 12-22-2026 | The framed Naji and "Horses > Reindeer" (fast devices), Jingle Bells behind a volume button, and quiet Explore sounds |
| Two sound buttons, 12-22-2026 | Music everywhere, and hoof and hay sounds in Explore. The music ending leaves the sounds on |
| Naji's ball, 12-22-2026 | A red, cream and green ball by the barn that he can bump around. Fast devices only, fetched when Explore is pressed |
| Hidden treat and ice bucket, 12-22-2026 | Fast devices: the first bale to break leaves a carrot in a glowing blue ring, and tipping the tank wins the ice bucket challenge. Big words go across the screen |
| Livelier Explore song, 12-22-2026 | Count-in, boogie bass, claps and a key change. When a song ends, its button says Play again |
| Ground and snow edge, 12-22-2026 | The ground went from 15,000 triangles to 4,900 and the snow round it from 6,700 to 1,400, with nothing moving more than about 2 cm. Explore draws about 108,000, and farm.glb is about 390 KB |
| Music on opening, 12-22-2026 | Clicking the card starts the music. Turning it off sticks, even if the card is opened again |
| About in pages, 12-22-2026 | Twelve pages with Back, Previous and Next in place of the scroll bar. Breaking a bale draws only that bale's flakes, with fewer straws: about 1,400 triangles, was 32,760. Slow devices get a blank side in About |
| Square buttons and fewer triangles, 12-22-2026 | Every button is a square with its icon on top, the riding note has a round x, and trees, bushes, barn, roof snow, fence posts, barn doors and Naji's shadow use about 34,000 fewer triangles in Explore (160,000 to 126,000). farm.glb is 457 KB, was 563 |
| Tank, barn, rail and buttons, 12-22-2026 | A hard hit knocks the water tank over, he hops the low rail by himself, and he gallops faster (fast devices). Walls stop his whole body and he no longer gets stuck at the barn door. Slow devices stay out of the barn. One row of buttons, and About in place of Meet Naji and How this was made |
| 1990s TV, 12-22-2026 | A TV in the barn stuck on Donkeys & Horses, Naji's portrait moved into his stall. Fast devices only, fetched when Explore is pressed |

## Before and after

| | Before | Now |
|---|---|---|
| Farm, Naji, words and shadow files | 1,836 KB | **about 1,280 KB** |
| Graphics memory for those pictures | about 48 MB | **about 17 MB** |
| Triangles (Naji counted once) | about 206,000 | **about 157,000** |
| Naji's shadow map on phones | 1024 | 512 |

- About adds about 8 MB of graphics memory the first time it opens.
- The cover picture is about 7 MB more, before and after. It wasn't counted last time.

## Ideas for later

- Let him into the two stalls on the left. He can use the rest of the barn now, and fast devices have a sign on its wall.
- A short message per person in the link.
- Naji's hair (13,500 triangles) is the biggest thing left. It shows if thinned.
- `naji-real.blend` and the other files with Naji himself don't have the straps and the new hat fur yet: those are added by `tools/clothes.mjs`.
- The barn's TV and sign are only in the page. They could go into the Blender farm at full detail.
- `make_card.sh` in `naji-blender` could run `tools/slim.mjs` itself, so a new bake can't skip it.
