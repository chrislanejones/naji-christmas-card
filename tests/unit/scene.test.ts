import { Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { makeFarmland } from "../../src/explore";
import { readScene } from "../../src/readScene";
import { makeRoad, makeRun } from "../../src/scene";
import { TIME } from "../../src/show";
import { field, scene, sceneText } from "./farm";

const change = (how: (data: Record<string, never>) => void) => {
  const data = JSON.parse(sceneText);
  how(data);
  return JSON.stringify(data);
};

describe("scene.json", () => {
  it("is good as it ships", () => expect(readScene(sceneText).fps).toBeGreaterThan(0));

  it("does without the trailer and the icicles", () => {
    expect(() => readScene(change((d) => { delete d.trailer; delete d.icicles; }))).not.toThrow();
  });

  it("says what is missing or wrong", () => {
    expect(() => readScene(change((d) => { delete d.road; }))).toThrow(/road\.length, road\.points/);
    expect(() => readScene(change((d) => { (d.spots as Record<string, unknown>).barn = [1, null, 2]; }))).toThrow(/spots\.barn$/);
    expect(() => readScene("{}")).toThrow(/scene\.json/);
    expect(() => readScene("null")).toThrow(/scene\.json/);
  });
});

describe("his run", () => {
  const road = makeRoad(scene), run = makeRun(scene, road);

  it("only ever goes forward, and stops at the end of the road", () => {
    let last = -1;
    for (let t = 0; t < run.stops + 5; t += 0.05) {
      const { meters } = run.at(t);
      expect(meters).toBeGreaterThanOrEqual(last);
      last = meters;
    }
    expect(last).toBeCloseTo(road.length, 1);
    expect(run.at(TIME.run)).toMatchObject({ meters: 0 });
  });

  it("gets to a place when it says it will", () => {
    for (const meters of [20, 80, 150]) expect(run.at(run.when(meters)).meters).toBeCloseTo(meters, 1);
  });

  it("has no gaps where the laps join", () => {
    const here = new Vector3(), next = new Vector3();
    for (let m = 0; m < road.length - 0.1; m += 0.1) expect(road.at(m, here).distanceTo(road.at(m + 0.1, next))).toBeLessThan(0.2);
  });
});

describe("the ground", () => {
  const far = { ...scene, trailer: undefined };

  it("is as high as the hill, between its corners too, and nowhere past its edge", () => {
    const land = makeFarmland(field((x, z) => 0.1 * x + 0.05 * z), far);
    for (const [x, z] of [[0, 0], [7.13, -11.4], [-20.01, 3.3]]) expect(land.height(x, z)).toBeCloseTo(0.1 * x + 0.05 * z, 3);
    expect(land.height(45, 0)).toBeNaN();
    expect(land.allowed(29.9, 0)).toBe(false);
  });

  it("pushes him out of a tree", () => {
    const land = makeFarmland(field(), far);
    land.putDown(20, 20, 1);
    const spot = { x: 20.4, z: 20 };
    expect(land.pushOut(spot, 0.45)).toBe("solid");
    expect(Math.hypot(spot.x - 20, spot.z - 20)).toBeGreaterThanOrEqual(1.44);
    expect(land.pushOut(spot, 0.44)).toBe(false);
  });

  it("knows the inside of the barn", () => {
    const land = makeFarmland(field(), far), [x, , z] = scene.spots.barn as number[];
    expect(land.inBarn(x, z)).toBe(true);
    expect(land.inBarn(x + 15, z)).toBe(false);
  });
});
