// One plain fence for the whole farm: two brown boards round the edge of the card, like the one round the far red barn
// (src/house.ts). Every other fence comes out, with its shadow in the ground's picture and its icicles. Where the field's
// fence had its gap, Naji hops a striped pipe on two wooden X's. Run it last, after snow.mjs:
//
//   node ringfence.mjs [../public]
//
// Start from a farm.glb with the old fences. The ring's own shadow is drawn by the page (RAILS in src/road.ts: the same
// numbers as here), and nothing in scene.json stops Naji at it: he can't go past the card's edge anyway.
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dequantize, meshopt, prune } from "@gltf-transform/functions";
import { MeshoptDecoder, MeshoptEncoder } from "meshoptimizer";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";

const to = process.argv[2] ?? "../public", file = join(to, "farm.glb"), list = join(to, "scene.json");
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder, "meshopt.encoder": MeshoptEncoder });
const farm = await io.read(file), scene = JSON.parse(readFileSync(list, "utf8"));
const node = (name) => farm.getRoot().listNodes().find((n) => n.getName() === name);
if (!node("Farm boards")) throw new Error("The ring fence is in already.");
await farm.transform(dequantize({ pattern: /^POSITION$/ })); // or packing it again slides the parts that were packed before

const shape = (name) => {
  const n = node(name), prim = n.getMesh().listPrimitives()[0], m = n.getWorldMatrix(), P = prim.getAttribute("POSITION");
  return { n, prim, m, idx: [...prim.getIndices().getArray()], at: Array.from({ length: P.getCount() }, (_, i) => P.getElement(i, []).map((v, k) => v * m[k * 5] + m[12 + k])) };
};
const threes = (idx) => Array.from({ length: idx.length / 3 }, (_, i) => idx.slice(i * 3, i * 3 + 3));

// ---------------------------------------------------------------- how high the snow is
const ground = shape("Farm ground"), field = shape("Farm snow field");
const land = [ground, field].map(({ idx, at }) => threes(idx).map((t) => t.map((i) => at[i])));
const heightAt = (x, z) => {
  let top = -Infinity;
  for (const tris of land) for (const [a, b, c] of tris) {
    const d = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2]);
    if (Math.abs(d) < 1e-9) continue;
    const u = ((b[2] - c[2]) * (x - c[0]) + (c[0] - b[0]) * (z - c[2])) / d, v = ((c[2] - a[2]) * (x - c[0]) + (a[0] - c[0]) * (z - c[2])) / d;
    if (u >= -1e-6 && v >= -1e-6 && u + v <= 1 + 1e-6) top = Math.max(top, u * a[1] + v * b[1] + (1 - u - v) * c[1]);
  }
  if (top === -Infinity) throw new Error(`No ground at ${x}, ${z}`);
  return top;
};

// ---------------------------------------------------------------- the old fences go
const HENS_FENCE = 0.561; // when it popped up (yard.mjs), which tells it from the hen house
const boards = shape("Farm boards"), yard = shape("Farm hen yard"), when = yard.prim.getAttribute("_POP");
const isFence = (t) => Math.abs(when.getElement(t[0], [])[1] - HENS_FENCE) < 0.01;
const old = [...threes(boards.idx).map((t) => t.map((i) => boards.at[i])), ...threes(yard.idx).filter(isFence).map((t) => t.map((i) => yard.at[i]))];
yard.prim.getIndices().setArray(Uint16Array.from(threes(yard.idx).filter((t) => !isFence(t)).flat()));
boards.n.dispose();
console.log("old fences:", old.length, "triangles out");

