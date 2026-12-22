// A small brown outhouse: weathered boards, a moon cut in the door, a wreath under it, and snow on its slanting roof.
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import { CircleGeometry, DoubleSide, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, Shape, ShapeGeometry, TorusGeometry, type BufferGeometry } from "three";
import { OUTHOUSE } from "./privy";
import { barnUp, pop } from "./pop";
import { joined, maker, painted, rod, rough, V } from "./shapes";
import { level } from "./strong";
import { settles } from "./settle";

const BROWN = "#7d5638", DARK = "#4f3524", LIGHT = "#94694a", SNOW = "#eef3f8";
const W = 0.56, D = 0.6, FRONT = 2.2, BACK = 1.86; // half its width and depth, and how high its walls are

function build() {
  const m = maker(), parts: BufferGeometry[] = [];
  const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, paint: string, shade = 1) => {
    const p = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
    p.forEach(([x, z], i) => {
      const [u, w] = p[(i + 1) % 4];
      m.quad([V(u, y0, w), V(x, y0, z), V(x, y1, z), V(u, y1, w)], paint, shade);
    });
    m.quad([V(x0, y1, z1), V(x1, y1, z1), V(x1, y1, z0), V(x0, y1, z0)], paint, shade);
  };
  const top = (z: number) => BACK + ((z + D) / (2 * D)) * (FRONT - BACK);
  // Upright boards, each its own brown, with a dark gap between.
  const N = level === 0 ? 4 : 6;
  for (let k = 0; k < N; k++) {
    const a = k / N, b = (k + 1) / N, gap = 0.012, tone = (i: number) => 0.84 + 0.3 * rough(k * 7 + i);
    for (const s of [-1, 1]) {
      const z0 = -D + a * 2 * D + gap, z1 = -D + b * 2 * D - gap;
      m.quad([V(s * W, -0.25, z0), V(s * W, -0.25, z1), V(s * W, top(z1), z1), V(s * W, top(z0), z0)], BROWN, tone(s + 3));
      const x0 = -W + a * 2 * W + gap, x1 = -W + b * 2 * W - gap, y = s > 0 ? FRONT : BACK;
      m.quad([V(x0, -0.25, s * D), V(x1, -0.25, s * D), V(x1, y, s * D), V(x0, y, s * D)], BROWN, tone(s + 5));
    }
  }
  for (const s of [-1, 1]) {
    m.quad([V(s * (W - 0.01), -0.25, -D), V(s * (W - 0.01), -0.25, D), V(s * (W - 0.01), FRONT, D), V(s * (W - 0.01), BACK, -D)], DARK, 0.7);
    m.quad([V(-W, -0.25, s * (D - 0.01)), V(W, -0.25, s * (D - 0.01)), V(W, s > 0 ? FRONT : BACK, s * (D - 0.01)), V(-W, s > 0 ? FRONT : BACK, s * (D - 0.01))], DARK, 0.7);
    for (const t of [-1, 1]) box(s * W - 0.04, s * W + 0.04, -0.25, t > 0 ? FRONT : BACK, t * D - 0.04, t * D + 0.04, DARK, 1.15);
  }
  // The door: its boards, two battens and a brace, hinges, a wooden latch, and the step.
  for (let k = 0; k < 4; k++) box(-0.36 + k * 0.18 + 0.006, -0.18 + k * 0.18 - 0.006, 0.1, 1.9, D, D + 0.035, LIGHT, 0.88 + 0.22 * rough(k + 60));
  for (const y of [0.32, 1.12]) {
    box(-0.34, 0.34, y - 0.05, y + 0.05, D + 0.035, D + 0.06, BROWN);
    box(-0.39, -0.2, y - 0.02, y + 0.02, D + 0.06, D + 0.072, "#26262a");
  }
  m.stick(V(-0.28, 0.39, D + 0.045), V(0.28, 1.05, D + 0.045), 0.07, BROWN);
  box(0.24, 0.4, 0.8, 0.86, D + 0.04, D + 0.085, DARK);
  box(-0.42, 0.42, -0.25, 0.07, D, D + 0.32, BROWN, 0.9);
  box(-0.4, 0.4, 0.07, 0.115, D + 0.04, D + 0.31, SNOW);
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
  // A pipe for the smell, with its own cap of snow.
  parts.push(rod(V(0.34, 1.7, -0.42), V(0.34, 2.62, -0.42), 0.045, "#3a3a40", 8), rod(V(0.34, 2.62, -0.42), V(0.34, 2.68, -0.42), 0.07, SNOW, 8));
  // The moon: you see the dark inside.
  const moon = new Shape();
  moon.absarc(0, 0, 0.105, 0.9, Math.PI * 2 - 0.9, false);
  moon.quadraticCurveTo(-0.06, 0, 0.105 * Math.cos(0.9), 0.105 * Math.sin(0.9));
  parts.push(painted(new ShapeGeometry(moon, 10).translate(0.02, 1.68, D + 0.038), "#150e0a"));
  parts.push(painted(new TorusGeometry(0.115, 0.036, level === 0 ? 4 : 6, level === 0 ? 10 : 18).translate(0, 1.37, D + 0.07), "#2f6b45"));
  for (const s of [-1, 1]) m.quad([V(0, 1.27, D + 0.115), V(s * 0.075, 1.225, D + 0.11), V(s * 0.08, 1.305, D + 0.11), V(0, 1.285, D + 0.115)], "#b3202c");
  // Snow the wind has left against its foot.
  for (const [x, z, wx, wz] of [[-W - 0.02, -0.1, 0.2, 0.6], [W + 0.02, 0.05, 0.18, 0.55], [0, -D - 0.02, 0.62, 0.2], [-0.62, D - 0.02, 0.2, 0.18], [0.62, D - 0.02, 0.2, 0.18]]) {
    const heap = new CircleGeometry(1, 12), P = heap.getAttribute("position");
    for (let i = 0; i < P.count; i++) P.setXYZ(i, P.getX(i) * wx, i ? -0.09 : 0.13, -P.getY(i) * wz);
    heap.computeVertexNormals();
    parts.push(painted(heap.translate(x, 0, z), SNOW));
  }
  parts.push(m.done());
  return joined(parts.map((p) => (p.deleteAttribute("uv"), p)));
}

/** Its soft shade on the snow, away from the sun. */
function shade() {
  const g = new CircleGeometry(1, 24), n = g.getAttribute("position").count, alpha = new Float32Array(n * 4);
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
  const group = new Group();
  group.add(soft, wood);
  group.position.set(OUTHOUSE.x, OUTHOUSE.y, OUTHOUSE.z);
  let shown = -1;
  return {
    group,
    follow() {
      const up = Math.max(0, Math.min(1, pop.value * 8 - 7)) * barnUp();
      if (up === shown) return;
      shown = up;
      group.visible = up > 0;
      group.scale.set(1, Math.max(0.001, up), 1); // it stands up out of the card
    },
    drop() {
      for (const mesh of [wood, soft]) {
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
    },
  };
}

export function Outhouse() {
  const house = useMemo(() => makeOuthouse(), []);
  useEffect(() => () => house.drop(), [house]);
  useFrame(() => house.follow());
  return <primitive object={house.group} />;
}
