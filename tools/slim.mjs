// Makes Blender's files light enough for phones, and tags the farm's parts so the page can pop them
// up one after another and let Naji bump into them. Run it after ./make_card.sh:
//
//   cd tools && npm install && node slim.mjs <folder with Blender's files> [../public] [--words]
//
// It reads farm.glb, greeting.glb, naji.glb, card-shade.png and scene.json, and writes the slim
// ones (card-shade becomes a .webp). Then run clothes.mjs on naji.glb. It refuses files it has already slimmed.
// With --words it only does the words and their shade (Blender: web_farm.py -- --card --words).
import { tidyFence } from "./fence.mjs";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dedup, meshopt, prune } from "@gltf-transform/functions";
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from "meshoptimizer";
import { readFileSync, statSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import sharp from "sharp";

const from = process.argv[2];
const to = process.argv.slice(3).find((a) => !a.startsWith("--")) ?? "../public";
if (!from) throw new Error("Which folder has Blender's files? node slim.mjs <folder> [../public]");
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
MeshoptSimplifier.useExperimentalFeatures = true;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder, "meshopt.encoder": MeshoptEncoder });

/** How much of each part's triangles to keep. */
const KEEP = { pine: 0.4, tree: 0.46, bush: 0.35, barn: 0.7, roofSnow: 0.22, post: 0.32, door: 0.5, trim: 0.7, hay: 0.5, words: 0.27 };
/** When each part starts to pop up, 0 to 1 of the growth (src/pop.ts). The ground goes first. */
const ORDER = { tree: [0.12, 0.5], barn: 0.3, bush: [0.45, 0.65], fence: [0.5, 0.75], trough: 0.7, hay: [0.6, 0.8] };
/** Heights are packed into a byte: from POP_LOW, POP_SPAN meters up. Same numbers in src/pop.ts. */
const POP_LOW = -1, POP_SPAN = 8;

// ---------------------------------------------------------------- shapes

/** A primitive as plain lists, in world space. */
function read(node, names) {
  const prim = node.getMesh().listPrimitives()[0];
  const m = node.getWorldMatrix();
  const pos = prim.getAttribute("POSITION");
  const n = pos.getCount();
  const out = { n, pos: new Float32Array(n * 3), idx: Uint32Array.from(prim.getIndices().getArray()), attrs: {} };
  const e = [];
  for (let i = 0; i < n; i++) {
    pos.getElement(i, e);
    for (let k = 0; k < 3; k++) out.pos[i * 3 + k] = m[k] * e[0] + m[4 + k] * e[1] + m[8 + k] * e[2] + m[12 + k];
  }
  for (const name of names) {
    const a = prim.getAttribute(name);
    const size = a.getElementSize();
    const list = new Float32Array(n * size);
    for (let i = 0; i < n; i++) {
      a.getElement(i, e);
      for (let k = 0; k < size; k++) list[i * size + k] = e[k];
    }
    out.attrs[name] = { size, list };
  }
  return out;
}

/** The separate pieces of a merged mesh: triangles that touch, with their box. */
function pieces(mesh) {
  const parent = Uint32Array.from({ length: mesh.n }, (_, i) => i);
  const find = (i) => {
    while (parent[i] !== i) i = parent[i] = parent[parent[i]];
    return i;
  };
  const seen = new Map();
  for (let i = 0; i < mesh.n; i++) {
    const key = [0, 1, 2].map((k) => Math.round(mesh.pos[i * 3 + k] * 500)).join();
    if (seen.has(key)) parent[find(i)] = find(seen.get(key));
    else seen.set(key, i);
  }
  for (let i = 0; i < mesh.idx.length; i += 3) {
    parent[find(mesh.idx[i])] = find(mesh.idx[i + 1]);
    parent[find(mesh.idx[i + 1])] = find(mesh.idx[i + 2]);
  }
  const found = new Map();
  for (let i = 0; i < mesh.idx.length; i += 3) {
    const root = find(mesh.idx[i]);
    let p = found.get(root);
    if (!p) found.set(root, (p = { idx: [], lo: [Infinity, Infinity, Infinity], hi: [-Infinity, -Infinity, -Infinity] }));
    for (let c = 0; c < 3; c++) {
      const v = mesh.idx[i + c];
      p.idx.push(v);
      for (let k = 0; k < 3; k++) {
        p.lo[k] = Math.min(p.lo[k], mesh.pos[v * 3 + k]);
        p.hi[k] = Math.max(p.hi[k], mesh.pos[v * 3 + k]);
      }
    }
  }
  return [...found.values()].map((p) => ({ ...p, tris: p.idx.length / 3, at: p.lo.map((l, k) => (l + p.hi[k]) / 2), size: p.lo.map((l, k) => p.hi[k] - l) }));
}

