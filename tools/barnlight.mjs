// The light on the barn (src/barn.ts), worked out with real rays: the sky and the sun, what comes back off the snow and the boards, and
// the Christmas bulbs along its front. Nothing is lit inside, so there it is what comes in at the doorway, the windows and the tower.
// One color for each of its corners, and a small map for its floor, both into scene.json. Run it after any change to src/barn.ts:
//
//   node barnlight.mjs [../public] [../src/barn.ts]
import { BufferAttribute, BufferGeometry, DoubleSide, Ray, Vector3 } from "three";
import { MeshBVH } from "three-mesh-bvh";
import { readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const to = process.argv[2] ?? "../public", file = join(to, "scene.json"), data = JSON.parse(readFileSync(file, "utf8"));
const { buildBarn, BULBS, LONG, WIDE } = await import(pathToFileURL(resolve(process.argv[3] ?? "../src/barn.ts")).href);
const RAYS = +(process.env.RAYS ?? 160), FLOOR = [16, 20]; // the map's dots along and across
const TINTS = [[1.25, 0.16, 0.08], [0.2, 0.85, 0.24], [1.1, 0.68, 0.2], [0.2, 0.36, 1.2]];

const { position, normal, color, wood, index } = buildBarn(), count = position.length / 3;
const shape = new BufferGeometry().setAttribute("position", new BufferAttribute(position, 3)).setIndex(new BufferAttribute(index, 1));
const world = new MeshBVH(shape, { indirect: true }), ray = new Ray();
const turn = data.spots.barnAisle, [wx, wy, wz] = new Vector3(-0.453, 0.665, 0.593).normalize().toArray(); // the sun, as in src/air.ts
const SUN = new Vector3(wx * Math.cos(turn) - wz * Math.sin(turn), wy, wx * Math.sin(turn) + wz * Math.cos(turn));
let seed = 1857;
const some = () => (seed = (seed * 48271) % 2147483647) / 2147483647;

// The spots to light: the barn's corners, then the floor's dots.
const spots = [];
for (let i = 0; i < count; i++) spots.push({ at: new Vector3().fromArray(position, i * 3), n: new Vector3().fromArray(normal, i * 3), paint: [...color.slice(i * 3, i * 3 + 3)], piece: wood[i * 4 + 2] });
for (let j = 0; j < FLOOR[1]; j++) for (let i = 0; i < FLOOR[0]; i++) spots.push({ at: new Vector3(((i + 0.5) / FLOOR[0] - 0.5) * 2 * LONG, 0.01, ((j + 0.5) / FLOOR[1] - 0.5) * 2 * WIDE), n: new Vector3(0, 1, 0), paint: [0.24, 0.13, 0.07], piece: -1 });

const A = new Vector3(), B = new Vector3(), way = new Vector3(), from = new Vector3(), face = new Vector3(), e1 = new Vector3(), e2 = new Vector3(), p = [new Vector3(), new Vector3(), new Vector3()];
const hit = (o, d, far = 60) => { ray.origin.copy(o); ray.direction.copy(d); return world.raycastFirst(ray, DoubleSide, 0, far); };
const sky = (d) => { const u = Math.min(1, Math.max(0, d.y)) ** 0.5; return [1.0 - 0.26 * u, 0.95 - 0.09 * u, 0.88 + 0.14 * u]; };
/** The three corners of a triangle, how near each is, and if we see its front. */
const land = (h, d) => {
  const k = [0, 1, 2].map((q) => index[h.faceIndex * 3 + q]);
  k.forEach((q, i) => p[i].fromArray(position, q * 3));
  face.crossVectors(e1.subVectors(p[1], p[0]), e2.subVectors(p[2], p[0]));
  const all = face.length() || 1, w = [0, 1, 2].map((i) => e1.subVectors(p[(i + 1) % 3], h.point).cross(e2.subVectors(p[(i + 2) % 3], h.point)).length() / all);
  return { k, w, front: face.dot(d) < 0 };
};
// A corner is often inside the piece it is nailed to. Then the light is taken a little further along its own board.
for (const s of spots) s.toward = new Vector3();
for (let t = 0; t < index.length; t += 3) for (const i of [0, 1, 2]) for (const j of [1, 2]) spots[index[t + i]].toward.add(e1.subVectors(spots[index[t + ((i + j) % 3)]].at, spots[index[t + i]].at));
console.time("rays");
for (const s of spots) for (const step of [0.012, 0.06, 0.14, 0.3]) {
  if (s.first && !s.lost) break;
  if (s.toward.lengthSq() < 1e-9 && s.first) break;
  from.copy(s.at).addScaledVector(A.copy(s.toward).normalize(), Math.min(step, s.toward.length() * 0.2)).addScaledVector(s.n, 0.012);
  s.first = [0, 0, 0];
  s.bounce = []; // what each ray that lands on wood lands on, for the light off the walls
  A.set(...(Math.abs(s.n.y) > 0.9 ? [1, 0, 0] : [0, 1, 0])).cross(s.n).normalize();
  B.crossVectors(s.n, A);
  let back = 0;
  for (let i = 0; i < RAYS; i++) {
    const r = Math.sqrt((i + some()) / RAYS), t = (i * 2.399963 + some() * 0.5);
    way.copy(s.n).multiplyScalar(Math.sqrt(1 - r * r)).addScaledVector(A, r * Math.cos(t)).addScaledVector(B, r * Math.sin(t)).normalize();
    const h = hit(from, way), down = way.y < -1e-4 ? from.y / -way.y : Infinity;
    if (h && h.distance < down) {
      const l = land(h, way);
      if (!l.front) { back++; continue; }
      s.bounce.push([l.k, l.w]);
    } else if (down < 1e6) {
      const x = from.x + way.x * down, z = from.z + way.z * down;
      if (Math.abs(x) < LONG && Math.abs(z) < WIDE) s.bounce.push([[count + Math.min(FLOOR[1] - 1, Math.floor((z / WIDE / 2 + 0.5) * FLOOR[1])) * FLOOR[0] + Math.min(FLOOR[0] - 1, Math.floor((x / LONG / 2 + 0.5) * FLOOR[0]))], [1]]);
      else [0.7, 0.73, 0.79].forEach((v, d) => (s.first[d] += v));
    } else sky(way).forEach((v, d) => (s.first[d] += v));
  }
  s.seen = RAYS - back;
  s.lost = back > RAYS * 0.45; // it is inside another piece: it takes its neighbor's light
  s.first = s.first.map((v) => v / Math.max(1, s.seen));
  // The sun, a little soft at its edges.
  const facing = s.n.dot(SUN);
  if (facing > 0) {
    let lit = 0;
    for (let i = 0; i < 12; i++) if (!hit(from, way.copy(SUN).add(A.set(some() - 0.5, some() - 0.5, some() - 0.5).multiplyScalar(0.06)).normalize())) lit++;
    [1.2, 1.02, 0.78].forEach((v, d) => (s.first[d] += (v * facing * lit) / 12));
  }
  for (const { at, kind } of BULBS) {
    way.set(...at).sub(from);
    const far = way.length(), slope = way.divideScalar(far).dot(s.n);
    if (far > 6 || slope <= 0 || hit(from, way, far - 0.05)) continue;
    TINTS[kind].forEach((v, d) => (s.first[d] += (0.62 * v * slope) / (far * far + 0.3)));
  }
  s.light = [...s.first];
}
console.timeEnd("rays");
// Off the walls and the floor, four times over.
for (let pass = 0; pass < 4; pass++) {
  const next = spots.map((s) => {
    const all = [...s.first];
    for (const [k, w] of s.bounce) k.forEach((q, i) => { const o = spots[q]; if (!o.lost) for (const d of [0, 1, 2]) all[d] += (w[i] * o.light[d] * (o.paint[d] * 0.75 + 0.12)) / s.seen; });
    return all;
  });
  next.forEach((l, i) => (spots[i].light = l));
}
// Triangles nobody sees: buried in other pieces, or flat against a wall or the roof, where hardly a ray gets away.
const hidden = Buffer.alloc(Math.ceil(index.length / 24));
let out0 = 0;
for (let t = 0; t < index.length / 3; t++) {
  [0, 1, 2].forEach((i) => p[i].fromArray(position, index[t * 3 + i] * 3));
  const n = new Vector3().crossVectors(e1.subVectors(p[1], p[0]), e2.subVectors(p[2], p[0])).normalize(), corners = p.map((q) => q.clone());
  let seen = 0;
  for (let i = 0; i < 400 && seen < 14; i++) {
    let a = some(), b = some();
    if (a + b > 1) { a = 1 - a; b = 1 - b; }
    from.copy(corners[0]).multiplyScalar(1 - a - b).addScaledVector(corners[1], a).addScaledVector(corners[2], b).addScaledVector(n, 0.002);
    way.randomDirection();
    if (way.dot(n) < 0) way.negate();
    const h = hit(from, way, 9);
    if (from.y > 0 && (!h || (h.distance > 0.3 && land(h, way).front))) seen++;
  }
  if (seen < 14) { hidden[t >> 3] |= 1 << (t & 7); out0++; }
}
let lost = 0;
for (const s of spots) if (s.lost) {
  lost++;
  let best = Infinity; // from its own piece, or else from whatever is near and faces the same way
  for (const o of spots) if (!o.lost && o.n.dot(s.n) > 0.7) { const far = o.at.distanceToSquared(s.at) + (o.piece === s.piece ? 0 : 0.2); if (far < best) { best = far; s.light = o.light; } }
}
// As an eye sees it, that gets used to the dark in there. Kept as square roots, so the dark ones keep their steps.
const out = Buffer.alloc(spots.length * 3);
spots.forEach((s, i) => { const y = 0.3 * s.light[0] + 0.6 * s.light[1] + 0.1 * s.light[2], eye = 0.93 * Math.max(1e-4, y) ** 0.37, k = (eye < 0.8 ? eye : 0.8 + 0.19 * (1 - Math.exp((0.8 - eye) / 0.19))) / Math.max(1e-4, y); s.light.forEach((v, d) => (out[i * 3 + d] = Math.round(255 * Math.sqrt(Math.min(1, (v * k) / 1.4))))); });
data.barnLight = { corners: out.subarray(0, count * 3).toString("base64"), floor: out.subarray(count * 3).toString("base64"), size: FLOOR, hidden: hidden.toString("base64") };
delete data.bulbs;
writeFileSync(file, JSON.stringify(data));
console.log(index.length / 3 - out0, "triangles and", out0, "nobody sees,", count, "corners,", lost, "inside others, scene.json", JSON.stringify(data).length, "bytes");
