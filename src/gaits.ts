// His walk and his trot. Blender only made him gallop and stand, and a gallop turned down is no walk: here each foot is
// told where to be through the stride, and his own leg bones are bent to put it there (they all fold in one plane).
// Walk: four beats, hind then front on each side. Trot: two beats, the legs in slanting pairs.
import { AnimationClip, Quaternion, QuaternionKeyframeTrack, VectorKeyframeTrack, type KeyframeTrack } from "three";

const KEYS = 32; // poses in a stride
const ROUND = Math.PI * 2;

type Shape = {
  /** Meters he covers in one stride. */
  long: number;
  /** How much of the stride each foot is on the ground. */
  down: number;
  /** When each foot lands, in strides: front left, front right, hind left, hind right. */
  lands: [number, number, number, number];
  /** How high the feet come up, front and hind. */
  high: [number, number];
  /** His back: how much lower than standing, and how far it goes up and down, twice a stride. When it is highest. */
  sink: number;
  bob: number;
  top: number;
  /** His neck nods this far (radians). */
  nod: number;
  /** His tail and hat swing this far. */
  swing: number;
};

export const WALK: Shape = { long: 1.35, down: 0.62, lands: [0.25, 0.75, 0, 0.5], high: [0.085, 0.06], sink: 0.03, bob: 0.008, top: 0.31, nod: 0.05, swing: 0.05 };
export const TROT: Shape = { long: 2, down: 0.42, lands: [0.5, 0, 0, 0.5], high: [0.13, 0.1], sink: 0.035, bob: 0.016, top: 0.48, nod: 0.012, swing: 0.035 };

type Spot = { y: number; z: number };
/** A bone at this angle points this way: 0 is up, a quarter turn is forward, half a turn is down. */
const along = (from: Spot, turn: number, y: number, z = 0): Spot => ({
  y: from.y + Math.cos(turn) * y - Math.sin(turn) * z,
  z: from.z + Math.sin(turn) * y + Math.cos(turn) * z,
});
const ease = (x: number) => x * x * (3 - 2 * x);

