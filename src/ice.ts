// The broken ice in the water trough. Bump the trough and the water sloshes: the pieces and the milk
// jug slide together, and each one rocks on its own. Fast devices only (quality.ts); elsewhere the ice
// lies still. The moving is done in the shader (pop.ts) from these four numbers. It starts out frozen over
// (IceSheet.tsx) and cracks a little more with every bump.
import { Matrix4, Quaternion, Vector3, Vector4 } from "three";
import type { Farmland } from "./explore";
import type { Hay } from "./hay";

/** x, z: how far the water has slid. y: how hard it is rocking, 0 to 1. w: seconds, for the waves. */
export const slosh = new Vector4(0, 0, 0, 0);
const speed = { x: 0, z: 0 };
let rest = 0; // no new shove until this has run out, so leaning on it doesn't shake it

/** Half the tank's width, and where it stands (spots.trough in scene.json, the same as in pop.ts). */
const HALF = 0.43;
export const STANDS = new Vector3(-0.85, 0, -3.1);
export const JUG = new Vector3(-0.95, 0.5, -2.82);

/**
 * How far from the jug the ice has come apart, and how far the cracks have run, in parts of FAR (meters, to the
 * furthest corner). `goal` is where the last bump sends them: they run there, they don't jump.
 */
export const open = { START: 0.27, FAR: 0.98, broken: { value: 0.27 }, front: { value: 0.42 }, goal: 0.27, bumps: 0 };

export function stillIce() {
  Object.assign(open, { goal: open.START, bumps: 0 });
  open.broken.value = open.START;
  open.front.value = open.START + 0.15;
  slosh.set(0, 0, 0, 0);
  speed.x = speed.z = rest = 0;
}

/** He bumped it, going this fast this way. True if it counted. */
export function bumpIce(vx: number, vz: number) {
  const hard = Math.hypot(vx, vz);
  if (rest > 0 || hard < 0.25) return false;
  rest = 0.45;
  speed.x += vx * 0.42;
  speed.z += vz * 0.42;
  slosh.y = Math.min(1, slosh.y + 0.35 + hard * 0.2);
  open.bumps++;
  // The whole tank rocks up on its far edge and claps back down. Full of water, it doesn't go far.
  const most = Math.min(0.1, 0.018 + hard * 0.014);
  tilt.x = (vx / hard) * Math.sqrt(14 * most);
  tilt.z = (vz / hard) * Math.sqrt(14 * most);
  open.goal = Math.min(1, open.goal + 0.09 + hard * 0.05);
  return true;
}

/** The water swings back and forth like a weight on a spring, and settles in a few seconds. */
export function stepIce(dt: number) {
  rockTank(dt);
  rest = Math.max(0, rest - dt);
  // The cracks shoot out first, and the pieces come loose behind them.
  const ahead = open.goal >= 1 ? 1.3 : open.goal + 0.3 * Math.min(1, 0.5 + open.bumps * 0.25);
  if (open.bumps) open.front.value += (ahead - open.front.value) * (1 - Math.exp(-dt * 7));
  if (open.broken.value < open.goal) open.broken.value = Math.min(open.goal, open.broken.value + dt * 0.45);
  if (slosh.y < 0.002) return;
  slosh.w += dt;
  slosh.y *= Math.exp(-dt * 0.55);
  speed.x += (-46 * slosh.x - 1.1 * speed.x) * dt;
  speed.z += (-46 * slosh.z - 1.1 * speed.z) * dt;
  slosh.x = Math.min(0.12, Math.max(-0.12, slosh.x + speed.x * dt));
  slosh.z = Math.min(0.2, Math.max(-0.2, slosh.z + speed.z * dt));
}

/** How far the standing tank leans, across it and along it (radians), and how fast that changes. */
const tilt = { across: 0, along: 0, x: 0, z: 0 };
const FOOT = { across: 0.325, along: 0.59 }; // from its middle to the edges it stands on
const EAST = new Vector3(1, 0, 0);

