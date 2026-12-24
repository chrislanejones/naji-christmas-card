// A purple martin house on a tall pole, in the card's near corner on the right: two floors of white rooms with porches,
// under a swooping green roof. Naji can run into the pole but never knock it down. It shakes, and two birds fly off. They
// come back after a while. When he only goes by, one of them takes a turn in the air and sits down again. Every sixth knock or so (temper.ts) one comes at him and
// scolds him to his face. All the birds are one draw, and so is the house.
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import {
  BufferGeometry, CircleGeometry, DoubleSide, DynamicDrawUsage, Euler, Float32BufferAttribute, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh,
  MeshBasicMaterial, MeshStandardMaterial, Quaternion, Sphere, Vector3, type WebGLProgramParametersWithUniforms,
} from "three";
import type { Farmland } from "./explore";
import { MARTINS } from "./privy";
import { barnUp, pop } from "./pop";
import { settles } from "./settle";
import { hear } from "./mood";
import { sound } from "./sound";
import type { Drive } from "./Naji";
import { curved, joined, maker, painted, rod, V } from "./shapes";
import { level } from "./quality";
import { makeTemper } from "./temper";

const TALL = 3.5, FLOOR = 0.4, W = 0.6, IN = 0.27, OUT = 0.46; // the pole, one floor, half its width, and the walls and porches from the middle
const TAN = "#c9b48e", GREEN = "#1f4038", WHITE = "#f1f1ec", HOLE = "#15130f";

function build() {
  const m = maker(), parts: BufferGeometry[] = [], top = TALL + 2 * FLOOR;
  parts.push(rod(V(0, -0.3, 0), V(0, TALL, 0), 0.05, "#8d9196", 8), rod(V(0, 0, 0), V(0, 0.09, 0), 0.24, "#eef3f8", 10, 0.07));
  for (const [y, high] of [[TALL - 0.05, 0.05], [TALL + FLOOR - 0.015, 0.03]]) {
    m.quad([V(-W, y + high, OUT), V(W, y + high, OUT), V(W, y + high, -OUT), V(-W, y + high, -OUT)], GREEN);
    m.quad([V(-W, y, -OUT), V(W, y, -OUT), V(W, y, OUT), V(-W, y, OUT)], GREEN, 0.5);
    for (const s of [-1, 1]) m.quad([V(-W, y, s * OUT), V(W, y, s * OUT), V(W, y + high, s * OUT), V(-W, y + high, s * OUT)], GREEN);
  }
  for (const s of [-1, 1]) for (const f of [0, 1]) {
    const y = TALL + f * FLOOR, z = s * IN;
    for (let k = 0; k < 3; k++) {
      const a = -W + (k * 2 * W) / 3, b = a + (2 * W) / 3, mid = (a + b) / 2;
      m.quad([V(a, y, z), V(b, y, z), V(b, y + FLOOR, z), V(a, y + FLOOR, z)], WHITE, k === 1 ? 0.96 : 1);
      if (k) m.quad([V(a, y, z), V(a, y, z + s * 0.07), V(a, y + FLOOR, z + s * 0.03), V(a, y + FLOOR, z)], WHITE, 0.8);
      // The way in: round on top, flat below, as they like it.
      const door = new CircleGeometry(0.085, 10, 0, Math.PI).scale(1, 0.86, 1);
      if (s < 0) door.rotateY(Math.PI);
      parts.push(painted(door.translate(mid, y + 0.06, z + s * 0.004), HOLE));
    }
    // The porch rail.
    for (const up of [0.07, 0.115]) m.stick(V(-W, y + up, s * OUT), V(W, y + up, s * OUT), 0.013, GREEN);
    for (let k = 0; k <= 9; k++) m.stick(V(-W + (k * 2 * W) / 9, y, s * OUT), V(-W + (k * 2 * W) / 9, y + 0.115, s * OUT), 0.012, GREEN);
  }
  // The roof: steep at the ridge, sweeping out to the eaves. The tan ends follow it up, scooped in between the porches.
  const roof = (t: number) => [t * 0.62, top - 0.03 + 0.52 * (1 - t) ** 1.9], N = level === 0 ? 5 : 8;
  for (let k = 0; k < N; k++) {
    const [z0, y0] = roof(k / N), [z1, y1] = roof((k + 1) / N), X = W + 0.1;
    for (const s of [-1, 1]) {
      const four = (up: number) => [V(-X, y1 + up, s * z1), V(X, y1 + up, s * z1), V(X, y0 + up, s * z0), V(-X, y0 + up, s * z0)];
      m.quad(s > 0 ? four(0.02) : four(0.02).reverse(), GREEN, 1 - 0.1 * (k % 2));
      m.quad(s > 0 ? four(0).reverse() : four(0), GREEN, 0.5);
      for (const x of [-1, 1]) {
        m.quad([V(x * X, y1, s * z1), V(x * X, y1 + 0.02, s * z1), V(x * X, y0 + 0.02, s * z0), V(x * X, y0, s * z0)], GREEN, 0.8);
        if (z0 < OUT) m.quad([V(x * W, top - 0.02, s * z0), V(x * W, top - 0.02, s * Math.min(OUT, z1)), V(x * W, y1, s * Math.min(OUT, z1)), V(x * W, y0, s * z0)], TAN);
      }
    }
  }
  for (const s of [-1, 1]) {
    const [z, y] = roof(1);
    m.quad([V(-W - 0.1, y, s * z), V(W + 0.1, y, s * z), V(W + 0.1, y + 0.02, s * z), V(-W - 0.1, y + 0.02, s * z)], GREEN, 0.8);
  }
  for (const x of [-W, W]) for (const f of [0, 1]) for (let k = 0; k < 6; k++) {
    const scoop = (t: number) => IN + (OUT - IN) * Math.min(1, Math.abs(2 * t - 0.9)) ** 1.4, y = TALL + f * FLOOR, [a, b] = [k / 6, (k + 1) / 6];
    m.quad([V(x, y + a * FLOOR, -scoop(a)), V(x, y + a * FLOOR, scoop(a)), V(x, y + b * FLOOR, scoop(b)), V(x, y + b * FLOOR, -scoop(b))], TAN);
  }
  if (level > 0) for (const x of [-1, 1]) for (const [y, z] of [[0.04, 0.2], [0.04, 0], [0.04, -0.2], [FLOOR, 0.22], [FLOOR, 0], [FLOOR, -0.22]]) parts.push(painted(new CircleGeometry(0.018, 8).rotateY((x * Math.PI) / 2).translate(x * (W + 0.004), TALL + y, z), WHITE));
  parts.push(m.done());
  return joined(parts.map((p) => (p.deleteAttribute("uv"), p)));
}

