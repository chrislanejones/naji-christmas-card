// Fast devices: near the field's low rail and heading for it, he takes the hop by himself. It lines him up with the gap, so
// he never catches the posts, and carries him well clear on the other side.
import type { Vector3 } from "three";
import type { Farmland } from "../explore";
import type { Drive, Riding } from "../Naji";
import { smooth, type SceneData } from "../scene";
import { sound } from "../sound";
import { turnTo } from "./orbit";
import type { Seat } from "./seat";

type Leap = { t: number; long: number; from: Vector3; to: Vector3; yaw: number; goal: number };

export function makeHop({ scene, him, me, seat }: { scene: SceneData; him: Drive; me: Riding; seat: Seat }) {
  let leap: Leap | null = null;
  const [post, other] = scene.spots.gapPosts as number[][], rail = post[2];

  /** Is he close to the gap, and going for it? Then he takes off. */
  function start(land: Farmland) {
    const { at } = him;
    const over = at.z < rail ? 1 : -1; // which way across the rail
    const near = Math.abs(at.z - rail);
    if (me.effort < 0.12 || near < 0.4 || near > 2 || Math.cos(me.facing) * over < 0.55) return false;
    // Where he would cross, going straight on.
    const cross = at.x + Math.tan(me.facing) * (rail - at.z);
    if (cross < post[0] - 0.35 || cross > other[0] + 0.35 || at.x < post[0] - 1 || at.x > other[0] + 1) return false;
    const middle = (post[0] + other[0]) / 2;
    const x = middle + Math.max(-0.3, Math.min(0.3, cross - middle));
    const from = at.clone(), to = at.clone().set(x + Math.max(-0.4, Math.min(0.4, (x - at.x) * 0.3)), 0, rail + over * 1.9);
    to.y = land.height(to.x, to.z);
    const goal = me.facing + turnTo(me.facing, Math.atan2(to.x - from.x, to.z - from.z));
    leap = { t: 0, long: Math.max(0.55, from.distanceTo(to) / Math.max(3.6, me.effort * 4.6)), from, to, yaw: me.facing, goal };
    return true;
  }

  function fly(j: Leap, land: Farmland, dt: number) {
    j.t = Math.min(1, j.t + dt / j.long);
    him.at.lerpVectors(j.from, j.to, j.t);
    // Up in a curve that is highest right over the rail, wherever he took off.
    const top = Math.min(0.75, Math.max(0.25, (rail - j.from.z) / (j.to.z - j.from.z)));
    const k = j.t < top ? j.t / top : (1 - j.t) / (1 - top);
    me.facing = him.yaw = j.yaw + (j.goal - j.yaw) * smooth(Math.min(1, j.t * 2.5));
    me.effort = Math.max(me.effort, 0.75);
    me.lean *= 1 - Math.min(1, dt * 6);
    seat((land.height(him.at.x, him.at.z) || 0) + 0.78 * k * (2 - k), dt);
    him.lean = me.lean;
    him.strides += (dt / j.long) * 0.75;
    him.full = 1;
    if (j.t < 1) return;
    leap = null;
    sound.land(1);
  }

  return {
    /** One step, if he is in the air or takes off now. False: he is on the ground, so ride him. */
    step(land: Farmland, dt: number) {
      if (!leap && !start(land)) return false;
      if (leap) fly(leap, land, dt);
      return true;
    },
    now: () => leap,
    reset: () => void (leap = null),
  };
}
