// For whoever rides on and on: after six minutes of Explore another horse turns up, at the red barn far off to the north.
// It is only a dark shape of a few blocks, and it slides out from beside the barn like a chess piece, never moving a leg, and stops
// at the fence, which it never leaves. It has seen Naji, and calls to him three times. He calls back. Then it just stands there. Fast devices only.
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { BufferAttribute, BufferGeometry, Mesh, MeshBasicMaterial } from "three";
import { Y } from "./card";
import { barnyard } from "./house";
import type { Drive } from "./Naji";
import { hear, mood } from "./mood";
import { sound } from "./sound";

const AFTER = 360; // seconds of riding
const FROM = barnyard(-16, -9), TO = barnyard(-9.5, 16.5); // both inside the fence
const SIZE = 2.6; // life size would be a speck from here
const MOVES = 5, MOVE = 0.9, REST = 0.55; // slides, the seconds each takes, and the wait between
const CALLS = [0.2, 5.2, 10.2]; // seconds after it has stopped
const ANSWERS = [2.7, 7.7]; // when Naji calls back

/** Blocks, each from one box end to the other: middle (y, z), half-width, half-height. Facing +z, feet at 0. */
const BLOCKS: [number[], number[]][] = [
  [[1.12, -0.72, 0.25, 0.27], [1.1, 0.55, 0.23, 0.27]],
  [[1.22, 0.4, 0.13, 0.25], [1.78, 0.95, 0.08, 0.13]],
  [[1.86, 0.86, 0.09, 0.13], [1.6, 1.36, 0.055, 0.075]],
  [[1.28, -0.7, 0.05, 0.06], [0.55, -0.98, 0.07, 0.09]],
];

function shape() {
  const at: number[] = [], index: number[] = [];
  const block = (ends: number[][], x = 0) => {
    const first = at.length / 3;
    for (const [y, z, w, h] of ends) for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) at.push(x + a * w, y + b * h, z);
    for (let k = 0; k < 4; k++) {
      const n = (k + 1) % 4;
      index.push(first + k, first + n, first + 4 + k, first + n, first + 4 + n, first + 4 + k);
    }
    for (const o of [first, first + 4]) index.push(o, o + 1, o + 2, o, o + 2, o + 3);
  };
  for (const ends of BLOCKS) block(ends);
  // Four posts for legs.
  for (const z of [-0.62, 0.42]) for (const x of [-0.14, 0.14]) block([[0.48, z - 0.07, 0.055, 0.5], [0.48, z + 0.07, 0.055, 0.5]], x);
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(at), 3));
  g.setIndex(index);
  return g;
}

/** Head up toward it, he whinnies, with a cloud of breath. */
function cry(x: number, z: number) {
  mood.cries = 2;
  mood.blow = 1;
  hear("horse", x, z, 3);
}

type Props = { drive: { current: Drive }; riding: boolean; calm: boolean; onFound: (words: string) => void };

export function Friend({ drive, riding, calm, onFound }: Props) {
  const horse = useMemo(() => {
    const mesh = new Mesh(shape(), new MeshBasicMaterial({ color: "#2b3036", side: 2, toneMapped: false }));
    mesh.scale.setScalar(SIZE);
    mesh.visible = false;
    return mesh;
  }, []);
  const it = useRef({ horse, rode: 0, since: -1, calls: 0, answers: 0 });
  useEffect(() => {
    if (import.meta.env.DEV) Object.assign(window, { cardFriend: it.current });
    return () => {
      horse.geometry.dispose();
      (horse.material as MeshBasicMaterial).dispose();
    };
  }, [horse]);
  useFrame((_, delta) => {
    const f = it.current, d = drive.current, dt = Math.min(delta, 0.05);
    f.horse.visible = riding && f.since >= 0;
    if (!riding) return;
    f.rode += dt;
    if (f.since < 0) {
      if (f.rode < AFTER) return;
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
    if (f.calls < CALLS.length && f.since > long + CALLS[f.calls]) {
      sound.whinny(f.calls ? 0.8 : 1);
      hear("horse", x, z, 3);
      if (f.calls++ === 0) onFound("Another horse has seen you!");
      if (f.calls === CALLS.length) setTimeout(() => sound.nicker(), 2300); // Naji answers
    }
    if (f.answers < ANSWERS.length && f.since > long + ANSWERS[f.answers]) {
      f.answers++;
      sound.answer();
      cry(x, z);
    }
  });
  return <primitive object={horse} />;
}
