// Keeps a 3D page smooth on any device by how it really runs, not by guessing. Tell it how long each frame took, and it
// says how sharp to draw and how many extras to leave out. It needs nothing from this card or from three.js, so it can
// go into another project as it is:
//
//   const steady = makeSteady({ sharp: 2, most: 2, cuts: 2 });
//   each frame:                       if (steady.frame(seconds)) use(steady.now.sharp, steady.now.cut);
//   loading, turned, back from a tab: steady.pause();
//
//   55 a second and up   for a while, and one step comes back: the extras first, then sharpness
//   40 to 54             fine as it is
//   30 to 39             a little less sharp
//   20 to 29             less sharp, and the first extras go
//   under 20             the rest of the extras go
type Options = {
  /** Pixels drawn for each one on the page, to begin with, and the most and least it may be. */
  sharp: number;
  most: number;
  least?: number;
  /** How many lots of extras can be left out. */
  cuts?: number;
};

const LOOK = 2; // seconds of frames for each decision
const REST = 1; // seconds to settle after a change
const CALM = 12; // seconds of smooth going before a step comes back
const STEP = 0.25;

export function makeSteady({ sharp, most, least = 1, cuts = 2 }: Options) {
  const now = { sharp: Math.min(most, Math.max(least, sharp)), cut: 0 };
  const frames: number[] = [];
  let spent = 0, wait = REST, smooth = 0, hitches = 0;
  let patience = CALM; // grows when a step that came back was too much
  let since = Infinity; // seconds since a step came back
  let full = 60; // frames a second this screen gives. Some phones hold it to 30 to save the battery
  let before: { rate: number; sharp: number; cut: number; tries: number } | null = null; // as it was when it began to ease off

  const clear = () => {
    frames.length = 0;
    spent = 0;
  };
  const pause = (seconds = 2) => {
    clear();
    smooth = hitches = 0;
    wait = Math.max(wait, seconds);
  };

  function decide(rate: number) {
    if (full === 30 && rate > 35) full = 60;
    // As far down as it goes and no quicker, at an even 30: that is the screen's own pace, so nothing was gained. Take it all back.
    if (before && before.tries >= 2 && now.sharp === least && rate > 28 && rate < 31.5 && rate < before.rate * 1.05) {
      full = 30;
      Object.assign(now, { sharp: before.sharp, cut: before.cut });
      before = null;
      return true;
    }
    const of60 = (rate * 60) / full, was = { ...now };
    if (of60 < 39.5) {
      smooth = 0;
      before ??= { rate, ...was, tries: 0 };
      before.tries++;
      const slow = of60 < 29.5, crawl = of60 < 19.5;
      now.sharp = Math.max(least, now.sharp - (slow ? 2 * STEP : STEP));
      if (slow) now.cut = Math.max(now.cut, crawl ? cuts : Math.min(1, cuts));
      if (since < 20) patience = Math.min(240, patience * 2);
      since = Infinity;
    } else {
      before = null;
      if (of60 < 54.5) smooth = 0;
      else if (smooth >= patience) {
        smooth = 0;
        if (now.cut > 0) now.cut--;
        else now.sharp = Math.min(most, now.sharp + STEP);
        since = 0;
      }
    }
    return now.sharp !== was.sharp || now.cut !== was.cut;
  }

  return {
    now,
    /** One frame, in seconds. True when `now` has changed. */
    frame(seconds: number) {
      // One long gap is a file arriving or another tab. Several running is a device that is truly that slow.
      if (seconds > 0.4 && ++hitches < 3) {
        clear();
        return false;
      }
      if (seconds <= 0.4) hitches = 0;
      if (wait > 0) {
        wait -= seconds;
        return false;
      }
      since += seconds;
      smooth += seconds;
      spent += seconds;
      frames.push(seconds);
      if (spent < LOOK) return false;
      // The odd hitch doesn't count: the slowest one in twenty is left out.
      frames.sort((a, b) => a - b);
      const most = Math.max(1, Math.floor(frames.length * 0.95));
      let sum = 0;
      for (let i = 0; i < most; i++) sum += frames[i];
      clear();
      const changed = decide(most / sum);
      if (changed) wait = REST;
      return changed;
    },
    pause,
    /** The screen's own sharpness has changed. */
    limit(sharpest: number) {
      most = Math.max(least, sharpest);
      now.sharp = Math.min(now.sharp, most);
    },
  };
}
