// Sets his feet on the hill. His front and back feet stand on the ground where they are, so he neither floats over a crest
// nor sinks into a dip, and the bumps are eased out. The show and Explore both use it, after they have moved him.
import type { Drive } from "../Naji";
import { strong } from "../quality";
import type { Ground } from "./ground";

/** From his middle to his front feet, and to his back ones. */
const FEET = 0.75;

export function makeSeat(him: Drive, ground: Ground) {
  /** As he was last seated. Far away to begin with, so the first time he is just put there. */
  const last = { x: 1e9, z: 0, base: 0, slope: 0, side: 0, air: 0, tip: 0 };

  /** How far the ground at a spot is above (or below) the straight slope he is set on, for his legs. */
  const uneven = (x: number, z: number) => {
    const gx = him.slope * Math.sin(him.yaw) + him.side * Math.cos(him.yaw);
    const gz = him.slope * Math.cos(him.yaw) - him.side * Math.sin(him.yaw);
    const off = (ground.get()?.height(x, z) ?? NaN) - (him.at.y - last.air) - gx * (x - him.at.x) - gz * (z - him.at.z);
    return off * Math.min(1, Math.max(0, 1 - last.air / 0.15)); // in a hop his legs are his own
  };

  /**
   * `y` is where the road (or the ground, riding) has him: anything above the ground is the hop, which tips him.
   * `plain`: slow devices, riding. He just tips with the hill, all in one piece.
   */
  return function seat(y: number, dt: number, plain = false) {
    const land = ground.get();
    const sin = Math.sin(him.yaw), cos = Math.cos(him.yaw);
    const { x, z } = him.at;
    const h = (along: number, across: number) => (land ? land.height(x + sin * along + cos * across, z + cos * along - sin * across) : NaN);
    const front = h(FEET, 0), back = h(-FEET, 0), left = h(0, 0.3), right = h(0, -0.3), here = h(0, 0);
    const ok = !Number.isNaN(front + back + left + right + here);
    const slope = ok ? (front - back) / (2 * FEET) : 0;
    if (plain) {
      last.slope += (slope - last.slope) * (1 - Math.exp(-dt * 14));
      him.at.y = y;
      Object.assign(him, { slope: 0, side: 0, pitch: -Math.atan(last.slope) });
      Object.assign(last, { x, z, base: y, air: 0 });
      return;
    }
    const side = ok ? (left - right) / 0.6 : 0;
    const air = ok ? y - here : 0;
    const base = ok ? (front + back) / 2 : y;
    const moved = Math.hypot(x - last.x, z - last.z);
    const jumped = moved > 1; // Skip, Restart, or the first frame
    const ease = jumped ? 1 : 1 - Math.exp(-dt * 14);
    last.slope += (slope - last.slope) * ease;
    last.side += (side - last.side) * ease;
    last.base = jumped ? base : last.base + (base - last.base) * (1 - Math.exp(-dt * 30));
    const climb = jumped || dt === 0 ? 0 : (air - last.air) / Math.max(0.2, moved);
    last.tip += ((air > 0.03 ? -Math.atan(climb) * 0.8 : 0) - last.tip) * ease;
    Object.assign(last, { x, z, air });
    him.at.y = last.base + air;
    him.slope = last.slope;
    him.side = last.side;
    him.pitch = last.tip;
    him.uneven = strong && ok ? uneven : null;
  };
}
export type Seat = ReturnType<typeof makeSeat>;
