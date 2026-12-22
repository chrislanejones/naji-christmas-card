// Naji's tail, made from photos of the real one: the dock lifts off his croup and arches over, bare underneath, and the hair
// pours over it like a fountain into a wide curtain, near his buttocks in front and furthest out behind, that thins to a wisp
// a little below the hocks. Paler on the outside and at the ends, dark in the middle. It replaces the tail in naji.glb, which
// was one even bundle of 6,146 triangles. Run it after naji-blender's make_web.sh:
//
//   node tail.mjs [../public]
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptDecoder, MeshoptEncoder } from "meshoptimizer";
import { join } from "node:path";

const file = join(process.argv[2] ?? "../public", "naji.glb");
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder, "meshopt.encoder": MeshoptEncoder });
const naji = await io.read(file);
const node = naji.getRoot().listNodes().find((n) => n.getName() === "hair");
const prim = node.getMesh().listPrimitives()[0], joints = node.getSkin().listJoints(), binds = node.getSkin().getInverseBindMatrices();
const get = (name) => prim.getAttribute(name);

let seed = 7;
const roll = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const some = (a, b) => a + (b - a) * roll();
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k), sub = (a, b) => a.map((v, i) => v - b[i]);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => a.map((v) => v / (Math.hypot(...a) || 1));

// ---------------------------------------------------------------- the old one goes
const tailJoint = joints.map((j) => (/^Tail/.test(j.getName()) ? Number(j.getName().slice(-1)) : -1)), numberOf = tailJoint.reduce((m, k, i) => (k < 0 ? m : { ...m, [k]: i }), {});
const J = get("JOINTS_0"), W = get("WEIGHTS_0"), old = [...prim.getIndices().getArray()];
const isTail = (i) => J.getElement(i, []).reduce((s, j, k) => s + (tailJoint[j] >= 0 ? W.getElement(i, [])[k] : 0), 0) > 0.5;
const keep = old.filter((_, i) => !isTail(old[i - (i % 3)]));
const used = [...new Set(keep)].sort((a, b) => a - b), at = new Map(used.map((v, i) => [v, i]));
const out = Object.fromEntries(prim.listSemantics().map((s) => [s, used.map((i) => get(s).getElement(i, []))]));
const index = keep.map((i) => at.get(i));

// ---------------------------------------------------------------- the new one, in meters, as he stands
const DOCK = [[0, 1.325, -0.66], [0, 1.415, -0.78], [0, 1.475, -0.9], [0, 1.45, -1.0], [0, 1.36, -1.06]];
const dock = (s) => {
  const f = Math.min(0.9999, Math.max(0, s)) * (DOCK.length - 1), i = Math.floor(f), t = f - i, p = (k) => DOCK[Math.min(DOCK.length - 1, Math.max(0, k))];
  return [0, 1, 2].map((k) => 0.5 * (2 * p(i)[k] + (p(i + 1)[k] - p(i - 1)[k]) * t + (2 * p(i - 1)[k] - 5 * p(i)[k] + 4 * p(i + 1)[k] - p(i + 2)[k]) * t * t + (3 * p(i)[k] - p(i - 1)[k] - 3 * p(i + 1)[k] + p(i + 2)[k]) * t ** 3));
};
const dockWay = (s) => unit(sub(dock(Math.min(1, s + 0.02)), dock(Math.max(0, s - 0.02))));
const LONG = 0.52; // the dock

