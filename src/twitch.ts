// His bored twitch: his head goes once round like a joystick (back left, straight back almost to the saddle, back
// right, and forward), quick and a little nervous. This is not the side-to-side weaving of a horse left behind.
// At random, never within three minutes of the last time, and only while he stands still.
import { Euler, Quaternion, Vector3, type Object3D } from "three";

const LEAST = 185; // seconds between two of them, at least
const MORE = 200; // and up to this much more
const REST = new Vector3(0, 0.877, 0.481); // the way his neck points as he stands: up and forward

export function makeTwitch() {
  const some = (a: number, b: number) => a + Math.random() * (b - a);
  let wait = LEAST + some(0, MORE);
  let still = 0; // seconds he has stood
  let turn = 0; // how far round, in circles
  let turns = 0; // how many to do (0: not now)
  let way = 1; // left first, or right first
  let full = 0; // how much of it shows
  const to = new Vector3(), body = new Quaternion(), swing = new Quaternion(), parent = new Quaternion(), e = new Euler();
  /** Turns a joint by `by`, given as seen from his body. */
  const twist = (joint: Object3D, by: Quaternion) => {
    joint.parent!.updateWorldMatrix(true, false);
    joint.parent!.getWorldQuaternion(parent);
    const inBody = parent.premultiply(body.invert()); // his body to the joint's parent
    body.invert();
    joint.quaternion.premultiply(inBody.clone().invert().multiply(by).multiply(inBody));
  };
  return {
    /** For tests: start now. `at` holds him at one point of the circle. */
    go(count = 1, at?: number) {
      turns = count;
      turn = at ?? 0;
      way = 1;
      if (at !== undefined) full = 1;
    },
    get turn() {
      return turns ? turn : -1;
    },
    get wait() {
      return wait;
    },
    /** After the stand has posed him. Returns whether it moved anything. */
    step(dt: number, standing: boolean, neck: Object3D, head: Object3D, facing: number) {
      wait -= dt;
      still = standing ? still + dt : 0;
      if (!turns && wait <= 0 && still > 2.5) {
        turns = 1;
        turn = 0;
        way = Math.random() < 0.5 ? -1 : 1;
      }
      if (turns) {
        // Not even: slow through the front, quick over the back.
        turn += (dt / 1.45) * (1 - 0.35 * Math.cos(turn * Math.PI * 2)) * (1 + 0.12 * Math.sin(turn * 2.3));
        if (turn >= turns || !standing) {
          turns = 0;
          wait = LEAST + some(0, MORE);
        }
      }
      // In over the first of it, out over the last. If he is asked to go, he stops at once.
      const want = turns ? Math.min(1, turn * 5, (turns - turn) * 5) : 0;
      full += Math.max(-dt * 5, Math.min(dt * 5, want - full));
      if (full < 0.001) return false;
      const round = turn * Math.PI * 2;
      const side = Math.sin(round) * way * full;
      const back = (0.5 - 0.5 * Math.cos(round)) * full;
      body.setFromAxisAngle(to.set(0, 1, 0), facing);
      to.set(0.62 * side, REST.y, REST.z + 0.1 * full - 1.25 * back).normalize();
      twist(neck, swing.setFromUnitVectors(REST, to));
      // His nose leads: out to the side and round toward his flank, up as it goes over the back.
      twist(head, swing.setFromEuler(e.set(-0.25 * back, 0.75 * side, -0.25 * side, "YXZ")));
      return true;
    },
  };
}
