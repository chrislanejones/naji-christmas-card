// The four bushes on the farm. Riding him, they are not in the way: he steps right on them. A bush goes flat under him
// with a puff of snow, and springs up again behind him, rocking a little. pop.ts bends the shapes by these numbers.
import { Vector4 } from "three";

/** x, z, how far its twigs reach, and its turn in the pop-up (the _POP attribute), which tells its points from a tree's. */
const BUSHES = [
  [5.597, -7.178, 0.58, 0.58],
  [14.98, 2.739, 0.72, 0.639],
  [15.404, -6.033, 0.62, 0.639],
  [10.78, 0.62, 0.45, 0.431],
];
/** x, z, reach, and how flat it lies now: 0 standing, 1 trodden down. Below 0 it stretches up a little. */
export const bent = BUSHES.map(([x, z, reach]) => new Vector4(x, z, reach, 0));
export const BUSH_ORDER = BUSHES.map((b) => b[3]);
/** Is the solid thing at x, z really a bush? */
export const isBush = (x: number, z: number) => BUSHES.some((b) => Math.hypot(b[0] - x, b[1] - z) < 0.05);

export function makeBushes() {
  const speed = BUSHES.map(() => 0);
  const under = BUSHES.map(() => false);
  return {
    /** All of them up. */
    reset() {
      bent.forEach((b, i) => {
        b.w = speed[i] = 0;
        under[i] = false;
      });
    },
    /** `along` are the parts of him, ahead of `at`, that press down; none of them while he is in the air. Tells which one he just stepped on. */
    step(dt: number, at: { x: number; z: number }, facing: number, along: number[], onStep: (x: number, z: number, reach: number) => void) {
      bent.forEach((b, i) => {
        const near = along.length ? Math.min(...along.map((a) => Math.hypot(at.x + Math.sin(facing) * a - b.x, at.z + Math.cos(facing) * a - b.y))) : 9;
        const want = Math.min(1, Math.max(0, (b.z + 0.42 - near) / 0.4));
        if (want > 0.5 && !under[i]) onStep(b.x, b.y, b.z);
        under[i] = want > (under[i] ? 0.1 : 0.5);
        if (want >= b.w) {
          b.w += (want - b.w) * (1 - Math.exp(-dt * 22)); // down with his weight
          speed[i] = 0;
        } else {
          speed[i] += ((want - b.w) * 90 - speed[i] * 5.5) * dt; // and up by its own spring
          b.w = Math.max(want - 0.22, b.w + speed[i] * dt);
        }
      });
    },
  };
}
