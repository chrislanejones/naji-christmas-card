// One hay bale: a pressed block of straw with soft edges, two strings of twine pulled tight round it the long way,
// loose straws sticking out, and a pillow of snow that hangs a little over the sides.
// The straw itself is a picture drawn here as it loads (no download). The farm's bales (world/Land.tsx), the two on the
// trailer (Trailer.tsx) and the slices a broken one leaves (hay.ts) all use it.
import { BufferGeometry, CanvasTexture, Color, Float32BufferAttribute, Matrix4, SRGBColorSpace, Vector3, type Mesh } from "three";
import { SUN } from "./air";
import type { Bale } from "./scene";
import { joined, rough, V } from "./shapes";

const SNOW = "#f4f8fc", TWINE = "#c9702f", STRAW = "#e9c983";
const WIDE = 1024, HIGH = 512;
/** Where each part of the picture is, in dots: x, y, wide, high. */
const SIDE = [0, 0, 768, 384], END = [780, 0, 244, 224], PLAIN = [1000, 490];
const spot = ([x, y, w, h]: number[], u: number, v: number) => [(x + 5 + u * (w - 10)) / WIDE, 1 - (y + 5 + (1 - v) * (h - 10)) / HIGH];
/** On the long sides and the top: u along it, v up. On its ends, and on a slice: u across, v up. All 0 to 1. */
export const onSide = (u: number, v: number) => spot(SIDE, u, v);
export const onEnd = (u: number, v: number) => spot(END, u, v);
/** Plain white, for what has a color of its own. */
export const PAPER = [PLAIN[0] / WIDE, 1 - PLAIN[1] / HIGH];

let picture: CanvasTexture | undefined;
export function strawPicture() {
  if (picture) return picture;
  const canvas = document.createElement("canvas");
  canvas.width = WIDE;
  canvas.height = HIGH;
  const pen = canvas.getContext("2d")!;
  let seed = 11;
  const rand = (a: number, b: number) => a + ((seed = (seed * 16807) % 2147483647) / 2147483647) * (b - a);
  const straws = (n: number, [x, y, w, h]: number[], long: [number, number], lean: () => number, light: [number, number], thick: [number, number]) => {
    for (let i = 0; i < n; i++) {
      const cx = x + rand(0, w), cy = y + rand(0, h), a = lean(), l = rand(...long) / 2, dx = Math.cos(a) * l, dy = Math.sin(a) * l, sag = rand(-5, 5);
      // Mostly gold, now and then a green one that kept its summer.
      const green = rand(0, 1) < 0.09;
      pen.strokeStyle = green ? `hsl(${rand(54, 68)} ${rand(28, 40)}% ${rand(...light) * 0.86}%)` : `hsl(${rand(35, 45)} ${rand(44, 66)}% ${rand(...light)}%)`;
      pen.lineWidth = rand(...thick);
      pen.beginPath();
      pen.moveTo(cx - dx, cy - dy);
      pen.quadraticCurveTo(cx - dy / l * sag, cy + dx / l * sag, cx + dx, cy + dy);
      pen.stroke();
    }
  };
  const within = (r: number[], draw: () => void) => {
    pen.save();
    pen.beginPath();
    pen.rect(r[0], r[1], r[2], r[3]);
    pen.clip();
    draw();
    pen.restore();
  };
  pen.lineCap = "round";
  within(SIDE, () => {
    pen.fillStyle = "#6f4f1f";
    pen.fillRect(...(SIDE as [number, number, number, number]));
    const up = () => Math.PI / 2 + rand(-0.75, 0.75), any = () => rand(0, Math.PI);
    straws(1500, SIDE, [26, 80], up, [30, 50], [1.5, 3.4]);
    straws(1300, SIDE, [22, 80], up, [46, 68], [1.2, 2.8]);
    // The slices it was pressed from: a dark, ragged line between each two.
    const SLICES = 10;
    for (let k = 1; k < SLICES; k++) {
      const x = (k * SIDE[2]) / SLICES + rand(-9, 9);
      for (const [thick, dark] of [[13, 0.16], [6, 0.26], [2.4, 0.5]]) {
        pen.strokeStyle = `rgba(48,28,8,${dark})`;
        pen.lineWidth = thick;
        pen.beginPath();
        for (let y = -10; y <= SIDE[3] + 10; y += 24) pen.lineTo(x + 7 * Math.sin(y * 0.021 + k * 2.1) + 5 * (rough(k * 31 + y) - 0.5), y);
        pen.stroke();
      }
    }
    straws(360, SIDE, [24, 90], up, [58, 78], [1.1, 2.4]);
    straws(150, SIDE, [40, 120], any, [62, 82], [1.1, 2.2]);
  });
  within(END, () => {
    // Its end is one slice seen flat: straw lying every way.
    pen.fillStyle = "#74531f";
    pen.fillRect(...(END as [number, number, number, number]));
    const any = () => rand(0, Math.PI);
    straws(520, END, [24, 76], any, [32, 52], [1.4, 3]);
    straws(480, END, [20, 80], any, [48, 70], [1.1, 2.5]);
    straws(130, END, [26, 96], any, [62, 82], [1, 2.1]);
  });
  pen.fillStyle = "#fff";
  pen.fillRect(PLAIN[0] - 24, PLAIN[1] - 22, 48, 44);
  picture = new CanvasTexture(canvas);
  picture.colorSpace = SRGBColorSpace;
  picture.anisotropy = 8;
  return picture;
}

