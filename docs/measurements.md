# Before and after the clean-up

The code was reorganized on 12-22-2026 without changing the card. These are the checks that say so. "Before" is commit
`ac5e009`.

## It is the same card

A recorder ran both versions with the same clock, the same random numbers and the same presses, frame by frame: the show, a
ride, everything he can knock over, the barn, every page, a phone, reduced motion, both `?extras=` settings and five screen
shapes. After every step it compared where he, the camera and every object in the scene were, what sounds had played, and the page's state.

| | Result |
|---|---|
| Moments compared | 2,792 in 12 runs |
| Runs with every number the same | 11 |
| The other one (`?extras=medium`) | 4 moments, off by less than 0.01 mm |
| Pictures | 65 compared. 62 the same to the last dot, 3 with one or two dots a shade off |

## Size

| | Before | After |
|---|---|---|
| `World.tsx` | 1,624 lines | 51, and 23 files with one job each |
| `App.tsx` | 526 lines | 295, and 7 small ones |
| First JavaScript (page and React), zipped | 89.3 KB | 90.2 KB |
| The 3D part, zipped | 387.6 KB | 388.7 KB |
| The farm's files | unchanged | unchanged |

The code sent grew by about 2 KB, mostly the check of `scene.json`. The page still loads no three.js before the card shows.

## Drawing

`node tests/measure.mjs`, the same places in both, at 960 × 600.

| Place | Draws | Triangles, before | After | Middle frame, before | After | Slowest 5%, before | After |
|---|---|---|---|---|---|---|---|
| Barn, close | 101 | 164,601 | 164,601 | 190 ms | 186 ms | 197 ms | 192 ms |
| Whole farm | 105 | 163,498 | 163,496 | 145 ms | 139 ms | 192 ms | 152 ms |
| Hay | 94 | 155,623 | 155,631 | 158 ms | 150 ms | 163 ms | 161 ms |
| Hill, close | 100 | 162,677 | 162,691 | 163 ms | 156 ms | 177 ms | 169 ms |
| Greeting | 92 | 154,479 | 154,481 | 135 ms | 134 ms | 151 ms | 155 ms |
| Explore, standing | 94 | 164,339 | 164,313 | 178 ms | 173 ms | 193 ms | 191 ms |
| Explore, riding | 96 | 171,945 | 171,909 | 167 ms | 165 ms | 189 ms | 188 ms |
| Meet Naji | 90 | 164,242 | 164,188 | 171 ms | 170 ms | 186 ms | 186 ms |

- Shapes (81), pictures (37) and shader programs (70) are the same in both. The few triangles between them are bits of flying snow.
- The card's own code takes about 1 ms of each frame, before and after.
- **These times are not what a visitor gets.** They come from a cloud computer without a graphics card (Chromium 1243, SwiftShader,
  4 cores of a 2.1 GHz Xeon), where the processor draws every dot. They only say that nothing got slower. The differences
  are within what the same version gives twice.

## Round and round

Open, skip, ride, meet him, About, close, five times: shapes, pictures, programs, frame callbacks (34) and listeners on the
window (8) are level from the third time on.

## Not checked

- A real iPhone or Android phone, a real graphics card, Safari and Firefox.
- A real screen reader. The accessibility rules (axe) find nothing on 17 screens.
