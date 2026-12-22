// What the five hens are up to: they peck, look about and stroll in their yard. When Naji comes close they run
// from him, flapping. The gate stands open, so in Explore one or two of them step out into the field now and then.
// They never go far or stay long: there are eggs to watch. The first hen never leaves the nest's side.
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

/** Where they go: by the gate, the back of the yard, along the barn and past their house. x0, z0, x1, z1. */
const YARD = [[-9.8, -8.2, -8.4, -5.8], [-10.2, -12.0, -8.0, -10.6], [-11.2, -8.4, -9.8, -6.4], [-15.2, -10.8, -13.6, -8.4]];
/** At the foot of the ramp: the eggs are inside, and one hen always stays near them. */
const NEST = [-11.1, -9.3, -10.0, -8.4];
/** Just outside the gate, and no farther. */
const FIELD = [-7.2, -7.1, -5.6, -5.2];
const GATE = { x: -7.75, z: -6.4 };
/** The gate itself, swung back into the yard: from its hinge to its tip, and the way round it. */
const LEAF = [-7.7, -7.6, -9.75, -8.85], BEND = { x: -10.2, z: -8.7 };
const OUT = 2; // at most
const HOMES: [number, number, number][] = [[-10.6, -8.9, -2.3], [-9.0, -7.0, 1.2], [-10.4, -7.3, -2.1], [-8.8, -11.2, 0.4], [-14.3, -9.4, 1.6]];
const SCARED = 2.3; // meters
const some = (a: number, b: number) => a + Math.random() * (b - a);
const within = ([x0, z0, x1, z1]: number[]) => ({ x: some(x0, x1), z: some(z0, z1) });
const outside = (p: Spot) => p.x > GATE.x;
const side = (a: Spot, b: Spot, p: Spot) => (b.x - a.x) * (p.z - a.z) - (b.z - a.z) * (p.x - a.x);
/** The open gate is in the way from here to there. */
const blocked = (a: Spot, b: Spot) => {
  const [p, q] = [{ x: LEAF[0], z: LEAF[1] }, { x: LEAF[2], z: LEAF[3] }];
  return side(a, b, p) * side(a, b, q) < 0 && side(p, q, a) * side(p, q, b) < 0;
};

export function makeFlock() {
  const hens: Hen[] = HOMES.map(([x, z, yaw], i) => ({ x, z, yaw, mode: "look", left: 0.4 + i * 0.7, goal: { x, z }, stride: i, peck: 0, turn: 0, flap: 0, clock: i * 1.7 }));
  const push = { x: 0, z: 0 };

  /** Where to head right now to get to its goal: through the gate, and round it. */
  const next = (h: Hen) => {
    let to = h.goal;
    if (outside(h) !== outside(to)) {
      const way = outside(h) ? 1 : -1; // which side of the gateway it is on
      const lined = Math.abs(h.z - GATE.z) < 0.7;
      to = { x: GATE.x + (lined ? -0.5 : 0.5) * way, z: GATE.z };
    }
    return blocked(h, to) ? BEND : to;
  };
  /** Somewhere to go. Now and then one goes out, and one that is out soon comes home. */
  const pick = (h: Hen, i: number, free: boolean) => {
    if (i === 0) return within(Math.random() < 0.8 ? NEST : YARD[0]);
    const out = hens.filter((o) => o !== h && (outside(o) || outside(o.goal))).length;
    const go = free && out < OUT && Math.random() < (outside(h) ? 0.5 : 0.2);
    return within(go ? FIELD : YARD[Math.floor(Math.random() * YARD.length)]);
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
      hens.forEach((h, i) => {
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
            const to = within(outside(h) && k % 3 === 0 ? FIELD : YARD[k % YARD.length]);
            const way = Math.atan2(to.x - h.x, to.z - h.z), his = Math.atan2(him.x - h.x, him.z - h.z);
            const score = gap(to) - 2.5 * Math.cos(way - his) - (Math.hypot(to.x - h.x, to.z - h.z) < 0.8 ? 2 : 0);
            if (score > best) [best, h.goal] = [score, to];
          }
        } else if (h.mode === "run" && h.left < 0 && near > SCARED) idle(h);
        else if (h.left < 0 && h.mode !== "run") {
          if (h.mode === "walk" || Math.random() < 0.45) idle(h);
          else {
            h.mode = "walk";
            h.left = some(4, 9);
            h.goal = pick(h, i, free);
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
      });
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
