// A small brown outhouse: weathered boards, a moon cut in the door, a wreath under it, and snow on its slanting roof.
// When Naji trots by close in front, it rocks, and the door swings open a little and claps shut. A lantern hangs inside:
// its light comes out through the moon and the cracks in the door, and you can see the toilet through them.
// The other walls are tight. It has stood there a long time, and leans.
// Once he runs into it the door opens and stays open, and there is a framed sign over the toilet.
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import { AdditiveBlending, CanvasTexture, CircleGeometry, Color, ConeGeometry, CylinderGeometry, DoubleSide, Float32BufferAttribute, Group, LatheGeometry, Mesh, MeshBasicMaterial, MeshStandardMaterial, Path, PlaneGeometry, Shape, ShapeGeometry, SRGBColorSpace, TorusGeometry, Vector2, Vector3, type BufferGeometry } from "three";
import { OUTHOUSE } from "./privy";
import { barnUp, pop } from "./pop";
import { joined, maker, painted, rod, rough, V } from "./shapes";
import { sound } from "./sound";
import { level } from "./quality";
import { settles } from "./settle";

const BROWN = "#7d5638", DARK = "#4f3524", LIGHT = "#94694a", SNOW = "#eef3f8";
const W = 0.56, D = 0.6, FRONT = 2.2, BACK = 1.86; // half its width and depth, and how high its walls are
const N = level === 0 ? 4 : 6; // boards to a side
const LEAN = { x: -0.028, z: 0.062 }; // how it has settled: back a little, and over to one side
const DOOR = 0.36, SILL = 0.1, LINTEL = 1.9; // half the doorway's width, and where it starts and ends

/** The lantern hangs where the moon shows it. */
const LAMP = { x: -0.1, y: 1.62, z: -0.12 };
const WIDE = 1.95; // how far the door opens when he runs into it
const SEEN = 15; // meters: from further off nobody can see in

/** A box with no bottom. */
const boxes = (m: ReturnType<typeof maker>) => (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, paint: string, shade = 1) => {
    const p = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
    p.forEach(([x, z], i) => {
      const [u, w] = p[(i + 1) % 4];
      m.quad([V(u, y0, w), V(x, y0, z), V(x, y1, z), V(u, y1, w)], paint, shade);
    });
    m.quad([V(x0, y1, z1), V(x1, y1, z1), V(x1, y1, z0), V(x0, y1, z0)], paint, shade);
  };

function roof(m: ReturnType<typeof maker>, top: (z: number) => number) {
  // The roof slants to the back. Its snow is thick, and hangs over a little.
  const slab = (over: number, low: number, high: number, paint: string) => {
    const x = W + over, z0 = -D - over - 0.05, z1 = D + over + 0.05, a = [V(-x, top(z0) + low, z0), V(x, top(z0) + low, z0), V(x, top(z1) + low, z1), V(-x, top(z1) + low, z1)], b = a.map((p) => p.clone().setY(p.y + high - low));
    if (paint === SNOW) for (const p of b) p.set(p.x * 0.9, p.y, p.z * 0.92);
    a.forEach((p, i) => m.quad([a[(i + 1) % 4], p, b[i], b[(i + 1) % 4]], paint, 0.96));
    m.quad([b[3], b[2], b[1], b[0]], paint);
    m.quad(a, paint, 0.7);
  };
  slab(0.14, 0, 0.055, DARK);
  slab(0.16, 0.055, 0.2, SNOW);
}

