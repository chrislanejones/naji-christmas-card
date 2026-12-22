// The camera as an angle round a spot, an angle up, and a distance. Plain sums, no state.
import type { Object3D, Vector3 } from "three";

/** `angle`, taken as how far it is from `from`, the short way. */
export const turnTo = (from: number, angle: number) => Math.atan2(Math.sin(angle - from), Math.cos(angle - from));

/** Where the camera is from a spot: how far, which way round, and how high up, in radians. */
export function lookFrom(from: Vector3) {
  const far = from.length();
  return { far, round: Math.atan2(from.x, from.z), up: Math.asin(from.y / far) };
}

/** Puts the camera round `middle`: which way from it, how high up, and how far off (or as far as it is). */
export function orbitTo(cam: Object3D, middle: Vector3, round: number, up: number, far = cam.position.distanceTo(middle)) {
  cam.position.set(Math.sin(round) * Math.cos(up), Math.sin(up), Math.cos(round) * Math.cos(up)).multiplyScalar(far).add(middle);
}

/** Takes the camera round a spot, and up over it or down beside it, at the distance it is. */
export function circle(cam: Object3D, middle: Vector3, round: number, up: number) {
  if (round === 0 && up === 0) return;
  const x = cam.position.x - middle.x, y = cam.position.y - middle.y, z = cam.position.z - middle.z, far = Math.hypot(x, y, z);
  const a = Math.atan2(x, z) + round, b = Math.min(1.25, Math.max(-0.02, Math.asin(y / far) + up));
  cam.position.set(middle.x + Math.sin(a) * Math.cos(b) * far, middle.y + Math.sin(b) * far, middle.z + Math.cos(a) * Math.cos(b) * far);
}

/** The camera's own way of easing: how much of the way to go in this frame. */
export const part = (dt: number, quick: number) => 1 - Math.exp(-dt * quick);
