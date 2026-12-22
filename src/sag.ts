// The trailer gives under him: its back end and the top of the ramp sink on their springs, most with his weight right at the tail,
// and bob a little as he gets on and off. The front and the hitch stay where they are, the wheels too, and the ramp's foot stays on the ground.
import type { TrailerSpot } from "./scene";

const MOST = 0.2; // meters, at the tail
const STIFF = 80, SOFT = 4.5; // the springs, and what quiets them

/** How far the tail is down now, in meters. */
export const sag = { value: 0 };
let speed = 0;

/** How much of that a spot along the trailer gets (s: from its middle, toward the ramp). The shader below says the same. */
export function share(s: number, { long, ramp }: TrailerSpot) {
  const L = long / 2;
  return Math.max(0, s < L ? (s + L) / long : 1 - (s - L) / ramp);
}

/** `feet`: how far along it his front half and his back half are, or null for off it. */
export function settle(dt: number, bed: TrailerSpot, feet: (number | null)[]) {
  let want = 0;
  for (const s of feet) if (s !== null) want += 0.5 * MOST * share(s, bed) ** 1.6;
  speed += ((want - sag.value) * STIFF - speed * SOFT) * dt;
  const next = sag.value + speed * dt;
  sag.value = Math.max(-0.02, Math.min(0.17, next));
  if (next !== sag.value) speed = 0;
  if (want === 0 && Math.abs(sag.value) < 2e-4 && Math.abs(speed) < 1e-3) sag.value = speed = 0;
}

/** For the vertex shaders of everything on it but the wheels. */
export const sagging = ({ long, ramp }: TrailerSpot) => /* glsl */ `
  {
    float L = ${(long / 2).toFixed(4)}, part = position.z < L ? (position.z + L) / (2.0 * L) : 1.0 - (position.z - L) / ${ramp.toFixed(4)};
    if (abs(position.z) < 0.1) part *= smoothstep(0.365, 0.38, position.y); // the axle stays with the wheels
    transformed.y -= uSag * max(0.0, part);
  }`;
