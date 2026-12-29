// The milk jug that floats in the water tank: a plastic gallon of whole milk, square with round corners, narrower toward its
// foot, its shoulders drawn in to a short neck with a blue cap. One corner is pinched in to make room for the handle and a
// hand. It takes the place of the file's plainer one, and moves with the ice the same way (pop.ts, ice.ts) until the tank
// goes over. After that he can knock it about (rolling.ts).
import { BufferAttribute, BufferGeometry, CanvasTexture, Color, Matrix4, Mesh, MeshBasicMaterial, SRGBColorSpace, Vector3 } from "three";
import { SUN } from "./air";
import { popUp } from "./pop";
import { FLOATS, HALF, LEANS, LONG } from "./rolling";

const AROUND = 48;
const CORNER = Math.PI / 4; // the handle's
const WHITE = "#f7f6ef", BLUE = "#1c9fd4";

/** Body rings from the bottom up: how high (meters), how wide, how square (2 round, more is squarer), and how far the handle's corner is pinched in. */
const RINGS = [
  [0, 0.52, 2.6, 0], [0.003, 0.66, 2.8, 0], [0.01, 0.77, 3, 0], [0.022, 0.845, 3.2, 0], [0.04, 0.895, 3.3, 0], [0.065, 0.94, 3.4, 0], [0.095, 0.98, 3.4, 0.01], [0.112, 0.995, 3.3, 0.08],
  [0.126, 1, 3.3, 0.22], [0.14, 1, 3.2, 0.36], [0.156, 0.99, 3.2, 0.44], [0.174, 0.97, 3.1, 0.47], [0.19, 0.935, 3, 0.47], [0.202, 0.885, 2.9, 0.45], [0.21, 0.83, 2.7, 0.42], [0.221, 0.7, 2.5, 0.34],
  [0.232, 0.55, 2.3, 0.22], [0.242, 0.4, 2.1, 0.08], [0.247, 0.32, 2, 0], [0.252, 0.295, 2, 0], [0.262, 0.29, 2, 0],
];

/** How far out its side is, this far round it, on a ring. */
function reach(a: number, [, wide, square, pinch]: number[]) {
  const off = Math.atan2(Math.sin(a - CORNER), Math.cos(a - CORNER));
  return HALF * wide * Math.pow(Math.abs(Math.cos(a)) ** square + Math.abs(Math.sin(a)) ** square, -1 / square) * (1 - pinch * Math.exp(-((off / 0.46) ** 2)));
}
/** The same at any height. */
function side(a: number, y: number) {
  const i = Math.min(RINGS.length - 2, Math.max(0, RINGS.findIndex(([h]) => h > y) - 1)), [low, high] = [RINGS[i], RINGS[i + 1]], k = (y - low[0]) / (high[0] - low[0]);
  return reach(a, low) * (1 - k) + reach(a, high) * k;
}

