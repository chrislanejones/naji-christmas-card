# How the code fits together

The page is plain React. Everything three.js is in one lazy file behind it, so the closed card shows at once. Two small
pieces of state hold it all together, and neither knows about the other's details:

| | What it holds | Who changes it | How often |
|---|---|---|---|
| `src/page/flow.ts` | Where you are: open, loading, the greeting, Explore, Meet Naji, About, or the picture card | A pure reducer, by named steps | When something happens |
| `src/show.ts` | The clock, the cover's swing and the turn to About | A few named functions on the page, and `src/world/clock.ts` each frame | Every frame |

Anything that changes every frame stays out of React: it lives in plain objects that the frame callbacks write and read.

```mermaid
flowchart TD
  App["App.tsx<br>the page"] --> flow["page/flow.ts<br>where you are"]
  App --> parts["page/*<br>cover, buttons, hints, fallback"]
  App -. lazy .-> World["World.tsx<br>the canvas"]
  App --> show["show.ts<br>the clock"]
  World --> Card["CardModel.tsx<br>the card in 3D"]
  World --> Farm["world/Farm.tsx<br>who does what, and when"]
  Farm --> clock["clock"] --> show
  Farm --> run["showRun<br>his run in the show"]
  Farm --> rider["riding<br>reins, bumps, hop, seat"]
  Farm --> yard["yard<br>all he can knock about"]
  Farm --> cams["cardCamera, rideCamera"]
  Farm --> things["Naji, Barn, Hens, Trailer ...<br>one file each"]
```

## Who is in charge of what

| File | Its one job |
|---|---|
| `src/App.tsx` | Joins the page's state to the clock, and hands the keyboard focus on |
| `src/page/flow.ts` | Where you are, and which steps lead where. No React, no browser |
| `src/page/useFade.ts` | The one timer for "fade out, then do this". Going anywhere else first calls it off |
| `src/page/useMusic.ts` | On, off, or played through, and remembering that you turned it off |
| `src/World.tsx` | The canvas and its settings |
| `src/world/Farm.tsx` | Makes the farm's parts, hands them to each other, and calls them in order each frame |
| `src/world/clock.ts` | Moves the clock. Nothing else does while the card runs |
| `src/world/showRun.ts` | Where Naji is at each moment of the show, and pulling up when you come to meet him |
| `src/world/riding.ts` | One step of riding him. `reins.ts` reads what you press, `bumps.ts` what is in the way, `hop.ts` the jump over the rail |
| `src/world/seat.ts` | His feet on the hill, for the show and for riding |
| `src/world/cardCamera.ts` | The camera while the card has it: the show, the greeting, About |
| `src/world/rideCamera.ts` | The camera while you are down there with him |
| `src/world/yard.ts` | Everything he can knock about, and the one `reset()` that puts it all back |
| `src/world/ground.ts` | The ground's height and what is solid, worked out once and shared (`src/explore.ts` does the sums) |
| `src/world/files.ts` | The farm's files in the 3D scene, and letting them go for "Try again" |
| `src/quality.ts` | How much of the card a device gets |
| `src/steady.ts` | Decides, from frame times alone, when to take something away and when to give it back |
| `src/world/Ease.tsx` | Times the frames for it, and passes on what it says |
| `src/count.ts` | Counts visits with Google Analytics, only on the real address. It never tells whose card it is |
| `src/world/Lost.tsx` | Notices when the graphics chip lets go for good |

## Each frame, in this order

React Three Fiber runs the lowest number first, and those with the same number in the order they were mounted. The order
matters: he can't be drawn where he will be, nor the camera follow where he was.

| Priority | What runs | Reads | Writes |
|---|---|---|---|
| -3 | The clock (`Farm.tsx`, `clock.ts`) | frame time | `show.t`, `peel.u`, the breeze |
| -2 | Naji, then the pen (`showRun.ts` or `riding.ts`) | `show.t`, or the keys and pads | where he is, everything he knocks |
| -1 | Frame timing (`Ease.tsx`), then the camera | where he is | sharpness, `eased.cut`, the camera |
| -0.5 | The card's own boards, the camera's near and far (`Depth.tsx`), the farm growing up | camera, `show.t` | `pop.value`, what is shown |
| -0.4 | The sky and the far country | camera height | `air` |
| -0.25 | Hoofprints | hooves | the prints |
| 0 | Everything that only follows: his joints, the hens, the ball, vapor, light, snow | all of the above | its own shape |

A frame never moves anything by more than 0.05 seconds (0.1 for the clock), so after a hitch it goes on from where it was.
The clock stands still in a hidden tab, and while a test sets `show.manual`.

## Coordinates

Meters, with x east, y up and z south. The card's middle is the origin, and lies open 10 × 7 (`src/card.ts` turns those
into meters). A direction is an angle round y with 0 toward +z, as in `Math.atan2(x, z)`. `scene.json` uses the same.
Blender's own axes are turned into these when the farm is exported.

