// Makes room for the little trailer by the hay (src/Trailer.tsx): takes the fir out that stood there, evens the slope
// under it, and paints the fir's shadow away and the trailer's own in. Tells scene.json where it stands. Run it last:
//
//   node trailer.mjs [../public]
//
// Start from a farm.glb without it. Run twice, it would paint the shadow twice, so then it stops.
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dequantize, meshopt, prune } from "@gltf-transform/functions";
import { MeshoptDecoder, MeshoptEncoder } from "meshoptimizer";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";

const to = process.argv[2] ?? "../public", file = join(to, "farm.glb"), list = join(to, "scene.json");
const scene = JSON.parse(readFileSync(list, "utf8"));
if (scene.trailer) throw new Error("The trailer is in already.");
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder, "meshopt.encoder": MeshoptEncoder });
const farm = await io.read(file);
await farm.transform(dequantize({ pattern: /^POSITION$/ }));
const node = (name) => farm.getRoot().listNodes().find((n) => n.getName() === name);

/** LEAN is the hill it stands on: how much it climbs a meter toward the ramp, and across. The hill itself is three times as steep. */
/** Its middle, how high the ground is under it, which way its ramp points (0 is +z), and its bed: 7 feet by 5. */
const AT = [14.1, 0.9, -8.7], TURN = -Math.PI / 6, LEAN = [0.07, -0.11], LONG = 2.13, WIDE = 1.5, DECK = 0.5, RAMP = 1.05;
const FIR = [13.4, -7.6];
const sin = Math.sin(TURN), cos = Math.cos(TURN);
/** Along it (toward the ramp) and across it. */
const own = (x, z) => [(x - AT[0]) * sin + (z - AT[2]) * cos, (x - AT[0]) * cos - (z - AT[2]) * sin];
const smooth = (t) => { const c = Math.min(1, Math.max(0, t)); return c * c * (3 - 2 * c); };

// ---------------------------------------------------------------- the fir goes, whole parts by their middles
{
  const points = node("Farm points"), prim = points.getMesh().listPrimitives()[0], P = prim.getAttribute("POSITION"), m = points.getWorldMatrix(), idx = [...prim.getIndices().getArray()];
  const at = Array.from({ length: P.getCount() }, (_, i) => P.getElement(i, []).map((v, k) => v * m[k * 5] + m[12 + k]));
  const up = at.map((_, i) => i), top = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, seen = new Map();
  at.forEach((p, i) => { const k = p.map((v) => Math.round(v * 500)).join(); if (seen.has(k)) up[top(i)] = top(seen.get(k)); else seen.set(k, i); });
  for (let i = 0; i < idx.length; i += 3) { up[top(idx[i])] = top(idx[i + 1]); up[top(idx[i + 1])] = top(idx[i + 2]); }
  const box = new Map();
  for (const i of idx) { const b = box.get(top(i)) ?? [9e9, -9e9, 9e9, -9e9]; box.set(top(i), [Math.min(b[0], at[i][0]), Math.max(b[1], at[i][0]), Math.min(b[2], at[i][2]), Math.max(b[3], at[i][2])]); }
  const keep = [];
  for (let i = 0; i < idx.length; i += 3) { const b = box.get(top(idx[i])); if (Math.hypot((b[0] + b[1]) / 2 - FIR[0], (b[2] + b[3]) / 2 - FIR[1]) > 0.95) keep.push(idx[i], idx[i + 1], idx[i + 2]); }
  console.log("the fir:", (idx.length - keep.length) / 3, "triangles out");
  prim.getIndices().setArray(prim.getIndices().getArray().constructor.from(keep));
}

// ---------------------------------------------------------------- an even slope under it
const ground = node("Farm ground"), prim = ground.getMesh().listPrimitives()[0], m = ground.getWorldMatrix(), P = prim.getAttribute("POSITION"), U = prim.getAttribute("TEXCOORD_0"), spots = [];
for (let i = 0; i < P.getCount(); i++) {
  const p = P.getElement(i, []), x = m[0] * p[0] + m[12], z = m[10] * p[2] + m[14], [s, w] = own(x, z);
  let y = m[5] * p[1] + m[13];
  const out = Math.hypot(Math.max(0, Math.abs(w) - 1.3), Math.max(0, s - 2.3, -s - 2.2));
  y += (AT[1] + LEAN[0] * s + LEAN[1] * w - y) * (1 - smooth(out / 1.2));
  P.setElement(i, [p[0], (y - m[13]) / m[5], p[2]]);
  if (Math.hypot(x - AT[0], z - AT[2]) < 6) spots.push([x, y, z]);
}
const heightAt = (x, z) => {
  let sum = 0, all = 0;
  for (const [a, y, b] of spots) { const k = 1 / ((a - x) ** 2 + (b - z) ** 2 + 0.01) ** 2; sum += y * k; all += k; }
  return sum / all;
};