function build() {
  const m = maker(), parts: BufferGeometry[] = [], box = boxes(m);
  const top = (z: number) => BACK + ((z + D) / (2 * D)) * (FRONT - BACK);
  // Upright boards, each its own brown, with a dark gap between.
  for (let k = 0; k < N; k++) {
    const a = k / N, b = (k + 1) / N, gap = 0.007 + 0.009 * rough(k * 3 + 1), tone = (i: number) => 0.84 + 0.3 * rough(k * 7 + i);
    for (const s of [-1, 1]) {
      const z0 = -D + a * 2 * D + gap, z1 = -D + b * 2 * D - gap;
      m.quad([V(s * W, -0.25, z0), V(s * W, -0.25, z1), V(s * W, top(z1), z1), V(s * W, top(z0), z0)], BROWN, tone(s + 3));
      if (s > 0) continue;
      const x0 = -W + a * 2 * W + gap, x1 = -W + b * 2 * W - gap;
      m.quad([V(x0, -0.25, -D), V(x1, -0.25, -D), V(x1, BACK, -D), V(x0, BACK, -D)], BROWN, tone(4));
    }
  }
  for (const s of [-1, 1]) {
    m.quad([V(s * (W - 0.01), -0.25, -D), V(s * (W - 0.01), -0.25, D), V(s * (W - 0.01), FRONT, D), V(s * (W - 0.01), BACK, -D)], DARK, 0.7);
    // The front: a board each side of the doorway, and one over it.
    m.quad([V(s * DOOR, -0.25, D), V(s * W, -0.25, D), V(s * W, FRONT, D), V(s * DOOR, FRONT, D)], BROWN, 0.9 + 0.1 * s);
    // Corner posts: only the two sides of each that show.
    for (const t of [-1, 1]) {
      const y = t > 0 ? FRONT : BACK, x = s * (W + 0.04), z = t * (D + 0.04), x0 = s * (W - 0.04), z0 = t * (D - 0.04);
      m.quad([V(x0, -0.25, z), V(x, -0.25, z), V(x, y, z), V(x0, y, z)], DARK, 1.15);
      m.quad([V(x, -0.25, z), V(x, -0.25, z0), V(x, y, z0), V(x, y, z)], DARK, 1.15);
    }
  }
  m.quad([V(-W, -0.25, 0.01 - D), V(W, -0.25, 0.01 - D), V(W, BACK, 0.01 - D), V(-W, BACK, 0.01 - D)], DARK, 0.7);
  m.quad([V(-DOOR, LINTEL, D), V(DOOR, LINTEL, D), V(DOOR, FRONT, D), V(-DOOR, FRONT, D)], BROWN, 1.05);
  box(-0.42, 0.42, -0.25, 0.07, D, D + 0.32, BROWN, 0.9); // the step
  box(-0.4, 0.4, 0.07, 0.115, D + 0.09, D + 0.31, SNOW);
  roof(m, top);
  // A pipe for the smell, with its own cap of snow.
  parts.push(rod(V(0.34, 1.9, -0.42), V(0.34, 2.62, -0.42), 0.045, "#3a3a40", 6), rod(V(0.34, 2.62, -0.42), V(0.34, 2.68, -0.42), 0.07, SNOW, 6));
  // Snow the wind has left against its foot.
  for (const [x, z, wx, wz] of [[-W - 0.02, -0.1, 0.2, 0.6], [W + 0.02, 0.05, 0.18, 0.55], [0, -D - 0.02, 0.62, 0.2], [-0.62, D - 0.02, 0.2, 0.18], [0.62, D - 0.02, 0.2, 0.18]]) {
    const heap = new CircleGeometry(1, 9), P = heap.getAttribute("position");
    for (let i = 0; i < P.count; i++) P.setXYZ(i, P.getX(i) * wx, i ? -0.09 : 0.13, -P.getY(i) * wz);
    heap.computeVertexNormals();
    parts.push(painted(heap.translate(x, 0, z), SNOW));
  }
  parts.push(m.done());
  return joined(parts.map((p) => (p.deleteAttribute("uv"), p)));
}

