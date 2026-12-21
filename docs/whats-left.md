# What's left, the parking lot, and what costs the most

Written 12-21-2026. Code is on branch `claude/vigilant-ramanujan-1e5zfd` in both repos
(`christmas-card` and `naji-blender`). Vercel builds a preview of that branch. `main` is still
scene 2, and christmas-card-c9hs.vercel.app is the ChatGPT version, not this one.

## Where it stands

| Piece | State |
|---|---|
| Closed card | Done: 5 × 7 upright hard card on the green table (#6f9476), a little open, with a shadow |
| Opening | Done: swings open left to right, lies flat, only the card shows |
| Wreath and percent | Done: on the board right where the greeting writes in |
| Pop-up farm | Done: grows up out of the inner board |
| Camera plan | Done: back camera, Naji at the barn door, back, hay, back, close-up, back, then the hover straight down onto the greeting |
| Run | Done: 3 laps, stops at the trough (the trough shows only in Explore) |
| Trough and jug | Done: ice, broken by the milk jug with its US handle |
| Barn | Done: trimmed, with two stalls on the left, a plain right wall and flat straw beds |
| Wire | Done: only on the back (How this was made) |
| Full bake | Done: 12-21, 20:22–21:32 UTC |

## Left before it goes out

These are small and in rough order.

| # | Task | Why | Size |
|---|---|---|---|
| 1 | Try it on a real iPhone and a real Android phone | Every check so far ran on a laptop with no graphics card | Your phone, 10 min |
| 2 | Make the open card bigger on upright phones | It looks small while the farm grows | Small: camera framing only |
| 3 | Remove the faint dark outline around the ground at the very start of the growth (about 0.4 s) | It shows for a moment while the ground is still flat | Small |
| 4 | Add a text-message preview picture (`og:image`) | Links look bare in Messages without one | Small: one render, one tag |
| 5 | Choose where it lives and put it online | `christmas.chrislanejones.com` or `chrislanejones.com/christmas/` both work | Small |
| 6 | Merge the branch into `main` once you're happy | `main` is still scene 2 | Your call |
| 7 | Measuring page (the credit card and hands joke) | Not started. Needs the photo, with the card number covered | Medium |

## Parking lot

You asked to come back to these later.

### A. How this was made: the peel-back

- The inner board's right half is taped, not glued. It peels back and flips over to the left.
- Its underside shows the metal wire trace, the CR2032 coin battery and the chip board.
- The right page (the outer card's inner face) shows the About message.
- The ChatGPT version is the reference, but its chip board needs to look better.
- Size: **medium to large**. It needs a new turning board, an underside drawing and a new camera move.

### B. Explore: bumping into things and easier controls

- **Collisions:**
  - Naji bumps into trees and the fence instead of running through them.
  - The trough is solid.
  - Hay bales can get knocked over.
- **Easier controls:** forward, back and reversing feel wonky.
  - Option: arrows steer relative to the screen, not to Naji's nose.
  - Option: going back walks him backward slowly instead of spinning him.
- **Maybe:** let him go into the barn ("I don't know"). The two stalls on the left are kept for this.
- Keep it light on memory for phones: use simple boxes and circles for bumping, not the real shapes.
- Size: **medium**.

### C. Optimization pass

See the numbers below. The easy wins are listed under "Easiest savings".

### D. Smaller ideas

- Staggered pop-up: trees, then barn, then fence, one after another, like ChatGPT's
  `scene-3-card-flip` branch, instead of everything growing at once.
- `&from=` or a short message per person in the link.

## What costs the most

Measured on the 12-21 full bake, mid-show, 1280 × 800.

### Download: about 2.2 MB the first time

| Part | Size |
|---|---|
| Farm 3D file (barn, trees, ground, hay, fence, trough) | 807 KB |
| Naji 3D file | 637 KB |
| Code: the 3D engine and the scene (zipped) | 270 KB |
| "Merry Christmas…" words | 208 KB |
| Card shadow picture | 140 KB |
| Code: the page and the card (zipped) | 72 KB |
| Ending pictures (wide 55 KB, tall 28 KB) | 83 KB |
| Timing data (`scene.json`) | 32 KB |
| Naji in his hat (cover photo) | 22 KB |
| Styles | 9 KB |

### Graphics memory: about 48 MB of pictures

This is the one that matters most on phones. A picture is small to download, but the graphics
chip holds it fully unpacked.

| Picture | Size | Download | Memory |
|---|---|---|---|
| **Barn and wood** (`farm-boards`) | 2048 × 2048 | 178 KB | **about 21 MB** |
| Ground and snow (`farm-ground`) | 2048 × 1156 | 39 KB | about 12 MB |
| Naji's coat (`naji-coat`) | 1536 × 1536 | 63 KB | about 12 MB |
| Card shadow | 930 × 346 | 140 KB | about 1.6 MB |
| Naji's mane and tail (`naji-strands`) | 512 × 512 | 41 KB | about 1.3 MB |

The page's JavaScript memory is about 48 MB. That's normal for a three.js page.

### Shapes drawn each frame: about 206,000 triangles in 26 draws

26 draws is very low, which is good: draw count is what usually slows phones down.

| Part | Triangles | Note |
|---|---|---|
| **Trees, bushes, hay, fence, roof snow, lights** (one merged piece) | **82,900** | The breakdown is in the next table |
| Ground and snow field | 36,700 | |
| "Merry Christmas…" words | 33,300 | A lot for text |
| Naji's hair (mane and tail) | 13,500 | Also drawn into the shadow |
| Naji's coat | 12,000 | Also drawn into the shadow |
| Barn boards | 10,500 | Was 4,332 for the barn before the trim, now 942 |
| Naji's blanket | 9,100 | Also drawn into the shadow |
| Naji's hooves, hat and other hard parts | 2,600 | Also drawn into the shadow |
| Naji's eyes | 2,200 | Also drawn into the shadow |
| Barn doors (2) | 3,100 | |
| Card shadow and small bits | about 600 | |

Naji casts a shadow, so the browser draws all of him (about 39,000 triangles) twice every
frame. Only he is lit live; the farm is baked and costs no lighting.

### Inside the merged farm piece

| Item | Triangles |
|---|---|
| Bushes and their snow | 14,000 |
| Hay and its snow | 10,000 |
| Bare trees (4), with snow | 6,000 each |
| Fence | 7,900 |
| Pines (5) | 5,200 each |
| Roof snow | 3,600 |
| Light bulbs and cord | 3,500 |
| Trough and jug | 1,700 |
| Roof | 1,500 |

## Easiest savings

These are ideas for the optimization pass, not done yet.

| Change | Saves | Looks different? |
|---|---|---|
| Barn and wood picture at 1024 (phones only, or everyone) | **about 16 MB** of memory | Barely, from the card's distance |
| Ground picture at 1024 wide | about 9 MB | Barely |
| Naji's coat at 1024 | about 7 MB | Only in Explore close-ups |
| Lighter words model | about 20,000 triangles, about 120 KB | No, seen from above |
| Halve the bushes and hay | about 12,000 triangles | No, the camera rarely gets close |
| Lighter pines (3,000 each) | about 11,000 triangles | Slightly, at the hay camera |
| Smaller shadow map on phones (512) | Some frame time | Softer shadow under Naji |
| Card shadow as a small JPG or a CSS blur | about 100 KB | No |

Doing the first three alone cuts graphics memory from about 48 MB to about 16 MB.
