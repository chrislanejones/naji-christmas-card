// The barn opens like a doll's house: whatever part of it is between the camera and Naji isn't drawn. So the camera can stay
// behind him in there, as it does out on the farm, and never has to squeeze in between the walls.
import { Plane, Vector3, Vector4, type Vector3Like } from "three";

/** What is on this plane's far side from the camera is drawn. The barn's materials have it (popUp in pop.ts), its icicles their own way. */
export const CUT = new Plane(new Vector3(0, 0, 1), 1e4);
export const cutAt = { value: new Vector4(0, 0, 1, 1e4) }; // the same, for a shader

/** Cuts straight down across the way you look, `gap` meters in front of him. Without a gap, nothing is cut. */
export function cut(eye: Vector3Like, at: Vector3Like, gap?: number) {
  const x = at.x - eye.x, z = at.z - eye.z, far = Math.hypot(x, z);
  if (gap === undefined || far < 0.05) CUT.constant = 1e4;
  else {
    CUT.normal.set(x / far, 0, z / far);
    CUT.constant = gap - (at.x * x + at.z * z) / far;
  }
  cutAt.value.set(CUT.normal.x, 0, CUT.normal.z, CUT.constant);
}
