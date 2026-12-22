import { readFileSync } from "node:fs";
import { BufferGeometry, Float32BufferAttribute, Mesh } from "three";
import { readScene } from "../../src/readScene";

export const sceneText = readFileSync("public/scene.json", "utf8");
export const scene = readScene(sceneText);

/** Ground 60 m each way, as high as `height` says at its corners. */
export function field(height: (x: number, z: number) => number = () => 0) {
  const corners = [[-30, -30], [-30, 30], [30, -30], [30, 30]].map(([x, z]) => [x, height(x, z), z]);
  const mesh = new Mesh(new BufferGeometry());
  mesh.geometry.setAttribute("position", new Float32BufferAttribute([0, 1, 2, 2, 1, 3].flatMap((i) => corners[i]), 3));
  return mesh;
}
