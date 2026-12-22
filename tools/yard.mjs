// Puts the hen yard (fence, open gate, hen house) and the light hay bales into the finished farm, with their
// light and shadows from Blender, and tells scene.json what Naji can bump into there. After slim.mjs:
//
//   node yard.mjs <folder with yard.json and yard-ground.png> [../public]
//
// Those two come from the Naji folder: card_hens.py and card_hay.py change naji-card.blend, yard_bake.py paints it.
// Safe to run again: it takes out what it put in before.
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dequantize, meshopt, prune } from "@gltf-transform/functions";
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from "meshoptimizer";
import { readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";

const from = process.argv[2];
const to = process.argv[3] ?? "../public";
if (!from) throw new Error("Which folder has yard.json? node yard.mjs <folder> [../public]");
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
MeshoptSimplifier.useExperimentalFeatures = true;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder, "meshopt.encoder": MeshoptEncoder });
const farm = await io.read(join(to, "farm.glb"));
const root = farm.getRoot();
const buffer = root.listBuffers()[0];
/** Where each part reaches to, in meters: packing the file again must not move any of it. */
const reach = (doc) => new Map(doc.getRoot().listNodes().filter((n) => n.getMesh()).map((n) => {
  const m = n.getWorldMatrix(), pos = n.getMesh().listPrimitives()[0].getAttribute("POSITION"), p = [];
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < pos.getCount(); i++) {
    pos.getElement(i, p);
    for (let k = 0; k < 3; k++) {
      const at = m[k * 5] * p[k] + m[12 + k];
      lo[k] = Math.min(lo[k], at);
      hi[k] = Math.max(hi[k], at);
    }
  }
  return [n.getName(), [...lo, ...hi]];
}));
const before = reach(farm);
await farm.transform(dequantize({ pattern: /^POSITION$/ })); // or packing it again slides the parts that were packed before
const parts = Object.fromEntries(JSON.parse(readFileSync(join(from, "yard.json"), "utf8")).map((p) => [p.name.slice(6), p]));
const node = (name) => root.listNodes().find((n) => n.getName() === name);
const web = ([x, y, z]) => [x, z, -y]; // Blender's z is up

/** Heights are packed into a byte, and when each part pops up: the same numbers as slim.mjs and src/pop.ts. */
const LOW = -1, SPAN = 8, FENCE = 0.56, HOUSE = 0.6;

// ---------------------------------------------------------------- the old wing of fence and its gate go

const e = [];
{
  const boards = node("Farm boards"), prim = boards.getMesh().listPrimitives()[0], m = boards.getWorldMatrix();
  const pos = prim.getAttribute("POSITION"), idx = prim.getIndices().getArray();
  const old = (i) => {
    pos.getElement(i, e);
    const x = m[0] * e[0] + m[12], z = m[10] * e[2] + m[14];
    return x > -9.1 && x < -3.6 && z > 1.2 && z < 3.3;
  };
  const keep = [];
  for (let i = 0; i < idx.length; i += 3) if (![0, 1, 2].every((k) => old(idx[i + k]))) keep.push(idx[i], idx[i + 1], idx[i + 2]);
  console.log("old fence:", (idx.length - keep.length) / 3, "triangles out");
  prim.getIndices().setArray(idx.constructor.from(keep));
}

// ---------------------------------------------------------------- shapes

/** Fewer triangles, keeping the shape and the painted light. */
function lighter(p, error, weight) {
  const pos = new Float32Array(p.pos.flatMap(web));
  const idx = Uint32Array.from(p.tris.flat());
  const [out] = MeshoptSimplifier.simplifyWithAttributes(idx, pos, 3, new Float32Array(p.color.flat()), 3, [weight, weight, weight], null, 0, error, ["Permissive"]);
  return [...out];
}

function build(name, list) {
  const pos = [], color = [], pop = [], cap = [], idx = [];
  for (const { p, tris, tag } of list) {
    const map = new Map();
    for (const i of tris) {
      if (!map.has(i)) {
        map.set(i, pos.length / 3);
        pos.push(...web(p.pos[i]));
        color.push(...p.color[i].map((v) => Math.min(1, v)));
        pop.push(...tag(i));
        cap.push(p.cap?.[i] ?? 0);
      }
      idx.push(map.get(i));
    }
  }
  const byte = (l) => Uint8Array.from(l, (v) => Math.round(Math.min(1, Math.max(0, v)) * 255));
  const accessor = (type, array, normalized = false) => farm.createAccessor().setType(type).setArray(array).setNormalized(normalized).setBuffer(buffer);
  const material = node("Farm points").getMesh().listPrimitives()[0].getMaterial();
  const prim = farm.createPrimitive().setMaterial(material).setIndices(accessor("SCALAR", Uint16Array.from(idx)))
    .setAttribute("POSITION", accessor("VEC3", Float32Array.from(pos))).setAttribute("COLOR_0", accessor("VEC3", byte(color), true)).setAttribute("_POP", accessor("VEC2", byte(pop), true));
  if (list.some(({ p }) => p.cap)) prim.setAttribute("_CAP", accessor("SCALAR", byte(cap), true));
  node(name)?.dispose();
  root.listScenes()[0].addChild(farm.createNode(name).setMesh(farm.createMesh(name).addPrimitive(prim)));
  console.log(name, idx.length / 3, "triangles", pos.length / 3, "points");
}

