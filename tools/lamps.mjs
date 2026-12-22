// Lights the barn with its Christmas lights, in paint: rays from every bulb along its front onto the boards and the ground, with
// their shadows, and the light that comes back off the walls. Nothing is lit inside, and the strings that hung there come out. The day's flat light inside goes down, so the corners get dim.
// It costs the card nothing: the same pictures, only repainted. The bulbs themselves were balls of 40 triangles each. They come
// out, and src/Bulbs.tsx draws them as dots of light, at the places this writes in scene.json. Their wires get a plainer shape.
// The barn's two sliding doors go too (it stands open now), and the crossed loft door over the doorway, which never opened: an old lamp
// hangs there instead (src/Bulbs.tsx). The doorway's white boards went through each other and flickered at the corners: new ones, there too. So does every face of a board that is buried against another.
// Run it once, last (after barn.mjs, stalls.mjs and trailer.mjs). It takes a few minutes:
//
//   node lamps.mjs [../public]
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dequantize, meshopt, prune } from "@gltf-transform/functions";
import { MeshoptDecoder, MeshoptEncoder } from "meshoptimizer";
import sharp from "sharp";
import { BufferAttribute, BufferGeometry, DoubleSide, Ray, Vector3 } from "three";
import { MeshBVH } from "three-mesh-bvh";
import { readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";

// The bulbs' kinds, as src/Bulbs.tsx knows them too: red, green, gold, blue. The light each throws:
const KINDS = [[1.25, 0.16, 0.08], [0.2, 0.85, 0.24], [1.1, 0.68, 0.2], [0.2, 0.36, 1.2]];
const DIM = 0.52; // how much of the day's light stays, deep inside: nothing is lit in there
// The white boards round the doorway and the square over it, for their shade (src/Bulbs.tsx has the same list and draws them):
// from and to, up and across, on the front wall.
const WHITE = [[0, 2.88, -1.322, -1.182], [0, 2.88, 1.182, 1.322], [2.88, 3.02, -1.322, 1.322], [3.27, 3.4, -0.56, 0.56], [4.1, 4.23, -0.56, 0.56], [3.4, 4.1, -0.56, -0.43], [3.4, 4.1, 0.43, 0.56]];
const RAYS = 28; // for the light off the walls

const to = process.argv[2] ?? "../public", file = join(to, "farm.glb"), list = join(to, "scene.json");
const data = JSON.parse(readFileSync(list, "utf8")), { spots } = data;
if (data.bulbs) throw new Error("the barn is lit already: start from a farm.glb and scene.json from before");
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder, "meshopt.encoder": MeshoptEncoder });
const farm = await io.read(file);
await farm.transform(dequantize({ pattern: /^POSITION$/ }));
const [bx, , bz] = spots.barn, cos = Math.cos(spots.barnAisle), sin = Math.sin(spots.barnAisle);

/** A part's points: along the aisle, up, and across it. */
function open(name) {
  const node = farm.getRoot().listNodes().find((n) => n.getName() === name), m = node.getWorldMatrix(), prim = node.getMesh().listPrimitives()[0];
  const get = (k) => { const a = prim.getAttribute(k); return Array.from({ length: a.getCount() }, (_, i) => a.getElement(i, [])); };
  const at = get("POSITION").map((e) => {
    const [x, y, z] = e.map((v, k) => v * m[k * 5] + m[12 + k]);
    return [(x - bx) * cos - (z - bz) * sin, y, -(x - bx) * sin - (z - bz) * cos];
  });
  const back = ([u, y, v]) => [bx + u * cos - v * sin, y, bz - (u * sin + v * cos)].map((n, k) => (n - m[12 + k]) / m[k * 5]);
  return { node, prim, at, get, back, index: [...prim.getIndices().getArray()] };
}
const near = (p) => Math.abs(p[0]) < 3.7 && Math.abs(p[2]) < 3.8;
const loft = (p) => p[0] > 2.79 && p[0] < 2.87 && p[1] > 3.29 && p[1] < 4.21 && Math.abs(p[2] - 0.075) < 0.62;
const frame = (p) => p[0] > 2.79 && p[0] < 2.87 && p[1] < 3.03 && Math.abs(p[2]) > 1.17 && Math.abs(p[2]) < 1.33; // the doorway's old boards