/** The standing tank, stiff as a board: it only ever turns on the edge it is up on. */
function rockTank(dt: number) {
  if (tank.over || !(tilt.x || tilt.z || tilt.across || tilt.along)) return;
  const swing = (at: number, speed: number) => {
    // Its weight pulls it flat. Each time it lands it loses most of the swing.
    const next = speed - Math.sign(at || speed) * 7 * dt, there = at + next * dt;
    return at !== 0 && Math.sign(there) !== Math.sign(at) ? [0.0001 * Math.sign(there), Math.abs(next) < 0.12 ? 0 : next * 0.5] : [there, next];
  };
  [tilt.across, tilt.x] = swing(tilt.across, tilt.x);
  [tilt.along, tilt.z] = swing(tilt.along, tilt.z);
  if (!tilt.x) tilt.across = 0;
  if (!tilt.z) tilt.along = 0;
  const about = (axis: Vector3, lean: number, x: number, z: number) =>
    step.makeRotationFromQuaternion(turn.setFromAxisAngle(axis, lean)).setPosition(x, 0.01, z).multiply(back.makeTranslation(-x, -0.01, -z));
  tank.tank
    .copy(about(ALONG, -tilt.across, STANDS.x + Math.sign(tilt.across) * FOOT.across, STANDS.z))
    .multiply(about(EAST, tilt.along, STANDS.x, STANDS.z + Math.sign(tilt.along) * FOOT.along));
  tank.jug.copy(tank.tank); // it floats in it
}

// ---------------------------------------------------------------- knocked right over

/** Knocking it over takes a good gallop (meters a second) once the ice has cracked this far, or a lot of bumps. */
const TIPS = { fast: 4, cracked: 0.42, bumps: 8, push: 0.8 };

/** How far over the tank is, for the shader: the tank, the milk jug, and 1 once the ice has slid out. */
export const tank = { over: false, tank: new Matrix4(), jug: new Matrix4(), spilt: { value: 0 }, side: 1, at: STANDS.clone(), yaw: 0, puddle: 0, steams: 0, wet: STANDS.clone() };
let angle = 0, fall = 0, time = 0;
const slide = { x: 0, z: 0 };
const turn = new Quaternion();
const back = new Matrix4();
const step = new Matrix4();
const pivot = new Vector3();
const ALONG = new Vector3(0, 0, 1);

export function standTank() {
  Object.assign(tank, { over: false, puddle: 0, steams: 0, yaw: 0 });
  Object.assign(tilt, { across: 0, along: 0, x: 0, z: 0 });
  loose.on = false;
  tank.at.copy(STANDS);
  tank.tank.identity();
  tank.jug.identity();
  tank.spilt.value = 0;
  angle = fall = time = 0;
}

/** Hit hard enough, or often enough, from x: it goes over on its long side, away from him. True if it did. */
export function tipTank(x: number, vx: number, vz: number) {
  const hard = Math.hypot(vx, vz);
  if (tank.over || rest > 0) return false;
  if (!(hard >= TIPS.fast && open.goal >= TIPS.cracked) && !(open.bumps >= TIPS.bumps && hard >= TIPS.push)) return false;
  tank.over = true;
  tank.steams = 12;
  open.goal = 1;
  tank.side = Math.abs(vx) > 1 ? Math.sign(vx) : Math.sign(STANDS.x - x) || 1;
  slide.x = Math.max(-0.45, Math.min(0.45, vx * 0.08));
  slide.z = Math.max(-0.35, Math.min(0.35, vz * 0.08));
  fall = 2.2;
  // Lying down it takes up the ground beside where it stood.
  tank.at.set(STANDS.x + tank.side * (HALF + 0.32) + slide.x, 0, STANDS.z + slide.z);
  tank.wet.copy(tank.at);
  return true;
}

