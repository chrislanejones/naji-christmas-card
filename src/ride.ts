// Riding Naji in Explore: the arrow keys, WASD and the thumb pad all write one direction on the
// screen here (x right, z toward you), and the farm reads it every frame. No React updates.
import { useEffect } from "react";
import type { Heading } from "./Naji";

export const ride: Heading & { thumb: boolean; pace: number } = { x: 0, z: 0, thumb: false, pace: 1 }; // `thumb`: from the pad, where back means turn round. `pace`: a small push is slower
/** The second pad, on touch screens: looks around for as long as it is held (x right, z down). The further it is pushed, the further round. */
export const look: Heading & { reset: boolean } = { x: 0, z: 0, reset: false }; // `reset`: swing back to right behind him

const KEYS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  a: [-1, 0],
  d: [1, 0],
  w: [0, -1],
  s: [0, 1],
};

/** Arrow keys and WASD, while `on`. */
export function useRideKeys(on: boolean) {
  useEffect(() => {
    if (!on) return;
    const down = new Set<string>();
    const update = () => {
      let x = 0;
      let z = 0;
      for (const key of down) {
        x += KEYS[key][0];
        z += KEYS[key][1];
      }
      ride.x = Math.sign(x);
      ride.z = Math.sign(z);
      ride.pace = 1;
    };
    const name = (e: KeyboardEvent) => (e.key.length === 1 ? e.key.toLowerCase() : e.key);
    const press = (e: KeyboardEvent) => {
      if (!(name(e) in KEYS) || e.altKey || e.ctrlKey || e.metaKey) return;
      e.preventDefault();
      down.add(name(e));
      update();
    };
    const release = (e: KeyboardEvent) => {
      down.delete(name(e));
      update();
    };
    const drop = () => {
      down.clear();
      look.x = look.z = 0;
      look.reset = false;
      update();
    };
    window.addEventListener("keydown", press);
    window.addEventListener("keyup", release);
    window.addEventListener("blur", drop);
    return () => {
      window.removeEventListener("keydown", press);
      window.removeEventListener("keyup", release);
      window.removeEventListener("blur", drop);
      drop();
    };
  }, [on]);
}