// ---------------------------------------------------------------- the new wood
/** The sun is in its colors already: it comes from -x and +z. */
const linear = (hex) => [1, 3, 5].map((i) => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
const POST = linear("#6a5140"), RAIL = linear("#7a5f4b"), WHITE = linear("#f2efe6"), RED = linear("#c8202c"), WOOD = linear("#b3a273"), DARK = linear("#4a4a4c");
const SUN = [-0.453, 0.665, 0.593].map((v) => v / Math.hypot(0.453, 0.665, 0.593));
const pos = [], color = [], pop = [], tris = [];
const LOW = -1, SPAN = 8; // heights in a byte, as in slim.mjs and src/pop.ts
let foot = 0, turn = 0; // where the piece being made stands, and when it pops up
/** Four corners, counterclockwise from outside. */
const quad = (p, paint) => {
  const [u, v] = [1, 3].map((k) => p[k].map((c, i) => c - p[0][i])), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const light = 0.74 + 0.62 * Math.max(0, n.reduce((s, c, i) => s + c * SUN[i], 0) / Math.hypot(...n)), base = pos.length;
  for (const c of p) {
    pos.push(c);
    color.push(paint.map((q) => Math.min(1, q * light)));
    pop.push([(foot - LOW) / SPAN, turn]);
  }
  tris.push(base, base + 1, base + 2, base, base + 2, base + 3);
};

/** The ring: how far out it stands (the card's board ends at x ±17.5 and z -15.8 and 7.8), its posts and its boards. */
const X = 17.2, BACK = -15.5, FRONT = 7.5, TALL = 1.16, BOARDS = [[0.42, 0.57], [0.87, 1.02]], APART = 3.4;
const corners = [[-X, FRONT], [X, FRONT], [X, BACK], [-X, BACK]];
let posts = 0, spans = 0;
corners.forEach(([x0, z0], i) => {
  const [x1, z1] = corners[(i + 1) % 4], long = Math.hypot(x1 - x0, z1 - z0), n = Math.round(long / APART), way = [(x1 - x0) / long, (z1 - z0) / long];
  const at = Array.from({ length: n + 1 }, (_, k) => { const x = x0 + (x1 - x0) * (k / n), z = z0 + (z1 - z0) * (k / n); return [x, heightAt(x, z), z]; });
  turn = 0.56;
  for (const [x, y, z] of at.slice(0, -1)) {
    const h = 0.08, c = [[-h, h], [h, h], [h, -h], [-h, -h]];
    foot = y;
    c.forEach(([a, b], k) => { const [d, e] = c[(k + 1) % 4]; quad([[x + a, y - 0.12, z + b], [x + d, y - 0.12, z + e], [x + d, y + TALL, z + e], [x + a, y + TALL, z + b]], POST); });
    quad(c.map(([a, b]) => [x + a, y + TALL, z + b]), POST);
    posts++;
  }
  // One board goes on past the posts for as long as the snow is even under it.
  for (let a = 0, b; a < n; a = b) {
    b = a + 1;
    while (b < n && at.slice(a + 1, b + 1).every((p, k) => Math.abs(p[1] - (at[a][1] + ((at[b + 1][1] - at[a][1]) * (k + 1)) / (b + 1 - a))) < 0.02)) b++;
    const [p, q] = [at[a], at[b]], side = [way[1] * -0.035, way[0] * 0.035]; // to its left, seen along it: outward
    foot = Math.min(p[1], q[1]);
    for (const [lo, hi] of BOARDS) {
      const c = (e, s, y) => [e[0] + side[0] * s, e[1] + y, e[2] + side[1] * s];
      quad([c(p, 1, lo), c(q, 1, lo), c(q, 1, hi), c(p, 1, hi)], RAIL);
      quad([c(q, -1, lo), c(p, -1, lo), c(p, -1, hi), c(q, -1, hi)], RAIL);
      quad([c(p, 1, hi), c(q, 1, hi), c(q, -1, hi), c(p, -1, hi)], RAIL);
    }
    spans++;
  }
});
const ring = tris.length / 3;

/** The jump, where the field's fence had its gap: a white pipe with a red stripe round it and icicles under it, resting in two X's. */
const [g1, g2] = scene.spots.gapPosts, MID = (g1[0] + g2[0]) / 2, Z = g1[2], HALF = 1.38, ENDS = 1.2, CROSS = 0.24, REST = 0.43, LEAN = 0.84, TOP = 0.66;
const rods = []; // for its shadow: from, to, how thick
turn = 0.62;
{
  const y = heightAt(MID, Z), t = 0.055, r = 0.062;
  foot = y;
  for (const s of [-1, 1]) for (const lean of [-1, 1]) {
    // Two timbers side by side, bolted where they cross.
    const x = MID + s * ENDS + lean * t, p = (h, k) => [y + h, Z + lean * (h - CROSS) * LEAN + (k * t) / Math.cos(Math.atan(LEAN))];
    const [a, b, c, d] = [p(-0.05, 1), p(-0.05, -1), p(TOP, -1), p(TOP, 1)], P = (e, [h, z]) => [x + e * t, h, z];
    quad([P(1, a), P(1, b), P(1, c), P(1, d)], WOOD);
    quad([P(-1, b), P(-1, a), P(-1, d), P(-1, c)], WOOD);
    quad([P(-1, a), P(1, a), P(1, d), P(-1, d)], WOOD);
    quad([P(1, b), P(-1, b), P(-1, c), P(1, c)], WOOD);
    quad([P(-1, d), P(1, d), P(1, c), P(-1, c)], WOOD);
    rods.push([P(0, p(0, 0)), P(0, p(TOP, 0)), t * 1.1]);
  }
  // A round PVC pipe with a red stripe wound round it. Each length of paint is its own piece, so no color lies on another.
  const AROUND = 12, TURNS = 6, WIDE = 0.3, step = (HALF * 2) / TURNS; // WIDE: how much of it is red
  const out = (s) => { const a = (s / AROUND) * Math.PI * 2; return [0, Math.cos(a), Math.sin(a)]; };
  const on = (x, s, far = r) => { const n = out(s); return { p: [MID + x, y + REST + n[1] * far, Z + n[2] * far], n }; };
  /** Shaded round, not flat: each point has the light of its own side. */
  const round = (points, paint) => {
    const base = pos.length;
    for (const { p, n } of points) {
      const light = 0.74 + 0.62 * Math.max(0, n.reduce((sum, c, i) => sum + c * SUN[i], 0));
      pos.push(p);
      color.push(paint.map((q) => Math.min(1, q * light)));
      pop.push([(foot - LOW) / SPAN, turn]);
    }
    for (let k = 2; k < points.length; k++) tris.push(base, base + k - 1, base + k);
  };
  const inside = (x) => Math.min(HALF, Math.max(-HALF, x));
  for (let s = 0; s < AROUND; s++) for (let k = -1; k < TURNS; k++) for (const [from, to, paint] of [[0, WIDE, RED], [WIDE, 1, WHITE]]) {
    const x = (part, side) => inside(-HALF + step * (k + part + side / AROUND));
    const [a, b, c, d] = [x(from, s), x(to, s), x(to, s + 1), x(from, s + 1)];
    if (b - a < 1e-6 && c - d < 1e-6) continue; // past the end of the pipe
    round([on(a, s), on(d, s + 1), on(c, s + 1), on(b, s)], paint);
  }
  // Its ends are open: a white rim, and dark inside.
  for (const e of [-1, 1]) {
    const flat = (s, far) => ({ ...on(e * HALF, -e * s, far), n: [e, 0, 0] }), all = Array.from({ length: AROUND }, (_, s) => s);
    for (const s of all) round([flat(s, r), flat(s, r * 0.78), flat(s + 1, r * 0.78), flat(s + 1, r)], WHITE);
    round(all.map((s) => flat(s, r * 0.78)).reverse(), DARK);
  }
  rods.push([[MID - HALF, y + REST, Z], [MID + HALF, y + REST, Z], r * 1.1]);
}
for (let k = ring * 3; k < tris.length; k += 3) { // the pipe's sides must face out, or you look into it
  const [a, b, c] = [0, 1, 2].map((q) => pos[tris[k + q]]), u = b.map((v, i) => v - a[i]), v = c.map((w, i) => w - a[i]);
  const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], my = heightAt(MID, Z) + REST;
  const mid = [0, 1, 2].map((i) => (a[i] + b[i] + c[i]) / 3), far = Math.hypot(mid[1] - my, mid[2] - Z), end = Math.abs(mid[0] - MID) > HALF - 1e-6;
  if (far < 0.0625 && (end ? n[0] * (mid[0] - MID) : n[1] * (mid[1] - my) + n[2] * (mid[2] - Z)) < 0) throw new Error("A side of the pipe faces in.");
}
console.log("ring fence:", posts, "posts,", spans, "lengths of two boards,", ring, "triangles; jump:", tris.length / 3 - ring);

