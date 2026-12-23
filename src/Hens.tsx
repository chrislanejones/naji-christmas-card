// The hens' looks (flock.ts is what they do): one small shape drawn five times. Its neck,
// wings and legs bend in the shader, so they cost one draw, and one more for the soft shade under them.
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import {
  BufferAttribute, BufferGeometry, Color, DynamicDrawUsage, Euler, InstancedBufferAttribute, InstancedMesh, Matrix4, MeshBasicMaterial,
  DoubleSide, MeshDepthMaterial, MeshStandardMaterial, Quaternion, RGBADepthPacking, Sphere, Vector3, type WebGLProgramParametersWithUniforms,
} from "three";
import type { Farmland } from "./explore";
import { HENS, makeFlock } from "./flock";
import type { Drive } from "./Naji";
import { hear } from "./mood";
import { barnUp, pop } from "./pop";
import { curved } from "./shapes";
import { show } from "./show";
import { sound } from "./sound";
import { makeTracks } from "./tracks";

const SIZE = 1.18;
/** White, red, buff, slate and nearly black. */
const FEATHERS = ["#f7f3ea", "#7d2f16", "#cd8b3c", "#7d8290", "#1b1d22"];
const RED = [0.5, 0.022, 0.02], YELLOW = [0.72, 0.4, 0.07], HORN = [0.6, 0.42, 0.16], DARK = [0.012, 0.01, 0.01];
const ROUND = 36; // feathers round her body: the same number up her neck, so there they are long and thin

type Ring = { z: number; y: number; x?: number; w: number; h: number; tip: number; neck?: number; shade?: number };
/** More rings between the ones given, on a smooth curve through them. */
const smooth = (rings: Ring[], each: number) => curved(rings.map((r) => ({ x: 0, neck: 0, shade: 1, ...r })), each).map((r) => ({ ...r, neck: Math.min(1, Math.max(0, r.neck)) }));

/** One hen, facing +z, feet at 0. `bend`: how much of the neck's bend, which wing, which leg, and whether she is feathered there (else its own color).
 *  `quill`: where that spot is among her feathers, across them and along them toward the tail, and which kind: 0 body, 1 to 2 wing (shoulder to tip), 3 to 4 tail. */
