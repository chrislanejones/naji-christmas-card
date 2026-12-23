// For whoever stays a while: some time between 6 and 11 minutes after the card is opened, never the same, another horse turns up
// at the red barn far off to the north. If you are not down there then, in Explore or Meet Naji, it waits until you are.
// It stands in the mist, a bay with black legs, and it slides out from beside the barn like a chess piece, never moving a leg, and stops
// at the fence, which it never leaves. She has seen Naji, and calls to him. He whinnies back, she calls again, and he answers again. Then she puts her head
// down to look for grass, and lifts it again whenever he comes over to its side of the farm. Fast devices only.
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { BufferAttribute, BufferGeometry, Color, Mesh, MeshBasicMaterial } from "three";
import { Y } from "./card";
import { barnyard } from "./house";
import type { Drive } from "./Naji";
import { hear, mood } from "./mood";
import { sound } from "./sound";
import { eased } from "./quality";
import { show } from "./show";

/** How long the card has been open when it comes, in seconds. */
export const after = () => 60 * (6 + 5 * Math.random());
const FROM = barnyard(-16, -9), TO = barnyard(-9.5, 16.5); // both inside the fence
const SIZE = 2.6; // life size would be a speck from here
const NEAR = 5.5; // meters toward it from the middle of the farm
const MOVES = 5, MOVE = 0.9, REST = 0.55; // slides, the seconds each takes, and the wait between
const CALLS = [0.2, 5.2]; // hers, in seconds after she has stopped
const ANSWERS = [2.7, 7.7]; // when Naji calls back

/** Its parts, each a round shape along a line: height, forward, half as wide, half as deep. Facing +z, feet at 0. */
type Line = number[][];
const BODY: Line = [[1.2, -0.9, 0.03, 0.05], [1.19, -0.84, 0.15, 0.19], [1.19, -0.64, 0.235, 0.275], [1.16, -0.32, 0.25, 0.27], [1.11, 0, 0.265, 0.275], [1.14, 0.3, 0.235, 0.31], [1.17, 0.52, 0.18, 0.27], [1.15, 0.66, 0.09, 0.14]];
const TAIL: Line = [[1.35, -0.82, 0.035, 0.035], [1.27, -0.96, 0.05, 0.05], [0.95, -1.03, 0.07, 0.075], [0.62, -1.01, 0.06, 0.07], [0.42, -0.98, 0.015, 0.02]];
const FORE: Line = [[1.05, 0.42, 0.08, 0.12], [0.76, 0.42, 0.055, 0.07], [0.52, 0.44, 0.048, 0.052], [0.24, 0.42, 0.033, 0.038], [0.12, 0.44, 0.042, 0.045], [0, 0.48, 0.056, 0.066]];
const HIND: Line = [[1.12, -0.62, 0.1, 0.2], [0.8, -0.58, 0.075, 0.115], [0.56, -0.74, 0.045, 0.062], [0.24, -0.7, 0.035, 0.04], [0.12, -0.67, 0.042, 0.045], [0, -0.63, 0.056, 0.066]];
const THROAT: Line = [[1.13, 0.36, 0.14, 0.3], [1.36, 0.56, 0.1, 0.225], [1.6, 0.75, 0.075, 0.155], [1.79, 0.88, 0.068, 0.115], [1.86, 0.93, 0.03, 0.05]];
const MANE: Line = [[1.44, 0.3, 0.012, 0.02], [1.6, 0.48, 0.03, 0.055], [1.8, 0.68, 0.032, 0.06], [1.93, 0.85, 0.032, 0.05], [1.93, 0.98, 0.012, 0.02]];
const FACE: Line = [[1.88, 0.86, 0.04, 0.05], [1.82, 0.94, 0.078, 0.108], [1.7, 1.06, 0.072, 0.112], [1.55, 1.19, 0.05, 0.075], [1.42, 1.3, 0.048, 0.06], [1.36, 1.35, 0.022, 0.03]];
const EARS: Line = [[1.88, 0.88, 0.024, 0.03], [1.97, 0.89, 0.02, 0.022], [2.05, 0.91, 0.002, 0.002]];

const NECK = { y: 1.2, z: 0.42 }; // where its neck turns
const DOWN = 1.75; // how far, to the snow

const COAT = new Color("#5a3c2a"), DARK = new Color("#2e2522"), FOG = new Color("#dfe0e0");

/** Puts these parts in one shape. The light and the winter mist between here and there are in its colors: thickest along the ground. */
function shape(parts: { line: Line; paint: Color; x?: number }[]) {
  const at: number[] = [], color: number[] = [], index: number[] = [], AROUND = 8, c = new Color();
  for (const { line, paint, x = 0 } of parts) {
    const first = at.length / 3;
    line.forEach(([y, z, w, h], i) => {
      const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], long = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const uy = (b[1] - a[1]) / long, uz = -(b[0] - a[0]) / long; // across the line, in the side view
      for (let k = 0; k < AROUND; k++) {
        const turn = (k / AROUND) * Math.PI * 2, side = Math.sin(turn), over = Math.cos(turn), py = y + uy * over * h;
        at.push(x + side * w, py, z + uz * over * h);
        const light = 0.72 + 0.4 * (uy * over) + 0.08 * Math.abs(side);
        // Black legs, as a bay has.
        c.copy(paint).lerp(DARK, paint === COAT ? Math.max(0, Math.min(1, (0.72 - py) * 3.5)) : 0).multiplyScalar(light);
        c.lerp(FOG, 0.1 + 0.24 * Math.max(0, 1 - py / 1.1) ** 1.5).toArray(color, color.length);
        if (!i) continue;
        const n = (k + 1) % AROUND, p = first + i * AROUND;
        index.push(p - AROUND + k, p - AROUND + n, p + n, p - AROUND + k, p + n, p + k);
      }
    });
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(at), 3));
  g.setAttribute("color", new BufferAttribute(new Float32Array(color), 3));
  g.setIndex(index);
  return g;
}

