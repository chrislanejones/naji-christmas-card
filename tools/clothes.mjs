// Naji's clothes, for the card: fewer triangles in his blanket, and the straps that hold it on.
// The quilting is drawn by the page (src/cloth.ts). Run it on his slim file, after slim.mjs:
//
//   node clothes.mjs ../public/naji.glb ../public/naji.glb
//
// The straps are the usual kind: two crossed under his belly and one round each hind leg.
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { prune } from "@gltf-transform/functions";
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from "meshoptimizer";
import { statSync } from "node:fs";

const [, , from, to] = process.argv;
if (!to) throw new Error("node clothes.mjs <naji.glb> <new naji.glb>");
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
MeshoptSimplifier.useExperimentalFeatures = true;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder, "meshopt.encoder": MeshoptEncoder });
const before = statSync(from).size;
const doc = await io.read(from);
const root = doc.getRoot();
if (root.getAsset().extras?.strapped) throw new Error("He already has his straps on: start from slim.mjs's file");
root.getAsset().extras = { ...root.getAsset().extras, strapped: true };
const part = (name) => {
  const node = root.listNodes().find((n) => n.getName() === name && n.getMesh());
  return { prim: node.getMesh().listPrimitives()[0], skin: node.getSkin() };
};
const read = (prim, name) => {
  const a = prim.getAttribute(name), out = [];
  for (let i = 0; i < a.getCount(); i++) out.push(a.getElement(i, []).slice(0, a.getElementSize()));
  return out;
};
const add = (a, b, s = 1) => a.map((v, k) => v + b[k] * s);
const sub = (a, b) => a.map((v, k) => v - b[k]);
const dot = (a, b) => a.reduce((t, v, k) => t + v * b[k], 0);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => a.map((v) => v / Math.hypot(...a));

// ---------------------------------------------------------------- the blanket
const cloth = part("cloth"), coat = part("coat"), hard = part("hard");
{
  const { prim } = cloth;
  const P = read(prim, "POSITION"), N = read(prim, "NORMAL"), C = read(prim, "COLOR_0");
  const look = P.flatMap((_, i) => [...N[i], ...C[i].slice(0, 3)]);
  const blanket = [], hat = [];
  const idx = prim.getIndices().getArray();
  for (let i = 0; i < idx.length; i += 3) (P[idx[i]][1] < 0 ? blanket : hat).push(idx[i], idx[i + 1], idx[i + 2]);
  const goal = Math.floor((blanket.length * 0.3) / 3) * 3;
  const [cut] = MeshoptSimplifier.simplifyWithAttributes(Uint32Array.from(blanket), Float32Array.from(P.flat()), 3, Float32Array.from(look), 6, [0.12, 0.12, 0.12, 0.6, 0.6, 0.6], null, goal, 0.05);
  const packed = Uint32Array.from([...cut, ...hat]);
  const [order, count] = MeshoptEncoder.reorderMesh(packed, true, true); // so it squeezes small
  for (const name of prim.listSemantics()) {
    const a = prim.getAttribute(name), k = a.getElementSize(), old = a.getArray();
    const out = new old.constructor(count * k);
    order.forEach((next, v) => { if (next < count) for (let j = 0; j < k; j++) out[next * k + j] = old[v * k + j]; });
    prim.setAttribute(name, a.clone().setArray(out));
  }
  prim.setIndices(prim.getIndices().clone().setArray(Uint16Array.from(packed)));
  console.log("blanket:", blanket.length / 3, "->", cut.length / 3, "triangles");
}

// ---------------------------------------------------------------- the straps
// Each part keeps its points in its own scale. Everything here is in the blanket's; the straps go in
// with his hooves ("hard"), whose scale reaches the ground.
const scale = (p) => {
  const m = p.skin.getInverseBindMatrices().getElement(1, []); // from its own scale to its bone's
  return m;
};
const inverse = (m) => {
  const s2 = m[0] ** 2 + m[1] ** 2 + m[2] ** 2; // a turn, a scale and a move
  return (p) => { const q = [p[0] - m[12], p[1] - m[13], p[2] - m[14]]; return [0, 1, 2].map((k) => (m[k * 4] * q[0] + m[k * 4 + 1] * q[1] + m[k * 4 + 2] * q[2]) / s2); };
};
const apply = (m) => (p) => [0, 1, 2].map((k) => m[k] * p[0] + m[4 + k] * p[1] + m[8 + k] * p[2] + m[12 + k]);
const between = (a, b) => { const f = apply(scale(a)), g = inverse(scale(b)); return (p) => g(f(p)); };
const toCloth = between(coat, cloth), toHard = between(cloth, hard);

