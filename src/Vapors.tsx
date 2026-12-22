// It is cold out: his breath (once a stride at a gallop, as a galloping horse breathes in time with his
// legs, and slowly when he stands), and on fast devices a wisp off the open water in the tank, more of it
// the more the ice is broken, and off the puddle once it is knocked over. In the barn, and near its doors, the lamps make his breath golden.
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import { Vector3 } from "three";
import { JUG, open, STANDS, tank } from "./ice";
import { BREATH, fullness, mood, OUT } from "./mood";
import { pop } from "./pop";
import { show } from "./show";
import { strong } from "./strong";
import { hash, makeVapor } from "./vapor";
import { sound } from "./sound";

/** His nostrils in the world, left and right, and which way they blow. Naji writes them every frame. */
export type Nose = { at: Vector3; way: Vector3 }[];
type Drive = { full: number; strides: number; at: Vector3 };

const EVERY = 0.03; // seconds between puffs while he breathes out

function makeVapors() {
  const breath = makeVapor({ pool: 160, life: 1.1, small: 0.1, big: 0.42, thick: 0.62, drag: 3.2, rise: 0.12 });
  const steam = strong ? makeVapor({ pool: 120, life: 3.2, small: 0.12, big: 0.5, thick: 0.2, drag: 2, rise: 0.27 }) : null;
  const was = new Vector3(), going = new Vector3(), at = new Vector3(), push = new Vector3();
  let last = -1, due = 0, wisp = 0, n = 0;
  let walkWait = 7, chest = 0;
  let blow = 0, ran = 0, wait = 6, breathing = false; // his snort: how much of it is left, how winded he is, and when the next one is due
  return {
    things: steam ? [breath.points, steam.points] : [breath.points],
    step(t: number, scale: number, nose: Nose, { full, strides, at: here }: Drive, inside: (x: number, z: number) => boolean, lamplight: (x: number, z: number) => number) {
      breath.draw(t, scale);
      steam?.draw(t, scale);
      const dt = t - last;
      if (nose.length < 2 || dt === 0) return;
      last = t;
      if (dt < -0.05) {
        breath.clear(); // a replay: forget the old air
        steam?.clear();
      }
      going.subVectors(nose[0].at, was).divideScalar(Math.max(dt, 1e-3));
      was.copy(nose[0].at);
      if (dt < 0 || dt > 0.3) return; // a skip: no speed to go by

      const run = Math.abs(full) > 0.25;
      const out = run ? strides - Math.floor(strides) < 0.5 : (t / BREATH) % 1 < OUT;
      const pace = Math.min(1, Math.abs(full));
      sound.air(pace, inside(here.x, here.z));
      if (out && !breathing) sound.breath(run ? 0.45 + 0.55 * pace : 0.12 + 0.35 * ran);
      breathing = out;
      // He blows now and then as he stands, and soon after a good run.
      if (run) {
        ran = Math.min(1, ran + dt / 6);
        wait = Math.min(wait, 1.2 + 9 * (1 - ran));
      } else {
        if (!mood.walking) wait -= dt;
        ran = Math.max(0, ran - dt / 12);
      }
      if (wait < 0) {
        wait = 14 + 20 * hash(n + 0.9);
        walkWait = Math.max(walkWait, 6);
        blow = 0.5;
        sound.snort(0.7 + 0.3 * ran);
        mood.snorts++;
      }
      // Walking along he snorts now and then too, with a nod.
      if (mood.walking && (walkWait -= dt) < 0) {
        walkWait = 11 + 15 * hash(n + 0.4);
        wait = Math.max(wait, 6);
        blow = 0.4;
        sound.snort(0.6);
        mood.snorts++;
      }
      // Hello to you, or a sniff at the snow: a long soft breath.
      if (mood.blow > 0) {
        blow = Math.max(blow, mood.blow);
        sound.breath(0.5);
        mood.blow = 0;
      }
      // His ribs go with it, deeper while he is out of breath. At a gallop it is all too quick to see.
      const full_ = blow > 0 ? 0 : run ? 0.5 : fullness(t) * (0.85 + 0.6 * ran);
      chest += (full_ - chest) * (1 - Math.exp(-dt * 9));
      mood.chest.value = chest;
      blow = Math.max(0, blow - dt);
      due = out || blow > 0 ? due + dt : 0;
      if (due >= (blow > 0 ? EVERY / 2 : EVERY)) {
        due = 0;
        const warm = lamplight(nose[0].at.x, nose[0].at.z);
        for (const from of nose) {
          n++;
          push.set(hash(n) - 0.5, hash(n + 0.3) - 0.5, hash(n + 0.6) - 0.5).multiplyScalar(0.4);
          // It leaves with his own speed and the air stops it, so at a gallop it streams back past his cheeks.
          breath.puff(from.at, push.addScaledVector(from.way, blow > 0 ? 2.6 : run ? 2 : 0.9).add(going), t, warm);
        }
      }

      if (!steam || pop.value < 1) return;
      const spilt = tank.spilt.value > 0;
      wisp += dt * (spilt ? (tank.steams > 0 ? 14 : 0) : 5 + 22 * Math.max(0, open.broken.value - open.START));
      while (wisp >= 1) {
        wisp--;
        n++;
        const a = hash(n) * Math.PI * 2, far = Math.sqrt(hash(n + 0.5));
        if (spilt) at.set(tank.wet.x + tank.side * 0.95 + Math.cos(a) * far, 0.08, tank.wet.z + Math.sin(a) * far * 0.8);
        else {
          at.set(STANDS.x + (hash(n) - 0.5) * 0.6, 0.55, STANDS.z + (hash(n + 0.5) - 0.5) * 1.1);
          // Only where the water is open: pull it in to the broken part.
          const gap = Math.hypot(at.x - JUG.x, at.z - JUG.z), most = open.broken.value * open.FAR * 0.9;
          if (gap > most) at.set(JUG.x + ((at.x - JUG.x) * most) / gap, 0.55, JUG.z + ((at.z - JUG.z) * most) / gap);
        }
        steam.puff(at, push.set((hash(n + 0.2) - 0.5) * 0.12, 0.1, (hash(n + 0.8) - 0.5) * 0.12), t);
      }
    },
    drop() {
      breath.drop();
      steam?.drop();
    },
  };
}

export function Vapors({ nose, ground, inside, lamplight }: { nose: Nose; lamplight: (x: number, z: number) => number; ground: { current: Drive }; inside: (x: number, z: number) => boolean }) {
  const air = useMemo(() => makeVapors(), []);
  useEffect(() => () => air.drop(), [air]);
  useFrame(({ camera, size, viewport }) => {
    const fov = (camera as { fov?: number }).fov ?? 40;
    air.step(show.t, (size.height * viewport.dpr) / (2 * Math.tan(fov * (Math.PI / 360))), nose, ground.current, inside, lamplight);
  });
  return air.things.map((thing) => <primitive key={thing.uuid} object={thing} />);
}
