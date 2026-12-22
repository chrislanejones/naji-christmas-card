// The small things a horse does all the time: he looks at what he hears and at you, swivels his ears, blinks, shifts his
// weight, noses at the snow and shakes it off his head. The big bored head circle is in twitch.ts; none of this runs during that.
import { Quaternion, Vector3, type Object3D } from "three";
import { mood } from "./mood";
import { onHim } from "./settle";
import { makeTwist } from "./twitch";

const some = (a: number, b: number) => a + Math.random() * (b - a);
const ease = (k: number) => { const c = Math.min(1, Math.max(0, k)); return c * c * (3 - 2 * c); };
const FAR = 1.25; // how far round he can look, in radians, neck and head together
const X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1);
const SHAKE = 1.15; // seconds
const CRY = 2; // seconds

type Look = { yaw: number; nose: number; up: number };

export function makeAlive() {
  const twist = makeTwist(), by = new Quaternion(), part = new Quaternion(), top = new Vector3();
  const now: Look = { yaw: 0, nose: 0, up: 0 }, speed: Look = { yaw: 0, nose: 0, up: 0 };
  const ears = [0, 1].map(() => ({ turn: 0, back: 0, goal: 0, flick: 0, wait: some(1, 5) })); // turn: 0 forward, 1 out to the side, 2 behind him
  let on = 0; // how much of all this shows
  let met = -1; // seconds since you came to see him, from when he stands
  let tapped = -1; // and from your tap: one ear is on you at once, even at a gallop
  let eyes = false, eyesFor = 0; // whether he is looking at you, and for how much longer
  let blink = some(2, 5), shut = -1, twice = false;
  let shake = -1, shakeIn = some(9, 16);
  let nose = -1, noseIn = some(14, 26), noseFor = 0;
  let side = 1, sideIn = some(6, 14), sway = 0, rest = 0;
  let snorts = 0, bob = 0, seen = 0;
  const start = { shake: () => { shake = 0; thrown = false; }, nose: () => { nose = 0; noseFor = some(3, 5); }, shift: () => { sideIn = 0; } };
  let thrown = false;
  /** A soft spring: quick off, easy to a stop, never a jerk. */
  const spring = (key: keyof Look, goal: number, stiff: number, dt: number) => {
    speed[key] += ((goal - now[key]) * stiff - speed[key] * 2 * Math.sqrt(stiff)) * dt;
    now[key] += speed[key] * dt;
  };
  return {
    now, ears, start,
    /** How his weight lies: over to his left (above zero) or right, in meters, and how much the hind leg on the other side rests. */
    get weight() {
      return { over: sway * on, leg: side > 0 ? "R" : "L", rest: rest * on };
    },
    get doing() {
      return { met, eyes, shake, nose, shut, noseIn, shakeIn, on };
    },
    /** After the twitch. `busy`: his head is on its bored round. `going`: 0 standing, 1 on the move. `calm`: only blink. */
    step(dt: number, neck: Object3D, head: Object3D, at: Vector3, yaw: number, going: number, busy: boolean, calm: boolean, eye: Vector3, earParts: Object3D[]) {
      const { heard } = mood;
      heard.ago += dt;
      mood.cries = Math.max(0, mood.cries - dt);
      const standing = going < 0.02;
      const crying = mood.cries > 0 ? Math.min(1, (CRY - mood.cries) * 5, mood.cries * 3) : 0;

      // His eyes: a blink every few seconds, sometimes two, and heavy lids with his nose in the snow.
      blink -= dt;
      if (blink < 0 && shut < 0) {
        shut = 0;
        twice = !twice && Math.random() < 0.18;
        blink = twice ? 0.32 : some(2.2, 7.5);
      }
      if (shut >= 0 && (shut += dt) > 0.24) shut = -1;
      const lid = shut < 0 ? 0 : shut < 0.08 ? shut / 0.08 : 1 - (shut - 0.08) / 0.16;
      mood.lids.value = Math.max(ease(lid), 0.3 * ease(now.nose * 1.4), 0.55 * crying);
      if (calm) return;

      // You come to see him: he turns to you, blinks, and says hello with a cloud of breath.
      tapped = mood.visit ? Math.max(0, tapped) + dt : -1;
      if (!mood.visit) met = -1;
      else if (standing || met < 0) {
        const was = met;
        met = was < 0 ? 0 : was + dt;
        const passes = (t: number) => was < t && met >= t;
        if (was < 0) {
          eyes = true;
        }
        eyesFor = Math.max(eyesFor, 9 - met);
        if (passes(0.8)) blink = 0;
        if (passes(1.2)) blink = 0;
        if (passes(1.5)) mood.blow = 0.75;
        if (met < 3) nose = -1;
      }
      eyesFor -= dt;
      if (eyesFor < 0) {
        eyes = !eyes;
        eyesFor = eyes ? some(4, 9) : some(3.5, 8);
      }

      // Where to look. The first that has something to say wins.
      let goal = 0, tilt = 0, quick = 14, alert = 0;
      const toward = (p: Vector3, most: number) => {
        const a = Math.atan2(p.x - at.x, p.z - at.z) - yaw, off = Math.atan2(Math.sin(a), Math.cos(a));
        // Right behind him: he looks back over the shoulder he is already on.
        const round = Math.abs(off) > 2.7 && seen ? seen * Math.abs(off) : off;
        seen = Math.sign(round) || 1;
        const far = Math.hypot(p.x - at.x, p.z - at.z);
        tilt = Math.max(-0.25, Math.min(0.3, Math.atan2(at.y + 1.75 - p.y, Math.max(0.8, far)) * 0.5));
        return Math.max(-most, Math.min(most, round));
      };
      if (heard.what === "horse" && heard.ago < 5) {
        goal = toward(heard.at, FAR);
        tilt = -0.2; // head up
        alert = 1;
      } else if (heard.what === "hens" && heard.ago < 2.6) {
        goal = toward(heard.at, FAR);
        quick = 40;
        alert = 1;
      } else if ((heard.what === "ice" || heard.what === "birds") && heard.ago < 2) {
        goal = toward(heard.at, 0.9);
        quick = 26;
        alert = 0.8;
      } else if (mood.gaze) {
        goal = toward(mood.gaze, 0.6);
        alert = 0.8;
      } else if (mood.visit && eyes) {
        goal = toward(eye, met < 9 ? FAR : 1.05);
        if (met < 3) quick = 20;
        alert = 0.7;
      } else seen = 0;
      if (alert >= 0.8) nose = -1;

      // Nose down to the snow, a sniff, and up again.
      if (standing && nose < 0) noseIn -= dt;
      if (noseIn < 0) {
        const x = at.x + Math.sin(yaw) * 1.75, z = at.z + Math.cos(yaw) * 1.75;
        noseIn = some(24, 50);
        if (!mood.room || mood.room(x, z)) start.nose();
      }
      if (nose >= 0) {
        const was = nose;
        nose += dt;
        if (was < 1.7 && nose >= 1.7) mood.blow = Math.max(mood.blow, 0.35);
        if (nose > noseFor || !standing) nose = -1;
      }
      const down = nose >= 0 ? 1 : 0;
      if (down) goal = 0.12 * Math.sin(nose * 1.3);

      // On the move he looks where he goes, and only glances.
      const glance = 1 - 0.65 * Math.min(1, going * (mood.visit ? 1.3 : 2.5)); // pulling up for you, he turns to you sooner
      const fade = busy ? 0 : 1;
      on += (fade - on) * (1 - Math.exp(-dt * 6));
      spring("yaw", goal * glance, quick, dt);
      spring("nose", down || (mood.gaze ? 0.5 : 0), down ? 5 : 9, dt);
      spring("up", (down ? 0 : tilt * glance) - 0.22 * crying, 12, dt);

      // The snow on his head bothers him: he shakes it off.
      if (standing && onHim.value > 0.12 && nose < 0 && !busy && (met < 0 || met > 6) && !mood.gaze) shakeIn -= dt;
      if (shakeIn < 0) {
        shakeIn = some(22, 45);
        start.shake();
      }
      let wag = 0;
      if (shake >= 0) {
        shake += dt;
        const k = shake / SHAKE;
        wag = Math.sin(shake * Math.PI * 2 * 4.2) * ease(k * 5) * ease((1 - k) * 2);
        if (!thrown && k > 0.28) {
          thrown = true;
          mood.shook?.(head.getWorldPosition(top), Math.min(1, onHim.value * 3));
        }
        if (k > 1) shake = -1;
      }
      // A snort nods his head.
      if (mood.snorts !== snorts) bob = 1;
      snorts = mood.snorts;
      bob = Math.max(0, bob - dt / 0.55);
      const dip = Math.sin(Math.PI * Math.sqrt(1 - bob)) * (bob > 0 ? 1 : 0);

      if (on > 0.002) {
        const { yaw: round, nose: low, up } = now;
        const tremble = crying * Math.sin(mood.cries * 58) * 0.02;
        const turn = (joint: Object3D, x: number, y: number, z: number) =>
          twist(joint, by.setFromAxisAngle(Y, y * on).multiply(part.setFromAxisAngle(X, x * on)).multiply(part.setFromAxisAngle(Z, z * on)), yaw);
        turn(neck, 1.18 * low + 0.45 * up + 0.05 * dip, 0.55 * round + 0.07 * wag, 0.05 * wag);
        turn(head, -0.42 * low + 0.55 * up + 0.13 * dip + tremble, 0.45 * round + 0.16 * wag, 0.42 * wag - 0.1 * round);
      }

      // Each ear by itself: toward what he hears, now and then a flick, and flat back at a gallop or while his head shakes.
      const from = Math.atan2(heard.at.x - at.x, heard.at.z - at.z) - yaw - now.yaw * on, off = Math.atan2(Math.sin(from), Math.cos(from));
      const listens = heard.ago < 3.5 ? 1 : 0;
      // Until he has said hello, the ear on your side is on you.
      const you = Math.atan2(eye.x - at.x, eye.z - at.z) - yaw - now.yaw * on, round = Math.atan2(Math.sin(you), Math.cos(you));
      const yours = tapped >= 0 && met < 3 ? (round < 0 ? 1 : 0) : -1;
      ears.forEach((ear, i) => {
        const own = i ? -1 : 1; // his left is at +x
        ear.wait -= dt;
        if (ear.wait < 0) {
          ear.wait = some(1.5, 7);
          const what = Math.random();
          if (what < 0.4) ear.flick = 1;
          else ear.goal = what < 0.75 ? some(0, 0.25) : some(0.5, 1.5);
        }
        ear.flick = Math.max(0, ear.flick - dt / 0.28);
        let to = alert && nose < 0 ? 0 : ear.goal;
        // Only the ear on that side turns back for something behind him; the other stays on you.
        if (listens && !alert) to = Math.max(0, Math.min(2, own * off * 0.9));
        else if (listens && own * off > 0.5) to = Math.min(2, own * off * 0.8);
        if (i === yours) to = Math.min(2, Math.max(0.5, own * round));
        const back = Math.max(i === yours ? 0 : ease((going - 0.55) * 3), shake >= 0 ? 0.6 : 0, 0.35 * crying);
        ear.turn += (to - ear.turn) * (1 - Math.exp(-dt * (i === yours ? 16 : 9)));
        ear.back += (back - ear.back) * (1 - Math.exp(-dt * 7));
        const flick = Math.sin(ear.flick * Math.PI * 2) * ear.flick * 0.55;
        earParts[i]?.rotation.set(1.05 * ear.back + 0.12 * ear.turn, own * (0.8 * ear.turn + 0.9 * ear.back + flick), own * (0.35 * wag), "ZXY");
      });

      // His weight: off one side and onto the other, and the hind foot he has lifted it from takes a rest.
      if (standing) sideIn -= dt;
      if (sideIn < 0) {
        sideIn = some(9, 21);
        side = -side;
      }
      const stood = standing ? 1 : 0;
      sway += (0.034 * side * stood - sway) * (1 - Math.exp(-dt * (stood ? 1.6 : 8)));
      const lift = stood && Math.abs(sway - 0.034 * side) < 0.008 ? 1 : 0;
      rest += (lift - rest) * (1 - Math.exp(-dt * (lift ? 2.2 : 8)));
    },
  };
}
