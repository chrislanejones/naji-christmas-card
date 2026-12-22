// His run in the show: where he is at each moment of the clock, and the hay he brushes on the way. With reduced motion he
// just stands at the water trough. Come to meet him while he still runs and he pulls up; leave, and he gallops on.
import { Vector3 } from "three";
import type { Drive } from "../Naji";
import { level } from "../quality";
import type { Road, Run, SceneData } from "../scene";
import type { Ground } from "./ground";
import type { Seat } from "./seat";
import type { Yard } from "./yard";

/**
 * The show's hay, kept quiet: he brushes the near stack that stands half in the road. The bottom bale is nudged aside, the
 * top one rolls off, and one bale slides down from the far row. Each: which bale, seconds after he reaches the hay, how
 * hard it is pushed away from him and up.
 */
const TOPPLE = [
  { bale: 12, late: 0, out: 1.1, up: 0.9 },
  { bale: 11, late: 0, out: 0.8, up: 0.3 },
  { bale: 4, late: 0.35, out: 0.7, up: 0.6 },
];

/** Meters he takes to pull up when you come to meet him, and a bit. */
const PULL = 4.2;

type Parts = { scene: SceneData; road: Road; run: Run; him: Drive; seat: Seat; ground: Ground; yard: Yard };

export function makeShowRun({ scene, road, run, him, seat, ground, yard: { hay } }: Parts) {
  /** While he stands with you: how much of a gallop is left, and where he had got to. `late` and `more`: how far behind the clock he runs after that. */
  const pause = { on: false, effort: 1, meters: 0, strides: 0, late: 0, more: 0 };
  const forgetPause = () => void Object.assign(pause, { on: false, late: 0, more: 0 });
  let before = 0; // the clock, on the last frame
  const ahead = new Vector3(), spot = new Vector3();
  const passesHay = run.when(scene.landmarks["hay corner"].meters + 1);
  const trough = scene.spots.trough as number[]; // where his hay used to be

  /** Where he is on his run. Come to meet him and he pulls up, clear of the hop. Leave, and he gallops on. */
  function along(t: number, dt: number, visit: boolean) {
    const p = pause;
    if (!p.on) {
      const now = run.at(t - p.late);
      now.strides += p.more;
      const ends = now.meters + PULL;
      if (!visit || now.full < 1 || ends + 3 > run.brakes || road.hops.some((at) => ends > at - 3 && now.meters < at + 2)) return now;
      Object.assign(p, { on: true, effort: 1, meters: now.meters, strides: now.strides });
    }
    p.effort = Math.min(1, Math.max(0, p.effort + dt * (visit ? -0.6 : 0.8)));
    // Shorter, slower steps as he stops, the same as when you ride him (steer in Naji.tsx).
    const strides = p.effort > 0 ? (dt / 0.8) * (1 - 0.42 * (1 - p.effort)) : 0;
    p.strides += strides;
    p.meters += run.speed * 0.8 * strides * p.effort;
    if (!visit && p.effort === 1) {
      p.on = false;
      p.late = t - run.when(p.meters);
      p.more = p.strides - run.at(t - p.late).strides;
    }
    return { meters: p.meters, strides: p.strides, full: p.effort };
  }

  /** He brushes past the hay and a few bales roll off. */
  function brushHay(t: number, dt: number, calm: boolean) {
    if (calm || level === 0) return; // on slow devices the stack stays put
    for (const { bale, late, out, up } of TOPPLE) {
      const when = passesHay + late;
      if (before >= when || t < when || t - before > 0.5) continue; // Skip jumps past it
      const { at } = scene.solid.bales[bale], { meters } = run.at(t);
      road.at(meters, spot);
      const dx = at[0] - spot.x, dz = at[2] - spot.z, far = Math.hypot(dx, dz);
      road.tangent(meters, ahead);
      hay.knock(bale, (dx / far) * out + ahead.x * 0.6, up, (dz / far) * out + ahead.z * 0.6);
    }
    const land = ground.get();
    if (land && hay.busy()) hay.step(dt, land);
  }

  return {
    passesHay,
    /** Whether he still has some way to go at this time. */
    busy: (t: number) => t < run.stops + 1 + pause.late || pause.on,

    step(t: number, dt: number, { calm, visit }: { calm: boolean; visit: boolean }) {
      if (t < before) {
        // Replay, or the card was closed: he starts over.
        hay.reset();
        forgetPause();
      }
      brushHay(t, dt, calm);
      before = t;
      const now = calm ? run.at(Infinity) : along(t, dt, visit);
      road.at(now.meters, him.at);
      road.tangent(now.meters, ahead);
      him.yaw = Math.atan2(ahead.x, ahead.z);
      // Pulling up at the end of his last lap, he turns to look right at the iced-over water trough.
      if (!pause.on && now.meters > road.length - 6) {
        const look = Math.atan2(trough[0] - him.at.x, trough[2] - him.at.z);
        him.yaw += Math.atan2(Math.sin(look - him.yaw), Math.cos(look - him.yaw)) * (1 - now.full);
      }
      seat(him.at.y, dt);
      him.lean = -road.lean(now.meters) * (pause.on ? pause.effort : 1);
      him.strides = now.strides;
      him.full = now.full;
    },

    /** Back from riding him: he is wherever the clock says, not where he stopped for you. */
    reset: forgetPause,
  };
}
export type ShowRun = ReturnType<typeof makeShowRun>;
