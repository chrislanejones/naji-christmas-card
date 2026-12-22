// Naji runs into a tree: it shivers, and what snow its branches hold comes down. The next knock brings less, until more has fallen.
import { Vector2, Vector4 } from "three";

/** The tree that shivers: where it stands (x, z), how far its branches reach, and how far its top leans right now (pop.ts bends it). */
export const shiver = new Vector4(0, 0, 0, 0);
/** Which way it was pushed. */
export const pushed = new Vector2(1, 0);

const held = new Map<number, { at: number }>(); // when each was last knocked bare, by which tree
const REFILL = 45; // seconds till a tree is white again
let left = 0, hard = 0, clock = 0;

/** Did he hit a tree, here, this hard (0 to 1)? Says which one, and how much snow it lets go. */
export function knockTree(trees: number[][], x: number, z: number, vx: number, vz: number) {
  const pace = Math.hypot(vx, vz);
  if (pace < 0.9 || left > 1.1) return null;
  const which = trees.findIndex(([tx, tz, r]) => Math.hypot(x - tx, z - tz) < Math.min(r, 0.95) + 0.42);
  if (which < 0) return null;
  const [tx, tz, r] = trees[which], full = Math.min(1, (clock - (held.get(which)?.at ?? -REFILL)) / REFILL);
  held.set(which, { at: clock });
  shiver.set(tx, tz, r + 0.3, 0);
  pushed.set(vx / pace, vz / pace);
  hard = Math.min(1, 0.35 + pace * 0.13);
  left = 1.5;
  return { x: tx, z: tz, r, snow: hard * (0.15 + 0.85 * full) };
}

export function stepTrees(dt: number) {
  clock += dt;
  if (left <= 0) return;
  left = Math.max(0, left - dt);
  const gone = 1.5 - left;
  shiver.w = left > 0 ? 0.11 * hard * Math.sin(gone * 21) * Math.exp(-gone * 3.2) : 0;
}