/** Collects triangles with a color and a place in the picture. They always face away from the bale's middle. */
function sheet() {
  const at: Vector3[] = [], uv: number[] = [], color: number[] = [], c = new Color();
  const tri = (p: Vector3[], uvs: number[][], paint: string, shades: number[]) => {
    const n = p[1].clone().sub(p[0]).cross(p[2].clone().sub(p[0])), mid = p[0].clone().add(p[1]).add(p[2]);
    for (const i of n.dot(mid) < 0 ? [0, 2, 1] : [0, 1, 2]) {
      at.push(p[i]);
      uv.push(uvs[i][0], uvs[i][1]);
      c.set(paint).multiplyScalar(shades[i]).toArray(color, color.length);
    }
  };
  return {
    tri,
    quad(p: Vector3[], uvs: number[][], paint: string, shades = [1, 1, 1, 1]) {
      const pick = <T>(all: T[], ...i: number[]) => i.map((k) => all[k]);
      tri(pick(p, 0, 1, 2), pick(uvs, 0, 1, 2), paint, pick(shades, 0, 1, 2));
      tri(pick(p, 0, 2, 3), pick(uvs, 0, 2, 3), paint, pick(shades, 0, 2, 3));
    },
    done() {
      // Round where faces meet softly, sharp where they don't.
      const faces: Vector3[] = [], met = new Map<string, Vector3[]>(), key = (p: Vector3) => `${Math.round(p.x * 2e3)},${Math.round(p.y * 2e3)},${Math.round(p.z * 2e3)}`;
      for (let i = 0; i < at.length; i += 3) {
        const n = at[i + 1].clone().sub(at[i]).cross(at[i + 2].clone().sub(at[i]));
        faces.push(n);
        for (let k = 0; k < 3; k++) met.set(key(at[i + k]), [...(met.get(key(at[i + k])) ?? []), n]);
      }
      const normal = at.flatMap((p, i) => {
        const own = faces[Math.floor(i / 3)], sum = new Vector3();
        for (const n of met.get(key(p))!) if (n.dot(own) > 0.35 * n.length() * own.length()) sum.add(n);
        return sum.normalize().toArray();
      });
      const shape = new BufferGeometry();
      shape.setAttribute("position", new Float32BufferAttribute(at.flatMap((p) => p.toArray()), 3));
      shape.setAttribute("normal", new Float32BufferAttribute(normal, 3));
      shape.setAttribute("color", new Float32BufferAttribute(color, 3));
      shape.setAttribute("uv", new Float32BufferAttribute(uv, 2));
      return shape;
    },
  };
}

