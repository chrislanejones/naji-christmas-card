// The barn's two sliding doors: when they stand open. They are drawn in Barn.tsx, and built in barn.ts.
import { TIME } from "./show";

const TAKES = 0.7; // seconds to slide all the way
const smooth = (x: number) => { const c = Math.min(1, Math.max(0, x)); return c * c * (3 - 2 * c); };

export type Near = {
  /** How far Naji, the camera and his ball are from the doorway, in meters. */
  him: number;
  eye: number;
  ball: number;
  /** He is in the barn: they stay open, or it would be dark in there. */
  inside: boolean;
};

/** Riding, they open by themselves as he comes up to them, and shut once he has gone. Never on the camera, or on his ball. */
export function makeDoors() {
  let shut = 0; // by riding off, 0 to 1
  return {
    /** How far open they are, 0 to 1. In the show they go by its clock, so Replay shuts them. `near` is null when nobody rides. */
    step(t: number, dt: number, near: Near | null, calm: boolean) {
      if (calm) return 1; // less motion: they stand open
      // A little further to shut than to open, so they don't go back and forth.
      const reach = shut < 0.5 ? 6.6 : 5.8, wanted = !near || near.inside || near.him < reach || near.eye < 2.6 || near.ball < 2;
      shut = Math.min(1, Math.max(0, shut + (wanted ? -dt : dt) / TAKES));
      return smooth((t - TIME.doors) / (TIME.doorsOpen - TIME.doors)) * (1 - smooth(shut));
    },
  };
}
