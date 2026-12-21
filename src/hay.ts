// The hay bales Naji can knock over in Explore. Each one is a point with a spin: he bumps it, it hops
// away, tumbles, and comes to rest flat on one of its sides. A bale on top of one that has gone
// drops down. No physics engine: 13 bales, a few numbers each, and still bales cost nothing.
import { Matrix4, Quaternion, Vector3 } from "three";
import type { Farmland } from "./explore";
import { baleMoves } from "./pop";
import type { SceneData } from "./scene";

const GRAVITY = 9.8;
const REACH = 0.42; // a bale's half-width on the ground, near enough
const UP = new Vector3(0, 1, 0);

type Bale = {
  home: Vector3;
  at: Vector3;
  speed: Vector3;
  turn: Quaternion;
  axis: Vector3;
  spin: number;
  /** The bales it stands on, by number. */
  under: number[];
  half: Vector3;
  moving: boolean;
  gone: boolean;
};

export type Hay = ReturnType<typeof makeHay>;

export function makeHay(data: SceneData) {
  const list = data.solid.bales;
  const bales: Bale[] = list.map((b, i) => ({
    home: new Vector3(...b.at),
    at: new Vector3(...b.at),
    speed: new Vector3(),
    turn: new Quaternion(),
    axis: new Vector3(1, 0, 0),
    spin: 0,
    under: list.flatMap((o, k) => (k !== i && b.at[1] - o.at[1] > 0.3 && Math.hypot(b.at[0] - o.at[0], b.at[2] - o.at[2]) < 0.95 ? [k] : [])),
    half: new Vector3(b.wide / 2, b.tall / 2, b.long / 2),
    moving: false,
    gone: false,
  }));
  /** How each bale lies to begin with: its own narrow, up and long ways. */
  const ways = list.map((b) => [
    new Vector3(Math.cos(b.turn), 0, Math.sin(b.turn)),
    UP.clone(),
    new Vector3(-Math.sin(b.turn), 0, Math.cos(b.turn)),
  ]);
  const way = new Vector3();
  const back = new Matrix4();
  const step = new Quaternion();

  /** How far it reaches below its middle, the way it is turned now. */
  const reachDown = (b: Bale, i: number) =>
    ways[i].reduce((sum, w, k) => sum + Math.abs(way.copy(w).applyQuaternion(b.turn).y) * b.half.getComponent(k), 0);

  const place = (b: Bale, i: number) => {
    baleMoves[i]
      .makeRotationFromQuaternion(b.turn)
      .setPosition(b.at)
      .multiply(back.makeTranslation(-b.home.x, -b.home.y, -b.home.z));
  };

  /** Turns a resting bale the last few degrees, so it lies flat on its nearest side. */
  const settle = (b: Bale, i: number, dt: number) => {
    let best = 0, flattest = -1;
    ways[i].forEach((w, k) => {
      const y = Math.abs(way.copy(w).applyQuaternion(b.turn).y);
      if (y > flattest) [best, flattest] = [k, y];
    });
    way.copy(ways[i][best]).applyQuaternion(b.turn);
    const goal = way.y < 0 ? way.negate() : way;
    const off = Math.acos(Math.min(1, goal.y));
    if (off < 0.004) return true;
    b.axis.crossVectors(goal, UP).normalize();
    b.turn.premultiply(step.setFromAxisAngle(b.axis, Math.min(off, dt * 5))).normalize();
    return false;
  };

  return {
    bales,
    /** Puts every bale back where it was. */
    reset() {
      bales.forEach((b, i) => {
        b.at.copy(b.home);
        b.speed.set(0, 0, 0);
        b.turn.identity();
        b.spin = 0;
        b.moving = b.gone = false;
        baleMoves[i].identity();
      });
    },
    /** He is at x, z (a circle of him), going this fast this way. True if he hit one. */
    bump(x: number, y: number, z: number, radius: number, vx: number, vz: number) {
      let hit = false;
      const speed = Math.hypot(vx, vz);
      for (const b of bales) {
        const dx = b.at.x - x, dz = b.at.z - z;
        const far = Math.hypot(dx, dz) || 1e-6;
        if (far > radius + REACH || b.at.y - y > 1.5) continue;
        if (b.moving && b.speed.lengthSq() > 1) continue; // already on its way
        hit = true;
        // Mostly the way he is going, partly straight away from him. A walk only shoves it.
        const push = 0.6 + speed * 0.75;
        b.speed.set((vx / (speed || 1)) * push * 0.7 + (dx / far) * push * 0.6, 0.5 + speed * 0.6, (vz / (speed || 1)) * push * 0.7 + (dz / far) * push * 0.6);
        b.axis.set(b.speed.z, 0, -b.speed.x).normalize(); // it rolls the way it flies
        b.spin = speed * 1.5;
        b.moving = b.gone = true;
      }
      return hit;
    },
    step(dt: number, land: Farmland) {
      bales.forEach((b, i) => {
        // What it stood on has gone: down it comes.
        if (!b.moving && !b.gone && b.under.length && b.under.some((k) => bales[k].gone)) {
          b.moving = b.gone = true;
          const k = b.under.find((u) => bales[u].gone)!;
          b.axis.set(bales[k].home.z - b.home.z, 0, b.home.x - bales[k].home.x).normalize();
          b.spin = 1.6;
        }
        if (!b.moving) return;
        b.speed.y -= GRAVITY * dt;
        const x = b.at.x + b.speed.x * dt, z = b.at.z + b.speed.z * dt;
        if (Number.isNaN(land.height(x + Math.sign(b.speed.x) * 0.7, z + Math.sign(b.speed.z) * 0.7)) || land.inBarn(x, z, 0.5)) {
          b.speed.x *= -0.3; // the edge of the board, or the barn's wall
          b.speed.z *= -0.3;
        } else {
          b.at.x = x;
          b.at.z = z;
        }
        b.at.y += b.speed.y * dt;
        b.turn.premultiply(step.setFromAxisAngle(b.axis, b.spin * dt)).normalize();
        const floor = (land.height(b.at.x, b.at.z) || 0) + reachDown(b, i);
        if (b.at.y <= floor) {
          b.at.y = floor;
          if (b.speed.y < -1.2) {
            b.speed.y *= -0.25;
            b.spin *= 0.6;
          } else {
            b.speed.y = 0;
            const drag = Math.exp(-dt * 5);
            b.speed.x *= drag;
            b.speed.z *= drag;
            b.spin *= Math.exp(-dt * 8);
            const flat = b.spin < 0.8 && settle(b, i, dt);
            b.at.y = (land.height(b.at.x, b.at.z) || 0) + reachDown(b, i);
            if (flat && Math.hypot(b.speed.x, b.speed.z) < 0.05) b.moving = false;
          }
        }
        place(b, i);
      });
    },
  };
}
