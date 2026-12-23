// The farm's ground, once it is there: how high it is, and what is solid on it (explore.ts). It takes a moment to work out,
// so it is made once, before the show, and shared by everything that stands on it.
import type { Mesh, Object3D } from "three";
import { makeFarmland, type Farmland } from "../explore";
import type { SceneData } from "../scene";

export type Ground = {
  /** Null until the farm's model is in. */
  get: () => Farmland | null;
  /** Makes it now if it isn't there yet. */
  need: () => Farmland;
};

export function makeGround(world: Object3D, scene: SceneData): Ground {
  let land: Farmland | null = null;
  return {
    get: () => land,
    need: () => (land ??= makeFarmland(find(world, /ground/i), scene, find(world, /snow_?field/i))),
  };
}

/** The farm's own ground, or the plain snow round it (not their see-through shadow copies). */
function find(world: Object3D, name: RegExp): Mesh {
  let found: Mesh | undefined;
  world.traverse((o) => {
    const mesh = o as Mesh;
    if (mesh.isMesh && name.test(mesh.name) && mesh.userData.catcher !== true) found = mesh;
  });
  if (!found) throw new Error(`The farm has no mesh called ${name.source}`);
  return found;
}
