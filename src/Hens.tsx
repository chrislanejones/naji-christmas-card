// The hens' looks (flock.ts is what they do): one small shape drawn five times. Its neck,
// wings and legs bend in the shader, so they cost one draw, and one more for the soft shade under them.
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import {
  BufferAttribute, BufferGeometry, Color, DynamicDrawUsage, Euler, InstancedBufferAttribute, InstancedMesh, Matrix4, MeshBasicMaterial,
  DoubleSide, MeshDepthMaterial, MeshStandardMaterial, Quaternion, RGBADepthPacking, Vector3, type WebGLProgramParametersWithUniforms,
} from "three";
import type { Farmland } from "./explore";
import { HENS, makeFlock } from "./flock";
import type { Drive } from "./Naji";
import { hear } from "./mood";
import { barnUp, pop } from "./pop";
import { show } from "./show";
import { sound } from "./sound";

const SIZE = 1.18;
/** White, red, buff, slate and nearly black. */
const FEATHERS = ["#f3eee4", "#8a3b1c", "#cf9145", "#7d8290", "#1f2126"];
const RED = [0.62, 0.03, 0.03], YELLOW = [0.85, 0.48, 0.06], DARK = [0.012, 0.01, 0.01];

/** One hen, facing +z, feet at 0. `bend`: how much of the neck's bend, which wing, which leg, and how feathery (else its own color). */
function henShape() {
  const at: number[] = [], color: number[] = [], bend: number[] = [], index: number[] = [];
  const point = (p: number[], c: number[], b: number[]) => {
    at.push(...p);
    color.push(...c);
    bend.push(...b);
    return at.length / 3 - 1;
  };
  /** A skin over rings: each has a middle (z, y), a half-width and half-height, and leans `tip` off upright. */
  const tube = (rings: { z: number; y: number; x?: number; w: number; h: number; tip: number; neck?: number; shade?: number }[], sides: number, c: number[], b: (neck: number) => number[]) => {
    const first = at.length / 3;
    for (const r of rings) {
      for (let k = 0; k < sides; k++) {
        const a = (k / sides) * Math.PI * 2;
        const up = Math.sin(a) * r.h;
        // Lighter on top, darker underneath, like the farm's painted light.
        const shade = (r.shade ?? 1) * (0.86 + 0.14 * Math.sin(a));
        point([(r.x ?? 0) + Math.cos(a) * r.w, r.y + up * Math.cos(r.tip), r.z - up * Math.sin(r.tip)], c.map((v) => v * shade), b(r.neck ?? 0));
      }
    }
    for (let i = 0; i < rings.length - 1; i++) {
      for (let k = 0; k < sides; k++) {
        const [p, q] = [first + i * sides + k, first + i * sides + ((k + 1) % sides)];
        index.push(p, q, p + sides, q, q + sides, p + sides);
      }
    }
    for (const [row, flip] of [[0, false], [rings.length - 1, true]] as const) {
      for (let k = 1; k < sides - 1; k++) {
        const [p, q, s] = [first + row * sides, first + row * sides + k, first + row * sides + k + 1];
        index.push(p, ...(flip ? [q, s] : [s, q]));
      }
    }
  };
  const WHITE = [1, 1, 1];
  // Tail, back, breast, neck and head, all in one.
  tube([
    { z: -0.215, y: 0.325, w: 0.016, h: 0.03, tip: -0.7, shade: 0.75 },
    { z: -0.18, y: 0.28, w: 0.06, h: 0.082, tip: -0.55, shade: 0.86 },
    { z: -0.125, y: 0.238, w: 0.094, h: 0.11, tip: -0.3, shade: 0.95 },
    { z: -0.055, y: 0.215, w: 0.115, h: 0.118, tip: -0.1 },
    { z: 0.025, y: 0.208, w: 0.12, h: 0.12, tip: 0.1 },
    { z: 0.085, y: 0.225, w: 0.108, h: 0.115, tip: 0.45 },
    { z: 0.128, y: 0.262, w: 0.086, h: 0.092, tip: 0.85, neck: 0.15 },
    { z: 0.152, y: 0.305, w: 0.066, h: 0.066, tip: 1.15, neck: 0.5 },
    { z: 0.166, y: 0.345, w: 0.05, h: 0.05, tip: 1.32, neck: 0.85 },
    { z: 0.175, y: 0.38, w: 0.04, h: 0.041, tip: 1.42, neck: 1 },
    { z: 0.184, y: 0.41, w: 0.037, h: 0.044, tip: 1.45, neck: 1 },
    { z: 0.186, y: 0.436, w: 0.03, h: 0.036, tip: 1.5, neck: 1 },
    { z: 0.184, y: 0.452, w: 0.012, h: 0.015, tip: 1.5, neck: 1 },
  ], 11, WHITE, (neck) => [neck, 0, 0, 1]);
  /** A flat feather or a comb: strips from one edge to the other, seen from both sides. */
  const blade = (rows: number[][][], c: (row: number) => number[], b: number[]) => {
    const all = rows.map((row, k) => row.map((p) => point(p, c(k), b)));
    for (let k = 0; k < all.length - 1; k++) index.push(all[k][0], all[k][1], all[k + 1][0], all[k][1], all[k + 1][1], all[k + 1][0]);
  };
  // The tail: feathers standing up in a tent, the longest in the middle.
  for (let k = -4; k <= 4; k++) {
    const side = k / 4, long = 0.2 - 0.055 * Math.abs(side), lean = 0.62 + 0.42 * Math.abs(side);
    const rows = [0, 0.4, 0.78, 1].map((t) => {
      const far = long * t, bow = lean + 0.45 * t * t, x = side * (0.022 + 0.055 * t), wide = [0.012, 0.024, 0.021, 0.004][Math.round(t * 3)];
      const z = -0.155 - Math.sin(bow) * far, y = 0.3 + Math.cos(bow) * far;
      return [-1, 1].map((e) => [x + e * 0.004, y + e * wide * Math.sin(bow), z - e * wide * Math.cos(bow)]);
    });
    blade(rows, (row) => WHITE.map((v) => v * (0.52 + 0.14 * row)), [0, 0, 0, 0.9]);
  }
  const head = () => [1, 0, 0, 0];
  tube([{ z: 0.215, y: 0.408, w: 0.017, h: 0.016, tip: 0 }, { z: 0.268, y: 0.396, w: 0.003, h: 0.003, tip: 0 }], 4, YELLOW, head);
  // Her comb: one thin red blade with five points.
  const comb = [[0.224, 0.436, 0.446], [0.217, 0.444, 0.468], [0.21, 0.448, 0.456], [0.201, 0.45, 0.482], [0.194, 0.451, 0.462], [0.183, 0.451, 0.484], [0.175, 0.45, 0.462], [0.163, 0.447, 0.476], [0.157, 0.442, 0.456], [0.145, 0.438, 0.46]];
  for (const e of [-1, 1]) blade(comb.map(([z, lo, hi]) => [[e * 0.006, lo - 0.006, z], [e * 0.0015, hi, z]]), (row) => RED.map((v) => v * (row % 2 ? 1 : 0.7)), [1, 0, 0, 0]);
  for (const s of [-1, 1]) {
    tube([{ x: s * 0.014, z: 0.2, y: 0.372, w: 0.008, h: 0.012, tip: 0 }, { x: s * 0.014, z: 0.215, y: 0.362, w: 0.012, h: 0.022, tip: 0 }, { x: s * 0.014, z: 0.226, y: 0.362, w: 0.005, h: 0.012, tip: 0 }], 4, RED, head);
    // Bare red skin round an orange eye with a black middle.
    const round = (x: number, size: number, c: number[]) => {
      const m = point([s * (x + 0.002), 0.417, 0.201], c, head()), rim = Array.from({ length: 7 }, (_, k) => point([s * x, 0.417 + Math.sin((k / 7) * Math.PI * 2) * size, 0.201 + Math.cos((k / 7) * Math.PI * 2) * size], c, head()));
      rim.forEach((v, k) => index.push(m, v, rim[(k + 1) % 7]));
    };
    round(0.0345, 0.0165, RED);
    round(0.0365, 0.0085, [0.7, 0.26, 0.03]);
    round(0.0378, 0.005, DARK);
    // Wings, tight to its sides.
    tube([
      { x: s * 0.07, z: -0.195, y: 0.272, w: 0.006, h: 0.012, tip: -0.35, shade: 0.62 },
      { x: s * 0.1, z: -0.12, y: 0.25, w: 0.016, h: 0.044, tip: -0.25, shade: 0.78 },
      { x: s * 0.118, z: -0.03, y: 0.236, w: 0.021, h: 0.066, tip: -0.05, shade: 0.9 },
      { x: s * 0.116, z: 0.045, y: 0.24, w: 0.018, h: 0.058, tip: 0.2, shade: 0.98 },
      { x: s * 0.096, z: 0.095, y: 0.252, w: 0.006, h: 0.02, tip: 0.3 },
    ], 7, WHITE, () => [0, s, 0, 0.8]);
    // Thighs in soft feathers.
    tube([{ x: s * 0.05, z: -0.01, y: 0.17, w: 0.045, h: 0.05, tip: -Math.PI / 2, shade: 0.8 }, { x: s * 0.047, z: 0.0, y: 0.115, w: 0.03, h: 0.032, tip: -Math.PI / 2, shade: 0.72 }, { x: s * 0.045, z: 0.002, y: 0.085, w: 0.013, h: 0.013, tip: -Math.PI / 2, shade: 0.66 }], 6, WHITE, () => [0, 0, s, 1]);
    // Legs and toes.
    const leg = () => [0, 0, s, 0];
    tube([{ x: s * 0.045, z: 0.0, y: 0.1, w: 0.0095, h: 0.0095, tip: -Math.PI / 2 }, { x: s * 0.045, z: 0.004, y: 0.008, w: 0.0075, h: 0.0075, tip: -Math.PI / 2 }], 4, YELLOW, leg);
    for (const a of [-0.55, 0, 0.55, Math.PI]) {
      const long = a > 3 ? 0.03 : 0.06, x = s * 0.045, d = [Math.sin(a), Math.cos(a)];
      const tri = [[x + d[1] * 0.009, 0.008, -d[0] * 0.009], [x - d[1] * 0.009, 0.008, d[0] * 0.009], [x + d[0] * long, 0.004, d[1] * long]].map((p) => point([p[0], p[1], p[2] + 0.004], YELLOW, leg()));
      index.push(tri[0], tri[2], tri[1], tri[0], tri[1], tri[2]);
    }
  }
  const shape = new BufferGeometry();
  shape.setAttribute("position", new BufferAttribute(new Float32Array(at), 3));
  shape.setAttribute("color", new BufferAttribute(new Float32Array(color), 3));
  shape.setAttribute("bend", new BufferAttribute(new Float32Array(bend), 4));
  shape.setIndex(index);
  shape.computeVertexNormals();
  return shape;
}

