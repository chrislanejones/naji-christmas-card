// How to ride him, and how to look round him: each goes away by itself 20 seconds after it first showed, or with its x.
import { Gamepad2, Rotate3d, Snail, X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import { level } from "../quality";

const HINT = 20_000; // ms
/** When each one goes. Leaving and coming back doesn't start it over. */
const until: Record<string, number> = {};

/** `byHand`: with its x, so the button that had the focus has gone. */
type Gone = (byHand: boolean) => void;

/** He has been looking at the nativity, and the hint wasn't there: now it has its 20 seconds. */
export const restartRideHint = () => void delete until.ride;

function Hint({ name, icon, children, onGone }: { name: string; icon: ReactNode; children: ReactNode; onGone: Gone }) {
  const gone = useRef(onGone);
  useEffect(() => {
    until[name] ??= performance.now() + HINT;
    const timer = setTimeout(() => gone.current(false), Math.max(0, until[name] - performance.now()));
    return () => clearTimeout(timer);
  }, [name]);
  return (
    <div className="hint-ride">
      {icon}
      <p>{children}</p>
      <button className="hide" aria-label="Hide this hint" onClick={() => onGone(true)}>
        <X />
      </button>
    </div>
  );
}

/** `onBarn`: there is something in the barn to go and see. `riding`: they have found the left pad, so now for the right one. */
export function RideHint({ riding, onBarn, onGone }: { riding: boolean; onBarn?: () => void; onGone: Gone }) {
  const things = level === 0 ? "" : onBarn ? " Knock the hay around and visit the hens." : " Go knock the hay around!";
  return (
    <Hint name="ride" icon={<Gamepad2 aria-hidden="true" />} onGone={onGone}>
      <span className="click">Arrow keys to ride, down to back up, down and a side to turn round.{things}</span>
      <span className="tap">{riding ? `Hold the right pad to look around.${things}` : "Push the left pad up to walk."}</span>
      {onBarn && (
        <button className="go" onClick={onBarn}>
          Visit the barn
        </button>
      )}
    </Hint>
  );
}

/** The farm runs too slowly here to be any fun. It stays until they choose. */
export function StillOffer({ onStill, onGone }: { onStill: () => void; onGone: () => void }) {
  return (
    <div className="hint-ride" role="status">
      <Snail aria-hidden="true" />
      <p>
        Running slowly?
        <button className="go" onClick={onStill}>
          View still card
        </button>
      </p>
      <button className="hide" aria-label="Keep the moving card" onClick={onGone}>
        <X />
      </button>
    </div>
  );
}

export function MeetHint({ onGone }: { onGone: Gone }) {
  return (
    <Hint name="view" icon={<Rotate3d aria-hidden="true" />} onGone={onGone}>
      <span className="click">Drag to go round him, or use the arrow keys. Scroll to come closer.</span>
      <span className="tap">Slide your thumb to go round him. Pinch to come closer.</span>
    </Hint>
  );
}
