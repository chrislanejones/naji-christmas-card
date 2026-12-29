# Everything on the farm, and what it costs

Counted in the running card on 12-22-2026, in Explore with everything fetched. Triangles are for all of a thing's copies.
"Draws" leaves out the shadow: each part marked with a shadow is drawn once more for it.

The hens and the wheelbarrow have been simplified since the first count, and the neighbors have a plain copy. The rest is as it was.

## Naji and the greeting (keep as they are)

| Thing | Made in | Copies | Triangles | Draws | Shadow |
|---|---|---|---|---|---|
| His coat, with new ears | `naji.glb`, `src/ears.ts` | 1 | 12,960 | 3 | Casts, gets |
| Mane and tail | `naji.glb`, `src/strands.ts` | 1 | 11,046 | 1 | Casts, gets |
| Hat and blanket | `naji.glb`, `src/cloth.ts` | 1 | 4,079 | 1 | Casts, gets |
| Hooves, halter, straps | `naji.glb` | 1 | 3,390 | 1 | Casts, gets |
| Eyes | `naji.glb`, `src/breathes.ts` | 1 | 2,200 | 1 | Gets |
| Buckles | `src/buckles.ts` | 1 | 1,812 | 2 | Casts, gets |
| A small extra on him | `src/Naji.tsx` | 1 | 120 | 1 | Casts |
| The greeting | `greeting.glb` | 1 | 12,316 | 1 | A painted one, 745 |

## The farm

Several things share one mesh in `farm.glb`, so they are one draw together. A `_POP` turn (`tools/slim.mjs`) tells them apart.

| Thing | Made in | Copies | Triangles | Draws | Shadow | Moves | What stops him | Kept as |
|---|---|---|---|---|---|---|---|---|
| Barn | `src/barn.ts`, `src/Barn.tsx` | 1 | 4,790 | 1 | Baked | Folds up. Opens to the camera (`src/cut.ts`) | Walls (`keepOut`) | `spots.barn`, `barnAisle`, `barnSize` |
| Barn lamps and 19 bulbs | `src/Barn.tsx` | 2 | 918 | 2 | Baked | No | No | With the barn |
| Barn doors | `src/barn.ts`, `src/doors.ts` | 2 | 248 | 2 | Baked | Slide open for him | No | With the barn |
| Ground | `farm.glb` `Farm ground` | 1 | 4,906 | 1 | Gets, on a copy near him (about 1,000) | No | Its edge | Name `Farm ground` |
| Snow round the farm | `farm.glb` `Farm snow field` | 1 | 1,153 | 1 | No | No | No | Name |
| Round trees: trunks, balls, snow | `farm.glb` `Farm points` | 3 | about 7,400 | 1, shared | Baked | Shiver (`src/trees.ts`) | A circle each | `solid.trees` |
| Their leaves | `src/leaves.ts` | 3 | 1,986 | 1 | No | With the trees | No | From the trees |
| Firs | `src/firs.ts` | 3 | 2,456 | 1 | Baked | Shiver | A circle each | `solid.trees` |
| Bushes | `farm.glb` `Farm points` | 4 | about 2,500 | shared | Baked | He treads them flat | No | `src/bushes.ts` |
| The fence, the striped rail, trough and the rest of that mesh | `farm.glb` `Farm points` | 34 posts, 40 boards | 580 fence, 422 rail | shared | The fence's by the snow's shader, the rest baked | The trough tips | The fence: the card's edge. The rail: circles at its X's | `spots.jump`, `spots.trough` |
| Hay bales | `farm.glb` tags, `src/bale.ts` | 13 | 4,470 | 1 | Baked | Tumble, break into 6 flakes of 12 each | He pushes them | `solid.bales`, by number |
| Hen house and eggs | `farm.glb` `Farm hen yard` | 1 | 1,806 | 1 | Baked | No | A circle | `solid` |
| Hens | `src/Hens.tsx`, `src/flock.ts` | 5 | 4,990 (was 10,200) | 1 | Casts, near him | Walk, peck, run | No | By number |
| Ice on the tank | `farm.glb` `Farm ice`, `src/IceSheet.tsx` | 1 | 980 | 2 | No | Cracks, slides, spills | With the tank | `spots.trough` |
| Milk jug | `src/jug.ts` | 1 | 1,120 | 1 | No | Floats, flies out | No | `JUG` in `src/ice.ts` |
| Wheelbarrow with its heap and shovel | `src/Barrow.tsx`, `src/muck.ts` | 1 | 2,922 (was 6,034) | 3 | Casts, near him | Tips over | A circle | `src/muck.ts` |
| Trailer | `src/Trailer.tsx` | 1 | 5,268 | 5 | Casts, gets | Sinks under him | Sides, front and hitch | `trailer` in `scene.json` |
| Its two bales | `src/bale.ts`, `src/load.ts` | 2 | 720 | 4 | Casts, gets | Tumble | He pushes them | Bales 13 and 14 |
| Outhouse | `src/Outhouse.tsx` | 1 | 1,549 | 8 | Casts, gets | Rocks, its door claps | A circle | `src/privy.ts` |
| Martin house and 6 birds | `src/Martins.tsx` | 1 and 6 | 6,064 | 3 | No | Birds fly off | The pole, a circle | `src/privy.ts` |
| Icicles | `src/Icicles.tsx` | 126 | 252 | 1 | No | Break off | No | `icicles` in `scene.json` |
| Nativity and its rope | `nativity.glb`, `src/Nativity.tsx` | 1 | 2,668 | 4 | No | No | He stays out of that stall | `src/Nativity.tsx` |
| TV and cabinet | `src/BarnTv.tsx` | 1 | 650 | 3 | No | The screen | A circle | Corner of the barn |
| Sign and portrait | `src/BarnSign.tsx` | 2 | 84 | 2 | No | No | No | In the barn |
| His ball | `src/Ball.tsx` | 1 | 2,208 | 1 | Casts | Rolls | He pushes it | Corner of the barn |
| House, silo, water tower, sheds, far barn and trees | `src/house.ts`, `src/Sky.tsx` | 1 | 7,346, or 1,877 when frames are slow | 1 | No | No | Can't get there | `src/house.ts` |
| The other horse | `src/Friend.tsx` | 1 | about 770, not counted here | unknown | No | Grazes, calls | Can't get there | `src/Friend.tsx` |
| Snow, breath, kicked-up snow, prints | shaders | 1,800 flakes and more | about 300 | 9 | No | All of it | No | |

