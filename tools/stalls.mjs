// Takes both stall doors out of the barn: the white frames go, and the planks behind them are cut away, so the stalls are open
// and he can walk in. The bits of wall beside the openings stay. The ground sloped up through the straw at the back, where
// nobody could see it: in the stalls it is flat now. Run it once, after barn.mjs:
//
//   node stalls.mjs [../public]
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dequantize, meshopt } from "@gltf-transform/functions";
import { MeshoptDecoder, MeshoptEncoder } from "meshoptimizer";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const DOORS = [[-1.95, -0.45], [0.73, 2.23]]; // along the aisle, frames and all

const to = process.argv[2] ?? "../public", file = join(to, "farm.glb");
const { spots } = JSON.parse(readFileSync(join(to, "scene.json"), "utf8"));
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder, "meshopt.encoder": MeshoptEncoder });
const farm = await io.read(file);
await farm.transform(dequantize({ pattern: /^POSITION$/ }));

const part = farm.getRoot().listNodes().find((n) => n.getName() === "Farm boards"), m = part.getWorldMatrix();
const prim = part.getMesh().listPrimitives()[0], names = prim.listSemantics(), P = names.indexOf("POSITION"), T = names.indexOf("TEXCOORD_0");
const from = prim.getIndices().getArray(), old = prim.getAttribute("POSITION").getCount();
const own = Array.from({ length: old }, (_, i) => names.map((n) => prim.getAttribute(n).getElement(i, [])));
const [bx, , bz] = spots.barn, cos = Math.cos(spots.barnAisle), sin = Math.sin(spots.barnAisle);
/** Along the aisle, up, and across it. */
const at = own.map((c) => {
  const [x, y, z] = c[P].map((v, k) => v * m[k * 5] + m[12 + k]);
  return [(x - bx) * cos - (z - bz) * sin, y, -(x - bx) * sin - (z - bz) * cos];
});

// Which triangles make one board: they share corners.
const up = at.map((_, i) => i), top = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
const spot = new Map();
at.forEach((p, i) => { const k = p.map((v) => v.toFixed(3)).join(); if (spot.has(k)) up[top(i)] = top(spot.get(k)); else spot.set(k, i); });
for (let i = 0; i < from.length; i += 3) { up[top(from[i])] = top(from[i + 1]); up[top(from[i + 1])] = top(from[i + 2]); }
const boards = new Map();
for (let i = 0; i < from.length; i += 3) { const t = top(from[i]); if (!boards.has(t)) boards.set(t, []); boards.get(t).push([...from.slice(i, i + 3)]); }

const keep = [], fresh = [];
let frames = 0, planks = 0;
for (const tris of boards.values()) {
  const all = [...new Set(tris.flat())], low = [0, 1, 2].map((d) => Math.min(...all.map((i) => at[i][d]))), high = [0, 1, 2].map((d) => Math.max(...all.map((i) => at[i][d])));
  const front = low[2] > -1.3 && high[2] < -1.17 && high[1] < 1.4 && high[0] - low[0] < 3;
  if (front && low[2] > -1.23) { frames++; continue; }
  const door = front && high[0] - low[0] > 2.5 && DOORS.find(([a, b]) => a > low[0] && b < high[0]);
  if (!door) { keep.push(...tris.flat()); continue; }
  planks++;
  // One plank becomes two: the far end of each comes in to the opening, and its picture is cut there too, not squeezed.
  for (const [end, edge] of [[high[0], door[0]], [low[0], door[1]]]) {
    const next = new Map(), ends = [];
    for (const i of all) {
      const c = own[i].map((list) => [...list]);
      if (Math.abs(at[i][0] - end) < 0.02) {
        const move = edge - at[i][0];
        c[P][0] += (move * cos) / m[0];
        c[P][2] -= (move * sin) / m[10];
        const mate = tris.filter((t) => t.includes(i)).flat().find((k) => Math.abs(at[k][0] - end) > 0.1 && Math.abs(at[k][1] - at[i][1]) < 0.02 && Math.abs(at[k][2] - at[i][2]) < 0.02);
        if (mate === undefined) ends.push([i, c]);
        else c[T] = c[T].map((v, k) => v + (own[mate][T][k] - v) * (move / (at[mate][0] - at[i][0])));
      }
      next.set(i, old + fresh.push(c) - 1);
    }
    // The sawn end was against a post, and black: it takes the wood of the front beside it.
    for (const [i, c] of ends) {
      const beside = all.find((k) => next.get(k) !== undefined && !ends.some(([e]) => e === k) && Math.abs(at[k][0] - end) < 0.02 && Math.abs(at[k][1] - at[i][1]) < 0.02 && at[k][2] > -1.25);
      if (beside !== undefined) c[T] = [...fresh[next.get(beside) - old][T]];
    }
    for (const t of tris) keep.push(...t.map((i) => next.get(i)));
  }
}
if (frames !== 10 || planks !== 10) throw new Error(`Found ${frames} frame pieces and ${planks} planks, not 10 and 10. Are the doors out already?`);
// Only the corners that are still used.
const used = [...new Set(keep)], place = new Map(used.map((i, k) => [i, k]));
names.forEach((n, k) => {
  const a = prim.getAttribute(n), all = new (a.getArray().constructor)(used.length * a.getElementSize());
  a.setArray(all);
  used.forEach((i, to) => a.setElement(to, (i < old ? own[i] : fresh[i - old])[k]));
});
prim.getIndices().setArray(Uint32Array.from(keep, (i) => place.get(i)));
{
  const ground = farm.getRoot().listNodes().find((n) => n.getName() === "Farm ground"), g = ground.getWorldMatrix(), G = ground.getMesh().listPrimitives()[0].getAttribute("POSITION");
  let low = 0, most = 0;
  for (let i = 0; i < G.getCount(); i++) {
    const p = G.getElement(i, []), dx = p[0] * g[0] + g[12] - bx, dz = p[2] * g[10] + g[14] - bz, u = dx * cos - dz * sin, v = -dx * sin - dz * cos, y = p[1] * g[5] + g[13];
    if (Math.abs(u) > 3 || v > -1.1 || v < -3.95 || y <= 0) continue;
    low++;
    most = Math.max(most, y);
    G.setElement(i, [p[0], -g[13] / g[5], p[2]]);
  }
  console.log("ground: lowered", low, "corners, by up to", most.toFixed(2), "m");
}
console.log("boards:", from.length / 3, "triangles before,", keep.length / 3, "after");
await farm.transform(meshopt({ encoder: MeshoptEncoder, level: "high", quantizePosition: 16, quantizeGeneric: 8 }));
await io.write(file, farm);
