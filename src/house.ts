// The neighbors: off the card, past the trailer, a gravel turning circle, and from it a gravel road to a large white house
// with one silo, far off in the snow. Much further off, another house and a water tower, and the other way a barn on its own. Only scenery, like the hills: he can't leave the card. The road is painted on the
// snow by the snow's own shader (Sky.tsx), so it costs no triangles and never flickers.
import { BufferAttribute, CatmullRomCurve3, Color, ConeGeometry, CylinderGeometry, DoubleSide, Mesh, ShaderMaterial, SphereGeometry, Vector3, type BufferGeometry } from "three";
import { AIR, SUN } from "./air";
import { SPREAD } from "./card";
import { joined, maker, painted, rod, rough, V } from "./shapes";
import { strong } from "./quality";

/** Twenty feet from the card's green edge to the gravel, level with the trailer. */
const RING = { r: 4.1, half: 1.45, x: SPREAD.x + SPREAD.w / 2 + 6.1 + 4.1 + 1.45, z: -9.5 };
const HOUSE = { x: 186, z: -58, turn: -1.3, size: 1.35 }; // out where the firs and the hills begin

/** By the turning circle: a large shed. */
const SHED = { x: 74, z: 11, turn: -2.0, size: 0.8 };

const f = (n: number) => n.toFixed(2);
const bends = new CatmullRomCurve3([[RING.x + RING.r, RING.z - 0.6], [43, -12.5], [54, -11], [68, -17], [84, -28], [104, -30], [124, -36], [146, -49], [166, -51], [178, -55.5]].map(([x, z]) => V(x, 0, z))).getPoints(22);

/** GLSL: how far a spot is from the edge of the gravel, below zero on it, and how far across it. */
export const LANE = /* glsl */ `
  float bit(vec2 p, vec2 a, vec2 b) { vec2 d = b - a; return length(p - a - d * clamp(dot(p - a, d) / dot(d, d), 0.0, 1.0)); }
  vec2 lane(vec2 p) {
    float ring = abs(length(p - vec2(${f(RING.x)}, ${f(RING.z)})) - ${f(RING.r)}), way = 99.0;
    ${bends.slice(1).map((b, i) => `way = min(way, bit(p, vec2(${f(bends[i].x)}, ${f(bends[i].z)}), vec2(${f(b.x)}, ${f(b.z)})));`).join("\n    ")}
    ${strong ? `way = min(way, bit(p, vec2(${f(RING.x + 3.4)}, ${f(RING.z + 2.4)}), vec2(${f(SHED.x + Math.sin(SHED.turn) * 3.4 * SHED.size)}, ${f(SHED.z + Math.cos(SHED.turn) * 3.4 * SHED.size)})) - 0.35);` : ""}
    return vec2(min(ring - ${f(RING.half)}, way - 1.55 - 0.012 * max(0.0, p.x - 50.0)), min(ring, way));
  }`;

const SNOW = "#eef3f8", WALL = "#fffaf0", ROOF = "#59606b", TRIM = "#ffffff", GLOW = "#ffc766";

/** Way behind that, nearly lost in the haze. */
const OTHER = { x: 292, z: 8, turn: -1.95, size: 1.6 }, BARN = { x: -128, z: -262, turn: 0.75, size: 1.75 }, TOWER = { x: 325, z: -190, size: 0.62 }; // smaller too, so it looks further off than the camera can see (400 m)

/** A spot in the barn's yard, whose fence is 20 either way from its middle. */
export const barnyard = (x: number, z: number) => {
  const c = Math.cos(BARN.turn) * BARN.size, s = Math.sin(BARN.turn) * BARN.size;
  return { x: BARN.x + x * c + z * s, z: BARN.z - x * s + z * c };
};

/**
 * Everything here, with the sun already in its colors. `plain`: walls, roofs, lit windows and trees, the same size and in the
 * same places, for when frames got slow. From the farm the outlines are the same.
 */