`ride` and `look` (`src/ride.ts`) are on the screen instead: x right, z toward you. `reins.ts` turns them into the
farm's directions by where the camera is.

## What each way back puts back

| You press | The clock | Naji | What he knocked about | The page |
|---|---|---|---|---|
| Replay | 0, from a shut card that opens by itself | Starts over, any pause forgotten | The show's hay | Greeting unsettled. Files stay |
| Back to card, from Explore | Goes on | Wherever the clock says | All of it (`yard.reset()`) | Focus on the button that led there |
| Back to card, from Meet Naji | Goes on | Gallops on from where he stood, that much later | Nothing was | The same |
| Explore | Goes on | From where he stands, at rest | All of it | The hint, for what is left of its 20 seconds |
| Close | 0 | At the barn | All of it | The cover, with the focus. Files stay |
| Try again | 0 | New | New | The files are dropped and fetched again |
| View still card | Stops with the farm | New next time | All of it | The picture card, with "Back to the moving card" |

## Files and who lets them go

| What | Owner | Let go |
|---|---|---|
| The five downloads and their `blob:` addresses | `src/downloads.ts` | "Try again" only |
| What three.js made of them | three's and drei's own caches, by address, used by `world/files.ts` | "Try again" only, once the broken scene is off the page |
| Shapes and materials a part makes as it mounts | That part, in its `useEffect` clean-up | When it unmounts |
| Shapes and pictures made as a file loads | The file. There is one of each, whatever is drawn | Never |
| The TV, sign, nativity, ball, puddle and treat | Their own lazy files | They stay once fetched. If one fails, `Quiet` leaves it out and the card goes on |

So nothing may dispose of what came out of a `.glb`: the same farm comes back when the card is opened again.
`tests/browser/leaks.spec.ts` goes round the whole card five times and checks that nothing piles up.

`src/readScene.ts` checks `scene.json` as it comes in. A bad file shows the picture card with "Try again", and the
console says which values are wrong.

## How much a device gets

Three separate questions, all answered in `src/quality.ts`:

1. **What is there at all** (`level`). Everything, for everyone. Only `?extras=medium` or `slow` on the link changes it, for testing.
2. **How sharp to start** (`startSharp`). A guess from cores, memory and screen (`src/device.ts`). It is only a hint.
3. **What to leave out for now** (`eased`). Real frame times decide (`src/steady.ts`), and it all comes back when frames are quick again.

A finger as the pointer says how the card is steered, not how fast the device is: it only asks more before starting at full
sharpness, and halves his shadow's picture. Reduced motion is separate from all of this. It is what someone asked for.

### Easing off

The numbers are at the top of `src/steady.ts`. It looks for two different things:

- **Slow all the time**: the average over two seconds. Sharpness goes first, then snow and background.
- **Hitches that keep coming back**: three gaps of 100 ms or more in five seconds. The average hides these.

One thing is taken away at a time. After a hitch it waits a second, then compares five seconds with the five before. If that
didn't help, it gives it back and waits 30 seconds before the next try, then twice as long. A single hitch, a hidden tab,
a new scene and a turned phone don't count. While developing, `cardEaseLog` in the console says what it did and why.

| `eased.cut` | What is different |
|---|---|
| 0 | Nothing |
| 1 | Half the snow. The neighbors are their plain copies (1,877 triangles, not 7,346), which stand in the same place |
| 2 | No neighbors, mountains or far trees. His shadow is drawn every second frame. No lens flare or hoof shades |

Nothing here ever turns off riding, the greeting or "Visit the barn".

### When it can't be used at all

At the lowest sharpness and `cut` 2, and still under 15 frames a second for ten seconds, a small "View still card" is offered,
once a visit. It never goes there by itself. The picture card is also what shows when the farm can't load, there is no 3D,
or the graphics chip lets go for more than five seconds. "Try again" is there for what might work a second time.

The page lies within the phone's safe area already, because `index.html` doesn't ask for `viewport-fit=cover`. So nothing
adds padding for the notch, or it would count twice.

### Room for more hints later

Not built. If a browser can one day say more, it can come in beside `device.ts`, and only as a hint: frame times still decide.

```ts
type Pressure = {
  /** The device is getting hot or busy: ease off a step sooner. */
  onStrain: (listen: (how: "fair" | "serious" | "critical") => void) => () => void;
};
```

- `PressureObserver`, long animation frames and `navigator.cpuPerformance` would each be looked for first, and left out where missing.
- It would call `steady` with a wish for one step less, never set `eased` itself, so there is still one owner.

## Changing the shapes

A part's shape, its place, what stops Naji and what he does to it are kept apart, so one can change without the others:
[object-inventory.md](object-inventory.md) has them all, with what each one costs.

- Places come from `scene.json` (`spots`, `solid`) or a small file of their own (`src/privy.ts`, `src/bushes.ts`).
- What stops him is always a circle or a thick line on the ground plan (`src/explore.ts`), never the real shape.
- The farm's parts fold up out of the card by a tag on every point (`_POP`, `src/pop.ts`). A new shape in `farm.glb` needs it too.
