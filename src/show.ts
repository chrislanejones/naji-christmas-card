// The card's one clock, shared by the page and the 3D scene. No three.js here, so the cover
// can use it without loading the 3D code.

/**
 * How many times he goes round after the first run, hopping the field fence each time. On the
 * last one he stops at the water trough. The camera plan needs at least 2 (lap 2 is the close-ups).
 */
export const LAPS = 3;

/**
 * The order of things, in seconds from the moment the card has opened (the cover's swing comes
 * before, see card.ts). One time round the farm takes 10.76 s.
 */
export const TIME = {
  grow: 2.0, // the farm grows up out of the card
  run: 3.0, // he sets off from the barn aisle
  ramp: 1.0, // and is at a full gallop a second later
  doors: 2.4, // the barn doors start to slide open
  doorsOpen: 3.4, // and are fully open
  rise: 16.6, // as he hops the field fence the camera starts its slow hover over the words
  over: 21.6, // straight above them
  write: 12.5, // the pen starts on "Merry Christmas" a second or so after the whole hill comes into view
  top: 4.6, // seconds of ink for the top line
  pause: 0.35,
  low: 4.75, // and for "from Chris, Becky, Naji and the cats"
  end: 26.0, // settled on the words. The clock keeps going while he runs his last laps.
};

/** How much is written at time t: 0 nothing, 1 the top line, 2 both lines. */
export function written(t: number) {
  const a = (t - TIME.write) / TIME.top;
  const b = (t - TIME.write - TIME.top - TIME.pause) / TIME.low;
  return Math.min(1, Math.max(0, a)) + Math.min(1, Math.max(0, b));
}

/**
 * closed: behind the cover. opening: opened, the wreath loader is filling.
 * waiting: the wreath is full, the clock starts on the next frame.
 * playing: the clock runs. done: settled on the words, holding, while he finishes his laps.
 */
export type Show = {
  t: number;
  state: "closed" | "opening" | "waiting" | "playing" | "done";
  /** Set by tests and the video recorder: the clock then only moves when t is set. */
  manual: boolean;
};

/** One card on the page, so one show. */
export const show: Show = { t: 0, state: "closed", manual: false };

/**
 * Opening the card: 0 shut (its cover standing a little open) to 1 lying open. Wall time, before
 * the show's clock starts (see card.ts). `hold` is how long it stays shut first (Replay). Here so the page can reset it without loading three.js.
 */
export const unfold = { u: 0, hold: 0 };

/**
 * About: it all dissolves to white and the farm goes, then the board's right half (taped, not glued) turns over onto the
 * left, with the battery and the chip on its underside. The camera zooms in on the page it leaves bare, where About is.
 * u goes 0 to 1 while `on`, and back when not.
 */
export const peel = { on: false, u: 0 };
/** Seconds to go there, and to come back. */
export const PEEL = { open: 2.4, shut: 1.8 };
/** All white here: the farm and the bare board change places, unseen. Fractions of u. */
export const WHITE = 0.2;
/** The white has cleared by here, and the board turns. */
export const TURN = { from: 0.32, to: 0.86 };
/** How much of the view still shows through the white: 1 all of it, 0 none. */
export const clear = (u: number) => Math.min(1, Math.max(0, Math.abs(u - WHITE) / 0.17 - 0.12) / 0.88);
