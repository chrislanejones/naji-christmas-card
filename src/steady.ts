// Keeps a 3D page smooth on any device by how it really runs, not by guessing. Tell it how long each frame took, and it
// says how sharp to draw and how many extras to leave out. It needs nothing from this card or from three.js, so it can
// go into another project as it is:
//
//   const steady = makeSteady({ sharp: 2, most: 2, cuts: 2 });
//   each frame:                       if (steady.frame(seconds)) use(steady.now.sharp, steady.now.cut);
//   loading, turned, back from a tab: steady.pause();         somewhere else to look at: steady.pause(2, true);
//
//   55 a second and up   for a while, and one step comes back: the extras first, then sharpness
//   40 to 54             fine as it is
//   30 to 39             a little less sharp
//   20 to 29             less sharp, and the first extras go
//   under 20             the rest of the extras go
//
// That is how fast it goes. The other thing it looks for is stutter: smooth, but with a gap of a tenth of a second or more
// again and again. Three of those in five seconds, and it tries leaving out one more lot of extras. If that doesn't help, the
// extras weren't the reason: they come back, and it leaves the stutter alone for a while.
/** Why something was changed, for whoever is looking into it. */
export type Decision = {
  why: "slow" | "stutter" | "no better" | "smooth again" | "too soon" | "screen's own pace";
  /** Frames a second, the odd hitch left out. Not known when it was the stutter that decided. */
  rate?: number;
  /** Gaps in these last seconds of drawing. */
  gaps: number;
  seconds: number;
  was: { sharp: number; cut: number };
  now: { sharp: number; cut: number };
};

type Options = {
  /** Pixels drawn for each one on the page, to begin with, and the most and least it may be. */
  sharp: number;
  most: number;
  least?: number;
  /** What is left out already. */
  cut?: number;
  /** How many lots of extras can be left out. */
  cuts?: number;
  /** Told of every change, with the reason. */
  tell?: (decision: Decision) => void;
};

const LOOK = 2; // seconds of frames for each decision
const REST = 1; // seconds to settle after a change
const CALM = 12; // seconds of smooth going before a step comes back
const STEP = 0.25;
const LONG = 0.4; // a frame this long says nothing about how fast the others are, unless several run together
const AWAY = 3; // and this long, the page wasn't being drawn at all
const GAP = 0.1; // what counts as a stutter
const SPAN = 5; // seconds in which to count them
const MANY = 3;
const HOLD = 30; // seconds to leave a stutter alone that leaving things out didn't help
const HARD = 15; // frames a second below which it can hardly be used

