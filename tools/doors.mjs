// Slims the barn's two sliding doors in farm.glb. Each is a panel with seven boards on it, but every one came with rounded
// edges a few millimeters wide: 768 triangles a door. They become plain boxes, 96 a door, with the same paint. Run it last:
//
//   node doors.mjs [../public]
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dequantize, meshopt, prune } from "@gltf-transform/functions";
import { MeshoptDecoder, MeshoptEncoder } from "meshoptimizer";
import { join } from "node:path";

const file = join(process.argv[2] ?? "../public", "farm.glb");
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder, "meshopt.encoder": MeshoptEncoder });
const farm = await io.read(file);
await farm.transform(dequantize({ pattern: /^POSITION$/ }));

const sub = (a, b) => a.map((v, k) => v - b[k]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => a.map((v) => v / (Math.hypot(...a) || 1));

for (const node of farm.getRoot().listNodes().filter((n) => /^Barn door (left|right)$/.test(n.getName()))) {
  const prim = node.getMesh().listPrimitives()[0], P = prim.getAttribute("POSITION"), C = prim.getAttribute("COLOR_0"), old = [...prim.getIndices().getArray()];
  if (old.length / 3 < 200) continue; // already slim
  const at = Array.from({ length: P.getCount() }, (_, i) => P.getElement(i, [])), paint = at.map((_, i) => C.getElement(i, []));
  const parent = at.map((_, i) => i), find = (i) => { while (parent[i] !== i) i = parent[i]; return i; };
  for (let i = 0; i < old.length; i += 3) { parent[find(old[i])] = find(old[i + 1]); parent[find(old[i + 1])] = find(old[i + 2]); }
  const pieces = new Map();
  for (let i = 0; i < old.length; i += 3) { const r = find(old[i]); pieces.set(r, [...(pieces.get(r) ?? []), old.slice(i, i + 3)]); }

  const faceOf = (t) => { const n = cross(sub(at[t[1]], at[t[0]]), sub(at[t[2]], at[t[0]])); return { n: unit(n), area: Math.hypot(...n) }; };
  const spots = [], colors = [], index = [];
  // Which way the door faces: the way its biggest triangle does.
  const out = old.flatMap((_, i) => (i % 3 ? [] : [faceOf(old.slice(i, i + 3))])).filter((f) => Math.abs(f.n[1]) < 0.05).sort((a, b) => b.area - a.area)[0].n;
  for (const tris of pieces.values()) {
    const faces = tris.map((t) => ({ t, ...faceOf(t) })).sort((a, b) => b.area - a.area);
    // Its long edge lies in the door: square to `out` and to its biggest narrow side.
    const side = faces.find((f) => Math.abs(dot(f.n, out)) < 0.05).n;
    const y = unit(sub(side, out.map((v) => v * dot(side, out)))), axes = [out, y, cross(out, y)];
    const own = [...new Set(tris.flat())], lo = axes.map((a) => Math.min(...own.map((i) => dot(a, at[i])))), hi = axes.map((a) => Math.max(...own.map((i) => dot(a, at[i]))));
    const corner = (s) => [0, 1, 2].map((k) => axes.reduce((sum, a, j) => sum + a[k] * (s[j] > 0 ? hi[j] : lo[j]), 0));
    for (let k = 0; k < 3; k++) for (const s of [-1, 1]) {
      const n = axes[k].map((v) => v * s), [u, v] = [(k + 1) % 3, (k + 2) % 3], first = spots.length / 3;
      // The paint: what that face had, near each corner. Where another board covers it the bake is black: leave those out.
      const on = faces.filter((f) => dot(f.n, n) > 0.9), light = (i) => Math.max(...paint[i].slice(0, 3));
      const most = Math.max(...on.flatMap((f) => f.t.map(light)));
      for (const [p, q] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const c = [], sum = [0, 0, 0];
        c[k] = s; c[u] = p; c[v] = q;
        const spot = corner(c), size = Math.hypot(hi[u] - lo[u], hi[v] - lo[v]);
        let all = 0;
        for (const f of on) for (const i of f.t) {
          if (light(i) < most * 0.45) continue;
          const w = f.area * Math.exp(-4 * (Math.hypot(...sub(at[i], spot)) / size) ** 2);
          for (let j = 0; j < 3; j++) sum[j] += paint[i][j] * w;
          all += w;
        }
        spots.push(...spot);
        colors.push(...sum.map((x) => x / (all || 1)));
      }
      index.push(...(s > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]).map((i) => first + i));
    }
  }
  const Kind = C.getArray().constructor, top = C.getNormalized() ? (Kind === Uint8Array ? 255 : 65535) : 1;
  const wide = C.getElementSize();
  P.setArray(new Float32Array(spots));
  C.setArray(Kind.from({ length: (colors.length / 3) * wide }, (_, i) => (i % wide === 3 ? top : top === 1 ? colors[Math.floor(i / wide) * 3 + (i % wide)] : Math.round(colors[Math.floor(i / wide) * 3 + (i % wide)] * top))));
  prim.getIndices().setArray(new Uint16Array(index));
  console.log(node.getName(), old.length / 3, "->", index.length / 3, "triangles,", pieces.size, "boards");
}
await farm.transform(prune({ keepAttributes: true }), meshopt({ encoder: MeshoptEncoder, level: "high", quantizePosition: 16, quantizeGeneric: 8 }));
await io.write(file, farm);