{ // Into the piece with the trees, so there is no extra draw.
  const { prim, m, idx } = shape("Farm points"), buffer = farm.getRoot().listBuffers()[0], first = prim.getAttribute("POSITION").getCount();
  const add = (name, more, each) => {
    const a = prim.getAttribute(name), old = a.getArray(), out = new old.constructor(old.length + more.length * each);
    out.set(old);
    more.forEach((v, i) => v.forEach((q, k) => (out[old.length + i * each + k] = a.getNormalized() ? Math.round(q * (old instanceof Uint16Array ? 65535 : 255)) : q)));
    prim.setAttribute(name, farm.createAccessor().setType(a.getType()).setArray(out).setNormalized(a.getNormalized()).setBuffer(buffer));
  };
  add("POSITION", pos.map((p) => p.map((v, k) => (v - m[12 + k]) / m[k * 5])), 3);
  const paints = prim.getAttribute("COLOR_0").getElementSize();
  add("COLOR_0", color.map((c) => (paints === 4 ? [...c, 1] : c)), paints);
  add("_POP", pop, 2);
  prim.getIndices().setArray(Uint16Array.from([...idx, ...tris.map((i) => i + first)]));
}

// ---------------------------------------------------------------- the ground's picture
{
  const picture = farm.getRoot().listTextures().find((t) => t.getName() === "farm-ground"), [w, h] = picture.getSize(), U = ground.prim.getAttribute("TEXCOORD_0");
  const px = await sharp(Buffer.from(picture.getImage())).removeAlpha().raw().toBuffer(), out = Float32Array.from(px);
  const fit = (k, c, size) => { // meters and dots, by the ground's own points
    let lo = [Infinity, 0], hi = [-Infinity, 0];
    ground.at.forEach((p, i) => { const u = U.getElement(i, [])[k] * size; if (p[c] < lo[0]) lo = [p[c], u]; if (p[c] > hi[0]) hi = [p[c], u]; });
    const k1 = (hi[1] - lo[1]) / (hi[0] - lo[0]);
    return { dot: (p) => lo[1] + (p - lo[0]) * k1, meter: (d) => lo[0] + (d - lo[1]) / k1 };
  };
  const FX = fit(0, 0, w), FZ = fit(1, 2, h);
  /** Where the sun throws a point of a fence onto the snow. */
  const thrown = ([x, y, z]) => {
    let a = x, b = z;
    for (let k = 0; k < 4; k++) { let g; try { g = heightAt(a, b); } catch { g = 0; } const up = Math.max(0, y - g) / SUN[1]; a = x - SUN[0] * up; b = z - SUN[2] * up; }
    return [FX.dot(a), FZ.dot(b)];
  };
  // Where the old fences and their shadows lie: filled in smoothly from what is round them. A little wider on snow than by the grass and the road.
  const dark = new Uint8Array(w * h);
  const fill = ([a, b, c]) => {
    const steps = Math.ceil(Math.max(Math.hypot(a[0] - b[0], a[1] - b[1]), Math.hypot(b[0] - c[0], b[1] - c[1]), Math.hypot(a[0] - c[0], a[1] - c[1])) * 1.5) + 1;
    for (let i = 0; i <= steps; i++) for (let j = 0; j <= steps - i; j++) {
      const u = i / steps, v = j / steps, x = Math.floor(a[0] * u + b[0] * v + c[0] * (1 - u - v)), y = Math.floor(a[1] * u + b[1] * v + c[1] * (1 - u - v));
      if (x >= 0 && y >= 0 && x < w && y < h) dark[y * w + x] = 1;
    }
  };
  for (const t of old) { fill(t.map(thrown)); fill(t.map(([x, , z]) => [FX.dot(x), FZ.dot(z)])); }
  const plain = (i) => { const [r, g, b] = [px[i * 3], px[i * 3 + 1], px[i * 3 + 2]]; return b >= r - 4 && b >= g - 6; };
  const hole = [], isHole = new Uint8Array(w * h);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x, reach = plain(i) ? 5 : 3;
    let near = false;
    for (let b = -reach; b <= reach && !near; b++) for (let a = -reach; a <= reach && !near; a++) near = a * a + b * b <= reach * reach && x + a >= 0 && x + a < w && y + b >= 0 && y + b < h && dark[(y + b) * w + x + a] === 1;
    if (near) { hole.push(i); isHole[i] = 1; }
  }
  for (let round = 0; round < 900; round++) for (const i of hole) for (let k = 0; k < 3; k++) {
    const at = i * 3 + k, now = (out[at - 3] + out[at + 3] + out[at - w * 3] + out[at + w * 3]) / 4;
    out[at] += (now - out[at]) * (round < 890 ? 1.8 : 1);
  }
  // The jump's own shade, soft at its edges.
  const suns = Array.from({ length: 24 }, (_, k) => { const a = k * 2.4, r = 0.035 * Math.sqrt(k / 24), v = [SUN[0] + r * Math.cos(a), SUN[1], SUN[2] + r * Math.sin(a)], l = Math.hypot(...v); return v.map((q) => q / l); });
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const hit = (o, v, [p, q, r]) => { // how near the ray comes to the rod
    const d = q.map((c, i) => c - p[i]), e = o.map((c, i) => c - p[i]), dd = dot(d, d), dv = dot(d, v), de = dot(d, e), ve = dot(v, e);
    const s = Math.min(1, Math.max(0, (de - dv * ve) / (dd - dv * dv))), t = Math.max(0, s * dv - ve);
    return Math.hypot(...e.map((c, i) => c + v[i] * t - d[i] * s)) < r;
  };
  for (let y = Math.floor(FZ.dot(Z - 1.4)); y < FZ.dot(Z + 0.7); y++) for (let x = Math.floor(FX.dot(MID - 1.9)); x < FX.dot(MID + 2.2); x++) {
    const a = FX.meter(x + 0.5), b = FZ.meter(y + 0.5), o = [a, heightAt(a, b), b], sun = suns.filter((v) => !rods.some((rod) => hit(o, v, rod))).length / suns.length;
    [0.76, 0.81, 0.86].forEach((shade, k) => (out[(y * w + x) * 3 + k] *= shade + (1 - shade) * sun));
  }
  picture.setImage(await sharp(Buffer.from(out.map((v) => Math.min(255, Math.max(0, Math.round(v))))), { raw: { width: w, height: h, channels: 3 } }).webp({ quality: 86, effort: 6 }).toBuffer());
  console.log("ground: painted over", hole.length, "dots");
}