/** The door, with its hinge at x = 0: its boards, two battens and a brace, hinges, a wooden latch, the moon and the wreath. */
function door() {
  const m = maker(), parts: BufferGeometry[] = [], box = boxes(m), OVER = 1.52; // one wide board across the top, for the moon
  for (let k = 0; k < 4; k++) box(-0.36 + k * 0.18 + 0.018, -0.18 + k * 0.18 - 0.018, SILL, OVER, D, D + 0.035, LIGHT, 0.88 + 0.22 * rough(k + 60));
  for (const y of [0.32, 1.12]) {
    box(-0.34, 0.34, y - 0.05, y + 0.05, D + 0.035, D + 0.06, BROWN);
    box(-0.39, -0.2, y - 0.02, y + 0.02, D + 0.06, D + 0.072, "#26262a");
  }
  m.stick(V(-0.28, 0.39, D + 0.045), V(0.28, 1.05, D + 0.045), 0.07, BROWN);
  box(0.24, 0.4, 0.8, 0.86, D + 0.04, D + 0.085, DARK);
  // The crescent moon is sawn right through it: one circle less another.
  const board = new Shape(), moon = new Path(), big = 0.155, less = 0.128, off = 0.062, mx = 0.02, my = 1.708;
  const px = (off * off + big * big - less * less) / (2 * off), py = Math.sqrt(big * big - px * px); // where the two meet: its horns
  board.moveTo(-0.346, OVER + 0.02).lineTo(0.346, OVER + 0.02).lineTo(0.346, LINTEL).lineTo(-0.346, LINTEL).closePath();
  moon.absarc(mx, my, big, Math.atan2(py, px), Math.PI * 2 - Math.atan2(py, px), false);
  moon.absarc(mx + off, my, less, Math.PI * 2 - Math.atan2(py, px - off), Math.atan2(py, px - off), true);
  board.holes.push(moon);
  for (const z of [D + 0.036, D + 0.008]) parts.push(painted(new ShapeGeometry(board, level === 0 ? 7 : 12).translate(0, 0, z), z > D + 0.02 ? LIGHT : DARK));
  parts.push(painted(new TorusGeometry(0.115, 0.036, 4, level === 0 ? 10 : 12).translate(0, 1.33, D + 0.07), "#2f6b45"));
  for (const s of [-1, 1]) m.quad([V(0, 1.23, D + 0.115), V(s * 0.075, 1.185, D + 0.11), V(s * 0.08, 1.265, D + 0.11), V(0, 1.245, D + 0.115)], "#b3202c");
  parts.push(m.done());
  return joined(parts.map((p) => (p.deleteAttribute("uv"), p))).translate(DOOR, 0, -D);
}

