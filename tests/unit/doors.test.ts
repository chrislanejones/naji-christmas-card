import { expect, test } from "vitest";
import { buildDoor, SLIDE } from "../../src/barn";
import { makeDoors, type Near } from "../../src/doors";
import { TIME } from "../../src/show";

const away: Near = { him: 12, eye: 14, ball: Infinity, inside: false };
const wait = (doors: ReturnType<typeof makeDoors>, near: Near | null, calm = false) => {
  let open = 0;
  for (let i = 0; i < 60; i++) open = doors.step(30, 1 / 60, near, calm);
  return open;
};

test("in the show the barn doors open before he sets off", () => {
  const doors = makeDoors();
  expect(doors.step(0, 0, null, false)).toBe(0);
  expect(doors.step(TIME.doorsOpen, 0, null, false)).toBe(1);
});

test("riding, they shut when he has gone and open for him, the camera and the ball", () => {
  const doors = makeDoors();
  expect(wait(doors, away)).toBe(0);
  for (const near of [{ him: 5 }, { eye: 2 }, { ball: 1 }, { inside: true }]) {
    expect(wait(doors, { ...away, ...near })).toBe(1);
    expect(wait(doors, away)).toBe(0);
  }
  expect(wait(doors, null)).toBe(1);
});

test("with less motion they stand open", () => expect(wait(makeDoors(), away, true)).toBe(1));

test("open they are clear of the doorway, and shut they cover it without touching", () => {
  for (const side of [1, -1] as const) {
    const { position, index } = buildDoor(side), across = [...position].filter((_, i) => i % 3 === 2).map((z) => z * side);
    expect(Math.min(...across)).toBeGreaterThan(1.32);
    expect(Math.min(...across) - SLIDE).toBeGreaterThan(0);
    expect(Math.max(...across) - SLIDE).toBeGreaterThan(1.182);
    expect(index.length / 3).toBeLessThan(200);
  }
});
