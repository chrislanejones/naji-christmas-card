// What he runs into, and what comes of it. He is two circles, chest and hindquarters. Anything solid pushes them out, so he
// slides along a wall and stops at a tree. The martins' pole is so thin that it would slip in between the two, so for that he has
// his real outline, nose to tail. Hay goes flying and slows him down.
import type { Farmland } from "../explore";
import { bumpIce, kickTank, open, tank, tipTank } from "../ice";
import type { Bits } from "../Bits";
import { knockPole } from "../Martins";
import type { Drive, Riding } from "../Naji";
import { knockOuthouse } from "../Outhouse";
import { MARTINS, OUTHOUSE } from "../privy";
import { level, strong } from "../quality";
import { kickJug, throwJug } from "../rolling";
import type { SceneData } from "../scene";
import { sound } from "../sound";
import { knockTree } from "../trees";
import type { Effects } from "./effects";
import type { Yard } from "./yard";

/** His chest and his hindquarters, meters ahead of his middle. */
export const BODY = [0.7, -0.6];

/** His outline from above, tail to nose: how far ahead of his middle, and half as wide as he is there (measured, with his blanket on). */
const OUTLINE = [[-1.2, 0.2], [-0.9, 0.28], [-0.3, 0.4], [0.1, 0.38], [0.7, 0.3], [1.1, 0.22], [1.4, 0.15]];
/** The step that takes the whole of him clear of a thin post, when his middle is at x, z and he faces this way. Null: he isn't touching it. */
export function clearOf(post: { x: number; z: number; r: number }, x: number, z: number, facing: number) {
  const wayX = Math.sin(facing), wayZ = Math.cos(facing), dx = post.x - x, dz = post.z - z;
  const ahead = dx * wayX + dz * wayZ, left = dx * wayZ - dz * wayX; // the post, as he sees it
  const along = Math.min(OUTLINE[OUTLINE.length - 1][0], Math.max(OUTLINE[0][0], ahead));
  const i = Math.max(1, OUTLINE.findIndex(([to]) => to >= along)), [from, w1] = OUTLINE[i - 1], [to, w2] = OUTLINE[i];
  const room = post.r + w1 + ((w2 - w1) * (along - from)) / (to - from), past = ahead - along, far = Math.hypot(past, left);
  if (far >= room) return null;
  const push = room - far, a = far > 1e-6 ? past / far : 0, l = far > 1e-6 ? left / far : 1;
  return { x: -push * (a * wayX + l * wayZ), z: -push * (a * wayZ - l * wayX) };
}

type Parts = { scene: SceneData; him: Drive; me: Riding; yard: Yard; bits: Bits; effects: Effects; onFound: (words: string) => void };
type Step = { x: number; z: number; /** how far he goes in this one */ meters: number; dt: number; calm: boolean; land: Farmland };

