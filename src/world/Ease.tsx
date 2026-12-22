// Times the frames as they are drawn and hands them to steady.ts. What it decides goes to `eased` (what to leave out) and
// to the canvas (how sharp). This is the only place that changes either one.
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import { CUTS, eased, sharpest } from "../quality";
import { show } from "../show";
import { makeSteady } from "../steady";

/** Draws less sharp, and leaves small things out, when a device can't keep up (steady.ts). `scene`: a new one takes a moment, which doesn't count. */
export function Ease({ sharp, onEase, still, scene }: { sharp: number; onEase: (sharp: number) => void; still: boolean; scene: string }) {
  const steady = useRef<ReturnType<typeof makeSteady>>(null);
  const { width, height } = useThree((state) => state.size);
  useEffect(() => {
    steady.current ??= makeSteady({ sharp, most: sharpest(), cuts: CUTS });
    if (import.meta.env.DEV) Object.assign(window, { cardSteady: steady.current, cardEased: eased }); // for tests
  }, [sharp]);
  // A new scene, or the phone turned round.
  useEffect(() => {
    steady.current?.limit(sharpest());
    steady.current?.pause();
  }, [scene, width, height]);
  useEffect(() => {
    const back = () => steady.current?.pause();
    document.addEventListener("visibilitychange", back);
    return () => document.removeEventListener("visibilitychange", back);
  }, []);
  useFrame((state, delta) => {
    const s = steady.current;
    if (!s || still || show.state === "closed" || show.state === "opening") return; // it only draws when asked, or it is still loading
    if (!s.frame(delta)) return;
    eased.cut = s.now.cut;
    if (s.now.sharp === state.viewport.dpr) return;
    state.setDpr(s.now.sharp); // at once, before this frame is drawn, so nothing flashes
    onEase(s.now.sharp);
  }, -1);
  return null;
}
