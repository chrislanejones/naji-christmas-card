import { PerspectiveCamera, Vector3 } from "three";
import { expect, it } from "vitest";
import { makeFarmland } from "../../src/explore";
import { field, scene } from "./farm";

const land = makeFarmland(field(), scene), [bx, , bz] = scene.spots.barn as number[], turn = scene.spots.barnAisle as number;
const [long, wide, door] = scene.spots.barnSize as number[], cos = Math.cos(turn), sin = Math.sin(turn);
const at = (u: number, v: number) => ({ x: bx + u * cos - v * sin, z: bz - (u * sin + v * cos) });
const own = ({ x, z }: { x: number; z: number }) => ({ u: (x - bx) * cos - (z - bz) * sin, v: -(x - bx) * sin - (z - bz) * cos });

/** How many of the barn's outer walls are between two spots. The big doorway is open. */
function walls(a: { u: number; v: number }, b: { u: number; v: number }) {
  let count = 0;
  for (const side of [-1, 1]) {
    const k = ((side * long) / 2 - a.u) / (b.u - a.u), v = a.v + (b.v - a.v) * k;
    if (k > 0 && k < 1 && Math.abs(v) < wide / 2 && !(side > 0 && Math.abs(v) < door)) count++;
    const j = ((side * wide) / 2 - a.v) / (b.v - a.v), u = a.u + (b.u - a.u) * j;
    if (j > 0 && j < 1 && Math.abs(u) < long / 2) count++;
  }
  return count;
}

it("never has a wall of the barn between the camera and him, wherever he stands and whichever way it looks", () => {
  const eye = new PerspectiveCamera().position, behind: string[] = [];
  let looked = 0;
  for (let u = -5; u <= 7; u += 0.25) {
    for (let v = -5.5; v <= 5.5; v += 0.25) {
      const him = at(u, v);
      if (!land.allowed(him.x, him.z)) continue;
      for (let way = 0; way < 24; way++) {
        const a = (way / 24) * Math.PI * 2;
        eye.copy(new Vector3(him.x + Math.sin(a) * 5.5, 2.7, him.z + Math.cos(a) * 5.5));
        land.see(him, eye);
        looked++;
        if (walls({ u, v }, own(eye))) behind.push(`${u} ${v} ${way}`);
      }
    }
  }
  expect(looked).toBeGreaterThan(5000);
  expect(behind).toEqual([]);
});