export function makeGait(name: string, stand: AnimationClip, shape: Shape) {
  const first = (track: string) => stand.tracks.find((t) => t.name === track)?.values;
  const place = (bone: string): Spot => {
    const v = first(`${bone}.position`)!;
    return { y: v[1], z: v[2] };
  };
  const angle = (bone: string) => {
    const q = first(`${bone}.quaternion`)!;
    return 2 * Math.atan2(q[0], q[3]);
  };
  const turns: Record<string, number[]> = {}, moves: Record<string, number[]> = {};
  const turn = (bone: string, x: number) => (turns[bone] ??= []).push(Math.sin(x / 2), 0, 0, Math.cos(x / 2));

  const spine = place("Spine"), spineTurn = angle("Spine");
  const legs = (["L", "R"] as const).flatMap((s, i) => [
    { bones: [`Humerus${s}`, `Radius${s}`, `Front_cannon${s}`, `Front_pastern${s}`, `Front_hoof${s}`], front: true, lands: shape.lands[i] },
    { bones: [`Femur${s}`, `Tibia${s}`, `Hind_cannon${s}`, `Hind_pastern${s}`, `Hind_hoof${s}`], front: false, lands: shape.lands[2 + i] },
  ]).map((leg) => {
    const at = leg.bones.map(place), own = leg.bones.map(angle);
    // As he stands: where each joint is, and which way each bone points.
    const way: number[] = [], joint: Spot[] = [];
    own.forEach((a, i) => {
      way.push((i ? way[i - 1] : spineTurn) + a);
      joint.push(i ? along(joint[i - 1], way[i - 1], at[i].y, at[i].z) : along(spine, spineTurn, at[0].y, at[0].z));
    });
    return { ...leg, at, own, way, joint };
  });
  // He does not stand quite even. Moving, his left and right do the same: each foot's middle is between where the two stand.
  const middle = [0, 1].map((i) => {
    const [l, r] = [legs[i], legs[i + 2]];
    const mid = (a: number, b: number) => (a + b) / 2;
    return { foot: { y: mid(l.joint[4].y, r.joint[4].y), z: mid(l.joint[4].z, r.joint[4].z) - (i ? 0 : 0.03) }, top: { y: mid(l.at[0].y, r.at[0].y), z: mid(l.at[0].z, r.at[0].z) }, way: l.way.map((a, k) => mid(a, r.way[k])), own: l.own.map((a, k) => mid(a, r.own[k])) };
  });

  const short = [0, 0]; // how far a foot was out of reach, at worst (for tests)
  for (let k = 0; k <= KEYS; k++) {
    const p = k / KEYS;
    const beat = Math.cos((p - shape.top) * 2 * ROUND);
    const back = { y: spine.y - shape.sink + shape.bob * beat, z: spine.z };
    (moves.Spine ??= []).push(0, back.y, back.z);
    turn("Spine", spineTurn);
    for (const { bones, front, lands, at, own } of legs) {
      const { foot: rest, top: hung, way, own: even } = middle[front ? 0 : 1];
      const t = (((p - lands) % 1) + 1) % 1;
      const sweep = shape.down * shape.long;
      let z: number, up: number, roll: number; // roll: how far his foot folds back at the fetlock
      if (t < shape.down) {
        const s = t / shape.down;
        z = sweep * (0.5 - s);
        const heel = Math.max(0, (s - 0.6) / 0.4); // the heel comes up, and he rolls off his toe
        roll = 0.75 * heel * heel - 0.16 * Math.sin(Math.PI * Math.min(1, s / 0.85)); // and his fetlock sinks under his weight
        up = 0.06 * heel * heel;
      } else {
        const s = (t - shape.down) / (1 - shape.down);
        // Off the ground as fast as it was going, forward, and moving back again as it lands.
        const v = -shape.long * (1 - shape.down);
        const h = ease(s);
        z = -sweep / 2 + sweep * h + v * (s * (1 - s) * (1 - s) - s * s * (1 - s));
        const arc = Math.sin(Math.PI * Math.pow(s, 0.8));
        up = 0.06 * Math.pow(1 - s, 3) + shape.high[front ? 0 : 1] * arc * arc;
        roll = 0.75 * Math.pow(1 - s, 2) + (front ? 1 : 0.7) * Math.sin(Math.PI * Math.min(1, s * 1.15)) * (1 - s) - 0.08 * ease(s) * (1 - s);
      }
      // His shoulder blade slides over his ribs, and the hip swings a little: that is part of his reach.
      const slid = (front ? 0.3 : 0.12) * z;
      const top = along(back, spineTurn, hung.y, hung.z);
      top.z += slid;
      const goal = { y: rest.y + up, z: rest.z + z };
      const pastern = way[3] + roll;
      const ankle = along(goal, pastern, -at[4].y, -at[4].z);
      const l1 = at[2].y, l2 = at[3].y;
      let upper = way[0] - (front ? 0.45 : 0.55) * z;
      let rises = 0;
      if (front) {
        // His weight on it, a front leg is straight. His chest hangs between his shoulders, so it is the shoulder that gives.
        const elbow = along(top, upper, at[1].y, at[1].z), flat = ankle.z - elbow.z;
        const straight = ankle.y + Math.sqrt(Math.max(0, (0.992 * (l1 + l2)) ** 2 - flat * flat)) - elbow.y;
        const s = (t - shape.down) / (1 - shape.down);
        rises = Math.max(-0.06, Math.min(0.06, straight)) * (t < shape.down ? 1 : ease(Math.abs(2 * s - 1)));
        top.y += rises;
      }
      const flatY = Math.cos(spineTurn), flatZ = Math.sin(spineTurn); // forward and up, in his spine's own terms
      const local = { y: hung.y + slid * flatZ + rises * flatY, z: hung.z + slid * flatY - rises * flatZ };
      const fold = front ? 1 : Math.sign(way[2] - way[1]);
      const reach = (upper: number) => {
        const knee0 = along(top, upper, at[1].y, at[1].z);
        const dy = ankle.y - knee0.y, dz = ankle.z - knee0.z, far = Math.hypot(dy, dz);
        const d = Math.min(0.9995 * (l1 + l2), far);
        const bend = Math.acos(Math.max(-1, Math.min(1, (d * d - l1 * l1 - l2 * l2) / (2 * l1 * l2)))) * fold;
        const a = Math.atan2(dz, dy) - Math.atan2(l2 * Math.sin(bend), l1 + l2 * Math.cos(bend));
        return { a, bend, over: far - d };
      };
      if (!front) {
        // A hind leg's stifle and hock are tied together by its tendons: they fold and open as one.
        let best = Infinity;
        const from = upper;
        for (let i = -40; i <= 40; i++) {
          const u = from + i * 0.01, r = reach(u);
          const hock = Math.abs(r.bend) - Math.abs(even[2]), stifle = Math.atan2(Math.sin(r.a - u), Math.cos(r.a - u)) - Math.atan2(Math.sin(even[1]), Math.cos(even[1]));
          const cost = (hock - Math.abs(stifle) * Math.sign(stifle * Math.sign(even[1]))) ** 2 + 0.6 * (i * 0.01) ** 2 + 400 * r.over;
          if (cost < best) [best, upper] = [cost, u];
        }
      }
      const r = reach(upper);
      short[front ? 0 : 1] = Math.max(short[front ? 0 : 1], r.over);
      const world = [upper, r.a, r.a + r.bend, pastern];
      const near = (a: number, b: number) => b + Math.atan2(Math.sin(a - b), Math.cos(a - b)); // no going the long way round
      world.forEach((a, i) => turn(bones[i], near(a - (i ? world[i - 1] : spineTurn), own[i])));
      turn(bones[4], own[4]);
      const x = first(`${bones[0]}.position`)![0];
      (moves[bones[0]] ??= []).push(x, local.y, local.z);
    }
    // His neck nods against his back and his head stays nearly level.
    const dip = shape.nod * Math.cos((p - shape.top - 0.06) * 2 * ROUND);
    turn("Neck", angle("Neck") - dip);
    turn("Head", angle("Head") + 0.65 * dip);
  }

  // Soft things follow, each a little later than the one it hangs from.
  const sway = new Quaternion(), base = new Quaternion();
  const swing = (bone: string, axis: 0 | 2, far: number, times: number, late: number) => {
    const q = first(`${bone}.quaternion`);
    if (!q || turns[bone]) return;
    for (let k = 0; k <= KEYS; k++) {
      const a = far * Math.sin((k / KEYS) * ROUND * times - late);
      sway.set(axis === 0 ? Math.sin(a / 2) : 0, 0, axis === 2 ? Math.sin(a / 2) : 0, Math.cos(a / 2));
      base.set(q[0], q[1], q[2], q[3]).multiply(sway);
      (turns[bone] ??= []).push(base.x, base.y, base.z, base.w);
    }
  };
  for (let i = 0; i < 6; i++) swing(`Tail${i}`, 2, shape.swing * (0.5 + 0.2 * i), 1, 0.5 * i);
  ["Hat_fold", "Hat_drape", "Hat_tip"].forEach((bone, i) => swing(bone, 0, shape.swing * (0.6 + 0.4 * i), 2, 0.6 + 0.6 * i));
  for (let i = 0; i < 6; i++) {
    swing(`Mane${i}base`, 0, shape.swing * 0.5, 2, 0.3 * i);
    swing(`Mane${i}end`, 0, shape.swing, 2, 0.6 + 0.3 * i);
  }
  swing("Forelock", 0, shape.swing, 2, 0.8);

  const times = Array.from({ length: KEYS + 1 }, (_, k) => k / KEYS);
  const tracks: KeyframeTrack[] = stand.tracks.map((track) => {
    const [bone, what] = track.name.split(".");
    if (what === "quaternion" && turns[bone]) return new QuaternionKeyframeTrack(track.name, times, turns[bone]);
    if (what === "position" && moves[bone]) return new VectorKeyframeTrack(track.name, times, moves[bone]);
    return track.clone();
  });
  const clip = new AnimationClip(name, 1, tracks);
  return Object.assign(clip, { short });
}

