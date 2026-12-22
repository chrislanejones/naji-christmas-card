// A purple martin house on a tall pole, in the card's near corner on the right: two floors of white rooms with porches,
// under a swooping green roof. Naji can run into the pole but never knock it down. It shakes, and two birds fly off. They
// come back after a while. All the birds are one draw, and so is the house.
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import {
  BufferGeometry, CircleGeometry, Color, DoubleSide, DynamicDrawUsage, Euler, Float32BufferAttribute, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh,
  MeshBasicMaterial, MeshStandardMaterial, Quaternion, Vector3,
} from "three";
import type { Farmland } from "./explore";
import { MARTINS } from "./privy";
import { barnUp, pop } from "./pop";
import { settles } from "./settle";
import { joined, maker, painted, rod, V } from "./shapes";
import { level } from "./strong";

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

/** One bird, facing +z, feet at 0. `wing`: which side's wing a point is on, 0 the body. */
function birdShape() {
  const at: number[] = [], color: number[] = [], wing: number[] = [], index: number[] = [];
  const point = (x: number, y: number, z: number, shade: number, w = 0) => {
    at.push(x, y, z);
    color.push(shade, shade, shade);
    return wing.push(w) - 1;
  };
  const RINGS = [[-0.1, 0.075, 0.008, 0.006], [-0.055, 0.075, 0.022, 0.022], [0, 0.078, 0.031, 0.034], [0.045, 0.09, 0.028, 0.032], [0.07, 0.112, 0.022, 0.024], [0.09, 0.122, 0.022, 0.022], [0.108, 0.12, 0.012, 0.012], [0.135, 0.114, 0.001, 0.001]];
  const rows = RINGS.map(([z, y, w, h]) => Array.from({ length: 6 }, (_, k) => point(Math.cos((k / 6) * 6.283) * w, y + Math.sin((k / 6) * 6.283) * h, z, z > 0.11 ? 0.25 : 1 + 0.35 * Math.sin((k / 6) * 6.283))));
  for (let i = 1; i < rows.length; i++) for (let k = 0; k < 6; k++) {
    const n = (k + 1) % 6;
    index.push(rows[i - 1][k], rows[i - 1][n], rows[i][k], rows[i - 1][n], rows[i][n], rows[i][k]);
  }
  for (const s of [-1, 1]) {
    // A forked tail, and long pointed wings held straight out: the shader folds them.
    const [a, b, c, d] = [point(0, 0.078, -0.08, 0.8), point(s * 0.014, 0.076, -0.09, 0.8), point(s * 0.036, 0.066, -0.2, 0.55), point(s * 0.004, 0.07, -0.15, 0.6)];
    index.push(a, b, c, a, c, d);
    const w = [[0.02, 0.035], [0.02, -0.045], [0.1, -0.05], [0.105, 0.045], [0.24, -0.06]].map(([x, z], i) => point(s * x, 0.1, z, [1.1, 0.7, 0.6, 1, 0.5][i], s));
    index.push(w[0], w[1], w[2], w[0], w[2], w[3], w[3], w[2], w[4]);
  }
  return { at, color, wing, index };
}