const yard = parts["hen yard"], house = parts["hen house"], snow = parts["hen house snow"], hay = parts["hay bales"];
// White boards never go black: under the gate posts' round caps the light was measured inside the cap.
{
  const usual = [0, 1, 2].map((k) => yard.color.map((c) => c[k]).sort((a, b) => a - b)[yard.color.length >> 1]);
  for (const c of yard.color) c.forEach((v, k) => (c[k] = Math.max(v, 0.62 * usual[k])));
}
build("Farm hen yard", [
  { p: yard, tris: yard.tris.flat(), tag: () => [(0.08 - LOW) / SPAN, FENCE] },
  { p: house, tris: lighter(house, 0.003, 0.35), tag: () => [(0.1 - LOW) / SPAN, HOUSE] },
  { p: snow, tris: lighter(snow, 0.02, 0.5), tag: () => [(0.1 - LOW) / SPAN, HOUSE] },
]);
const lowest = hay.pos.reduce((low, [, , z], i) => ((low[hay.bale[i]] = Math.min(low[hay.bale[i]] ?? 99, z)), low), []);
build("Farm hay", [{ p: hay, tris: hay.tris.flat(), tag: (i) => [(lowest[hay.bale[i]] - LOW) / SPAN, hay.bale[i] / 255] }]);

// ---------------------------------------------------------------- the ground's picture, where any of this changed

{
  const picture = root.listTextures().find((t) => t.getName() === "farm-ground");
  const [w, h] = picture.getSize();
  const pixels = (file) => sharp(file).removeAlpha().resize(w, h, { fit: "fill" }).raw().toBuffer();
  const was = await pixels(Buffer.from(picture.getImage())), now = await pixels(join(from, "yard-ground.png"));
  // Where a spot of the farm is in the picture, from the ground's own points.
  const ground = node("Farm ground"), prim = ground.getMesh().listPrimitives()[0], m = ground.getWorldMatrix();
  const pos = prim.getAttribute("POSITION"), uv = prim.getAttribute("TEXCOORD_0"), q = [];
  const fit = (k, c, size) => {
    let lo = [Infinity, 0], hi = [-Infinity, 0];
    for (let i = 0; i < pos.getCount(); i++) {
      const at = m[c * 5] * pos.getElement(i, e)[c] + m[12 + c], u = uv.getElement(i, q)[k] * size;
      if (at < lo[0]) lo = [at, u];
      if (at > hi[0]) hi = [at, u];
    }
    return (p) => lo[0] + ((p - lo[1]) / (hi[1] - lo[1])) * (hi[0] - lo[0]);
  };
  const X = fit(0, 0, w), Z = fit(1, 2, h);
  const SPOTS = [[-12.2, 0.9, -1.6, 5.4], [10, -6.2, 16.1, 0.9]]; // x0, z0, x1, z1
  const SOFT = 0.5;
  const weight = new Float32Array(w * h), apart = [[], [], []];
  for (let i = 0; i < w * h; i++) {
    const x = X((i % w) + 0.5), z = Z(Math.floor(i / w) + 0.5);
    for (const [x0, z0, x1, z1] of SPOTS) {
      const deep = Math.min(x - x0, x1 - x, z - z0, z1 - z) / SOFT;
      if (deep > 0) weight[i] = Math.max(weight[i], deep >= 1 ? 1 : deep * deep * (3 - 2 * deep));
    }
    if (weight[i] > 0 && weight[i] < 0.6 && now[i * 3] + now[i * 3 + 1] + now[i * 3 + 2] > 450) for (let k = 0; k < 3; k++) apart[k].push(was[i * 3 + k] - now[i * 3 + k]);
  }
  const shift = apart.map((l) => l.sort((a, b) => a - b)[l.length >> 1]);
  // Under a bale or a post the bake is black: bring in the colors round it.
  const out = Buffer.from(now);
  let bad = new Set();
  for (let i = 0; i < w * h; i++) {
    if (!weight[i] || now[i * 3] + now[i * 3 + 1] + now[i * 3 + 2] > 110) continue;
    for (const j of [i, i - 1, i + 1, i - w, i + w]) bad.add(j);
  }
  const black = bad.size;
  while (bad.size) {
    const done = [];
    for (const i of bad) {
      const near = [i - 1, i + 1, i - w, i + w].filter((j) => !bad.has(j));
      if (near.length) done.push([i, [0, 1, 2].map((k) => near.reduce((t, j) => t + out[j * 3 + k], 0) / near.length)]);
    }
    if (!done.length) break;
    for (const [i, c] of done) {
      c.forEach((v, k) => (out[i * 3 + k] = v));
      bad.delete(i);
    }
  }
  const mixed = Buffer.from(was);
  for (let i = 0; i < w * h; i++) for (let k = 0; k < 3 && weight[i]; k++) mixed[i * 3 + k] = Math.round(was[i * 3 + k] * (1 - weight[i]) + Math.min(255, Math.max(0, out[i * 3 + k] + shift[k])) * weight[i]);
  picture.setImage(await sharp(mixed, { raw: { width: w, height: h, channels: 3 } }).webp({ quality: 84, effort: 6 }).toBuffer());
  console.log("ground: shifted by", shift, "painted over", black, "dark pixels");
}

