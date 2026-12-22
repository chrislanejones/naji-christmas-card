// The hens' looks (flock.ts is what they do): one small shape drawn five times, on fast devices only. Its neck,
// wings and legs bend in the shader, so they cost one draw, and one more for the soft shade under them.
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import {
  BufferAttribute, BufferGeometry, Color, DynamicDrawUsage, Euler, InstancedBufferAttribute, InstancedMesh, Matrix4, MeshBasicMaterial,
  MeshDepthMaterial, MeshStandardMaterial, Quaternion, RGBADepthPacking, Vector3, type WebGLProgramParametersWithUniforms,
} from "three";
import type { Farmland } from "./explore";
import { HENS, makeFlock } from "./flock";
import type { Drive } from "./Naji";
import { barnUp, pop } from "./pop";
import { show } from "./show";
import { sound } from "./sound";

const SIZE = 1.18;
/** White, red, buff, slate and nearly black. */
const FEATHERS = ["#f3eee4", "#8a3b1c", "#cf9145", "#7d8290", "#2e2a2e"];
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
    { z: -0.285, y: 0.4, w: 0.012, h: 0.045, tip: -0.7, shade: 0.55 },
    { z: -0.235, y: 0.355, w: 0.035, h: 0.075, tip: -0.75, shade: 0.7 },
    { z: -0.165, y: 0.285, w: 0.07, h: 0.09, tip: -0.6, shade: 0.88 },
    { z: -0.08, y: 0.23, w: 0.105, h: 0.105, tip: -0.3 },
    { z: 0.01, y: 0.21, w: 0.118, h: 0.112, tip: 0 },
    { z: 0.09, y: 0.228, w: 0.108, h: 0.105, tip: 0.5 },
    { z: 0.14, y: 0.275, w: 0.078, h: 0.078, tip: 1.05, neck: 0.25 },
    { z: 0.163, y: 0.325, w: 0.052, h: 0.052, tip: 1.3, neck: 0.65 },
    { z: 0.172, y: 0.37, w: 0.042, h: 0.043, tip: 1.4, neck: 1 },
    { z: 0.18, y: 0.408, w: 0.045, h: 0.048, tip: 1.45, neck: 1 },
    { z: 0.182, y: 0.44, w: 0.034, h: 0.037, tip: 1.5, neck: 1 },
    { z: 0.18, y: 0.456, w: 0.012, h: 0.014, tip: 1.5, neck: 1 },
  ], 9, WHITE, (neck) => [neck, 0, 0, 1]);
  const head = () => [1, 0, 0, 0];
  tube([{ z: 0.215, y: 0.408, w: 0.017, h: 0.016, tip: 0 }, { z: 0.268, y: 0.396, w: 0.003, h: 0.003, tip: 0 }], 4, YELLOW, head);
  for (const [z, y, h] of [[0.212, 0.455, 0.022], [0.186, 0.47, 0.03], [0.156, 0.458, 0.024]]) tube([{ z: z - 0.018, y: y - 0.006, w: 0.008, h: h * 0.6, tip: 0.3 }, { z, y, w: 0.01, h, tip: 0 }, { z: z + 0.014, y: y - 0.008, w: 0.006, h: h * 0.4, tip: 0 }], 4, RED, head);
  for (const s of [-1, 1]) {
    tube([{ x: s * 0.014, z: 0.2, y: 0.372, w: 0.008, h: 0.012, tip: 0 }, { x: s * 0.014, z: 0.215, y: 0.362, w: 0.012, h: 0.022, tip: 0 }, { x: s * 0.014, z: 0.226, y: 0.362, w: 0.005, h: 0.012, tip: 0 }], 4, RED, head);
    tube([{ x: s * 0.0385, z: 0.193, y: 0.42, w: 0.005, h: 0.004, tip: 0 }, { x: s * 0.04, z: 0.2, y: 0.42, w: 0.007, h: 0.009, tip: 0 }, { x: s * 0.037, z: 0.207, y: 0.42, w: 0.004, h: 0.004, tip: 0 }], 4, DARK, head);
    // Wings, tight to its sides.
    tube([
      { x: s * 0.075, z: -0.17, y: 0.265, w: 0.008, h: 0.014, tip: -0.3, shade: 0.6 },
      { x: s * 0.105, z: -0.09, y: 0.245, w: 0.018, h: 0.048, tip: -0.2, shade: 0.78 },
      { x: s * 0.117, z: 0.0, y: 0.24, w: 0.022, h: 0.066, tip: 0, shade: 0.9 },
      { x: s * 0.106, z: 0.07, y: 0.25, w: 0.016, h: 0.045, tip: 0.2, shade: 0.98 },
      { x: s * 0.095, z: 0.095, y: 0.255, w: 0.006, h: 0.016, tip: 0.2 },
    ], 6, WHITE, () => [0, s, 0, 1]);
    // Legs and toes.
    const leg = () => [0, 0, s, 0];
    tube([{ x: s * 0.045, z: 0.0, y: 0.15, w: 0.014, h: 0.014, tip: -Math.PI / 2 }, { x: s * 0.045, z: 0.004, y: 0.008, w: 0.008, h: 0.008, tip: -Math.PI / 2 }], 4, YELLOW, leg);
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
  const paint = new MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
  paint.onBeforeCompile = bends;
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
  return {
    mesh, shade, flock,
    step(dt: number, land: Farmland, drive: Drive, calm: boolean, free: boolean) {
      if (show.t < clock - 0.5) flock.reset(); // Replay
      clock = show.t;
      const moved = Math.hypot(drive.at.x - him.x, drive.at.z - him.z);
      him.pace += ((moved > 2 || dt <= 0 ? 0 : moved / dt) - him.pace) * Math.min(1, dt * 10);
      Object.assign(him, { x: drive.at.x, z: drive.at.z, yaw: drive.yaw });
      if (!calm && dt > 0 && flock.step(dt, land, him, free)) sound.cluck(him.pace > 2 ? 1 : 0.6);
      talk -= dt;
      if (talk < 0) {
        talk = 1.5 + Math.random() * 4;
        const near = 1 - Math.min(...flock.hens.map((h) => Math.hypot(h.x - him.x, h.z - him.z))) / 9;
        if (near > 0 && !calm) sound.mutter(near);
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