export function neighbors(floor: number, plain: boolean) {
  const round = (sides: number) => (plain ? Math.max(3, Math.ceil(sides / 2)) : sides);
  let m = maker(), glow = maker(), wall = WALL, roof = ROOF, blinds = "#2f4a3f";
  const parts: BufferGeometry[] = [];
  const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, paint: string, shade = 1) => {
    const p = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
    p.forEach(([x, z], i) => {
      const [u, w] = p[(i + 1) % 4];
      m.quad([V(u, y0, w), V(x, y0, z), V(x, y1, z), V(u, y1, w)], paint, shade);
    });
    m.quad([V(x0, y1, z1), V(x1, y1, z1), V(x1, y1, z0), V(x0, y1, z0)], paint, shade);
  };
  /** A wing: walls, and a roof with its ridge along x (or z), snow on it, its eaves dark. */
  const wing = (x0: number, x1: number, z0: number, z1: number, high: number, rise: number, alongX: boolean) => {
    box(x0, x1, 0, high, z0, z1, wall);
    const P = (a: number, y: number, b: number) => (alongX ? V(a, y, b) : V(b, y, a));
    const [a0, a1, b0, b1] = alongX ? [x0, x1, z0, z1] : [z0, z1, x0, x1], mid = (b0 + b1) / 2, over = 0.55, drop = (over * rise) / (mid - b0);
    for (const a of [a0, a1]) m.quad([P(a, high, b0), P(a, high, b1), P(a, high + rise, mid), P(a, high + rise, mid)], wall);
    for (const [b, out] of [[b0, -over], [b1, over]]) {
      const foot = high - drop;
      m.quad([P(a0 - over, foot, b + out), P(a1 + over, foot, b + out), P(a1 + over, high + rise, mid), P(a0 - over, high + rise, mid)], roof);
      m.quad([P(a0 - over, foot + 0.5, b + out * 0.8), P(a1 + over, foot + 0.5, b + out * 0.8), P(a1 + over, high + rise + 0.32, mid), P(a0 - over, high + rise + 0.32, mid)], SNOW);
      if (!plain) m.quad([P(a0 - over, foot + 0.12, b + out), P(a1 + over, foot + 0.12, b + out), P(a1 + over, foot + 0.5, b + out * 0.8), P(a0 - over, foot + 0.5, b + out * 0.8)], SNOW);
      if (!plain) for (const a of [a0 - over, a1 + over]) m.quad([P(a, foot, b + out), P(a, foot + 0.5, b + out), P(a, high + rise + 0.32, mid), P(a, high + rise, mid)], TRIM);
    }
  };
  /** Windows on the front (z = at). It is five in the afternoon: only those at `on` have a light, the others are dark and hold a little sky. */
  const windows = (at: number, xs: number[], y: number, on: number[] = [], w = 0.55, h = 0.85) => {
    if (plain) {
      for (const x of xs) (on.includes(x) ? glow : m).quad([V(x - w, y - h, at + 0.09), V(x + w, y - h, at + 0.09), V(x + w, y + h, at + 0.09), V(x - w, y + h, at + 0.09)], on.includes(x) ? GLOW : "#6d8196");
      return;
    }
    for (const x of xs) {
      box(x - w - 0.16, x + w + 0.16, y - h - 0.16, y + h + 0.16, at, at + 0.06, TRIM);
      for (const s of [-1, 1]) for (const t of [-1, 1]) (on.includes(x) ? glow : m).quad([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, k]) => V(x + (s * w) / 2 + i * (w / 2 - 0.05), y + (t * h) / 2 + k * (h / 2 - 0.05), at + 0.09)), on.includes(x) ? GLOW : t > 0 ? "#6d8196" : "#52657a");
      for (const s of [-1, 1]) box(x + s * (w + 0.42) - 0.24, x + s * (w + 0.42) + 0.24, y - h - 0.1, y + h + 0.1, at, at + 0.08, blinds);
    }
  };
  // The front looks along z. The big part, a gable coming forward out of it, and a lower wing at one side.
  wing(-9, 9, -5, 4, 6.4, 3.6, true);
  wing(-3, 3, 1, 5.4, 6.8, 2.6, false);
  wing(9, 17, -4, 3, 3.4, 2.6, true);
  windows(4, [-7.2, -4.6, 4.6, 7.2], 4.9, [-4.6]);
  windows(4, [-7.2, -4.6, 4.6, 7.2], 1.75, [4.6, 7.2], 0.6, 0.95);
  windows(5.4, [-1.3, 1.3], 5.1);
  windows(3, [11, 13, 15], 1.8, [11]);
  // The porch across the front, its posts, and the red door.
  box(-9, 9, 0, 0.35, 4, 7.6, "#b9b4a8");
  m.quad([V(-9.4, 2.95, 8), V(9.4, 2.95, 8), V(9.4, 3.75, 4), V(-9.4, 3.75, 4)], SNOW);
  box(-9.4, 9.4, 2.7, 2.95, 7.7, 8, TRIM);
  for (const x of [-8.8, -5.9, -3, 3, 5.9, 8.8]) box(x - 0.13, x + 0.13, 0.35, 2.75, 7.4, 7.66, TRIM);
  box(-0.85, 0.85, 0.35, 2.6, 5.4, 5.48, TRIM);
  box(-0.6, 0.6, 0.35, 2.4, 5.4, 5.56, "#a3222a");
  for (const x of [-6, 5.4]) {
    box(x - 0.6, x + 0.6, 8, 11.6, -1.4, -0.3, "#9a4f3f");
    box(x - 0.7, x + 0.7, 11.6, 11.85, -1.5, -0.2, SNOW);
  }
  // The silo, a little behind it: rings round it, a dome, and snow on that.
  const [sx, sz] = [-15.5, -7];
  parts.push(painted(new CylinderGeometry(2.6, 2.6, 13, round(18), 1, true).translate(sx, 6.5, sz), "#b9c0c6"));
  if (!plain) for (let y = 1.5; y < 13; y += 1.9) parts.push(painted(new CylinderGeometry(2.66, 2.66, 0.14, 18, 1, true).translate(sx, y, sz), "#8f989f"));
  parts.push(painted(new SphereGeometry(2.7, round(18), plain ? 3 : 6, 0, Math.PI * 2, 0, Math.PI / 2).translate(sx, 13, sz), (p) => new Color(p.y > 13.7 ? SNOW : "#9aa3aa")));
  parts.push(rod(V(sx + 1.7, 0, sz + 2.1), V(sx + 1.7, 13.4, sz + 2.1), 0.2, "#7d868d", round(6)));
  const fir = (x: number, z: number, tall: number) => {
    parts.push(rod(V(x, 0, z), V(x, tall * 0.2, z), tall * 0.035, "#5b4636", round(5)));
    [0.15, 0.4, 0.63].forEach((y, i) => {
      const wide = tall * (0.27 - i * 0.065), high = tall * (0.42 - i * 0.02);
      // One surface, green up to the snow line and white above it: two cones, one just inside the other, flickered from far off.
      const line = 0.42, at = tall * y;
      parts.push(painted(new CylinderGeometry(wide * (1 - line), wide, high * line, round(9), 1, true).translate(x, at + (high * line) / 2, z), "#41695a"));
      parts.push(painted(new ConeGeometry(wide * (1 - line), high * (1 - line), round(9), 1, true).translate(x, at + high * (line + (1 - line) / 2), z), SNOW));
    });
  };
  for (const [x, z, tall] of [[-21, -3, 9], [-23.5, -8, 11], [20, -5, 10], [23.5, -1, 7.5], [2, -12, 12], [12, -11, 10]]) fir(x, z, tall);
  const built: BufferGeometry[] = [], windowsLit: BufferGeometry[] = [];
  /** What has been put together so far goes out there. */
  const stand = ({ x, z, turn, size }: typeof HOUSE) => {
    const place = (p: BufferGeometry) => p.scale(size, size, size).rotateY(turn).translate(x, floor - 0.35, z);
    built.push(place(joined([m.done(), ...parts.splice(0)].map((p) => (p.deleteAttribute("uv"), p)))));
    windowsLit.push(place(glow.done()));
    [m, glow] = [maker(), maker()];
  };
  stand(HOUSE);

  // The other house: a plain yellow one, end on to us, with a shed roof at its side.
  [wall, roof, blinds] = ["#ecd9a4", "#6b5a52", "#7d2f33"];
  wing(-5, 5, -10, 4, 6, 4.4, false);
  wing(5, 12, -8, 0, 3.2, 2.2, true);
  windows(4, [-2.6, 2.6], 4.6);
  windows(4, [-2.6, 2.6], 1.7, [2.6]);
  windows(4, [0], 7.4, [], 0.45, 0.6);
  windows(0, [7, 10], 1.7);
  box(-0.6, 0.6, 0, 2.3, 4, 4.1, "#2f5a44");
  box(-3.2, -2.2, 7, 11.4, -5, -4, "#8a4a3d");
  for (const [x, z, tall] of [[-9, -2, 9], [15.5, -4, 8], [18, -8, 10]]) fir(x, z, tall);
  stand(OTHER);

  // The barn, off to the north: nothing but a red barn, too far off for more than its doors.
  [wall, roof] = ["#a5392f", "#5d5f66"];
  wing(-6, 6, -10, 10, 5.4, 4.6, false);
  wing(6, 11, -8, 4, 3, 1.8, false);
  box(-2.1, 2.1, 0, 4.3, 10, 10.08, TRIM);
  box(-1.85, -0.08, 0.1, 4.05, 10, 10.14, "#7c2822");
  box(0.08, 1.85, 0.1, 4.05, 10, 10.14, "#7c2822");
  box(-0.8, 0.8, 6.3, 7.9, 10, 10.1, TRIM);
  for (const [x, z, tall] of [[-13, -6, 11], [16, -9, 9]]) fir(x, z, tall);
  // A square fence round it, with a gap in front of its doors. Stout, or it would be lost at this distance.
  for (let k = 0; k <= 8; k++) for (const s of [-1, 1]) {
    const a = -20 + k * 5;
    if (plain && k % 2) continue;
    box(s * 20 - 0.22, s * 20 + 0.22, 0, 2, a - 0.22, a + 0.22, "#6a5140");
    if (k > 0 && k < 8 && !(s > 0 && k === 4)) box(a - 0.22, a + 0.22, 0, 2, s * 20 - 0.22, s * 20 + 0.22, "#6a5140");
  }
  for (const y of [0.75, 1.55]) {
    for (const s of [-1, 1]) box(s * 20 - 0.1, s * 20 + 0.1, y, y + 0.26, -20, 20, "#7a5f4b");
    for (const [x0, x1, z] of [[-20, 20, -20], [-20, -5, 20], [5, 20, 20]]) box(x0, x1, y, y + 0.26, z - 0.1, z + 0.1, "#7a5f4b");
  }
  stand(BARN);

  if (strong) {
    // The shed: upright boards, two big sliding doors on their rail, one of them a little open, no windows, and a lean-to with firewood.
    [wall, roof, blinds] = ["#8b6a4d", "#4e5359", "#5d4431"];
    wing(-5, 5, -3.4, 3.4, 3.3, 1.9, true);
    for (let k = 0; k <= 25 && !plain; k++) for (const s of [-1, 1]) box(-5 + k * 0.4 - 0.03, -5 + k * 0.4 + 0.03, 0, 3.2, s > 0 ? 3.4 : -3.44, s > 0 ? 3.44 : -3.4, "#6f5239");
    for (let k = 0; k <= 16 && !plain; k++) for (const s of [-1, 1]) {
      const z = -3.3 + k * 0.4125;
      box(s > 0 ? 5 : -5.04, s > 0 ? 5.04 : -5, 0, 3.3 + 1.8 * (1 - Math.abs(z) / 3.4), z - 0.03, z + 0.03, "#6f5239");
    }
    box(-2.1, 2.1, 0, 2.95, 3.44, 3.46, "#1d1815");
    for (const x of [-2.55, 0.32]) {
      if (plain) box(x, x + 2.08, 0.06, 2.85, 3.5, 3.56, "#a3433a");
      else for (let k = 0; k < 5; k++) box(x + k * 0.42, x + k * 0.42 + 0.4, 0.06, 2.85, 3.5, 3.56, "#a3433a", 0.9 + 0.16 * rough(k + x));
      for (const y of [0.1, 1.4, 2.7]) box(x, x + 2.08, y, y + 0.15, 3.56, 3.6, TRIM);
      for (const side of [0, 1.94]) box(x + side, x + side + 0.14, 0.1, 2.85, 3.56, 3.6, TRIM);
    }
    box(-4.7, 4.7, 2.95, 3.05, 3.44, 3.62, "#33363b");
    // The lean-to at its west end.
    m.quad([V(-7.6, 2.2, -3), V(-7.6, 2.2, 2.6), V(-5, 2.95, 2.6), V(-5, 2.95, -3)], roof);
    m.quad([V(-7.55, 2.42, -2.95), V(-7.55, 2.42, 2.55), V(-5, 3.17, 2.55), V(-5, 3.17, -2.95)], SNOW);
    m.quad([V(-7.6, 2.2, -3), V(-7.6, 2.2, 2.6), V(-7.55, 2.42, 2.55), V(-7.55, 2.42, -2.95)], SNOW);
    for (const s of [-3, 2.6]) m.quad([V(-7.6, 2.2, s), V(-5, 2.95, s), V(-5, 3.17, s), V(-7.55, 2.42, s)], SNOW);
    for (const z of [-2.9, -0.2, 2.5]) box(-7.5, -7.36, 0, 2.25, z - 0.07, z + 0.07, "#5d4431");
    if (plain) box(-7.1, -6, 0.03, 1.4, -2.75, 2.2, "#a07a55");
    else for (let row = 0; row < 5; row++) for (let k = 0; k < 14 - (row % 2); k++) {
      const z = -2.6 + k * 0.33 + (row % 2) * 0.165, y = 0.17 + row * 0.27;
      parts.push(rod(V(-7.1, y, z), V(-6, y, z), 0.14 + 0.02 * rough(row * 20 + k), ["#a07a55", "#8a6746", "#b58c62"][(row + k * 2) % 3], 6));
    }
    stand(SHED);
  }

  // The water tower: a wide tank with a round top and bottom on six legs, with its pipe down the middle.
  const { x: tx, z: tz, size: small } = TOWER, before = parts.length, PALE = "#c9d6dc", LEG = "#97a7b0", TOP = 27;
  parts.push(painted(new CylinderGeometry(6.4, 6.4, 5, round(20), 1, true).translate(tx, TOP + 2.5, tz), PALE));
  parts.push(painted(new SphereGeometry(6.4, round(20), round(5), 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.62, 1).translate(tx, TOP + 5, tz), (p) => new Color(p.y > TOP + 6 ? SNOW : PALE)));
  parts.push(painted(new SphereGeometry(6.4, round(20), round(5), 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).scale(1, 0.6, 1).translate(tx, TOP, tz), PALE));
  parts.push(painted(new CylinderGeometry(7.3, 7.3, 0.5, round(20), 1, false).translate(tx, TOP + 0.3, tz), LEG)); // the walk round it
  parts.push(rod(V(tx, -1, tz), V(tx, TOP - 3, tz), 0.85, LEG, round(8)), rod(V(tx, TOP + 8.8, tz), V(tx, TOP + 10.6, tz), 0.14, LEG, round(5)));
  const leg = (i: number, y: number) => {
    const a = (i / 6) * Math.PI * 2 + 0.2, far = 8.6 - (y / TOP) * 2.5;
    return V(tx + Math.cos(a) * far, y, tz + Math.sin(a) * far);
  };
  for (let i = 0; i < 6; i++) {
    parts.push(rod(leg(i, -1), leg(i, TOP + 0.4), 0.38, LEG, round(5)));
    if (!plain) for (const [y, up] of [[1, 9], [9, 17], [17, 25.5]]) parts.push(rod(leg(i, y), leg(i + 1, up), 0.13, LEG, 4), rod(leg(i, up), leg(i + 1, up), 0.17, LEG, 4));
  }
  for (const part of parts.slice(before)) part.translate(-tx, 0, -tz).scale(small, small, small).translate(tx, 0, tz);
  // In the middle of the turning circle, one small fir.
  fir(RING.x, RING.z, 3.1);
  const tree = joined(parts.map((p) => (p.deleteAttribute("uv"), p))).translate(0, floor, 0);
  // The sun goes into the colors, as on the farm. A window has its own light.
  const n = new Vector3(), c = new Color();
  for (const p of [...built, tree]) {
    const N = p.getAttribute("normal"), C = p.getAttribute("color");
    for (let i = 0; i < N.count; i++) {
      const sun = Math.max(0, n.fromBufferAttribute(N, i).dot(SUN));
      c.fromBufferAttribute(C, i).convertLinearToSRGB();
      C.setXYZ(i, c.r * (0.66 + 0.4 * sun), c.g * (0.73 + 0.31 * sun), c.b * (0.84 + 0.17 * sun));
    }
  }
  for (const lit of windowsLit) {
    const C = lit.getAttribute("color");
    for (let i = 0; i < C.count; i++) c.fromBufferAttribute(C, i).convertLinearToSRGB().toArray(C.array as Float32Array, i * 3);
  }
  const all = joined([...built, tree, ...windowsLit]);
  all.setAttribute("color", new BufferAttribute(Float32Array.from(all.getAttribute("color").array), 3));
  return all;
}