const BEND = /* glsl */ `
attribute vec4 bend; attribute vec4 pose;
vec3 tipX(vec3 p, float a) { float c = cos(a), s = sin(a); return vec3(p.x, p.y * c - p.z * s, p.y * s + p.z * c); }
vec3 henBend(vec3 p, float real) {
  if (abs(bend.z) > 0.5) { // a leg swings from its hip
    vec3 hip = vec3(0.0, 0.14, 0.0) * real;
    return tipX(p - hip, sin(pose.w + bend.z * 1.5708) * 0.6 * step(0.001, abs(pose.w))) + hip;
  }
  if (abs(bend.y) > 0.5) { // a wing lifts from its shoulder
    vec3 joint = vec3(bend.y * 0.09, 0.29, 0.0) * real;
    float a = bend.y * pose.z * 1.5, c = cos(a), s = sin(a);
    vec3 q = p - joint;
    p = vec3(q.x * c - q.y * s, q.x * s + q.y * c, q.z) + joint;
  }
  if (bend.x > 0.0) {
    vec3 nape = vec3(0.0, 0.27, 0.11) * real;
    float a = pose.y * bend.x, c = cos(a), s = sin(a);
    vec3 q = tipX(p - nape, pose.x * 1.35 * bend.x);
    p = vec3(q.x * c + q.z * s, q.y, q.z * c - q.x * s) + nape;
  }
  vec3 middle = vec3(0.0, 0.17, 0.0) * real;
  return tipX(p - middle, pose.x * 0.62) + middle;
}`;
const bends = (shader: WebGLProgramParametersWithUniforms) => {
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", `#include <common>\n${BEND}`)
    .replace("#include <beginnormal_vertex>", "#include <beginnormal_vertex>\nobjectNormal = henBend(objectNormal, 0.0);")
    .replace("#include <begin_vertex>", "#include <begin_vertex>\ntransformed = henBend(transformed, 1.0);")
    // Only its feathers take each hen's own color.
    .replace("#include <color_vertex>", "#include <color_vertex>\n#ifdef USE_INSTANCING_COLOR\nif (bend.w < 0.5) vColor.rgb = color;\n#endif");
};
/** Feathers, drawn: overlapping rows down her body and wings, long thin ones down her neck, each with a paler shaft and a darker edge. */
const feathered = (shader: WebGLProgramParametersWithUniforms) => {
  bends(shader);
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", "#include <common>\nattribute vec2 kind; varying vec3 vOwn; varying vec4 vBend; varying vec2 vKind;")
    .replace("#include <begin_vertex>", "#include <begin_vertex>\nvOwn = position; vBend = bend; vKind = kind;");
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <common>", /* glsl */ `#include <common>
      varying vec3 vOwn; varying vec4 vBend; varying vec2 vKind;
      float own(vec2 c) { return fract(sin(dot(c, vec2(12.99, 78.23))) * 43758.5); }`)
    .replace("#include <color_fragment>", /* glsl */ `#include <color_fragment>
      if (vBend.w > 0.5) {
        bool tail = vBend.w > 0.86 && vBend.w < 0.94, wing = abs(vBend.y) > 0.5;
        float neck = smoothstep(0.1, 0.6, vBend.x);
        // Down the feathers' way, and across them.
        float along = mix(-vOwn.z + 0.35 * vOwn.y, -vOwn.y, neck), across = wing ? vOwn.y * 9.0 : atan(vOwn.x, vOwn.y - 0.2) * 1.3;
        if (neck > 0.5) across = atan(vOwn.x, vOwn.z - 0.13) * 1.6;
        vec2 cells = vec2(across * (wing ? 2.6 : 3.4), along * mix(wing ? 24.0 : 34.0, 26.0, neck));
        if (!tail) {
          float soft = clamp(1.0 - 0.9 * max(fwidth(vOwn.z), fwidth(vOwn.y)) * 60.0, 0.0, 1.0); // far off it is only a color
          float row = floor(cells.y), lit = 0.0, edge = 0.0;
          vec2 f = vec2(fract(cells.x + 0.5 * mod(row, 2.0)) - 0.5, fract(cells.y));
          float tip = 0.45 + 0.55 * sqrt(max(0.0, 1.0 - 3.9 * f.x * f.x)); // each ends in a round edge
          float into = f.y / max(tip, 0.05);
          edge = smoothstep(0.62, 0.96, into) * (1.0 - smoothstep(1.0, 1.06, into));
          float under = smoothstep(1.0, 1.1, into);
          lit = 0.12 * (1.0 - smoothstep(0.0, 0.07, abs(f.x))) + 0.16 * (own(vec2(floor(cells.x + 0.5 * mod(row, 2.0)), row)) - 0.5);
          diffuseColor.rgb *= 1.0 + soft * (lit - 0.34 * edge - 0.3 * under);
        } else diffuseColor.rgb *= 0.9 + 0.2 * step(0.5, fract(vOwn.y * 60.0 + vOwn.z * 40.0));
        // Some have a black tail and wing tips; one is barred all over.
        float back = tail ? 1.0 : smoothstep(-0.1, -0.19, vOwn.z) * (wing ? 0.9 : 0.35);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.018, 0.024, 0.024), back * vKind.x);
        float bars = smoothstep(0.3, 0.7, 0.5 + 0.5 * sin(cells.y * 6.283 * (neck > 0.5 ? 1.5 : 1.35) + 0.9 * sin(cells.x * 6.283)));
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.05, 0.055, 0.07), vec3(0.62, 0.63, 0.66), bars) * (0.6 + 0.4 * vColor.r / 0.25), vKind.y * (tail ? 0.7 : 1.0) * 0.85);
      }`);
};

function shadeShape() {
  const at = [0, 0, 0], color = [0.12, 0.16, 0.24, 0.42], index: number[] = [];
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2;
    at.push(Math.cos(a) * 0.17, 0, Math.sin(a) * 0.24);
    color.push(0.12, 0.16, 0.24, 0);
    index.push(0, 1 + ((k + 1) % 12), 1 + k);
  }
  const shape = new BufferGeometry();
  shape.setAttribute("position", new BufferAttribute(new Float32Array(at), 3));
  shape.setAttribute("color", new BufferAttribute(new Float32Array(color), 4));
  shape.setIndex(index);
  return shape;
}

function makeHens() {
  const flock = makeFlock();
  const shape = henShape();
  const poses = new InstancedBufferAttribute(new Float32Array(HENS * 4), 4).setUsage(DynamicDrawUsage);
  shape.setAttribute("pose", poses);
  // A black tail or not, barred or not: white, red, buff, slate, black.
  shape.setAttribute("kind", new InstancedBufferAttribute(new Float32Array([0, 0, 0.9, 0, 0.85, 0, 0, 1, 0, 0]), 2));
  const paint = new MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: DoubleSide });
  paint.onBeforeCompile = feathered;
  paint.customProgramCacheKey = () => "hens";
  const depth = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
  depth.onBeforeCompile = bends;
  const mesh = new InstancedMesh(shape, paint, HENS);
  mesh.customDepthMaterial = depth;
  mesh.castShadow = true;
  mesh.frustumCulled = false;
  FEATHERS.forEach((c, i) => mesh.setColorAt(i, new Color(c)));
  const shade = new InstancedMesh(shadeShape(), new MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 }), HENS);
  shade.frustumCulled = false;
  shade.renderOrder = 2;
  const m = new Matrix4(), q = new Quaternion(), e = new Euler(0, 0, 0, "YXZ"), at = new Vector3(), size = new Vector3();
  const him = { x: 1e6, z: 0, yaw: 0, pace: 0 };
  let clock = 0, talk = 2;
  /** Where the hen nearest to him is. */
  const nearest = () => {
    const far = (h: { x: number; z: number }) => Math.hypot(h.x - him.x, h.z - him.z), hen = flock.hens.reduce((a, b) => (far(b) < far(a) ? b : a));
    return [hen.x, hen.z] as const;
  };
  return {
    mesh, shade, flock,
    step(dt: number, land: Farmland, drive: Drive, calm: boolean, free: boolean) {
      if (show.t < clock - 0.5) flock.reset(); // Replay
      clock = show.t;
      const moved = Math.hypot(drive.at.x - him.x, drive.at.z - him.z);
      him.pace += ((moved > 2 || dt <= 0 ? 0 : moved / dt) - him.pace) * Math.min(1, dt * 10);
      Object.assign(him, { x: drive.at.x, z: drive.at.z, yaw: drive.yaw });
      if (!calm && dt > 0 && flock.step(dt, land, him, free)) {
        sound.cluck(him.pace > 2 ? 1 : 0.6);
        hear("hens", ...nearest());
      }
      talk -= dt;
      if (talk < 0) {
        talk = 1.5 + Math.random() * 4;
        const near = 1 - Math.min(...flock.hens.map((h) => Math.hypot(h.x - him.x, h.z - him.z))) / 9;
        if (near > 0 && !calm) {
          sound.mutter(near);
          hear("cluck", ...nearest());
        }
      }
      const up = Math.max(0.001, Math.min(1, pop.value * 6 - 5)) * barnUp() * SIZE;
      flock.hens.forEach((h, i) => {
        const slope = land.height(h.x, h.z) || 0;
        const hop = h.flap * 0.07 * Math.abs(Math.sin(h.stride * 0.5));
        q.setFromEuler(e.set(0, h.yaw, 0));
        mesh.setMatrixAt(i, m.compose(at.set(h.x, slope + hop, h.z), q, size.setScalar(up)));
        shade.setMatrixAt(i, m.compose(at.set(h.x, slope + 0.015, h.z), q, size.setScalar(up * (1 - hop * 3))));
        poses.setXYZW(i, h.peck, h.turn, h.flap, h.mode === "walk" || h.mode === "run" ? h.stride : 0);
      });
      mesh.instanceMatrix.needsUpdate = shade.instanceMatrix.needsUpdate = poses.needsUpdate = true;
    },
    drop() {
      for (const part of [mesh, shade]) {
        part.geometry.dispose();
        part.material.dispose();
        part.dispose();
      }
      depth.dispose();
    },
  };
}

/** `land` is the farm's ground, once it is known. `free`: Explore, when they may go out of the gate. */
export function Hens({ land, drive, calm, free }: { land: () => Farmland | null; drive: { current: Drive }; calm: boolean; free: boolean }) {
  const made = useMemo(() => makeHens(), []);
  const flock = useRef(made);
  useEffect(() => {
    if (import.meta.env.DEV) Object.assign(window, { cardHens: made.flock });
    return () => made.drop();
  }, [made]);
  useFrame((_, delta) => {
    const ground = land();
    if (ground) flock.current.step(Math.min(delta, 0.05), ground, drive.current, calm, free);
  });
  return (
    <>
      <primitive object={made.shade} />
      <primitive object={made.mesh} />
    </>
  );
}