const grab = (p, map) => {
  const P = read(p.prim, "POSITION").map(map), N = read(p.prim, "NORMAL"), J = read(p.prim, "JOINTS_0"), W = read(p.prim, "WEIGHTS_0");
  return P.map((at, i) => ({ at, n: N[i], bones: J[i].map((j, k) => [j, W[i][k]]).filter((b) => b[1] > 0) }));
};
const body = grab(coat, toCloth);
const rug = grab(cloth, (p) => p).filter((v) => v.at[1] < 0);
/** The bones that move this spot: those of its three nearest neighbors. */
const bonesAt = (list, p) => {
  const near = list.map((v) => [Math.hypot(...sub(v.at, p)), v]).sort((a, b) => a[0] - b[0]).slice(0, 3);
  const out = new Map();
  for (const [d, v] of near) for (const [j, w] of v.bones) out.set(j, (out.get(j) ?? 0) + w / (d + 0.01));
  return out;
};
const mix = (a, b, t) => {
  const out = new Map(), total = (m) => [...m.values()].reduce((x, y) => x + y, 0);
  for (const [m, s] of [[a, 1 - t], [b, t]]) for (const [j, w] of m) out.set(j, (out.get(j) ?? 0) + (w * s) / total(m));
  const top = [...out].sort((x, y) => y[1] - x[1]).slice(0, 4), sum = total(new Map(top));
  return top.map(([j, w]) => [j, w / sum]);
};
const made = { at: [], n: [], c: [], bones: [], idx: [] };
const WEB = [0.36, 0.01, 0.012], EDGE = [0.2, 0.004, 0.006], BRASS = [0.5, 0.31, 0.08];
const face = (four, n, c, bones) => {
  const base = made.at.length;
  four.forEach((p, i) => { made.at.push(p); made.n.push(n); made.c.push(c); made.bones.push(bones[i % bones.length]); });
  const up = dot(cross(sub(four[1], four[0]), sub(four[2], four[0])), n) > 0;
  made.idx.push(...(up ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]).map((k) => base + k));
};
/** A smooth line through a few points. */
const curve = (pts, steps) => Array.from({ length: steps + 1 }, (_, i) => {
  const t = (i / steps) * (pts.length - 1), k = Math.min(pts.length - 2, Math.floor(t)), f = t - k;
  const [a, b, c, d] = [pts[k - 1] ?? add(pts[k], sub(pts[k], pts[k + 1])), pts[k], pts[k + 1], pts[k + 2] ?? add(pts[k + 1], sub(pts[k + 1], pts[k]))];
  return b.map((_, q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * f + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * f * f + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * f ** 3));
});
/**
 * A flat strap along a line. `out` says which way its broad side looks at a spot, `hold` which bones
 * move it. Its broad side and both edges are drawn; the back lies against him.
 */
