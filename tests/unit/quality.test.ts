import { describe, expect, it } from "vitest";
import { firstSharpness, levelOf } from "../../src/quality";
import { makeSteady } from "../../src/steady";

describe("the first guess at how sharp to draw", () => {
  it("goes by cores and memory, and asks more of a phone", () => {
    expect(firstSharpness({ cores: 8, memory: 8, touch: true })).toBe(2);
    expect(firstSharpness({ cores: 4, memory: 8, touch: false })).toBe(2);
    expect(firstSharpness({ cores: 4, memory: 8, touch: true })).toBe(1.5);
    expect(firstSharpness({ cores: 2, memory: 2, touch: true })).toBe(1);
  });

  it("manages where the browser won't say how much memory there is", () => {
    expect(firstSharpness({ cores: 8, memory: undefined, touch: false })).toBe(2);
  });
});

it("gives everyone everything unless the link says otherwise", () => {
  expect([null, "fast", "nonsense", "medium", "slow", "0"].map(levelOf)).toEqual([2, 2, 2, 1, 0, 0]);
});

describe("easing off when frames get slow", () => {
  const make = () => makeSteady({ sharp: 2, most: 2, cuts: 2 });
  const run = (steady: ReturnType<typeof make>, fps: number, seconds: number) => {
    let changes = 0;
    for (let i = 0; i < fps * seconds; i++) changes += Number(steady.frame(1 / fps));
    return changes;
  };

  it("leaves a smooth card alone, and one that is good enough", () => {
    for (const fps of [60, 45]) {
      const steady = make();
      expect(run(steady, fps, 60)).toBe(0);
      expect(steady.now).toEqual({ sharp: 2, cut: 0 });
    }
  });

  it("draws less sharp at 35, and leaves things out below 30", () => {
    const slow = make(), slower = make(), crawling = make();
    run(slow, 35, 3.5);
    run(slower, 25, 3.5);
    run(crawling, 15, 3.5);
    expect(slow.now).toEqual({ sharp: 1.75, cut: 0 });
    expect(slower.now).toEqual({ sharp: 1.5, cut: 1 });
    expect(crawling.now.cut).toBe(2);
  });

  it("brings things back one at a time after a smooth while, extras first", () => {
    const steady = make();
    run(steady, 25, 3.5);
    run(steady, 60, 16);
    expect(steady.now).toEqual({ sharp: 1.5, cut: 0 });
    run(steady, 60, 60);
    expect(steady.now).toEqual({ sharp: 2, cut: 0 });
  });

  it("does not count a pause or one long gap", () => {
    const steady = make();
    run(steady, 60, 2);
    steady.frame(3);
    steady.pause();
    expect(run(steady, 60, 10)).toBe(0);
  });
});
