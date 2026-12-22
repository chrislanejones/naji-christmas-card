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

  /** The same few frames over and over. Returns each change as "sharp/cut". */
  const repeat = (steady: ReturnType<typeof make>, cycle: number[], seconds: number) => {
    const changes: string[] = [];
    for (let i = 0, t = 0; t < seconds; i++) {
      t += cycle[i % cycle.length];
      if (steady.frame(cycle[i % cycle.length])) changes.push(`${steady.now.sharp}/${steady.now.cut}`);
    }
    return changes;
  };
  const smooth = (n: number) => Array<number>(n).fill(1 / 60);

  it("leaves 120 a second alone, and one half-second hitch", () => {
    expect(repeat(make(), [1 / 120], 30)).toEqual([]);
    const steady = make();
    repeat(steady, smooth(1), 10);
    steady.frame(0.5);
    expect(repeat(steady, smooth(1), 60)).toEqual([]);
  });

  for (const [name, cycle] of [["120 ms", [...smooth(53), 0.12]], ["500 ms", [...smooth(30), 0.5]]] satisfies [string, number[]][])
    it(`tries once when a ${name} gap keeps coming, and takes it back when that doesn't help`, () => {
      const steady = make();
      expect(repeat(steady, cycle, 30)).toEqual(["2/1", "2/0"]);
      expect(repeat(steady, cycle, 240).length).toBeLessThanOrEqual(6); // it waits longer each time
      expect(steady.now).toEqual({ sharp: 2, cut: 0 });
    });

  it("keeps what it left out when that did help, and brings it back later", () => {
    const steady = make();
    expect(repeat(steady, [...smooth(53), 0.12], 7)).toEqual(["2/1"]);
    expect(repeat(steady, smooth(1), 10)).toEqual([]);
    expect(repeat(steady, smooth(1), 10)).toEqual(["2/0"]);
  });

  it("takes a step away again at once if it was too much, and waits longer with it", () => {
    const told: string[] = [];
    const steady = makeSteady({ sharp: 2, most: 2, cuts: 2, tell: ({ why }) => told.push(why) });
    repeat(steady, [1 / 25], 3.5);
    repeat(steady, smooth(1), 13.5);
    expect(steady.now).toEqual({ sharp: 1.5, cut: 0 });
    repeat(steady, [1 / 33], 3.5);
    expect(steady.now).toEqual({ sharp: 1.5, cut: 1 });
    expect(repeat(steady, smooth(1), 20)).toEqual([]);
    expect(told).toEqual(["slow", "smooth again", "too soon"]);
  });

  it("comes back from 18 a second in steps", () => {
    const steady = make();
    repeat(steady, [1 / 18], 15);
    expect(steady.now).toEqual({ sharp: 1, cut: 2 });
    expect(repeat(steady, smooth(1), 150)).toEqual(["1/1", "1/0", "1.25/0", "1.5/0", "1.75/0", "2/0"]);
  });

  it("finds out that a phone holds itself to 30, and stays at full detail when it stops", () => {
    const steady = make();
    repeat(steady, [1 / 30], 60);
    expect(steady.now).toEqual({ sharp: 2, cut: 0 });
    expect(repeat(steady, [1 / 30], 60)).toEqual([]);
    expect(repeat(steady, smooth(1), 60)).toEqual([]);
  });

  it("keeps what it chose through a pause, and forgets the gap", () => {
    const steady = make();
    repeat(steady, [1 / 25], 3.5);
    const { sharp, cut } = steady.now;
    for (let i = 0; i < 5; i++) {
      steady.pause();
      steady.frame(30);
      repeat(steady, smooth(1), 1);
    }
    expect(steady.now).toEqual({ sharp, cut });
  });

  it("gives up only after ten seconds with nothing left to leave out", () => {
    const steady = make();
    repeat(steady, [1 / 10], 9);
    expect(steady.hopeless()).toBe(false);
    repeat(steady, [1 / 10], 12);
    expect(steady.hopeless()).toBe(true);
    const slow = make();
    repeat(slow, [1 / 18], 60);
    expect(slow.hopeless()).toBe(false);
  });

  it("does not count a pause or one long gap", () => {
    const steady = make();
    run(steady, 60, 2);
    steady.frame(3);
    steady.pause();
    expect(run(steady, 60, 10)).toBe(0);
  });
});
