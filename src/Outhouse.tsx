// A small brown outhouse: weathered boards, a moon cut in the door, a wreath under it, and snow on its slanting roof.
// When Naji bumps into it, or trots by close in front, it rocks, and the door swings open a little and claps shut. From the right side you see the toilet.
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import { CircleGeometry, DoubleSide, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, Shape, ShapeGeometry, TorusGeometry, type BufferGeometry } from "three";
import { OUTHOUSE } from "./privy";
import { barnUp, pop } from "./pop";
import { joined, maker, painted, rod, rough, V } from "./shapes";
import { sound } from "./sound";
import { level } from "./strong";
import { settles } from "./settle";

const BROWN = "#7d5638", DARK = "#4f3524", LIGHT = "#94694a", SNOW = "#eef3f8";
const W = 0.56, D = 0.6, FRONT = 2.2, BACK = 1.86; // half its width and depth, and how high its walls are
const DOOR = 0.36, SILL = 0.1, LINTEL = 1.9; // half the doorway's width, and where it starts and ends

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
  const N = level === 0 ? 4 : 6;
  for (let k = 0; k < N; k++) {
    const a = k / N, b = (k + 1) / N, gap = 0.012, tone = (i: number) => 0.84 + 0.3 * rough(k * 7 + i);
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
  const m = maker(), parts: BufferGeometry[] = [], box = boxes(m);
  for (let k = 0; k < 4; k++) box(-0.36 + k * 0.18 + 0.006, -0.18 + k * 0.18 - 0.006, SILL, LINTEL, D, D + 0.035, LIGHT, 0.88 + 0.22 * rough(k + 60));
  for (const y of [0.32, 1.12]) {
    box(-0.34, 0.34, y - 0.05, y + 0.05, D + 0.035, D + 0.06, BROWN);
    box(-0.39, -0.2, y - 0.02, y + 0.02, D + 0.06, D + 0.072, "#26262a");
  }
  m.stick(V(-0.28, 0.39, D + 0.045), V(0.28, 1.05, D + 0.045), 0.07, BROWN);
  box(0.24, 0.4, 0.8, 0.86, D + 0.04, D + 0.085, DARK);
  // The moon: you see the dark inside.
  const moon = new Shape();
  moon.absarc(0, 0, 0.105, 0.9, Math.PI * 2 - 0.9, false);
  moon.quadraticCurveTo(-0.06, 0, 0.105 * Math.cos(0.9), 0.105 * Math.sin(0.9));
  parts.push(painted(new ShapeGeometry(moon, 7).translate(0.02, 1.68, D + 0.038), "#150e0a"));
  parts.push(painted(new TorusGeometry(0.115, 0.036, 4, level === 0 ? 10 : 12).translate(0, 1.37, D + 0.07), "#2f6b45"));
  for (const s of [-1, 1]) m.quad([V(0, 1.27, D + 0.115), V(s * 0.075, 1.225, D + 0.11), V(s * 0.08, 1.305, D + 0.11), V(0, 1.285, D + 0.115)], "#b3202c");
  parts.push(m.done());
  return joined(parts.map((p) => (p.deleteAttribute("uv"), p))).translate(DOOR, 0, -D);
}

