// The thumb pad for riding on a touch screen: push the knob the way you want him to go.
// It writes straight into `ride` (x right, z toward you), no React updates while you drag.
import { useRef, type PointerEvent } from "react";
import { ride } from "./ride";

const DEAD = 0.25; // a little slack in the middle, so a resting thumb doesn't move him

export function Pad() {
  const knob = useRef<HTMLSpanElement>(null);
  const thumb = useRef<number | null>(null); // the pointer that's steering

  const move = (e: PointerEvent<HTMLDivElement>) => {
    if (thumb.current !== e.pointerId) return;
    const box = e.currentTarget.getBoundingClientRect();
    const r = box.width / 2;
    let x = (e.clientX - box.left - r) / r;
    let z = (e.clientY - box.top - r) / r;
    const far = Math.hypot(x, z);
    if (far > 1) {
      x /= far;
      z /= far;
    }
    if (knob.current) knob.current.style.translate = `${x * r * 0.6}px ${z * r * 0.6}px`;
    const on = far > DEAD;
    ride.x = on ? x / Math.max(far, 1e-6) : 0;
    ride.z = on ? z / Math.max(far, 1e-6) : 0;
  };
  const end = (e: PointerEvent<HTMLDivElement>) => {
    if (thumb.current !== e.pointerId) return;
    thumb.current = null;
    ride.x = ride.z = 0;
    if (knob.current) knob.current.style.translate = "";
  };

  return (
    <div
      className="pad"
      aria-hidden="true"
      onPointerDown={(e) => {
        if (thumb.current !== null) return;
        thumb.current = e.pointerId;
        try {
          e.currentTarget.setPointerCapture(e.pointerId); // keep steering if the thumb slides off
        } catch {
          // no live pointer to capture: still steer while it's over the pad
        }
        move(e);
      }}
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={end}
      onLostPointerCapture={end}
    >
      <span ref={knob} />
    </div>
  );
}
