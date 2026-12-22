# ADR-001: Scene 2 runs on one module-level clock and replays a Blender bake
Date: 2026-12-21   Status: accepted

## Context
Scene 2 is a ~22 s scripted camera run. Naji gallops a baked farm, then the
greeting writes itself into the snow and the camera holds on it. The brief asked
for one clock and no per-frame React state. The 3D part runs on software
graphics in tests, and farm.glb alone is 1.0 MB (1,005,864 bytes).

## Decision
- `src/show.ts` exports a mutable singleton `show = { t, state, manual }` and the
  `TIME` landmarks. `src/world/clock.ts` advances it in a useFrame at priority -3. The
  horse drive and pen read it at -2, the camera director (`src/director.ts`,
  pure functions of t and aspect) at -1, Naji at 0. React re-renders only on
  open, settled and close.
- `web_farm.py --card` (blender-tools `projects/naji`) bakes the lighting into
  vertex colors and textures and writes `public/scene.json`: road points, the
  per-frame run table (meters, strides, full-gallop weight), landmarks and the
  greeting outline. `src/scene.ts` replays that table instead of simulating.
  Only Naji is lit live (one directional light plus a hemisphere); the farm is
  unlit MeshBasicMaterial.
- `react-hooks/immutability` is off for `src/world/`, `src/Naji.tsx`, `src/Kicks.tsx` and `src/CardModel.tsx` only
  (8 errors). three.js materials, uniforms and mixers change every frame on
  purpose, and the rule can't tell that from a React bug.
- The Vite size warning on the lazy `World` chunk (1,018 KB, 272 KB gzip) stays.
  It loads after the cover is up, behind a loading screen.

## Consequences
+ Skip, Replay and reduced motion are plain assignments (`show.t = TIME.end`).
+ Any frame can be reproduced from t and aspect, which is how the test video
  gets recorded.
- Per-frame code must never call setState, and only review enforces that.
- scene.json is a format shared by web_farm.py and `src/scene.ts`: change one,
  change both. Any road or run change in Blender means re-running
  `make_card.sh` (about 3 min on the GPU), which rewrites farm.glb,
  greeting.glb, card-shade.png and scene.json in `public/`.
- Two files lose a hooks rule, so a real mutation bug there won't get flagged.

## Alternatives rejected
- React state or zustand per frame: re-renders 60 times a second.
- drei or GSAP timelines: a second clock to keep in step with three's.
- Splitting the World chunk: buys nothing on a one-page card. Revisit if a
  second page needs three.js.

## Pre-mortem
It is six months later and this decision was a mistake. Most likely reason: the
card came back for next Christmas, the run got re-baked, and scene.json drifted
from `src/scene.ts`. The file has no version field and is cast straight to
`SceneData`, so a renamed key shows up as a camera parked at NaN, not an error.
Early warning sign to watch for: a `make_card.sh` run that changes scene.json's
keys with no matching diff in `src/scene.ts`.