/** Its sticker: MILK, in blue, with a cow's black patches round it. */
function sticker() {
  const W = 320, H = 256, canvas = Object.assign(document.createElement("canvas"), { width: W, height: H }), c = canvas.getContext("2d")!;
  const ink = "#2d2b2e";
  c.fillStyle = ink;
  c.beginPath();
  c.roundRect(0, 0, W, H, 44);
  c.fill();
  c.beginPath();
  c.roundRect(11, 11, W - 22, H - 22, 34);
  c.fillStyle = "#ffffff";
  c.fill();
  c.clip();
  c.fillStyle = ink;
  for (const [x, y, w, h, turn] of [[268, 34, 62, 36, 0.4], [226, 24, 34, 22, -0.2], [30, 214, 66, 44, -0.5], [92, 238, 44, 24, 0.1], [300, 208, 40, 54, 0.2], [44, 44, 26, 17, 0.7], [70, 58, 17, 13, 0], [250, 240, 26, 16, 0]]) {
    c.beginPath();
    c.ellipse(x, y, w, h, turn, 0, Math.PI * 2);
    c.fill();
  }
  // Drawn, not typed, so it looks the same on every device.
  c.strokeStyle = "#1787c2";
  c.lineWidth = 21;
  c.lineJoin = c.lineCap = "round";
  const top = 92, foot = 172;
  for (const line of [[[52, foot], [52, top], [82, 140], [112, top], [112, foot]], [[148, top], [148, foot]], [[184, top], [184, foot], [218, foot]], [[250, top], [250, foot]], [[286, top], [252, 134], [288, foot]]]) {
    c.beginPath();
    line.forEach(([x, y], i) => (i ? c.lineTo(x - 8, y) : c.moveTo(x - 8, y)));
    c.stroke();
  }
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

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
  let last: number[] | null = null;
  for (const it of RINGS) {
    const [y] = it;
    const ring = Array.from({ length: AROUND + 1 }, (_, i) => {
      const a = (i / AROUND) * Math.PI * 2, r = reach(a, it), off = Math.atan2(Math.sin(a + CORNER), Math.cos(a + CORNER));
      // Its foot is notched beside the handle.
      const up = y < 0.05 ? 0.02 * (1 - y / 0.05) * Math.exp(-((off / 0.24) ** 2)) : 0;
      return put(Math.cos(a) * r, y + up, -Math.sin(a) * r, WHITE);
    });
    if (last) sew(ring, last);
    else lid(ring, 0, 0.006, 0, WHITE, true);
    last = ring;
  }
  // Its cap: a smooth band, then ribs for your fingers, and a flat top with a rim.
  let low: number[] | null = null;
  const top = LONG;
  for (const [y, r, ribs] of [[0.255, 0.0232, 0], [0.256, 0.0243, 0], [0.262, 0.0243, 0], [0.2625, 0.0236, 1], [top - 0.002, 0.023, 1], [top, 0.022, 0], [top, 0.0195, 0], [top - 0.0015, 0.019, 0]]) {
    const ring = Array.from({ length: 65 }, (_, i) => {
      const a = (i / 64) * Math.PI * 2, d = ribs && i % 2 ? r - 0.0009 : r;
      return put(Math.cos(a) * d, y, -Math.sin(a) * d, ribs && i % 2 ? "#1789b9" : BLUE);
    });
    if (low) sew(ring, low);
    low = ring;
  }
  lid(low!, 0, top - 0.0015, 0, "#35b2e2", true);
  // The handle, one piece with the rest: out of the shoulder, down along the corner where the body would have been, and back into it.
  const path = [[0.034, 0.234, 0.013], [0.05, 0.229, 0.0115], [0.065, 0.2195, 0.0105], [0.0765, 0.206, 0.01], [0.082, 0.188, 0.0098], [0.0835, 0.168, 0.0098], [0.084, 0.148, 0.0102], [0.082, 0.13, 0.0115], [0.076, 0.113, 0.014], [0.066, 0.098, 0.016]];
  let tube: number[] | null = null;
  path.forEach(([out, y, thick], k) => {
    const [a, b] = [path[Math.max(0, k - 1)], path[Math.min(path.length - 1, k + 1)]], long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const nx = -(b[1] - a[1]) / long, ny = (b[0] - a[0]) / long; // across it, away from the jug
    const ring = Array.from({ length: 17 }, (_, i) => {
      const t = (i / 16) * Math.PI * 2, u = Math.cos(t) * thick, w = Math.sin(t) * (thick + 0.0045), d = out + nx * u;
      return put(Math.cos(CORNER) * d - Math.sin(CORNER) * w, y + ny * u, -Math.sin(CORNER) * d - Math.cos(CORNER) * w, WHITE);
    });
    if (tube) sew(ring, tube);
    tube = ring;
  });

  const jug = new BufferGeometry();
  jug.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
  jug.setIndex(idx);
  // Its sticker, on two sides, so one of them shows from wherever you are.
  const label = new BufferGeometry(), at: number[] = [], uv: number[] = [], sheets: number[] = [];
  const ACROSS = 14, UP = 8;
  for (const front of [0, Math.PI]) {
    const first = at.length / 3;
    for (let j = 0; j <= UP; j++) for (let i = 0; i <= ACROSS; i++) {
      const y = 0.026 + (j / UP) * 0.078, a = front + (i / ACROSS - 0.5) * 1.32, r = side(a, y) + 0.0013;
      at.push(Math.cos(a) * r, y, -Math.sin(a) * r);
      uv.push(i / ACROSS, j / UP);
      if (i === ACROSS || j === UP) continue;
      const n = first + j * (ACROSS + 1) + i;
      sheets.push(n, n + 1, n + ACROSS + 1, n + 1, n + ACROSS + 2, n + ACROSS + 1);
    }
  }
  label.setAttribute("position", new BufferAttribute(new Float32Array(at), 3));
  label.setAttribute("uv", new BufferAttribute(new Float32Array(uv), 2));
  label.setIndex(sheets);

  /** Into the tank, lit, and marked as the ice's piece 0. */
  const finish = (part: BufferGeometry, colorOf: (i: number) => string) => {
    // It floats leaning, only its lowest edge under water, so you see the whole of it. Its handle is up and to one side, so it shows from the yard and from the lane.
    part.applyMatrix4(new Matrix4().compose(FLOATS, LEANS, new Vector3(1, 1, 1)));
    part.computeVertexNormals();
    const n = new Vector3(), c = new Color(), normals = part.getAttribute("normal"), count = normals.count;
    const colors = new Float32Array(count * 3), pops = new Float32Array(count * 2), mids = new Float32Array(count * 2);
    for (let i = 0; i < count; i++) {
      // Light goes a little way through the plastic, so its shady side is pale blue, not gray.
      const lit = Math.max(0, n.fromBufferAttribute(normals, i).dot(SUN)), up = 0.5 + 0.5 * n.y;
      c.set(colorOf(i));
      colors.set([c.r * (0.44 + 0.1 * up + 0.5 * lit), c.g * (0.49 + 0.12 * up + 0.42 * lit), c.b * (0.57 + 0.14 * up + 0.3 * lit)], i * 3);
      pops.set([pop.getX(was), pop.getY(was)], i * 2);
      mids.set([mid.getX(was), mid.getY(was)], i * 2);
    }
    part.setAttribute("color", new BufferAttribute(colors, 3));
    part.setAttribute("_pop", new BufferAttribute(pops, 2));
    part.setAttribute("_mid", new BufferAttribute(mids, 2));
    return part;
  };
  const mesh = new Mesh(finish(jug, (i) => paint[i]), ice.material);
  const { clippingPlanes } = ice.material as MeshBasicMaterial;
  const print = new Mesh(finish(label, () => "#ffffff"), popUp(new MeshBasicMaterial({ map: sticker(), alphaTest: 0.5, vertexColors: true, toneMapped: false, fog: false, clippingPlanes }), "ice"));
  mesh.name = "milk jug";
  for (const it of [mesh, print]) {
    it.frustumCulled = false;
    it.userData.painted = true;
  }
  return mesh.add(print);
}
