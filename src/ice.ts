// The broken ice in the water trough. Bump the trough and the water sloshes: the pieces and the milk
// jug slide together, and each one rocks on its own. Fast devices only (strong.ts); elsewhere the ice
// lies still. The moving is done in the shader (pop.ts) from these four numbers.
import { Matrix4, Quaternion, Vector3, Vector4 } from "three";

/** x, z: how far the water has slid. y: how hard it is rocking, 0 to 1. w: seconds, for the waves. */
export const slosh = new Vector4(0, 0, 0, 0);
const speed = { x: 0, z: 0 };
let rest = 0; // no new shove until this has run out, so leaning on it doesn't shake it

export function stillIce() {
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
  return true;
}

/** The water swings back and forth like a weight on a spring, and settles in a few seconds. */
export function stepIce(dt: number) {
  rest = Math.max(0, rest - dt);
  if (slosh.y < 0.002) return;
  slosh.w += dt;
  slosh.y *= Math.exp(-dt * 0.55);
  speed.x += (-46 * slosh.x - 1.1 * speed.x) * dt;
  speed.z += (-46 * slosh.z - 1.1 * speed.z) * dt;
  slosh.x = Math.min(0.12, Math.max(-0.12, slosh.x + speed.x * dt));
  slosh.z = Math.min(0.2, Math.max(-0.2, slosh.z + speed.z * dt));
}

// ---------------------------------------------------------------- knocked right over

/** Half the tank's width, and where it stands (spots.trough in scene.json, the same as in pop.ts). */
const HALF = 0.43;
const STANDS = new Vector3(-0.85, 0, -3.1);
const JUG = new Vector3(-0.95, 0.5, -2.82);
/** He has to be at a good gallop to knock it over, meters a second. */
export const TIPS = 4;

/** How far over the tank is, for the shader: the tank, the milk jug, and 1 once the ice has slid out. */
export const tank = { over: false, tank: new Matrix4(), jug: new Matrix4(), spilt: { value: 0 }, side: 1, at: STANDS.clone(), puddle: 0 };
let angle = 0, fall = 0, time = 0;
const slide = { x: 0, z: 0 };
const turn = new Quaternion();
const back = new Matrix4();
const pivot = new Vector3();
const ALONG = new Vector3(0, 0, 1);

export function standTank() {
  Object.assign(tank, { over: false, puddle: 0 });
  tank.at.copy(STANDS);
  tank.tank.identity();
  tank.jug.identity();
  tank.spilt.value = 0;
  angle = fall = time = 0;
}

/** Hit at a gallop from x: it goes over on its long side, away from him. True if it did. */
export function tipTank(x: number, vx: number, vz: number) {
  if (tank.over || Math.hypot(vx, vz) < TIPS) return false;
  tank.over = true;
  tank.side = Math.abs(vx) > 1 ? Math.sign(vx) : Math.sign(STANDS.x - x) || 1;
  slide.x = Math.max(-0.45, Math.min(0.45, vx * 0.08));
  slide.z = Math.max(-0.35, Math.min(0.35, vz * 0.08));
  fall = 2.2;
  // Lying down it takes up the ground beside where it stood.
  tank.at.set(STANDS.x + tank.side * (HALF + 0.32) + slide.x, 0, STANDS.z + slide.z);
  return true;
}

/** One step of going over. True on the step the water comes out. */
export function stepTank(dt: number) {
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
