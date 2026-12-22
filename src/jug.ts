// The milk jug that floats in the water tank: a plastic gallon, square with round corners, its shoulders drawn in to a
// short neck with a blue cap, and one corner pinched in to make room for the handle and a hand. It takes the place of the
// file's plainer one, and moves with the ice the same way (pop.ts, ice.ts).
import { BufferAttribute, BufferGeometry, Color, Euler, Matrix4, Mesh, Quaternion, Vector3 } from "three";
import { SUN } from "./air";
import { JUG } from "./ice";

const TALL = 0.27, HALF = 0.081; // meters: a touch bigger than life, to be seen from his back
const AROUND = 28;
const CORNER = Math.PI / 4; // the handle's

/** Body rings from the bottom up: how high, how wide, how square (1 round, more is squarer), and how far the handle's corner is pinched in. */
const RINGS = [
  [0, 0.8, 3.4, 0], [0.006, 0.93, 3.8, 0], [0.018, 1, 4.2, 0], [0.05, 0.985, 4.4, 0], [0.09, 1, 4.4, 0.02], [0.112, 0.995, 4.2, 0.16], [0.13, 0.99, 4, 0.36],
  [0.15, 0.965, 3.6, 0.47], [0.172, 0.88, 3.1, 0.5], [0.192, 0.74, 2.7, 0.46], [0.21, 0.55, 2.4, 0.34], [0.225, 0.37, 2.1, 0.16], [0.235, 0.275, 2, 0], [0.246, 0.26, 2, 0],
];

