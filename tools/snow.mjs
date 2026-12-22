// Fewer triangles in the farm's snow: what lies on the trees and the barn's roof, and the plain
// field round the farm. It keeps the shapes to within a couple of centimeters. After yard.mjs:
//
//   node snow.mjs [../public]
//
// Safe to run again: there is then hardly anything left to take.
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dequantize, meshopt, prune } from "@gltf-transform/functions";
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from "meshoptimizer";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const to = process.argv[2] ?? "../public";
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
MeshoptSimplifier.useExperimentalFeatures = true;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder, "meshopt.encoder": MeshoptEncoder });
const farm = await io.read(join(to, "farm.glb"));
/** The farm's box, in meters: packing the file again must not move anything (the snow's own top may sink a little). */
const boxes = () => farm.getRoot().listNodes().filter((n) => n.getMesh()).map((n) => {
  const a = n.getMesh().listPrimitives()[0].getAttribute("POSITION"), m = n.getWorldMatrix(), [lo, hi] = [a.getMinNormalized([]), a.getMaxNormalized([])];
  return [0, 1, 2].flatMap((k) => [lo[k], hi[k]].map((v) => v * m[k * 5] + m[12 + k]));
});
const before = boxes();
await farm.transform(dequantize({ pattern: /^POSITION$/ })); // or packing it again slides the parts that were packed before

/** Slims the triangles `snowy` picks. Off by at most `error` meters, and `paint` is how much the painted light counts. */
function slim(name, snowy, error, paint, flags) {
  const node = farm.getRoot().listNodes().find((n) => n.getName() === name);
  const prim = node.getMesh().listPrimitives()[0], m = node.getWorldMatrix();
  const read = (key, size) => {
    const a = prim.getAttribute(key), out = new Float32Array(a.getCount() * size), e = [];
    for (let i = 0; i < a.getCount(); i++) for (let k = 0; k < size; k++) out[i * size + k] = a.getElement(i, e)[k];
    return out;
  };
  const pos = read("POSITION", 3), color = read("COLOR_0", 3);
  for (let i = 0; i < pos.length; i++) pos[i] = pos[i] * m[(i % 3) * 5] + m[12 + (i % 3)];
  const old = prim.getIndices().getArray();
  const rest = [], snow = [];
  for (let i = 0; i < old.length; i += 3) {
    const t = [old[i], old[i + 1], old[i + 2]];
    const mean = (from, k) => (from[t[0] * 3 + k] + from[t[1] * 3 + k] + from[t[2] * 3 + k]) / 3;
    const c = [0, 1, 2].map((k) => mean(color, k)), most = Math.max(...c);
    const white = Math.min(...c) > 0.18 && (most - Math.min(...c)) / most < 0.22;
    (white && snowy(mean(pos, 0), mean(pos, 1), mean(pos, 2)) ? snow : rest).push(...t);
  }
  const [kept] = MeshoptSimplifier.simplifyWithAttributes(Uint32Array.from(snow), pos, 3, color, 3, [paint, paint, paint], null, 0, error, ["ErrorAbsolute", ...flags]);
  prim.getIndices().setArray(old.constructor.from([...rest, ...kept]));
  console.log(name, "snow:", snow.length / 3, "->", kept.length / 3);
}

const barn = (x, z) => x < -8.2 && x > -17 && z > -7 && z < 4;
const { trees } = JSON.parse(readFileSync(join(to, "scene.json"), "utf8")).solid;
slim("Farm points", (x, y, z) => !barn(x, z) && trees.some(([tx, tz]) => Math.hypot(x - tx, z - tz) < 1.9), 0.02, 0.25, ["LockBorder"]); // the bushes are too small and close for it
slim("Farm points", (x, y, z) => barn(x, z) && y > 1.5, 0.015, 0.05, ["LockBorder"]); // the roof
slim("Farm snow field", () => true, 0.012, 0.15, ["LockBorder"]);

await farm.transform(prune({ keepAttributes: true }), meshopt({ encoder: MeshoptEncoder, level: "high", quantizePosition: 16, quantizeGeneric: 8 }));
boxes().forEach((box, i) => {
  const off = Math.max(...box.map((v, k) => Math.abs(v - before[i][k])));
  if (off > 0.04) throw new Error(`part ${i} has moved by ${off.toFixed(3)} m: farm.glb is not written`);
});
await io.write(join(to, "farm.glb"), farm);
