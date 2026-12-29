// The milk jug, out of the water tank and on the ground: light, so he only has to touch it and off it goes. It flies,
// tumbles, rolls on its side, and settles on one of its four flat sides. The shader puts it there (pop.ts, uJug).
import { Euler, Matrix4, Quaternion, Vector3 } from "three";
import type { Farmland } from "./explore";
import type { Hay } from "./hay";
import { JUG, tank } from "./ice";

/** Where its bottom floats in the tank, and how it leans there (jug.ts builds it that way). */
export const FLOATS = new Vector3(JUG.x, JUG.y - 0.012, JUG.z);
export const LEANS = new Quaternion().setFromEuler(new Euler(-0.3, 3.9, 0.06));

/** Half as wide as it is, and how long (meters): a touch bigger than life, to be seen from his back. */
export const HALF = 0.078, LONG = 0.285;
const ROOM = 0.14; // how much room it takes
const HIM = 0.42; // each half of him is a circle this big
const GRAVITY = 9.8, TOP = 7;
const UP = new Vector3(0, 1, 0), LEFT = new Vector3(1, 0, 0);
/** Its middle, as it floats, and the turn that lays it on its side. */
const MIDDLE = new Vector3(0, LONG / 2, 0).applyQuaternion(LEANS).add(FLOATS);
const DOWN = new Quaternion().setFromUnitVectors(UP.clone().applyQuaternion(LEANS), LEFT);

/** `down`: 0 as it floated, 1 lying on its side. `yaw`: which way its neck points. `roll`: how far it has turned over. */
const jug = { out: false, still: false, rest: 0, at: new Vector3(), speed: new Vector3(), down: 0, yaw: 0, spin: 0, roll: 0, rolling: 0 };
/** Its middle, for the tests. */
export const jugAt = jug.at;

const back = new Matrix4().makeTranslation(-MIDDLE.x, -MIDDLE.y, -MIDDLE.z), turn = new Quaternion(), part = new Quaternion(), slope = new Quaternion(), normal = new Vector3();
const probe = { x: 0, z: 0 };

/** Back in the tank. */
export function floatJug() {
  Object.assign(jug, { out: false, still: false, rest: 0, down: 0, yaw: 0, spin: 0, roll: 0, rolling: 0 });
  slope.identity();
}

/** The tank is going over, and out it comes. */
export function throwJug() {
  Object.assign(jug, { out: true, still: false, rest: 0.4, down: 0, yaw: 0, spin: 1.5, roll: 0, rolling: -tank.side * 9 });
  jug.at.copy(MIDDLE).applyMatrix4(tank.tank);
  jug.speed.set(tank.side * 3.2, 2.5, 0.5);
}

/** Half of him is at x, y, z, going this fast this way. How hard he hit it, or 0. */
export function kickJug(x: number, y: number, z: number, vx: number, vz: number) {
  if (!jug.out || jug.rest > 0 || jug.at.y - y > 1.2) return 0;
  const dx = jug.at.x - x, dz = jug.at.z - z, far = Math.hypot(dx, dz) || 1e-6, near = HIM + ROOM;
  if (far >= near) return 0;
  const nx = dx / far, nz = dz / far, into = (vx - jug.speed.x) * nx + (vz - jug.speed.z) * nz;
  if (into < 0.05) return 0;
  jug.speed.x += into * 1.25 * nx + vx * 0.25;
  jug.speed.z += into * 1.25 * nz + vz * 0.25;
  if (into > 1) jug.speed.y = Math.max(jug.speed.y, Math.min(3, into * 0.5));
  jug.spin = Math.max(-7, Math.min(7, jug.spin + (nz * vx - nx * vz) * 2.5)); // off its middle, it spins
  jug.rest = 0.12;
  jug.still = false;
  return into;
}

