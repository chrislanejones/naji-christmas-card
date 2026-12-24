import { describe, expect, it } from "vitest";
import { makeGame } from "../../src/tvGame";

/** Plays one race with this car, drawing all of it. */
function race(car: 0 | 1) {
  const game = makeGame(), pen = { fillStyle: "", fillRect: (...n: number[]) => expect(n.every(Number.isFinite)).toBe(true) };
  const places: number[] = [];
  for (let t = 0; t < 60 && game.now.part !== "end"; t += 1 / 15) {
    game.step(1 / 15, car ? 1 : -1);
    game.draw(pen);
    if (game.now.part === "race") places.push(game.place());
  }
  game.draw(pen);
  return { game, places };
}

describe("the game on the barn's TV", () => {
  it("goes from its title to picking, racing and who won, and round again", () => {
    const game = makeGame(), parts: string[] = [game.now.part];
    for (let t = 0; t < 44; t += 0.1) {
      game.step(0.1, 0);
      if (game.now.part !== parts.at(-1)) parts.push(game.now.part);
    }
    expect(parts).toEqual(["title", "pick", "race", "end", "pick"]);
    expect(game.now.car).toBe(1); // the other car's turn
  });

  it("starts with a tap, and a tap on a car picks it first", () => {
    const game = makeGame();
    game.step(0.5, 0);
    game.press(0);
    expect(game.now.part).toBe("pick");
    game.step(0.5, 0);
    game.press(1);
    expect([game.now.part, game.now.car]).toEqual(["pick", 1]);
    game.press(1);
    expect(game.now.part).toBe("race");
  });

  it("lets the small car win", () => {
    const { game, places } = race(0);
    expect(game.now.car).toBe(0);
    expect([places[0], places.at(-1)]).toEqual([4, 1]);
  });

  it("stops the big car for hay, and the donkeys go by", () => {
    const { places } = race(1);
    expect(Math.min(...places)).toBe(1);
    expect(places.at(-1)).toBe(4);
  });
});
