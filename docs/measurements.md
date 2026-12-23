# Before and after: easing off, and simpler shapes

12-23-2026. "Before" is commit `2578d6c`. All of it on the same cloud computer without a graphics card (Chromium 1243,
SwiftShader, 4 cores of a 2.1 GHz Xeon, plugged in), at 960 × 600 and one dot for each pixel. **These times are not what a
visitor gets.** They only compare one version with another.

## What each frame draws

`node tests/measure.mjs http://localhost:5173/ out.json 0`, the same ride three times for each version, everything shown. The shadow is part of each number.

| Place | Draws, before | After | Triangles, before | After |
|---|---|---|---|---|
| Barn, close | 101 | 85 | 164,601 | 130,785 |
| Whole farm | 107 | 99 | 170,830 | 145,562 |
| Hay | 96 | 79 | 162,943 | 128,991 |
| Hill, close | 102 | 85 | 169,995 | 136,031 |
| Greeting | 94 | 76 | 161,799 | 122,943 |
| Explore, standing | 110 | 97 | 171,363 | 138,176 |
| Explore, riding | 110 | 97 | 171,506 | 138,188 |
| Meet Naji | 107 | 95 | 169,885 | 143,738 |

His shadow went from 50,361 triangles in 17 draws to 33,407 in 9. What is left is all his. Pictures, shapes held and shader programs are the same or fewer.

## Frame times

Middle of three runs, in ms.

| Place | Middle frame, before | After | Slowest 5%, before | After | Slowest 1%, before | After | Worst gap, before | After |
|---|---|---|---|---|---|---|---|---|
| Barn, close | 204 | 194 | 266 | 290 | 266 | 290 | 274 | 297 |
| Whole farm | 154 | 160 | 186 | 195 | 191 | 201 | 219 | 215 |
| Hay | 182 | 182 | 261 | 239 | 261 | 239 | 284 | 250 |
| Hill, close | 189 | 182 | 256 | 222 | 256 | 225 | 359 | 238 |
| Greeting | 156 | 145 | 203 | 184 | 205 | 200 | 220 | 207 |
| Explore, standing | 194 | 198 | 229 | 252 | 229 | 252 | 242 | 263 |
| Explore, riding | 195 | 191 | 245 | 204 | 257 | 220 | 305 | 230 |
| Meet Naji | 201 | 200 | 254 | 259 | 254 | 259 | 264 | 265 |

- Every frame here is over 100 ms, so the counts over 50 and 100 ms a minute are simply the number of frames. There were no gaps over 400 ms in either version.
- One version differs from itself by up to 60 ms from run to run, more than the two differ. None is 10% slower in the slowest 5%.

## What each change saves

Too small to see through that, so each was compared inside one frozen frame, at 480 × 300, drawn turn about with and without it.

| | Without it, with it | Faster in |
|---|---|---|
| Neighbors as plain copies (the first step down) | 39.7, 38.5 ms | 48 of 60 pairs |
| No neighbors (the second) | 39.8, 38.0 ms | 51 of 60 |
| Hens, wheelbarrow and the rest drawn only where they can be seen | 40.8, 39.6 ms | 43 of 60 |
| His shadow left out of a frame (every other one, at the second step) | 74.4, 60.4 ms | 40 of 40 |
| Mountains painted or not (the second step) | 73.0, 72.9 ms, 1.0 between pairs | 29 of 40 |
| Six martins gone altogether | 60.3, 60.5 ms | 17 of 40, so nothing |
| Round trees, bushes and posts gone altogether | 57.2, 57.2 ms | 18 of 40, so nothing |
| Trailer gone altogether | 57.4, 59.5 ms | 17 of 40, so nothing |

So the martins, the trees and the trailer were left alone. The outhouse wasn't measured.

## Easing off

Frame times fed to `src/steady.ts` (`tests/unit/quality.test.ts`):

| | Before | After |
|---|---|---|
| A hitch of 120 or 500 ms every second or so, smooth in between | Nothing happened | One step down, compared, and undone if it didn't help |
| One hitch of 500 ms, or time in another app | Nothing | Nothing |
| 18 frames a second, then 60 | Down, and back | Down, and back a step at a time |
| Held to 30 to save the battery | Noticed, all put back | The same |

Going down and up a step while riding made no hitch: the worst frame of the 25 after was 94 to 131 ms, against 96 to 104 before.

## Round and round

- Opened, ridden, About and closed ten times: 79 shapes, 36 pictures, 70 programs, 34 frame callbacks and 9 listeners after every one.
- Five minutes of riding: level from the third minute (84 shapes, 37 pictures, 73 programs, 81 MB).
- The recorder from the clean-up (below) says that where Naji and the camera are, every sound and every page are the same as before at every moment of its 12 runs. Only the list of shapes and the pictures differ, as they should.

## Not checked

- A real phone, a real graphics card, Safari and Firefox. All phone checks are Chromium at a phone's size, with touches made by the test.
- Battery and heat. The times of the very first opening and the first Explore, before anything is stored.

# Before and after the clean-up (the version before that)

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