/** A china toilet: the foot and bowl, the water in it, the seat, the lid leaning back on the tank, and the tank with its handle. */
function toilet() {
  const CHINA = new Color("#f7f5ef"), LEVEL = level === 0 ? 12 : 20, z = -0.14, out: BufferGeometry[] = [];
  /** Glazed: rounder shading than its few triangles, bluish in its own shade, and a glint of the lantern. */
  const glaze = (shape: BufferGeometry, deep = 1) => {
    const n = shape.getAttribute("normal"), at = shape.getAttribute("position"), one = new Vector3(), to = new Vector3();
    return painted(shape, (p, i) => {
      one.fromBufferAttribute(n, i);
      to.set(LAMP.x, LAMP.y, 0.5).sub(p).normalize();
      const facing = Math.max(0, one.dot(to)), low = Math.min(1, 0.55 + at.getY(i) * 0.75);
      const c = CHINA.clone().multiplyScalar((0.34 + 0.72 * facing) * low * deep);
      c.b *= 1.18 - 0.18 * facing;
      return c.addScalar(0.55 * facing ** 18);
    });
  };
  /** Longer toward the front than the back, as they are. */
  const egg = (shape: BufferGeometry) => {
    const p = shape.getAttribute("position");
    for (let i = 0; i < p.count; i++) if (p.getZ(i) > 0) p.setZ(i, p.getZ(i) * 1.32);
    shape.computeVertexNormals();
    return shape.translate(0, 0, z);
  };
  const turned = (line: number[][]) => egg(new LatheGeometry(line.map(([r, y]) => new Vector2(r, y)), LEVEL));
  out.push(glaze(turned([[0.135, 0.11], [0.13, 0.14], [0.1, 0.19], [0.098, 0.25], [0.125, 0.33], [0.17, 0.42], [0.188, 0.49], [0.19, 0.515]])));
  out.push(glaze(turned([[0.135, 0.515], [0.128, 0.46], [0.1, 0.4], [0.07, 0.372]]), 0.72));
  out.push(painted(egg(new CircleGeometry(0.09, 14).rotateX(-Math.PI / 2).translate(0, 0.392, 0)), "#5f8391"));
  out.push(glaze(egg(new TorusGeometry(0.158, 0.034, 6, LEVEL).rotateX(-Math.PI / 2).scale(1, 0.5, 1).translate(0, 0.53, 0))));
  // The lid, up, leaning on the tank.
  const lid = new CylinderGeometry(0.185, 0.185, 0.022, LEVEL), P = lid.getAttribute("position");
  for (let i = 0; i < P.count; i++) if (P.getZ(i) > 0) P.setZ(i, P.getZ(i) * 1.32);
  lid.translate(0, 0, 0.16).rotateX(-Math.PI / 2 - 0.1);
  lid.computeVertexNormals();
  out.push(glaze(lid.translate(0, 0.54, -0.31), 0.93));
  // The tank, a little wider at its top, and its cover.
  const tank = new CylinderGeometry(0.29, 0.265, 0.36, 4, 1).rotateY(Math.PI / 4).scale(1.12, 1, 0.42).toNonIndexed();
  tank.computeVertexNormals();
  out.push(glaze(tank.translate(0, 0.74, -0.46), 0.95));
  const cover = new CylinderGeometry(0.3, 0.315, 0.045, 4, 1).rotateY(Math.PI / 4).scale(1.12, 1, 0.45).toNonIndexed();
  cover.computeVertexNormals();
  out.push(glaze(cover.translate(0, 0.94, -0.46)));
  // The handle you should use twice, and the water pipe.
  out.push(rod(V(-0.185, 0.86, -0.375), V(-0.185, 0.86, -0.345), 0.017, "#c9ccd2", 7), rod(V(-0.19, 0.86, -0.342), V(-0.1, 0.845, -0.335), 0.01, "#e8eaee", 5, 0.014));
  out.push(rod(V(-0.2, 0.11, -0.5), V(-0.2, 0.58, -0.47), 0.011, "#aeb2b8", 5));
  return out;
}

