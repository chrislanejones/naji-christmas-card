// Times the frames as they are drawn and hands them to steady.ts. What it decides goes to `eased` (what to leave out) and
// to the canvas (how sharp). This is the only place that changes either one. When nothing is left to leave out and it still
// can't be used, it says so (`onHopeless`).
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import { CUTS, eased, sharpest } from "../quality";
import { show } from "../show";
import { makeSteady, type Decision } from "../steady";

/** While developing: the last changes and why, as `cardEaseLog` in the console. */
const log: Decision[] = [];
const tell = (decision: Decision) => {
  log.push(decision);
  if (log.length > 50) log.shift();
  console.debug("quality:", decision.why, decision);
};

/** Draws less sharp, and leaves small things out, when a device can't keep up (steady.ts). `scene`: a new one takes a moment, which doesn't count. */
export function Ease({ sharp, onEase, onHopeless, still, scene }: { sharp: number; onEase: (sharp: number) => void; onHopeless: () => void; still: boolean; scene: string }) {
  const steady = useRef<ReturnType<typeof makeSteady>>(null);
  const idle = useRef(true), told = useRef(false);
  const { width, height } = useThree((state) => state.size), gl = useThree((state) => state.gl);
  useEffect(() => {
    steady.current ??= makeSteady({ sharp, most: sharpest(), cut: eased.cut, cuts: CUTS, tell: import.meta.env.DEV ? tell : undefined });
    if (import.meta.env.DEV) Object.assign(window, { cardSteady: steady.current, cardEased: eased, cardEaseLog: log }); // for tests
  }, [sharp]);
  useEffect(() => steady.current?.pause(2, true), [scene]);
  // The phone turned round, or the window is on another screen now.
  useEffect(() => {
    steady.current?.limit(sharpest());
    steady.current?.pause();
  }, [width, height]);
  useEffect(() => {
    const back = () => steady.current?.pause();
    const canvas = gl.domElement;
    document.addEventListener("visibilitychange", back);
    canvas.addEventListener("webglcontextrestored", back);
    return () => {
      document.removeEventListener("visibilitychange", back);
      canvas.removeEventListener("webglcontextrestored", back);
    };
  }, [gl]);
  useFrame((state, delta) => {
    const s = steady.current;
    if (!s) return;
    if (still || show.state === "closed" || show.state === "opening") return void (idle.current = true); // it only draws when asked, or it is still loading
    if (idle.current) s.pause();
    idle.current = false;
    if (s.frame(delta)) eased.cut = s.now.cut;
    if (s.hopeless() && !told.current) {
      told.current = true;
      onHopeless();
    }
    if (s.now.sharp === state.viewport.dpr) return;
    state.setDpr(s.now.sharp); // at once, before this frame is drawn, so nothing flashes
    onEase(s.now.sharp);
  }, -1);
  return null;
}
