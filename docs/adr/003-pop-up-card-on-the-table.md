# ADR-003: The card is a 5×7 hard card that opens on a table into a pop-up farm
Date: 2026-12-21   Status: proposed

## Context
The card should look and open like a real store card: 5 by 7, upright, opening left
to right, hard board (the battery is on the back). Open, it lies flat on a table and
the farm stands up out of it like a pop-up card. The camera films it from outside the
card at an angle, cutting in close now and then, and finishes looking straight down on
the greeting. Until now the farm filled a landscape card-shaped window, with the
greeting view and the loader framed for that window.

## Decision
- The whole window is the 3D view, a green table (`#6f9476`). The card is modeled in
  `src/CardModel.tsx` from the sizes in `src/card.ts`: two 5×7 pages (a 38 × 26.6 m
  spread in the farm's units), green stock with a cream face, and a white hard board
  glued across both pages with a 1.5 m margin. The farm is clipped to that board with
  four clipping planes, and the sky is hidden.
- The page still draws its own closed card in CSS, so the cover shows before three.js
  loads. Opening hands over to the 3D card, which starts from the same view (straight
  down, the same size on screen) and swings its cover open. The hand-over happens on
  the first 3D frame after opening, once the cover's picture is drawn.
- The cover's swing (`unfold.u`, 1.8 s) runs on wall time before the show's clock
  starts. The clock still starts only once the farm is ready (the wreath) and the
  cover is open. Everything after that is still a function of `show.t` (ADR-001).
- `TIME` changes: `grow` 2.0 (the farm scales up from the board), `rise` 16.6 (as he
  hops the fence), `over` 21.6, `write` 19.8, `end` 26.0. `god` and `turn` go.
- Shots in `src/director.ts`: the back camera (past the card's bottom edge, about 36°
  down, the whole board in view) with short cuts to close cameras at the barn door,
  the hay and the hill, then a slow straight hover to an 88° view of the words.
- The wreath is DOM (drei `Html` with `transform`) lying on the board at the
  greeting's middle, so it shows real download progress before the farm exists.
- The wire tube on the farm is gone; the wire only shows on the back.
- No scene.json keys change.

## Consequences
- Phones held upright see the whole landscape spread small while it grows; the close
  shots and the words view fill the screen.
- The snow field past the farm's ground is clipped flat to the board, so the board's
  edge shows the cut snow. ChatGPT's `scene-3-card-flip` branch has a staggered
  pop-up (hills, then the barn folding up, then two waves of trees) that could replace
  the single scale-up later.
- The back side still turns over as a CSS card; tearing the farm board off to show the
  speaker and battery is a later idea.
