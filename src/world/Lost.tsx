// The graphics chip can drop everything it holds: another app needed it, or the phone slept. Mostly it gives it back at once and
// three.js carries on. When it doesn't, the page shows the picture instead of a blank card.
import { useThree } from "@react-three/fiber";
import { useEffect } from "react";

const PATIENCE = 5000; // ms

export function Lost({ onLost }: { onLost: () => void }) {
  const gl = useThree((state) => state.gl), invalidate = useThree((state) => state.invalidate);
  useEffect(() => {
    const canvas = gl.domElement;
    let timer = 0;
    const lost = () => {
      clearTimeout(timer);
      timer = window.setTimeout(onLost, PATIENCE);
    };
    const found = () => {
      clearTimeout(timer);
      invalidate();
    };
    canvas.addEventListener("webglcontextlost", lost);
    canvas.addEventListener("webglcontextrestored", found);
    return () => {
      clearTimeout(timer);
      canvas.removeEventListener("webglcontextlost", lost);
      canvas.removeEventListener("webglcontextrestored", found);
    };
  }, [gl, invalidate, onLost]);
  return null;
}