/**
 * The houses, the silo, the barn, the water tower and the trees round them, twice: as they are, and plain. `shown` is how much
 * of each there is. They never move, so one fades over the other without a jump.
 */
export function makeHouse(floor: number) {
  return [false, true].map((plain) => half(neighbors(floor, plain), plain ? -0.51 : -0.5)); // both after the snow they stand in
}

function half(shape: BufferGeometry, order: number) {
  const shown = { value: 0 };
  const material = new ShaderMaterial({
    uniforms: { uNear: shown },
    transparent: true,
    side: DoubleSide,
    vertexShader: /* glsl */ `
      attribute vec3 color;
      varying vec3 vAt, vColor;
      void main() {
        vAt = position;
        vColor = color;
        gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      ${AIR}
      uniform float uNear;
      varying vec3 vAt, vColor;
      void main() {
        vec3 way = vAt - cameraPosition;
        float warm = 0.5 + 0.5 * dot(normalize(way.xz + 1e-5), normalize(SEEN.xz));
        gl_FragColor = vec4(mix(vColor, mix(MIDDLE, HORIZON, 0.5 * warm), 0.42 * smoothstep(15.0, 190.0, length(way)) + 0.2 * smoothstep(200.0, 290.0, length(way))), uNear);
      }`,
  });
  const mesh = new Mesh(shape, material);
  mesh.renderOrder = order;
  return { mesh, shown };
}
