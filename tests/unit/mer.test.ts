import { MathUtils, PerspectiveCamera, Vector3 } from "three";
import { expect, it } from "vitest";
import { makeDirector, type Shot } from "../../src/director";
import { makeRoad, makeRun } from "../../src/scene";
import { scene } from "./farm";

const road = makeRoad(scene), run = makeRun(scene, road), director = makeDirector(scene, road, run);
const { hill, back3 } = director.marks;
/** Where the first letters of "Merry" are written: their left end, low and high, and their right end. */
const MER = [[1.9, 0.6, -2.95], [2.1, 0.48, -2.3], [4.4, 0.92, -1.84], [4.4, 1.35, -3.2]].map((p) => new Vector3(...p));

it.each([["a computer", 1.78], ["a phone on its side", 2.1], ["a tablet", 0.77], ["a phone held upright", 0.46]])("films "Mer" and him behind it on one still picture: %s", (_, aspect) => {
  const cam = new PerspectiveCamera(40, aspect, 0.1, 500), view: Shot = { at: new Vector3(), look: new Vector3(), fov: 40 };
  const seen = (p: Vector3) => p.clone().project(cam);
  const him = new Vector3(), first = new Vector3();
  for (let t = hill + 0.01; t < back3; t += 0.05) {
    director.at(t, aspect, view);
    if (first.lengthSq() === 0) first.copy(view.at);
    expect(view.at.distanceTo(first)).toBeLessThan(1e-6);
    cam.position.copy(view.at);
    cam.fov = view.fov;
    cam.lookAt(view.look);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    for (const p of MER) {
      expect(Math.abs(seen(p).x)).toBeLessThan(0.95);
      expect(Math.abs(seen(p).y)).toBeLessThan(0.95);
    }
    // He is in the picture from 0.4 seconds in to the cut, and above the words: up the hill, behind them.
    if (t < hill + 0.4) continue;
    road.at(run.at(t).meters, him).y += 1;
    expect(Math.abs(seen(him).x)).toBeLessThan(1);
    expect(seen(him).y).toBeGreaterThan(Math.max(...MER.map((p) => seen(p).y)));
    expect(seen(him).y).toBeLessThan(0.95);
  }
  expect(MathUtils.clamp(back3 - hill, 1.5, 2)).toBe(back3 - hill);
});