export function makeJug(ice: Mesh) {
  const shape = ice.geometry, pop = shape.getAttribute("_pop"), mid = shape.getAttribute("_mid"), index = shape.index;
  if (!pop || !mid || !index) return null;
  // Out with the old one: it is the ice's piece 0.
  const old = (i: number) => Math.floor(pop.getY(i) * 255 + 0.5) === 0;
  const left: number[] = [];
  let was = -1;
  for (let i = 0; i < index.count; i += 3) {
    const t = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
    if (old(t[0])) was = t[0];
    else left.push(...t);
  }
  if (was < 0) return null;
  shape.setIndex(left);

  const pos: number[] = [], paint: string[] = [], idx: number[] = [];
  const put = (x: number, y: number, z: number, color: string) => {
    pos.push(x, y, z);
    paint.push(color);
    return pos.length / 3 - 1;
  };
  const sew = (a: number[], b: number[]) => {
    for (let i = 0; i < a.length - 1; i++) idx.push(a[i], b[i], a[i + 1], a[i + 1], b[i], b[i + 1]);
  };
  const lid = (ring: number[], x: number, y: number, z: number, color: string, down = false) => {
    const m = put(x, y, z, color);
    for (let i = 0; i < ring.length - 1; i++) idx.push(...(down ? [m, ring[i], ring[i + 1]] : [m, ring[i + 1], ring[i]]));
  };
  // A little milk is still in it: whiter there than the empty plastic above.
  const MILK = "#fbfaf3", PLASTIC = "#dde6ea";
  let last: number[] | null = null;
  for (const [y, wide, square, pinch] of RINGS) {
    const ring = Array.from({ length: AROUND + 1 }, (_, i) => {
      const a = (i / AROUND) * Math.PI * 2, c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a));
      const off = Math.atan2(Math.sin(a - CORNER), Math.cos(a - CORNER));
      const r = HALF * wide * Math.pow(c ** square + s ** square, -1 / square) * (1 - pinch * Math.exp(-((off / 0.5) ** 2)));
      return put(Math.cos(a) * r, y, -Math.sin(a) * r, y < 0.1 ? MILK : PLASTIC);
    });
    if (last) sew(ring, last);
    else lid(ring, 0, 0.004, 0, MILK, true);
    last = ring;
  }
  // Its cap, with a ridge round the bottom.
  let low: number[] | null = null;
  for (const [y, r] of [[0.243, 0.0235], [0.247, 0.0245], [0.25, 0.0225], [0.266, 0.022], [TALL, 0.0195]]) {
    const ring = Array.from({ length: 17 }, (_, i) => put(Math.cos((i / 16) * Math.PI * 2) * r, y, -Math.sin((i / 16) * Math.PI * 2) * r, "#2a5fb0"));
    if (low) sew(ring, low);
    low = ring;
  }
  lid(low!, 0, TALL, 0, "#3b74c9", true);
  // The handle: out from under the neck, down along the corner, and back into the body, with room for fingers behind it.
  const path = [[0.026, 0.219], [0.05, 0.217], [0.074, 0.207], [0.09, 0.189], [0.0965, 0.166], [0.0965, 0.142], [0.092, 0.12], [0.084, 0.1]];
  let tube: number[] | null = null;
  path.forEach(([out, y], k) => {
    const [a, b] = [path[Math.max(0, k - 1)], path[Math.min(path.length - 1, k + 1)]], long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const nx = -(b[1] - a[1]) / long, ny = (b[0] - a[0]) / long; // across it, away from the jug
    const ring = Array.from({ length: 11 }, (_, i) => {
      const t = (i / 10) * Math.PI * 2, u = Math.cos(t) * 0.0115, w = Math.sin(t) * 0.0145, d = out + nx * u;
      return put(Math.cos(CORNER) * d - Math.sin(CORNER) * w, y + ny * u, -Math.sin(CORNER) * d - Math.cos(CORNER) * w, "#eef3f5");
    });
    if (tube) sew(ring, tube);
    tube = ring;
  });

  // MILK, printed in blue on every side. Next to the handle it keeps clear of the pinched corner.
  const LETTERS = [
    [0, 0, 0, 1], [0, 1, 0.42, 0.3], [0.42, 0.3, 0.84, 1], [0.84, 1, 0.84, 0], [1.24, 0, 1.24, 1], [1.64, 1, 1.64, 0], [1.64, 0.09, 2.14, 0.09], [2.48, 0, 2.48, 1], [2.48, 0.42, 2.98, 1], [2.62, 0.58, 3, 0],
  ];
  for (const [ox, oz] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
    const [ux, uz] = [oz, -ox], shift = ox - oz > 0 ? -0.011 * Math.sign(ux - uz) : 0;
    for (const [x0, y0, x1, y1] of LETTERS) {
      const long = Math.hypot(x1 - x0, y1 - y0), wx = (-(y1 - y0) / long) * 0.12, wy = ((x1 - x0) / long) * 0.12;
      const q = [[x0, y0, 1], [x0, y0, -1], [x1, y1, -1], [x1, y1, 1]].map(([x, y, e]) => {
        const u = (x + wx * e - 1.5) * 0.028 + shift;
        return put(ox * (HALF + 0.0015) + ux * u, 0.079 + (y + wy * e) * 0.03, oz * (HALF + 0.0015) + uz * u, "#1f55ad");
      });
      idx.push(q[0], q[1], q[2], q[0], q[2], q[3]);
    }
  }

  const jug = new BufferGeometry();
  jug.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
  jug.setIndex(idx);
  // It floats leaning, barely a fifth of it under water, its handle up and to one side, so it shows from the yard and from the lane.
  jug.applyMatrix4(new Matrix4().compose(new Vector3(JUG.x, JUG.y - 0.046, JUG.z), new Quaternion().setFromEuler(new Euler(-0.3, 3.9, 0.06)), new Vector3(1, 1, 1)));
  jug.computeVertexNormals();
  const n = new Vector3(), c = new Color(), sides = jug.getAttribute("normal"), count = sides.count;
  const colors = new Float32Array(count * 3), pops = new Float32Array(count * 2), mids = new Float32Array(count * 2);
  for (let i = 0; i < count; i++) {
    // Light goes a little way through the plastic, so its shady side is pale blue, not gray.
    const lit = Math.max(0, n.fromBufferAttribute(sides, i).dot(SUN)), up = 0.5 + 0.5 * n.y;
    c.set(paint[i]);
    colors.set([c.r * (0.44 + 0.1 * up + 0.5 * lit), c.g * (0.52 + 0.12 * up + 0.38 * lit), c.b * (0.63 + 0.15 * up + 0.24 * lit)], i * 3);
    pops.set([pop.getX(was), pop.getY(was)], i * 2);
    mids.set([mid.getX(was), mid.getY(was)], i * 2);
  }
  jug.setAttribute("color", new BufferAttribute(colors, 3));
  jug.setAttribute("_pop", new BufferAttribute(pops, 2));
  jug.setAttribute("_mid", new BufferAttribute(mids, 2));
  const mesh = new Mesh(jug, ice.material);
  mesh.name = "milk jug";
  mesh.frustumCulled = false;
  mesh.userData.painted = true;
  return mesh;
}