export function henShape() {
  const at: number[] = [], color: number[] = [], bend: number[] = [], quill: number[] = [], index: number[] = [], seams: [number, number][] = [];
  const point = (p: number[], c: number[], b: number[], q = [0, 0, 0]) => {
    at.push(...p);
    color.push(...c);
    bend.push(...b);
    quill.push(...q);
    return at.length / 3 - 1;
  };
  /** A skin over rings, from her tail to her head: each has a middle (z, y), a half-width and half-height, and leans `tip` off upright.
   *  `ends`: which end can be seen and is closed, "a" the first or "z" the last. Most are inside her, or come to a point. */
  const tube = (rings: Required<Ring>[], sides: number, c: number[], b: (neck: number) => number[], wing = false, ends = "") => {
    const first = at.length / 3, wide = sides + 1;
    // How many rows of feathers lie between here and her head.
    const rows = rings.map(() => 0);
    for (let i = rings.length - 2; i >= 0; i--) rows[i] = rows[i + 1] + Math.hypot(rings[i].z - rings[i + 1].z, rings[i].y - rings[i + 1].y) / (wing ? 0.02 : 0.022 + 0.012 * rings[i].neck);
    rings.forEach((r, i) => {
      for (let k = 0; k <= sides; k++) {
        const a = (k / sides) * Math.PI * 2 - Math.PI / 2, up = Math.sin(a) * r.h; // the seam is under her
        const shade = r.shade * (0.84 + 0.16 * Math.sin(a));
        point([r.x + Math.cos(a) * r.w, r.y + up * Math.cos(r.tip), r.z - up * Math.sin(r.tip)], c.map((v) => v * shade), b(r.neck),
          wing ? [Math.sin(a) * 3.2, rows[i], 1 + 0.98 * (1 - i / (rings.length - 1))] : [(k / sides) * ROUND, rows[i], 0]);
      }
      seams.push([first + i * wide, first + i * wide + sides]);
    });
    for (let i = 0; i < rings.length - 1; i++) for (let k = 0; k < sides; k++) {
      const p = first + i * wide + k;
      index.push(p, p + 1, p + wide, p + 1, p + wide + 1, p + wide);
    }
    for (const [row, flip] of [[0, false], [rings.length - 1, true]] as const) for (let k = 1; k < sides - 1 && ends.includes(row ? "z" : "a"); k++) {
      const [p, q, s] = [first + row * wide, first + row * wide + k, first + row * wide + k + 1];
      index.push(p, ...(flip ? [q, s] : [s, q]));
    }
  };
  const plain = (rings: Ring[]) => smooth(rings, 1);
  const WHITE = [1, 1, 1];
  // Tail, back, breast, neck and head, all in one: a deep round breast, a hollow back, and a small head on a slim neck.
  tube(smooth([
    { z: -0.215, y: 0.352, w: 0.012, h: 0.026, tip: -0.7, shade: 0.8 },
    { z: -0.185, y: 0.312, w: 0.052, h: 0.072, tip: -0.55, shade: 0.88 },
    { z: -0.135, y: 0.262, w: 0.09, h: 0.106, tip: -0.3, shade: 0.95 },
    { z: -0.07, y: 0.225, w: 0.114, h: 0.122, tip: -0.1 },
    { z: 0.01, y: 0.208, w: 0.124, h: 0.124, tip: 0.08 },
    { z: 0.075, y: 0.216, w: 0.117, h: 0.118, tip: 0.4 },
    { z: 0.122, y: 0.25, w: 0.094, h: 0.095, tip: 0.8, neck: 0.12 },
    { z: 0.143, y: 0.298, w: 0.066, h: 0.066, tip: 1.12, neck: 0.45 },
    { z: 0.151, y: 0.345, w: 0.045, h: 0.047, tip: 1.32, neck: 0.85 },
    { z: 0.16, y: 0.385, w: 0.034, h: 0.036, tip: 1.38, neck: 1 },
    { z: 0.172, y: 0.413, w: 0.0335, h: 0.0385, tip: 1.4, neck: 1 },
    { z: 0.18, y: 0.437, w: 0.0285, h: 0.034, tip: 1.45, neck: 1 },
    { z: 0.18, y: 0.4545, w: 0.009, h: 0.012, tip: 1.5, neck: 1 },
  ], 2).filter((_, i) => i % 2 === 0 || i === 11 || i === 13), 12, WHITE, (neck) => [neck, 0, 0, 1], false, "a");
  /** A flat feather or a comb: strips from one edge to the other, seen from both sides. */
  const blade = (rows: number[][][], c: (row: number) => number[], b: number[], q?: (row: number, edge: number) => number[]) => {
    const all = rows.map((row, k) => row.map((p, e) => point(p, c(k), b, q?.(k, e))));
    for (let k = 0; k < all.length - 1; k++) index.push(all[k][0], all[k][1], all[k + 1][0], all[k][1], all[k + 1][1], all[k + 1][0]);
  };
  // The tail: broad feathers with round ends in a tent, the longest in the middle, and shorter ones over their roots.
  for (const [many, size, high] of [[5, 1, 0], [4, 0.62, 0.012]]) for (let k = -many; k <= many; k++) {
    const side = k / many, long = (0.185 - 0.05 * Math.abs(side) ** 1.5) * size, lean = 0.5 + 0.62 * Math.abs(side) + (size < 1 ? 0.12 : 0), T = size < 1 ? [0, 0.45, 0.88, 1] : [0, 0.4, 0.84, 0.965, 1], wide = size < 1 ? [0.012, 0.027, 0.024, 0.004] : [0.012, 0.026, 0.026, 0.015, 0.003];
    blade(T.map((t, i) => {
      const far = long * t, bow = lean + 0.42 * t * t, x = side * (0.03 + 0.05 * t * size), z = -0.158 - Math.sin(bow) * far, y = 0.305 + high + Math.cos(bow) * far;
      return [-1, 1].map((e) => [x + e * 0.005 + 0.02 * side * t, y + e * wide[i] * size * Math.sin(bow), z - e * wide[i] * size * Math.cos(bow)]);
    }), (row) => WHITE.map((v) => v * (0.62 + 0.35 * T[row]) * (k % 2 ? 0.93 : 1)), [0, 0, 0, 1], (row, e) => [e * 2 - 1, k + 20, 3 + 0.98 * T[row]]);
  }
  const head = () => [1, 0, 0, 0];
  // Her beak, a little hooked, in two halves.
  tube(plain([{ z: 0.2, y: 0.411, w: 0.016, h: 0.013, tip: 0 }, { z: 0.228, y: 0.409, w: 0.011, h: 0.0095, tip: 0.1 }, { z: 0.25, y: 0.402, w: 0.0055, h: 0.006, tip: 0.3 }, { z: 0.26, y: 0.394, w: 0.0012, h: 0.002, tip: 0.5 }]), 5, HORN, head);
  tube(plain([{ z: 0.2, y: 0.4, w: 0.012, h: 0.006, tip: 0 }, { z: 0.243, y: 0.396, w: 0.002, h: 0.0015, tip: 0 }]), 4, HORN.map((v) => v * 0.7), head);
  // Her comb: one thin red blade with five rounded points.
  const comb = Array.from({ length: 16 }, (_, k) => {
    const t = k / 15, z = 0.224 - 0.08 * t, base = 0.436 + 0.018 * Math.sin(Math.PI * Math.min(1, t * 1.15)), tall = 0.012 + 0.022 * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.95));
    return [z, base, base + tall * (0.42 + 0.58 * Math.abs(Math.sin(t * Math.PI * 5)) ** 0.7)];
  });
  for (const e of [-1, 1]) blade(comb.map(([z, lo, hi]) => [[e * 0.006, lo - 0.008, z], [e * 0.0016, hi, z]]), () => RED, [1, 0, 0, 0]);
  for (const s of [-1, 1]) {
    // A wattle hanging by her throat, and a small white ear.
    tube(plain([{ x: s * 0.012, z: 0.196, y: 0.386, w: 0.004, h: 0.006, tip: 0 }, { x: s * 0.0145, z: 0.203, y: 0.374, w: 0.007, h: 0.016, tip: 0 }, { x: s * 0.015, z: 0.212, y: 0.367, w: 0.0075, h: 0.021, tip: 0 }, { x: s * 0.0135, z: 0.225, y: 0.372, w: 0.002, h: 0.007, tip: 0 }]), 5, RED, head);
    // Bare red skin round an amber eye with a black middle and a glint.
    const round = (x: number, size: number, c: number[], y = 0.42, z = 0.198, N = 8) => {
      const m = point([s * (x + 0.002), y, z], c, head()), rim = Array.from({ length: N }, (_, k) => point([s * x, y + Math.sin((k / N) * Math.PI * 2) * size, z + Math.cos((k / N) * Math.PI * 2) * size], c, head()));
      rim.forEach((v, k) => index.push(m, v, rim[(k + 1) % N]));
    };
    round(0.0315, 0.0155, RED.map((v) => v * 0.8));
    round(0.0342, 0.0074, [0.62, 0.22, 0.03]);
    round(0.036, 0.0047, DARK, 0.42, 0.198, 6);
    round(0.0378, 0.0014, [1, 1, 1], 0.4222, 0.2, 3);
    round(0.031, 0.007, [0.62, 0.5, 0.42], 0.403, 0.178, 5);
    // Wings, folded tight to her sides: small feathers over the shoulder, long ones to the tip.
    tube(smooth([
      { x: s * 0.062, z: -0.205, y: 0.292, w: 0.003, h: 0.006, tip: -0.35, shade: 0.75 },
      { x: s * 0.09, z: -0.15, y: 0.272, w: 0.012, h: 0.034, tip: -0.3, shade: 0.85 },
      { x: s * 0.112, z: -0.08, y: 0.25, w: 0.018, h: 0.056, tip: -0.18, shade: 0.93 },
      { x: s * 0.12, z: 0.0, y: 0.24, w: 0.02, h: 0.066, tip: 0.05 },
      { x: s * 0.112, z: 0.06, y: 0.246, w: 0.016, h: 0.052, tip: 0.25 },
      { x: s * 0.092, z: 0.1, y: 0.256, w: 0.004, h: 0.016, tip: 0.35 },
    ], 1), 7, WHITE, () => [0, s, 0, 1], true);
    // Thighs in soft feathers.
    tube(plain([{ x: s * 0.052, z: -0.012, y: 0.17, w: 0.05, h: 0.055, tip: -Math.PI / 2, shade: 0.84 }, { x: s * 0.05, z: -0.006, y: 0.128, w: 0.038, h: 0.042, tip: -Math.PI / 2, shade: 0.78 }, { x: s * 0.045, z: 0.002, y: 0.09, w: 0.012, h: 0.013, tip: -Math.PI / 2, shade: 0.7 }]), 6, WHITE, () => [0, 0, s, 1]);
    // Scaly shanks, and toes with claws: three in front and one behind.
    const leg = () => [0, 0, s, 0];
    tube(plain([{ x: s * 0.045, z: 0, y: 0.105, w: 0.0088, h: 0.0095, tip: -Math.PI / 2 }, { x: s * 0.045, z: 0.002, y: 0.05, w: 0.0072, h: 0.0078, tip: -Math.PI / 2, shade: 0.9 }, { x: s * 0.045, z: 0.004, y: 0.008, w: 0.0095, h: 0.01, tip: -Math.PI / 2 }]), 5, YELLOW, leg);
    for (const [a, long] of [[-0.5, 0.054], [0, 0.064], [0.5, 0.054], [Math.PI + 0.25 * s, 0.03]]) {
      const [dx, dz] = [Math.sin(a), Math.cos(a)], rows = [[0, 0.0078, 0.011], [0.78, 0.0058, 0.0078], [1, 0.0008, 0.002]].map(([t, w, y], i) =>
        [[-1, 0], [0, 1], [1, 0]].map(([across, up]) => point([s * 0.045 + dx * long * t + dz * w * across, 0.002 + (y - 0.002) * up, 0.004 + dz * long * t - dx * w * across], (i > 1 ? HORN.map((v) => v * 0.35) : YELLOW).map((v) => v * (0.75 + 0.25 * up)), leg())));
      for (let i = 0; i < 2; i++) for (let k = 0; k < 2; k++) index.push(rows[i][k], rows[i][k + 1], rows[i + 1][k], rows[i][k + 1], rows[i + 1][k + 1], rows[i + 1][k]);
    }
  }
  const shape = new BufferGeometry();
  shape.setAttribute("position", new BufferAttribute(new Float32Array(at), 3));
  shape.setAttribute("color", new BufferAttribute(new Float32Array(color), 3));
  shape.setAttribute("bend", new BufferAttribute(new Float32Array(bend), 4));
  shape.setAttribute("quill", new BufferAttribute(new Float32Array(quill), 3));
  shape.setIndex(index);
  shape.computeVertexNormals();
  // The two edges of each skin's seam are one line.
  const n = shape.getAttribute("normal"), va = new Vector3(), vb = new Vector3();
  for (const [a, b] of seams) {
    va.fromBufferAttribute(n, a).add(vb.fromBufferAttribute(n, b)).normalize();
    for (const i of [a, b]) n.setXYZ(i, va.x, va.y, va.z);
  }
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
/** Feathers, drawn: they overlap like shingles from her head to her tail, long and thin down her neck. Each has a shaft, fine
 *  barbs and a round end that shades the next. On the wing's far half they are long quills, one under the other. */
