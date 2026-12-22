// The buckles on his blanket and halter, up close: cast brass frames with a tongue, the strap's end coming out under them with
// its holes, and the patch each one is stitched on with. Fast devices only: the plain square ones in his file are taken out,
// and these go in their places, held by the same bones.
import { BufferAttribute, BufferGeometry, DoubleSide, MeshStandardMaterial, SkinnedMesh, Vector3, type Mesh } from "three";
import { glowing } from "./glow";

const BRASS = [0.5, 0.31, 0.08], DARK = [0.012, 0.008, 0.007], WEB = [0.36, 0.01, 0.012], PATCH = [0.24, 0.006, 0.008], THREAD = [0.62, 0.52, 0.42];
type Spot = { at: Vector3; side: number; wide: number; tall: number; out: number; bones: number[]; weights: number[] };

/** The old buckles on this part: where each is and which bones hold it. Their triangles go. */
function takeOut(mesh: SkinnedMesh, brass: (i: number) => boolean) {
  const { position, skinIndex, skinWeight } = mesh.geometry.attributes, index = mesh.geometry.index!;
  const kept: number[] = [], groups: { lo: Vector3; hi: Vector3; first: number }[] = [], p = new Vector3();
  for (let t = 0; t < index.count; t += 3) {
    const three = [index.getX(t), index.getX(t + 1), index.getX(t + 2)];
    if (!three.every(brass)) {
      kept.push(...three);
      continue;
    }
    for (const i of three) {
      p.fromBufferAttribute(position, i);
      let g = groups.find(({ lo, hi }) => p.distanceTo(lo) < 0.12 && p.distanceTo(hi) < 0.12);
      if (!g) groups.push((g = { lo: p.clone(), hi: p.clone(), first: i }));
      g.lo.min(p);
      g.hi.max(p);
    }
  }
  mesh.geometry.setIndex(kept);
  return groups.map(({ lo, hi, first }): Spot => {
    const at = lo.clone().add(hi).multiplyScalar(0.5), side = Math.sign(at.x);
    const four = [0, 1, 2, 3], weights = four.map((k) => skinWeight.getComponent(first, k)), all = weights.reduce((a, b) => a + b, 0);
    return { at: at.setX(side > 0 ? lo.x : hi.x), side, wide: (hi.z - lo.z) / 2, tall: (hi.y - lo.y) / 2, out: hi.x - lo.x, bones: four.map((k) => skinIndex.getComponent(first, k)), weights: weights.map((w) => w / all) };
  });
}

