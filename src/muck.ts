// The muck barrow by the barn's side wall: a big wheelbarrow heaped with what horses leave behind, a powder of snow on it
// and the shovel laid across. Naji can knock the lot over: it tips on its side, the heap rolls off and the shovel flies.
// Numbers only, like the ball and the hay: nothing costs anything until he runs into it. Barrow.tsx draws it.
import { Quaternion, Vector3 } from "three";
import type { Farmland } from "./explore";

/** Where Chris put it, and which way its wheel points. */
const HOME = { x: -13.6, z: 3.62, yaw: 1.18 };
export const LUMPS = 40;
const GRAVITY = 9.8;
/** Half its length, and half its width, for bumping into it. */
const LONG = 0.62, WIDE = 0.4;
/** On its side: how far it is turned, and how high its edge then holds its middle. */
const OVER = 1.72, EDGE = 0.4;
const UP = new Vector3(0, 1, 0);
const some = (a: number, b: number) => a + Math.random() * (b - a);

type Loose = { at: Vector3; turn: Quaternion; speed: Vector3; axis: Vector3; spin: number; size: number; loose: boolean; moving: boolean };
export type MuckBarrow = ReturnType<typeof makeBarrow>;

/** The heap, seen from the barrow: rings of lumps, each a little higher and smaller than the last. */
const HEAP = [[17, 0.35, 0.78], [12, 0.24, 0.86], [7, 0.14, 0.94], [4, 0.05, 1]].flatMap(([count, wide, high], ring) =>
  Array.from({ length: count }, (_, i) => {
    const a = (i / count) * Math.PI * 2 + ring * 0.7;
    return { x: Math.cos(a) * wide * 0.78, y: high + 0.018 * Math.sin(i * 5.3), z: 0.04 + Math.sin(a) * wide * 1.32, size: 0.098 + 0.014 * Math.sin(i * 3.1 + ring) };
  }),
);