// ---------------------------------------------------------------- the bulbs and their wires come out
const points = open("Farm points"), color = points.get("COLOR_0");
const up = points.at.map((_, i) => i), top = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
const spot = new Map();
points.at.forEach((p, i) => { const k = p.map((v) => v.toFixed(3)).join(); if (spot.has(k)) up[top(i)] = top(spot.get(k)); else spot.set(k, i); });
for (let i = 0; i < points.index.length; i += 3) for (const k of [1, 2]) up[top(points.index[i])] = top(points.index[i + k]);
const lumps = new Map();
for (let i = 0; i < points.index.length; i += 3) { const t = top(points.index[i]); if (!lumps.has(t)) lumps.set(t, []); lumps.get(t).push(...points.index.slice(i, i + 3)); }
const bulbs = [], keep = [];
let wires = 0, wirePop, wireColor;
for (const tris of lumps.values()) {
  const all = [...new Set(tris)].map((i) => points.at[i]), low = [0, 1, 2].map((d) => Math.min(...all.map((p) => p[d]))), high = [0, 1, 2].map((d) => Math.max(...all.map((p) => p[d])));
  const size = high.map((h, d) => h - low[d]), c = color[tris[0]], barn = near(low) && near(high) && low[1] > 2.3;
  if (barn && Math.max(...size) < 0.2 && c[0] > 0.9 && c[2] > 0.6) bulbs.push(low.map((l, d) => (l + high[d]) / 2));
  else if (barn && size.filter((s) => s < 0.13).length >= 1 && Math.max(...c) < 0.45 && tris.length >= 150 && Math.max(...size) > 1) { wires++; wirePop = points.get("_POP")[tris[0]]; wireColor = c; }
  else keep.push(...tris);
}
console.log(bulbs.length, "bulbs and", wires, "wires,", (points.index.length - keep.length) / 3, "triangles");
if (bulbs.length !== 39 || wires !== 6) throw new Error("these are not the bulbs it knows");
const strings = [bulbs.filter((b) => b[2] < -1 && b[0] < 2.8), bulbs.filter((b) => b[2] > 1 && b[0] < 2.8)].map((s) => s.sort((a, b) => a[0] - b[0]));
strings.push(bulbs.filter((b) => b[0] > 2.8).sort((a, b) => a[2] - b[2])); // up one side of the front and down the other
strings.splice(0, 2); // the two inside are gone, wires and all
strings[0].forEach((b, i) => (b[3] = i % 4)); // Christmas colors along the front
bulbs.splice(0, bulbs.length, ...strings[0]);
const fresh = [];
for (const string of strings) string.slice(1).forEach((b, i) => {
  const a = string[i], way = new Vector3().subVectors(new Vector3(...b), new Vector3(...a)).normalize(), out = new Vector3().crossVectors(way, new Vector3(0, 1, 0)).normalize(), high = new Vector3().crossVectors(out, way);
  const ring = (p) => [0, 1, 2].map((k) => { const t = (k * Math.PI * 2) / 3 + Math.PI / 2; return [0, 1, 2].map((d) => p[d] + 0.011 * (Math.cos(t) * out.getComponent(d) + Math.sin(t) * high.getComponent(d)) + (d === 1 ? 0.03 : 0)); });
  const first = points.at.length + fresh.length;
  fresh.push(...ring(a), ...ring(b));
  for (const k of [0, 1, 2]) { const n = (k + 1) % 3; keep.push(first + k, first + 3 + k, first + n, first + n, first + 3 + k, first + 3 + n); }
});
/** Only these triangles, some of them with points of their own, and only the points still in use. */
function redo({ prim, get, back }, keep, fresh = [], pop, paint) {
  const used = [...new Set(keep)].sort((x, y) => x - y), now = new Map(used.map((i, k) => [i, k]));
  for (const name of prim.listSemantics()) {
    const a = prim.getAttribute(name), size = a.getElementSize(), own = get(name), array = new Float32Array(used.length * size);
    own.push(...fresh.map((p) => (name === "POSITION" ? back(p) : name === "_POP" ? pop : paint)));
    used.forEach((i, k) => array.set(own[i].slice(0, size), k * size));
    a.setArray(array).setNormalized(false);
  }
  prim.getIndices().setArray(new Uint32Array(keep.map((i) => now.get(i))));
}
redo(points, keep, fresh, wirePop, wireColor);
for (const node of farm.getRoot().listNodes()) if (/^Barn door/.test(node.getName())) { node.getMesh().dispose(); node.dispose(); }
delete data.doors;

