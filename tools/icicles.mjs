// Works out where the icicles hang: under the barn's eaves, the fences' top rails by the road and the hen
// house's roof. It feels for the underside of the real boards, and writes a list to scene.json for
// src/Icicles.tsx: [x, y, z, how long, how thick], in meters. After yard.mjs:
//
//   node icicles.mjs [../public]
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptDecoder } from "meshoptimizer";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const to = process.argv[2] ?? "../public";
await MeshoptDecoder.ready;
const farm = await new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder }).read(join(to, "farm.glb"));
const file = join(to, "scene.json");
const scene = JSON.parse(readFileSync(file, "utf8"));

const tris = [];
for (const node of farm.getRoot().listNodes()) {
  if (!["Farm boards", "Farm points", "Farm hen yard"].includes(node.getName())) continue;
  const prim = node.getMesh().listPrimitives()[0], m = node.getWorldMatrix(), pos = prim.getAttribute("POSITION"), idx = prim.getIndices().getArray(), e = [];
  const at = (i) => pos.getElement(i, e).map((v, k) => v * m[k * 5] + m[12 + k]);
  for (let i = 0; i < idx.length; i += 3) tris.push([at(idx[i]), at(idx[i + 1]), at(idx[i + 2])]);
}
/** The heights of everything straight above or below a spot, lowest first. */
function heights(x, z) {
  const found = [];
  for (const [a, b, c] of tris) {
    const d = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2]);
    if (Math.abs(d) < 1e-9) continue;
    const u = ((b[2] - c[2]) * (x - c[0]) + (c[0] - b[0]) * (z - c[2])) / d, v = ((c[2] - a[2]) * (x - c[0]) + (a[0] - c[0]) * (z - c[2])) / d;
    if (u >= 0 && v >= 0 && u + v <= 1) found.push(u * a[1] + v * b[1] + (1 - u - v) * c[1]);
  }
  return found.sort((p, q) => p - q);
}

let seed = 25;
const roll = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const list = [];
const hang = (x, z, y, long) => list.push([x, y + 0.012, z, long, 0.018 + long * 0.075].map((v) => Math.round(v * 1000) / 1000));
/** In little bunches, long ones next to short ones, never evenly spaced. */
function* along(length, gap) {
  for (let s = gap * roll(); s < length; s += gap * (0.35 + 1.3 * roll())) yield [s, roll() ** 1.3];
}

// The barn: u runs along its aisle, v across.
const [bx, , bz] = scene.spots.barn, cos = Math.cos(scene.spots.barnAisle), sin = Math.sin(scene.spots.barnAisle);
const spot = (u, v) => [bx + u * cos - v * sin, bz - (u * sin + v * cos)];
const under = (x, z, low, high = 9) => heights(x, z).find((y) => y > low && y < high);
for (const [side, gap] of [[-1, 0.34], [1, 0.6]]) {
  for (const [s, r] of along(6.1, gap)) {
    const [x, z] = spot(s - 3.05, side * 3.52), y = under(x, z, 1.9);
    if (y) hang(x, z, y, 0.18 + 0.6 * r);
  }
}
for (const [s, r] of along(6.6, 0.42)) {
  const v = s - 3.3, [x, z] = spot(3.1, v), y = under(x, z, 2);
  if (y && Math.abs(v) > 0.4) hang(x, z, y, 0.1 + 0.26 * r);
}
// The fences by the road and the field, and the short bit by the hens' gate. A rail's top board is the last two heights above it: its underside and its top.
for (const i of [0, 1, 3, 4, 2, 5, 6, 8, 11]) {
  const [x0, z0, x1, z1] = scene.solid.rails[i], long = Math.hypot(x1 - x0, z1 - z0);
  for (const [s, r] of along(long - 0.3, 0.3)) {
    const t = (s + 0.15) / long, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t;
    const h = heights(x, z);
    if (h.length > 1 && h.at(-1) - h.at(-2) < 0.3) hang(x, z, h.at(-2), 0.09 + 0.2 * r);
  }
}
// The hen house, both eaves.
const { house, facing, floor } = scene.hens;
for (const side of [-1, 1]) {
  for (const [s, r] of along(1.4, 0.17)) {
    const a = s - 0.7, b = side * 0.55;
    const x = house[0] + a * facing[0] - b * facing[1], z = house[1] + a * facing[1] + b * facing[0], y = under(x, z, floor + 0.75, floor + 1.5);
    if (y) hang(x, z, y, 0.07 + 0.14 * r);
  }
}
scene.icicles = list;
writeFileSync(file, JSON.stringify(scene));
console.log(list.length, "icicles", list.length * 4, "triangles; heights", Math.min(...list.map((i) => i[1])), "to", Math.max(...list.map((i) => i[1])));
