// Explore: you ride him, with the keys or the pad, on the farm's own ground and round what stands on it. Each step: what you
// press (reins.ts), what is in the way (bumps.ts), the walls (explore.ts), and his feet on the hill (seat.ts).
import type { Vector3 } from "three";
import type { Bits } from "../Bits";
import type { Farmland } from "../explore";
import { passOuthouse } from "../Outhouse";
import type { Drive, Riding } from "../Naji";
import { level, strong } from "../quality";
import type { SceneData } from "../scene";
import { BODY, makeBumps } from "./bumps";
import type { Effects } from "./effects";
import type { Ground } from "./ground";
import { makeHop } from "./hop";
import { inBarnAt, ROPE, type BarnSpot } from "./places";
import { makeReins } from "./reins";
import type { Seat } from "./seat";
import type { Yard } from "./yard";

type Parts = { scene: SceneData; him: Drive; ground: Ground; yard: Yard; seat: Seat; effects: Effects; bits: Bits; barn: BarnSpot; onFound: (words: string) => void };
type Now = {
  /** Where you see him from, and how far you are looking away from there by yourself (rideCamera.ts). */
  eye: Vector3;
  glance: number;
  calm: boolean;
  /** He stands at the rope in the barn, to look at Grandma's nativity. */
  looking: boolean;
};

export function makeRider({ scene, him, ground, yard, seat, effects, bits, barn, onFound }: Parts) {
  /** How he is going: which way he faces, how hard he runs, how far he leans. */
  const me: Riding = { effort: 0, facing: 0, lean: 0, spin: 0, rate: 0 };
  let riding = false, atRope = false;
  let sprint = 0; // 0 to 1, after a second of straight galloping
  const reins = makeReins(me), hop = makeHop({ scene, him, me, seat }), bump = makeBumps({ scene, him, me, yard, bits, effects, onFound });
  const from = { x: 0, z: 0, yaw: 0 }, to = { x: 0, z: 0, yaw: 0 };
  const trodOn = (x: number, z: number, reach: number) => effects.trodOn(x, z, reach, me.facing);

  /** He stands still, facing this way. */
  function halt(facing: number) {
    Object.assign(me, { effort: 0, facing, lean: 0, spin: 0, rate: 0 });
    reins.reset();
    hop.reset();
    sprint = 0;
  }

  /** Fast devices: galloping straight on, he finds another gear. */
  function runFaster(straight: boolean, dt: number) {
    if (!strong) return 0;
    sprint = Math.min(1, Math.max(0, sprint + (straight ? dt / 1.4 : -dt * 1.8)));
    return sprint;
  }

  function go({ eye, glance, calm }: Now, land: Farmland, dt: number) {
    const facedLast = me.facing, { x: wasX, z: wasZ } = him.at;
    const seen = Math.atan2(eye.x - wasX, eye.z - wasZ) - glance;
    const step = reins.step({ at: him.at, seen, inside: land.inBarn(wasX, wasZ), land }, him.slope, dt);
    const gear = runFaster(me.effort > 0.9 && step.going && Math.abs(me.facing - facedLast) < dt * 1.2, dt);
    const meters = step.meters * (1 + 0.4 * gear), strides = step.strides * (1 + 0.15 * gear);

    const wayX = Math.sin(me.facing), wayZ = Math.cos(me.facing);
    let x = wasX + wayX * meters, z = wasZ + wayZ * meters;
    // The barn's aisle is narrower than he is long, and a fence stops his nose: he steps over to where there is room as he turns.
    const room = step.wheeling ? land.roomy(wasX, wasZ) : null;
    if (room) {
      const far = Math.hypot(room.x, room.z), over = Math.min(far, 1.5 * dt) / (far || 1);
      x = wasX + room.x * over;
      z = wasZ + room.z * over;
    }

    const hit = bump({ x, z, meters, dt, calm, land });
    if (hit.stumbled) sprint = 0;
    if (!calm) passOuthouse(wasX, wasZ, Math.abs(meters) / dt);
    yard.step(dt, land, false);

    // The whole of him stays out of the walls, and turning on the spot counts too. He slides along them; head-on, he pulls up.
    Object.assign(from, { x: wasX, z: wasZ, yaw: facedLast });
    Object.assign(to, { x: hit.x, z: hit.z, yaw: me.facing });
    const walled = land.keepOut(from, to);
    him.at.x = to.x;
    him.at.z = to.z;
    me.facing = to.yaw;
    reins.unstick(facedLast, dt);
    if ((hit.bumped || walled) && Math.abs(meters) > 1e-6) {
      // How much of the step he got: none against a tree, nearly all of it along a rail.
      const got = Math.max(0, ((him.at.x - wasX) * wayX + (him.at.z - wasZ) * wayZ) / meters);
      if (got < 0.75) me.effort -= me.effort * Math.min(1, dt * 7 * (1 - got));
    }

    const here = land.height(him.at.x, him.at.z);
    him.yaw = me.facing;
    seat(Number.isNaN(here) ? him.at.y : here + land.hop(him.at.x, him.at.z), dt, level === 0);
    yard.bushes.step(dt, him.at, me.facing, BODY, trodOn);
    him.lean = me.lean;
    him.strides += strides;
    him.full = Math.min(1, Math.abs(me.effort));
  }

  return {
    me,
    /** He has been stood at the rope. */
    atRope: () => atRope,
    /** For tests. */
    hop: hop.now,
    sprint: () => sprint,

    step(now: Now, dt: number) {
      const land = ground.need();
      if (!riding) {
        riding = true;
        halt(him.yaw);
        yard.reset();
      }
      if (now.looking && !atRope) {
        const at = inBarnAt(barn, 0.42, ROPE.v);
        him.at.set(at.x, land.height(at.x, at.z) || 0, at.z);
        halt(barn.turn);
      }
      atRope = now.looking;
      if (!strong || !hop.step(land, dt)) return go(now, land, dt);
      yard.bushes.step(dt, him.at, me.facing, [], trodOn);
      yard.step(dt, land, true);
    },

    /** Back to the card. True if you were riding him until now. */
    stop() {
      if (!riding) return false;
      riding = false;
      yard.reset();
      return true;
    },
  };
}
export type Rider = ReturnType<typeof makeRider>;