// ---------------------------------------------------------------- faces nobody can see
{
  const boards = open("Farm boards"), ground = open("Farm ground"), spots = [];
  for (const { at, index } of [boards, ground]) for (const i of index) spots.push(...at[i]);
  const shape = new BufferGeometry().setAttribute("position", new BufferAttribute(new Float32Array(spots), 3)).setIndex([...Array(spots.length / 3).keys()]);
  const all = new MeshBVH(shape, { indirect: true }), ray = new Ray(), a = new Vector3(), b = new Vector3(), c = new Vector3(), n = new Vector3(), way = new Vector3();
  const stay = [];
  for (let i = 0; i < boards.index.length; i += 3) {
    const tri = boards.index.slice(i, i + 3), p = tri.map((k) => boards.at[k]);
    if (p.every((q) => loft(q)) || (p.every((q) => frame(q)) && p.some((q) => q[0] > 2.85 || q[0] < 2.799))) continue;
    let seen = !p.every(near);
    if (!seen) {
      a.set(...p[0]); b.set(...p[1]); c.set(...p[2]);
      n.crossVectors(c.clone().sub(a), b.clone().sub(a)) /* mirrored */.normalize();
      const low = n.y < -0.9 && Math.max(a.y, b.y, c.y) < 0.06; // the underside of what stands on the floor
      for (let k = 0; k < 400 && !seen && !low; k++) {
        let q = Math.random(), r = Math.random();
        if (q + r > 1) { q = 1 - q; r = 1 - r; }
        ray.origin.copy(a).multiplyScalar(1 - q - r).addScaledVector(b, q).addScaledVector(c, r).addScaledVector(n, 0.004);
        ray.direction.copy(way.randomDirection());
        if (way.dot(n) < 0) ray.direction.negate();
        seen = !all.raycastFirst(ray, DoubleSide, 0, 0.35);
      }
    }
    if (seen) stay.push(...tri);
  }
  console.log("boards:", boards.index.length / 3, "triangles, now", stay.length / 3);
  redo(boards, stay);
}
data.bulbs = bulbs.map(([u, y, v, kind]) => [...[bx + u * cos - v * sin, y, bz - (u * sin + v * cos)].map((n) => +n.toFixed(3)), kind]);