// ---------------------------------------------------------------- the ground's picture
{
  const picture = farm.getRoot().listTextures().find((t) => t.getName() === "farm-ground"), [w, h] = picture.getSize();
  const px = await sharp(Buffer.from(picture.getImage())).removeAlpha().raw().toBuffer(), out = Float32Array.from(px);
  const fit = (k, c, size) => { // from meters to dots, by the ground's own points
    let lo = [Infinity, 0], hi = [-Infinity, 0];
    for (let i = 0; i < P.getCount(); i++) { const v = m[c * 5] * P.getElement(i, [])[c] + m[12 + c], u = U.getElement(i, [])[k] * size; if (v < lo[0]) lo = [v, u]; if (v > hi[0]) hi = [v, u]; }
    return (p) => lo[0] + ((p - lo[1]) / (hi[1] - lo[1])) * (hi[0] - lo[0]);
  };
  const X = fit(0, 0, w), Z = fit(1, 2, h);
  // Where the fir's shadow lay, filled in smoothly from the snow round it.
  const LAY = [[12.35, -8.5], [12.45, -7.35], [13.2, -7.08], [14.1, -7.15], [15.0, -8.3], [15.9, -10.2], [15.7, -10.8], [14.9, -10.7], [13.3, -9.6]];
  const inside = (x, z) => LAY.reduce((on, [ax, az], i) => { const [bx, bz] = LAY[(i + 1) % LAY.length]; return az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax ? !on : on; }, false);
  const hole = [];
  for (let i = 0; i < w * h; i++) if (inside(X((i % w) + 0.5), Z(Math.floor(i / w) + 0.5))) hole.push(i);
  for (let round = 0; round < 1500; round++) for (const i of hole) for (let k = 0; k < 3; k++) {
    const at = i * 3 + k, now = (out[at - 3] + out[at + 3] + out[at - w * 3] + out[at + w * 3]) / 4;
    out[at] += (now - out[at]) * (round < 1490 ? 1.8 : 1);
  }
  // The trailer's shade: which way is the sun and the sky blocked, from its own boxes [along, along, across, across, up, up].
  const boxes = [
    [-1.065, 1.065, -0.75, 0.75, 0.36, DECK], [-1.0, 0.16, -0.66, 0.66, DECK, 1.08], [-1.07, -1.0, -0.75, 0.75, 0.74, 0.8],
    ...[-1, 1].map((s) => [-0.4, 0.4, s < 0 ? -1.04 : 0.76, s < 0 ? -0.76 : 1.04, 0.02, 0.76]),
    [-2.15, -1.065, -0.12, 0.12, 0.3, 0.42], [-1.6, -1.065, -0.45, 0.45, 0.3, 0.42],
    ...[0, 1, 2, 3, 4].map((k) => [1.065 + k * 0.21, 1.275 + k * 0.21, -0.72, 0.72, 0, DECK * (1 - (k + 0.6) / 5)]),
  ];
  const blocked = (s, a, y, way) => boxes.some((b) => {
    let near = 0, far = 9;
    [[s, b[0], b[1], way[0]], [a, b[2], b[3], way[1]], [y, b[4], b[5], way[2]]].forEach(([p, lo, hi, v]) => {
      const t0 = (lo - p) / (v || 1e-6), t1 = (hi - p) / (v || 1e-6);
      near = Math.max(near, Math.min(t0, t1));
      far = Math.min(far, Math.max(t0, t1));
    });
    return near < far;
  });
  const local = ([x, y, z]) => [x * sin + z * cos, x * cos - z * sin, y];
  const suns = Array.from({ length: 24 }, (_, k) => { const a = k * 2.4, r = 0.035 * Math.sqrt(k / 24); return local([-0.453 + r * Math.cos(a), 0.665, 0.593 + r * Math.sin(a)]); });
  const skies = Array.from({ length: 32 }, (_, k) => { const a = k * 2.4, up = Math.sqrt((k + 0.5) / 32), f = Math.sqrt(1 - up * up); return local([f * Math.cos(a), up, f * Math.sin(a)]); });
  for (let i = 0; i < w * h; i++) {
    const x = X((i % w) + 0.5), z = Z(Math.floor(i / w) + 0.5);
    if (Math.hypot(x - AT[0], z - AT[2]) > 5) continue;
    const [s, a] = own(x, z), y = heightAt(x, z) - AT[1] - LEAN[0] * s - LEAN[1] * a;
    const sun = suns.filter((v) => !blocked(s, a, y + 0.01, v)).length / suns.length, sky = skies.filter((v) => !blocked(s, a, y + 0.01, v)).length / skies.length;
    [[0.78, 0.33], [0.82, 0.33], [0.85, 0.33]].forEach(([dark, low], k) => (out[i * 3 + k] *= (dark + (1 - dark) * sun) * (low + (1 - low) * Math.min(1, sky * 1.05))));
  }
  picture.setImage(await sharp(Buffer.from(out.map((v) => Math.min(255, Math.max(0, Math.round(v))))), { raw: { width: w, height: h, channels: 3 } }).webp({ quality: 86, effort: 6 }).toBuffer());
}

const near = ([x, z]) => Math.hypot(x - FIR[0], z - FIR[1]) < 0.3;
scene.solid.trees = scene.solid.trees.filter((t) => !near(t));
scene.solid.circles = scene.solid.circles.filter((c) => !near(c));
scene.trailer = { at: AT, turn: Number(TURN.toFixed(4)), lean: LEAN, long: LONG, wide: WIDE, deck: DECK, ramp: RAMP };
await farm.transform(prune({ keepAttributes: true }), meshopt({ encoder: MeshoptEncoder, level: "high", quantizePosition: 16, quantizeGeneric: 8 }));
await io.write(file, farm);
writeFileSync(list, JSON.stringify(scene));