const SIDES = 12;
/** Her middle and thickness from tail to beak, lying flat as in flight. */
const RINGS = curved([
  { z: -0.112, y: 0.079, w: 0.007, h: 0.004 }, { z: -0.085, y: 0.078, w: 0.015, h: 0.012 }, { z: -0.045, y: 0.076, w: 0.0255, h: 0.0265 }, { z: 0, y: 0.077, w: 0.0325, h: 0.035 },
  { z: 0.038, y: 0.082, w: 0.0325, h: 0.034 }, { z: 0.064, y: 0.092, w: 0.026, h: 0.028 }, { z: 0.084, y: 0.101, w: 0.0225, h: 0.0245 }, { z: 0.104, y: 0.104, w: 0.021, h: 0.0215 },
  { z: 0.119, y: 0.102, w: 0.0135, h: 0.0135 }, { z: 0.1235, y: 0.101, w: 0.007, h: 0.006 },
], 2);

/** One purple martin, facing +z, feet at 0, lying flat with its wings out: the shader folds them and sits it up.
 *  `part`: across its feathers, along them, and what it is: 0 body, 1 wing, 2 tail, 3 its own color, 3.25 its angry face, 4 a foot. `folded`: where a wing's point lies when folded. */
function birdShape() {
  const at: number[] = [], color: number[] = [], part: number[] = [], folded: number[] = [], side: number[] = [], index: number[] = [], seams: number[][] = [];
  const point = (p: number[], q: number[], c = [1, 1, 1], f = p, w = 0) => {
    at.push(...p);
    color.push(...c);
    part.push(...q);
    folded.push(...f);
    return side.push(w) - 1;
  };
  const grid = (rows: number[][], flip = false) => {
    for (let i = 1; i < rows.length; i++) for (let k = 0; k < rows[i].length - 1; k++) {
      const [a, b, c, d] = [rows[i - 1][k], rows[i - 1][k + 1], rows[i][k], rows[i][k + 1]];
      index.push(...(flip ? [a, c, b, b, c, d] : [a, b, c, b, d, c]));
    }
  };
  // `part.x` on the body: how far up its side, -1 under it to 1 along its back, so the hen's pale belly has an edge.
  grid(RINGS.map((r) => {
    const row = Array.from({ length: SIDES + 1 }, (_, k) => {
      const a = (k / SIDES) * Math.PI * 2 - Math.PI / 2;
      return point([Math.cos(a) * r.w, r.y + Math.sin(a) * r.h, r.z], [k / SIDES, r.z, 0]);
    });
    seams.push([row[0], row[SIDES]]);
    return row;
  }));
  const round = (z: number) => {
    let i = 1;
    while (i < RINGS.length - 1 && RINGS[i].z < z) i++;
    const [a, b] = [RINGS[i - 1], RINGS[i]], t = Math.min(1, Math.max(0, (z - a.z) / (b.z - a.z)));
    return { y: a.y + (b.y - a.y) * t, w: a.w + (b.w - a.w) * t, h: a.h + (b.h - a.h) * t };
  };
  const BEAK = [0.02, 0.019, 0.022];
  // A short wide beak, hooked a little.
  grid([[0.118, 0.0105, 0.0065, 0.1], [0.131, 0.0055, 0.0045, 0.0985], [0.1405, 0.0006, 0.0008, 0.0955]].map(([z, w, h, y]) => Array.from({ length: 7 }, (_, k) => point([Math.cos((k / 6) * 6.2832) * w, y + Math.sin((k / 6) * 6.2832) * h, z], [0, 0, 3], BEAK))));
  for (const s of [-1, 1]) {
    // A big dark eye with a glint, set into the side of its head.
    for (const [size, out, c, dy, dz] of [[0.0052, 0.0006, [0.004, 0.004, 0.005], 0, 0], [0.0014, 0.0026, [0.9, 0.93, 1], 0.0017, 0.0015]] as const) {
      const x = 0.0192 + out, m = point([s * (x + size * 0.35), 0.1075 + dy, 0.1075 + dz], [0, 0, 3], [...c]);
      const rim = Array.from({ length: 8 }, (_, k) => point([s * x, 0.1075 + dy + Math.sin((k / 8) * 6.2832) * size, 0.1075 + dz + Math.cos((k / 8) * 6.2832) * size], [0, 0, 3], [...c]));
      rim.forEach((v, k) => index.push(m, ...(s > 0 ? [rim[(k + 1) % 8], v] : [v, rim[(k + 1) % 8]])));
    }
    // Its angry face, hidden inside its head until then: big pale eyes that glare ahead, and heavy brows down to its beak.
    const face = V(s * 0.55, 0.12, 0.83).normalize(), across = V(face.z, 0, -face.x).normalize().multiplyScalar(s), upward = V(0, 1, 0);
    const mad = (x: number, y: number, out: number, c: number[]) => {
      const p = V(s * 0.0125, 0.1105, 0.113).addScaledVector(face, 0.008 + out).addScaledVector(across, x).addScaledVector(upward, y);
      return point([p.x, p.y, p.z], [0, 0, 3.25], c, [0, 0.105, 0.09]);
    };
    for (const [size, out, c, x, y] of [[0.0125, 0, [0.95, 0.88, 0.6], 0, 0], [0.0052, 0.0012, [0.005, 0.005, 0.006], -0.003, -0.002]] as const) {
      const m = mad(x, y, out, [...c]), rim = Array.from({ length: 12 }, (_, k) => mad(x + Math.cos((k / 12) * 6.2832) * size, y + Math.sin((k / 12) * 6.2832) * size, out, [...c]));
      rim.forEach((v, k) => index.push(m, v, rim[(k + 1) % 12]));
    }
    const brow = [[-0.016, -0.001], [0.015, 0.0125], [0.0165, 0.0195], [-0.0145, 0.0085]].map(([x, y]) => mad(x, y, 0.0026, [0.32, 0.02, 0.015]));
    index.push(brow[0], brow[1], brow[2], brow[0], brow[2], brow[3]);
    // A forked tail: six feathers a side, the outer ones longest.
    const T = [0, 0.4, 0.8, 1];
    for (let k = 0; k < 6; k++) {
      const far = k / 5, long = 0.088 + 0.034 * far ** 1.6, spread = (0.02 + 0.2 * far) * s, wide = [0.0035, 0.0055, 0.0055, 0.0022];
      grid(T.map((t, i) => [-1, 1].map((e) => point([Math.sin(spread) * long * t + s * 0.004 * far + e * wide[i], 0.081 - 0.0012 * k, -0.092 - Math.cos(spread) * long * t], [e, t, 2], [1, 1, 1]))));
    }
    // A long wing: broad by the body, bent at the wrist and swept back to a point. Its back edge is cut into feathers.
    const N = 18, rows: number[][] = [];
    for (let i = 0; i <= N; i++) {
      const t = i / N, front = 0.046 + 0.05 * t - 0.17 * t ** 2.1, chord = 0.084 * (1 - t ** 2.6) ** 0.9 * (1 - 0.32 * t) + 0.002, cut = t > 0.12 && i % 2 ? 0.007 : 0;
      const row: number[] = [];
      for (let k = 0; k <= 3; k++) {
        const c = k / 3, z = front - (chord - (k === 3 ? cut : 0)) * c;
        const open = [s * (0.022 + 0.232 * t), 0.094 + 0.006 * Math.sin(c * Math.PI) * (1 - t), z];
        // Folded: along its side, the front edge low and the back edge over its back, the points crossing past its tail.
        const fz = 0.062 - 0.262 * t ** 0.86, r = round(fz), up = (-0.5 + 1.5 * c) * (1 - t) ** 0.7 + 0.62 * (1 - (1 - t) ** 0.7);
        const w = Math.max(r.w, 0.012) + 0.004, h = Math.max(r.h, 0.01) + 0.003;
        row.push(point(open, [c, t, 1], [1, 1, 1], [s * Math.cos(up) * w * (1 - 0.35 * t), r.y + Math.sin(up) * h + 0.004 * t, fz], s));
      }
      rows.push(row);
    }
    grid(rows, s > 0);
    // Short legs, and toes round the rail.
    const FOOT = [0.045, 0.036, 0.034];
    const leg = (a: number[], b: number[], w: number) => grid([a, b].map((p) => [-1, 0, 1].map((e) => point([p[0] + e * w, p[1], p[2] + (e ? 0 : w)], [0, 0, 4], FOOT))));
    leg([s * 0.012, 0.045, -0.004], [s * 0.013, 0.004, 0], 0.0026);
    for (const a of [-0.4, 0, 0.4, Math.PI]) leg([s * 0.013, 0.005, 0], [s * 0.013 + Math.sin(a) * 0.018, 0.0005, Math.cos(a) * 0.018], 0.0018);
  }
  const shape = new BufferGeometry();
  for (const [name, list, size] of [["position", at, 3], ["color", color, 3], ["part", part, 3], ["folded", folded, 3], ["wing", side, 1]] as const) shape.setAttribute(name, new Float32BufferAttribute(list, size));
  shape.setIndex(index);
  shape.computeVertexNormals();
  const n = shape.getAttribute("normal"), va = V(0, 0, 0), vb = V(0, 0, 0);
  for (const [a, b] of seams) {
    va.fromBufferAttribute(n, a).add(vb.fromBufferAttribute(n, b)).normalize();
    for (const i of [a, b]) n.setXYZ(i, va.x, va.y, va.z);
  }
  return shape;
}

