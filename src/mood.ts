// What Naji knows of what goes on around him, and what he is about to do. The hens, the other horse and the icicles write it,
// he reads it (alive.ts), and his breath (Vapors.tsx) and the snow on him follow.
import { Vector3 } from "three";

export type Heard = "hens" | "horse" | "ice" | "birds" | "cluck";

export const mood = {
  /** You have come to meet him (Meet Naji). */
  visit: false,
  /** Something he stands and looks at: Grandma's nativity, over the rope. */
  gaze: null as Vector3 | null,
  /** He goes at a walk. */
  walking: false,
  /** The last sound near him: what, where, and how many seconds ago. */
  heard: { what: "cluck" as Heard, at: new Vector3(), ago: 1e3 },
  /** How full his chest is: 0 breathed out, 1 breathed in. */
  chest: { value: 0 },
  /** How far his eyelids are down: 0 open, 1 shut. */
  lids: { value: 0 },
  /** Set to the seconds he should blow for, and whether you hear it. Vapors takes it up. */
  blow: 0,
  /** Vapors counts these up: he has just snorted. */
  snorts: 0,
  /** He whinnies: seconds of it left. */
  cries: 0,
  /** Whether there is room there for his nose, down at the ground. World knows. */
  room: null as ((x: number, z: number) => boolean) | null,
  /** He shook his head: throws the snow on him off. World does. */
  shook: null as ((head: Vector3, hard: number) => void) | null,
};

export function hear(what: Heard, x: number, z: number, y = 0.4) {
  const { heard } = mood;
  // A small sound does not take his ears off a big one.
  if (what === "cluck" && heard.what !== "cluck" && heard.ago < 4) return;
  heard.what = what;
  heard.at.set(x, y, z);
  heard.ago = 0;
}

/** Seconds a breath takes, standing, and how full he is at any time in it. He breathes out over the first third. */
export const BREATH = 3.4;
export const OUT = 0.3;
export function fullness(t: number) {
  const p = (((t / BREATH) % 1) + 1) % 1, ease = (k: number) => k * k * (3 - 2 * k);
  return p < OUT ? 1 - ease(p / OUT) : ease(Math.min(1, Math.max(0, (p - OUT - 0.06) / 0.5)));
}