function strap(line, out, hold, width = 0.05, thick = 0.012) {
  const rings = line.map((p, i) => {
    const way = unit(sub(line[Math.min(line.length - 1, i + 1)], line[Math.max(0, i - 1)]));
    let n = out(p); n = unit(add(n, way, -dot(n, way)));
    const side = unit(cross(way, n));
    const corner = (s, h) => add(add(p, side, (s * width) / 2), n, h);
    return { n, side, bones: hold(p, i / (line.length - 1)), lo: [corner(-1, 0), corner(1, 0)], hi: [corner(-1, thick), corner(1, thick)] };
  });
  for (let i = 1; i < rings.length; i++) {
    const a = rings[i - 1], b = rings[i], four = [a.bones, b.bones, b.bones, a.bones];
    face([a.hi[0], b.hi[0], b.hi[1], a.hi[1]], unit(add(a.n, b.n)), WEB, four);
    face([a.lo[0], b.lo[0], b.lo[1], a.lo[1]], unit(add(a.n, b.n)).map((v) => -v), EDGE, four);
    for (const [s, k] of [[-1, 0], [1, 1]]) face([a.lo[k], b.lo[k], b.hi[k], a.hi[k]], unit(add(a.side, b.side)).map((v) => v * s), EDGE, four);
  }
}
/** A brass buckle: a square ring lying on the strap. */
function buckle(p, way, n, bones, w = 0.078, h = 0.06, bar = 0.013, thick = 0.02) {
  way = unit(add(way, n, -dot(way, n))); const side = unit(cross(way, n));
  for (const [u0, u1, v0, v1] of [[-w, w, h - bar * 2, h], [-w, w, -h, -h + bar * 2], [-w, -w + bar * 2, -h, h], [w - bar * 2, w, -h, h]]) {
    const c = (u, v, z) => add(add(add(p, side, u / 2), way, v / 2), n, z);
    face([c(u0, v0, thick), c(u1, v0, thick), c(u1, v1, thick), c(u0, v1, thick)], n, BRASS, [bones]);
    for (const [a, b, m] of [[[u0, v0], [u1, v0], way.map((x) => -x)], [[u0, v1], [u1, v1], way], [[u0, v0], [u0, v1], side.map((x) => -x)], [[u1, v0], [u1, v1], side]])
      face([c(...a, 0), c(...b, 0), c(...b, thick), c(...a, thick)], m, BRASS, [bones]);
  }
}
const ease = (t) => t * t * (3 - 2 * t);
/** The blanket's outside, at this height and place along him. */
const rugOut = (s, y, z) => {
  const near = rug.filter((v) => v.at[0] * s > 0).map((v) => [Math.hypot(v.at[1] - y, v.at[2] - z), v]).sort((a, b) => a[0] - b[0]).slice(0, 5);
  return [s * (Math.max(...near.map(([, v]) => v.at[0] * s)) + 0.006), y, z];
};

// Under his belly: from the hem on one side to the hem on the other, crossing in the middle, a little slack.
const belly = (z) => Math.min(...body.filter((v) => Math.abs(v.at[0]) < 0.08 && Math.abs(v.at[2] - z) < 0.09).map((v) => v.at[1]));
for (const s of [1, -1]) {
  const [a, b] = [-0.02, -0.44], z = (x) => (a + b) / 2 + (x * s * (a - b)) / 2;
  const top = rugOut(1, -0.705, z(1)), end = rugOut(-1, -0.705, z(-1));
  const low = belly((a + b) / 2) - (s > 0 ? 0.026 : 0.042); // one lies over the other where they cross
  const line = [top, rugOut(1, -0.75, z(1)), rugOut(1, -0.81, z(1)), [0.33, low + 0.075, z(0.75)], [0.17, low + 0.012, z(0.4)], [0, low, z(0)],
    [-0.17, low + 0.012, z(-0.4)], [-0.33, low + 0.075, z(-0.75)], rugOut(-1, -0.81, z(-1)), rugOut(-1, -0.75, z(-1)), end];
  const out = (p) => (p[1] > -0.83 ? [Math.sign(p[0]), 0, 0] : unit([p[0] * 1.6, -0.45, 0]));
  const hold = (p) => mix(bonesAt(rug, p), bonesAt(body, p), ease(Math.min(1, Math.max(0, (-0.8 - p[1]) / 0.12))));
  strap(curve(line, 26), out, hold);
  for (const side of [1, -1]) { const p = rugOut(side, -0.72, z(side)); buckle(add(p, [side * 0.004, 0, 0]), [0, 1, 0], [side, 0, 0], hold(p)); }
}
// Round each hind leg: from the hem ahead of it, in between his legs, and back out to the blanket's rear corner.
for (const s of [1, -1]) {
  const leg = body.filter((v) => v.at[0] * s > 0.02 && v.at[1] < -0.84 && v.at[1] > -1.02 && v.at[2] < -0.62);
  const mid = [0, 1, 2].map((k) => leg.reduce((t, v) => t + v.at[k], 0) / leg.length);
  /** Just off his leg, looking from its middle this way (0 out to his side, 90 ahead, 180 between his legs, 270 behind). */
  const off = (deg, y) => {
    const r = (deg * Math.PI) / 180, d = [s * Math.cos(r), 0, Math.sin(r)];
    const reach = Math.max(...body.filter((v) => v.at[0] * s > 0 && Math.abs(v.at[1] - y) < 0.07 && v.at[2] < -0.5).map((v) => { const q = sub(v.at, mid); return Math.abs(q[0] * d[2] - q[2] * d[0]) < 0.06 ? q[0] * d[0] + q[2] * d[2] : 0; }));
    return [mid[0] + d[0] * (reach + 0.018), y, mid[2] + d[2] * (reach + 0.018)];
  };
  const line = [rugOut(s, -0.76, -0.56), rugOut(s, -0.8, -0.57), off(75, -0.9), off(125, -0.96), off(180, -0.98), off(235, -0.96), off(285, -0.9), rugOut(s, -0.8, -0.95), rugOut(s, -0.715, -0.94)];
  const out = (p) => (p[1] > -0.82 ? [s, 0, 0] : unit([p[0] - mid[0], 0, p[2] - mid[2]]));
  const hold = (p) => mix(bonesAt(rug, p), bonesAt(body, p), ease(Math.min(1, Math.max(0, (-0.8 - p[1]) / 0.1))));
  strap(curve(line, 24), out, hold, 0.042);
  const p = rugOut(s, -0.73, -0.94); buckle(add(p, [s * 0.004, 0, 0]), [0, 1, 0], [s, 0, 0], hold(p), 0.066, 0.052);
}