/** What is in there, by lantern light: a real flushing toilet, somehow, and a roll of paper. The light is in the colors. */
function inside() {
  const m = maker(), parts: BufferGeometry[] = [], d = 0.02;
  m.quad([V(-W + d, 0.11, -D + d), V(-W + d, 0.11, D), V(W - d, 0.11, D), V(W - d, 0.11, -D + d)], DARK, 0.62);
  // The inner faces of the same boards, dark between.
  const top = (z: number) => BACK + ((z + D) / (2 * D)) * (FRONT - BACK);
  for (let k = 0; k < N; k++) {
    const a = k / N, b = (k + 1) / N, gap = 0.007, z0 = -D + a * 2 * D + gap, z1 = -D + b * 2 * D - gap, x0 = -W + a * 2 * W + gap, x1 = -W + b * 2 * W - gap;
    for (const s of [-1, 1]) m.quad([V(s * (W - 0.03), 0, z0), V(s * (W - 0.03), 0, z1), V(s * (W - 0.03), top(z1), z1), V(s * (W - 0.03), top(z0), z0)], BROWN, 0.8);
    for (const [y0, y1] of [[0, 1.1], [1.1, 1.5], [1.5, BACK]]) m.quad([V(x0, y0, 0.03 - D), V(x1, y0, 0.03 - D), V(x1, y1, 0.03 - D), V(x0, y1, 0.03 - D)], BROWN, 0.8);
  }
  for (let k = 0; k < 4; k++) m.quad([V(-W + (k * W) / 2 + 0.01, 0, d - D), V(-W + ((k + 1) * W) / 2 - 0.01, 0, d - D), V(-W + ((k + 1) * W) / 2 - 0.01, BACK, d - D), V(-W + (k * W) / 2 + 0.01, BACK, d - D)], BROWN, 0.46 + 0.1 * rough(k + 9));
  parts.push(...toilet());
  // The paper hangs from the wall beside it, one sheet down.
  parts.push(rod(V(0.4, 0.72, -0.2), V(0.4, 0.72, -0.06), 0.062, "#fbf7ee", 10), rod(V(0.4, 0.72, -0.22), V(0.4, 0.72, -0.04), 0.014, "#8d8f94", 5));
  m.quad([V(0.339, 0.72, -0.19), V(0.339, 0.72, -0.07), V(0.335, 0.58, -0.07), V(0.335, 0.58, -0.19)], "#fbf7ee", 0.95);
  parts.push(m.done());
  const all = joined(parts.map((p) => (p.deleteAttribute("uv"), p))), P = all.getAttribute("position"), C = all.getAttribute("color");
  for (let i = 0; i < P.count; i++) {
    const far = Math.hypot(P.getX(i) - LAMP.x, P.getY(i) - LAMP.y, P.getZ(i) - LAMP.z), lit = 0.22 + 1.25 / (1 + (far / 0.75) ** 2) + 8 / (1 + (far / 0.42) ** 4); // brightest on the boards behind it, so the moon glows
    C.setXYZ(i, C.getX(i) * lit, C.getY(i) * lit * 0.8, C.getZ(i) * lit * 0.5);
  }
  const lamp = [painted(new CylinderGeometry(0.05, 0.05, 0.12, 6).translate(LAMP.x, LAMP.y, LAMP.z), "#ffd27a"), painted(new ConeGeometry(0.075, 0.06, 6).translate(LAMP.x, LAMP.y + 0.09, LAMP.z), "#2a2320"), rod(V(LAMP.x, LAMP.y + 0.1, LAMP.z), V(LAMP.x, 2, LAMP.z), 0.006, "#2a2320", 3)];
  return joined([all, ...lamp.map((p) => (p.deleteAttribute("uv"), p))]);
}

/** The sign over the toilet, in its frame. */
function sign() {
  const c = document.createElement("canvas"), g = c.getContext("2d")!;
  [c.width, c.height] = [512, 352];
  g.fillStyle = "#5a3a22";
  g.fillRect(0, 0, 512, 352);
  g.fillStyle = "#8a6038";
  g.fillRect(9, 9, 494, 334);
  g.fillStyle = "#3d2716";
  g.fillRect(29, 29, 454, 294);
  g.fillStyle = "#f6e7c4";
  g.fillRect(35, 35, 442, 282);
  g.strokeStyle = "#a3222a";
  g.lineWidth = 3;
  g.strokeRect(47, 47, 418, 258);
  g.textAlign = "center";
  g.fillStyle = "#a3222a";
  g.font = "bold 62px Georgia, 'Times New Roman', serif";
  g.fillText("Please", 256, 116);
  g.fillText("flush twice.", 256, 178, 396);
  g.fillStyle = "#2b2a33";
  g.font = "italic 37px Georgia, 'Times New Roman', serif";
  g.fillText("It’s a long way", 256, 234, 396);
  g.fillText("to Washington.", 256, 278, 396);
  const map = new CanvasTexture(c);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  const mesh = new Mesh(new PlaneGeometry(0.72, 0.495).translate(0, 1.29, 0.05 - D), new MeshBasicMaterial({ map, color: "#ffe9c4", toneMapped: false }));
  mesh.name = "senators";
  return mesh;
}

