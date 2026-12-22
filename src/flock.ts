// What the five hens are up to: they peck, look about and stroll in their yard. When Naji comes close they run
// from him, flapping. The gate stands open, so in Explore they go out by the lane now and then.
import type { Farmland } from "./explore";

export const HENS = 5;
type Spot = { x: number; z: number };
type Mode = "peck" | "look" | "walk" | "run";
export type Hen = Spot & {
  yaw: number;
  mode: Mode;
  /** Seconds left of this. */
  left: number;
  goal: Spot;
  stride: number;
  /** How far down its head is, how far it is turned, and how far out its wings are. */
  peck: number;
  turn: number;
  flap: number;
  clock: number;
};

/** Where they go: down the yard by the gate, along the front to their house, and out on the lane. x0, z0, x1, z1. */
const YARD = [[-5.7, 2.0, -4.2, 3.2], [-6.6, 3.2, -4.0, 4.3], [-9.2, 3.3, -6.4, 4.35]];
const LANE = [-5.8, -1.0, -2.2, 0.9];
const GATE = { x: -4.95, z: 1.42 };
const BEND = { x: -5.6, z: 3.6 }; // round the corner of the fence
const HOMES: [number, number, number][] = [[-8.55, 3.55, 1.2], [-7.4, 4.1, -2.1], [-6.0, 3.75, 0.4], [-4.9, 2.75, 2.6], [-4.45, 3.7, -1.0]];
const SCARED = 2.3; // meters
const some = (a: number, b: number) => a + Math.random() * (b - a);
const within = ([x0, z0, x1, z1]: number[]) => ({ x: some(x0, x1), z: some(z0, z1) });
const outside = (p: Spot) => p.z < GATE.z;

