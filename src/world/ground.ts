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
    need: () => (land ??= makeFarmland(findGround(world), scene)),
  };
}

/** The farm's own ground (not its see-through shadow copy). */
function findGround(world: Object3D): Mesh {
  let ground: Mesh | undefined;
  world.traverse((o) => {
    const mesh = o as Mesh;
    if (mesh.isMesh && /ground/i.test(mesh.name) && mesh.userData.catcher !== true) ground = mesh;
  });
  if (!ground) throw new Error("The farm has no ground mesh");
  return ground;
}
