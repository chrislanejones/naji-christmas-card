// A plain metal farm gate in the ring fence, in front of the trailer's hitch, chained shut. It is only to look at: it
// never opens, and Naji stops at the card's edge there as he did. Run it once, after ringfence.mjs:
//
//   node gate.mjs [../public]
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
const node = farm.getRoot().listNodes().find((n) => n.getName() === "Farm points"), prim = node.getMesh().listPrimitives()[0], m = node.getWorldMatrix();
const P = prim.getAttribute("POSITION"), C = prim.getAttribute("COLOR_0"), W = prim.getAttribute("_POP"), idx = [...prim.getIndices().getArray()], first = P.getCount();
const at = Array.from({ length: first }, (_, i) => P.getElement(i, []).map((v, k) => v * m[k * 5] + m[12 + k]));

/** The same fence as ringfence.mjs: this side of it, and the two posts the gate hangs between. */
const X = 17.2, APART = 23 / 7, [Z0, Z1] = [7.5 - 6 * APART, 7.5 - 5 * APART];
const pos = [], color = [], pop = [], tris = [];
const put = (p, c, w) => { pos.push(p); color.push(c); pop.push(w); return first + pos.length - 1; };

// ---------------------------------------------------------------- the boards between those posts go
const kept = [];
let cut = 0;
for (let k = 0; k < idx.length; k += 3) {
  const t = idx.slice(k, k + 3), p = t.map((i) => at[i]), z = p.map((q) => q[2]);
  const board = p.every((q) => Math.abs(Math.abs(q[0] - X) - 0.035) < 0.004) && Math.max(...z) - Math.min(...z) > 3 && Math.min(...z) < Z1 - 0.1 && Math.max(...z) > Z0 + 0.1;
  if (!board) { kept.push(...t); continue; }
  cut++;
  // A board that goes on past them keeps the rest of itself.
  for (const [lo, hi] of [[-Infinity, Z0], [Z1, Infinity]]) {
    let shape = t.map((i, j) => ({ p: p[j], c: C.getElement(i, []), w: W.getElement(i, []) }));
    for (const inside of [(q) => q.p[2] - lo, (q) => hi - q.p[2]]) {
      shape = shape.flatMap((a, j) => {
        const b = shape[(j + 1) % shape.length], [da, db] = [inside(a), inside(b)], f = da / (da - db), mix = (u, v) => u.map((q, n) => q + (v[n] - q) * f);
        return [...(da >= 0 ? [a] : []), ...((da > 0 && db < 0) || (da < 0 && db > 0) ? [{ p: mix(a.p, b.p), c: mix(a.c, b.c), w: a.w }] : [])];
      });
    }
    if (shape.length < 3 || Math.max(...shape.map((q) => q.p[2])) - Math.min(...shape.map((q) => q.p[2])) < 0.01) continue;
    const ids = shape.map((q) => put(q.p, q.c, q.w));
    for (let j = 2; j < ids.length; j++) tris.push(ids[0], ids[j - 1], ids[j]);
  }
}
if (cut < 6) throw new Error(`Only ${cut} triangles of board between those posts. Is the gate in already?`);