/** Fewer triangles for these indices, keeping the shape and the painted colors. */
function simplify(mesh, idx, keep, attr, weight) {
  const target = Math.floor((idx.length * keep) / 3) * 3;
  if (idx.length < 90) return idx;
  const { size, list } = mesh.attrs[attr];
  const [out] = MeshoptSimplifier.simplifyWithAttributes(Uint32Array.from(idx), mesh.pos, 3, list, size, Array(size).fill(weight), null, target, 0.08);
  return [...out];
}

/** Writes lists back as a new mesh on the node (only the points the triangles use). */
function write(doc, node, mesh, idx, extra = {}) {
  const old = node.getMesh().listPrimitives()[0];
  const remap = new Map();
  const next = Uint32Array.from(idx, (v) => {
    if (!remap.has(v)) remap.set(v, remap.size);
    return remap.get(v);
  });
  const used = [...remap.keys()];
  const buffer = doc.getRoot().listBuffers()[0];
  const accessor = (size, list, bytes) => {
    const Type = bytes ? Uint8Array : Float32Array;
    const out = new Type(used.length * size);
    used.forEach((v, i) => {
      for (let k = 0; k < size; k++) out[i * size + k] = bytes ? Math.round(Math.min(1, Math.max(0, list[v * size + k])) * 255) : list[v * size + k];
    });
    return doc.createAccessor().setType(["SCALAR", "VEC2", "VEC3", "VEC4"][size - 1]).setArray(out).setNormalized(Boolean(bytes)).setBuffer(buffer);
  };
  const prim = doc.createPrimitive().setMaterial(old.getMaterial());
  prim.setIndices(doc.createAccessor().setType("SCALAR").setArray(used.length < 65536 ? Uint16Array.from(next) : next).setBuffer(buffer));
  prim.setAttribute("POSITION", accessor(3, mesh.pos));
  for (const [name, a] of Object.entries(mesh.attrs)) prim.setAttribute(name, accessor(a.size, a.list, name === "COLOR_0"));
  for (const [name, a] of Object.entries(extra)) prim.setAttribute(name, accessor(a.size, a.list, true));
  node.setMesh(doc.createMesh(node.getName()).addPrimitive(prim));
  node.setTranslation([0, 0, 0]).setRotation([0, 0, 0, 1]).setScale([1, 1, 1]);
  return idx.length / 3;
}

// ---------------------------------------------------------------- pictures

/**
 * Paints over every pixel `bad` marks with the colors around it (coarse to fine), so nothing black
 * from the bake shows, and smaller copies of the picture don't bleed black into the good parts.
 */
function paintOver(rgb, w, h, bad) {
  const levels = [];
  let cur = { w, h, c: Float32Array.from(rgb), a: Float32Array.from(bad, (b) => (b ? 0 : 1)) };
  while (cur.w > 1 || cur.h > 1) {
    levels.push(cur);
    const nw = Math.max(1, cur.w >> 1), nh = Math.max(1, cur.h >> 1);
    const c = new Float32Array(nw * nh * 3), a = new Float32Array(nw * nh);
    for (let y = 0; y < cur.h; y++) for (let x = 0; x < cur.w; x++) {
      const i = y * cur.w + x, j = Math.min(nh - 1, y >> 1) * nw + Math.min(nw - 1, x >> 1);
      if (!cur.a[i]) continue;
      a[j] += 1;
      for (let k = 0; k < 3; k++) c[j * 3 + k] += cur.c[i * 3 + k];
    }
    for (let j = 0; j < a.length; j++) if (a[j]) { for (let k = 0; k < 3; k++) c[j * 3 + k] /= a[j]; a[j] = 1; }
    cur = { w: nw, h: nh, c, a };
  }
  for (let l = levels.length - 1, up = cur; l >= 0; up = levels[l--]) {
    const f = levels[l];
    for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) {
      const i = y * f.w + x;
      if (f.a[i]) continue;
      const fx = Math.min(up.w - 1, Math.max(0, (x + 0.5) / 2 - 0.5)), fy = Math.min(up.h - 1, Math.max(0, (y + 0.5) / 2 - 0.5));
      const x0 = Math.floor(fx), y0 = Math.floor(fy), x1 = Math.min(up.w - 1, x0 + 1), y1 = Math.min(up.h - 1, y0 + 1), u = fx - x0, v = fy - y0;
      for (let k = 0; k < 3; k++) {
        const g = (px, py) => up.c[(py * up.w + px) * 3 + k];
        f.c[i * 3 + k] = (g(x0, y0) * (1 - u) + g(x1, y0) * u) * (1 - v) + (g(x0, y1) * (1 - u) + g(x1, y1) * u) * v;
      }
    }
  }
  return Buffer.from(Uint8Array.from(levels[0].c, (v) => Math.round(v)));
}