// ---------------------------------------------------------------- what he can bump into: the two X's
const r = (v) => Number(v.toFixed(3)), [hx, hz] = scene.hens.house, [bx, , bz] = scene.spots.barn;
scene.solid.circles = [...scene.solid.circles.filter((c) => c[2] > 0.07), ...[-1, 1].map((s) => [r(MID + s * ENDS), Z, 0.22])];
delete scene.solid.rails;
delete scene.hens.gate;
delete scene.spots.gatePosts;
delete scene.spots.gapPosts;
delete scene.spots.bottomRail;
scene.spots.jump = [r(MID), REST, Z];
scene.icicles = scene.icicles.filter(([x, y, z]) => Math.hypot(x - hx, z - hz) < 1.5 || (Math.hypot(x - bx, z - bz) < 5.6 && y > 1.9));
// And a row of them under the striped rail, clear of its X's: long and short, never evenly.
const under = heightAt(MID, Z) + REST - 0.06, odd = (k) => { const v = Math.sin(k * 127.1) * 43758.5453; return v - Math.floor(v); };
for (let k = 0; k < 22; k++) {
  const long = 0.05 + 0.17 * odd(k + 1) ** 1.6;
  scene.icicles.push([MID - 1.05 + (k + 0.15 + 0.7 * odd(k + 40)) * (2.1 / 22), under, Z + 0.03 * (odd(k + 80) * 2 - 1), long, 0.011 + 0.05 * long].map((v) => Number(v.toFixed(3))));
}
console.log("icicles:", scene.icicles.length);

await farm.transform(prune({ keepAttributes: true }), meshopt({ encoder: MeshoptEncoder, level: "high", quantizePosition: 16, quantizeGeneric: 8 }));
await io.write(file, farm);
writeFileSync(list, JSON.stringify(scene));
