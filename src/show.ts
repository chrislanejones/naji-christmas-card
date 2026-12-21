// The card's one clock, shared by the page and the 3D scene. No three.js here, so the cover
// can use it without loading the 3D code.

/**
 * How many times he goes round after the first run, hopping the field fence each time. On the
 * last one he stops at the water trough. The camera plan needs at least 2 (lap 2 is the close-ups).
 */
export const LAPS = 3;

/**
 * The order of things, in seconds from the moment the card opens. One time round the farm takes
 * 10.76 s, so everything after the close-ups is the Scene 2 timing plus that.
 */
export const TIME = {
  run: 3.0, // he sets off from the barn aisle
  ramp: 1.0, // and is at a full gallop a second later
  doors: 2.4, // the barn doors start to slide open
  doorsOpen: 3.4, // and are fully open
  rise: 23.1, // the camera starts to climb as he crests the hill on lap 2
  write: 24.8, // the pen starts on "Merry Christmas", once the camera is up off the ground
  top: 3.0, // seconds of ink for the top line
  pause: 0.3,
  low: 2.4, // and for "from Chris, Becky and Naji"
  god: 27.0, // high over the farm, as he hops the fence a second time
  turn: 29.4, // the last tilt toward the words
  end: 32.8, // settled: the words fill the card. The clock keeps going while he runs his last laps.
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