/** What is in there, dim, as it is only seen past the open door: a bench with a white seat on it, its lid up, and a roll of paper. */
function inside() {
  const m = maker(), box = boxes(m), parts: BufferGeometry[] = [], d = 0.02, high = 0.5, front = -0.1;
  m.quad([V(-W + d, 0.11, -D + d), V(-W + d, 0.11, D), V(W - d, 0.11, D), V(W - d, 0.11, -D + d)], DARK, 0.62);
  for (const s of [-1, 1]) m.quad([V(s * (W - d), 0, -D), V(s * (W - d), 0, D), V(s * (W - d), FRONT, D), V(s * (W - d), BACK, -D)], BROWN, 0.42);
  for (let k = 0; k < 4; k++) m.quad([V(-W + (k * W) / 2 + 0.01, 0, d - D), V(-W + ((k + 1) * W) / 2 - 0.01, 0, d - D), V(-W + ((k + 1) * W) / 2 - 0.01, BACK, d - D), V(-W + (k * W) / 2 + 0.01, BACK, d - D)], BROWN, 0.46 + 0.1 * rough(k + 9));
  box(-W + d, W - d, 0.05, high, -D + d, front, LIGHT, 0.62);
  const mid = -0.33, WHITE = "#e9e4d6";
  parts.push(painted(new CircleGeometry(0.115, 14).scale(1, 1.15, 1).rotateX(-Math.PI / 2).translate(0, high + 0.012, mid), "#0b0806"));
  parts.push(painted(new TorusGeometry(0.15, 0.036, 5, 16).scale(1, 1.15, 0.6).rotateX(-Math.PI / 2).translate(0, high + 0.022, mid), WHITE));
  parts.push(painted(new CircleGeometry(0.18, 16).scale(1, 1.1, 1).rotateX(-0.14).translate(0, high + 0.225, -0.545), "#cfc9ba"));
  parts.push(rod(V(0.3, high + 0.06, -0.24), V(0.42, high + 0.06, -0.24), 0.058, "#f4f1ea", 9));
  parts.push(m.done());
  return joined(parts.map((p) => (p.deleteAttribute("uv"), p)));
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
  wood.rotation.z = 0.018; // it has stood there a while
  const leaf = new Mesh(door(), wood.material), room = new Mesh(inside(), new MeshBasicMaterial({ vertexColors: true, side: DoubleSide, toneMapped: false }));
  leaf.castShadow = leaf.receiveShadow = true;
  leaf.position.set(-DOOR, 0, D);
  room.visible = false; // drawn only while the door is open
  wood.add(leaf, room);
  const group = new Group();
  group.add(soft, wood);
  group.position.set(OUTHOUSE.x, OUTHOUSE.y, OUTHOUSE.z);
  let shown = -1, open = 0, swing = 0, rest = 0, moving = false, passing = false;
  const lean = { x: 0, z: 0, vx: 0, vz: 0 };
  return {
    group,
    door: () => open,
    /** He has bumped into it, from this side of it and going this way. */
    knock(x: number, z: number, vx: number, vz: number) {
      const hard = Math.min(1, Math.hypot(vx, vz) / 5);
      if (hard < 0.12 || rest > 0) return;
      rest = 1.8;
      moving = true;
      // Seen from the outhouse itself: with him right at the door there is less room for it.
      const c = Math.cos(OUTHOUSE.turn), s = Math.sin(OUTHOUSE.turn), dx = x - OUTHOUSE.x, dz = z - OUTHOUSE.z;
      const ahead = dx * s + dz * c, right = dx * c - dz * s;
      swing = (ahead > 0.5 && ahead < 1.6 && Math.abs(right) < 0.9 ? 0.75 : 1.35) * (0.65 + 0.5 * hard);
      lean.vx += (vx * c - vz * s) * 0.05;
      lean.vz += (vx * s + vz * c) * 0.05;
      sound.creak(0.5 + 0.5 * hard);
    },
    /** He goes by its front, close along the fence: his hooves shake the door loose, once each time. */
    pass(x: number, z: number, pace: number) {
      const near = Math.hypot(x - OUTHOUSE.x, z - OUTHOUSE.z) < 3.5 && z > OUTHOUSE.z + 1;
      if (near && !passing && pace > 1.5) {
        passing = true;
        this.knock(x, z, 0, 2.2);
      } else if (!near) passing = false;
    },
    swing(dt: number) {
      rest -= dt;
      if (!moving) return;
      // Its own weight brings the door back. It claps on the frame, and once more, softly.
      swing -= (3.6 * open + 0.35 * swing) * dt;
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
      moving = open > 0 || swing > 0 || rest > 0;
      if (!moving) Object.assign(lean, { x: 0, z: 0, vx: 0, vz: 0 });
      leaf.rotation.y = -open;
      wood.rotation.x = lean.z;
      wood.rotation.z = 0.018 - lean.x;
      room.visible = open > 0;
    },
    follow() {
      const up = Math.max(0, Math.min(1, pop.value * 8 - 7)) * barnUp();
      if (up === shown) return;
      shown = up;
      group.visible = up > 0;
      group.scale.set(1, Math.max(0.001, up), 1); // it stands up out of the card
    },
    drop() {
      for (const mesh of [wood, soft, leaf, room]) {
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
    },
  };
}

const house = makeOuthouse();
/** He has run into it. */
export const knockOuthouse = house.knock;
export const passOuthouse = (x: number, z: number, pace: number) => house.pass(x, z, pace);

export function Outhouse() {
  const it = useMemo(() => house, []);
  useEffect(() => {
    if (import.meta.env.DEV) Object.assign(window, { cardOuthouse: it });
    return () => it.drop();
  }, [it]);
  useFrame((_, delta) => {
    it.follow();
    it.swing(Math.min(delta, 0.05));
  });
  return <primitive object={it.group} />;
}
