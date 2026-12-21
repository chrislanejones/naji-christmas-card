# ADR-002: Scene 3 adds laps, keeps the clock running past the greeting, and grows scene.json
Date: 2026-12-21   Status: proposed

## Context
Scene 3 asks for more of Naji: after the first run he leaves the road, hops the
bottom rail of the field fence and rejoins the lane, three more times, then stops
at the water trough. The camera gets a low fence shot and lap-2 close-ups, so the rise,
the writing and the greeting move one lap later. The barn doors now slide open
on the clock. ADR-001's clock stopped at `TIME.end`, the moment the greeting
settles, but the laps run well past that.

## Decision
- `TIME` in `src/show.ts` moves one lap later: doors 2.4 to 3.4, rise 23.1,
  write 24.8, god 27.0, turn 29.4, end 32.8. `LAPS = 3`. The close-up and fence
  marks are not in `TIME`: `src/director.ts` works them out from the run
  (`run.when(meters)`), so a re-baked road moves them with it.
- The clock keeps counting in the `done` state until `run.stops + 1` (about
  55 s), so he finishes his laps under the held greeting. It also runs while
  exploring, for the snow kicks. Skip still sets `show.t = TIME.end`.
- His course is built in `src/scene.ts` from two baked paths, not one long one:
  road[0, leave], then `LAPS` times (lap + road[rejoin, leave or end]). The
  Blender braking table is offset by the extra course length, so his stop is
  Blender's own.
- New scene.json keys from `web_farm.py --card`:
  - `lap`: `length`, `step`, `points`, `lean`, `leave`, `rejoin`, and
    `hop: { at, span, height }`. The hop is raised points in the lap itself.
  - `doors`: per node (`Barn door left`, `Barn door right`), `at` (open) and
    `shut` (the slide to nearly shut), in web coordinates.
  - `spots.trough` replaces `spots.hisHay`: the water trough (card_trough.py)
    stands where his hay was, and he turns to face it as he stops.
  - `spots.gapPosts`, `spots.bottomRail` (height, half-thickness), and
    `spots.barnSize` (length, width, aisle half-width) for Explore. The web
    falls back to the naji_route.py numbers if `barnSize` is missing.
- Farm and greeting views reuse the director's shot style. Blends near him
  swing round him instead of going straight; the rise and the turn to the
  greeting still go straight.
- The wreath loader no longer holds the show for a minimum time or a full
  wreath: the camera has to catch him coming out of the barn.

## Consequences
+ One clock still drives everything, and Skip, Replay, Close and reduced
  motion are still plain assignments.
+ A re-baked lap or road moves the close-ups with it.
- `done` no longer means "nothing moves". Anything that assumed a still frame
  after the greeting (the drag controls, the shadow on the words) has to allow
  for him passing. His shadow fades after the rise for that reason.
- scene.json has more keys to keep in step with `src/scene.ts` (ADR-001's
  pre-mortem applies twice over).
- The card plays for about 33 s before it settles, and about 55 s in all.

## Alternatives rejected
- One baked path for the whole course: a much bigger scene.json (four laps of
  points and run frames), and any lap change means re-baking all of it.
- Stopping the clock at `TIME.end` and animating the laps on a second clock:
  two clocks to keep in step, which ADR-001 ruled out.
- Putting the close-up times in `TIME`: they'd drift the moment the run is
  re-baked.

## Pre-mortem
It is six months later and this was a mistake. Most likely reason: someone
changed `LAPS` or the lap in Blender, and the greeting (`TIME.rise` to
`TIME.end`, still fixed numbers) no longer lines up with where he is: he passes
over the words or the rise lands mid-close-up. Early warning sign: a
`make_card.sh` run that changes `lap.length` or `run.brakeFrame` with no change
to `TIME`.
