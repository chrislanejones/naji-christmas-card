// Framing helpers shared by the card's opening and the director.
import { MathUtils, Vector3 } from "three";

const rad = MathUtils.degToRad;

/** Phones held upright see less across, so the camera opens up until it sees at least minH. */
export function fovFor(base: number, minH: number, aspect: number) {
  const fromH = 2 * Math.atan(Math.tan(rad(minH) / 2) / aspect);
  return Math.max(base, MathUtils.radToDeg(fromH));
}

/**
 * Puts the camera, looking along `ahead` with a level horizon, where every point fits across
 * the picture with `clear` of the width left on each side. `middle` is where the points' middle
 * sits up or down (-1 bottom, 1 top).
 */
export function frame(points: Vector3[], ahead: Vector3, fov: number, aspect: number, clear: number, middle: number, out: Vector3) {
  const right = new Vector3().crossVectors(ahead, UP).normalize();
  const up = new Vector3().crossVectors(right, ahead).normalize();
  const tanV = Math.tan(rad(fov) / 2);
  const tanH = tanV * aspect;
  const center = points.reduce((sum, p) => sum.add(p), new Vector3()).divideScalar(points.length);
  out.copy(center).addScaledVector(ahead, -30);
  const d = new Vector3();
  for (let pass = 0; pass < 24; pass++) {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const p of points) {
      d.subVectors(p, out);
      const z = d.dot(ahead);
      const x = d.dot(right) / (z * tanH);
      const y = d.dot(up) / (z * tanV);
      x0 = Math.min(x0, x); x1 = Math.max(x1, x);
      y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
    const depth = d.subVectors(center, out).dot(ahead);
    const k = Math.max((x1 - x0) / (2 - 4 * clear), (y1 - y0) / (2 - 4 * 0.05));
    out.addScaledVector(right, ((x0 + x1) / 2) * depth * tanH);
    out.addScaledVector(up, ((y0 + y1) / 2 - middle) * depth * tanV);
    out.addScaledVector(ahead, depth * (1 - k));
  }
  return out;
}

export const UP = new Vector3(0, 1, 0);

/** Looking `pitch` degrees below the horizon, facing north (up the hill, toward the card's top). */
export const northDown = (pitch: number) => new Vector3(0, -Math.sin(rad(pitch)), -Math.cos(rad(pitch)));

/** 0 on a wide screen to 1 on a phone held upright, where the card has room above and below but not across. */
export const upright = (aspect: number) => MathUtils.smoothstep(1.05 - aspect, 0, 0.4);
