// The muck barrow's looks (muck.ts is what it does): a green tray on one wheel, the heap, and the shovel. About 6,100
// triangles in four draws, for everyone.
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import {
  BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, CylinderGeometry, DoubleSide, DynamicDrawUsage, Float32BufferAttribute, InstancedMesh, LatheGeometry,
  Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, Quaternion, ShaderMaterial, TorusGeometry, TubeGeometry, Vector2, Vector3,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { LUMPS, type MuckBarrow } from "./muck";
import type { Farmland } from "./explore";
import { barnUp, pop } from "./pop";
import { level } from "./strong";

const GREEN = "#2f6b4c", DARK = "#24282b", WOOD = "#b98a56", STEEL = "#9aa3aa", SNOW = "#f4f8fc";

/** Puts simple shapes together into one, each with its own color. */
function maker() {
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
const V = (x: number, y: number, z: number) => new Vector3(x, y, z);

/** The same steady "random" numbers every time, so a reload looks the same. */
const rough = (n: number) => (Math.abs(Math.sin(n * 127.1) * 43758.5453) % 1);

/** Paints a finished shape: one color, or one for each point. */
function painted(shape: BufferGeometry, paint: string | ((p: Vector3, i: number) => Color)) {
  const at = shape.getAttribute("position"), color = new Float32Array(at.count * 3), p = new Vector3(), one = new Color();
  if (typeof paint === "string") one.set(paint);
  for (let i = 0; i < at.count; i++) (typeof paint === "string" ? one : paint(p.fromBufferAttribute(at, i), i)).toArray(color, i * 3);
  shape.setAttribute("color", new BufferAttribute(color, 3));
  shape.deleteAttribute("uv");
  return shape;
}
/** A round rod from a to b. */
function rod(a: Vector3, b: Vector3, r: number, paint: string, sides = 7, end = r) {
  const shape = new CylinderGeometry(end, r, a.distanceTo(b), sides, 1);
  const turn = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), b.clone().sub(a).normalize());
  return painted(shape.applyQuaternion(turn).translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2), paint);
}
/** A bent pipe through these spots. */
const pipe = (spots: Vector3[], r: number, paint: string) => painted(new TubeGeometry(new CatmullRomCurve3(spots, false, "catmullrom", 0.12), spots.length * 4, r, 6), paint);

/** One round the tray, seen from above: a box with round corners, 24 points. */
function ring(wide: number, back: number, front: number, corner: number, height: (z: number) => number) {
  return [[1, 1], [-1, 1], [-1, -1], [1, -1]].flatMap(([sx, sz], k) =>
    Array.from({ length: 6 }, (_, i) => {
      const a = ((k + i / 5) * Math.PI) / 2;
      const z = (sz > 0 ? front - corner : back + corner) + Math.sin(a) * corner;
      return V(sx * (wide - corner) + Math.cos(a) * corner, height(z), z);
    }),
  );
}
/** A smooth skin from ring to ring. */
function skin(rings: Vector3[][], bottom: boolean) {
  const at = rings.flat().flatMap((p) => [p.x, p.y, p.z]), index: number[] = [], n = rings[0].length;
  for (let r = 0; r + 1 < rings.length; r++) for (let k = 0; k < n; k++) {
    const [a, b] = [r * n + k, r * n + ((k + 1) % n)];
    index.push(a, a + n, b, b, a + n, b + n);
  }
  if (bottom) for (let k = 1; k + 1 < n; k++) index.push(0, k, k + 1);
  const shape = new BufferGeometry();
  shape.setAttribute("position", new Float32BufferAttribute(at, 3));
  shape.setIndex(index);
  shape.computeVertexNormals();
  return shape;
}

