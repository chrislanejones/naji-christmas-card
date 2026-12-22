// The lit plastic nativity for the barn's empty stall: takes the full file out of Blender, drops most of its triangles, and puts
// its four figures in one shape, so it is one draw. The paint and the glow are in the picture, so it needs no normals.
//
//   node nativity.mjs full-nativity.glb [../public]
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dedup, dequantize, flatten, join as joinAll, meshopt, prune, simplifyPrimitive, weld } from "@gltf-transform/functions";
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from "meshoptimizer";
import { join } from "node:path";

/** How many of each one's triangles stay. The faces are what you look at. */
const KEEP = { Joseph: 0.32, Mary: 0.32, Baby: 0.42, Manger: 0.4 };

const [from, to = "../public"] = process.argv.slice(2);
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder, "meshopt.encoder": MeshoptEncoder });
const scene = await io.read(from), root = scene.getRoot();
const count = () => root.listMeshes().flatMap((m) => m.listPrimitives()).reduce((n, p) => n + p.getIndices().getCount() / 3, 0);
const before = count();
await scene.transform(dequantize());
const [paint] = root.listMaterials();
for (const node of root.listNodes()) for (const p of node.getMesh().listPrimitives()) {
  p.getAttribute("NORMAL")?.dispose();
  p.setMaterial(paint);
}
paint.setEmissiveTexture(null);
await scene.transform(weld());
// One at a time, each to its own amount: the others wait outside.
for (const node of root.listNodes()) for (const p of node.getMesh().listPrimitives()) simplifyPrimitive(p, { simplifier: MeshoptSimplifier, ratio: KEEP[node.getName()], error: 0.02 });
await scene.transform(flatten(), joinAll(), dedup(), prune());
root.listNodes()[0].setName("Nativity");
const after = count();
await scene.transform(meshopt({ encoder: MeshoptEncoder, level: "high" }));
await io.write(join(to, "nativity.glb"), scene);
console.log(`${before} triangles, now ${after}, in ${root.listMeshes().length} shape`);
