// Makes the barn a foot wider and turns it to sit squarer in its corner of the card. The side with the stalls, toward the
// bottom of the card, moves out a foot, and the stalls with it, so the aisle and the doorway are a foot wider. Everything
// that is baked goes along: the walls, the painted ground, the start of his road and the fences that end at the barn.
// Run it last, once, on fresh copies:
//
//   node barn.mjs [../public]
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dequantize, meshopt } from "@gltf-transform/functions";
import { MeshoptDecoder, MeshoptEncoder } from "meshoptimizer";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";

const FOOT = 0.305, TURNED = -17 * (Math.PI / 180); // it was -25 degrees
const SIZE = [5.6, 6.6, 1.1]; // before: along the aisle, across, and half the aisle

const to = process.argv[2] ?? "../public", file = join(to, "farm.glb"), list = join(to, "scene.json");
const scene = JSON.parse(readFileSync(list, "utf8"));
if (scene.spots.barnSize[1] > SIZE[1]) throw new Error("The barn is wider already.");
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder, "meshopt.encoder": MeshoptEncoder });
const farm = await io.read(file);
await farm.transform(dequantize({ pattern: /^POSITION$/ }));
const node = (name) => farm.getRoot().listNodes().find((n) => n.getName() === name);
const smooth = (t) => { const c = Math.min(1, Math.max(0, t)); return c * c * (3 - 2 * c); };
const round = (v) => Math.round(v * 1000) / 1000;

// ---------------------------------------------------------------- his road: the same bend out of the barn, only gentler
const [bx, , bz] = scene.spots.barn, old = scene.spots.barnAisle, cos = Math.cos(old), sin = Math.sin(old);
const road = scene.road.points.map((p) => [...p]), STEP = scene.road.step, share = TURNED / old;
const END = Math.round(7.5 / STEP); // from here on it is as it was
const path = road.map((p) => [...p]);
for (let i = END - 1; i >= 0; i--) {
  const dx = road[i + 1][0] - road[i][0], dz = road[i + 1][2] - road[i][2], long = Math.hypot(dx, dz), way = Math.atan2(dz, dx) * share;
  path[i] = [path[i + 1][0] - Math.cos(way) * long, road[i][1], path[i + 1][2] - Math.sin(way) * long];
}
const heading = (pts, i) => Math.atan2(pts[i + 1][2] - pts[Math.max(0, i - 1)][2], pts[i + 1][0] - pts[Math.max(0, i - 1)][0]);

// ---------------------------------------------------------------- where a spot goes
/** Along the aisle and across it (u, v), as the barn stood. The stalls are at v below zero. */
const own = (x, z) => [(x - bx) * cos - (z - bz) * sin, -(x - bx) * sin - (z - bz) * cos];
const world = (u, v) => [bx + u * cos - v * sin, bz - (u * sin + v * cos)];
const wider = (v) => v - FOOT * Math.min(1, Math.max(0, -v));
const IN = 30, by = -(TURNED - old), tc = Math.cos(by), ts = Math.sin(by); // the turn, round where he stands in the aisle
const turned = (x, z) => { const a = x - road[IN][0], b = z - road[IN][2]; return [path[IN][0] + a * tc - b * ts, path[IN][2] + a * ts + b * tc]; };
const asBarn = (u, v) => turned(...world(u, v));
const barn = (x, z) => { const [u, v] = own(x, z); return asBarn(u, wider(v)); };
/** The road's own stretch, by the nearest point of it. */
const asRoad = (x, z) => {
  let i = 0, far = Infinity;
  for (let k = 25; k <= END + 5; k++) { const d = Math.hypot(road[k][0] - x, road[k][2] - z); if (d < far) [i, far] = [k, d]; }
  const a = heading(path, i) - heading(road, i), dx = x - road[i][0], dz = z - road[i][2];
  return { far, to: [path[i][0] + dx * Math.cos(a) - dz * Math.sin(a), path[i][2] + dx * Math.sin(a) + dz * Math.cos(a)] };
};
/** Anywhere on the ground: with the barn close by it, with the road on the road, and not at all two meters away. */
const move = (x, z) => {
  const [u, v] = own(x, z), out = Math.hypot(Math.max(0, Math.abs(u) - 3.1), Math.max(0, Math.abs(v) - 3.7));
  const share = 1 - smooth((out - 0.15) / 2.1);
  const [ax, az] = barn(x, z), spot = [x + (ax - x) * share, z + (az - z) * share];
  if (u < 2.8) return spot;
  const on = asRoad(x, z), k = (1 - smooth((on.far - 0.9) / 1.3)) * smooth((u - 2.8) / 0.5);
  return [spot[0] + (on.to[0] - spot[0]) * k, spot[1] + (on.to[1] - spot[1]) * k];
};