// Each joint holds the hair as far down as it is itself, so the tail still streams out when he gallops.
const place = joints.map((j) => j.getWorldTranslation()), reach = [0];
for (let k = 1; k < 6; k++) reach.push(reach[k - 1] + Math.hypot(...sub(place[numberOf[k]], place[numberOf[k - 1]])));
const hold = (far) => {
  let k = 0;
  while (k < 5 && far >= reach[k + 1]) k++;
  const f = Math.min(1, Math.max(0, (far - reach[k]) / ((reach[k + 1] ?? reach[5] + 0.23) - reach[k])));
  const other = Math.min(5, Math.max(0, f < 0.5 ? k - 1 : k + 1)), much = Math.round((1 - Math.abs(f - 0.5)) * 255);
  return [[numberOf[k], numberOf[other], 0, 0], [much / 255, 1 - much / 255, 0, 0]];
};
// The mesh is packed: one scale and one shift, the same for every joint.
const bind = binds.getElement(numberOf[0], []), pose = joints[numberOf[0]].getWorldMatrix();
const packed = (() => {
  const m = Array(16).fill(0);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) m[c * 4 + r] += pose[k * 4 + r] * bind[c * 4 + k];
  if ([1, 2, 4, 6, 8, 9].some((k) => Math.abs(m[k]) > 1e-3)) throw new Error("the mesh is turned: this only knows how to scale and shift");
  return (p) => p.map((v, k) => (v - m[12 + k]) / m[k * 5]);
})();
const put = (p, n, uv, color, far) => {
  const q = packed(p), [j, w] = hold(far);
  if (q.some((v) => Math.abs(v) > 1)) throw new Error(`the tail is out of the box: ${p}`);
  out.POSITION.push(q);
  out.NORMAL.push(n);
  out.TEXCOORD_0.push(uv);
  out.COLOR_0.push([...color, 1]);
  out.JOINTS_0.push(j);
  out.WEIGHTS_0.push(w);
  return out.POSITION.length - 1;
};

// The dock itself: skin, with one solid spot of the hair picture on it.
const RINGS = 6, SIDES = 6;
for (let i = 0; i <= RINGS; i++) {
  const s = i / RINGS, mid = dock(s), way = dockWay(s), up = unit(cross([1, 0, 0], way)), wide = mix(0.05, 0.016, s ** 0.8);
  for (let k = 0; k < SIDES; k++) {
    const a = (k / SIDES) * Math.PI * 2, n = [Math.cos(a), up[1] * Math.sin(a), up[2] * Math.sin(a)];
    put(add(mid, n, wide), n, [0.361, 0.78], [0.2, 0.065, 0.028], s * LONG);
    if (i) {
      const b = out.POSITION.length - 1, next = k === SIDES - 1 ? b - SIDES + 1 : b + 1;
      index.push(b - SIDES, next - SIDES, b, next - SIDES, next, b);
    }
  }
}

