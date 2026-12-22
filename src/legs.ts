// His legs on a slope. A horse on a hillside does not lean out of shape: his body goes with the hill, his legs stay
// upright, the ones on the low side reach down and the ones on the high side fold. Each foot goes to the ground that
// is under it: he tips to suit all four, then the shoulder (or hip) slides a little in its muscles, as a real one does, and knee and hock bend for the rest.
import { Matrix4, Quaternion, Vector3, type Object3D } from "three";

const NONE = { leg: "", rest: 0 };
const SLIDE = 0.03; // how far a shoulder or hip slides, at most
const UP = new Vector3(0, 1, 0);
const a = new Vector3(), b = new Vector3(), c = new Vector3(), upper = new Vector3(), lower = new Vector3(), side = new Vector3(), cross = new Vector3();
const by = new Quaternion(), parent = new Quaternion(), lean = new Quaternion();
const move = new Matrix4(), tip = new Matrix4();

/** Turns a joint by `turn`, given as seen from the world. */
function twist(joint: Object3D, turn: Quaternion) {
  joint.parent!.getWorldQuaternion(parent);
  joint.quaternion.premultiply(parent).premultiply(turn).premultiply(parent.invert());
  joint.updateMatrixWorld(true);
}

export function makeLegs(hooves: Object3D[]) {
  const legs = hooves.flatMap((hoof) => {
    const ankle = hoof.parent, knee = ankle?.parent, elbow = knee?.parent, top = elbow?.parent; // or hock, stifle and hip
    if (!ankle || !knee || !elbow || !top) return [];
    const turns = [elbow, knee, ankle];
    // A knee folds the lower leg back, a hock forward.
    return [{ hoof, ankle, knee, elbow, top, turns, front: hoof.name.startsWith("Front"), was: turns.map(() => new Quaternion()), topWas: new Vector3(), foot: new Vector3(), way: new Quaternion(), long: 0, goal: new Vector3(), idle: 0, moved: false }];
  });
  const drop = { front: 0, hind: 0 }; // how far he has let himself down
  const tooHigh = (leg: (typeof legs)[number]) => {
    leg.elbow.getWorldPosition(a);
    const flat = Math.hypot(a.x - leg.goal.x, a.z - leg.goal.z);
    return a.y - leg.goal.y - Math.sqrt(Math.max(0, leg.long * leg.long - flat * flat));
  };
  return {
    /** Back to the way the stride posed him. */
    undo() {
      for (const leg of legs) {
        if (!leg.moved) continue;
        leg.turns.forEach((joint, i) => joint.quaternion.copy(leg.was[i]));
        leg.top.position.copy(leg.topWas);
        leg.moved = false;
      }
    },
    /** Notes where each foot is while he stands as if on level ground. */
    look() {
      for (const leg of legs) {
        leg.ankle.getWorldPosition(leg.foot);
        leg.ankle.getWorldQuaternion(leg.way);
        leg.long = leg.elbow.getWorldPosition(a).distanceTo(leg.foot);
      }
    },
    /** His body is on the slope now (gx, gz: how it rises along x and z): puts the feet on the ground. */
    stand(body: Object3D, yaw: number, gx: number, gz: number, at: Vector3, uneven: ((x: number, z: number) => number) | null | undefined, dt: number, rests: { leg: string; rest: number } = NONE) {
      lean.setFromUnitVectors(UP, a.set(-gx, 1, -gz).normalize());
      side.set(Math.cos(yaw), 0, -Math.sin(yaw)); // to his left
      // How much too high (or low) his shoulders and his hips are for the legs to be as long as in his stride.
      // In front the lower foot decides, as those legs stand straight. Behind there is give in the hocks.
      let front = -1, hind = 0;
      for (const leg of legs) {
        leg.turns.forEach((joint, i) => leg.was[i].copy(joint.quaternion));
        leg.topWas.copy(leg.top.position);
        leg.moved = true;
        const off = uneven?.(leg.foot.x, leg.foot.z) ?? 0;
        const rise = gx * (leg.foot.x - at.x) + gz * (leg.foot.z - at.z) + (Number.isNaN(off) ? 0 : Math.max(-0.3, Math.min(0.3, off)));
        leg.goal.copy(leg.foot).y += rise;
        // A hind leg he takes the weight off: the knee comes a little forward and the hoof stands on its toe.
        const idle = !leg.front && leg.hoof.name.endsWith(rests.leg) ? rests.rest : 0;
        leg.idle = idle;
        const over = tooHigh(leg);
        if (idle) {
          leg.goal.x += Math.sin(yaw) * 0.09 * idle;
          leg.goal.z += Math.cos(yaw) * 0.09 * idle;
          leg.goal.y += 0.05 * idle;
        }
        if (leg.front) front = Math.max(front, over);
        else hind += over / 2;
      }
      const ease = 1 - Math.exp(-dt * 16);
      drop.front += (Math.max(-0.15, Math.min(0.15, front)) - drop.front) * ease;
      drop.hind += (Math.max(-0.15, Math.min(0.15, hind)) - drop.hind) * ease;
      // So all of him tips and sinks by that, stiff as he is.
      const [f, h] = [legs[0], legs.find((leg) => !leg.front)!].map((leg) => leg.elbow.getWorldPosition(new Vector3()));
      const span = Math.max(0.5, Math.hypot(f.x - h.x, f.z - h.z));
      f.add(h).multiplyScalar(0.5);
      move.makeTranslation(f.x, f.y - (drop.front + drop.hind) / 2, f.z).multiply(tip.makeRotationAxis(side, (drop.front - drop.hind) / span)).multiply(tip.makeTranslation(-f.x, -f.y, -f.z));
      body.matrix.premultiply(move);
      body.updateMatrixWorld(true);
      // What is left is between his left and right.
      for (const leg of legs) {
        const slide = Math.max(-SLIDE, Math.min(SLIDE, -0.5 * tooHigh(leg)));
        leg.top.position.add(a.set(0, slide, 0).applyQuaternion(leg.top.parent!.getWorldQuaternion(parent).invert()));
        leg.top.updateMatrixWorld(true);
      }
      for (const leg of legs) {
        const fold = leg.front ? 1 : -1;
        leg.elbow.getWorldPosition(a);
        leg.knee.getWorldPosition(b);
        leg.ankle.getWorldPosition(c);
        upper.subVectors(b, a);
        lower.subVectors(c, b);
        const l1 = upper.length(), l2 = lower.length();
        const far = Math.min(0.9995 * (l1 + l2), Math.max(0.45 * (l1 + l2), a.distanceTo(leg.goal)));
        const now = Math.atan2(cross.crossVectors(upper, lower).dot(side) * fold, upper.dot(lower));
        const want = Math.acos(Math.max(-1, Math.min(1, (far * far - l1 * l1 - l2 * l2) / (2 * l1 * l2))));
        twist(leg.knee, by.setFromAxisAngle(side, (want - Math.abs(now)) * fold * (now < 0 ? -1 : 1)));
        leg.ankle.getWorldPosition(c);
        twist(leg.elbow, by.setFromUnitVectors(c.sub(a).normalize(), b.subVectors(leg.goal, a).normalize()));
        // The hoof lies as flat on the ground as it did on the level.
        leg.ankle.parent!.getWorldQuaternion(parent).invert();
        leg.ankle.quaternion.copy(parent).multiply(lean).multiply(by.setFromAxisAngle(side, 0.72 * leg.idle)).multiply(leg.way);
        leg.ankle.updateMatrixWorld(true);
      }
    },
  };
}
