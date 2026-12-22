// What the hens and the wheelbarrow cost, so it can't creep back up. Everyone gets these, close by and far off.
import { BufferGeometry } from "three";
import { expect, it } from "vitest";
import { barrowShape, shovelShape } from "../../src/Barrow";
import { henShape } from "../../src/Hens";
import { HENS } from "../../src/flock";
import { LUMPS } from "../../src/muck";

const triangles = (shape: BufferGeometry) => (shape.index ?? shape.getAttribute("position")).count / 3;

it("draws all five hens with 5,000 triangles at most", () => {
  expect(triangles(henShape()) * HENS).toBeLessThanOrEqual(5000);
});

it("draws the wheelbarrow, its heap and its shovel with 3,000 at most", () => {
  expect(triangles(barrowShape()) + triangles(shovelShape()) + LUMPS * 2).toBeLessThanOrEqual(3000);
});

it("leaves no hole or bad number in them", () => {
  for (const shape of [henShape(), barrowShape(), shovelShape()])
    for (const name of ["position", "normal", "color"]) expect([...shape.getAttribute(name).array].every(Number.isFinite)).toBe(true);
});
