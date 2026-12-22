// Tidies the white fence in farm.glb. slim.mjs calls it; on a farm that is already slim, run it by hand:
//
//   node fence.mjs ../public/farm.glb ../public/farm.glb
//
// - Posts and their caps come with rounded edges a few millimeters wide: 60 triangles each, and so thin in the
//   painted picture that dark dots leaked through. They become plain boxes with the same paint.
// - What nobody can see goes: the feet under the snow, and the ends of rails inside a post.
// - The gate's boards were all equally thick, so where they cross two faces lay in the same place and flickered.
//   The level ones are set back a little.
import { pathToFileURL } from "node:url";

const sub = (a, b) => a.map((v, k) => v - b[k]);
const add = (a, b, s = 1) => a.map((v, k) => v + b[k] * s);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };
const SET_BACK = 0.007;

export function tidyFence(doc, barn) {
  const node = doc.getRoot().listNodes().find((n) => n.getName() === "Farm boards");
  const prim = node.getMesh().listPrimitives()[0];
  const m = node.getWorldMatrix(); // moved and scaled, never turned
  const P = prim.getAttribute("POSITION"), U = prim.getAttribute("TEXCOORD_0"), old = prim.getIndices().getArray();
  const at = Array.from({ length: P.getCount() }, (_, i) => P.getElement(i, []).slice(0, 3).map((v, k) => v * m[k * 5] + m[12 + k]));
  const put = (i, p) => P.setElement(i, p.map((v, k) => Math.min(P.getNormalized() ? 1 : Infinity, Math.max(P.getNormalized() ? -1 : -Infinity, (v - m[12 + k]) / m[k * 5]))));
  const texture = prim.getMaterial().getBaseColorTexture().getSize();

  const parent = at.map((_, i) => i), find = (i) => { while (parent[i] !== i) i = parent[i] = parent[parent[i]]; return i; };
  const seen = new Map();
  at.forEach((p, i) => { const k = p.map((v) => Math.round(v * 2000)).join(); if (seen.has(k)) parent[find(i)] = find(seen.get(k)); else seen.set(k, i); });
  for (let i = 0; i < old.length; i += 3) { parent[find(old[i])] = find(old[i + 1]); parent[find(old[i + 1])] = find(old[i + 2]); }
  const found = new Map();
  for (let i = 0; i < old.length; i += 3) {
    const r = find(old[i]);
    if (!found.has(r)) found.set(r, []);
    found.get(r).push([old[i], old[i + 1], old[i + 2]]);
  }

  /**
   * The box a piece is, as three directions and how far it reaches along each. They come from its biggest triangles:
   * the slivers on the rounded edges point a few degrees off, which is a hand's width at the top of a post.
   */
  function boxOf(tris, own) {
    const faces = tris.map((t) => cross(sub(at[t[1]], at[t[0]]), sub(at[t[2]], at[t[0]]))).sort((a, b) => Math.hypot(...b) - Math.hypot(...a)).map(unit);
    const x = faces[0], side = faces.find((n) => Math.abs(dot(n, x)) < 0.05);
    if (!side) return null;
    const y = unit(add(side, x, -dot(side, x))), axes = [x, y, cross(x, y)];
    return { axes, lo: axes.map((n) => Math.min(...own.map((v) => dot(n, at[v])))), hi: axes.map((n) => Math.max(...own.map((v) => dot(n, at[v])))) };
  }

  const pieces = [...found.values()].map((tris) => {
    const own = [...new Set(tris.flat())];
    const lo = [0, 1, 2].map((k) => Math.min(...own.map((v) => at[v][k]))), hi = [0, 1, 2].map((k) => Math.max(...own.map((v) => at[v][k])));
    return { tris, own, lo, hi, mid: lo.map((v, k) => (v + hi[k]) / 2), size: sub(hi, lo) };
  });
  const fence = pieces.filter((p) => Math.hypot(p.mid[0] - barn[0], p.mid[2] - barn[2]) > 5.4);
  const kept = pieces.filter((p) => !fence.includes(p)).flatMap((p) => p.tris.flat());
  const before = fence.reduce((t, p) => t + p.tris.length, 0);
  let after = 0, boxes = 0, ends = 0, back = 0;
  const posts = fence.filter((p) => p.size[1] > 0.9 && p.size[0] < 0.4 && p.size[2] < 0.4).map((p) => boxOf(p.tris, p.own)).filter(Boolean);
  const inPost = (p) => posts.some((q) => q.axes.every((n, k) => dot(n, p) > q.lo[k] + 0.004 && dot(n, p) < q.hi[k] - 0.004));

  for (const p of fence) {
    const box = boxOf(p.tris, p.own);
    let out = p.tris;
    if (box && p.tris.length === 60) {
      const corners = [], quads = [];
      for (let k = 0; k < 3; k++) for (const way of [1, -1]) {
        const n = box.axes[k].map((v) => v * way), u = (k + 1) % 3, w = (k + 2) % 3;
        if (n[1] < -0.9 && p.size[1] > 0.9) continue; // a post's foot
        // The side's biggest triangle says where in the picture each spot on it is. Stay inside what was painted.
        const flat = p.tris.map((t) => { const c = cross(sub(at[t[1]], at[t[0]]), sub(at[t[2]], at[t[0]])); return { t, area: Math.hypot(...c), n: unit(c) }; }).filter((f) => dot(f.n, n) > 0.98).sort((a, b) => b.area - a.area);
        const [A, B, C] = flat[0].t, uv = [A, B, C].map((v) => U.getElement(v, []));
        const flatAt = (q) => [dot(box.axes[u], q), dot(box.axes[w], q)];
        const [pa, pb, pc] = [A, B, C].map((v) => flatAt(at[v]));
        const e = [pb[0] - pa[0], pb[1] - pa[1]], f = [pc[0] - pa[0], pc[1] - pa[1]], det = e[0] * f[1] - e[1] * f[0];
        const picture = ([x, y]) => { const i = ((x - pa[0]) * f[1] - (y - pa[1]) * f[0]) / det, j = (e[0] * (y - pa[1]) - e[1] * (x - pa[0])) / det; return [0, 1].map((c) => uv[0][c] + i * (uv[1][c] - uv[0][c]) + j * (uv[2][c] - uv[0][c])); };
        const near = (v) => { const g = picture(flatAt(at[v])), h = U.getElement(v, []); return Math.abs(g[0] - h[0]) * texture[0] < 3 && Math.abs(g[1] - h[1]) * texture[1] < 3; };
        const painted = [...new Set(flat.filter((q) => q.t.every(near)).flatMap((q) => q.t))].map((v) => flatAt(at[v]));
        const lo = [0, 1].map((c) => Math.min(...painted.map((q) => q[c]))), hi = [0, 1].map((c) => Math.max(...painted.map((q) => q[c])));
        const first = corners.length;
        for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
          const spot = [[box.lo[u], box.hi[u]][i], [box.lo[w], box.hi[w]][j]];
          const inside = spot.map((v, c) => { const edge = Math.min(0.003, (hi[c] - lo[c]) / 4); return Math.min(hi[c] - edge, Math.max(lo[c] + edge, v)); });
          corners.push({ p: add(add(box.axes[k].map((v) => v * (way > 0 ? box.hi : box.lo)[k]), box.axes[u], spot[0]), box.axes[w], spot[1]), uv: picture(inside) });
        }
        quads.push(way > 0 ? [first, first + 1, first + 2, first + 3] : [first + 3, first + 2, first + 1, first]);
      }
      // The new corners take over the piece's own points, which already know when to pop up.
      if (p.own.length < corners.length) throw new Error("not enough points");
      corners.forEach((c, i) => { put(p.own[i], c.p.map((v) => Math.round(v * 1e5) / 1e5)); // sides that meet must land on the same spot, or dots of light show through
        U.setElement(p.own[i], c.uv); });
      out = quads.flatMap(([a, b, c, d]) => [[a, b, c], [a, c, d]]).map((t) => t.map((i) => p.own[i]));
      boxes++;
    } else if (box && p.tris.length === 12) {
      const long = [0, 1, 2].reduce((a, b) => (box.hi[b] - box.lo[b] > box.hi[a] - box.lo[a] ? b : a));
      const isEnd = (t, d) => t.every((v) => Math.abs(dot(box.axes[long], at[v]) - d) < 0.01);
      for (const d of [box.lo[long], box.hi[long]]) {
        const end = p.tris.filter((t) => isEnd(t, d));
        if (end.length === 2 && end.flat().every((v) => inPost(at[v]))) { out = out.filter((t) => !end.includes(t)); ends++; }
      }
      // The gate's level boards run into the ends of its upright ones.
      const gate = p.size[1] < 0.2 && fence.some((q) => q !== p && q.tris.length === 12 && q.size[1] > 0.9 && q.size[1] < 1.2 && [0, 2].every((k) => q.lo[k] > p.lo[k] - 0.12 && q.hi[k] < p.hi[k] + 0.12) && q.lo[1] < p.hi[1] && q.hi[1] > p.lo[1]);
      if (gate) {
        for (const v of p.own) {
          let q = at[v];
          for (const k of [0, 1, 2]) if (k !== long) q = add(q, box.axes[k], dot(box.axes[k], at[v]) > (box.lo[k] + box.hi[k]) / 2 ? -SET_BACK : SET_BACK);
          put(v, q);
        }
        back++;
      }
    }
    after += out.length;
    kept.push(...out.flat());
  }

  // Leave out the points nothing uses any more.
  const next = new Map(), index = kept.map((v) => { if (!next.has(v)) next.set(v, next.size); return next.get(v); });
  for (const name of prim.listSemantics()) {
    const a = prim.getAttribute(name), k = a.getElementSize(), list = a.getArray(), small = new list.constructor(next.size * k);
    for (const [v, i] of next) for (let j = 0; j < k; j++) small[i * k + j] = list[v * k + j];
    prim.setAttribute(name, a.clone().setArray(small));
  }
  prim.setIndices(prim.getIndices().clone().setArray(Uint16Array.from(index)));
  console.log(`fence: ${before} -> ${after} triangles (${boxes} plain boxes, ${ends} hidden ends, ${back} gate boards set back)`);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { NodeIO } = await import("@gltf-transform/core");
  const { ALL_EXTENSIONS } = await import("@gltf-transform/extensions");
  const { prune } = await import("@gltf-transform/functions");
  const { MeshoptDecoder, MeshoptEncoder } = await import("meshoptimizer");
  const { readFileSync } = await import("node:fs");
  await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder, "meshopt.encoder": MeshoptEncoder });
  const [, , from, to] = process.argv;
  const doc = await io.read(from);
  tidyFence(doc, JSON.parse(readFileSync(new URL("../public/scene.json", import.meta.url), "utf8")).spots.barn);
  await doc.transform(prune({ keepAttributes: true }));
  await io.write(to, doc);
}
