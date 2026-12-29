import { PerspectiveCamera, Vector3 } from "three";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { field, scene } from "./farm";

const FRAME = 1 / 60;
let clock = 0;
beforeEach(() => void vi.spyOn(performance, "now").mockImplementation(() => clock));
afterEach(() => void (vi.restoreAllMocks(), vi.resetModules()));

/** The camera, riding along behind him as he gallops by the martin house. */
async function rides(touch: boolean) {
  vi.resetModules();
  vi.doMock("../../src/device", () => ({ device: { cores: 8, touch }, handheld: () => touch, savesData: () => false }));
  const { makeFarmland } = await import("../../src/explore");
  const { makeRideCamera } = await import("../../src/world/rideCamera");
  const { MARTINS } = await import("../../src/privy");
  const land = makeFarmland(field(), scene), cos = Math.cos(MARTINS.turn), sin = Math.sin(MARTINS.turn);
  /** In the house, or so close to it that its walls are cut open. Its size is from Martins.tsx. */
  const inside = ({ x, y, z }: Vector3) => {
    const dx = x - MARTINS.x, dz = z - MARTINS.z, u = Math.abs(dx * cos - dz * sin), v = Math.abs(dx * sin + dz * cos), room = 0.15;
    const floors = [0.6, 0.46, 3.45, 4.3], eaves = [0.7, 0.62, 4.25, 4.34], ridge = [0.7, 0.3, 4.3, 4.81];
    return [floors, eaves, ridge].some(([long, wide, low, top]) => u < long + room && v < wide + room && y > low - room && y < top + room);
  };
  return (way: number, beside: number, aspect: number, { visit = false, high = 0, calm = false } = {}) => {
    const cam = new PerspectiveCamera(45, aspect), target = new Vector3(), pace = 5;
    const him = { at: new Vector3(), yaw: way, full: 1 }, me = { effort: 1, spin: 0 };
    const rig = makeRideCamera({ him, me, ground: { get: () => land }, barn: {}, atRope: () => false } as never);
    const controls = { target, object: cam, update: () => (cam.position.sub(target).clampLength(0.4, 13).add(target), cam.lookAt(target)), getPolarAngle: () => 1 } as never;
    let bad = 0, most = 0, nearest = Infinity;
    const was = new Vector3();
    for (let i = 0; i < 6 / FRAME; i++) {
      const along = (i * FRAME - 2) * pace;
      him.at.set(MARTINS.x + Math.sin(way) * along + Math.cos(way) * beside, 0, MARTINS.z + Math.cos(way) * along - Math.sin(way) * beside);
      clock += FRAME * 1000;
      if (high > 0 && i === 6) {
        rig.grab(); // you bring the view up to this height behind him, and keep hold of it
        const far = cam.position.distanceTo(target), flat = Math.sqrt(Math.max(0, far ** 2 - (high - target.y) ** 2));
        cam.position.set(target.x - Math.sin(way) * flat, high, target.z - Math.cos(way) * flat);
      }
      rig.step(cam, controls, { dt: FRAME, aspect, calm, explore: !visit, visit, looking: false });
      if (inside(cam.position)) bad++;
      const off = Math.hypot(cam.position.x - MARTINS.x, cam.position.z - MARTINS.z);
      nearest = Math.min(nearest, off);
      if (off < 4) most = Math.max(most, was.distanceTo(cam.position));
      was.copy(cam.position);
    }
    return { bad, most, nearest };
  };
}

const ways = Array.from({ length: 16 }, (_, k) => (k / 16) * Math.PI * 2), sides = [-1.2, -0.6, -0.2, 0, 0.2, 0.6, 1.2];

it.each([["a phone held upright", true, 0.46], ["a phone on its side", true, 2.1], ["a computer", false, 1.78]])("rides round the martin house, never through it: %s", async (_, touch, aspect) => {
  const ride = await rides(touch), through: string[] = [];
  let jump = 0, nearest = Infinity;
  for (const way of ways) for (const beside of sides) for (const high of [0, 3.4, 4.1, 4.8]) {
    const got = ride(way, beside, aspect, { high });
    if (got.bad) through.push(`${way.toFixed(2)} ${beside} ${high}: ${got.bad} frames`);
    if (!high) jump = Math.max(jump, got.most);
    nearest = Math.min(nearest, got.nearest);
  }
  expect(nearest).toBeLessThan(1.4); // it did come by
  expect(through).toEqual([]);
  expect(jump).toBeLessThan(0.3); // and it slides: no jump from one side to the other
});

it("stays out of it with reduced motion, and beside him in Meet Naji", async () => {
  const ride = await rides(false);
  for (const way of ways) for (const beside of sides) for (const high of [0, 4.1]) {
    expect(ride(way, beside, 1.78, { high, calm: true }).bad).toBe(0);
    expect(ride(way, beside, 1.78, { high, visit: true }).bad).toBe(0);
  }
});
