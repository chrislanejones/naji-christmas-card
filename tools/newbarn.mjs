// Takes the old barn from Blender out of farm.glb: its walls, roof, snow, stalls, trim, doors and strings of lights. src/barn.ts builds
// the new one. Run it once, on the farm.glb and scene.json from before tools/lamps.mjs (commit 8fb2e00), then barnlight.mjs.
//
//   node newbarn.mjs [../public]
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dequantize, meshopt, prune } from "@gltf-transform/functions";
import { MeshoptDecoder, MeshoptEncoder } from "meshoptimizer";
import sharp from "sharp";
import { readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const to = process.argv[2] ?? "../public", file = join(to, "farm.glb"), { spots } = JSON.parse(readFileSync(join(to, "scene.json"), "utf8"));
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder, "meshopt.encoder": MeshoptEncoder });
const farm = await io.read(file);
await farm.transform(dequantize({ pattern: /^POSITION$/ }));
const [bx, , bz] = spots.barn, cos = Math.cos(spots.barnAisle), sin = Math.sin(spots.barnAisle);
for (const node of farm.getRoot().listNodes()) {
  if (/^Barn door/.test(node.getName())) { node.getMesh().dispose(); node.dispose(); continue; }
  if (!["Farm boards", "Farm points"].includes(node.getName())) continue;
  const prim = node.getMesh().listPrimitives()[0], m = node.getWorldMatrix(), at = prim.getAttribute("POSITION"), index = [...prim.getIndices().getArray()];
  // Pieces that hang together, by their shared points. The barn's are the ones wholly inside its outline.
  const up = Array.from({ length: at.getCount() }, (_, i) => i), top = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, spot = new Map(), inside = [];
  up.forEach((_, i) => {
    const [x, y, z] = at.getElement(i, []).map((v, k) => v * m[k * 5] + m[12 + k]), k = [x, y, z].map((v) => v.toFixed(3)).join();
    if (spot.has(k)) up[top(i)] = top(spot.get(k)); else spot.set(k, i);
    inside[i] = Math.abs((x - bx) * cos - (z - bz) * sin) < 3.4 && Math.abs((x - bx) * sin + (z - bz) * cos) < 3.95;
  });
  for (let i = 0; i < index.length; i += 3) for (const k of [1, 2]) up[top(index[i])] = top(index[i + k]);
  const stays = new Set();
  index.forEach((i) => { if (!inside[i]) stays.add(top(i)); });
  const keep = index.filter((i) => stays.has(top(i))), used = [...new Set(keep)].sort((a, b) => a - b), now = new Map(used.map((i, k) => [i, k]));
  console.log(node.getName(), index.length / 3, "triangles, now", keep.length / 3);
  for (const name of prim.listSemantics()) {
    const a = prim.getAttribute(name), size = a.getElementSize(), array = new Float32Array(used.length * size);
    used.forEach((i, k) => array.set(a.getElement(i, []), k * size));
    a.setArray(array).setNormalized(false);
  }
  prim.getIndices().setArray(new Uint32Array(keep.map((i) => now.get(i))));
  // Its picture was mostly the barn: what is not used any more goes one plain color, and the file gets small.
  const picture = prim.getMaterial()?.getBaseColorTexture(), uv = prim.getAttribute("TEXCOORD_0");
  if (!picture || !uv) continue;
  const { data, info } = await sharp(picture.getImage()).removeAlpha().raw().toBuffer({ resolveWithObject: true }), S = info.width, wanted = new Uint8Array(S * S), idx = prim.getIndices().getArray();
  for (let i = 0; i < idx.length; i += 3) {
    const p = [0, 1, 2].map((k) => uv.getElement(idx[i + k], []).map((v) => v * S)), lo = [0, 1].map((d) => Math.max(0, Math.floor(Math.min(...p.map((q) => q[d])) - 4))), hi = [0, 1].map((d) => Math.min(S - 1, Math.ceil(Math.max(...p.map((q) => q[d])) + 4)));
    for (let y = lo[1]; y <= hi[1]; y++) for (let x = lo[0]; x <= hi[0]; x++) wanted[y * S + x] = 1;
  }
  for (let k = 0; k < S * S; k++) if (!wanted[k]) data.set([128, 110, 100], k * 3);
  const image = await sharp(data, { raw: { width: S, height: S, channels: 3 } }).webp({ quality: 84, effort: 6, smartSubsample: true }).toBuffer();
  console.log("its picture:", picture.getImage().length, "bytes, now", image.length);
  picture.setImage(image).setMimeType("image/webp");
}
await farm.transform(prune({ keepAttributes: true }), meshopt({ encoder: MeshoptEncoder, level: "high", quantizePosition: 16, quantizeGeneric: 8 }));
await io.write(file, farm);
console.log("farm.glb", statSync(file).size, "bytes");
