// What the five hens are up to: they peck, look about and stroll round their house. When Naji comes close they run
// from him, flapping. In Explore they duck under the fence too, and stand on the edge of the card, past the farm, until he is gone. And one or two of them wander toward the field now and then.
// They never go far or stay long: there are eggs to watch. The first hen never leaves the nest's side.
import { INNER, SPREAD, Y } from "./card";
import type { Farmland } from "./explore";

export const HENS = 5;
type Spot = { x: number; z: number };
type Mode = "peck" | "look" | "walk" | "run" | "hide"; // hide: on the way out under the fence
type Hen = Spot & {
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
  /** How high it stands, and how far it ducks (0 to 1). */
  y: number;
  duck: number;
};

/** Where they go: by the field, along the back, along the barn and past their house. x0, z0, x1, z1. */
const YARD = [[-9.8, -8.2, -8.4, -5.8], [-10.2, -12.0, -8.0, -10.6], [-11.2, -8.4, -9.8, -6.4], [-15.2, -10.8, -13.6, -8.4]];
/** At the foot of the ramp: the eggs are inside, and one hen always stays near them. */
const NEST = [-11.1, -9.3, -10.0, -8.4];
/** Out toward the field, and no farther. */
const FIELD = [-7.2, -7.1, -5.6, -5.2];
const OUT = 2; // at most
const HOMES: [number, number, number][] = [[-10.6, -8.9, -2.3], [-9.0, -7.0, 1.2], [-10.4, -7.3, -2.1], [-8.8, -11.2, 0.4], [-14.3, -9.4, 1.6]];
const SCARED = 2.3; // meters
/** The fence at the back and on the left (tools/ringfence.mjs), how far apart its posts are, and where they wait past it, on the card's own page. */
const FENCE = { x: -17.2, z: -15.5, front: 7.5, apart: [34.4 / 10, 23 / 7] };
const PAST = [[-14.6, -16.9, -8.2, -16.4], [-18.6, -13.6, -18.1, -7.4]];
const GONE = 5; // he is this far off, or more, before they come back
const PATIENCE = 9; // seconds to get out there, or it does something else
/** Past the fence. */
export const isOut = (p: Spot) => p.x < FENCE.x || p.z < FENCE.z;
const onPage = (p: Spot) => p.x > SPREAD.x - SPREAD.w / 2 + 0.25 && p.z > SPREAD.z - SPREAD.h / 2 + 0.25;
/** The snow, or the card's page where the farm ends. */
const under = (land: Farmland, p: Spot) => {
  const snow = land.height(p.x, p.z);
  return Number.isNaN(snow) ? (p.x < INNER.x0 + 0.3 || p.z < INNER.z0 + 0.3 ? (p.x > INNER.x0 && p.z > INNER.z0 ? Y.inner : Y.outer + 0.045) : 0) : snow;
};
const some = (a: number, b: number) => a + Math.random() * (b - a);
const within = ([x0, z0, x1, z1]: number[]) => ({ x: some(x0, x1), z: some(z0, z1) });
const outside = (p: Spot) => p.x > -7.75;