/** One step of going over. True on the step the water comes out. */
export function stepTank(dt: number) {
  if (tank.spilt.value) tank.steams = Math.max(0, tank.steams - dt);
  if (!tank.over || time > 6) return false;
  time += dt;
  fall += 9 * Math.sin(Math.max(0.15, angle)) * dt;
  angle += fall * dt;
  if (angle > Math.PI / 2) {
    angle = Math.PI / 2;
    fall = fall > 1 ? -fall * 0.22 : 0; // it rocks once and lies still
  }
  const gone = 1 - Math.exp(-time * 4);
  pivot.set(STANDS.x + tank.side * HALF, 0.01, STANDS.z);
  if (!loose.on)
    tank.tank
      .makeRotationFromQuaternion(turn.setFromAxisAngle(ALONG, -tank.side * angle))
      .setPosition(pivot.x + slide.x * gone, pivot.y, pivot.z + slide.z * gone)
      .multiply(back.makeTranslation(-pivot.x, -pivot.y, -pivot.z));
  // The jug flies out, turns over and rolls to a stop on its side.
  const out = Math.min(1, Math.max(0, (time - 0.12) / 0.75));
  const far = 1 - (1 - out) ** 2;
  tank.jug
    .makeRotationFromQuaternion(turn.setFromAxisAngle(ALONG, -tank.side * far * Math.PI * 0.5))
    .setPosition(JUG.x + tank.side * 2.1 * far + slide.x, JUG.y + (0.19 - JUG.y) * far + Math.sin(out * Math.PI) * 0.45, JUG.z + 0.35 * far + slide.z)
    .multiply(back.makeTranslation(-JUG.x, -JUG.y, -JUG.z));
  tank.puddle = Math.min(1, Math.max(0, (time - 0.3) / 2.2));
  if (tank.spilt.value || angle < 0.75) return false;
  tank.spilt.value = 1;
  return true;
}

// ---------------------------------------------------------------- empty, and knocked about

const TALL = 0.62;
const TUB = 0.5; // how much room it takes against fences, trees and hay
const GRAVITY = 9.8;
/** The empty tank: its middle, how it moves, how far it has rolled over its long side, and its spin. */
const loose = { on: false, rest: 0, still: true, at: new Vector3(), speed: new Vector3(), roll: 0, rolling: 0, spin: 0 };
const UP = new Vector3(0, 1, 0);
const normal = new Vector3();
const lies = new Quaternion();
const flat = new Quaternion();
const probe = { x: 0, z: 0 };
/** How high its middle is above the ground, rolled this far. */
const middle = (roll: number) => (Math.abs(Math.cos(roll)) * TALL) / 2 + Math.abs(Math.sin(roll)) * HALF;

/** He ran into it once the water was out, from x, z, going this fast. How hard it was hit, or 0. */
export function kickTank(x: number, z: number, vx: number, vz: number) {
  if (!tank.over || time < 1 || loose.rest > 0) return 0;
  if (!loose.on) {
    Object.assign(loose, { on: true, roll: -tank.side * angle, rolling: 0, spin: 0 });
    loose.at.set(STANDS.x + tank.side * (HALF + TALL / 2) + slide.x, 0.01 + HALF, STANDS.z + slide.z);
    loose.speed.set(0, 0, 0);
    lies.identity();
  }
  const dx = loose.at.x - x, dz = loose.at.z - z;
  const far = Math.hypot(dx, dz) || 1e-6;
  const nx = dx / far, nz = dz / far;
  const into = (vx - loose.speed.x) * nx + (vz - loose.speed.z) * nz;
  if (into < 0.3) return 0;
  loose.speed.x += into * 0.8 * nx + vx * 0.35;
  loose.speed.z += into * 0.8 * nz + vz * 0.35;
  loose.speed.y = into > 2 ? Math.min(2.6, into * 0.4) : 0;
  // Hit off its middle, it spins.
  loose.spin = Math.max(-5, Math.min(5, loose.spin + (nz * vx - nx * vz) * 1.1));
  loose.rest = 0.2;
  loose.still = false;
  return into;
}

