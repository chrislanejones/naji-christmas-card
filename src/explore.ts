// Where Naji may go in Explore: on the farm's own ground (its height from the "Farm ground"
// mesh), not off its edge, and not through the barn's walls. Fences he may run through.
import { Vector3, type Mesh } from "three";
import type { SceneData } from "./scene";

/** The barn from naji_route.py: length along the aisle, width, the aisle's half-width (meters). */
const BARN_SIZE = [5.6, 6.6, 1.1];
const BODY = 0.45; // about half his width, plus a little
const EDGE = 1.2; // keep this far in from the edge of the farm's ground
const CELL = 0.25;

export type Farmland = {
  /** The ground's height here, or NaN off the farm. */
  height: (x: number, z: number) => number;
  /** He may stand here. */
  allowed: (x: number, z: number) => boolean;
  /** Inside the barn's walls (for keeping the camera out). */
  inBarn: (x: number, z: number, margin?: number) => boolean;
};

export function makeFarmland(ground: Mesh, data: SceneData): Farmland {
  // The ground's height on a grid, from its triangles (in world space: the file is quantized).
  ground.updateWorldMatrix(true, false);
  const pos = ground.geometry.getAttribute("position");
  const index = ground.geometry.index;
  const world: Vector3[] = [];
  for (let i = 0; i < pos.count; i++) world.push(new Vector3().fromBufferAttribute(pos, i).applyMatrix4(ground.matrixWorld));
  let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity;
  for (const v of world) {
    minX = Math.min(minX, v.x);
    maxX = Math.max(maxX, v.x);
    minZ = Math.min(minZ, v.z);
    maxZ = Math.max(maxZ, v.z);
  }
  const nx = Math.ceil((maxX - minX) / CELL) + 1;
  const nz = Math.ceil((maxZ - minZ) / CELL) + 1;
  const grid = new Float32Array(nx * nz).fill(NaN);
  const tris = index ? index.count / 3 : pos.count / 3;
  const corner = (t: number, k: number) => world[index ? index.getX(t * 3 + k) : t * 3 + k];
  for (let t = 0; t < tris; t++) {
    const a = corner(t, 0), b = corner(t, 1), c = corner(t, 2);
    const det = (b.z - c.z) * (a.x - c.x) + (c.x - b.x) * (a.z - c.z);
    if (Math.abs(det) < 1e-9) continue;
    const i0 = Math.max(0, Math.floor((Math.min(a.x, b.x, c.x) - minX) / CELL));
    const i1 = Math.min(nx - 1, Math.ceil((Math.max(a.x, b.x, c.x) - minX) / CELL));
    const j0 = Math.max(0, Math.floor((Math.min(a.z, b.z, c.z) - minZ) / CELL));
    const j1 = Math.min(nz - 1, Math.ceil((Math.max(a.z, b.z, c.z) - minZ) / CELL));
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const x = minX + i * CELL, z = minZ + j * CELL;
        const wa = ((b.z - c.z) * (x - c.x) + (c.x - b.x) * (z - c.z)) / det;
        const wb = ((c.z - a.z) * (x - c.x) + (a.x - c.x) * (z - c.z)) / det;
        const wc = 1 - wa - wb;
        if (wa < -1e-4 || wb < -1e-4 || wc < -1e-4) continue;
        grid[j * nx + i] = wa * a.y + wb * b.y + wc * c.y;
      }
    }
  }
  const cell = (i: number, j: number) => (i < 0 || j < 0 || i >= nx || j >= nz ? NaN : grid[j * nx + i]);
  const height = (x: number, z: number) => {
    const fx = (x - minX) / CELL, fz = (z - minZ) / CELL;
    const i = Math.floor(fx), j = Math.floor(fz);
    const u = fx - i, v = fz - j;
    const h00 = cell(i, j), h10 = cell(i + 1, j), h01 = cell(i, j + 1), h11 = cell(i + 1, j + 1);
    return (h00 * (1 - u) + h10 * u) * (1 - v) + (h01 * (1 - u) + h11 * u) * v;
  };

  // The barn: its middle and the way its aisle points, from the Blender map (y north = -z here).
  const [bx, , bz] = data.spots.barn as number[];
  const angle = data.spots.barnAisle as number;
  const [length, width, aisle] = (data.spots.barnSize as number[] | undefined) ?? BARN_SIZE;
  const cos = Math.cos(angle), sin = Math.sin(angle);
  const local = (x: number, z: number) => {
    const du = x - bx, dv = -(z - bz); // Blender x, y
    return { u: du * cos + dv * sin, v: -du * sin + dv * cos };
  };
  const inBarn = (x: number, z: number, margin = 0) => {
    const { u, v } = local(x, z);
    return Math.abs(u) < length / 2 + margin && Math.abs(v) < width / 2 + margin;
  };
  const allowed = (x: number, z: number) => {
    for (const [dx, dz] of [[0, 0], [EDGE, 0], [-EDGE, 0], [0, EDGE], [0, -EDGE]]) {
      if (Number.isNaN(height(x + dx, z + dz))) return false;
    }
    if (!inBarn(x, z, BODY)) return true;
    // In the barn only along the aisle, in through the big doors at its front.
    const { u, v } = local(x, z);
    return Math.abs(v) < aisle - BODY && u > -length / 2 + 0.6;
  };
  return { height, allowed, inBarn };
}