/** Grows a mask by r pixels. */
function grow(mask, w, h, r) {
  for (const [dx, dy] of [[1, 0], [0, 1]]) {
    const src = Uint8Array.from(mask);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (!src[y * w + x]) continue;
      for (let d = -r; d <= r; d++) {
        const px = x + dx * d, py = y + dy * d;
        if (px >= 0 && py >= 0 && px < w && py < h) mask[py * w + px] = 1;
      }
    }
  }
  return mask;
}

const pixels = async (texture) => {
  const { data, info } = await sharp(Buffer.from(texture.getImage())).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data, w: info.width, h: info.height };
};
const save = async (texture, data, w, h, width) =>
  texture.setImage(await sharp(data, { raw: { width: w, height: h, channels: 3 } }).resize({ width, kernel: "lanczos3" }).webp({ quality: 78, effort: 6 }).toBuffer()).setMimeType("image/webp");

// ---------------------------------------------------------------- the farm

async function open(name) {
  const doc = await io.read(join(from, name));
  if (doc.getRoot().getAsset().extras?.slim) throw new Error(`${name} is already slim: point this at Blender's own files`);
  doc.getRoot().getAsset().extras = { slim: true };
  return doc;
}
async function finish(doc, name) {
  await doc.transform(dedup(), prune({ keepAttributes: true }), meshopt({ encoder: MeshoptEncoder, level: "high", quantizePosition: 16, quantizeGeneric: 8 }));
  await io.write(join(to, name), doc);
  console.log(`${name}: ${kb(join(from, name))} -> ${kb(join(to, name))} KB`);
}
const kb = (file) => Math.round(statSync(file).size / 1000);

const data = JSON.parse(readFileSync(join(from, "scene.json"), "utf8"));
const named = (doc, name) => doc.getRoot().listNodes().find((n) => n.getName() === name);

// ---------------------------------------------------------------- the words and their shade

{
  const doc = await open("greeting.glb");
  const node = named(doc, "Card words");
  const mesh = read(node, ["TEXCOORD_0", "COLOR_0"]);
  // Both the pen's time and the felt's colors have to survive.
  const { TEXCOORD_0: pen, COLOR_0: color } = mesh.attrs;
  const both = new Float32Array(mesh.n * (pen.size + color.size));
  for (let i = 0; i < mesh.n; i++) {
    both.set(pen.list.subarray(i * pen.size, (i + 1) * pen.size), i * (pen.size + color.size));
    both.set(color.list.subarray(i * color.size, (i + 1) * color.size), i * (pen.size + color.size) + pen.size);
  }
  mesh.attrs.both = { size: pen.size + color.size, list: both };
  // The page paints Blender's light on them, so only their outline needs points.
  const parts = pieces(mesh);
  const cream = (p) => p.tris < 400 && Math.max(...p.idx.map((v) => color.list[v * color.size + 1])) > 0.3;
  const [stitches, letters] = [parts.filter(cream), parts.filter((p) => !cream(p)).flatMap((p) => p.idx)];
  const kept = simplify(mesh, letters, KEEP.words, "both", 0.5);
  // The stitches are tiny pillows seen from above: each becomes a flat dash of four triangles, on six of its own points.
  for (const p of stitches) {
    const own = [...new Set(p.idx)], top = Math.max(...own.map((v) => mesh.pos[v * 3 + 1]));
    let xx = 0, xz = 0, zz = 0;
    for (const v of own) { const x = mesh.pos[v * 3] - p.at[0], z = mesh.pos[v * 3 + 2] - p.at[2]; xx += x * x; xz += x * z; zz += z * z; }
    const turn = 0.5 * Math.atan2(2 * xz, xx - zz), c = Math.cos(turn), s = Math.sin(turn);
    let long = 0, wide = 0;
    for (const v of own) { const x = mesh.pos[v * 3] - p.at[0], z = mesh.pos[v * 3 + 2] - p.at[2]; long = Math.max(long, Math.abs(x * c + z * s)); wide = Math.max(wide, Math.abs(z * c - x * s)); }
    // As light as its top, and written in all at once.
    const shades = own.map((v) => [0, 1, 2].map((k) => color.list[v * color.size + k])).sort((a, b) => b[1] - a[1]);
    const shade = shades[Math.floor(shades.length * 0.1)], [when, line] = [0, 1].map((k) => own.reduce((t, v) => t + pen.list[v * pen.size + k], 0) / own.length);
    const six = own.slice(0, 6);
    [[-1, 0], [-0.7, -1], [0.7, -1], [1, 0], [0.7, 1], [-0.7, 1]].forEach(([a, b], k) => {
      const v = six[k];
      mesh.pos.set([p.at[0] + a * long * c - b * wide * s, top + 0.004, p.at[2] + a * long * s + b * wide * c], v * 3);
      shade.forEach((q, i) => { color.list[v * color.size + i] = q; });
      pen.list.set([when, line], v * pen.size);
    });
    kept.push(...[[0, 5, 1], [1, 5, 4], [1, 4, 2], [2, 4, 3]].flat().map((k) => six[k]));
  }
  console.log("letters:", letters.length / 3, "stitches:", stitches.length);
  delete mesh.attrs.both;
  console.log("words:", mesh.idx.length / 3, "->", write(doc, node, mesh, kept));
  await finish(doc, "greeting.glb");
}

