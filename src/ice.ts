// The broken ice in the water trough. Bump the trough and the water sloshes: the pieces and the milk
// jug slide together, and each one rocks on its own. Fast devices only (strong.ts); elsewhere the ice
// lies still. The moving is done in the shader (pop.ts) from these four numbers.
import { Vector4 } from "three";

/** x, z: how far the water has slid. y: how hard it is rocking, 0 to 1. w: seconds, for the waves. */
export const slosh = new Vector4(0, 0, 0, 0);
const speed = { x: 0, z: 0 };
let rest = 0; // no new shove until this has run out, so leaning on it doesn't shake it

export function stillIce() {
  slosh.set(0, 0, 0, 0);
  speed.x = speed.z = rest = 0;
}

/** He bumped it, going this fast this way. True if it counted. */
export function bumpIce(vx: number, vz: number) {
  const hard = Math.hypot(vx, vz);
  if (rest > 0 || hard < 0.25) return false;
  rest = 0.45;
  speed.x += vx * 0.42;
  speed.z += vz * 0.42;
  slosh.y = Math.min(1, slosh.y + 0.35 + hard * 0.2);
  return true;
}

/** The water swings back and forth like a weight on a spring, and settles in a few seconds. */
export function stepIce(dt: number) {
  rest = Math.max(0, rest - dt);
  if (slosh.y < 0.002) return;
  slosh.w += dt;
  slosh.y *= Math.exp(-dt * 0.55);
  speed.x += (-46 * slosh.x - 1.1 * speed.x) * dt;
  speed.z += (-46 * slosh.z - 1.1 * speed.z) * dt;
  slosh.x = Math.min(0.12, Math.max(-0.12, slosh.x + speed.x * dt));
  slosh.z = Math.min(0.2, Math.max(-0.2, slosh.z + speed.z * dt));
}
