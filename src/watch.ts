// The TV in the barn. Naji stops before it, the camera goes to the screen (world/rideCamera.ts), and the game takes over
// (page/Arcade.tsx).
export const watch = {
  /** Where the TV is: its middle on the floor, which way it faces, and how high the middle of its glass is. Null while there is none. */
  tv: null as { x: number; z: number; way: number; high: number } | null,
  /** You have just left the game: not again until he has turned away or gone. */
  done: false,
  /** The light on the floor where he should stand: how close he is to it, 0 to 1, and how much of the wait there is over, 0 to 1. */
  close: 0,
  stay: 0,
};

/** How long he stands there before the game starts (seconds), and how far before the TV the middle of the light is (meters). */
export const WAIT = 1.4, LIGHT = 1.95;
/** How close he is to the light: 0 from across the barn's yard, 1 on it. */
export function closeToLight(him: { at: { x: number; z: number } }) {
  const { tv } = watch;
  if (!tv) return 0;
  const far = Math.hypot(him.at.x - tv.x - Math.sin(tv.way) * LIGHT, him.at.z - tv.z - Math.cos(tv.way) * LIGHT);
  return Math.min(1, Math.max(0, (5.5 - far) / 5));
}

const NEAR = 2.6; // meters
/** He stands before the TV and faces it. */
export function atTv(him: { at: { x: number; z: number }; yaw: number }) {
  const { tv } = watch;
  if (!tv) return false;
  const dx = him.at.x - tv.x, dz = him.at.z - tv.z, far = Math.hypot(dx, dz);
  return far < NEAR && dx * Math.sin(tv.way) + dz * Math.cos(tv.way) > 0.3 && -(dx * Math.sin(him.yaw) + dz * Math.cos(him.yaw)) > far * 0.5;
}