/** Folds or beats its wings, sits it up, turns its head, and paints its feathers: a male glossy violet-blue all over, a hen
 *  gray and brown with a pale belly. */
const plumage = (shader: WebGLProgramParametersWithUniforms) => {
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", /* glsl */ `#include <common>
      attribute float wing; attribute vec3 part; attribute vec3 folded; attribute vec4 pose; // pose: the wings' beat (below -1 folded), its head's turn, its nod, and whether it is a hen (2 more: it is angry)
      varying vec3 vPart; varying float vHen; varying float vShut;
      vec3 turned(vec3 p, float real) {
        float head = part.z > 3.5 || part.z == 1.0 || part.z == 2.0 ? 0.0 : smoothstep(0.05, 0.085, position.z);
        vec3 nape = vec3(0.0, 0.092, 0.07) * real;
        float a = pose.y * head, n = pose.z * head;
        vec3 q = p - nape;
        q.yz = vec2(q.y * cos(n) - q.z * sin(n), q.y * sin(n) + q.z * cos(n));
        p = vec3(q.x * cos(a) + q.z * sin(a), q.y, q.z * cos(a) - q.x * sin(a)) + nape;
        if (pose.x < -1.0 && part.z < 3.5) { // it sits up, but its feet stay flat
          vec3 hip = vec3(0.0, 0.055, 0.0) * real;
          q = p - hip;
          float t = -0.62 + 0.42 * head * (1.0 - real); // its face looks ahead, not up
          p = vec3(q.x, q.y * cos(t) - q.z * sin(t), q.y * sin(t) + q.z * cos(t)) + hip;
        }
        return p;
      }`)
    .replace("#include <beginnormal_vertex>", /* glsl */ `#include <beginnormal_vertex>
      if (abs(wing) > 0.5 && pose.x < -1.0) objectNormal = normalize(vec3(wing * 0.75, 0.62, 0.12));
      objectNormal = turned(objectNormal, 0.0);`)
    .replace("#include <begin_vertex>", /* glsl */ `#include <begin_vertex>
      vPart = part; vHen = mod(pose.w, 2.0);
      if (abs(part.z - 3.25) < 0.1 && pose.w < 1.5) transformed = folded; vShut = step(pose.x, -1.0);
      if (abs(wing) > 0.5) {
        if (pose.x < -1.0) transformed = folded;
        else {
          float far = abs(position.x) - 0.022;
          transformed.y += (sin(pose.x) * 0.8 + 0.12) * far + sin(pose.x - 0.9) * 4.2 * far * far * 0.9; // the tip trails the beat
          transformed.x -= wing * abs(sin(pose.x)) * far * 0.22;
        }
      }
      if (part.z > 3.5 && pose.x > -1.0) transformed = vec3(0.0, 0.06, -0.02); // feet tucked away in the air
      transformed = turned(transformed, 1.0);`);
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <common>", /* glsl */ `#include <common>
      varying vec3 vPart; varying float vHen; varying float vShut;
      float own(vec2 c) { return fract(sin(dot(c, vec2(12.99, 78.23))) * 43758.5); }
      float gloss = 0.0;`)
    .replace("#include <color_fragment>", /* glsl */ `#include <color_fragment>
      if (vPart.z < 2.5) {
        vec3 he, she;
        float lit = 0.0;
        if (vPart.z < 0.5) { // small round feathers in rows, tail to head
          vec2 q = vec2(vPart.x * 22.0, -vPart.y * 95.0);
          float soft = clamp(1.4 - 2.0 * max(fwidth(q.x), fwidth(q.y)), 0.0, 1.0);
          float row = floor(q.y), x = fract(q.x + 0.5 * mod(row, 2.0)) - 0.5, end = 0.4 + 0.6 * sqrt(max(0.0, 1.0 - 3.9 * x * x)), v = fract(q.y);
          float id = own(vec2(mod(floor(q.x + 0.5 * mod(row, 2.0)), 22.0), row));
          lit = soft * (0.3 * smoothstep(0.55, 1.0, v / end) * step(v, end) - 0.32 * step(end, v) + 0.22 * (id - 0.5));
          float back = 0.5 - 0.5 * cos(vPart.x * 6.283); // 0 under it, 1 on its back
          he = vec3(0.011, 0.012, 0.062);
          gloss = 0.7 + 0.6 * id;
          float breast = smoothstep(0.0, 0.06, vPart.y);
          vec3 under = mix(vec3(0.5, 0.48, 0.45), vec3(0.2, 0.185, 0.18), breast) * (1.0 - soft * 0.35 * step(0.55, id) * smoothstep(0.3, 0.7, v));
          she = mix(under, mix(vec3(0.062, 0.058, 0.066), vec3(0.15, 0.14, 0.14), smoothstep(0.1, 0.118, vPart.y)), smoothstep(0.42, 0.62, back + 0.12 * (id - 0.5)));
        } else { // long feathers, each edged a little paler
          bool wing = vPart.z < 1.5;
          // Open, a wing's quills fan out behind it; shut, they lie lengthwise, one under the other.
          float lane = wing ? mix(vPart.y * 9.0 + 0.5 + vPart.x * 0.35, vPart.x * 4.5 + vPart.y * 3.2, vShut) : vPart.x * 0.5, f = fract(lane), soft = clamp(1.4 - 3.0 * fwidth(lane), 0.0, 1.0);
          float quills = wing ? mix(smoothstep(0.3, 0.42, vPart.x), smoothstep(0.2, 0.32, vPart.y), vShut) : 1.0;
          lit = soft * quills * (0.55 * smoothstep(0.8, 0.95, f) - 0.45 * (1.0 - smoothstep(0.0, 0.25, f)));
          float cover = mix(vPart.x * 9.0, vPart.y * 26.0 + 0.5 * step(0.5, fract(vPart.x * 3.0)), vShut);
          lit += wing ? soft * (1.0 - quills) * 0.3 * (smoothstep(0.5, 0.9, fract(cover)) - 0.4) : 0.0;
          he = mix(vec3(0.012, 0.012, 0.045), vec3(0.016, 0.014, 0.02), quills);
          she = vec3(0.05, 0.043, 0.042);
          gloss = 1.0 - 0.8 * quills;
        }
        diffuseColor.rgb = mix(he, she, vHen) * (1.0 + lit);
        gloss *= (1.0 - 0.88 * vHen) * (1.0 + lit);
      }`)
    .replace("#include <opaque_fragment>", /* glsl */ `
      { // The shine turns from blue to violet as it turns from you.
        float turn = saturate(dot(normal, normalize(vViewPosition)));
        vec3 sheen = mix(vec3(0.09, 0.03, 0.2), vec3(0.02, 0.055, 0.25), smoothstep(0.25, 0.85, turn));
        outgoingLight += gloss * sheen * (0.22 + 0.5 * saturate(normalize(vNormal).y * 0.6 + 0.4)) * 0.5;
      }
      #include <opaque_fragment>`);
};