/** One step of it. How hard it knocked into something. */
export function stepJug(dt: number, land: Farmland, hay: Hay) {
  jug.rest = Math.max(0, jug.rest - dt);
  if (!jug.out || jug.still) return 0;
  const { at, speed } = jug, fast = Math.hypot(speed.x, speed.z);
  if (fast > TOP) speed.set((speed.x * TOP) / fast, speed.y, (speed.z * TOP) / fast);
  let knock = 0;
  const x = at.x + speed.x * dt, z = at.z + speed.z * dt, flies = at.y - (land.height(at.x, at.z) || 0) > 0.3;
  Object.assign(probe, { x, z });
  land.pushOut(probe, ROOM, flies); // in the air it clears the tank it came out of
  hay.block(probe, at.y - HALF, ROOM);
  const px = probe.x - x, pz = probe.z - z, off = Math.hypot(px, pz);
  if (off > 1e-6) {
    const into = (speed.x * px + speed.z * pz) / off;
    if (into < 0) {
      speed.x -= (1.4 * into * px) / off;
      speed.z -= (1.4 * into * pz) / off;
      knock = -into;
    }
  }
  if (land.allowed(probe.x, probe.z)) {
    at.x = probe.x;
    at.z = probe.z;
  } else {
    // The barn's walls, or the farm's edge.
    knock = Math.max(knock, fast);
    speed.x *= -0.4;
    speed.z *= -0.4;
  }

  const e = 0.2, ground = land.height(at.x, at.z) || 0;
  const gx = (land.height(at.x + e, at.z) - land.height(at.x - e, at.z)) / (2 * e) || 0, gz = (land.height(at.x, at.z + e) - land.height(at.x, at.z - e)) / (2 * e) || 0;
  speed.y -= GRAVITY * dt;
  at.y += speed.y * dt;
  jug.down = Math.min(1, jug.down + dt * 2.6);
  jug.yaw += jug.spin * dt;
  // Square with round corners: it rolls over them while it is quick, and drops onto a flat side as it slows.
  const across = speed.x * Math.sin(jug.yaw) + speed.z * Math.cos(jug.yaw), side = Math.round(jug.roll / (Math.PI / 2)) * (Math.PI / 2);
  if (Math.abs(across) > 0.9) jug.rolling += (across / (HALF * 1.1) - jug.rolling) * (1 - Math.exp(-dt * 10));
  else jug.rolling += ((side - jug.roll) * 90 - jug.rolling * 12) * dt;
  jug.rolling = Math.max(-26, Math.min(26, jug.rolling));
  jug.roll += jug.rolling * dt;
  const stands = (1 - jug.down) * (LONG / 2 - HALF), floor = ground + HALF + stands + 0.018 * Math.abs(Math.sin(2 * jug.roll));
  if (at.y <= floor) {
    if (speed.y < -1.2) knock = Math.max(knock, -speed.y * 0.5);
    at.y = floor;
    speed.y = speed.y < -1.2 ? -speed.y * 0.35 : 0;
    const now = Math.hypot(speed.x, speed.z), slow = now > 0 ? Math.max(0, 1 - (dt * (0.9 + now * 0.55)) / now) : 0;
    speed.x = speed.x * slow - gx * GRAVITY * 0.35 * dt;
    speed.z = speed.z * slow - gz * GRAVITY * 0.35 * dt;
    jug.spin *= Math.exp(-dt * 2.4);
    if (Math.hypot(speed.x, speed.z) < 0.1 && Math.abs(jug.spin) < 0.1 && Math.abs(jug.rolling) < 0.1 && Math.abs(side - jug.roll) < 0.02 && jug.down === 1) jug.still = true;
  }
  slope.slerp(part.setFromUnitVectors(UP, normal.set(-gx, 1, -gz).normalize()), 1 - Math.exp(-dt * 10));
  turn.copy(slope).multiply(part.setFromAxisAngle(UP, jug.yaw)).multiply(part.setFromAxisAngle(LEFT, jug.roll)).multiply(part.identity().slerp(DOWN, jug.down));
  tank.jug.makeRotationFromQuaternion(turn).setPosition(at).multiply(back);
  return knock;
}