/** The wheel: a fat rubber tire with a tread, on a dished steel rim. Its middle is at 0, rolling along z. */
function wheelShapes() {
  // A true ring, so its outline is round, and rounder still where there is power to spare.
  const N = level === 0 ? 32 : 56, SMALL = level === 0 ? 8 : 12, FAR = 0.176, FAT = 0.07;
  const tire = new TorusGeometry(FAR, FAT, SMALL, N);
  const rubber = new Color("#1c1e1f"), mud = new Color("#6a5743");
  painted(tire, (p, i) => {
    const edge = (Math.hypot(p.x, p.y) - FAR) / FAT;
    return rubber.clone().lerp(mud, edge > 0.1 ? 0.22 * rough(Math.floor((i % (N + 1) % N) / 2)) : 0);
  });
  // The tread: small slanted lugs, left and right by turns, that stand 4 mm out of it.
  const lugs = maker(), LUGS = level === 0 ? 0 : 34;
  const spot = (turn: number, over: number, out: number) => {
    const r = FAR + Math.cos(over) * (FAT + out);
    return V(Math.cos(turn) * r, Math.sin(turn) * r, Math.sin(over) * (FAT + out));
  };
  for (let k = 0; k < LUGS; k++) for (const s of [-1, 1]) {
    const wide = (Math.PI * 2) / LUGS, a = (k + (s > 0 ? 0.5 : 0)) * wide, b = a + wide * 0.58, lean = wide * 0.45;
    const edge = (turn: number, out: number) => [0.06, 0.5, 0.95].map((over, n) => spot(turn + (lean * n) / 2, s * over, out));
    const [p, q, p0, q0] = [edge(a, 0.004), edge(b, 0.004), edge(a, -0.001), edge(b, -0.001)];
    for (const n of [0, 1]) {
      lugs.quad([p[n], q[n], q[n + 1], p[n + 1]], "#303435");
      lugs.quad([p0[n], p[n], p[n + 1], p0[n + 1]], "#0c0d0e");
      lugs.quad([q[n], q0[n], q0[n + 1], q[n + 1]], "#0c0d0e");
    }
  }
  const parts: BufferGeometry[] = LUGS ? [tire, lugs.done()] : [tire];
  const red = new Color("#b5322a"), steel = new Color("#8f979c");
  for (const s of [-1, 1]) {
    // From its middle out: the axle's nut, the hub, the deep dish, and the rolled edge that holds the tire.
    const profile = [[0, 0.088], [0.013, 0.088], [0.014, 0.076], [0.028, 0.074], [0.031, 0.05], [0.045, 0.034], [0.085, 0.018], [0.1, 0.024], [0.108, 0.046], [0.117, 0.052], [0.124, 0.044]];
    const dish = new LatheGeometry(profile.map(([r, y]) => new Vector2(r, y)), level === 0 ? 20 : 36);
    dish.rotateX((s * Math.PI) / 2);
    parts.push(painted(dish, (p) => {
      const r = Math.hypot(p.x, p.y);
      if (r < 0.02) return steel.clone();
      return red.clone().multiplyScalar(r > 0.035 && r < 0.105 ? 0.72 : 1.05); // darker down in the dish
    }));
  }
  parts.push(rod(V(0.098, 0.02, 0.03), V(0.108, 0.022, 0.062), 0.005, "#15181a", 6)); // the valve
  return parts.map((shape) => shape.rotateY(Math.PI / 2));
}

