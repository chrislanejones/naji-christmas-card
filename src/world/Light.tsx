// The light on Naji alone: the farm has its own painted in. It follows him, and changes with where he is.
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import { Color, Object3D, type DirectionalLight, type HemisphereLight } from "three";
import { air, SUN } from "../air";
import type { Bits } from "../Bits";
import { glow } from "../glow";
import { open, tank } from "../ice";
import type { Drive } from "../Naji";
import { eased, level, shadowSize, strong } from "../quality";
import { smooth } from "../scene";
import { onHim } from "../settle";
import { show } from "../show";

/** The light on Naji: with the card on its table, and out on the farm in the afternoon. */
const NOON = { sun: new Color("#fff3e2"), sky: new Color("#e4eefa"), snow: new Color("#b9b2a6") };
const LATE = { sun: new Color("#ffe2b5"), sky: new Color("#cfe0f0"), snow: new Color("#c6ccd6") };
/** And in the barn, where nothing is lit: what comes in at the doorway, and back off the red walls. */
const BARN = { sun: new Color("#f0e2d0"), sky: new Color("#d6d6d8"), snow: new Color("#8f6a55") };

/** Sunlight for Naji alone, from where Blender's sun is, with a tight shadow that follows him. */
export function Light({ at, inside, shade, bits }: { at: { current: Drive }; bits: Bits; inside: (x: number, z: number) => boolean; shade: (x: number, z: number) => number }) {
  const sun = useRef<DirectionalLight>(null), sky = useRef<HemisphereLight>(null);
  const aim = useMemo(() => new Object3D(), []);
  const odd = useRef(false), deep = useRef(0);
  useFrame((_, delta) => {
    const light = sun.current;
    if (!light || !sky.current) return;
    // Out on the farm it is late afternoon: deeper sun, bluer sky, and more light back up off the snow.
    const { x, z } = at.current.at;
    const dim = (deep.current += (shade(x, z) - deep.current) * Math.min(1, delta * 4));
    light.color.copy(NOON.sun).lerp(LATE.sun, air.value).lerp(BARN.sun, dim);
    light.intensity = 2.6 + 0.3 * air.value - 1.3 * dim;
    sky.current.intensity = 1.5 + 0.35 * air.value - 0.35 * dim;
    sky.current.color.copy(NOON.sky).lerp(LATE.sky, air.value).lerp(BARN.sky, dim);
    sky.current.groundColor.copy(NOON.snow).lerp(LATE.snow, air.value).lerp(BARN.snow, dim);
    glow.uOut.value += ((inside(x, z) ? 0 : 1) - glow.uOut.value) * Math.min(1, delta * 5);
    glow.uTime.value += Math.min(0.1, delta);
    // Snow gathers on his back in a minute or so, and is gone a few strides into a gallop.
    const { full } = at.current, out = !inside(x, z);
    if (show.state === "opening" || show.state === "closed") onHim.value = 0;
    else if (full > 0.85) {
      onHim.value *= 1 - Math.min(1, delta * 0.9);
      // It rolls off his back and his blanket in clumps, behind him as he goes.
      if (level > 0 && onHim.value > 0.08 && Math.random() < delta * (strong ? 22 : 10)) {
        const { y } = at.current.at, yaw = at.current.yaw, long = 0.5 - Math.random() * 1.1;
        bits.burst("dust", x + Math.sin(yaw) * long, y + 1.35, z + Math.cos(yaw) * long, 0.24, 0.24, 3, Math.sin(yaw) * 4, Math.cos(yaw) * 4);
      }
    }
    else if (out) onHim.value += (0.4 - onHim.value) * (1 - Math.exp(-Math.min(0.1, delta) / 38));
    glow.uIce.value = strong && open.broken.value < 1 && tank.spilt.value < 0.5 ? air.value * smooth((3.4 - Math.hypot(x - tank.at.x, z - tank.at.z)) / 1.4) : 0;
    glow.uTank.value.copy(tank.at).y += 0.57;
    // Slow frames: his shadow is drawn every second one.
    const { shadow } = light;
    shadow.autoUpdate = eased.cut < 2;
    if (!shadow.autoUpdate) shadow.needsUpdate = odd.current = !odd.current;
    aim.position.copy(at.current.at);
    aim.updateMatrixWorld();
    light.target = aim;
    light.position.copy(at.current.at).addScaledVector(SUN, 12);
  });
  return (
    <>
      <directionalLight ref={sun} castShadow shadow-mapSize={shadowSize} shadow-normalBias={0.03}>
        <orthographicCamera attach="shadow-camera" args={[-2.6, 2.6, 2.6, -2.6, 2, 26]} />
      </directionalLight>
      <hemisphereLight ref={sky} />
    </>
  );
}