/** One step of the empty tank. How hard it knocked into something. */
export function stepLoose(dt: number, land: Farmland, hay: Hay) {
  loose.rest = Math.max(0, loose.rest - dt);
  if (!loose.on || loose.still) return 0;
  const { at, speed } = loose;
  const fast = Math.hypot(speed.x, speed.z);
  if (fast > 8) speed.set((speed.x * 8) / fast, speed.y, (speed.z * 8) / fast);
  let knock = 0;
  const x = at.x + speed.x * dt, z = at.z + speed.z * dt;
  Object.assign(probe, { x, z });
  land.pushOut(probe, TUB, true);
  hay.block(probe, at.y - middle(loose.roll), TUB);
  const px = probe.x - x, pz = probe.z - z, out = Math.hypot(px, pz);
  if (out > 1e-6) {
    const into = (speed.x * px + speed.z * pz) / out;
    if (into < 0) {
      speed.x -= (1.35 * into * px) / out;
      speed.z -= (1.35 * into * pz) / out;
      knock = -into;
    }
  }
  if (land.allowed(probe.x, probe.z) && !land.inBarn(probe.x, probe.z, TUB)) {
    at.x = probe.x;
    at.z = probe.z;
  } else {
    // The barn, or the farm's edge.
    knock = Math.max(knock, Math.hypot(speed.x, speed.z));
    speed.x *= -0.35;
    speed.z *= -0.35;
  }

  const e = 0.35;
  const ground = land.height(at.x, at.z) || 0;
  const gx = (land.height(at.x + e, at.z) - land.height(at.x - e, at.z)) / (2 * e) || 0;
  const gz = (land.height(at.x, at.z + e) - land.height(at.x, at.z - e)) / (2 * e) || 0;
  speed.y -= GRAVITY * dt;
  at.y += speed.y * dt;
  tank.yaw += loose.spin * dt;
  // Sideways to its long side it tumbles, if it is quick enough. Slower, it drops onto its nearest side.
  const across = speed.x * Math.cos(tank.yaw) - speed.z * Math.sin(tank.yaw);
  const side = Math.round(loose.roll / (Math.PI / 2)) * (Math.PI / 2);
  if (Math.abs(across) > 2) loose.rolling += (-across / 0.6 - loose.rolling) * (1 - Math.exp(-dt * 8));
  else loose.rolling += ((side - loose.roll) * 70 - loose.rolling * 11) * dt;
  loose.roll += loose.rolling * dt;
  const floor = ground + middle(loose.roll);
  if (at.y <= floor) {
    if (speed.y < -1.5) knock = Math.max(knock, -speed.y * 0.6);
    at.y = floor;
    speed.y = Math.max(0, speed.y < -1.5 ? -speed.y * 0.25 : 0);
    // Snow drags on it, hills pull at it.
    const now = Math.hypot(speed.x, speed.z);
    const slow = now > 0 ? Math.max(0, 1 - (dt * (1.6 + now * 0.7)) / now) : 0;
    speed.x = speed.x * slow - gx * GRAVITY * 0.35 * dt;
    speed.z = speed.z * slow - gz * GRAVITY * 0.35 * dt;
    loose.spin *= Math.exp(-dt * 2.6);
    const left = Math.hypot(speed.x, speed.z);
    if (left < 0.12 && Math.abs(loose.rolling) < 0.1 && Math.abs(side - loose.roll) < 0.02 && Math.abs(loose.spin) < 0.1) loose.still = true;
  }
  lies.slerp(flat.setFromUnitVectors(UP, normal.set(-gx, 1, -gz).normalize()), 1 - Math.exp(-dt * 10));
  tank.tank
    .makeRotationFromQuaternion(flat.copy(lies).multiply(turn.setFromAxisAngle(UP, tank.yaw)).multiply(spun.setFromAxisAngle(ALONG, loose.roll)))
    .setPosition(at)
    .multiply(back.makeTranslation(-STANDS.x, -TALL / 2, -STANDS.z));
  tank.at.set(at.x, 0, at.z);
  return knock;
}
const spun = new Quaternion();