**Seen from where:** the barn, the round trees, the firs, the fence and the hay are in every shot of the show. The hens, the
outhouse, the wheelbarrow, the trailer and the martin house are small in the show and close only in Explore. The nativity,
the TV and the sign are only seen from in the barn.

**No shared descriptor.** Position, turn and what stops him look alike from one thing to the next, but the trailer leans, the
bales have numbers, the bushes give way and the barn has rooms. One type for all would have had more exceptions than rules.

## What was simplified, and what wasn't

Naji, the greeting and the card itself are left alone.

| Thing | Then | Now | Done |
|---|---|---|---|
| Hens | 10,200 | 4,990 | Yes, for everyone. `tests/unit/shapes.test.ts` holds them to 5,000 |
| Wheelbarrow, heap and shovel | 6,034 | 2,922 | Yes, for everyone. The same test holds them to 3,000 |
| Neighbors | 7,346 | 1,877 | Only when frames are slow. They used to vanish at that step |
| All of these and the trailer's bales and martins, when out of sight | Drawn anyway, and into his shadow too | Left out | Yes, for everyone. His shadow covers 2.6 meters round him |
| Round trees | about 7,400 | the same | No. Leaving them out altogether saved nothing that could be measured |
| Birds on the martin house | 4,896 | the same | No, for the same reason |
| Trailer | 5,268 in 5 draws | the same | No, for the same reason |
| Outhouse | 8 draws | the same | Not measured by itself |

That was on a computer without a graphics card, where dots cost more than triangles. On a phone it may be different, so
measure one before starting on the last four: `measurements.md` says how.
