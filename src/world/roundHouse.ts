// Keeps the camera out of the martin house on its pole. Riding by, it slides round it, as if the house were in a big glass ball,
// and never cuts through to the other side.
import { Vector3 } from "three";

/** How fast it goes round, at most: meters a second. A little quicker than his gallop, so it catches up. */
const QUICK = 8;
/** A straight step from one spot on the ball to the next cuts under its skin by this much at most. */
const SKIN = 0.05;

export function makeRoundHouse() {
  const last = new Vector3(), from = new Vector3(), to = new Vector3(), axis = new Vector3(), near = new Vector3();
  let placed = false;

  /** Changes `eye` if the house is in its way, and says if it was. `atOnce`: it may jump, as at the start. */
  return (eye: Vector3, middle: Vector3, radius: number, dt: number, atOnce: boolean) => {
    to.subVectors(eye, middle);
    let moved = false;
    if (to.length() < radius) {
      // A little down as well as out: heading straight at it, it goes under the house instead of stopping there.
      to.y -= (radius - to.length()) * 0.5;
      if (to.lengthSq() < 1e-6) to.set(0, -1, 0);
      to.setLength(radius);
      moved = true;
    }
    if (placed && !atOnce) {
      from.subVectors(last, middle);
      // Would it go through on its way there from the last picture?
      near.subVectors(to, from);
      const k = near.lengthSq() > 0 ? Math.min(1, Math.max(0, -from.dot(near) / near.lengthSq())) : 0;
      if (near.multiplyScalar(k).add(from).length() < radius - SKIN) {
        const far = Math.max(radius, from.length()), angle = from.angleTo(to), step = (QUICK * dt) / far;
        if (angle > step) {
          axis.crossVectors(from, to);
          if (axis.lengthSq() < 1e-4) axis.set(from.z, 0, -from.x); // straight through: down, and under it by the pole
          if (axis.lengthSq() < 1e-4) axis.set(1, 0, 0);
          const out = Math.max(radius, far + Math.min(QUICK * dt, Math.max(-QUICK * dt, to.length() - far)));
          to.copy(from.applyAxisAngle(axis.normalize(), step)).setLength(out);
          moved = true;
        }
      }
    }
    if (moved) eye.addVectors(middle, to);
    last.copy(eye);
    placed = true;
    return moved;
  };
}
