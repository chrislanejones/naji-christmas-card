# Everything on the farm, and what it costs

Counted in the running card on 12-22-2026, in Explore with everything fetched. Triangles are for all of a thing's copies.
"Draws" leaves out the shadow: each part marked with a shadow is drawn once more for it.

Nothing here has been simplified yet. This is the list to do it from.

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
| The greeting | `greeting.glb` | 1 | 10,032 | 1 | A painted one, 662 |

## The farm

Several things share one mesh in `farm.glb`, so they are one draw together. A `_POP` turn (`tools/slim.mjs`) tells them apart.

| Thing | Made in | Copies | Triangles | Draws | Shadow | Moves | What stops him | Kept as |
|---|---|---|---|---|---|---|---|---|
| Barn | `src/barn.ts`, `src/Barn.tsx` | 1 | 4,790 | 1 | Baked | Folds up. Opens to the camera (`src/cut.ts`) | Walls (`keepOut`) | `spots.barn`, `barnAisle`, `barnSize` |
| Barn lamps and 19 bulbs | `src/Barn.tsx` | 2 | 906 | 2 | Baked | No | No | With the barn |
| Ground | `farm.glb` `Farm ground` | 1 | 4,906 | 1 | Gets, on a copy near him (about 1,000) | No | Its edge | Name `Farm ground` |
| Snow round the farm | `farm.glb` `Farm snow field` | 1 | 1,153 | 1 | No | No | No | Name |
| Round trees: trunks, balls, snow | `farm.glb` `Farm points` | 3 | about 7,400 | 1, shared | Baked | Shiver (`src/trees.ts`) | A circle each | `solid.trees` |
| Their leaves | `src/leaves.ts` | 3 | 1,986 | 1 | No | With the trees | No | From the trees |
| Firs | `src/firs.ts` | 3 | 2,456 | 1 | Baked | Shiver | A circle each | `solid.trees` |
| Bushes | `farm.glb` `Farm points` | 4 | about 2,500 | shared | Baked | He treads them flat | No | `src/bushes.ts` |
| Fence posts, trough and the rest of that mesh | `farm.glb` `Farm points` | unknown | about 440 | shared | Baked | The trough tips | Circles | `solid.circles`, `spots.trough` |
| Fence rails | `farm.glb` `Farm boards` | 17 solid rails | 414 | 1 | Baked | No | A thick line each | `solid.rails`, `spots.gapPosts` |
| Hay bales | `farm.glb` tags, `src/bale.ts` | 13 | 4,470 | 1 | Baked | Tumble, break into 6 flakes of 12 each | He pushes them | `solid.bales`, by number |
| Hen yard, hen house and eggs | `farm.glb` `Farm hen yard` | 1 | 2,622 | 1 | Baked | No | Rails and circles | `solid` |
| Hens | `src/Hens.tsx`, `src/flock.ts` | 5 | 10,200 | 1 | Casts | Walk, peck, run | No | By number |
| Ice on the tank | `farm.glb` `Farm ice`, `src/IceSheet.tsx` | 1 | 980 | 2 | No | Cracks, slides, spills | With the tank | `spots.trough` |
| Milk jug | `src/jug.ts` | 1 | 1,120 | 1 | No | Floats, flies out | No | `JUG` in `src/ice.ts` |
| Wheelbarrow with its heap and shovel | `src/Barrow.tsx`, `src/muck.ts` | 1 | 6,034 | 3 | Casts | Tips over | A circle | `src/muck.ts` |
| Trailer | `src/Trailer.tsx` | 1 | 5,268 | 5 | Casts, gets | Sinks under him | Sides, front and hitch | `trailer` in `scene.json` |
| Its two bales | `src/bale.ts`, `src/load.ts` | 2 | 720 | 4 | Casts, gets | Tumble | He pushes them | Bales 13 and 14 |
| Outhouse | `src/Outhouse.tsx` | 1 | 1,549 | 8 | Casts, gets | Rocks, its door claps | A circle | `src/privy.ts` |
| Martin house and 6 birds | `src/Martins.tsx` | 1 and 6 | 6,064 | 3 | No | Birds fly off | The pole, a circle | `src/privy.ts` |
| Icicles | `src/Icicles.tsx` | 161 | 322 | 1 | No | Break off | No | `icicles` in `scene.json` |
| Nativity and its rope | `nativity.glb`, `src/Nativity.tsx` | 1 | 2,668 | 4 | No | No | He stays out of that stall | `src/Nativity.tsx` |
| TV and cabinet | `src/BarnTv.tsx` | 1 | 650 | 3 | No | The screen | A circle | Corner of the barn |
| Sign and portrait | `src/BarnSign.tsx` | 2 | 84 | 2 | No | No | No | In the barn |
| His ball | `src/Ball.tsx` | 1 | 2,208 | 1 | Casts | Rolls | He pushes it | Corner of the barn |
| House, silo, water tower, sheds, far barn and trees | `src/house.ts`, `src/Sky.tsx` | 1 | 7,346 | 1 | No | No | Can't get there | `src/house.ts` |
| The other horse | `src/Friend.tsx` | 1 | about 770, not counted here | unknown | No | Grazes, calls | Can't get there | `src/Friend.tsx` |
| Snow, breath, kicked-up snow, prints | shaders | 1,800 flakes and more | about 300 | 9 | No | All of it | No | |

**Seen from where:** the barn, the round trees, the firs, the fences and the hay are in every shot of the show. The hens, the
outhouse, the wheelbarrow, the trailer and the martin house are small in the show and close only in Explore. The nativity,
the TV and the sign are only seen from in the barn.

**No shared descriptor.** Position, turn and what stops him look alike from one thing to the next, but the trailer leans, the
bales have numbers, the bushes give way and the barn has rooms. One type for all would have had more exceptions than rules.

## Where to simplify first (Plan 2)

Ranked by triangles saved against the risk of it showing. Naji, the greeting and the card itself are left alone.

| | Thing | Now | Why it is here | Watch out for |
|---|---|---|---|---|
| 1 | Hens | 10,200, and again in the shadow | The most of anything but Naji, for five small birds. A plainer one from 6 meters off | They are close in the README and in Explore |
| 2 | Round trees | about 7,400 | The leaves now cover most of the balls under them | The outline against the sky, and the `_POP` tags |
| 3 | The neighbors | 7,346 | Always far off, and he can't get there | One draw already, so only triangles are saved |
| 4 | Wheelbarrow | 6,034, and again in the shadow | Small in every shot of the show | It lies on its side once tipped |
| 5 | Birds on the martin house | 4,896 | High on a pole, folded nearly all the time | Two of them fly |
| 6 | Trailer | 5,268 in 5 draws | One draw could do for most of it | It is seen from close by, and it bends |
| 7 | Bales on the trailer | 4 draws | Could join the farm's own hay | They have snow of their own |
| 8 | Outhouse | 8 draws | Its inside could be one | The door opens, and the sign must be readable |

- Shadows count twice. Leaving the hens and the wheelbarrow out of the shadow beyond a few meters saves about 16,000 without touching a shape.
- Drawing is not where a computer without a graphics card spends its time, dots are. On a real phone this may be the other way round, so measure one first.
