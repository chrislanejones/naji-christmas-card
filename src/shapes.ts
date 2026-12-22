// Small helpers to build things out of plain shapes, each with its own color (Barrow.tsx, Trailer.tsx).
import { BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, CylinderGeometry, Float32BufferAttribute, Quaternion, TubeGeometry, Vector3 } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

/** Puts simple shapes together into one, each with its own color. */
export function maker() {
  const at: number[] = [], color: number[] = [];
  const c = new Color();
  const quad = (p: Vector3[], paint: string, shade = 1) => {
    c.set(paint).multiplyScalar(shade);
    for (const i of [0, 1, 2, 0, 2, 3]) {
      at.push(p[i].x, p[i].y, p[i].z);
      color.push(c.r, c.g, c.b);
    }
  };
  return {
    quad,
    /** A square stick from a to b. */
    stick(a: Vector3, b: Vector3, thick: number, paint: string) {
      const way = b.clone().sub(a).normalize();
      const u = new Vector3().crossVectors(way, Math.abs(way.y) > 0.9 ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0)).normalize().multiplyScalar(thick / 2);
      const v = new Vector3().crossVectors(u, way).normalize().multiplyScalar(thick / 2);
      const ring = (p: Vector3) => [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([s, t]) => p.clone().addScaledVector(u, s).addScaledVector(v, t));
      const [p, q] = [ring(a), ring(b)];
      for (let k = 0; k < 4; k++) quad([p[k], p[(k + 1) % 4], q[(k + 1) % 4], q[k]], paint);
      quad([p[3], p[2], p[1], p[0]], paint);
      quad(q, paint);
    },
    done() {
      const shape = new BufferGeometry();
      shape.setAttribute("position", new Float32BufferAttribute(at, 3));
      shape.setAttribute("color", new Float32BufferAttribute(color, 3));
      shape.computeVertexNormals();
      return shape;
    },
  };
}
export const V = (x: number, y: number, z: number) => new Vector3(x, y, z);

/** The same steady "random" numbers every time, so a reload looks the same. */
export const rough = (n: number) => (Math.abs(Math.sin(n * 127.1) * 43758.5453) % 1);

/** Paints a finished shape: one color, or one for each point. */
export function painted(shape: BufferGeometry, paint: string | ((p: Vector3, i: number) => Color)) {
  const at = shape.getAttribute("position"), color = new Float32Array(at.count * 3), p = new Vector3(), one = new Color();
  if (typeof paint === "string") one.set(paint);
  for (let i = 0; i < at.count; i++) (typeof paint === "string" ? one : paint(p.fromBufferAttribute(at, i), i)).toArray(color, i * 3);
  shape.setAttribute("color", new BufferAttribute(color, 3));
  shape.deleteAttribute("uv");
  return shape;
}
/** A round rod from a to b. */
export function rod(a: Vector3, b: Vector3, r: number, paint: string, sides = 7, end = r) {
  const shape = new CylinderGeometry(end, r, a.distanceTo(b), sides, 1);
  const turn = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), b.clone().sub(a).normalize());
  return painted(shape.applyQuaternion(turn).translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2), paint);
}
/** A bent pipe through these spots, in so many steps. */
export const pipe = (spots: Vector3[], r: number, paint: string, steps = spots.length * 4, sides = 6) => painted(new TubeGeometry(new CatmullRomCurve3(spots, false, "catmullrom", 0.12), steps, r, sides), paint);

/** Many shapes in one, for one draw. */
export const joined = (parts: BufferGeometry[]) => {
  const shape = mergeGeometries(parts.map((p) => (p.index ? p.toNonIndexed() : p)));
  for (const p of parts) p.dispose();
  return shape;
};

/** More steps between the ones given, each number on a smooth curve through them (Catmull-Rom). */
export function curved<T extends Record<string, number>>(steps: T[], each: number): T[] {
  const out: T[] = [];
  for (let i = 0; i < steps.length - 1; i++) for (let k = 0; k < each; k++) {
    const t = k / each, all = [steps[Math.max(0, i - 1)], steps[i], steps[i + 1], steps[Math.min(steps.length - 1, i + 2)]];
    out.push(Object.fromEntries(Object.keys(steps[i]).map((key) => {
      const [a, b, c, d] = all.map((s) => s[key]);
      return [key, b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)))];
    })) as T);
  }
  out.push(steps[steps.length - 1]);
  return out;
}