const feathered = (shader: WebGLProgramParametersWithUniforms) => {
  bends(shader);
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", "#include <common>\nattribute vec4 kind; attribute vec3 quill; varying vec3 vQuill; varying vec4 vBend; varying vec4 vKind;")
    .replace("#include <begin_vertex>", "#include <begin_vertex>\nvQuill = quill; vBend = bend; vKind = kind;");
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <common>", /* glsl */ `#include <common>
      varying vec3 vQuill; varying vec4 vBend; varying vec4 vKind; // vKind: black tail, barred, green gloss, golden neck
      float own(vec2 c) { return fract(sin(dot(c, vec2(12.99, 78.23))) * 43758.5); }
      float gloss = 0.0;`)
    .replace("#include <color_fragment>", /* glsl */ `#include <color_fragment>
      if (vBend.w > 0.5) {
        bool tail = vQuill.z > 2.5, wing = vQuill.z > 0.5 && !tail;
        vec2 q = vQuill.xy;
        float neck = smoothstep(0.15, 0.8, vBend.x), out_ = fract(vQuill.z);
        float soft = clamp(1.5 - 2.4 * max(fwidth(q.x), fwidth(q.y)), 0.0, 1.0); // far off it is only a color
        float lit = 0.0, edge = 0.0, dark = 0.0, bar = 0.0, id = 0.5, black = 0.0;
        if (tail) {
          float side = q.x;
          id = own(vec2(q.y, 3.0));
          lit = 0.2 * (1.0 - smoothstep(0.03, 0.1, abs(side))) + 0.06 * sin((out_ * 26.0 - abs(side) * 5.0) * 6.283);
          edge = smoothstep(0.72, 0.98, abs(side));
          dark = 0.35 * (1.0 - smoothstep(0.0, 0.45, out_));
          bar = sin((out_ * 6.5 - abs(side) * 0.35) * 6.283);
          black = 1.0;
        } else if (wing && out_ > 0.44 + 0.05 * sin(q.x * 4.0) + 0.07 * fract(q.x * 1.25 + out_ * 2.6 + 0.4)) {
          float lane = q.x * 1.25 + out_ * 2.6 + 0.4, f = fract(lane);
          id = own(vec2(floor(lane), 7.0));
          dark = 0.55 * (1.0 - smoothstep(0.0, 0.2, f)) + 0.25 * (1.0 - smoothstep(0.46, 0.6, out_));
          lit = 0.12 * smoothstep(0.75, 0.95, f) + 0.05 * sin((q.y * 5.0 + f * 3.0) * 6.283);
          bar = sin((q.y + 0.12 * f) * 6.283);
          black = smoothstep(0.55, 0.9, out_) * 0.9;
        } else {
          float row = floor(q.y), r = row - 1.0, col = q.x + 0.5 * mod(r, 2.0), x = fract(col) - 0.5, v = q.y - r;
          float end = 1.0 + 0.8 * sqrt(max(0.0, 1.0 - 3.9 * x * x)) + 0.1 * (own(vec2(mod(floor(col), 36.0), r)) - 0.5);
          if (v > end) { // past the end of the upper one: the one below it, in its shade
            dark = 0.5 * (1.0 - smoothstep(0.0, 0.45, v - end));
            r = row;
            col = q.x + 0.5 * mod(r, 2.0);
            x = fract(col) - 0.5;
            v = q.y - r;
          } else edge = 1.0 - smoothstep(0.03, 0.26, end - v);
          id = own(vec2(mod(floor(col), 36.0), r));
          lit = 0.1 * (1.0 - smoothstep(0.0, 0.07, abs(x))) + 0.035 * sin((v * 6.0 - abs(x) * 7.0) * 6.283);
          bar = sin((v + 0.35 * abs(x) + 0.12 * id) * 6.283);
          black = 0.0;
        }
        lit += 0.22 * (id - 0.5);
        vec3 c = diffuseColor.rgb;
        c *= mix(vec3(1.0), vec3(1.25, 0.86, 0.5) * 1.12, neck * vKind.w); // the gold on her neck
        float pale = smoothstep(0.35, 0.8, dot(c, vec3(0.33))); // on white feathers shade shows less, and is blue
        c *= mix(vec3(1.0), mix(vec3(0.6), vec3(0.84, 0.88, 0.95), pale), dark * 1.6 * soft);
        c *= 1.0 + soft * (lit * mix(1.0, 0.4, pale) + edge * mix(0.2, 0.06, pale));
        c = mix(c, vec3(0.016, 0.02, 0.022) * (1.0 + soft * lit * 2.0), black * vKind.x);
        vec3 barred = mix(vec3(0.045, 0.05, 0.062), vec3(0.5, 0.51, 0.53), mix(0.42, smoothstep(-0.35, 0.35, bar), soft)) * (1.0 + soft * (0.7 * lit - 0.45 * dark));
        c = mix(c, barred * mix(0.8, 1.0, vColor.r / 0.25), vKind.y);
        // On black feathers only the shine shows their edges.
        c += vec3(0.022, 0.03, 0.032) * soft * vKind.z * max(0.0, edge * 0.9 + lit * 1.5 - dark);
        diffuseColor.rgb = c;
        gloss = max(vKind.z, black * vKind.x) * (0.6 + 0.8 * id);
      }`)
    .replace("#include <opaque_fragment>", /* glsl */ `
      {
        // Black feathers shine beetle green, and all of them glow a little where the sky is behind them.
        vec3 eye = normalize(vViewPosition);
        float turn = 1.0 - saturate(dot(normal, eye));
        outgoingLight += gloss * vec3(0.008, 0.034, 0.03) * smoothstep(0.1, 0.5, turn) * (1.0 - smoothstep(0.5, 0.95, turn));
        if (vBend.w > 0.5) outgoingLight += diffuseColor.rgb * 0.28 * turn * turn * turn;
      }
      #include <opaque_fragment>`);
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
  // Black tail, barred, green gloss, golden neck: white, red, buff, slate, black.
  shape.setAttribute("kind", new InstancedBufferAttribute(new Float32Array([0, 0, 0, 0, 0.95, 0, 0, 0.55, 0.8, 0, 0, 0.35, 0, 1, 0, 0, 0, 0, 1, 0]), 4));
  const paint = new MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: DoubleSide });
  paint.onBeforeCompile = feathered;
  paint.customProgramCacheKey = () => "hens";
  const depth = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
  depth.onBeforeCompile = bends;
  const mesh = new InstancedMesh(shape, paint, HENS);
  mesh.customDepthMaterial = depth;
  mesh.castShadow = true;
  FEATHERS.forEach((c, i) => mesh.setColorAt(i, new Color(c)));
  const shade = new InstancedMesh(shadeShape(), new MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 }), HENS);
  // Where they all are, so they are drawn only where they can be seen, and only into a shadow that they can be in.
  const all = (mesh.boundingSphere = shade.boundingSphere = new Sphere());
  shade.renderOrder = 2;
  const m = new Matrix4(), q = new Quaternion(), e = new Euler(0, 0, 0, "YXZ"), at = new Vector3(), size = new Vector3();
  const him = { x: 1e6, z: 0, yaw: 0, pace: 0 };
  let clock = 0, talk = 2;
  /** Where the hen nearest to him is. */
  const nearest = () => {
    const far = (h: { x: number; z: number }) => Math.hypot(h.x - him.x, h.z - him.z), hen = flock.hens.reduce((a, b) => (far(b) < far(a) ? b : a));
    return [hen.x, hen.z] as const;
  };
  const tracks = makeTracks(), feet = flock.hens.map(() => 0);
  return {
    mesh, shade, flock, tracks: tracks.mesh,
    step(dt: number, land: Farmland, drive: Drive, calm: boolean, free: boolean) {
      if (show.t < clock - 0.5) { // Restart
        flock.reset();
        tracks.clear();
      }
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
      all.center.set(0, 0, 0);
      for (const h of flock.hens) all.center.add(at.set(h.x / HENS, (h.y || 0) / HENS, h.z / HENS));
      all.radius = 1 + Math.max(...flock.hens.map((h) => Math.hypot(h.x - all.center.x, h.z - all.center.z)));
      flock.hens.forEach((h, i) => {
        const slope = Number.isNaN(h.y) ? land.height(h.x, h.z) || 0 : h.y, low = 1 - 0.4 * h.duck;
        const hop = h.flap * 0.07 * Math.abs(Math.sin(h.stride * 0.5));
        q.setFromEuler(e.set(0, h.yaw, 0));
        mesh.setMatrixAt(i, m.compose(at.set(h.x, slope + hop, h.z), q, size.set(up, up * low, up)));
        shade.setMatrixAt(i, m.compose(at.set(h.x, slope + 0.015, h.z), q, size.setScalar(up * (1 - hop * 3))));
        // Every half swing of its legs, a foot comes down.
        const foot = Math.floor(h.stride / Math.PI);
        if (foot !== feet[i] && up > SIZE * 0.99 && !Number.isNaN(land.height(h.x, h.z))) tracks.press(land, h.x, h.z, h.yaw, foot % 2 ? 1 : -1);
        feet[i] = foot;
        poses.setXYZW(i, h.peck, h.turn, h.flap, h.mode === "walk" || h.mode === "run" || h.mode === "hide" ? h.stride : 0);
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
      tracks.drop();
    },
  };
}

/** `land` is the farm's ground, once it is known. `free`: Explore, when they may wander off. */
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
      <primitive object={made.tracks} />
      <primitive object={made.shade} />
      <primitive object={made.mesh} />
    </>
  );
}