/** Which gait suits a speed. It only changes at a clearly different one, so he never dithers between two. */
type Kind = "stand" | "walk" | "trot" | "gallop";
const KINDS: Kind[] = ["stand", "walk", "trot", "gallop"];
const UP_AT = [0.12, 1.75, 3.05], DOWN_AT = [0.06, 1.45, 2.6]; // meters a second

/**
 * How he moves his legs, from how far he really went: no foot slides. `strides` is where the gallop is;
 * the slower gaits run on from it, and it eases back onto it once he gallops again.
 */
export function makeStepper() {
  const share = { walk: 0, trot: 0, gallop: 0 };
  let kind = 0, pace = 0, spin = 0, off = 0, last = NaN, x = 0, z = 0, yaw = 0;
  return {
    share,
    phase: 0,
    reach: { walk: 0, trot: 0 },
    step(dt: number, at: { x: number; z: number }, facing: number, strides: number, full: number) {
      const dx = at.x - x, dz = at.z - z, turned = Math.atan2(Math.sin(facing - yaw), Math.cos(facing - yaw));
      const went = dx * Math.sin(facing) + dz * Math.cos(facing), ran = strides - last;
      const jumped = Number.isNaN(last) || Math.hypot(dx, dz) > 1 || Math.abs(ran) > 0.5; // a restart, a skip, a new ride
      [x, z, yaw, last] = [at.x, at.z, facing, strides];
      if (jumped || dt < 1e-4) {
        if (!jumped) return;
        off = 0;
        kind = full > 0.8 ? 3 : 0;
        pace = spin = 0;
        for (const k of ["walk", "trot", "gallop"] as const) share[k] = KINDS[kind] === k ? 1 : 0;
        this.phase = strides;
        return;
      }
      const soon = 1 - Math.exp(-dt * 12);
      pace += (went / dt - pace) * soon;
      spin += (Math.abs(turned) / dt - spin) * soon;
      // Turning on the spot his feet go round him, about this far from his middle.
      const fast = full > 0.95 ? Math.max(Math.abs(pace), 4) : Math.max(Math.abs(pace), Math.min(1.5, 0.5 * spin));
      while (kind < 3 && fast > UP_AT[kind]) kind++;
      while (kind > 0 && fast < DOWN_AT[kind - 1]) kind--;
      const over = 1 - Math.exp(-dt * (kind === 0 ? 7 : 9));
      for (const k of ["walk", "trot", "gallop"] as const) share[k] += ((KINDS[kind] === k ? 1 : 0) - share[k]) * over;
      // Slower is shorter steps as well as fewer.
      const walk = Math.min(1.1, 0.42 + 0.42 * fast), trot = Math.min(1.12, 0.72 + 0.11 * fast);
      this.reach.walk = Math.min(1, walk);
      this.reach.trot = Math.min(1, trot);
      const stepped = Math.max(Math.abs(went), Math.min(1.5 * dt, 0.5 * Math.abs(turned))) * (went < -1e-5 ? -1 : 1);
      const slow = share.walk + share.trot;
      // While one gait turns into another, his steps are as long as the mix of them. Never quicker than a horse can go.
      const long = share.walk * WALK.long * walk + share.trot * TROT.long * trot + share.gallop * 3.65 * Math.max(0.62, Math.min(1, Math.abs(full)));
      const own = slow > 0.001 ? Math.max(-2 * dt, Math.min(2 * dt, stepped / Math.max(0.2, long))) : 0;
      const g = share.gallop / Math.max(0.001, slow + share.gallop);
      off += (own - ran) * (1 - g);
      if (kind === 3) {
        off -= Math.round(off); // a whole stride more or less looks the same
        off -= off * Math.min(1, dt * 2.5);
      }
      this.phase = strides + off;
    },
  };
}