{
  // Its colors are numbers (light left, pen time, which line), so it is packed without loss.
  const out = join(to, "card-shade.webp");
  await sharp(join(from, "card-shade.png")).webp({ lossless: true, effort: 6 }).toFile(out);
  console.log(`card-shade: ${kb(join(from, "card-shade.png"))} -> ${kb(out)} KB`);
}

// Only the words are new: the rest of the farm stays as it is.
if (process.argv.includes("--words")) {
  const file = join(to, "scene.json"), now = JSON.parse(readFileSync(file, "utf8"));
  writeFileSync(file, JSON.stringify({ ...now, greeting: data.greeting, reveal: data.reveal }));
  process.exit(0);
}

const farm = await open("farm.glb");

const [bx, , bz] = data.spots.barn;
const cos = Math.cos(data.spots.barnAisle), sin = Math.sin(data.spots.barnAisle);
/** Along the barn's aisle and across it, from its middle. */
const barnward = (x, z) => [(x - bx) * cos - (z - bz) * sin, -(x - bx) * sin - (z - bz) * cos];
const byBarn = ([x, , z], half) => barnward(x, z).every((d) => Math.abs(d) < half);
const flat = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
const boxGap = (p, box) => Math.hypot(...p.map((v, k) => Math.max(0, box.lo[k] - v, v - box.hi[k])));
/** Left to right across the farm, so things pop up in a wave. */
const across = ([a, b], x) => a + (b - a) * Math.min(1, Math.max(0, (x + 17) / 34));
/** The milk jug's middle, from card_trough.py. */
const JUG = [data.spots.trough[0] - 0.1, data.spots.trough[2] + 0.28];
const solid = { circles: [], rails: [], bales: [], trees: [] };
const round = (v) => Math.round(v * 1000) / 1000;