// ---------------------------------------------------------------- the gate
const top = (z) => Math.max(...at.filter((q) => Math.abs(q[0] - X) < 0.09 && Math.abs(q[2] - z) < 0.09).map((q) => q[1])) - 1.16; // the snow, by its posts
const [Y0, Y1] = [top(Z0), top(Z1)], snow = (z) => Y0 + ((Y1 - Y0) * (z - Z0)) / (Z1 - Z0);
if (!Number.isFinite(Y0 + Y1)) throw new Error("No posts there.");
const linear = (hex) => [1, 3, 5].map((i) => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
const TUBE = linear("#a9b0b4"), CHAIN = linear("#54585c");
const SUN = [-0.453, 0.665, 0.593].map((v) => v / Math.hypot(0.453, 0.665, 0.593));
const LOW = -1, SPAN = 8, when = [(Math.min(Y0, Y1) - LOW) / SPAN, 0.56]; // it pops up with the fence
/** A square tube from a to b, `r` thick each way, along z or straight up. */
const tube = (a, b, r, paint) => {
  const up = Math.abs(b[1] - a[1]) > Math.abs(b[2] - a[2]), sides = up ? [[1, 0, 0], [0, 0, 1], [-1, 0, 0], [0, 0, -1]] : [[1, 0, 0], [0, 1, 0], [-1, 0, 0], [0, -1, 0]];
  sides.forEach((n, k) => {
    const o = sides[(k + 1) % 4], corner = (e, s) => e.map((v, i) => v + r * (n[i] + s * o[i]));
    const light = 0.74 + 0.62 * Math.max(0, n.reduce((s, c, i) => s + c * SUN[i], 0)), c = [...paint.map((q) => Math.min(1, q * light)), 1].slice(0, C.getElementSize());
    const q = [corner(a, -1), corner(b, -1), corner(b, 1), corner(a, 1)], [u, v] = [1, 3].map((j) => q[j].map((w, i) => w - q[0][i]));
    const out = (u[1] * v[2] - u[2] * v[1]) * n[0] + (u[2] * v[0] - u[0] * v[2]) * n[1] + (u[0] * v[1] - u[1] * v[0]) * n[2];
    const ids = (out > 0 ? q : q.reverse()).map((p) => put(p, c, when));
    tris.push(ids[0], ids[1], ids[2], ids[0], ids[2], ids[3]);
  });
};
const GAP = 0.15, on = (z, h) => [X, snow(z) + h, z], A = Z0 + GAP, B = Z1 - GAP, MID = (A + B) / 2;
for (const h of [0.2, 0.42, 0.64, 0.86, 1.08]) tube(on(A, h), on(B, h), 0.022, TUBE);
for (const z of [A, MID, B]) tube(on(z, 0.17), on(z, 1.11), 0.026, TUBE);
for (const h of [0.35, 0.95]) tube(on(Z0 + 0.06, h), on(A, h), 0.03, CHAIN); // its hinges
tube(on(B - 0.05, 0.8), on(Z1 + 0.11, 0.8), 0.034, CHAIN); // chained shut, round the post
tube([X - 0.1, snow(Z1) + 0.8, Z1 - 0.1], [X - 0.1, snow(Z1) + 0.8, Z1 + 0.11], 0.02, CHAIN);
tube([X - 0.11, snow(B) + 0.62, B + 0.06], [X - 0.11, snow(B) + 0.8, B + 0.06], 0.035, CHAIN); // the padlock

const add = (name, more, each) => {
  const a = prim.getAttribute(name), old = a.getArray(), out = new old.constructor(old.length + more.length * each), whole = old instanceof Uint16Array ? 65535 : 255;
  out.set(old);
  more.forEach((v, i) => v.forEach((q, k) => (out[old.length + i * each + k] = a.getNormalized() ? Math.round(q * whole) : q)));
  prim.setAttribute(name, farm.createAccessor().setType(a.getType()).setArray(out).setNormalized(a.getNormalized()).setBuffer(farm.getRoot().listBuffers()[0]));
};
add("POSITION", pos.map((p) => p.map((v, k) => (v - m[12 + k]) / m[k * 5])), 3);
add("COLOR_0", color, C.getElementSize());
add("_POP", pop, 2);
const all = [...kept, ...tris];
if (first + pos.length > 65535) throw new Error("Too many points.");
prim.getIndices().setArray(Uint16Array.from(all));
console.log("boards cut:", cut, "triangles; the gate and what is left of them:", tris.length / 3, "triangles; z", Z0.toFixed(2), "to", Z1.toFixed(2));
await farm.transform(prune({ keepAttributes: true }), meshopt({ encoder: MeshoptEncoder, level: "high", quantizePosition: 16, quantizeGeneric: 8 }));
await io.write(file, farm);
