// His bored twitch: his head goes once round like a joystick (back left, straight back almost to the saddle, back
// right, and forward), quick and a little nervous, and his front feet come up in turn, each as his head is on the other side. This is not the side-to-side weaving of a horse left behind.
// At random, never within three minutes of the last time, and only while he stands still.
import { Euler, Quaternion, Vector3, type Object3D } from "three";

const LEAST = 185; // seconds between two of them, at least
const MORE = 200; // and up to this much more
const FOOT = [-0.75, 1.5, 0.5]; // how far a lifted leg folds: forward at the elbow, back at the knee, back at the fetlock
const REST = new Vector3(0, 0.877, 0.481); // the way his neck points as he stands: up and forward

/** Makes the function that turns a joint by a turn given as seen from his body, which faces `facing`. */
export function makeTwist() {
  const up = new Vector3(0, 1, 0), body = new Quaternion(), inBody = new Quaternion(), back = new Quaternion();
  return (joint: Object3D, by: Quaternion, facing: number) => {
    joint.parent!.updateWorldMatrix(true, false);
    joint.parent!.getWorldQuaternion(inBody).premultiply(body.setFromAxisAngle(up, -facing)); // his body to the joint's parent
    joint.quaternion.premultiply(inBody).premultiply(by).premultiply(back.copy(inBody).invert());
  };
}

export function makeTwitch() {
  const some = (a: number, b: number) => a + Math.random() * (b - a);
  let wait = LEAST + some(0, MORE);
  let still = 0; // seconds he has stood
  let turn = 0; // how far round, in circles
  let turns = 0; // how many to do (0: not now)
  let way = 1; // left first, or right first
  let full = 0; // how much of it shows
  let into = 0, was = NaN; // how far he looks into a turn, and which way he faced
  const stood = Array.from({ length: 6 }, () => new Quaternion()); // his front legs, before they lifted
  let folded = false;
  const to = new Vector3(), swing = new Quaternion(), e = new Euler(), turnBy = makeTwist();
  let faces = 0;
  /** Turns a joint by `by`, given as seen from his body. */
  const twist = (joint: Object3D, by: Quaternion) => turnBy(joint, by, faces);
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
    step(dt: number, standing: boolean, neck: Object3D, head: Object3D, facing: number, front: Object3D[] = []) {
      if (folded) front.forEach((joint, i) => joint.quaternion.copy(stood[i]));
      folded = false;
      // Turning, he looks where he is going: his neck first, then his nose a little more.
      const by = Number.isNaN(was) || dt < 1e-4 ? 0 : Math.atan2(Math.sin(facing - was), Math.cos(facing - was)) / dt;
      was = faces = facing;
      into += (Math.max(-1, Math.min(1, by / 2.2)) - into) * (1 - Math.exp(-dt * 5));
      if (Math.abs(into) > 0.002) {
        twist(neck, swing.setFromAxisAngle(to.set(0, 1, 0), 0.5 * into));
        twist(head, swing.setFromAxisAngle(to.set(0, 1, 0), 0.3 * into));
      }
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
      to.set(0.95 * side, REST.y - 0.12 * back, REST.z + 0.1 * full - 1.65 * back).normalize();
      twist(neck, swing.setFromUnitVectors(REST, to));
      // His nose leads: out to the side and round toward his flank, up as it goes over the back.
      twist(head, swing.setFromEuler(e.set(-0.35 * back, 0.95 * side, -0.3 * side, "YXZ")));
      if (front.length === 6) {
        front.forEach((joint, i) => stood[i].copy(joint.quaternion));
        folded = true;
        // His weight goes with his head, so the foot on the other side comes up. `front` is his left leg, then his right.
        for (const leg of [0, 1]) {
          const up = Math.max(0, (leg ? 1 : -1) * side), high = up * up * (3 - 2 * up);
          for (let k = 0; k < 3; k++) twist(front[leg * 3 + k], swing.setFromAxisAngle(to.set(1, 0, 0), FOOT[k] * high));
        }
      }
      return true;
    },
  };
}