// ---------------------------------------------------------------- the two fences that end at its corners
const ends = [];
for (const rail of scene.solid.rails) for (const [a, b] of [[0, 2], [2, 0]]) {
  const [u, v] = own(rail[a], rail[a + 1]);
  if (Math.abs(u) > 3.6 || Math.abs(v) > 3.9) continue;
  const [x, z] = barn(rail[a], rail[a + 1]);
  ends.push({ from: [rail[a], rail[a + 1]], by: [x - rail[a], z - rail[a + 1]], to: [rail[b], rail[b + 1]] });
  rail[a] = round(x);
  rail[a + 1] = round(z);
}
console.log("fences that end at the barn:", ends.length);
/** A spot on one of them: its barn end goes with the barn, its other end stays. */
const fence = (x, z) => {
  for (const { from, by: d, to: t } of ends) {
    const ex = t[0] - from[0], ez = t[1] - from[1], k = ((x - from[0]) * ex + (z - from[1]) * ez) / (ex * ex + ez * ez);
    if (k > -0.15 && k < 1 && Math.hypot(x - from[0] - ex * k, z - from[1] - ez * k) < 0.25) { const s = 1 - Math.max(0, k); return [x + d[0] * s, z + d[1] * s]; }
  }
  return null;
};

// ---------------------------------------------------------------- the farm's parts
// The back wall inside is a few big triangles, and what is painted on it by the stalls' post (its shade) has to move with
// the post. So below the beam that wall is cut where the stretching starts and stops.
{
  const part = node("Farm boards"), prim = part.getMesh().listPrimitives()[0], m = part.getWorldMatrix(), names = prim.listSemantics();
  const from = prim.getIndices().getArray(), get = (i) => names.map((n) => prim.getAttribute(n).getElement(i, [])), P = names.indexOf("POSITION");
  const at = (c) => { const p = c[P], [u, v] = own(m[0] * p[0] + m[12], m[10] * p[2] + m[14]); return { u, v, y: m[5] * p[1] + m[13] }; };
  const mix = (a, b, t) => a.map((list, k) => list.map((x, j) => x + (b[k][j] - x) * t));
  /** Cuts a flat piece in two where `side` is zero. */
  const cut = (piece, side) => {
    const [low, high] = [[], []];
    piece.forEach((a, i) => {
      const b = piece[(i + 1) % piece.length], sa = side(at(a)), sb = side(at(b));
      if (sa <= 1e-6) low.push(a);
      if (sa >= -1e-6) high.push(a);
      if (sa * sb < -1e-9) { const c = mix(a, b, sa / (sa - sb)); low.push(c); high.push(c); }
    });
    return [low, high].filter((p) => p.length > 2);
  };
  const keep = [], pieces = [];
  for (let i = 0; i < from.length; i += 3) {
    const tri = [0, 1, 2].map((k) => get(from[i + k])), w = tri.map(at);
    if (!w.every((p) => p.u < -2.6 && Math.abs(p.u - w[0].u) < 0.02) || Math.min(...w.map((p) => p.v)) > -1.01 || Math.max(...w.map((p) => p.v)) < -1.01) { keep.push(...from.slice(i, i + 3)); continue; }
    const [below, above] = w.every((p) => p.y <= 3) ? [[tri], []] : w.every((p) => p.y >= 3) ? [[], [tri]] : cut(tri, (p) => p.y - 3).map((p) => [p]);
    pieces.push(...above, ...below.flatMap((p) => cut(p, (q) => q.v + 1)).flatMap((p) => cut(p, (q) => q.v)));
  }
  const old = prim.getAttribute("POSITION").getCount();
  let next = old;
  const fresh = [];
  for (const p of pieces) { for (let k = 1; k < p.length - 1; k++) keep.push(next, next + k, next + k + 1); fresh.push(...p); next += p.length; }
  names.forEach((n, k) => {
    const a = prim.getAttribute(n), list = a.getArray(), size = a.getElementSize(), all = new list.constructor(next * size);
    all.set(list);
    a.setArray(all);
    fresh.forEach((c, i) => a.setElement(old + i, c[k]));
  });
  prim.getIndices().setArray(Uint32Array.from(keep));
  console.log("back wall: cut into", pieces.length, "pieces");
}