function shape(spots: Spot[], strap: boolean) {
  const at: number[] = [], color: number[] = [], bones: number[] = [], weights: number[] = [], index: number[] = [];
  for (const s of spots) {
    const { wide: W, tall: H, out } = s, r = W * 0.2;
    // Across him, up, and out from him, measured from the strap he wears it on.
    const point = (u: number, v: number, n: number, c: number[]) => {
      at.push(s.at.x + s.side * n, s.at.y + v, s.at.z + u);
      color.push(...c);
      bones.push(...s.bones);
      weights.push(...s.weights);
      return at.length / 3 - 1;
    };
    const tri = (a: number, b: number, c: number) => (s.side > 0 ? index.push(a, c, b) : index.push(a, b, c));
    /** A round bar along a line, closed into a ring or not. `flat`: how far it stands out, against its width. */
    const bar = (line: number[][], thick: (i: number) => number, ring: boolean, flat: number) => {
      const first = at.length / 3, n = line.length, sides = 6;
      line.forEach(([u, v, up], i) => {
        const a = line[ring ? (i + n - 1) % n : Math.max(0, i - 1)], b = line[ring ? (i + 1) % n : Math.min(n - 1, i + 1)];
        const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, x = (b[1] - a[1]) / long, y = -(b[0] - a[0]) / long;
        for (let k = 0; k < sides; k++) {
          const w = (k / sides) * Math.PI * 2, d = Math.cos(w) * thick(i);
          point(u + x * d, v + y * d, up + Math.sin(w) * thick(i) * flat, BRASS);
        }
      });
      for (let i = 0; i < (ring ? n : n - 1); i++) for (let k = 0; k < sides; k++) {
        const a = first + i * sides + k, b = first + i * sides + ((k + 1) % sides), c = first + ((i + 1) % n) * sides + k, d = first + ((i + 1) % n) * sides + ((k + 1) % sides);
        tri(a, c, b);
        tri(b, c, d);
      }
    };
    /** A flat piece with these corners, this thick, its rim showing. */
    const flat = (corners: number[][], lo: number, hi: number, c: number[]) => {
      const top = corners.map(([u, v]) => point(u, v, hi, c)), up = corners.map(([u, v]) => point(u, v, hi, c)), down = corners.map(([u, v]) => point(u, v, lo, c));
      for (let k = 1; k < corners.length - 1; k++) tri(top[0], top[k], top[k + 1]);
      if (hi - lo > 1e-4) corners.forEach((_, k) => {
        const n = (k + 1) % corners.length;
        tri(up[k], down[k], up[n]);
        tri(up[n], down[k], down[n]);
      });
    };
    const mid = out * 0.72, w = W * 0.62;
    const frame: number[][] = [];
    for (const [x, y, from] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) for (const k of [0.5, 1.5, 2.5]) {
      const a = (from + k / 3) * (Math.PI / 2), c = r * 1.5;
      frame.push([x * (W - r - c) + Math.cos(a) * c, y * (H - r - c) + Math.sin(a) * c, mid]);
    }
    bar(frame, () => r, true, 0.72);
    if (!strap) { // on the halter: only the frame, small as it is, and its tongue
      bar([[0, H - r, mid + r], [0, 0, mid + r * 1.1], [0, -H + r * 0.6, mid + r * 0.9]], (i) => r * [0.8, 0.6, 0.45][i], false, 0.8);
      continue;
    }
    // The strap's end: over the strap itself, out under the bottom bar, cut to a point.
    const low = out * 0.42, high = out * 0.6, end = -H * 2.35;
    flat([[w, H * 0.75], [-w, H * 0.75], [-w, end + H * 0.3], [-w * 0.55, end], [w * 0.55, end], [w, end + H * 0.3]], low, high, WEB);
    for (const v of [-H * 1.42, -H * 1.9]) {
      const round = (size: number) => Array.from({ length: 8 }, (_, k) => [Math.cos((k / 8) * Math.PI * 2) * size, v + Math.sin((k / 8) * Math.PI * 2) * size]);
      flat(round(W * 0.17), high + out * 0.05, high + out * 0.05, BRASS);
      flat(round(W * 0.09), high + out * 0.09, high + out * 0.09, DARK);
    }
    // The patch that holds the top bar to the blanket, sewn down with a cross.
    flat([[w, H * 0.72], [w, H * 1.75], [-w, H * 1.75], [-w, H * 0.72]], 0, out * 0.98, PATCH);
    const up = out * 1.02, thin = W * 0.035;
    for (const x of [-1, 1]) flat([[-x * w * 0.75 - thin, H * 1.02], [-x * w * 0.75 + thin, H * 1.02], [x * w * 0.75 + thin, H * 1.64], [x * w * 0.75 - thin, H * 1.64]], up, up, THREAD);
    // The tongue: from the top bar, down through its hole, resting on the bottom bar.
    bar([[0, H * 0.74, mid + r * 0.5], [0, H * 0.3, mid + r * 0.75], [0, -H * 0.4, mid + r * 0.85], [0, -H + r * 0.7, mid + r * 1.05], [0, -H - r * 0.15, mid + r * 0.85]], (i) => r * [0.8, 0.62, 0.55, 0.5, 0.36][i], false, 0.8);
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(at), 3));
  g.setAttribute("color", new BufferAttribute(new Float32Array(color), 3));
  g.setAttribute("skinIndex", new BufferAttribute(new Uint8Array(bones), 4));
  g.setAttribute("skinWeight", new BufferAttribute(new Float32Array(weights), 4));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** Changes the buckles on one part of him, once. */
export function buckleUp(part: Mesh) {
  const mesh = part as SkinnedMesh;
  if (!mesh.isSkinnedMesh || mesh.userData.buckled || (mesh.name !== "hard" && mesh.name !== "cloth")) return;
  mesh.userData.buckled = true;
  const c = mesh.geometry.attributes.color, p = mesh.geometry.attributes.position, straps = mesh.name === "hard";
  const spots = takeOut(mesh, straps
    ? (i) => Math.abs(c.getX(i) - 0.5) < 0.03 && Math.abs(c.getY(i) - 0.31) < 0.03 && c.getZ(i) < 0.12
    : (i) => c.getX(i) < 0.2 && c.getY(i) > 0.4 * c.getX(i) && Math.abs(p.getX(i)) > 0.13 && Math.abs(p.getX(i)) < 0.15 && p.getZ(i) > 0.7 && p.getZ(i) < 0.76 && p.getY(i) > 0.27 && p.getY(i) < 0.325);
  if (!spots.length) return;
  const look = new MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: DoubleSide });
  look.name = "brass";
  glowing(look);
  const made = new SkinnedMesh(shape(spots, straps), look);
  made.name = "buckles";
  made.castShadow = made.receiveShadow = true;
  made.frustumCulled = false;
  made.position.copy(mesh.position);
  made.quaternion.copy(mesh.quaternion);
  made.scale.copy(mesh.scale);
  made.bindMode = mesh.bindMode;
  made.bind(mesh.skeleton, mesh.bindMatrix);
  mesh.parent!.add(made);
}