/** Its wheel is ahead (+z), its handles behind, its foot at 0. */
function barrowShape() {
  const parts: BufferGeometry[] = wheelShapes().map((shape) => shape.translate(0, 0.25, 0.86));
  // The tray: pressed steel, deep, higher in front, with a rolled lip. Muck has dried on low down.
  const slope = (high: number) => (z: number) => high + 0.06 * (z + 0.5) * Math.max(0, (high - 0.4) / 0.4);
  const lip = ring(0.445, -0.585, 0.7, 0.16, slope(0.806));
  const tray = skin([
    ring(0.17, -0.27, 0.2, 0.1, slope(0.4)),
    ring(0.225, -0.33, 0.29, 0.12, slope(0.425)),
    ring(0.27, -0.38, 0.37, 0.14, slope(0.49)),
    ring(0.35, -0.48, 0.52, 0.15, slope(0.65)),
    ring(0.42, -0.56, 0.665, 0.16, slope(0.8)),
    lip,
    ring(0.45, -0.59, 0.705, 0.16, slope(0.782)),
  ], true);
  const green = new Color(GREEN), rust = new Color("#7b4b2c"), muck = new Color("#4a3a29");
  parts.push(painted(tray, (p, i) => {
    const low = Math.max(0, 1 - (p.y - 0.4) / 0.2);
    return green.clone().multiplyScalar(0.88 + 0.2 * rough(i)).lerp(muck, low * 0.5 * rough(i + 9)).lerp(rust, i >= 120 && rough(i + 3) > 0.78 ? 0.6 : 0);
  }));
  // Snow lies along the lip, thicker here and there, and has slid off where he was last loaded.
  const snowy = Array.from({ length: 24 }, (_, i) => i).filter((i) => i !== 14 && i !== 15 && i !== 5);
  const m = maker();
  for (const i of snowy) {
    const [p, q] = [lip[i], lip[(i + 1) % 24]], [h, g] = [i, i + 1].map((k) => 0.014 + 0.02 * rough((k % 24) + 5));
    const side = (v: Vector3, by: number, up: number) => v.clone().multiply(V(by, 1, by)).add(V(0, up, 0));
    m.quad([side(p, 0.94, 0), side(q, 0.94, 0), side(q, 0.98, g), side(p, 0.98, h)], SNOW);
    m.quad([side(p, 0.98, h), side(q, 0.98, g), side(q, 1.02, 0), side(p, 1.02, 0)], SNOW, 0.95);
  }
  // Two long ash handles run from the axle under the tray and out behind, into rubber grips.
  for (const s of [-1, 1]) {
    m.stick(V(s * 0.115, 0.262, 0.93), V(s * 0.262, 0.385, -0.3), 0.044, WOOD);
    m.stick(V(s * 0.262, 0.385, -0.3), V(s * 0.297, 0.592, -1.02), 0.044, WOOD);
    parts.push(rod(V(s * 0.296, 0.588, -1.005), V(s * 0.307, 0.645, -1.22), 0.0325, DARK, 8, 0.029));
    // Bent steel legs, braced to the tray, and the plate that holds the axle.
    parts.push(pipe([V(s * 0.215, 0.39, 0.02), V(s * 0.255, 0.05, -0.22), V(s * 0.255, 0.016, -0.3), V(s * 0.255, 0.05, -0.38), V(s * 0.262, 0.4, -0.42)], 0.016, DARK));
    m.quad([V(s * 0.098, 0.2, 0.82), V(s * 0.098, 0.2, 0.9), V(s * 0.12, 0.31, 0.92), V(s * 0.12, 0.31, 0.8)], DARK);
    parts.push(rod(V(s * 0.185, 0.35, 0.36), V(s * 0.215, 0.5, 0.33), 0.012, DARK, 6)); // from the handle up to the tray
  }
  parts.push(rod(V(-0.255, 0.1, -0.24), V(0.255, 0.1, -0.24), 0.013, DARK, 6), rod(V(-0.14, 0.25, 0.86), V(0.14, 0.25, 0.86), 0.014, STEEL, 7));
  // The guard round the front of the wheel, to tip it over.
  parts.push(pipe([V(-0.13, 0.28, 0.9), V(-0.12, 0.34, 1.12), V(0, 0.35, 1.18), V(0.12, 0.34, 1.12), V(0.13, 0.28, 0.9)], 0.013, DARK));
  parts.push(m.done());
  return joined(parts);
}
const joined = (parts: BufferGeometry[]) => {
  const shape = mergeGeometries(parts.map((p) => (p.index ? p.toNonIndexed() : p)));
  for (const p of parts) p.dispose();
  return shape;
};

/** A sheet, bent as you like: u goes across it (-1 to 1) and v along it (0 to 1). */
function sheet(across: number, along: number, at: (u: number, v: number) => Vector3, paint: (u: number, v: number) => Color) {
  const spots: number[] = [], color: number[] = [], index: number[] = [];
  for (let j = 0; j <= along; j++) for (let i = 0; i <= across; i++) {
    const [u, v] = [(i / across) * 2 - 1, j / along], n = j * (across + 1) + i;
    spots.push(...at(u, v).toArray());
    color.push(...paint(u, v).toArray());
    if (i < across && j < along) index.push(n, n + across + 1, n + 1, n + 1, n + across + 1, n + across + 2);
  }
  const shape = new BufferGeometry();
  shape.setAttribute("position", new Float32BufferAttribute(spots, 3));
  shape.setAttribute("color", new Float32BufferAttribute(color, 3));
  shape.setIndex(index);
  shape.computeVertexNormals();
  return shape;
}

