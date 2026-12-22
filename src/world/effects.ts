// What flies up and what you hear when his hooves or his shoulder meet something.
import { hear } from "../mood";
import type { Bits } from "../Bits";
import type { Drive } from "../Naji";
import { pop } from "../pop";
import { strong } from "../quality";
import { offRoad } from "../road";
import type { SceneData } from "../scene";
import { onHim } from "../settle";
import { sound } from "../sound";
import type { Ground } from "./ground";

export function makeEffects({ bits, ground, him, scene }: { bits: Bits; ground: Ground; him: Drive; scene: SceneData }) {
  let popped = 0; // how far the farm had grown on the last frame
  const foot = (x: number, z: number) => ground.get()?.height(x, z) || 0;
  const onBoards = (x: number, z: number) => Boolean(ground.get()?.inBarn(x, z) || ground.get()?.onTrailer(x, z)); // the barn's floor, or the trailer

  return {
    onBoards,

    /** Fast devices: snow shakes off each tree as it springs up out of the card. */
    growing(calm: boolean) {
      const now = pop.value, before = popped;
      popped = now;
      if (!strong || calm || now <= before || now - before > 0.2) return;
      for (const [x, z, r] of scene.solid.trees) {
        const when = 0.12 + 0.38 * Math.min(1, Math.max(0, (x + 17) / 34)) + 0.1; // ORDER.tree in slim.mjs, and a bit
        if (before < when && now >= when) bits.burst("snow", x, 2.2, z, r * 0.7, r * 0.7, 22, 0, -1.5);
      }
    },

    /** He ran into a tree, and its snow comes down, some of it on him. */
    treeSnow({ x, z, r, snow }: { x: number; z: number; r: number; snow: number }, vx: number, vz: number) {
      const wide = Math.max(0.45, r * 0.72), low = foot(x, z), many = strong ? 1 : 0.5;
      bits.burst("clumps", x, low + 2.1, z, wide, wide, Math.round(80 * snow * many), vx, vz);
      bits.burst("powder", x, low + 2.1, z, wide, wide, Math.round(150 * snow * many), vx, vz);
      onHim.value = Math.min(0.4, onHim.value + 0.12 * snow);
      sound.slide(snow);
    },

    /** He has stepped on a bush: its snow flies the way he goes. */
    trodOn(x: number, z: number, reach: number, way: number) {
      sound.bush(1);
      bits.burst("snow", x, foot(x, z) + 0.35, z, reach * 0.8, reach * 0.8, strong ? 26 : 12, Math.sin(way) * 0.8, Math.cos(way) * 0.8);
    },

    /** The martins' pole shakes, and they fly up. */
    martins(hard: number, x: number, z: number) {
      sound.martins(0.4 + 0.6 * hard);
      hear("birds", x, z, 3);
    },

    /** The sound of a hoof: it crunches in the snow, thuds on the road and knocks on the barn's floor. */
    hoof(hard: number) {
      const { at: { x, z }, yaw } = him, land = ground.get();
      const metal = land?.onTrailer(x, z) || land?.onTrailer(x + Math.sin(yaw) * 0.7, z + Math.cos(yaw) * 0.7);
      sound.step(hard, metal ? "metal" : onBoards(x, z) ? "barn" : offRoad(x, z) < 0.75 ? "road" : "snow");
    },

    /** Snow off his back as he shakes his head, to both sides. */
    shook({ x, y, z }: { x: number; y: number; z: number }, hard: number) {
      for (const way of [-1, 1]) bits.burst("flakes", x, y - 0.05, z, 0.16, 0.16, Math.round(70 * hard), way * Math.cos(him.yaw) * 3, -way * Math.sin(him.yaw) * 3);
      onHim.value *= 0.45;
    },
  };
}
export type Effects = ReturnType<typeof makeEffects>;