export function makeFlock() {
  const hens: Hen[] = HOMES.map(([x, z, yaw], i) => ({ x, z, yaw, mode: "look", left: 0.4 + i * 0.7, goal: { x, z }, stride: i, peck: 0, turn: 0, flap: 0, clock: i * 1.7 }));
  const push = { x: 0, z: 0 };

  /** Where to head right now to get to its goal: by way of the bend and the gate. */
  const next = (h: Hen) => {
    const { goal } = h;
    if (outside(h) !== outside(goal)) {
      if (h.x < -6.3 && !outside(h)) return BEND;
      return Math.abs(h.x - GATE.x) > 0.8 || outside(h) === false || h.z > 0.9 ? { x: GATE.x, z: outside(goal) ? GATE.z - 0.4 : GATE.z + 0.4 } : GATE;
    }
    const corner = !outside(h) && h.x < -6.3 !== goal.x < -6.3 && Math.min(h.z, goal.z) < 3.2;
    return corner && Math.hypot(h.x - BEND.x, h.z - BEND.z) > 0.35 ? BEND : goal;
  };

  const idle = (h: Hen) => {
    h.mode = Math.random() < 0.65 ? "peck" : "look";
    h.left = some(1.2, 3.6);
  };

  return {
    hens,
    reset() {
      HOMES.forEach(([x, z, yaw], i) => Object.assign(hens[i], { x, z, yaw, mode: "look", left: 0.4 + i * 0.7, peck: 0, turn: 0, flap: 0 }));
    },
    /** `him`: where Naji is, which way he faces and how fast he goes. `free`: they may go out. Says how many took fright just now. */
    step(dt: number, land: Farmland, him: Spot & { yaw: number; pace: number }, free: boolean) {
      let fright = 0;
      const noses = [0.8, 0, -0.7].map((along) => ({ x: him.x + Math.sin(him.yaw) * along, z: him.z + Math.cos(him.yaw) * along }));
      const gap = (p: Spot) => Math.min(...noses.map((n) => Math.hypot(n.x - p.x, n.z - p.z)));
      for (const h of hens) {
        h.clock += dt;
        h.left -= dt;
        const near = gap(h);
        if (near < (him.pace > 0.4 ? SCARED + him.pace * 0.15 : 0.9) && (h.mode !== "run" || h.left < 0)) {
          if (h.mode !== "run") fright++;
          h.mode = "run";
          h.left = some(0.8, 1.5);
          // Of a few places to run to, the one farthest from him and not past him.
          let best = -Infinity;
          for (let k = 0; k < 14; k++) {
            const to = free && k % 4 === 3 ? within(LANE) : within(YARD[k % 3]);
            const way = Math.atan2(to.x - h.x, to.z - h.z), his = Math.atan2(him.x - h.x, him.z - h.z);
            const score = gap(to) - 2.5 * Math.cos(way - his) - (Math.hypot(to.x - h.x, to.z - h.z) < 0.8 ? 2 : 0);
            if (score > best) [best, h.goal] = [score, to];
          }
        } else if (h.mode === "run" && h.left < 0 && near > SCARED) idle(h);
        else if (h.left < 0 && h.mode !== "run") {
          if (h.mode === "walk" || Math.random() < 0.45) idle(h);
          else {
            h.mode = "walk";
            h.left = some(3, 7);
            h.goal = within(free && Math.random() < (outside(h) ? 0.4 : 0.16) ? LANE : YARD[Math.floor(Math.random() * 3)]);
          }
        }

        const going = h.mode === "walk" || h.mode === "run";
        const speed = h.mode === "run" ? 2.5 : 0.42;
        if (going) {
          const to = next(h);
          const dx = to.x - h.x, dz = to.z - h.z;
          if (to === h.goal && Math.hypot(dx, dz) < 0.15) idle(h);
          else {
            const off = Math.atan2(dx, dz) - h.yaw;
            h.yaw += Math.atan2(Math.sin(off), Math.cos(off)) * (1 - Math.exp(-dt * (h.mode === "run" ? 11 : 4)));
            push.x = h.x + Math.sin(h.yaw) * speed * dt;
            push.z = h.z + Math.cos(h.yaw) * speed * dt;
            h.stride += speed * dt * (h.mode === "run" ? 13 : 24);
            keepClear(land, h);
          }
        } else if (gap(h) < 0.55) {
          push.x = h.x;
          push.z = h.z;
          keepClear(land, h);
        }

        // Head, wings: eased toward what it is doing. A peck is a few quick dips.
        const ease = (from: number, to: number, fast: number) => from + (to - from) * (1 - Math.exp(-dt * fast));
        h.peck = ease(h.peck, h.mode === "peck" ? 0.72 + 0.28 * Math.sign(Math.sin(h.clock * 9)) * (Math.sin(h.clock * 1.3) > -0.4 ? 1 : 0) : 0, h.mode === "peck" ? 14 : 8);
        h.turn = ease(h.turn, h.mode === "look" ? 0.9 * Math.sign(Math.sin(h.clock * 1.9)) * (Math.sin(h.clock * 0.7) > -0.3 ? 1 : 0) : 0, 12);
        h.flap = ease(h.flap, h.mode === "run" ? 0.75 + 0.5 * Math.sin(h.clock * 38) : 0, 30);
      }
      return fright;

      /** Moves it to `push`, out of anything solid, the other hens, and from under Naji. */
      function keepClear(land: Farmland, h: Hen) {
        const from = (p: Spot, room: number) => {
          const far = Math.hypot(push.x - p.x, push.z - p.z);
          if (far >= room || far < 1e-5) return;
          push.x = p.x + ((push.x - p.x) / far) * room;
          push.z = p.z + ((push.z - p.z) / far) * room;
        };
        for (const other of hens) if (other !== h) from(other, 0.34);
        for (const n of noses) from(n, 0.5);
        land.pushOut(push, 0.15);
        if (Number.isNaN(land.height(push.x, push.z)) || land.inBarn(push.x, push.z, 0.2)) return;
        h.x = push.x;
        h.z = push.z;
      }
    },
  };
}