// ---------------------------------------------------------------- what he can bump into

{
  const file = join(to, "scene.json"), scene = JSON.parse(readFileSync(file, "utf8"));
  const r = (v) => Number(v.toFixed(3));
  const inYard = (x, z) => x > -11.9 && x < -2.5 && z > 1.2 && z < 5;
  const { solid } = scene;
  solid.circles = solid.circles.filter(([x, z]) => !inYard(x, z));
  solid.rails = solid.rails.filter(([a, b, c, d]) => !(inYard(a, b) && inYard(c, d)));
  // The same corners as WAYS in card_hens.py.
  const ways = [[[-6.2, 1.38], [-6.72, 2.95], [-10.88, 2.58]], [[-3.7, 1.5], [-2.75, 1.6], [-3.2, 4.7], [-11.5, 4.7], [-11.36, 2.42]], [[-3.72, 1.64], [-3.27, 3.86]]];
  for (const way of ways) way.slice(1).forEach((p, i) => solid.rails.push([...way[i], ...p]));
  for (const p of [[-6.2, 1.38], [-3.7, 1.5]]) solid.circles.push([...p, 0.12]);
  const HOUSE_AT = [-10.15, 3.72], turn = (24 * Math.PI) / 180, way = [Math.cos(turn), Math.sin(turn)];
  for (const d of [-0.2, 0.2]) solid.circles.push([r(HOUSE_AT[0] + way[0] * d), r(HOUSE_AT[1] + way[1] * d), 0.5]);
  scene.hens = { house: HOUSE_AT, facing: way.map(r), gate: [[-6.2, 1.38], [-3.7, 1.5]] };
  // The bales, measured from their own points (not their snow).
  solid.bales = lowest.map((_, i) => {
    const at = hay.pos.filter((_, k) => hay.bale[k] === i && !hay.cap[k]).map(web);
    const mid = [0, 1, 2].map((k) => (Math.min(...at.map((p) => p[k])) + Math.max(...at.map((p) => p[k]))) / 2);
    let best = [Infinity];
    for (let a = 0; a < Math.PI; a += Math.PI / 360) {
      const along = at.map((p) => p[0] * Math.cos(a) + p[2] * Math.sin(a)), across = at.map((p) => -p[0] * Math.sin(a) + p[2] * Math.cos(a));
      const wide = Math.max(...along) - Math.min(...along);
      if (wide < best[0]) best = [wide, a, Math.max(...across) - Math.min(...across)];
    }
    return { at: mid.map(r), wide: r(best[0]), long: r(best[2]), tall: r(Math.max(...at.map((p) => p[1])) - Math.min(...at.map((p) => p[1]))), turn: r(best[1]) };
  });
  writeFileSync(file, JSON.stringify(scene));
  console.log("bales", solid.bales.slice(10));
}

await farm.transform(prune({ keepAttributes: true }), meshopt({ encoder: MeshoptEncoder, level: "high", quantizePosition: 16, quantizeGeneric: 8 }));
for (const [name, now] of reach(farm)) {
  if (/hen yard|hay|boards/.test(name)) continue; // these are meant to change
  const off = Math.max(...now.map((v, k) => Math.abs(v - before.get(name)[k])));
  if (off > 0.004) throw new Error(`${name} has moved by ${off.toFixed(3)} m: farm.glb is not written`);
}
await io.write(join(to, "farm.glb"), farm);
console.log("farm.glb", statSync(join(to, "farm.glb")).size, "bytes");