export function makeFlock() {
  const hens: Hen[] = HOMES.map(([x, z, yaw], i) => ({ x, z, yaw, mode: "look", left: 0.4 + i * 0.7, goal: { x, z }, stride: i, peck: 0, turn: 0, flap: 0, clock: i * 1.7, y: NaN, duck: 0 }));
  const push = { x: 0, z: 0 };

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

  /** A way out under the fence, near by and not past him. Not for the first hen: she has the eggs. */
  const wayOut = (h: Hen, i: number, him: Spot, land: Farmland) => {
    if (i === 0) return null;
    const his = Math.atan2(him.x - h.x, him.z - h.z);
    let best = 9, goal: Spot | null = null;
    for (let k = 0; k < 12; k++) {
      const to = within(PAST[k % 2]), far = Math.hypot(to.x - h.x, to.z - h.z), toward = Math.cos(Math.atan2(to.x - h.x, to.z - h.z) - his);
      if (far > best || toward > 0.4) continue;
      let through = true; // nothing solid on the way
      for (let t = 0.1; t < 1 && through; t += 0.1) {
        const p = { x: h.x + (to.x - h.x) * t, z: h.z + (to.z - h.z) * t };
        through = !land.inBarn(p.x, p.z, 0.25) && !land.pushOut(p, 0.15);
      }
      if (through) [best, goal] = [far, to];
    }
    return goal;
  };

  return {
    hens,
    reset() {
      HOMES.forEach(([x, z, yaw], i) => Object.assign(hens[i], { x, z, yaw, mode: "look", left: 0.4 + i * 0.7, peck: 0, turn: 0, flap: 0, y: NaN, duck: 0 }));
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
        const out = isOut(h);
        if (h.mode === "hide") {
          if (h.left < 0) idle(h);
        } else if (out && h.mode !== "walk") {
          // Safe out there: it looks about until he is well away, and a little longer.
          if (near < GONE) {
            h.mode = "look";
            h.left = some(1, 3.5);
          } else if (h.left < 0) {
            h.mode = "walk";
            h.left = 40;
            h.goal = within(YARD[h.x < FENCE.x ? 3 : 1]);
          }
        } else if (near < (him.pace > 0.4 ? SCARED + him.pace * 0.15 : 0.9) && (h.mode !== "run" || h.left < 0)) {
          if (h.mode !== "run") fright++;
          h.mode = "run";
          h.left = some(0.8, 1.5);
          const away = free ? wayOut(h, i, him, land) : null;
          if (away) {
            h.mode = "hide";
            h.left = PATIENCE;
            h.goal = away;
          }
          // Of a few places to run to, the one farthest from him and not past him.
          let best = -Infinity;
          for (let k = 0; k < 14 && !away; k++) {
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

        const fast = h.mode === "run" || h.mode === "hide", going = fast || h.mode === "walk";
        // It ducks where the fence is, and goes under with its wings in.
        const board = Math.min(h.z > FENCE.z - 1 ? Math.abs(h.x - FENCE.x) : 9, h.x > FENCE.x - 1 ? Math.abs(h.z - FENCE.z) : 9);
        const low = going && board < 0.62;
        const speed = fast ? (low ? 1.3 : 2.5) : 0.42;
        if (going) {
          const dx = h.goal.x - h.x, dz = h.goal.z - h.z;
          if (Math.hypot(dx, dz) < 0.15) idle(h);
          else {
            const off = Math.atan2(dx, dz) - h.yaw;
            h.yaw += Math.atan2(Math.sin(off), Math.cos(off)) * (1 - Math.exp(-dt * (fast ? 11 : 4)));
            push.x = h.x + Math.sin(h.yaw) * speed * dt;
            push.z = h.z + Math.cos(h.yaw) * speed * dt;
            h.stride += speed * dt * (fast ? 13 : 24);
            keepClear(land, h);
          }
        } else if (gap(h) < 0.55) {
          push.x = h.x;
          push.z = h.z;
          keepClear(land, h);
        }

        // Head, wings: eased toward what it is doing. A peck is a few quick dips.
        const ease = (from: number, to: number, fast: number) => from + (to - from) * (1 - Math.exp(-dt * fast));
        h.duck = ease(h.duck, low ? 1 : 0, 12);
        const y = under(land, h);
        h.y = Number.isNaN(h.y) ? y : ease(h.y, y, 14);
        h.peck = ease(h.peck, low ? 0.3 : h.mode === "peck" ? 0.72 + 0.28 * Math.sign(Math.sin(h.clock * 9)) * (Math.sin(h.clock * 1.3) > -0.4 ? 1 : 0) : 0, h.mode === "peck" ? 14 : 8);
        h.turn = ease(h.turn, h.mode === "look" ? 0.9 * Math.sign(Math.sin(h.clock * 1.9)) * (Math.sin(h.clock * 0.7) > -0.3 ? 1 : 0) : 0, 12);
        h.flap = ease(h.flap, fast && !low ? 0.75 + 0.5 * Math.sin(h.clock * 38) : 0, 30);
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
        // Between the posts, not through one.
        const [ax, az] = FENCE.apart, k = Math.round((push.x - FENCE.x) / ax), j = Math.round((FENCE.front - push.z) / az);
        if (Math.abs(push.z - FENCE.z) < 0.4) from({ x: FENCE.x + k * ax, z: FENCE.z }, 0.26);
        if (Math.abs(push.x - FENCE.x) < 0.4) from({ x: FENCE.x, z: FENCE.front - j * az }, 0.26);
        land.pushOut(push, 0.15);
        const snow = !Number.isNaN(land.height(push.x, push.z));
        if (!(snow || (isOut(push) && onPage(push))) || land.inBarn(push.x, push.z, 0.2)) return;
        h.x = push.x;
        h.z = push.z;
      }
    },
  };
}