type Bird = { home: Vector3; turn: number; at: Vector3; speed: Vector3; mode: "sits" | "goes" | "gone" | "back"; clock: number; from: Vector3 };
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

  const { at, color, wing, index } = birdShape(), shape = new BufferGeometry();
  shape.setAttribute("position", new Float32BufferAttribute(at, 3));
  shape.setAttribute("color", new Float32BufferAttribute(color, 3));
  shape.setAttribute("wing", new Float32BufferAttribute(wing, 1));
  shape.setIndex(index);
  shape.computeVertexNormals();
  // Below 0 a wing is folded along its back; from 0 up it beats.
  const flaps = new InstancedBufferAttribute(new Float32Array(SEATS.length).fill(-9), 1).setUsage(DynamicDrawUsage);
  shape.setAttribute("flap", flaps);
  const feathers = new MeshStandardMaterial({ vertexColors: true, roughness: 0.45, side: DoubleSide });
  feathers.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float wing; attribute float flap;")
      .replace("#include <begin_vertex>", /* glsl */ `#include <begin_vertex>
        if (abs(wing) > 0.5) {
          vec3 q = transformed - vec3(wing * 0.02, 0.1, 0.02);
          if (flap < -1.0) transformed = vec3(wing * (0.03 + 0.12 * abs(q.z)), 0.105 - 0.16 * abs(q.x), 0.02 - abs(q.x) * 0.95 + q.z * 0.35);
          else transformed.y += sin(flap) * abs(q.x) * (0.75 + 1.2 * abs(q.x));
        }`);
  };
  const birds = new InstancedMesh(shape, feathers, SEATS.length);
  birds.frustumCulled = false;
  SEATS.forEach((s, i) => birds.setColorAt(i, new Color(s[4] ? "#7c7674" : "#1d2857")));
  const flock: Bird[] = SEATS.map(([x, y, z, turn]) => ({ home: V(x, y, z), turn, at: V(x, y, z), speed: V(0, 0, 0), from: V(0, 0, 0), mode: "sits", clock: 0 }));

  const top = new Group(), group = new Group();
  top.add(house, birds);
  group.add(soft, top);
  group.visible = false;
  const m = new Matrix4(), q = new Quaternion(), e = new Euler(0, 0, 0, "YXZ"), size = new Vector3();
  const sway = { x: 0, z: 0, vx: 0, vz: 0, rest: 0 };
  let set = false;
  return {
    group, flock, sway,
    /** He has run into the pole, going this way. Says whether it was hard enough to shake it. */
    knock(vx: number, vz: number) {
      const hard = Math.min(1, Math.hypot(vx, vz) / 5);
      if (hard < 0.12 || sway.rest > 0) return 0;
      sway.rest = 1.2;
      sway.vx += vx * 0.045;
      sway.vz += vz * 0.045;
      const off = flock.filter((b) => b.mode === "sits").slice(0, 2);
      off.forEach((b, k) => {
        const way = Math.atan2(vx, vz) + (k ? 0.7 : -0.5);
        b.mode = "goes";
        b.clock = -0.12 * k;
        b.speed.set(Math.sin(way) * 2.2, 2.4, Math.cos(way) * 2.2);
      });
      return hard;
    },
    step(dt: number, land: Farmland | null) {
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
        let turn = b.turn, tip = 0, flap = -9, scale = 1.25;
        if (b.mode === "goes" && b.clock > 0) {
          // Up and away in a wide curve, faster and faster.
          const way = Math.atan2(b.speed.x, b.speed.z) + (i % 2 ? 0.55 : -0.45) * dt, fast = Math.min(9, 2.5 + b.clock * 3);
          b.speed.set(Math.sin(way) * fast, 2.6 - 0.25 * b.clock, Math.cos(way) * fast);
          b.at.addScaledVector(b.speed, dt);
          scale *= Math.min(1, Math.max(0, 7 - b.clock));
          if (b.clock > 7) Object.assign(b, { mode: "gone", clock: 0 });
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
          scale *= Math.min(1, t * 6);
          if (t === 1) {
            b.mode = "sits";
            b.at.copy(b.home);
          }
        } else if (b.mode === "sits") { // now and then it looks the other way
          tip = 0.04 * Math.sin(b.clock * 0.9 + i * 2);
          turn += 0.35 * Math.sign(Math.sin(b.clock * 0.37 + i * 1.9));
        }
        if (b.mode === "goes" || b.mode === "back") {
          const flat = Math.hypot(b.speed.x, b.speed.z);
          turn = Math.atan2(b.speed.x, b.speed.z);
          tip = flat > 1e-6 ? -Math.atan2(b.speed.y, flat) * 0.7 : 0;
          flap = (b.clock * 34) % (Math.PI * 2);
        }
        flaps.setX(i, flap);
        birds.setMatrixAt(i, m.compose(b.at, q.setFromEuler(e.set(tip, turn, 0)), size.setScalar(Math.max(0.0001, scale))));
      });
      flaps.needsUpdate = birds.instanceMatrix.needsUpdate = true;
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
/** He has run into the pole: 0 if he only leaned on it. */
export const knockPole = martins.knock;

export function Martins({ land }: { land: () => Farmland | null }) {
  const it = useMemo(() => martins, []);
  useEffect(() => {
    if (import.meta.env.DEV) Object.assign(window, { cardMartins: it });
    return () => it.drop();
  }, [it]);
  useFrame((_, delta) => it.step(Math.min(delta, 0.05), land()));
  return <primitive object={it.group} />;
}
