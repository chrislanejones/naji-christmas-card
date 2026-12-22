// From what you press to the step he takes. Up, left and right mean the way you see them, and the view swings round behind
// him as he goes (rideCamera.ts). It turns him (`me`) and says how far he goes, but he is moved in riding.ts.
//
//   Down                      backs him up slowly, still facing the same way. On the thumb pad there is no telling straight
//                             down from nearly so: there it turns him round.
//   Down and to a side        an about face: he wheels round that way, then goes on where he came from while it is held.
//   Left or right alone       turns him tightly for as long as it is held (a thumb out of doors: he goes on round in a curve).
//
// None of them minds a fence: it only pushes him off a little.
import type { Farmland } from "../explore";
import { backUp, steer, wheel, type Heading, type Riding } from "../Naji";
import { ride } from "../ride";
import { turnTo } from "./orbit";

/** An about face under way: which way round, and the heading it ends at. */
type About = { way: number; goal: number; done: boolean; stuck: number };

type Now = {
  at: { x: number; z: number };
  /** Which way round him the view is, without how far you are looking away from it: looking around doesn't steer him. */
  seen: number;
  /** He is in the barn. */
  inside: boolean;
  land: Farmland;
};

export function makeReins(me: Riding) {
  let about: About | null = null;
  let tight = false; // turning tightly just now
  const want: Heading = { x: 0, z: 0 }, stance = { x: 0, z: 0, yaw: 0 };

  /** Straight back on the pad: he turns to the side with more room. Otherwise to the side you point. */
  function wayRound({ at, land }: Now) {
    const open = ride.x === 0 ? land.roomy(at.x, at.z) : null;
    return -Math.sign(ride.x) || (open && open.x * Math.cos(me.facing) - open.z * Math.sin(me.facing) < 0 ? -1 : 1);
  }

  return {
    /** One step. `wheeling`: nearly on the spot. `going`: the way he should go is still held. */
    step(now: Now, slope: number, dt: number) {
      const { at, seen, inside, land } = now;
      const push = Math.hypot(ride.x, ride.z), low = ride.z > 0.3 * push;
      const short = turnTo(me.facing, Math.atan2(ride.x, ride.z) + seen); // from where he faces to where you point
      // In the barn the view can't always swing round behind him, for the walls. When it can't, it is only ever: turn to where
      // you point, the short way, and go. Or he would turn and turn on the spot, waiting for the view to come round.
      const beside = inside && Math.cos(seen - me.facing) > -0.55; // the view is not behind him

      if (about && ride.z <= 0.1 * push) about = null;
      if (!about && push > 0.3 && low && (ride.thumb || Math.abs(ride.x) > 0.5 * ride.z)) {
        if (beside) about = { way: Math.sign(short) || 1, goal: me.facing + short, done: Math.abs(short) < 0.5, stuck: 0 };
        else {
          const way = wayRound(now);
          about = { way, goal: me.facing + way * Math.PI, done: false, stuck: 0 };
        }
      }
      const left = about ? about.goal - me.facing : 0;
      if (about && left * about.way < 0.05) about.done = true;

      // A thumb wavers: once turning, he keeps at it.
      const corner = beside && !about && push > 0.3 && !low && Math.abs(short) > (tight ? 0.35 : 0.9);
      const sideways = !beside && !about && push > 0.3 && !low && (inside || !ride.thumb) && Math.abs(ride.x) > (tight ? 0.65 : 0.85) * push;
      const wheeling = about ? !about.done : corner || sideways;
      tight = wheeling;

      let moved;
      if (wheeling) {
        me.rate = 0;
        want.x = want.z = 0;
        if (about) moved = wheel(me, about.way * 4.4, dt, left);
        else if (corner) moved = wheel(me, Math.sign(short) * 3.6, dt, short);
        else moved = wheel(me, -ride.x * (inside && ride.thumb ? 1.8 : 2.9), dt); // in the barn a thumb needs time to stop him where you want
      } else {
        me.spin -= me.spin * Math.min(1, dt * 9);
        if (!about && ride.z > 0.2 && low) moved = backUp(me, ride.x, dt);
        else {
          if (ride.x === 0 && ride.z === 0) want.x = want.z = 0;
          else {
            const goal = land.guide(Object.assign(stance, { x: at.x, z: at.z, yaw: me.facing }), turnTo(0, about ? about.goal : Math.atan2(ride.x, ride.z) + seen));
            want.x = Math.sin(goal) * push;
            want.z = Math.cos(goal) * push;
          }
          moved = steer(me, want, dt, slope, inside && ride.thumb ? Math.min(0.55, ride.pace) : ride.pace); // and there is no room to gallop
        }
      }
      return { ...moved, wheeling, going: want.x !== 0 || want.z !== 0 };
    },

    /** After the walls had their say: up against one that way, he goes round the other way instead. */
    unstick(facedLast: number, dt: number) {
      if (!about || !tight) return;
      about.stuck = Math.abs(me.facing - facedLast) < Math.abs(me.spin) * dt * 0.3 ? about.stuck + dt : 0;
      if (about.stuck > 0.25) Object.assign(about, { way: -about.way, goal: about.goal - about.way * 2 * Math.PI, stuck: -0.4 });
    },

    reset: () => void (about = null),
  };
}