/** A bale round 0, 0, 0: x across, y up, z along. `half` is half its size, `own` makes each a little different. */
export function baleShape(half: Vector3, own: number) {
  const { x: w, y: h, z: l } = half, r = 0.05, t = h * 0.52, m = sheet();
  const some = (n: number, by: number) => (rough(own * 53.7 + n) - 0.5) * by;
  // Slices across it: round the edge, with a dent at the height of each string. The ends are a little smaller.
  const ring: number[][] = [[r - w, -h], [w - r, -h], [w, r - h], [w - 0.012, -t], [w - 0.012, t], [w, h - r], [w - r, h], [0, h + 0.008], [r - w, h], [-w, h - r], [0.012 - w, t], [0.012 - w, -t], [-w, r - h]];
  const N = ring.length, rows = [-1, -0.93, -0.42, 0.06, 0.5, 0.93, 1];
  const points = rows.map((z, i) => ring.map(([x, y], k) => {
    const end = i % (rows.length - 1) === 0, small = end ? 0.94 : 1, string = Math.abs(Math.abs(y) - t) < 1e-6;
    return V(x * small + (string ? 0 : some(i * 20 + k, 0.022)), y * small + (string || y < 0 ? 0 : some(i * 20 + k + 300, 0.02)), z * l + (Math.abs(z) > 0.9 ? 0 : some(i * 9, 0.05)));
  }));
  const shade = (p: Vector3) => 0.8 + 0.2 * Math.min(1, (p.y + h) / (0.9 * h)); // darker near the ground
  const flip = own % 2 ? -1 : 1;
  const place = (p: Vector3, top: boolean) => onSide(0.5 + (flip * p.z) / l / 2, Math.min(1, Math.max(0, 0.5 + (top ? p.x / w : p.y / h) / 2)));
  for (let i = 0; i < rows.length - 1; i++) for (let k = 0; k < N; k++) {
    const p = [points[i][k], points[i + 1][k], points[i + 1][(k + 1) % N], points[i][(k + 1) % N]];
    m.quad(p, p.map((q) => place(q, k === 0 || k === 6 || k === 7)), "#ffffff", p.map(shade));
  }
  for (const i of [0, rows.length - 1]) {
    const p = points[i], face = (q: Vector3) => onEnd(0.5 + q.x / w / 2, 0.5 + q.y / h / 2);
    for (const [a, b, c, d] of [[0, 1, 2, 12], [12, 2, 3, 11], [11, 3, 4, 10], [10, 4, 5, 9], [9, 5, 6, 8]]) {
      const q = [p[a], p[b], p[c], p[d]];
      m.quad(q, q.map(face), "#ffffff", q.map((s) => 0.96 * shade(s)));
    }
    m.tri([p[8], p[6], p[7]], [p[8], p[6], p[7]].map(face), "#ffffff", [1, 1, 1]);
  }
  // The twine: along both sides and over the ends.
  const paper = [PAPER, PAPER, PAPER, PAPER], thin = 0.0055;
  for (const [right, left] of [[3, 11], [4, 10]]) {
    const loop = [...points.map((p) => p[right].clone().add(V(0.005, 0, 0))), ...[...points].reverse().map((p) => p[left].clone().add(V(-0.005, 0, 0)))];
    for (const p of [loop[0], loop[loop.length - 1]]) p.z -= 0.005;
    for (const p of [loop[rows.length - 1], loop[rows.length]]) p.z += 0.005;
    loop.forEach((p, i) => {
      const q = loop[(i + 1) % loop.length], up = V(0, thin, 0);
      m.quad([p.clone().sub(up), q.clone().sub(up), q.clone().add(up), p.clone().add(up)], paper, TWINE, [0.62, 0.62, 1, 1]);
    });
  }
  // Loose straws: most along the edges, some on the sides.
  for (let i = 0; i < 56; i++) {
    const a = rough(own * 11 + i), b = rough(own * 17 + i * 3), s = i % 2 ? 1 : -1;
    const from = i < 24 ? V(s * (w - 0.015), (b < 0.6 ? 1 : -1) * (h - 0.03), (a * 2 - 1) * l * 0.95) // the long edges
      : i < 42 ? V((a * 2 - 1) * w * 0.9, (b * 2 - 1) * h * 0.9, s * l * 0.985) // the ends
        : V(s * (w - 0.012), (b * 2 - 1) * h * 0.85, (a * 2 - 1) * l * 0.9); // the sides
    const out = i >= 24 && i < 42 ? V(some(i, 1.6), some(i + 90, 1.4) - 0.2, s) : V(s, some(i, 1.8) - 0.25, some(i + 90, 2.2));
    const to = from.clone().addScaledVector(out.normalize(), 0.035 + 0.055 * rough(own + i * 7)), side = out.clone().cross(V(0.3, 1, 0.2)).normalize().multiplyScalar(0.0035);
    m.tri([from.clone().sub(side), from.clone().add(side), to], [PAPER, PAPER, PAPER], STRAW, [0.55, 0.55, 0.75 + 0.35 * b]);
  }
  return m.done();
}

