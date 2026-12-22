import { describe, expect, it } from "vitest";
import { backUp, steer, wheel, type Riding } from "../../src/Naji";

const FRAME = 1 / 60;
const still = (facing = 0): Riding => ({ effort: 0, facing, lean: 0, spin: 0, rate: 0 });
const north = { x: 0, z: 1 }, nowhere = { x: 0, z: 0 };
const ride = (me: Riding, seconds: number, step: (me: Riding) => { meters: number }) => {
  let meters = 0;
  for (let i = 0; i < seconds / FRAME; i++) meters += step(me).meters;
  return meters;
};

describe("riding him", () => {
  it("gets up to a gallop, and stands again when let go", () => {
    const me = still();
    expect(ride(me, 3, () => steer(me, north, FRAME))).toBeGreaterThan(8);
    expect(me.effort).toBeGreaterThan(0.95);
    ride(me, 4, () => steer(me, nowhere, FRAME));
    expect(me.effort).toBe(0);
    expect(ride(me, 1, () => steer(me, nowhere, FRAME))).toBe(0);
  });

  it("turns the short way round", () => {
    const me = still(3);
    ride(me, 0.3, () => steer(me, { x: Math.sin(-3), z: Math.cos(-3) }, FRAME)); // over the back, not all the way round the front
    expect(me.facing).toBeGreaterThan(3);
    ride(me, 3, () => steer(me, { x: Math.sin(-3), z: Math.cos(-3) }, FRAME));
    expect(me.facing).toBeCloseTo(2 * Math.PI - 3, 2);
  });

  it("goes about as far at 30 frames a second as at 120", () => {
    const far = [30, 120].map((fps) => {
      const me = still();
      let meters = 0;
      for (let i = 0; i < 4 * fps; i++) meters += steer(me, north, 1 / fps).meters;
      return meters;
    });
    expect(Math.abs(far[0] - far[1])).toBeLessThan(0.5);
  });

  it("is slower uphill", () => {
    const flat = still(), hill = still();
    ride(flat, 3, () => steer(flat, north, FRAME));
    ride(hill, 3, () => steer(hill, north, FRAME, 0.5));
    expect(hill.effort).toBeLessThan(flat.effort - 0.05);
  });

  it("backs up without turning round", () => {
    const me = still(1);
    expect(ride(me, 2, () => backUp(me, 0, FRAME))).toBeLessThan(-0.5);
    expect(me.facing).toBe(1);
  });

  it("wheels round as far as asked, and no further", () => {
    const me = still(), goal = Math.PI;
    for (let i = 0; i < 300; i++) wheel(me, 2.5, FRAME, goal - me.facing);
    expect(me.facing).toBeCloseTo(goal, 2);
  });
});