const each = (part, change) => {
  const prim = part.getMesh().listPrimitives()[0], P = prim.getAttribute("POSITION"), m = part.getWorldMatrix(), idx = prim.getIndices().getArray();
  const at = Array.from({ length: P.getCount() }, (_, i) => P.getElement(i, []).map((v, k) => v * m[k * 5] + m[12 + k]));
  const next = change(at, idx, prim);
  next.forEach((p, i) => p && P.setElement(i, p.map((v, k) => (v - m[12 + k]) / m[k * 5])));
  return next.filter(Boolean).length;
};
for (const name of ["Farm boards", "Farm points"]) {
  console.log(name, "moved:", each(node(name), (at, idx, prim) => {
    const pop = prim.getAttribute("_POP"), up = at.map((_, i) => i), top = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
    for (let i = 0; i < idx.length; i += 3) { up[top(idx[i])] = top(idx[i + 1]); up[top(idx[i + 1])] = top(idx[i + 2]); }
    const low = new Map();
    at.forEach((p, i) => low.set(top(i), Math.min(low.get(top(i)) ?? 9, p[1])));
    return at.map(([x, y, z], i) => {
      const [u, v] = own(x, z);
      if (Math.abs(pop.getElement(i, [])[1] - 0.3) < 0.004 && Math.abs(u) < 3.9 && Math.abs(v) < 4.4) {
        // The little tower on the ridge stays as it is.
        const [nx, nz] = low.get(top(i)) > 4.9 && Math.abs(v) < 0.9 && Math.abs(u) < 0.9 ? asBarn(u, v) : barn(x, z);
        return [nx, y, nz];
      }
      const f = fence(x, z);
      return f && [f[0], y, f[1]];
    });
  }));
}
console.log("hen yard moved:", each(node("Farm hen yard"), (at) => at.map(([x, y, z]) => { const f = fence(x, z); return f && [f[0], y, f[1]]; })));

// The doors: each half a foot wider, so that together they still shut the doorway.
const DOOR = 1.15, NEW = DOOR + FOOT / 2, MIDDLE = -FOOT / 2;
for (const [name, side] of [["Barn door left", -1], ["Barn door right", 1]]) {
  const door = scene.doors[name], part = node(name), prim = part.getMesh().listPrimitives()[0], P = prim.getAttribute("POSITION");
  const [u, v] = own(door.at[0], door.at[2]), edge = side * v - DOOR / 2, p = [];
  const [x, z] = asBarn(u, side * (edge + NEW / 2 + (side < 0 ? FOOT : 0))), [sx, sz] = asBarn(u, MIDDLE + side * (NEW / 2));
  for (let i = 0; i < P.getCount(); i++) {
    P.getElement(i, p);
    const a = p[0] * cos - p[2] * sin, b = (-p[0] * sin - p[2] * cos) * (NEW / DOOR);
    P.setElement(i, [a * Math.cos(TURNED) - b * Math.sin(TURNED), p[1], -(a * Math.sin(TURNED) + b * Math.cos(TURNED))]);
  }
  door.at = [round(x), door.at[1], round(z)];
  door.shut = [round(sx - x), 0, round(sz - z)];
  part.setTranslation(door.at);
}