/** A stable scoop, lying along z with its blade in front and snow in it. */
function shovelShape() {
  const steel = new Color("#8d969b"), worn = new Color("#cdd3d6"), muck = new Color("#4a3a29"), snow = new Color(SNOW);
  const [from, to] = [0.38, 0.84];
  // The blade: round shoulders, sides that curl up, a cupped back, and a worn, slightly round edge in front.
  const wide = (v: number) => 0.165 * Math.min(1, 0.42 + 0.58 * Math.sqrt(Math.min(1, v / 0.16)));
  const blade = (u: number, v: number) => {
    const back = Math.max(0, 1 - v / 0.22) ** 2;
    return V(u * wide(v), -0.03 + 0.062 * Math.abs(u) ** 2.6 * (1 - 0.55 * v) + 0.045 * back - 0.012 * v, from + (to - from) * v - 0.035 * u * u * v);
  };
  const parts = [
    sheet(10, 9, blade, (u, v) => steel.clone().multiplyScalar(0.78 + 0.3 * Math.abs(u)).lerp(worn, v > 0.85 ? 0.85 : 0).lerp(muck, v > 0.4 && v < 0.85 ? 0.45 * rough(Math.round(u * 5) + v * 90) : 0)),
    // The snow in it: a low heap, thin at its edges.
    sheet(8, 6, (u, v) => {
      const p = blade(u * 0.8, 0.12 + 0.66 * v), heap = (1 - u * u) * Math.sin(Math.PI * v);
      return p.setY(p.y + 0.003 + 0.04 * heap * (0.75 + 0.5 * rough(Math.round(u * 4) + v * 60)));
    }, () => snow),
    // The socket runs down onto the blade, with two rivets through it.
    rod(V(0, 0.012, 0.2), V(0, 0.012, 0.36), 0.0235, "#7d868b", 12, 0.026),
    rod(V(0, 0.012, 0.36), V(0, -0.016, 0.56), 0.026, "#7d868b", 12, 0.004),
    ...[0.235, 0.3].map((z) => rod(V(0, 0.03, z), V(0, 0.041, z), 0.007, "#d5dadd", 6, 0.004)),
    // The handle, a little thicker in the middle, as ash ones are.
    rod(V(0, 0.004, -0.62), V(0, 0.012, -0.2), 0.0165, WOOD, 10, 0.0205),
    rod(V(0, 0.012, -0.2), V(0, 0.012, 0.21), 0.0205, WOOD, 10, 0.019),
    // The D: a steel collar, two bent arms, and a wooden bar to hold.
    rod(V(0, 0.003, -0.67), V(0, 0.004, -0.58), 0.019, DARK, 10, 0.021),
    ...[-1, 1].map((s) => pipe([V(0, 0.003, -0.655), V(s * 0.032, 0.002, -0.69), V(s * 0.057, 0, -0.735), V(s * 0.06, 0, -0.8)], 0.0095, DARK)),
    rod(V(-0.068, 0, -0.795), V(0.068, 0, -0.795), 0.0155, WOOD, 10),
  ];
  // A dusting of snow along the top of the handle.
  parts.push(sheet(2, 9, (u, v) => V(u * 0.013, (Math.abs(u) > 0.5 ? 0.02 : 0.031 + 0.007 * rough(Math.round(v * 9))), -0.5 + 0.66 * v), () => snow));
  return joined(parts);
}

/**
 * The lumps: each a square that always faces the eye, drawn as a ball, so 2 triangles each and rounder than 20 made them.
 * They know how deep each dot of the ball lies, so they sink into one another and into the snow as real balls would.
 */