export function makeSteady({ sharp, most, least = 1, cut = 0, cuts = 2, tell }: Options) {
  const now = { sharp: Math.min(most, Math.max(least, sharp)), cut };
  const frames: number[] = [];
  let spent = 0, wait = REST, smooth = 0, long = 0, skip = false;
  let patience = CALM; // grows when a step that came back was too much
  let back: { sharp: number; cut: number; since: number } | null = null; // how it was before the last step came back, and seconds since
  let full = 60; // frames a second this screen gives. Some phones hold it to 30 to save the battery
  let before: { rate: number; sharp: number; cut: number; tries: number } | null = null; // as it was when it began to ease off

  // The gaps of the last few seconds: when each came, on a clock that only runs while it is drawing, and how much too long it was.
  const gapAt = new Float64Array(64), gapBy = new Float64Array(64);
  let clock = 0, begun = 0, gaps = 0;
  let trial: { count: number; by: number; cut: number } | null = null; // one more lot is left out, to see if the gaps get fewer
  let hold = 0, holdFor = HOLD;
  // Five seconds at a time, once there is nothing left to leave out.
  let hardFor = 0, hardFrames = 0, hard = 0;

  const clear = () => {
    frames.length = 0;
    spent = 0;
  };
  const forgetGaps = () => {
    gaps = 0;
    begun = clock;
  };
  const stutter = () => {
    let count = 0, by = 0;
    for (let i = Math.max(0, gaps - gapAt.length); i < gaps; i++) if (gapAt[i % gapAt.length] > clock - SPAN) {
      count++;
      by += gapBy[i % gapAt.length];
    }
    return { count, by };
  };
  const pause = (seconds = 2, elsewhere = false) => {
    clear();
    forgetGaps();
    smooth = long = 0;
    hardFor = hardFrames = hard = 0;
    trial = null;
    skip = true; // the next frame has all the time in it that it wasn't drawing
    wait = Math.max(wait, seconds);
    if (!elsewhere) return;
    hold = 0;
    holdFor = HOLD;
  };

  /** Everything changes here, so everything is told here. */
  function change(why: Decision["why"], to: { sharp?: number; cut?: number }, rate?: number) {
    const was = { ...now }, seconds = clock - begun, seen = stutter().count;
    Object.assign(now, to);
    clear();
    forgetGaps();
    smooth = 0;
    if (now.sharp === was.sharp && now.cut === was.cut) return false;
    wait = REST;
    tell?.({ why, rate, gaps: seen, seconds, was, now: { ...now } });
    return true;
  }
  /** The step that just came back was too much: it goes again, and stays away longer. */
  function tooSoon(rate?: number) {
    if (!back || back.since > 8) return false;
    const { sharp, cut } = back;
    back = null;
    patience = Math.min(240, patience * 2);
    return change("too soon", { sharp: Math.min(now.sharp, sharp), cut: Math.max(now.cut, cut) }, rate);
  }

  function decide(rate: number) {
    if (full === 30 && rate > 35) full = 60;
    // As far down as it goes and no quicker, at an even 30: that is the screen's own pace, so nothing was gained. Take it all back.
    if (before && before.tries >= 2 && now.sharp === least && rate > 28 && rate < 31.5 && rate < before.rate * 1.05) {
      full = 30;
      const { sharp, cut } = before;
      before = null;
      return change("screen's own pace", { sharp: Math.min(most, sharp), cut }, rate);
    }
    const of60 = (rate * 60) / full;
    if (of60 < 39.5) {
      smooth = 0;
      trial = null; // plainly slow: that comes first
      if (tooSoon(rate)) return true;
      before ??= { rate, ...now, tries: 0 };
      before.tries++;
      const slow = of60 < 29.5, crawl = of60 < 19.5;
      back = null;
      return change("slow", { sharp: Math.max(least, now.sharp - (slow ? 2 * STEP : STEP)), cut: slow ? Math.max(now.cut, crawl ? cuts : Math.min(1, cuts)) : now.cut }, rate);
    }
    before = null;
    if (of60 < 54.5) smooth = 0;
    else if (smooth >= patience && !trial) {
      const was = { ...now, since: 0 };
      if (!change("smooth again", now.cut > 0 ? { cut: now.cut - 1 } : { sharp: Math.min(most, now.sharp + STEP) }, rate)) return false;
      back = was;
      return true;
    }
    return false;
  }

  /** Smooth but for gaps, again and again. */
  function decideGaps() {
    if (!gaps && !trial) return false;
    const { count, by } = stutter();
    if (back && back.since < SPAN && count >= MANY) {
      trial = null;
      return tooSoon();
    }
    if (clock - begun < SPAN) return false;
    if (trial) {
      const { count: had, by: hadBy, cut } = trial;
      trial = null;
      if (count < had * 0.75 || by < hadBy * 0.75) return false; // it helped. If they are still many, the next lot is tried
      hold = holdFor;
      holdFor = Math.min(240, holdFor * 2);
      return change("no better", { cut });
    }
    if (count < MANY || hold > 0 || now.cut >= cuts) return false;
    const was = now.cut;
    change("stutter", { cut: now.cut + 1 });
    trial = { count, by, cut: was };
    back = null;
    return true;
  }

  return {
    now,
    /** One frame, in seconds. True when `now` has changed. */
    frame(seconds: number) {
      if (skip) {
        skip = false;
        return false;
      }
      if (seconds > LONG) long++;
      else long = 0;
      if (seconds > AWAY && long < 3) return false;
      if (wait > 0) {
        wait -= seconds;
        if (wait <= 0) forgetGaps();
        return false;
      }
      clock += seconds;
      smooth += seconds;
      hold -= seconds;
      if (back) back.since += seconds;
      if (seconds >= GAP) {
        gapAt[gaps % gapAt.length] = clock;
        gapBy[gaps % gapAt.length] = seconds - 1 / full;
        gaps++;
        if (stutter().count > 1) smooth = 0; // one ages out quietly
      }
      hardFor += seconds;
      hardFrames++;
      if (hardFor >= SPAN) {
        hard = now.sharp === least && now.cut === cuts && hardFrames / hardFor < HARD ? hard + 1 : 0;
        hardFor = hardFrames = 0;
      }
      // One long gap is a file arriving. Several running is a device that is truly that slow.
      if (seconds <= LONG || long >= 3) {
        spent += seconds;
        frames.push(seconds);
      }
      if (spent >= LOOK) {
        // The odd hitch doesn't count: the slowest one in twenty is left out.
        frames.sort((a, b) => a - b);
        const most = Math.max(1, Math.floor(frames.length * 0.95));
        let sum = 0;
        for (let i = 0; i < most; i++) sum += frames[i];
        clear();
        if (decide(most / sum)) return true;
      }
      return decideGaps();
    },
    /** Loading, turned round, back from another tab: what it knows is out of date, and what it chose stays. `elsewhere`: a new thing to look at, so a stutter may be tried again. */
    pause,
    /** The screen's own sharpness has changed. */
    limit(sharpest: number) {
      most = Math.max(least, sharpest);
      now.sharp = Math.min(now.sharp, most);
    },
    /** There is nothing left to leave out, and for ten seconds it has still been too slow to use. */
    hopeless: () => hard >= 2,
  };
}
