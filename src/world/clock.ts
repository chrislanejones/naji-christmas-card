// One clock for everything: the camera, Naji, the doors, the pen and the snow all read show.t. World's Farm calls `tick` once
// a frame, before anything else (priority -3), and nothing else moves show.t while the card runs.
import { peel, PEEL, show, TIME, unfold } from "../show";

type Now = {
  calm: boolean;
  /** Something still needs the clock once the greeting has settled: his last laps, or you, down there with him. */
  needed: boolean;
};

/** One frame. Says what has just happened: the words have settled, or About has been reached. */
export function tick(delta: number, { calm, needed }: Now) {
  if (show.state === "waiting" && unfold.u >= 1) show.state = "playing";
  const running = show.state === "playing" || (show.state === "done" && needed);
  if (running && !show.manual && !document.hidden) show.t += Math.min(delta, 0.1);

  const settled = show.state === "playing" && show.t >= TIME.end;
  if (settled) show.state = "done";
  if (show.state === "closed") show.t = 0;

  return { settled, peeled: turnPage(calm ? 9 : Math.min(delta, 0.05)) };
}

/** About goes by wall time, like the cover's swing. True on the frame it gets there. */
function turnPage(dt: number) {
  if (peel.on ? peel.u >= 1 : peel.u <= 0) return false;
  peel.u = Math.min(1, Math.max(0, peel.u + (peel.on ? dt / PEEL.open : -dt / PEEL.shut)));
  return peel.u === 1;
}
