import { describe, expect, it } from "vitest";
import { makeGame } from "../../src/tvGame";

type Game = ReturnType<typeof makeGame>;
/** The same chances every time, for each `seed`. */
const dice = (seed: number) => () => {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
};

/** Steers like a person: looks at the road `eyes` times a second, goes for the emptiest lane, and lifts the thumb when about there. */
function driver(eyes: number, sees: number) {
  let wait = 0, steer = 0;
  return (game: Game, dt: number) => {
    if ((wait -= dt) > 0) return steer;
    wait = 1 / eyes;
    const { things, donkeys, bend } = game.road(), { gone, x } = game.now;
    const worth = (lane: number) => {
      let sum = -Math.abs(lane - x) * 0.6 - Math.abs(lane) * 0.3;
      for (const it of things) if (it.z > gone && it.z < gone + sees && Math.abs(it.x - lane) < 0.5) sum += it.kind === "carrot" ? 2 : it.kind === "hay" ? -5 : -2;
      for (const d of donkeys) if (d.z > gone - 0.8 && d.z < gone + 4 && Math.abs(d.x - lane) < 0.55) sum -= 3;
      return sum;
    };
    const lane = [-0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75].reduce((a, b) => (worth(b) > worth(a) ? b : a));
    const off = lane - x + bend * 0.18;
    return (steer = Math.abs(off) < 0.09 ? 0 : Math.sign(off));
  };
}

function race(car: 0 | 1, round: number, seed: number, steer: (game: Game, dt: number) => number) {
  const game = makeGame(dice(seed)), dt = 1 / 30;
  Object.assign(game.now, { part: "pick", t: 1, car, race: round });
  game.press();
  let t = 0;
  for (; t < 150 && game.now.part === "race"; t += dt) game.step(dt, steer(game, dt));
  expect(game.now.part).toBe("end");
  return { place: game.now.place, t, game };
}
const wins = (car: 0 | 1, round: number, make: () => (game: Game, dt: number) => number) =>
  Array.from({ length: 60 }, (_, i) => race(car, round, i + 1, make())).filter(({ place }) => place === 1).length / 60;

describe("the game on the barn's TV", () => {
  it("waits for you: start, pick a car, and go", () => {
    const game = makeGame(dice(1));
    for (let i = 0; i < 100; i++) game.step(0.1, 0);
    expect(game.now.part).toBe("title");
    game.press(0);
    expect(game.now.part).toBe("pick");
    game.step(0.5, 0);
    game.press(1); // a tap on the other car picks it first
    expect([game.now.part, game.now.car]).toEqual(["pick", 1]);
    game.step(0.1, -1);
    expect(game.now.car).toBe(0);
    game.step(0.3, 0);
    game.press(0);
    expect(game.now.part).toBe("race");
  });

  it("is lost by whoever doesn't steer", () => {
    for (const car of [0, 1] as const) for (const round of [0, 1, 2]) expect(wins(car, round, () => () => 0)).toBe(0);
  });

  it("can be won with both cars, and gets harder", () => {
    for (const car of [0, 1] as const) {
      const [first, second, third] = [0, 1, 2].map((round) => wins(car, round, () => driver(6, 9)));
      expect(first).toBeGreaterThan(0.6);
      expect(second).toBeLessThan(first);
      expect(third).toBeLessThan(0.7);
      expect(third).toBeGreaterThan(0.1);
    }
  });

  it("goes on only after first place, and the third win is the cup", () => {
    const { game } = race(0, 0, 1, () => 0);
    expect(game.heard).toContain("lost");
    game.step(1.1, 0);
    game.press();
    expect([game.now.part, game.now.race]).toEqual(["pick", 0]);
    for (const next of [1, 2, 0]) {
      Object.assign(game.now, { part: "end", t: 2, place: 1 });
      game.press();
      expect(game.now.race).toBe(next);
    }
  });

  it("draws every moment of a race", () => {
    const pen = { fillStyle: "", fillRect: (...n: number[]) => { if (!n.every(Number.isFinite)) throw new Error("not a number"); } };
    const drive = driver(5, 8), { game } = race(1, 2, 4, (it, dt) => {
      it.draw(pen);
      return drive(it, dt);
    });
    game.draw(pen);
  });
});