// ---------------------------------------------------------------- the ground's picture
{
  const ground = node("Farm ground"), prim = ground.getMesh().listPrimitives()[0], m = ground.getWorldMatrix(), P = prim.getAttribute("POSITION"), U = prim.getAttribute("TEXCOORD_0");
  const picture = farm.getRoot().listTextures().find((t) => t.getName() === "farm-ground"), [w, h] = picture.getSize();
  const px = await sharp(Buffer.from(picture.getImage())).removeAlpha().raw().toBuffer(), out = Buffer.from(px);
  const fit = (k, c, size) => {
    let lo = [Infinity, 0], hi = [-Infinity, 0];
    for (let i = 0; i < P.getCount(); i++) { const v = m[c * 5] * P.getElement(i, [])[c] + m[12 + c], u = U.getElement(i, [])[k] * size; if (v < lo[0]) lo = [v, u]; if (v > hi[0]) hi = [v, u]; }
    return { toMeters: (p) => lo[0] + ((p - lo[1]) / (hi[1] - lo[1])) * (hi[0] - lo[0]), toDots: (v) => lo[1] + ((v - lo[0]) / (hi[0] - lo[0])) * (hi[1] - lo[1]) };
  };
  const X = fit(0, 0, w), Z = fit(1, 2, h);
  const cubic = (a, b, c, d, t) => b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
  const dot = (x, y, k) => px[(Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))) * 3 + k];
  let worst = 0;
  for (let i = 0; i < w * h; i++) {
    const x = X.toMeters((i % w) + 0.5), z = Z.toMeters(Math.floor(i / w) + 0.5);
    if (x > -4 || Math.hypot(x - bx, z - bz) > 9) continue;
    let a = x, b = z, off = 0; // which spot comes here
    for (let k = 0; k < 40; k++) { const [mx, mz] = move(a, b); a += (x - mx) * 0.8; b += (z - mz) * 0.8; off = Math.hypot(x - mx, z - mz); if (off < 0.001) break; }
    worst = Math.max(worst, off);
    if (Math.hypot(a - x, b - z) < 0.004) continue;
    const fx = X.toDots(a) - 0.5, fy = Z.toDots(b) - 0.5, ix = Math.floor(fx), iy = Math.floor(fy);
    for (let k = 0; k < 3; k++) {
      const rows = [-1, 0, 1, 2].map((r) => cubic(...[-1, 0, 1, 2].map((c) => dot(ix + c, iy + r, k)), fx - ix));
      out[i * 3 + k] = Math.min(255, Math.max(0, Math.round(cubic(...rows, fy - iy))));
    }
  }
  console.log("the ground's picture: farthest miss", worst.toFixed(3), "m");
  picture.setImage(await sharp(out, { raw: { width: w, height: h, channels: 3 } }).webp({ quality: 88, effort: 6 }).toBuffer());
}

// ---------------------------------------------------------------- scene.json
for (const drop of scene.icicles) {
  const [u, v] = own(drop[0], drop[2]), f = Math.abs(u) < 3.5 && Math.abs(v) < 3.8 && drop[1] > 1.9 ? barn(drop[0], drop[2]) : fence(drop[0], drop[2]);
  if (f) [drop[0], drop[2]] = f.map(round);
}
for (let i = 0; i < END; i++) scene.road.lean[i] = Math.round(scene.road.lean[i] * share * 1e4) / 1e4;
scene.road.points = path.map((p) => p.map(round));
for (const mark of Object.values(scene.landmarks)) mark.at = scene.road.points[Math.min(path.length - 1, Math.round(mark.meters / STEP))];
// Its middle is the middle of the aisle still.
const [nx, nz] = asBarn(0, -FOOT / 2);
Object.assign(scene.spots, { barn: [round(nx), 0, round(nz)], barnAisle: Math.round(TURNED * 1e4) / 1e4, barnSize: [SIZE[0], round(SIZE[1] + FOOT), round(SIZE[2] + FOOT / 2)] });
console.log("barn", scene.spots.barn, scene.spots.barnSize, "corners", [[-3.1, -3.95], [-3.1, 3.7], [3.1, -3.95], [3.1, 3.7]].map(([u, v]) => asBarn(u, v).map((c) => c.toFixed(2)).join()));
console.log("the muck barrow", turned(...world(...((p) => [p[0], p[1] - FOOT])(own(-14.33, 2.6)))).map(round), "turned", (TURNED - old).toFixed(3), "starts", scene.road.points[0]);
await farm.transform(meshopt({ encoder: MeshoptEncoder, level: "high", quantizePosition: 16, quantizeGeneric: 8 }));
await io.write(file, farm);
writeFileSync(list, JSON.stringify(scene));