const LOCKS = 200, STEPS = 9;
for (let l = 0; l < LOCKS; l++) {
  // Where on the dock it grows, which side of it (0 the top, +-1 the sides), and how far out it falls.
  const s = Math.min(1, 0.14 + 0.86 * ((l + roll()) / LOCKS) ** 0.85), round = some(-1, 1), under = s < 0.5 && roll() < 0.12;
  const way = dockWay(s), up = unit(cross([1, 0, 0], way)).map((v) => (cross([1, 0, 0], way)[1] < 0 ? -v : v)), a = round * 1.45;
  const from = unit(add([Math.sin(a), 0, 0], up, Math.cos(a)));
  let p = add(dock(s), from, 0.012 + 0.022 * roll());
  const inside = roll(); // 0 in the middle of the tail, 1 on its outside
  const long = (0.74 + 0.36 * smooth(0, 0.7, s)) * some(0.86, 1.08) * (roll() < 0.12 ? some(0.55, 0.85) : 1);
  const out0 = unit(add(add(way, from, 0.45 + 0.5 * inside), [round * 0.25, 0, 0]));
  const spread = round * mix(0.035, 0.1, inside) * (0.65 + 0.5 * s), bendAt = mix(0.1, 0.11, s) * (0.7 + 0.6 * inside);
  const sway = [some(-1, 1), some(-1, 1), some(0, 6)];
  const u0 = [0.005, 0.255, 0.505, 0.755][Math.floor(roll() * 4)], flip = roll() < 0.5, wide = some(0.036, 0.06);
  const pale = Math.max(0, inside * 1.25 - 0.35) * some(0.5, 1) + (s < 0.35 ? 0.35 : 0) * roll(), lean = some(-0.7, 0.7);
  const path = [p];
  const fine = 4, step = long / (STEPS * fine);
  for (let i = 0; i < STEPS * fine; i++) {
    const gone = i * step, fall = smooth(0, bendAt * 1.9, gone), down = gone / long;
    let way2 = add(out0.map((v) => v * (1 - fall)), [0, -1, 0], fall);
    // Below the arch each lock keeps its own place in the curtain, and toward the end they come together.
    const shut = smooth(0.45, 1.05, down), midZ = mix(-1.03, -1.0, down);
    const goalX = spread * (1 - 0.45 * shut) + sway[0] * 0.012 * Math.sin(gone * 7 + sway[2]);
    const goalZ = mix(mix(-0.88, -1.14, 0.72 * s + 0.28 * inside), midZ, 0.42 * shut) + sway[1] * 0.012 * Math.sin(gone * 6 + sway[2] + 2);
    way2 = add(way2, [goalX - p[0], 0, goalZ - p[2]], 5.5 * fall);
    p = add(p, unit(way2), step);
    if (p[2] < -1.16) p[2] = -1.16 + (p[2] + 1.16) * 0.6; // the file has no room further out
    if (i % fine === fine - 1) path.push(p);
  }
  if (under) path.splice(0, path.length, ...path.map((q, i) => add(q, [0, 0, 0.02], i / STEPS)));
  path.forEach((q, i) => {
    const down = i / STEPS, along = unit(sub(path[Math.min(STEPS, i + 1)], path[Math.max(0, i - 1)]));
    // It faces out of the tail, a little turned, so the curtain looks full from every side.
    const mid = q[1] > 1.3 ? dock(s) : [0, q[1], mix(-1.02, -1.0, down)];
    let n = sub(q, mid);
    n = unit(add(n, along, -dot(n, along)));
    if (!(Math.hypot(...n) > 0.5)) n = from;
    let across = unit(cross(along, n));
    across = unit(add(across, n, lean));
    const half = wide * 0.5 * (i === 0 ? 0.55 : mix(1, 0.72, smooth(0.55, 1, down)));
    const core = mix(0.08, 0.27, smooth(0.1, 0.75, inside)), ends = smooth(0.45, 1, down);
    const c = [mix(core, 0.56, Math.min(1, pale * (1 - 0.35 * smooth(0.2, 0.5, down)) + 0.5 * ends * (0.3 + 0.7 * inside))), 0, 0];
    c[1] = c[0] * mix(0.3, 0.42, c[0]);
    c[2] = c[0] * mix(0.13, 0.16, c[0]);
    for (const k of [-1, 1]) put(add(q, across, half * k), n, [u0 + (k < 0 === flip ? 0.24 : 0), 1 - down], c.map((v) => Math.min(1, v)), s * LONG + down * long);
    if (i) {
      const b = out.POSITION.length - 1;
      index.push(b - 3, b - 2, b - 1, b - 2, b, b - 1);
    }
  });
}

// ---------------------------------------------------------------- and back into the file, packed as it was
for (const [name, list] of Object.entries(out)) {
  const a = get(name), Kind = a.getArray().constructor, size = a.getElementSize(), top = a.getNormalized() ? { Int8Array: 127, Int16Array: 32767, Uint8Array: 255, Uint16Array: 65535 }[Kind.name] : 1;
  a.setArray(Kind.from({ length: list.length * size }, (_, i) => { const v = list[Math.floor(i / size)][i % size] * top; return Kind.name === "Float32Array" ? v : Math.round(v); }));
}
prim.getIndices().setArray(new Uint16Array(index));
await io.write(file, naji);
console.log("hair:", old.length / 3, "->", index.length / 3, "triangles; the tail", (old.length - keep.length) / 3, "->", (index.length - keep.length) / 3);