export function makeBarrow() {
  const at = new Vector3(), turn = new Quaternion(), speed = new Vector3();
  const level = new Quaternion().setFromAxisAngle(UP, HOME.yaw), tilt = new Quaternion(), step = new Quaternion(), probe = new Vector3();
  const piece = (size: number): Loose => ({ at: new Vector3(), turn: new Quaternion(), speed: new Vector3(), axis: new Vector3(1, 0, 0), spin: 0, size, loose: false, moving: false });
  const lumps = HEAP.map((l) => piece(l.size));
  const shovel = piece(0.05);
  let tip = 0, tipSpeed = 0, side = 1, over = false, busy = false, wait = 0;
  let ground: Farmland | null = null;

  /** Sets everything still riding in it where the barrow is now. */
  const load = () => {
    lumps.forEach((l, i) => {
      if (l.loose) return;
      l.at.set(HEAP[i].x, HEAP[i].y, HEAP[i].z).applyQuaternion(turn).add(at);
      l.turn.copy(turn).multiply(step.setFromAxisAngle(UP, i * 2.4));
    });
    if (shovel.loose) return;
    // Its blade dug into the heap, its handle on the back rim.
    shovel.at.set(0.03, 0.99, -0.3).applyQuaternion(turn).add(at);
    shovel.turn.copy(turn).multiply(step.setFromAxisAngle(UP, 0.3)).multiply(step.setFromAxisAngle(probe.set(1, 0, 0), -0.06));
  };
  const pose = () => {
    tilt.setFromAxisAngle(probe.set(0, 0, 1), -side * tip);
    turn.copy(level).multiply(tilt);
    // It rolls over the edge of its own tray, so its middle comes up a little and then down.
    at.y = (ground?.height(at.x, at.z) || 0) + Math.sin(Math.min(tip, Math.PI / 2)) * EDGE;
  };
  const reset = () => {
    at.set(HOME.x, 0, HOME.z);
    speed.set(0, 0, 0);
    tip = tipSpeed = wait = 0;
    over = busy = false;
    for (const l of [...lumps, shovel]) l.loose = l.moving = false;
    pose();
    load();
  };
  reset();

  const fly = (l: Loose, vx: number, vz: number, up: number) => {
    l.loose = l.moving = busy = true;
    l.speed.set(vx, up, vz);
    l.axis.set(vz + some(-0.4, 0.4), some(-0.3, 0.3), -vx + some(-0.4, 0.4)).normalize();
    l.spin = some(3, 9);
  };

  return {
    at, turn, lumps, shovel, reset,
    isOver: () => over,
    /** The ground's height under it. */
    floor: () => ground?.height(at.x, at.z) || 0,
    /** The farm's ground, once it is known: it stands on it. */
    land(on: Farmland) {
      if (ground) return;
      ground = on;
      pose();
      load();
    },
    /**
     * A circle of him is at `spot`, going this way. Too slow (or `solid`), and it pushes him out of it, by changing `spot`.
     * Fast enough, over it goes. Says which: nothing, "solid", "tipped" just now, or "shoved" once it lies there.
     */
    bump(spot: { x: number; z: number }, radius: number, vx: number, vz: number, solid: boolean): false | "solid" | "tipped" | "shoved" {
      const pace = Math.hypot(vx, vz);
      if (!solid && over && pace > 0.3) {
        for (const l of [...lumps, shovel]) {
          const dx = l.at.x - spot.x, dz = l.at.z - spot.z, far = Math.hypot(dx, dz) || 1e-6;
          if (l.loose && far < radius + 0.1 && l.speed.lengthSq() < 1) fly(l, vx * 0.5 + (dx / far) * 0.8, vz * 0.5 + (dz / far) * 0.8, 0.4 + pace * 0.22);
        }
      }
      const fx = Math.sin(HOME.yaw), fz = Math.cos(HOME.yaw);
      const dx = spot.x - at.x, dz = spot.z - at.z;
      const along = Math.min(LONG, Math.max(-LONG, dx * fx + dz * fz));
      const nx = dx - fx * along, nz = dz - fz * along, far = Math.hypot(nx, nz) || 1e-6;
      if (far >= WIDE + radius) return false;
      if (solid || pace < 1.1 || (!over && wait > 0)) {
        spot.x = at.x + fx * along + (nx / far) * (WIDE + radius);
        spot.z = at.z + fz * along + (nz / far) * (WIDE + radius);
        return "solid";
      }
      if (wait > 0) return false;
      wait = 0.4;
      busy = true;
      speed.set(vx * 0.42 - (nx / far) * 0.5, 0, vz * 0.42 - (nz / far) * 0.5);
      if (over) return "shoved";
      over = true;
      // Away from him. Its own right hand is (cos yaw, -sin yaw).
      const right = Math.cos(HOME.yaw) * vx - Math.sin(HOME.yaw) * vz;
      side = right < 0 ? -1 : 1;
      tipSpeed = 1.6 + pace * 0.55;
      fly(shovel, vx * 0.6, vz * 0.6, 2 + pace * 0.3);
      return "tipped";
    },
    busy: () => busy,
    /** One step. Says how hard it hit the ground just now, 0 if it didn't. */
    step(dt: number, land: Farmland) {
      ground ??= land;
      wait = Math.max(0, wait - dt);
      if (!busy) return 0;
      let thump = 0, still = true;
      if (over && (tip < OVER || tipSpeed !== 0)) {
        still = false;
        tipSpeed += Math.sin(tip + 0.25) * 9 * dt;
        tip += tipSpeed * dt;
        if (tip > OVER) {
          tip = OVER;
          thump = Math.min(1, tipSpeed * 0.18);
          tipSpeed = tipSpeed > 1.4 ? -tipSpeed * 0.28 : 0; // one small bounce
        }
        // The heap slides out a lump at a time as it goes over.
        const way = side * Math.min(1, tip);
        lumps.forEach((l, i) => {
          if (l.loose || tip < 0.55 + (i % 7) * 0.09) return;
          const out = some(0.7, 2) * way;
          fly(l, Math.cos(HOME.yaw) * out + speed.x * 0.8 + some(-0.5, 0.5), -Math.sin(HOME.yaw) * out + speed.z * 0.8 + some(-0.5, 0.5), some(0.2, 1.3));
        });
      }
      if (speed.lengthSq() > 0.0025) {
        still = false;
        const x = at.x + speed.x * dt, z = at.z + speed.z * dt;
        if (Number.isNaN(land.height(x + Math.sign(speed.x) * 0.8, z + Math.sign(speed.z) * 0.8)) || land.inBarn(x, z, 0.55)) speed.multiplyScalar(-0.3);
        else {
          at.x = x;
          at.z = z;
        }
        speed.multiplyScalar(Math.exp(-dt * 2.6));
      } else speed.set(0, 0, 0);
      pose();
      load();
      for (const l of [...lumps, shovel]) {
        if (!l.moving) continue;
        still = false;
        l.speed.y -= GRAVITY * dt;
        const x = l.at.x + l.speed.x * dt, z = l.at.z + l.speed.z * dt;
        if (Number.isNaN(land.height(x, z)) || land.inBarn(x, z, 0.1)) {
          l.speed.x *= -0.4;
          l.speed.z *= -0.4;
        } else {
          l.at.x = x;
          l.at.z = z;
        }
        l.at.y += l.speed.y * dt;
        l.turn.premultiply(step.setFromAxisAngle(l.axis, l.spin * dt)).normalize();
        const floor = (land.height(l.at.x, l.at.z) || 0) + l.size * (l === shovel ? 1 : 0.62);
        if (l.at.y > floor) continue;
        l.at.y = floor;
        l.speed.y = l.speed.y < -1.5 ? -l.speed.y * 0.22 : 0;
        const drag = Math.exp(-dt * 6);
        l.speed.x *= drag;
        l.speed.z *= drag;
        l.spin *= drag;
        if (l === shovel) {
          // It comes to lie flat.
          probe.set(0, 1, 0).applyQuaternion(l.turn);
          if (probe.y < 0) probe.negate();
          const off = Math.acos(Math.min(1, probe.y));
          if (off > 0.01) {
            l.turn.premultiply(step.setFromAxisAngle(l.axis.crossVectors(probe, UP).normalize(), Math.min(off, dt * 6))).normalize();
            continue;
          }
        }
        if (l.speed.lengthSq() < 0.004) l.moving = false;
      }
      busy = !still;
      return thump;
    },
  };
}
