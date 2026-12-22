// Where Naji may go in Explore: on the farm's own ground (its height from the "Farm ground"
// mesh), not off its edge, and not through the barn's walls, the trees, the fences or the trough.
// Everything he bumps into is a circle or a thick line on the ground plan, never the real shapes.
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
  /** Something new that stands on the farm (the barn's TV): a circle he can't walk through. */
  putDown: (x: number, z: number, radius: number) => void;
  /** Brings the camera inside the barn walls (or its open doorway), for when he is in there. */
  indoors: (eye: { x: number; y: number; z: number }) => void;
  /** In among a tree's branches (for the camera too). */
  inTree: (x: number, z: number) => boolean;
  /**
   * Pushes a circle at `spot` (x, z) out of whatever solid it is in, by changing `spot`.
   * Says if it touched something, and if that was the water trough.
   */
  pushOut: (spot: { x: number; z: number }, radius: number) => false | "solid" | "trough";
  /** How high his hop over the gap's low rail is here: 0 away from it. */
  hop: (x: number, z: number) => number;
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
    // In through the big doors at its front. Inside, the aisle and the empty side (no stalls there).
    const { u, v } = local(x, z);
    const right = u < length / 2 - 0.9 ? width / 2 - 0.9 : aisle - BODY;
    return v > BODY - aisle && v < right && u > -length / 2 + 0.6;
  };
  const indoors = (eye: { x: number; y: number; z: number }) => {
    const { u, v } = local(eye.x, eye.z);
    // Straight behind him through the open doors is fine. Otherwise stay inside the walls.
    const door = u > length / 2 - 0.3 && Math.abs(v) < aisle - 0.25;
    const nu = door ? u : Math.min(length / 2 - 0.3, Math.max(0.35 - length / 2, u));
    const nv = Math.min(width / 2 - 0.35, Math.max(0.35 - width / 2, v));
    eye.x = bx + nu * cos - nv * sin;
    eye.z = bz - (nu * sin + nv * cos);
    eye.y = Math.min(2.3, eye.y);
  };

  // Rails and the trough are thick lines: [x1, z1, x2, z2, half their thickness].
  const [tx, , tz] = data.spots.trough as number[];
  const lines = [...data.solid.rails.map((r) => [...r, 0.05]), [tx, tz - 0.32, tx, tz + 0.32, 0.42]];
  const added: [number, number, number][] = [];
  const putDown = (x: number, z: number, radius: number) => {
    if (!added.some((a) => a[0] === x && a[1] === z)) added.push([x, z, radius]);
  };
  const pushOut = (spot: { x: number; z: number }, radius: number) => {
    let touched = false as false | "solid" | "trough";
    const from = (x: number, z: number, r: number, what: "solid" | "trough" = "solid") => {
      const dx = spot.x - x, dz = spot.z - z;
      const far = Math.hypot(dx, dz);
      if (far >= r + radius || far < 1e-6) return;
      spot.x = x + (dx / far) * (r + radius);
      spot.z = z + (dz / far) * (r + radius);
      touched = what;
    };
    for (const [x, z, r] of data.solid.circles) from(x, z, r);
    for (const [x, z, r] of added) from(x, z, r);
    lines.forEach(([x1, z1, x2, z2, r], i) => {
      const ex = x2 - x1, ez = z2 - z1;
      const along = Math.min(1, Math.max(0, ((spot.x - x1) * ex + (spot.z - z1) * ez) / (ex * ex + ez * ez)));
      from(x1 + ex * along, z1 + ez * along, r, i === lines.length - 1 ? "trough" : "solid");
    });
    return touched;
  };

  // The gap in the field fence has one low rail. He can't bump into it: he hops it, as in his run.
  const [g1, g2] = data.spots.gapPosts as number[][];
  const hop = (x: number, z: number) => {
    if (x < Math.min(g1[0], g2[0]) || x > Math.max(g1[0], g2[0])) return 0;
    const near = Math.max(0, 1 - Math.abs(z - (g1[2] + g2[2]) / 2) / 1.6);
    return 0.62 * near * near * (3 - 2 * near);
  };
  const inTree = (x: number, z: number) => data.solid.trees.some(([tx, tz, r]) => Math.hypot(x - tx, z - tz) < r + 0.15);
  return { height, allowed, inBarn, inTree, indoors, putDown, pushOut, hop };
}