function makeLumps() {
  const square = new BufferGeometry();
  square.setAttribute("position", new Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  square.setIndex([0, 1, 2, 0, 2, 3]);
  const vertexShader = /* glsl */ `
    varying vec2 vAt;
    varying vec3 vMid;
    varying float vSize;
    varying mat3 vTurn;
    void main() {
      vAt = position.xy;
      vSize = max(length(instanceMatrix[0].xyz), 1e-5);
      vTurn = mat3(instanceMatrix) / vSize;
      vMid = (modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
      gl_Position = projectionMatrix * vec4(vMid + vec3(position.xy * vSize, 0.0), 1.0);
    }`;
  const look = new ShaderMaterial({
    vertexShader,
    fragmentShader: /* glsl */ `
      uniform mat4 projectionMatrix;
      varying vec2 vAt;
      varying vec3 vMid;
      varying float vSize;
      varying mat3 vTurn;
      float hash(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
      float bumps(vec3 p) {
        vec3 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
          mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
      }
      void main() {
        // Each its own shape: the edge wanders a little as it goes round, and turns with the lump.
        vec3 rim = (vec3(normalize(vAt + 1e-4), 0.0) * mat3(viewMatrix)) * vTurn;
        float own = hash(floor(vec3(vSize * 9000.0))) * 40.0;
        float round = 0.86 + 0.14 * bumps(rim * 1.6 + own), far = length(vAt) / round;
        if (far > 1.0) discard;
        vec3 seen = vec3(vAt / round, sqrt(1.0 - far * far));
        vec4 deep = projectionMatrix * vec4(vMid + seen * vSize * 0.92, 1.0);
        gl_FragDepth = deep.z / deep.w * 0.5 + 0.5;
        vec3 n = seen * mat3(viewMatrix); // in the world
        vec3 at = n * vTurn;              // on the lump
        // Chewed hay: coarse, with paler stalks in it.
        float grain = bumps(at * 5.0 + own), fine = bumps(at * 17.0 + own), stalk = bumps(at * vec3(5.0, 26.0, 9.0) + own);
        vec3 color = mix(vec3(0.20, 0.125, 0.065), vec3(0.42, 0.29, 0.155), 0.65 * grain + 0.35 * fine);
        color = mix(color, vec3(0.66, 0.54, 0.31), 0.7 * smoothstep(0.70, 0.80, stalk));
        n = normalize(n + (vec3(fine, grain, stalk) - 0.5) * 0.45);
        float sun = max(0.0, dot(n, vec3(-0.453, 0.665, 0.593)));
        // A powder of snow, on what was its top while it lay in the barrow.
        float snow = smoothstep(0.80, 1.08, at.y + 0.42 * at.z + 0.55 * (grain - 0.5) + 0.75 * (fine - 0.5));
        color = mix(color, vec3(0.93, 0.95, 0.98), snow * 0.92);
        color *= 0.50 + 0.22 * n.y + 0.62 * sun;
        gl_FragColor = vec4(min(color, 1.0), 1.0);
      }`,
  });
  const heap = new InstancedMesh(square, look, LUMPS);
  heap.instanceMatrix.setUsage(DynamicDrawUsage);
  // Their shadows are round too.
  heap.customDepthMaterial = new ShaderMaterial({ vertexShader, fragmentShader: "varying vec2 vAt; void main() { if (length(vAt) > 0.92) discard; gl_FragColor = vec4(1.0); }" });
  return heap;
}

/** The soft shade on the snow under it: his own shadow light only reaches round him. It falls away from the sun. */
function shadeShape() {
  const at = [0.3, 0, -0.25], color = [0.12, 0.16, 0.24, 0.42], index: number[] = [];
  for (let k = 0; k < 24; k++) {
    const a = (k / 24) * Math.PI * 2;
    at.push(0.3 + Math.cos(a) * 1.35, 0, -0.25 + Math.sin(a) * 0.85);
    color.push(0.12, 0.16, 0.24, 0);
    index.push(0, 1 + ((k + 1) % 24), 1 + k);
  }
  const shape = new BufferGeometry();
  shape.setAttribute("position", new Float32BufferAttribute(at, 3));
  shape.setAttribute("color", new Float32BufferAttribute(color, 4));
  shape.setIndex(index);
  return shape;
}

function makeLook() {
  const paint = new MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: DoubleSide });
  const tray = new Mesh(barrowShape(), paint), shovel = new Mesh(shovelShape(), paint);
  const heap = makeLumps();
  const shade = new Mesh(shadeShape(), new MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 }));
  shade.renderOrder = 2;
  const parts = [tray, shovel, heap, shade];
  for (const part of [tray, shovel, heap]) {
    part.castShadow = true;
    part.frustumCulled = false;
  }
  const m = new Matrix4(), size = new Vector3();
  let shown = -1, settled = false;
  return {
    parts,
    follow(barrow: MuckBarrow) {
      const up = Math.max(0, Math.min(1, pop.value * 8 - 7)) * barnUp();
      const still = up === shown && !barrow.busy();
      for (const part of parts) part.visible = up > 0;
      if (still && up === 1 && settled) return;
      settled = still;
      shown = up;
      const s = Math.max(0.001, up);
      tray.position.copy(barrow.at);
      tray.quaternion.copy(barrow.turn);
      shovel.position.copy(barrow.shovel.at);
      shovel.quaternion.copy(barrow.shovel.turn);
      tray.scale.setScalar(s);
      shovel.scale.setScalar(s);
      shade.position.set(barrow.at.x, barrow.floor() + 0.02, barrow.at.z);
      shade.scale.setScalar(s);
      barrow.lumps.forEach((l, i) => heap.setMatrixAt(i, m.compose(l.at, l.turn, size.setScalar(l.size * s))));
      heap.instanceMatrix.needsUpdate = true;
    },
    drop() {
      for (const part of parts) part.geometry.dispose();
      heap.dispose();
      heap.material.dispose();
      heap.customDepthMaterial?.dispose();
      paint.dispose();
      shade.material.dispose();
    },
  };
}
export function Barrow({ barrow, land }: { barrow: MuckBarrow; land: () => Farmland | null }) {
  const look = useMemo(() => makeLook(), []);
  useEffect(() => () => look.drop(), [look]);
  useFrame(() => {
    const ground = land();
    if (ground) barrow.land(ground);
    look.follow(barrow);
  });
  return look.parts.map((part, i) => <primitive key={i} object={part} />);
}