/** The lantern's light outside: round the moon, on the frame of the door, and in a pool on the step and the snow. Colors only, no lamp. */
function makeGlow() {
  const c = document.createElement("canvas"), g = c.getContext("2d")!;
  c.width = c.height = 64;
  const soft = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  for (const [at, much] of [[0, 1], [0.25, 0.6], [0.55, 0.2], [1, 0]]) soft.addColorStop(at, `rgb(${255 * much} ${168 * much} ${74 * much})`);
  g.fillStyle = soft;
  g.fillRect(0, 0, 64, 64);
  const map = new CanvasTexture(c);
  map.colorSpace = SRGBColorSpace;
  const look = () => new MeshBasicMaterial({ map, transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false });
  const moon = new Mesh(new PlaneGeometry(0.85, 0.7).translate(DOOR - 0.02, 1.7, 0.075), look());
  const pool = new Mesh(new PlaneGeometry(1.7, 2).rotateX(-Math.PI / 2).translate(0, 0.13, D + 0.55), look());
  const inner = new Mesh(new PlaneGeometry(1.1, 1.1).translate(LAMP.x, LAMP.y, LAMP.z + 0.03), look());
  return { map, moon, pool, inner };
}

/** Its soft shade on the snow, away from the sun. */
function shade() {
  const g = new CircleGeometry(1, 16), n = g.getAttribute("position").count, alpha = new Float32Array(n * 4);
  alpha[3] = 1;
  g.setAttribute("color", new Float32BufferAttribute(alpha, 4));
  g.scale(1.5, 1.15, 1).rotateX(-Math.PI / 2).rotateY(0.92);
  // The snow there falls away to the north.
  const P = g.getAttribute("position");
  for (let i = 0; i < n; i++) {
    const x = P.getX(i) + 0.45, z = P.getZ(i) - 0.5;
    P.setXYZ(i, x, 0.035 + (z < 0 ? z * 0.085 + 0.02 * z * z * -1 : z * 0.05), z);
  }
  return g;
}