{
  const node = named(farm, "Farm points");
  const mesh = read(node, ["COLOR_0"]);
  const color = mesh.attrs.COLOR_0;
  const all = pieces(mesh);
  // Bales are half a meter tall and yellow; their twine and snow belong to the nearest one.
  const yellow = (p) => {
    let r = 0, b = 0;
    for (const v of p.idx) { r += color.list[v * color.size]; b += color.list[v * color.size + 2]; }
    return r > 2 * b;
  };
  const bales = all.filter((p) => p.tris > 300 && p.size[1] > 0.5 && p.size[1] < 0.6 && Math.max(p.size[0], p.size[2]) < 1.4 && yellow(p));
  const trunks = all.filter((p) => p.tris >= 24 && p.tris <= 60 && p.size[1] > 0.35 && p.size[1] > 2 * p.size[0] && !byBarn(p.at, 4.7));
  // A pine's trunk has more sides than a round tree's.
  const trees = trunks.map((p) => ({ kind: p.tris > 40 ? "pine" : "tree", at: p.at, base: p.lo[1], r: p.size[0] / 2, reach: 0 }));
  const bushes = [];
  const pop = new Float32Array(mesh.n * 2);
  const tag = (p, base, order) => {
    for (const v of p.idx) { pop[v * 2] = (base - POP_LOW) / POP_SPAN; pop[v * 2 + 1] = order; }
  };
  // The round trees' snow lies partly inside their leaves, baked dark, and pokes out as gray marks. Leave it out.
  let marks = 0;
  const noMarks = (idx) => {
    const shade = (v) => [0, 1, 2].map((k) => color.list[v * color.size + k]);
    const gray = (v) => { const [r, g, b] = shade(v); return Math.max(r, g, b) - Math.min(r, g, b) < 0.06 * (r + g + b); };
    if ([...idx].filter((v) => gray(v) && shade(v)[1] > 0.04).length < idx.length * 0.3) return idx; // leaves or trunk
    const kept = [];
    for (let i = 0; i < idx.length; i += 3) {
      const t = [idx[i], idx[i + 1], idx[i + 2]];
      const dark = t.reduce((sum, v) => sum + shade(v)[1], 0) / 3 < (idx.length < 90 ? 1 : 0.165); // a scrap goes whole
      if (dark) marks++;
      else kept.push(...t);
    }
    return kept;
  };
  const land = [], hay = [], ice = [], count = {};
  // Each loose piece of ice, and the milk jug, knows its own middle, so it can rock about it.
  const mid = new Float32Array(mesh.n * 2);
  let floats = 0;
  for (const p of all) {
    let kind, base, order;
    const bale = bales.map((b, i) => [boxGap(p.at, b), i]).sort((a, b) => a[0] - b[0])[0];
    if (bale && bale[0] < 0.12) {
      tag(p, bales[bale[1]].lo[1], bale[1] / 255);
      const kept = simplify(mesh, p.idx, KEEP.hay, "COLOR_0", 0.6);
      hay.push(...kept);
      count.hay = (count.hay ?? 0) + kept.length / 3;
      continue;
    }
    if (byBarn(p.at, 4.7)) [kind, base, order] = ["barn", 0, ORDER.barn];
    else if (flat(p.at, data.spots.trough) < 1.2) [kind, base, order] = ["trough", 0, ORDER.trough];
    else {
      const tree = trees.map((t) => [flat(p.at, t.at), t]).sort((a, b) => a[0] - b[0])[0];
      if (tree[0] < 0.35 || (tree[0] < 2.4 && p.hi[1] - tree[1].base > 0.6)) {
        [kind, base, order] = [tree[1].kind, tree[1].base, across(ORDER.tree, tree[1].at[0])];
      } else {
        let bush = bushes.find((b) => flat(b.at, p.at) < 1.3);
        if (!bush) bushes.push((bush = { at: p.at, base: p.lo[1], parts: [] }));
        bush.base = Math.min(bush.base, p.lo[1]);
        bush.parts.push(p);
        continue;
      }
    }
    if (kind === "trough" && p.lo[1] > 0.3 && Math.max(p.size[0], p.size[2]) < 0.4) {
      // Afloat: thin pieces of ice, or the jug and its handle (the tall ones, all number 0).
      const jug = p.size[1] > 0.1;
      const [x, z] = jug ? JUG : [p.at[0], p.at[2]];
      tag(p, 0, jug ? 0 : (1 + (floats++ % 250)) / 255);
      for (const v of p.idx) { mid[v * 2] = (x - data.spots.trough[0] + 1) / 2; mid[v * 2 + 1] = (z - data.spots.trough[2] + 1) / 2; }
      ice.push(...p.idx);
      count.ice = (count.ice ?? 0) + p.tris;
      continue;
    }
    if (kind === "trough" && p.size[1] < 0.02 && Math.min(p.size[0], p.size[2]) > 0.4 && p.lo[1] > 0.4) {
      // The water came out of Blender facing down, so from above you saw the grass through it.
      const [a, b, c] = p.idx.slice(0, 3).map((v) => [0, 2].map((k) => mesh.pos[v * 3 + k]));
      const up = (b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]) > 0;
      if (!up) for (let i = 0; i < p.idx.length; i += 3) [p.idx[i], p.idx[i + 1]] = [p.idx[i + 1], p.idx[i]];
      const color = mesh.attrs.COLOR_0;
      for (const v of p.idx) [0.012, 0.024, 0.034].forEach((shade, k) => { color.list[v * color.size + k] = shade; });
      count.water = p.tris;
    }
    tag(p, base, order);
    // The snow on the barn's roof is one big smooth lump that Blender gave 3,600 triangles.
    const keep = kind === "barn" && p.tris > 2000 ? KEEP.roofSnow : KEEP[kind];
    if (kind === "tree") p.idx = noMarks(p.idx);
    const kept = keep ? simplify(mesh, p.idx, keep, "COLOR_0", 0.6) : p.idx;
    land.push(...kept);
    count[kind] = (count[kind] ?? 0) + kept.length / 3;
  }
  for (const bush of bushes) {
    const lo = [0, 2].map((k) => Math.min(...bush.parts.map((p) => p.lo[k]))), hi = [0, 2].map((k) => Math.max(...bush.parts.map((p) => p.hi[k])));
    solid.circles.push([round((lo[0] + hi[0]) / 2), round((lo[1] + hi[1]) / 2), round(Math.max(hi[0] - lo[0], hi[1] - lo[1]) * 0.36)]);
    for (const p of bush.parts) {
      tag(p, bush.base, across(ORDER.bush, bush.at[0]));
      const kept = simplify(mesh, p.idx, KEEP.bush, "COLOR_0", 0.6);
      land.push(...kept);
      count.bush = (count.bush ?? 0) + kept.length / 3;
    }
  }
  for (const t of trees) {
    // A pine's lowest branches reach nearly to the snow: he stops at them, not at the trunk.
    const skirt = t.kind === "pine" ? Math.max(...all.filter((p) => flat(p.at, t.at) < 0.3).map((p) => p.size[0])) * 0.36 : t.r + 0.08;
    solid.circles.push([round(t.at[0]), round(t.at[2]), round(skirt)]);
    // How far its branches reach, to keep the camera out of them.
    const crown = Math.max(...all.filter((p) => flat(p.at, t.at) < 1.6 && p.hi[1] > t.base + 0.6).map((p) => flat(p.at, t.at) + Math.max(p.size[0], p.size[2]) / 2));
    solid.trees.push([round(t.at[0]), round(t.at[2]), round(crown)]);
  }
  solid.bales = bales.map((b) => ({ at: b.at.map(round), size: b.size.map(round), on: round(b.lo[1]) }));
  // The bales stack: which way each is turned comes from its long edge (its twine is square to it).
  for (const [i, b] of bales.entries()) {
    let best = [Infinity, 0];
    for (let a = 0; a < 180; a += 3) {
      const c = Math.cos((a * Math.PI) / 180), s = Math.sin((a * Math.PI) / 180);
      let lo = Infinity, hi = -Infinity;
      for (const v of b.idx) {
        const d = mesh.pos[v * 3] * c + mesh.pos[v * 3 + 2] * s;
        lo = Math.min(lo, d); hi = Math.max(hi, d);
      }
      if (hi - lo < best[0]) best = [hi - lo, a];
    }
    const a = (best[1] * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
    let lo = Infinity, hi = -Infinity;
    for (const v of b.idx) {
      const d = -mesh.pos[v * 3] * s + mesh.pos[v * 3 + 2] * c;
      lo = Math.min(lo, d); hi = Math.max(hi, d);
    }
    // turn: the way its narrow side faces (x cos + z sin); wide and long in meters.
    solid.bales[i] = { at: b.at.map(round), wide: round(best[0]), long: round(hi - lo), tall: round(b.size[1]), turn: round(a) };
  }
  const material = node.getMesh().listPrimitives()[0].getMaterial();
  const iceNode = farm.createNode("Farm ice").setMesh(farm.createMesh().addPrimitive(farm.createPrimitive().setMaterial(material)));
  node.getParentNode()?.addChild(iceNode) ?? farm.getRoot().listScenes()[0].addChild(iceNode);
  write(farm, iceNode, mesh, ice, { _POP: { size: 2, list: pop }, _MID: { size: 2, list: mid } });
  const hayNode = farm.createNode("Farm hay").setMesh(farm.createMesh().addPrimitive(farm.createPrimitive().setMaterial(material)));
  node.getParentNode()?.addChild(hayNode) ?? farm.getRoot().listScenes()[0].addChild(hayNode);
  write(farm, hayNode, mesh, hay, { _POP: { size: 2, list: pop } });
  write(farm, node, mesh, land, { _POP: { size: 2, list: pop } });
  console.log("gray marks left out:", marks);
  console.log("triangles:", count, "trees", trees.length, "bushes", bushes.length, "bales", bales.length);
}