export function makeBumps({ scene, him, me, yard: { hay, barrow, ball }, bits, effects, onFound }: Parts) {
  let leaning = false; // touching something solid
  const probe = { x: 0, z: 0 }; // the middle of the circle that is being looked at

  /** The wheelbarrow: it tips over the first time. */
  function hitBarrow(vx: number, vz: number) {
    const how = barrow.bump(probe, 0.38, vx, vz, level === 0);
    if (how === "tipped" || how === "shoved") {
      sound.thud(how === "tipped" ? 1 : 0.5);
      me.effort *= how === "tipped" ? 0.55 : 0.85;
    }
    if (how === "tipped") {
      sound.hay(0.8);
      bits.burst("snow", barrow.at.x, 1, barrow.at.z, 0.45, 0.45, strong ? 40 : 18, vx * 0.6, vz * 0.6);
      if (strong) onFound("Oh, poop!");
    }
    return how;
  }

  /** The water tank: the ice cracks, then it goes over, and after that he can kick it about. True if he lost his speed. */
  function hitTank(cx: number, cz: number, vx: number, vz: number, land: Farmland) {
    const pace = Math.hypot(vx, vz);
    if (strong && tipTank(him.at.x, vx, vz)) {
      sound.spill(1);
      throwJug();
      land.moveTrough(tank.at);
      me.effort *= 0.45;
      leaning = true; // the tank makes its own noise
      return true;
    }
    if (tank.over) {
      const hit = kickTank(cx, cz, vx, vz);
      if (hit > 0) {
        sound.thud(Math.min(1, 0.4 + hit * 0.15));
        me.effort *= 0.88; // it is light now
      }
      if (hit > 0 || pace > 2) leaning = true;
    } else if (strong && bumpIce(vx, vz)) {
      sound.ice(Math.min(1, 0.4 + pace * 0.15));
      const [x, , z] = scene.spots.trough as number[];
      bits.burst("ice", x, 0.56, z, 0.2, 0.4, Math.round(8 * open.broken.value), vx * 0.4, vz * 0.4); // a few chips, once there are loose bits
    }
    return false;
  }

  /** The martins' pole: it shakes, and they have something to say about it. */
  function ringPole(vx: number, vz: number, calm: boolean) {
    const { hard, mad } = knockPole(vx, vz, calm);
    if (hard > 0) effects.martins(hard, MARTINS.x, MARTINS.z);
    if (!mad) return;
    sound.scold();
    onFound("“Do you mind? We live here!”");
  }

  /** Something that stands fast and answers: the outhouse, a tree, the martins' pole. */
  function knock(vx: number, vz: number, calm: boolean) {
    const near = (spot: { x: number; z: number; r: number }) => Math.hypot(probe.x - spot.x, probe.z - spot.z) < spot.r + 0.36;
    if (!calm && near(OUTHOUSE) && knockOuthouse(probe.x, probe.z, vx, vz)) onFound("“Please flush twice. It’s a long way to Washington.”");
    const tree = calm ? null : knockTree(scene.solid.trees, probe.x, probe.z, vx, vz);
    if (tree) effects.treeSnow(tree, vx, vz);
    if (near(MARTINS)) ringPole(vx, vz, calm);
  }

  /** He would like to be at x, z. Changes nothing about where he is: says where he can be, and what stopped him. */
  return function bump({ x, z, meters, dt, calm, land }: Step) {
    const wayX = Math.sin(me.facing), wayZ = Math.cos(me.facing), { y } = him.at;
    const vx = (wayX * meters) / dt, vz = (wayZ * meters) / dt, pace = Math.abs(meters) / dt;
    let solid = false, bumped = false, stumbled = false;
    for (const along of BODY) {
      const cx = x + wayX * along, cz = z + wayZ * along;
      if (level > 0 && hay.bump(cx, y, cz, 0.42, vx, vz)) {
        me.effort *= 0.8;
        sound.hay(Math.min(1, 0.35 + pace * 0.15));
      }
      probe.x = cx;
      probe.z = cz;
      ball()?.bump(cx, y, cz, vx, vz, land, hay);
      const tap = kickJug(cx, y, cz, vx, vz);
      if (tap > 0.4) sound.thud(Math.min(0.4, 0.12 + tap * 0.06));
      const stack = level === 0 && hay.block(probe, y, 0.34);
      const muck = hitBarrow(vx, vz);
      if (muck === "tipped" || muck === "shoved") stumbled = true;
      const touched = land.pushOut(probe, 0.34) || ((stack || muck === "solid") && "solid");
      if (!touched) continue;
      solid = true;
      knock(vx, vz, calm);
      if (touched === "trough" && hitTank(cx, cz, vx, vz, land)) stumbled = true;
      x = probe.x - wayX * along;
      z = probe.z - wayZ * along;
      if (touched !== "trough" || !tank.over) bumped = true;
    }
    const off = clearOf(MARTINS, x, z, me.facing);
    if (off) {
      x += off.x;
      z += off.z;
      solid = bumped = true;
      ringPole(vx, vz, calm);
    }
    // One knock as he runs into something, not a rattle all along it.
    if (solid && !leaning && pace > 0.8) sound.thud(Math.min(1, pace * 0.22));
    leaning = solid;
    /** `bumped`: something stood in his way. `stumbled`: hard enough to lose his sprint. */
    return { x, z, bumped, stumbled };
  };
}