/** The snow on top of it: thick and soft, its edge hanging down here more and there less. */
export function baleCap(half: Vector3, own: number) {
  const { x: w, y: h, z: l } = half, m = sheet(), us = [-1.05, -0.975, -0.42, 0.38, 0.975, 1.05], vs = [-1.03, -0.985, -0.62, -0.2, 0.24, 0.64, 0.985, 1.03];
  const grid = vs.map((v, j) => us.map((u, i) => {
    const n = rough(own * 71.3 + j * 8 + i), rim = i % 5 === 0 || j % 7 === 0, near = i === 1 || i === 4 || j === 1 || j === 6, corner = i % 5 === 0 && j % 7 === 0;
    const soft = corner ? 0.965 : 1; // round corners
    return V(u * soft * w, h + (rim ? -0.012 - 0.05 * n * n : near ? 0.05 + 0.014 * n : 0.07 + 0.024 * n), v * soft * l);
  }));
  const paper = [PAPER, PAPER, PAPER, PAPER];
  for (let j = 0; j < vs.length - 1; j++) for (let i = 0; i < us.length - 1; i++) m.quad([grid[j][i], grid[j + 1][i], grid[j + 1][i + 1], grid[j][i + 1]], paper, SNOW);
  return m.done();
}

/**
 * The farm's own bales, in place of the plain boxes in farm.glb: one shape, tagged the way pop.ts wants it.
 * Nothing lights the farm as it runs, so the sun is painted on here.
 */
export function restack(mesh: Mesh, bales: Bale[]) {
  const old = mesh.geometry, tag = old.getAttribute("_pop"), top = old.getAttribute("_cap");
  const snowy = new Set<number>(), foot = new Map<number, number>();
  for (let i = 0; i < tag.count; i++) {
    const b = Math.round(tag.getY(i) * 255);
    foot.set(b, tag.getX(i));
    if (top.getX(i) > 0.5) snowy.add(b);
  }
  const parts = bales.flatMap((b, i) => {
    const half = new Vector3(b.wide / 2, b.tall / 2, b.long / 2), stands = new Matrix4().makeRotationY(-b.turn).setPosition(...b.at);
    const covered = bales.some((o) => o.at[1] - b.at[1] > 0.3 && Math.hypot(o.at[0] - b.at[0], o.at[2] - b.at[2]) < 0.95);
    return [baleShape(half, i + 1), ...(snowy.has(i) ? [baleCap(half, i + 1)] : [])].map((shape, cap) => {
      shape.applyMatrix4(stands);
      const n = shape.getAttribute("normal"), color = shape.getAttribute("color"), y = shape.getAttribute("position");
      for (let k = 0; k < n.count; k++) {
        const sun = Math.max(0, n.getX(k) * SUN.x + n.getY(k) * SUN.y + n.getZ(k) * SUN.z);
        const deep = covered && !cap ? 1 - 0.25 * Math.min(1, Math.max(0, (y.getY(k) - b.at[1]) / half.y)) : 1; // shaded by the one on it
        const lit = (cap ? 0.42 + 0.1 * n.getY(k) + 0.32 * sun : 0.5 + 0.12 * n.getY(k) + 0.62 * sun) * deep;
        // The shade is blue from the sky, the sun warm.
        color.setXYZ(k, color.getX(k) * lit * (0.94 + 0.08 * sun), color.getY(k) * lit * 0.98, color.getZ(k) * lit * (1.06 - 0.1 * sun));
      }
      shape.deleteAttribute("normal");
      shape.setAttribute("_pop", new Float32BufferAttribute(Array.from({ length: n.count }, () => [foot.get(i) ?? 0, i / 255]).flat(), 2));
      shape.setAttribute("_cap", new Float32BufferAttribute(new Array(n.count).fill(cap), 1));
      return shape;
    });
  });
  mesh.updateWorldMatrix(true, false);
  mesh.geometry = joined(parts).applyMatrix4(new Matrix4().copy(mesh.matrixWorld).invert());
  old.dispose();
}