{
  // The barn's boards and the fences share one picture.
  const node = named(farm, "Farm boards");
  const mesh = read(node, ["TEXCOORD_0"]);
  const pop = new Float32Array(mesh.n * 2);
  const kept = [];
  for (const p of pieces(mesh)) {
    // Posts and trim have rounded edges to spare; plain boxes stay as they are.
    kept.push(...(p.tris > 100 ? simplify(mesh, p.idx, p.tris > 1000 ? KEEP.trim : KEEP.post, "TEXCOORD_0", 2) : p.idx));
    const barn = byBarn(p.at, 3.9);
    const base = barn ? 0 : Math.max(-0.2, p.lo[1] - (p.size[1] < 0.5 ? 0.6 : 0));
    const order = barn ? ORDER.barn : across(ORDER.fence, p.at[0]);
    for (const v of p.idx) { pop[v * 2] = (base - POP_LOW) / POP_SPAN; pop[v * 2 + 1] = order; }
    if (barn) continue;
    const long = Math.max(p.size[0], p.size[2]);
    if (long > 0.45 && p.tris <= 24) {
      // A rail: its two ends are the points farthest apart.
      const pts = p.idx.map((v) => [mesh.pos[v * 3], mesh.pos[v * 3 + 1], mesh.pos[v * 3 + 2]]);
      const a = pts.reduce((m, q) => (flat(q, p.at) > flat(m, p.at) ? q : m));
      const b = pts.reduce((m, q) => (flat(q, a) > flat(m, a) ? q : m));
      solid.rails.push([a[0], a[2], b[0], b[2]].map(round));
    } else if (p.size[1] > 1) solid.circles.push([round(p.at[0]), round(p.at[2]), round(long / 2)]);
  }
  // Three or four rails one above the other are one wall. A single low rail (the gap he hops) is not.
  const walls = [];
  for (const r of solid.rails) {
    const mid = [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2];
    const same = walls.find((w) => Math.hypot(w.mid[0] - mid[0], w.mid[1] - mid[1]) < 0.15);
    if (same) same.count++;
    else walls.push({ mid, r, count: 1 });
  }
  const gap = data.spots.gapPosts;
  const middle = [(gap[0][0] + gap[1][0]) / 2, (gap[0][2] + gap[1][2]) / 2];
  solid.rails = walls.filter((w) => Math.hypot(w.mid[0] - middle[0], w.mid[1] - middle[1]) > 0.3).map((w) => w.r);
  // Posts in the middle of others' caps come up twice.
  solid.circles = solid.circles.filter((c, i, list) => list.findIndex((o) => Math.hypot(o[0] - c[0], o[1] - c[1]) < 0.05) === i);

  // Fill the gaps between the picture's patches before shrinking it.
  const texture = node.getMesh().listPrimitives()[0].getMaterial().getBaseColorTexture();
  const { data: rgb, w, h } = await pixels(texture);
  const covered = new Uint8Array(w * h);
  const uv = mesh.attrs.TEXCOORD_0.list;
  for (let i = 0; i < mesh.idx.length; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => [uv[mesh.idx[i + k] * 2] * w - 0.5, uv[mesh.idx[i + k] * 2 + 1] * h - 0.5]);
    const det = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]);
    if (Math.abs(det) < 1e-9) continue;
    for (let y = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1]))); y <= Math.min(h - 1, Math.ceil(Math.max(a[1], b[1], c[1]))); y++)
      for (let x = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0]))); x <= Math.min(w - 1, Math.ceil(Math.max(a[0], b[0], c[0]))); x++) {
        const s = ((b[1] - c[1]) * (x - c[0]) + (c[0] - b[0]) * (y - c[1])) / det, t = ((c[1] - a[1]) * (x - c[0]) + (a[0] - c[0]) * (y - c[1])) / det;
        if (s > -0.001 && t > -0.001 && s + t < 1.001) covered[y * w + x] = 1;
      }
  }
  // Keep the bake's own bleed where it isn't black.
  const bad = covered.map((c, i) => (!c && rgb[i * 3] + rgb[i * 3 + 1] + rgb[i * 3 + 2] < 60 ? 1 : 0));
  await save(texture, paintOver(rgb, w, h, bad), w, h, 1024);
  write(farm, node, mesh, kept, { _POP: { size: 2, list: pop } });
  console.log("boards:", mesh.idx.length / 3, "->", kept.length / 3);
}