/** From one side to the other, quickly but not at once. */
const quick = (v: number, soft: number) => Math.max(-1, Math.min(1, v / soft));

type Bird = { home: Vector3; turn: number; at: Vector3; speed: Vector3; mode: "sits" | "turn" | "goes" | "gone" | "back" | "mad"; clock: number; from: Vector3; /** How far it has puffed itself up, 0 to 1. */ big: number };
/** Where each sits (from the pole's foot), which way it faces, and whether it is a hen: those are gray and brown. */
const SEATS: [number, number, number, number, boolean][] = [
  [-0.12, TALL + 2 * FLOOR + 0.51, 0, 0.7, false], [0.12, TALL + 2 * FLOOR + 0.51, 0, -0.5, true],
  [-0.28, TALL + FLOOR + 0.122, OUT, 1.2, false], [0.42, TALL + FLOOR + 0.122, OUT, -0.4, true],
  [0.1, TALL + 0.122, OUT, 0.9, false], [-0.35, TALL + 0.122, -OUT, 2.6, false],
];

function makeMartins() {
  const look = new MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: DoubleSide });
  const house = new Mesh(build(), look);
  settles(house, 0.45);
  const shade = new CircleGeometry(1, 20), alpha = new Float32Array(shade.getAttribute("position").count * 4);
  alpha[3] = 1;
  shade.setAttribute("color", new Float32BufferAttribute(alpha, 4));
  shade.scale(0.5, 0.36, 1).rotateX(-Math.PI / 2).rotateY(0.92).translate(0.2, 0.025, -0.22);
  const soft = new Mesh(shade, new MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.3, depthWrite: false, toneMapped: false }));

  const shape = birdShape();
  // Below -1 its wings are folded; from 0 up they beat.
  const poses = new InstancedBufferAttribute(new Float32Array(SEATS.flatMap((s) => [-9, 0, 0, s[4] ? 1 : 0])), 4).setUsage(DynamicDrawUsage);
  shape.setAttribute("pose", poses);
  const feathers = new MeshStandardMaterial({ vertexColors: true, roughness: 0.42, side: DoubleSide });
  feathers.onBeforeCompile = plumage;
  feathers.customProgramCacheKey = () => "martins";
  const birds = new InstancedMesh(shape, feathers, SEATS.length);
  birds.boundingSphere = new Sphere(V(0, TALL + FLOOR, 0), 1.3); // all of them, on their perches
  const flock: Bird[] = SEATS.map(([x, y, z, turn]) => ({ home: V(x, y, z), turn, at: V(x, y, z), speed: V(0, 0, 0), from: V(0, 0, 0), mode: "sits", clock: 0, big: 0 }));

  const top = new Group(), group = new Group();
  top.add(house, birds);
  group.add(soft, top);
  group.visible = false;
  const m = new Matrix4(), q = new Quaternion(), e = new Euler(0, 0, 0, "YXZ"), size = new Vector3();
  const sway = { x: 0, z: 0, vx: 0, vz: 0, rest: 0 };
  const ROUND = 4.6, NEAR = 4; // the seconds a turn in the air takes, and how close he comes
  const him = { x: 0, z: 0, wait: 3, near: false };
  let set = false, turns = 0;
  const temper = makeTemper(), face = V(0, 0, 0), spot = V(0, 0, 0), UP = V(0, 1, 0);
  const SCOLDS = 7.5, FAR = 14; // seconds, and how far from its house it follows him
  /** One of them goes for him. A male if there is one, from its perch if one still sits there. */
  const attack = () => {
    const males = flock.filter((_, i) => !SEATS[i][4]), bird = males.find((b) => b.mode === "sits") ?? males.find((b) => b.mode === "gone") ?? males[0];
    if (bird.mode === "gone") bird.at.copy(bird.home).add(V(0, 3, 0));
    Object.assign(bird, { mode: "mad", clock: 0 });
  };
  return {
    group, flock, sway,
    /** He has run into the pole, going this way. Says how hard, 0 if not enough to shake it, and whether one of them has had enough of him. */
    knock(vx: number, vz: number, calm: boolean) {
      const hard = Math.min(1, Math.hypot(vx, vz) / 5);
      if (hard < 0.12 || sway.rest > 0) return { hard: 0, mad: false };
      sway.rest = 1.2;
      sway.vx += vx * 0.045;
      sway.vz += vz * 0.045;
      const mad = !calm && temper(performance.now() / 1000);
      if (mad) attack();
      const off = flock.filter((b) => b.mode === "sits" || b.mode === "turn").slice(0, 2);
      off.forEach((b, k) => {
        const way = Math.atan2(vx, vz) + (k ? 0.7 : -0.5);
        b.mode = "goes";
        b.clock = -0.12 * k;
        b.speed.set(Math.sin(way) * 2.2, 2.4, Math.cos(way) * 2.2);
      });
      return { hard, mad };
    },
    /** He goes by: one bird is up and round, and back on its perch. */
    pass(dt: number, { at }: Drive) {
      const pace = Math.hypot(at.x - him.x, at.z - him.z) / Math.max(dt, 1e-3), near = Math.hypot(at.x - MARTINS.x, at.z - MARTINS.z) < NEAR, came = near && !him.near;
      Object.assign(him, { x: at.x, z: at.z, wait: him.wait - dt });
      if (near && (pace < 0.5 || him.wait > 0)) return; // not yet: he may still be on his way in
      him.near = near;
      if (!came || !group.visible) return;
      const bird = [0, 2, 1, 4, 3].map((k) => flock[(k + turns * 2) % 5]).find((b) => b.mode === "sits");
      if (!bird) return;
      turns++;
      him.wait = 11;
      Object.assign(bird, { mode: "turn", clock: 0 });
      sound.flit();
      hear("birds", MARTINS.x, MARTINS.z, 3);
    },
    step(dt: number, land: Farmland | null, { at: he, yaw }: Drive) {
      if (!set && land) {
        const y = land.height(MARTINS.x, MARTINS.z);
        if (Number.isFinite(y)) {
          group.position.set(MARTINS.x, y, MARTINS.z);
          top.rotation.y = MARTINS.turn;
          set = true;
        }
      }
      const up = Math.max(0, Math.min(1, pop.value * 8 - 7)) * barnUp();
      group.visible = set && up > 0;
      if (!group.visible) return;
      group.scale.set(1, Math.max(0.001, up), 1); // it stands up out of the card
      // The pole is stiff: a quick shiver, soon over. It never leans for good.
      sway.rest -= dt;
      for (const [k, v] of [["x", "vx"], ["z", "vz"]] as const) {
        sway[v] += (-190 * sway[k] - 5 * sway[v]) * dt;
        sway[k] += sway[v] * dt;
      }
      group.rotation.set(sway.z, 0, -sway.x);
      flock.forEach((b, i) => {
        b.clock += dt;
        let turn = b.turn, tip = 0, flap = -9, scale = 1.3, look = 0, nod = 0;
        if (b.mode === "goes" && b.clock > 0) {
          // Up and away in a wide curve, faster and faster.
          const way = Math.atan2(b.speed.x, b.speed.z) + (i % 2 ? 0.55 : -0.45) * dt, fast = Math.min(9, 2.5 + b.clock * 3);
          b.speed.set(Math.sin(way) * fast, 2.6 - 0.25 * b.clock, Math.cos(way) * fast);
          b.at.addScaledVector(b.speed, dt);
          scale *= Math.min(1, Math.max(0, 7 - b.clock));
          if (b.clock > 7) Object.assign(b, { mode: "gone", clock: 0 });
        } else if (b.mode === "turn") {
          // Off along the porch, out over the snow in a wide ring, and in again from the other side.
          const t = Math.min(1, b.clock / ROUND), a = Math.PI * 2 * (t * t * (3 - 2 * t) * 0.55 + t * 0.45), out = b.home.z < 0 ? -1 : 1, s = i % 2 ? -1 : 1;
          b.speed.copy(b.at);
          b.at.set(b.home.x + s * Math.sin(a) * 2.3, b.home.y + 0.95 * Math.sin(Math.PI * t) ** 2 + 0.12 * Math.sin(a * 2) * Math.sin(Math.PI * t), b.home.z + out * (1 - Math.cos(a)) * 1.7);
          b.speed.subVectors(b.at, b.speed);
          if (t === 1) {
            Object.assign(b, { mode: "sits", clock: 0 });
            b.at.copy(b.home);
          }
        } else if (b.mode === "gone") {
          scale = 0;
          if (b.clock > 14 + (i % 2) * 2) {
            b.from.copy(b.home).add(V(i % 2 ? 16 : -14, 6, 12));
            Object.assign(b, { mode: "back", clock: 0 });
          }
        } else if (b.mode === "back") {
          const t = Math.min(1, b.clock / 4.5), k = 1 - (1 - t) ** 2.2;
          b.speed.copy(b.at);
          b.at.lerpVectors(b.from, b.home, k);
          b.at.y += Math.sin(t * Math.PI) * 0.8;
          b.speed.subVectors(b.at, b.speed);
          if (!b.big) scale *= Math.min(1, t * 6);
          if (t === 1) {
            b.mode = "sits";
            b.at.copy(b.home);
          }
        } else if (b.mode === "mad") {
          // At him, and to and fro before his face, scolding. Twice it makes a dash at his nose. Then home, and it has said its piece.
          const t = b.clock, swing = Math.sin(t * 1.9) * 0.75, dash = Math.max(0, Math.sin((t - 1.4) * 2.1)) ** 6;
          const local = (x: number, y: number, z: number, to: Vector3) => to.set(x, y, z).sub(group.position).applyAxisAngle(UP, -MARTINS.turn);
          local(he.x + Math.sin(yaw) * 1.25, he.y + 2.05, he.z + Math.cos(yaw) * 1.25, face);
          const way = yaw + swing, out = 2.2 - 0.6 * dash;
          local(he.x + Math.sin(way) * out, he.y + 2.05 + 0.12 * Math.sin(t * 9) - 0.2 * dash, he.z + Math.cos(way) * out, spot);
          b.speed.copy(b.at);
          b.at.lerp(spot, 1 - Math.exp(-dt * Math.min(7, 1.2 + t * 4)));
          b.speed.subVectors(b.at, b.speed);
          turn = Math.atan2(face.x - b.at.x, face.z - b.at.z);
          tip = -0.35 + 0.25 * dash; // upright in the air
          look = 0.35 * Math.sin(t * 23) * (1 - dash); // it shakes its head at him
          nod = 0.35 + 0.15 * Math.sin(t * 17);
          flap = (t * 46) % (Math.PI * 2);
          if (t > SCOLDS || Math.hypot(he.x - MARTINS.x, he.z - MARTINS.z) > FAR) {
            b.from.copy(b.at);
            Object.assign(b, { mode: "back", clock: 0 });
          }
        } else if (b.mode === "sits") { // now and then it looks the other way
          tip = 0.03 * Math.sin(b.clock * 0.9 + i * 2);
          turn += 0.35 * quick(Math.sin(b.clock * 0.37 + i * 1.9), 0.06);
          // Its head goes in quick little turns, and now and then it reaches down to its breast to tidy a feather.
          const at = b.clock * 0.55 + i * 3.7, step = Math.floor(at), ease = Math.min(1, (at - step) * 9), away = (k: number) => Math.sin((k + i * 5) * 12.9898) * 0.95;
          const tidy = (b.clock + i * 4.3) % 23, down = Math.min(1, Math.max(0, tidy * 4)) * Math.min(1, Math.max(0, (2.6 - tidy) * 4));
          look = (away(step - 1) + (away(step) - away(step - 1)) * ease * ease * (3 - 2 * ease)) * (1 - down) + down * (0.9 + 0.12 * Math.sin(tidy * 17));
          nod = down * (0.75 + 0.1 * Math.sin(tidy * 21));
        }
        if (b.mode === "goes" || b.mode === "back" || b.mode === "turn") {
          const flat = Math.hypot(b.speed.x, b.speed.z);
          turn = Math.atan2(b.speed.x, b.speed.z);
          tip = flat > 1e-6 ? -Math.atan2(b.speed.y, flat) * 0.7 : 0;
          flap = (b.clock * 34) % (Math.PI * 2);
          // Martins beat a few times, then sail.
          if (b.mode === "turn" && b.clock > 0.9 && b.clock < ROUND - 0.8 && Math.sin(b.clock * 3.1) > 0.1) flap = 0.12;
        }
        b.big = Math.min(1, Math.max(0, b.big + (b.mode === "mad" ? dt * 1.6 : -dt * 0.35)));
        scale *= 1 + 1.1 * b.big;
        poses.setXYZW(i, flap, look, nod, (SEATS[i][4] ? 1 : 0) + (b.big > 0.15 ? 2 : 0));
        birds.setMatrixAt(i, m.compose(b.at, q.setFromEuler(e.set(tip, turn, 0)), size.setScalar(Math.max(0.0001, scale))));
      });
      poses.needsUpdate = birds.instanceMatrix.needsUpdate = true;
      birds.frustumCulled = flock.every((b) => b.mode === "sits"); // one in the air can be anywhere
    },
    drop() {
      for (const mesh of [house, soft, birds]) {
        mesh.geometry.dispose();
        (mesh.material as MeshStandardMaterial).dispose();
      }
      birds.dispose();
    },
  };
}

const martins = makeMartins();
/** He has run into the pole: `hard` is 0 if he only leaned on it. */
export const knockPole = martins.knock;

export function Martins({ land, drive, calm }: { land: () => Farmland | null; drive: { current: Drive }; calm: boolean }) {
  const it = useMemo(() => martins, []);
  useEffect(() => {
    if (import.meta.env.DEV) Object.assign(window, { cardMartins: it });
    return () => it.drop();
  }, [it]);
  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    if (!calm) it.pass(dt, drive.current);
    it.step(dt, land(), drive.current);
  });
  return <primitive object={it.group} />;
}
