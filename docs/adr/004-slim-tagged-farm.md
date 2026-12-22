# ADR-004: Blender's files are slimmed and tagged before the page uses them
Date: 2026-12-21   Status: proposed

## Context
The baked files looked right but were heavy for phones (about 48 MB of pictures on the graphics
chip), and the farm was a few merged meshes, so the page couldn't pop parts up one by one, stop
Naji at a tree or knock over a bale. The ground picture was also baked black round its edge and
under things, which showed as a dark outline while the farm was flat.

## Decision
- `tools/slim.mjs` runs by hand after `make_card.sh`. It has its own `package.json`, so the card's
  build doesn't install it. It refuses files it has already slimmed.
- It finds the separate pieces of the merged meshes and works out what each one is from its size,
  color and place. It thins the trees, bushes, hay and words, and halves the big pictures.
- Every farm point gets `_POP`: its hinge height and when it pops up. `src/pop.ts` folds the farm
  from one number in the vertex shader, so it still draws in the same few pieces.
- The hay is one mesh of its own. `_POP` holds the bale's number there, and the shader moves each
  bale by its own matrix (`src/hay.ts`), so 13 loose bales cost one draw.
- `scene.json` gains `solid`: circles, rails, bales and tree crowns on the ground plan.
- "How this was made" (`peel` in `src/show.ts`) runs on wall time like the cover's swing, not on
  the show's clock. It all dissolves to white, the card comes back bare, and the board's right half
  turns over. This replaces turning the whole card over, except where there is no 3D.
- Riding: down backs him up, and the camera swings round behind him as he goes.

## Consequences
- A new bake must go through `slim.mjs`, or the card won't pop up and Explore fails.
- What a piece is comes from rules about its shape. If the farm's design changes a lot, check the
  counts the script prints (9 trees, 6 bushes, 13 bales).
- `BALES` in `src/pop.ts` must match the number of bales.
- Fast devices fold the farm by leaning every point sideways by its height, so no part needs a pivot
  of its own. `strong` in `src/quality.ts` picks the shader once, as the page opens.
- The loose ice is a mesh of its own too, with each piece's middle in `_MID`.