{
  // The ground is baked black where things stand on it and round its edge, under the snow field.
  const node = named(farm, "Farm ground");
  const texture = node.getMesh().listPrimitives()[0].getMaterial().getBaseColorTexture();
  const { data: rgb, w, h } = await pixels(texture);
  const bad = new Uint8Array(w * h);
  for (let i = 0; i < bad.length; i++) bad[i] = rgb[i * 3] + rgb[i * 3 + 1] + rgb[i * 3 + 2] < 110 ? 1 : 0;
  grow(bad, w, h, 7);
  const rim = Math.round(w * 0.0185);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (Math.min(x, y, w - 1 - x, h - 1 - y) < rim) bad[y * w + x] = 1;
  }
  await save(texture, paintOver(rgb, w, h, bad), w, h, 1024);
}
{
  // The ground comes as an even grid. Flat stretches need few triangles: nothing moves more than 1 cm.
  const ground = named(farm, "Farm ground");
  const mesh = read(ground, ["TEXCOORD_0"]);
  const [kept] = MeshoptSimplifier.simplify(mesh.idx, mesh.pos, 3, 0, 0.01, ["LockBorder", "ErrorAbsolute"]);
  console.log("ground:", mesh.idx.length / 3, "->", write(farm, ground, mesh, [...kept]));

  // The snow round it runs on far past the card, which cuts it off, and under the ground. Only the strip
  // between the ground's edge and the board's edge (INNER in src/card.ts) ever shows.
  const node = named(farm, "Farm snow field");
  const snow = read(node, ["COLOR_0"]);
  const { list, size } = snow.attrs.COLOR_0;
  // The page lifts the dark points to the usual brightness (evenOut in src/world/Land.tsx). Do it here, where
  // the usual is still that of the whole field.
  const sum = (v) => list[v * size] + list[v * size + 1] + list[v * size + 2];
  const usual = [...Array(snow.n).keys()].sort((x, y) => sum(x) - sum(y))[Math.floor(snow.n * 0.75)];
  const floor = [0, 1, 2].map((k) => list[usual * size + k] * 0.97);
  for (let v = 0; v < snow.n; v++) for (let k = 0; k < 3; k++) list[v * size + k] = Math.max(floor[k], list[v * size + k]);
  const [x, z] = [(v) => snow.pos[v * 3], (v) => snow.pos[v * 3 + 2]];
  const all = (t, test) => t.every(test);
  // It laps over the ground's edge in places, so what goes is well inside that edge.
  const INSIDE = { x: 15.2, z0: -11.8, z1: 3.8 };
  const strip = [];
  for (let i = 0; i < snow.idx.length; i += 3) {
    const t = [...snow.idx.slice(i, i + 3)];
    const past = all(t, (v) => x(v) < -17.5) || all(t, (v) => x(v) > 17.5) || all(t, (v) => z(v) < -15.8) || all(t, (v) => z(v) > 7.8);
    const under = all(t, (v) => Math.abs(x(v)) < INSIDE.x && z(v) > INSIDE.z0 && z(v) < INSIDE.z1);
    if (!past && !under) strip.push(...t);
  }
  const [flat] = MeshoptSimplifier.simplify(Uint32Array.from(strip), snow.pos, 3, 0, 0.01, ["ErrorAbsolute"]);
  console.log("snow field:", snow.idx.length / 3, "->", strip.length / 3, "->", write(farm, node, snow, [...flat]), floor);
}
// The barn's doors slide, so they stay where they are and only lose triangles.
for (const node of farm.getRoot().listNodes().filter((n) => /barn door/i.test(n.getName()) && n.getMesh())) {
  const prim = node.getMesh().listPrimitives()[0];
  const attr = prim.getAttribute("TEXCOORD_0") ? "TEXCOORD_0" : "COLOR_0";
  const mesh = read(node, [attr]);
  const kept = simplify(mesh, mesh.idx, KEEP.door, attr, attr === "TEXCOORD_0" ? 2 : 0.6);
  prim.setIndices(farm.createAccessor().setType("SCALAR").setArray(Uint16Array.from(kept)).setBuffer(farm.getRoot().listBuffers()[0]));
  console.log(node.getName(), mesh.idx.length / 3, "->", kept.length / 3);
}
// The sky never shows: the card lies on a table.
named(farm, "Farm sky")?.dispose();
// A hair past the picture's edge keeps the packing from working: bring those points in.
for (const mesh of farm.getRoot().listMeshes()) {
  const uv = mesh.listPrimitives()[0].getAttribute("TEXCOORD_0");
  if (uv) uv.setArray(Float32Array.from({ length: uv.getCount() * 2 }, (_, i) => Math.min(1, Math.max(0, uv.getElement(i >> 1, [])[i & 1])))).setNormalized(false);
}
tidyFence(farm, data.spots.barn);
await finish(farm, "farm.glb");