// ---------------------------------------------------------------- what the light lands on
const parts = await Promise.all(["Farm boards", "Farm ground"].map(async (name) => {
  const { prim, at, get, index } = open(name), picture = prim.getMaterial().getBaseColorTexture();
  const { data: old, info } = await sharp(picture.getImage()).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  return { name, at, index, uv: get("TEXCOORD_0"), picture, old, w: info.width, h: info.height, texels: [], map: new Int32Array(info.width * info.height).fill(-1) };
}));
const LIGHT = Array.from({ length: 256 }, (_, i) => (i / 255 <= 0.04045 ? i / 255 / 12.92 : ((i / 255 + 0.055) / 1.055) ** 2.4));
const corners = [], owner = [];
const A = new Vector3(), B = new Vector3(), C = new Vector3();
for (const part of parts) {
  for (let i = 0; i < part.index.length; i += 3) {
    const tri = part.index.slice(i, i + 3), p = tri.map((k) => part.at[k]);
    if (part.name === "Farm boards" ? !p.every(near) : !p.some((q) => Math.abs(q[0]) < 6 && Math.abs(q[2]) < 6)) continue;
    corners.push(...p.flat());
    owner.push([part, tri]);
    const normal = new Vector3().crossVectors(C.set(...p[2]).sub(A.set(...p[0])), B.set(...p[1]).sub(A)) /* across is mirrored, so the other way round */.normalize().toArray();
    const [a, b, c] = tri.map((k) => [part.uv[k][0] * part.w - 0.5, part.uv[k][1] * part.h - 0.5]);
    const area = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
    if (Math.abs(area) < 1e-6) continue;
    // Every dot of the picture on this triangle, and a little past its edge, so no dark line is left at the seams.
    const reach = 1.5, X = [a[0], b[0], c[0]], Y = [a[1], b[1], c[1]];
    for (let y = Math.max(0, Math.floor(Math.min(...Y) - reach)); y <= Math.min(part.h - 1, Math.ceil(Math.max(...Y) + reach)); y++)
      for (let x = Math.max(0, Math.floor(Math.min(...X) - reach)); x <= Math.min(part.w - 1, Math.ceil(Math.max(...X) + reach)); x++) {
        let q = ((x - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (y - a[1])) / area, r = ((b[0] - a[0]) * (y - a[1]) - (x - a[0]) * (b[1] - a[1])) / area;
        const inside = q > -1e-4 && r > -1e-4 && q + r < 1.0001;
        if (!inside) {
          q = Math.max(0, q); r = Math.max(0, r);
          const s = Math.max(1, q + r); q /= s; r /= s;
          if (Math.hypot(a[0] + q * (b[0] - a[0]) + r * (c[0] - a[0]) - x, a[1] + q * (b[1] - a[1]) + r * (c[1] - a[1]) - y) > reach) continue;
        }
        const k = y * part.w + x, had = part.map[k];
        if (had >= 0 && (part.texels[had].inside || !inside)) continue;
        const at = [0, 1, 2].map((d) => p[0][d] + q * (p[1][d] - p[0][d]) + r * (p[2][d] - p[0][d]));
        if (part.name === "Farm ground" && !(Math.abs(at[0]) < 2.84 && Math.abs(at[2]) < 3.44)) continue;
        const texel = { k, x, y, at, normal, inside, paint: [0, 1, 2].map((d) => LIGHT[part.old[k * 3 + d]]), lamp: [0, 0, 0], sky: 0, off: [0, 0, 0] };
        if (had >= 0) part.texels[had] = texel; else part.map[k] = part.texels.push(texel) - 1;
      }
  }
}
// The loft door has left its shade on the wall, well past its own edges. So that whole panel, seam to seam and from the doorway's
// beam to the roof, gets one even red: the middle one of the clean strips at both sides.
{
  const wall = parts[0].texels.filter((t) => t.normal[0] > 0.9 && t.at[0] > 2.79 && t.at[0] < 2.82 && t.at[1] > 2.94 && Math.abs(t.at[2]) < 1.2);
  const clean = wall.filter((t) => Math.abs(t.at[2]) > 0.95 && Math.abs(t.at[2]) < 1.12 && t.at[1] > 3.45 && t.at[1] < 4.05);
  const red = [0, 1, 2].map((d) => clean.map((t) => t.paint[d]).sort((a, b) => a - b)[clean.length >> 1]);
  for (const t of wall) {
    const keep = Math.min(1, Math.max(0, (Math.abs(t.at[2]) - 1.1) / 0.1)); // the seams stay
    t.paint = t.paint.map((v, d) => v * keep + red[d] * (1 - keep));
  }
  console.log("panel:", wall.length, "dots, red from", clean.length, red.map((v) => v.toFixed(3)).join(" "));
}
for (const [y0, y1, v0, v1] of WHITE) {
  const at = (k) => [k & 1 ? 2.86 : 2.804, k & 2 ? y1 : y0, k & 4 ? v1 : v0];
  for (const [a, b, c, d] of [[1, 3, 7, 5], [0, 1, 5, 4], [2, 3, 7, 6], [0, 1, 3, 2], [4, 5, 7, 6]]) for (const tri of [[a, b, c], [a, c, d]]) { corners.push(...tri.flatMap(at)); owner.push(null); }
}
const solid = new BufferGeometry().setAttribute("position", new BufferAttribute(new Float32Array(corners), 3));
solid.setIndex([...Array(corners.length / 3).keys()]);
const world = new MeshBVH(solid, { indirect: true });
const ray = new Ray();
const hit = (from, way, far) => { ray.origin.set(...from); ray.direction.set(...way); return world.raycastFirst(ray, DoubleSide, 0, far); };

// First the bulbs straight on, with their shadows.
console.time("light");
for (const part of parts) for (const t of part.texels) {
  if ((t.x + t.y) % 2) continue; // every other dot: the rest is filled in when it is smoothed
  t.seen = true;
  t.from = t.at.map((v, d) => v + t.normal[d] * 0.012);
  for (const b of bulbs) {
    const way = t.from.map((v, d) => b[d] - v), far = Math.hypot(...way);
    if (far > 6) continue;
    const slope = way.reduce((s, v, d) => s + v * t.normal[d], 0) / far;
    if (slope <= 0 || hit(t.from, way.map((v) => v / far), far - 0.09)) continue;
    KINDS[b[3]].forEach((c, d) => (t.lamp[d] += (0.66 * c * slope) / (far * far + 0.35)));
  }
}
// Then what comes back off the walls, and how much of the sky each spot sees.
let seed = 1857;
const some = () => ((seed = (seed * 48271) % 2147483647) / 2147483647);
const mix = new Vector3();
for (const part of parts) for (const t of part.texels) {
  if (!t.seen) continue;
  const n = t.normal, side = Math.abs(n[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
  A.set(...n); B.set(...side).cross(A).normalize(); C.crossVectors(A, B);
  for (let i = 0; i < RAYS; i++) {
    const r = Math.sqrt((i + some()) / RAYS), turn = some() * Math.PI * 2;
    mix.set(0, 0, 0).addScaledVector(B, r * Math.cos(turn)).addScaledVector(C, r * Math.sin(turn)).addScaledVector(A, Math.sqrt(1 - r * r));
    const h = hit(t.from, mix.toArray(), 14);
    if (!h) { t.sky += (mix.y > -0.05 ? 1 : 0.6) / RAYS; continue; }
    if (!owner[h.faceIndex]) continue;
    const [p, tri] = owner[h.faceIndex], bary = barycentric(h.point, h.faceIndex);
    const x = Math.round(tri.reduce((s, k, j) => s + p.uv[k][0] * bary[j], 0) * p.w - 0.5), y = Math.round(tri.reduce((s, k, j) => s + p.uv[k][1] * bary[j], 0) * p.h - 0.5);
    const k = Math.min(p.h - 1, Math.max(0, y)) * p.w + Math.min(p.w - 1, Math.max(0, x)), own = p.texels[p.map[k]], there = own?.seen ? own : p.texels[p.map[k ^ 1]];
    if (there) there.lamp.forEach((v, d) => (t.off[d] += (v * (0.25 + 0.75 * there.paint[0])) / RAYS));
  }
}
function barycentric(point, face) {
  const at = (k) => new Vector3().fromArray(corners, (face * 3 + k) * 3), [a, b, c] = [at(0), at(1), at(2)];
  const v0 = b.sub(a), v1 = c.sub(a), v2 = point.clone().sub(a), d00 = v0.dot(v0), d01 = v0.dot(v1), d11 = v1.dot(v1), d20 = v2.dot(v0), d21 = v2.dot(v1), all = d00 * d11 - d01 * d01 || 1;
  const v = (d11 * d20 - d01 * d21) / all, w = (d00 * d21 - d01 * d20) / all;
  return [1 - v - w, v, w];
}
console.timeEnd("light");

// Smoothed with its neighbors on the same board, then painted over the day's light.
for (const part of parts) {
  const picture = Buffer.from(part.old), wide = part.name === "Farm boards" ? 5 : 2;
  let most = 0;
  for (const t of part.texels) {
    const off = [0, 0, 0], lamp = [0, 0, 0];
    let sky = 0, weight = 0, sharp = 0;
    for (let y = -wide; y <= wide; y++) for (let x = -wide; x <= wide; x++) {
      if (t.x + x < 0 || t.x + x >= part.w || t.y + y < 0 || t.y + y >= part.h) continue;
      const n = part.texels[part.map[t.k + y * part.w + x]];
      if (!n || n.normal[0] * t.normal[0] + n.normal[1] * t.normal[1] + n.normal[2] * t.normal[2] < 0.95 || Math.hypot(n.at[0] - t.at[0], n.at[1] - t.at[1], n.at[2] - t.at[2]) > 0.3) continue;
      if (n.seen) { n.off.forEach((v, d) => (off[d] += v)); sky += n.sky; weight++; }
      if (n.seen && Math.abs(x) < 2 && Math.abs(y) < 2) { n.lamp.forEach((v, d) => (lamp[d] += v)); sharp++; }
    }
    if (weight) sky /= weight;
    const glow = lamp.map((v, d) => v / (sharp || 1) + (off[d] / (weight || 1)) * 2.2), day = DIM + (1 - DIM) * Math.min(1, sky / 0.4) ** 0.8;
    const [r, g, b] = t.paint, gray = 0.3 * r + 0.6 * g + 0.1 * b;
    [r, g, b].forEach((v, d) => {
      const out = v * day + (v * 0.8 + gray * 0.2 + 0.018) * glow[d], e = Math.min(1, out / (1 + Math.max(0, out - 0.7) * 0.5));
      most = Math.max(most, e);
      picture[t.k * 3 + d] = Math.round(255 * (e <= 0.0031308 ? e * 12.92 : 1.055 * e ** (1 / 2.4) - 0.055));
    });
  }
  const image = await sharp(picture, { raw: { width: part.w, height: part.h, channels: 3 } }).webp({ quality: 82, effort: 6, smartSubsample: true }).toBuffer();
  console.log(part.name, part.texels.length, "dots,", part.picture.getImage().length, "to", image.length, "bytes, brightest", most.toFixed(2));
  part.picture.setImage(image).setMimeType("image/webp");
}

await farm.transform(prune({ keepAttributes: true }), meshopt({ encoder: MeshoptEncoder, level: "high", quantizePosition: 16, quantizeGeneric: 8 }));
await io.write(file, farm);
writeFileSync(list, JSON.stringify(data));
console.log("farm.glb", statSync(file).size, "bytes");