function makeOuthouse() {
  const wood = new Mesh(build(), new MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: DoubleSide }));
  settles(wood, 0.5);
  const soft = new Mesh(shade(), new MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.34, depthWrite: false, toneMapped: false }));
  wood.castShadow = wood.receiveShadow = true;
  wood.rotation.y = OUTHOUSE.turn;
  wood.rotation.x = LEAN.x;
  wood.rotation.z = LEAN.z;
  const leaf = new Mesh(door(), wood.material), room = new Mesh(inside(), new MeshBasicMaterial({ vertexColors: true, side: DoubleSide, toneMapped: false }));
  leaf.castShadow = leaf.receiveShadow = true;
  leaf.position.set(-DOOR, 0, D);
  leaf.rotation.z = -0.012; // it hangs down a little from its hinges
  room.visible = false; // drawn only from near, or while the door is open
  const words = sign();
  const glow = makeGlow();
  room.add(words, glow.inner);
  leaf.add(glow.moon);
  wood.add(leaf, room, glow.pool);
  const group = new Group();
  group.add(soft, wood);
  group.position.set(OUTHOUSE.x, OUTHOUSE.y, OUTHOUSE.z);
  let shown = -1, open = 0, swing = 0, rest = 0, moving = false, passing = false, stuck = false;
  const lean = { x: 0, z: 0, vx: 0, vz: 0 };
  return {
    group,
    door: () => open,
    /** He has bumped into it, from this side of it and going this way. True the first time: the door is open for good. */
    knock(x: number, z: number, vx: number, vz: number, ran = true) {
      const hard = Math.min(1, Math.hypot(vx, vz) / 5);
      const first = ran && !stuck;
      if (hard < 0.12 || (rest > 0 && !first)) return false; // it may still be rocking from when he came by
      stuck ||= ran;
      rest = 1.8;
      moving = true;
      // Seen from the outhouse itself: with him right at the door there is less room for it.
      const c = Math.cos(OUTHOUSE.turn), s = Math.sin(OUTHOUSE.turn), dx = x - OUTHOUSE.x, dz = z - OUTHOUSE.z;
      const ahead = dx * s + dz * c, right = dx * c - dz * s;
      swing = (ahead > 0.5 && ahead < 1.6 && Math.abs(right) < 0.9 ? 0.75 : 1.35) * (0.65 + 0.5 * hard);
      lean.vx += (vx * c - vz * s) * 0.05;
      lean.vz += (vx * s + vz * c) * 0.05;
      sound.creak(0.5 + 0.5 * hard);
      return first;
    },
    /** He goes by its front, close by: his hooves shake the door loose, once each time. */
    pass(x: number, z: number, pace: number) {
      const near = Math.hypot(x - OUTHOUSE.x, z - OUTHOUSE.z) < 3.5 && z > OUTHOUSE.z + 1;
      if (near && !passing && pace > 1.5) {
        passing = true;
        this.knock(x, z, 0, 2.2, false);
      } else if (!near) passing = false;
    },
    swing(dt: number) {
      rest -= dt;
      if (!moving) return;
      if (stuck) swing += ((WIDE - open) * 9 - swing * 3) * dt; // it has had enough, and stays open
      // Its own weight brings the door back. It claps on the frame, and once more, softly.
      else swing -= (3.6 * open + 0.35 * swing) * dt;
      open += swing * dt;
      if (open <= 0 && swing < 0) {
        open = 0;
        if (swing < -0.3) sound.clap(Math.min(1, -swing / 1.4));
        swing = swing < -0.3 ? -swing * 0.3 : 0;
      }
      for (const [k, v] of [["x", "vx"], ["z", "vz"]] as const) {
        lean[v] += (-260 * lean[k] - 9 * lean[v]) * dt;
        lean[k] += lean[v] * dt;
      }
      moving = rest > 0 || (stuck ? Math.abs(swing) > 0.01 || Math.abs(WIDE - open) > 0.01 : open > 0 || swing > 0);
      if (!moving) Object.assign(lean, { x: 0, z: 0, vx: 0, vz: 0 });
      leaf.rotation.y = -open;
      wood.rotation.x = LEAN.x + lean.z;
      wood.rotation.z = LEAN.z - lean.x;
    },
    /** Shut again, for a new ride. */
    shut() {
      open = swing = rest = 0;
      moving = stuck = false;
      leaf.rotation.y = 0;
      wood.rotation.x = LEAN.x;
      wood.rotation.z = LEAN.z;
    },
    follow(eye: Vector3) {
      room.visible = open > 0 || (level > 0 && Math.hypot(eye.x - OUTHOUSE.x, eye.y - OUTHOUSE.y, eye.z - OUTHOUSE.z) < SEEN);
      // Shut, only the cracks let some out. In the afternoon light it never gets strong.
      glow.pool.material.opacity = 0.16 + 0.42 * Math.min(1, open / 0.9);
      glow.moon.material.opacity = 0.42;
      glow.inner.material.opacity = 0.6;
      const up = Math.max(0, Math.min(1, pop.value * 8 - 7)) * barnUp();
      if (up === shown) return;
      shown = up;
      group.visible = up > 0;
      group.scale.set(1, Math.max(0.001, up), 1); // it stands up out of the card
    },
    drop() {
      words.material.map?.dispose();
      glow.map.dispose();
      for (const mesh of [wood, soft, leaf, room, words, glow.moon, glow.pool, glow.inner]) {
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
    },
  };
}

const house = makeOuthouse();
/** He has run into it. */
export const knockOuthouse = house.knock;
export const shutOuthouse = house.shut;
export const passOuthouse = (x: number, z: number, pace: number) => house.pass(x, z, pace);

export function Outhouse() {
  const it = useMemo(() => house, []);
  useEffect(() => {
    if (import.meta.env.DEV) Object.assign(window, { cardOuthouse: it });
    return () => it.drop();
  }, [it]);
  useFrame(({ camera }, delta) => {
    it.follow(camera.position);
    it.swing(Math.min(delta, 0.05));
  });
  return <primitive object={it.group} />;
}
