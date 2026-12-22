// The thumb pads for a touch screen: the left one rides him, push the knob the way you want him to go. The
// right one looks around while it is held, and lets the view go back to following him. They write straight into `ride` or `look` (x right, z toward you), no React updates.
import { useEffect, useRef, type PointerEvent } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Eye, LocateFixed } from "lucide-react";
import { look, ride } from "./ride";

const DEAD = 0.25; // a little slack in the middle, so a resting thumb doesn't move him
const STRAIGHT = 0.26; // and this far off straight up, down or across (about 15 degrees) still counts as straight
const straighten = (v: number) => (Math.sign(v) * Math.max(0, Math.abs(v) - STRAIGHT)) / (1 - STRAIGHT);

const send = (view: boolean, x: number, z: number, pace = 1) => void Object.assign(view ? look : ride, view ? { x, z } : { x, z, pace, thumb: x !== 0 || z !== 0 });

/** The thumb is off it: he stops, or the view follows him again, and the knob goes back to the middle. */
function letGo(view: boolean, thumb: { current: number | null }, knob: HTMLSpanElement | null) {
  thumb.current = null;
  send(view, 0, 0);
  if (knob) knob.style.translate = "";
}

/** `onUse`: it has been pushed. */
export function Pad({ view = false, onUse }: { view?: boolean; onUse?: () => void }) {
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
    // A small push rides him slowly, two thirds of the way out is a full gallop. Looking is finer near the middle.
    const out = (Math.min(1, far) - DEAD) / (1 - DEAD);
    const push = !on ? 0 : view ? out ** 1.3 : 1;
    const thumbs = Math.max(Math.hypot(x, z), 1e-6);
    x = straighten(x / thumbs);
    z = straighten(z / thumbs);
    const long = Math.max(Math.hypot(x, z), 1e-6);
    send(view, (x / long) * push, (z / long) * push, Math.min(1, 0.4 + out));
    if (on) onUse?.();
  };
  const end = (e: PointerEvent<HTMLDivElement>) => void (thumb.current === e.pointerId && letGo(view, thumb, knob.current));

  // The page may never hear the thumb come up: another app came in front, the phone was turned, or this pad is gone.
  useEffect(() => {
    const box = knob.current, drop = () => void (thumb.current !== null && letGo(view, thumb, box));
    const hidden = () => void (document.hidden && drop());
    let wide = window.innerWidth;
    const turned = () => {
      if (window.innerWidth !== wide) drop(); // not when only the browser's own bar slides away
      wide = window.innerWidth;
    };
    window.addEventListener("blur", drop);
    window.addEventListener("resize", turned);
    document.addEventListener("visibilitychange", hidden);
    return () => {
      drop();
      window.removeEventListener("blur", drop);
      window.removeEventListener("resize", turned);
      document.removeEventListener("visibilitychange", hidden);
    };
  }, [view]);

  return (
    <div
      className={view ? "pad pad-view" : "pad"}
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
      onPointerLeave={(e) => void (!e.currentTarget.hasPointerCapture(e.pointerId) && end(e))}
    >
      {!view && [ChevronUp, ChevronRight, ChevronDown, ChevronLeft].map((Arrow, i) => <Arrow key={i} className="pad-arrow" />)}
      <span ref={knob}>{view && <Eye />}</span>
    </div>
  );
}

/** Between the two pads: the view goes back to right behind him, as far off as it first was. */
export function ResetView() {
  return (
    <button className="reset-view" onClick={() => void (look.reset = true)}>
      <LocateFixed aria-hidden="true" />
      <span>Reset view</span>
    </button>
  );
}
