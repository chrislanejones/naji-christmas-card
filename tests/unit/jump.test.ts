import { Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { makeFarmland, RAIL } from "../../src/explore";
import type { Drive, Riding } from "../../src/Naji";
import { makeRoad } from "../../src/scene";
import { makeHop } from "../../src/world/hop";
import { field, scene } from "./farm";

const [x, high, z] = scene.spots.jump as number[];
const land = makeFarmland(field(), { ...scene, trailer: undefined });

describe("the striped rail", () => {
  /** Rides him from here, straight at it, until he has landed. Null if he never takes off. */
  const ride = (from: number[], facing: number) => {
    const him = { at: new Vector3(from[0], 0, from[1]), yaw: facing, lean: 0, strides: 0, full: 0 } as Drive;
    const me: Riding = { effort: 1, facing, lean: 0, spin: 0, rate: 0 };
    const hop = makeHop({ scene, him, me, seat: (y: number) => void (him.at.y = y) } as Parameters<typeof makeHop>[0]);
    let over = NaN, aside = NaN;
    for (let i = 0; i < 120; i++) {
      const was = him.at.z;
      if (!hop.step(land, 1 / 60)) return i ? { over, aside, z: him.at.z, y: him.at.y } : null;
      if ((was - z) * (him.at.z - z) <= 0) [over, aside] = [him.at.y, Math.abs(him.at.x - x)];
    }
    return null;
  };

  it("is hopped from both sides, well over it and clear of the X's", () => {
    for (const [dx, side, turn] of [[0, -1, 0], [0.9, -1, -0.2], [-0.9, -1, 0.3], [0, 1, 0], [0.9, 1, 0.3], [-0.9, 1, -0.2]]) {
      const jump = ride([x + dx, z + side * 1.8], side < 0 ? turn : Math.PI + turn);
      expect(jump).not.toBeNull();
      expect(jump!.over).toBeGreaterThan(high + 0.2);
      expect(jump!.aside).toBeLessThan(RAIL - 0.35);
      expect((jump!.z - z) * side).toBeLessThan(-1);
      expect(jump!.y).toBeCloseTo(0, 2);
    }
  });

  it("is left alone when he goes by", () => {
    expect(ride([x + 3, z - 1.8], 0)).toBeNull();
    expect(ride([x, z - 1.8], Math.PI / 2)).toBeNull();
  });

  it("is where his run hops, high enough, between the X's", () => {
    const road = makeRoad(scene), at = new Vector3(), was = new Vector3();
    for (const top of road.hops) for (let m = top - 2; m < top + 2; m += 0.02) {
      road.at(m, at);
      road.at(m - 0.02, was);
      if ((was.z - z) * (at.z - z) > 0) continue;
      expect(at.y).toBeGreaterThan(high + 0.1);
      expect(Math.abs(at.x - x)).toBeLessThan(RAIL - 0.3);
    }
  });
});