{
  const { prim } = hard;
  // Points are stored as -1 to 1 of the part's own size, so make that size a little bigger for the straps.
  const far = Math.max(1, ...made.at.map(toHard).flat().map(Math.abs)) * 1.001;
  const P = made.at.map(toHard).map((p) => p.map((v) => v / far));
  const was = prim.getAttribute("POSITION"), e = [];
  for (let i = 0; i < was.getCount(); i++) was.setElement(i, was.getElement(i, e).slice(0, 3).map((v) => v / far));
  const bind = hard.skin.getInverseBindMatrices().clone();
  for (let i = 0; i < bind.getCount(); i++) bind.setElement(i, bind.getElement(i, []).map((v, k) => (k < 12 ? v * far : v)));
  hard.skin.setInverseBindMatrices(bind);
  const first = prim.getAttribute("POSITION").getCount(), n = P.length;
  const more = {
    POSITION: P, NORMAL: made.n, COLOR_0: made.c.map((c) => [...c, 1]),
    JOINTS_0: made.bones.map((b) => [0, 1, 2, 3].map((k) => b[k]?.[0] ?? 0)),
    WEIGHTS_0: made.bones.map((b) => { const w = [0, 1, 2, 3].map((k) => Math.round((b[k]?.[1] ?? 0) * 255)); w[0] += 255 - w.reduce((x, y) => x + y, 0); return w.map((v) => v / 255); }),
  };
  for (const name of prim.listSemantics()) {
    const a = prim.getAttribute(name), k = a.getElementSize(), old = a.getArray();
    const bigger = new old.constructor((first + n) * k); bigger.set(old);
    const next = a.clone().setArray(bigger);
    more[name].forEach((v, i) => next.setElement(first + i, v.slice(0, k)));
    prim.setAttribute(name, next);
  }
  prim.setIndices(prim.getIndices().clone().setArray(Uint16Array.from([...prim.getIndices().getArray(), ...made.idx.map((i) => i + first)])));
  console.log("straps:", made.idx.length / 3, "triangles");
}
await doc.transform(prune({ keepAttributes: true, keepLeaves: true, keepExtras: true }));
await io.write(to, doc);
console.log(`naji.glb: ${Math.round(before / 1000)} -> ${Math.round(statSync(to).size / 1000)} KB`);
