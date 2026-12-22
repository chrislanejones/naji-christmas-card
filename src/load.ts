// What is left on the little trailer: two bales, side by side up front. Trailer.tsx draws them and hay.ts knocks them about.
import { Euler, Matrix4, Quaternion, Vector3 } from "three";
import type { TrailerSpot } from "./scene";

/** Across the trailer and along it (toward the ramp), and how crooked each lies. */
export const LOAD = [{ x: -0.335, z: -0.43, turn: 0.03 }, { x: 0.34, z: -0.43, turn: -0.05 }];
/** Half a bale: across, up and along. */
export const HALF = new Vector3(0.31, 0.28, 0.575);

/** How the trailer leans with its hill. */
export const leaning = (spot: TrailerSpot) => new Euler(-Math.atan(spot.lean[0]), spot.turn, Math.atan(spot.lean[1]), "YXZ");

/** Each bale's middle, and its narrow, up and long ways, in the world. */
export function loaded(spot: TrailerSpot) {
  const turn = new Quaternion().setFromEuler(leaning(spot)), stands = new Matrix4().compose(new Vector3().fromArray(spot.at), turn, new Vector3(1, 1, 1));
  return LOAD.map(({ x, z, turn: own }) => {
    const c = Math.cos(own), s = Math.sin(own);
    return {
      at: new Vector3(x, spot.deck + HALF.y, z).applyMatrix4(stands),
      ways: [new Vector3(c, 0, -s), new Vector3(0, 1, 0), new Vector3(s, 0, c)].map((w) => w.applyQuaternion(turn)),
      half: HALF.clone(),
    };
  });
}
