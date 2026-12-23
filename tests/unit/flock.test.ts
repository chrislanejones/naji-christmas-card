import { describe, expect, it } from "vitest";
import { SPREAD } from "../../src/card";
import { makeFarmland } from "../../src/explore";
import { isOut, makeFlock } from "../../src/flock";
import { field, scene } from "./farm";

const far = { x: 5, z: 0, yaw: 0, pace: 0 };
/** Naji trots through the yard, toward the back, and stops there. */
function chase(free: boolean) {
  const flock = makeFlock(), land = makeFarmland(field(), scene), him = { x: -9.5, z: -5, yaw: Math.PI, pace: 3 };
  let most = 0, ducked = true;
  const was = flock.hens.map((h) => isOut(h));
  const run = (seconds: number, step: () => void) => {
    for (let t = 0; t < seconds; t += 1 / 30) {
      step();
      flock.step(1 / 30, land, him, free);
      flock.hens.forEach((h, i) => {
        if (isOut(h) !== was[i] && h.duck < 0.7) ducked = false;
        was[i] = isOut(h);
        expect(Math.abs(h.x - SPREAD.x)).toBeLessThan(SPREAD.w / 2);
        expect(h.z).toBeGreaterThan(SPREAD.z - SPREAD.h / 2);
      });
      most = Math.max(most, flock.hens.filter(isOut).length);
    }
  };
  run(8, () => {
    him.z = Math.max(-11, him.z - 0.1);
    if (him.z === -11) him.pace = 0;
  });
  const waiting = flock.hens.filter(isOut).length;
  run(60, () => Object.assign(him, far));
  return { flock, most, waiting, ducked: () => ducked };
}

describe("the hens", () => {
  it("duck under the fence when he comes, wait on the card, and come home", () => {
    let went = 0;
    for (let k = 0; k < 12; k++) {
      const { flock, most, waiting, ducked } = chase(true);
      if (most > 0 && waiting > 0) went++;
      expect(ducked()).toBe(true);
      expect(flock.hens.filter(isOut)).toHaveLength(0);
      expect(isOut(flock.hens[0])).toBe(false);
    }
    expect(went).toBeGreaterThan(8);
  });

  it("stay on the farm during the show", () => {
    expect(chase(false).most).toBe(0);
  });
});