// ---------------------------------------------------------------- Naji

{
  // Only the coat's picture changes. His shape, bones and moves are packed better by Blender's
  // export than they would be written again, so the new picture is swapped into the file as it is.
  const file = readFileSync(join(from, "naji.glb"));
  const jsonLength = file.readUInt32LE(12);
  const gltf = JSON.parse(file.toString("utf8", 20, 20 + jsonLength));
  if (gltf.asset.extras?.slim) throw new Error("naji.glb is already slim: point this at Blender's own files");
  gltf.asset.extras = { slim: true };
  const bin = file.subarray(28 + jsonLength);
  const view = gltf.bufferViews[gltf.images.find((i) => i.name === "naji-coat").bufferView];
  const start = view.byteOffset ?? 0, end = Math.ceil((start + view.byteLength) / 4) * 4;
  const picture = await sharp(bin.subarray(start, start + view.byteLength)).resize({ width: 1024, kernel: "lanczos3" }).webp({ quality: 78, effort: 6 }).toBuffer();
  const pad = (b, fill) => Buffer.concat([b, Buffer.alloc((4 - (b.length % 4)) % 4, fill)]);
  const middle = pad(picture, 0);
  view.byteLength = picture.length;
  const body = Buffer.concat([bin.subarray(0, start), middle, bin.subarray(end)]);
  for (const v of gltf.bufferViews)
    for (const range of [v, ...Object.values(v.extensions ?? {})])
      if ((gltf.buffers[range.buffer].uri ?? range.buffer) === 0 && (range.byteOffset ?? 0) >= end) range.byteOffset += middle.length - (end - start);
  gltf.buffers[0].byteLength = body.length;
  const json = pad(Buffer.from(JSON.stringify(gltf)), 0x20);
  const head = (length, type) => { const b = Buffer.alloc(8); b.writeUInt32LE(length, 0); b.writeUInt32LE(type, 4); return b; };
  const glb = Buffer.concat([file.subarray(0, 12), head(json.length, 0x4e4f534a), json, head(body.length, 0x004e4942), body]);
  glb.writeUInt32LE(glb.length, 8);
  writeFileSync(join(to, "naji.glb"), glb);
  console.log(`naji.glb: ${kb(join(from, "naji.glb"))} -> ${kb(join(to, "naji.glb"))} KB`);
}

writeFileSync(join(to, "scene.json"), JSON.stringify({ ...data, solid }));
console.log("solid:", solid.circles.length, "round,", solid.rails.length, "rails,", solid.bales.length, "bales ->", resolve(to));
