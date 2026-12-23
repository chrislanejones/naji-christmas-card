// One clock for everything: the camera, Naji, the doors, the pen and the snow all read show.t. World's Farm calls `tick` once
// a frame, before anything else (priority -3), and nothing else moves show.t while the card runs.
import { CLEARED, peel, PEEL, show, TIME, unfold } from "../show";

type Now = {
  calm: boolean;
  /** Something still needs the clock once the greeting has settled: his last laps, or you, down there with him. */
  needed: boolean;
  /** About opens straight on its page (device.ts): no board turns over. */
  plain?: boolean;
};

/** One frame. Says what has just happened: a moment for the buttons, the words have settled, or About has been reached. */
export function tick(delta: number, { calm, needed, plain }: Now) {
  if (show.state === "waiting" && unfold.u >= 1) show.state = "playing";
  const before = show.t;
  const running = show.state === "playing" || (show.state === "done" && needed);
  if (running && !show.manual && !document.hidden) show.t += Math.min(delta, 0.1);

  const cue = (["invite", "cats"] as const).find((moment) => before < TIME[moment] && show.t >= TIME[moment]);
  const settled = show.state === "playing" && show.t >= TIME.end;
  if (settled) show.state = "done";
  if (show.state === "closed") show.t = 0;

  return { cue, settled, peeled: turnPage(calm ? 9 : Math.min(delta, 0.05), plain) };
}

/** About goes by wall time, like the cover's swing. True on the frame it gets there. */
function turnPage(dt: number, plain = false) {
  if (peel.on ? peel.u >= 1 : peel.u <= 0) return false;
  if (plain && !peel.on && peel.u > CLEARED) peel.u = CLEARED;
  peel.u = Math.min(1, Math.max(0, peel.u + (peel.on ? dt / PEEL.open : -dt / PEEL.shut)));
  if (plain && peel.on && peel.u >= CLEARED) peel.u = 1;
  return peel.u === 1;
}
