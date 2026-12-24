// The TV in the barn. Naji stops before it, the camera goes to the screen (world/rideCamera.ts), and the game takes over
// (page/Arcade.tsx).
export const watch = {
  /** Where the TV is: its middle on the floor, which way it faces, and how high the middle of its glass is. Null while there is none. */
  tv: null as { x: number; z: number; way: number; high: number } | null,
  /** You have just left the game: not again until he has turned away or gone. */
  done: false,
};

const NEAR = 2.6; // meters
/** He stands before the TV and faces it. */
export function atTv(him: { at: { x: number; z: number }; yaw: number }) {
  const { tv } = watch;
  if (!tv) return false;
  const dx = him.at.x - tv.x, dz = him.at.z - tv.z, far = Math.hypot(dx, dz);
  return far < NEAR && dx * Math.sin(tv.way) + dz * Math.cos(tv.way) > 0.3 && -(dx * Math.sin(him.yaw) + dz * Math.cos(him.yaw)) > far * 0.5;
}