/** All but its neck and head. One hind foot rests, as they do. */
const body = () => {
  const rest = HIND.map(([y, z, w, h], i) => [y + (i > 2 ? 0.02 : 0), z + [0, 0.02, 0.03, 0.08, 0.1, 0.12][i], w, h]);
  return shape([
    { line: BODY, paint: COAT }, { line: TAIL, paint: DARK },
    ...[-0.13, 0.13].map((x, i) => ({ line: FORE.map(([y, z, w, h]) => [y, z + (i ? 0.05 : -0.05), w, h]), paint: COAT, x })),
    { line: HIND, paint: COAT, x: -0.13 }, { line: rest, paint: COAT, x: 0.13 },
  ]);
};
const front = () => shape([{ line: THROAT, paint: COAT }, { line: MANE, paint: DARK }, { line: FACE, paint: COAT }, { line: EARS, paint: COAT, x: -0.045 }, { line: EARS, paint: COAT, x: 0.045 }]);

/** Head up toward it, he whinnies, with a cloud of breath. */
function cry(x: number, z: number) {
  mood.cries = 2;
  mood.blow = 1;
  hear("horse", x, z, 3);
}

type Props = { drive: { current: Drive }; /** Riding him or standing with him. */ down: boolean; calm: boolean; onFound: (words: string) => void };

export function Friend({ drive, down, calm, onFound }: Props) {
  const horse = useMemo(() => {
    const mesh = new Mesh(body(), new MeshBasicMaterial({ vertexColors: true, side: 2, toneMapped: false }));
    const head = new Mesh(front().translate(0, -NECK.y, -NECK.z), mesh.material);
    head.position.set(0, NECK.y, NECK.z);
    mesh.add(head);
    mesh.scale.setScalar(SIZE);
    mesh.visible = false;
    return mesh;
  }, []);
  const it = useRef({ horse, due: after(), waited: 0, since: -1, calls: 0, answers: 0, down: 0, up: 0, told: 0 });
  useEffect(() => {
    if (import.meta.env.DEV) Object.assign(window, { cardFriend: it.current });
    return () => {
      for (const part of [horse, horse.children[0] as Mesh]) part.geometry.dispose();
      (horse.material as MeshBasicMaterial).dispose();
    };
  }, [horse]);
  // Not in useFrame: nothing is drawn while the greeting rests. Another tab doesn't count.
  useEffect(() => {
    const timer = setInterval(() => {
      if (show.state !== "closed" && !document.hidden) it.current.waited++;
    }, 1000);
    return () => clearInterval(timer);
  }, []);
  useFrame((_, delta) => {
    const f = it.current, d = drive.current, dt = Math.min(delta, 0.05);
    f.horse.visible = down && f.since >= 0 && eased.cut < 2; // it goes with its barn (Sky.tsx)
    if (!down) return;
    if (f.since < 0) {
      if (f.waited < f.due) return;
      f.since = 0;
    }
    f.since += dt;
    const long = calm ? 0 : MOVES * (MOVE + REST);
    let part = 1;
    if (f.since < long) {
      const move = Math.floor(f.since / (MOVE + REST)), k = Math.min(1, (f.since - move * (MOVE + REST)) / MOVE);
      part = (move + k * k * (3 - 2 * k)) / MOVES;
    }
    const x = FROM.x + (TO.x - FROM.x) * part, z = FROM.z + (TO.z - FROM.z) * part;
    f.horse.position.set(x, Y.outer - 0.24, z);
    if (f.since < long + 13) f.horse.rotation.y = Math.atan2(d.at.x - x, d.at.z - z) + 0.75; // sideways on, more or less, or it is only a post
    // How far over to its side he has come, in meters from the middle of the farm.
    const far = Math.hypot(x, z), side = (d.at.x * x + d.at.z * z) / far;
    if (side > NEAR || mood.cries > 0 || f.since < long + 14) {
      if (f.down > 0.9 && f.since > f.told) { // up comes its head, and he looks back
        hear("horse", x, z, 3);
        f.told = f.since + 20;
      }
      f.up = 5;
      f.horse.rotation.y += (Math.atan2(d.at.x - x, d.at.z - z) + 0.75 - f.horse.rotation.y) * Math.min(1, dt * 1.5);
    } else f.up -= dt;
    // It moves like a piece on a board: smoothly, and then not at all.
    f.down = Math.min(1, Math.max(0, f.down + (f.up > 0 ? -dt / 0.7 : dt / 1.6)));
    f.horse.children[0].rotation.x = DOWN * f.down * f.down * (3 - 2 * f.down);
    if (f.calls < CALLS.length && f.since > long + CALLS[f.calls]) {
      sound.whinny(f.calls ? 0.8 : 1);
      hear("horse", x, z, 3);
      if (f.calls++ === 0) onFound("Another horse has seen you!");
    }
    if (f.answers < ANSWERS.length && f.since > long + ANSWERS[f.answers]) {
      f.answers++;
      sound.answer();
      cry(x, z);
    }
  });
  return <primitive object={horse} />;
}
