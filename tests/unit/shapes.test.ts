// What the hens and the wheelbarrow cost, so it can't creep back up. Everyone gets these, close by and far off.
import { Box3, type BufferAttribute, type BufferGeometry } from "three";
import { expect, it } from "vitest";
import { barrowShape, shovelShape } from "../../src/Barrow";
import { henShape } from "../../src/Hens";
import { HENS } from "../../src/flock";
import { neighbors } from "../../src/house";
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

it("has a plain copy of the neighbors for a third of the triangles, and the same size", () => {
  const [full, plain] = [false, true].map((plain) => neighbors(0, plain));
  expect(triangles(plain)).toBeLessThan(triangles(full) / 3);
  const [a, b] = [full, plain].map((shape) => new Box3().setFromBufferAttribute(shape.getAttribute("position") as BufferAttribute));
  expect(a.min.distanceTo(b.min)).toBeLessThan(1);
  expect(a.max.distanceTo(b.max)).toBeLessThan(1);
});
