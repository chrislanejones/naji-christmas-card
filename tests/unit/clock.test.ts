import { beforeEach, describe, expect, it } from "vitest";
import { closeShow, openShow, peel, PEEL, retryShow, show, skipShow, startShow, TIME, unfold, written } from "../../src/show";
import { tick } from "../../src/world/clock";

const FRAME = 1 / 60;
const usual = { calm: false, needed: false };
const run = (seconds: number, now = usual) => {
  const seen = { settled: 0, peeled: 0 };
  for (let i = 0; i < Math.round(seconds / FRAME); i++) {
    const { settled, peeled } = tick(FRAME, now);
    seen.settled += Number(settled);
    seen.peeled += Number(peeled);
  }
  return seen;
};
/** Open, loaded, and the cover has swung. */
const playing = () => {
  openShow(false);
  startShow();
  unfold.u = 1;
};

beforeEach(() => {
  closeShow();
  show.manual = false;
  unfold.u = 0;
  Object.assign(document, { hidden: false });
});

describe("the clock", () => {
  it("waits for the farm, and then for the cover", () => {
    openShow(false);
    unfold.u = 1;
    run(1);
    expect(show).toMatchObject({ state: "opening", t: 0 });
    unfold.u = 0.5;
    startShow();
    run(1);
    expect(show).toMatchObject({ state: "waiting", t: 0 });
    unfold.u = 1;
    run(1);
    expect(show.state).toBe("playing");
    expect(show.t).toBeCloseTo(1, 1);
  });

  it("says once that the greeting has settled, and stops there", () => {
    playing();
    expect(run(TIME.end + 2).settled).toBe(1);
    expect(show.state).toBe("done");
    expect(show.t).toBeCloseTo(TIME.end, 1);
  });

  it("goes on after the greeting while something still needs it", () => {
    playing();
    skipShow();
    run(3, { calm: false, needed: true });
    expect(show.t).toBeGreaterThan(TIME.end + 2.5);
  });

  it('says when the C is started and when "cats" is, once each', () => {
    playing();
    const heard: string[] = [];
    while (show.state !== "done") {
      const { cue } = tick(FRAME, usual);
      if (cue) heard.push(`${cue} ${show.t.toFixed(1)}`);
    }
    expect(heard).toEqual([`invite ${TIME.invite.toFixed(1)}`, `cats ${TIME.cats.toFixed(1)}`]);
  });

  it("stands still in another tab, and while a test holds it", () => {
    playing();
    run(1);
    const { t } = show;
    Object.assign(document, { hidden: true });
    run(5);
    Object.assign(document, { hidden: false });
    show.manual = true;
    run(5);
    expect(show.t).toBe(t);
  });

  it("goes on from where it was after a long hitch", () => {
    playing();
    tick(8, usual);
    expect(show.t).toBeCloseTo(0.1);
  });

  it("opens on the greeting with reduced motion", () => {
    openShow(true);
    startShow();
    expect(tick(FRAME, { calm: true, needed: false }).settled).toBe(true);
    expect(show.state).toBe("done");
  });
});

describe("restart, and try again", () => {
  it("closes to a card that opens like new", () => {
    playing();
    run(4);
    peel.on = true;
    peel.u = 1; // also from About
    closeShow();
    run(1);
    expect(show).toMatchObject({ state: "closed", t: 0 });
    expect(peel).toEqual({ on: false, u: 0 });
  });

  it("does not start a closed card when its files come in", () => {
    startShow();
    expect(show.state).toBe("closed");
  });

  it("tries again behind an open card or a closed one", () => {
    retryShow(true, false);
    expect(show.state).toBe("opening");
    retryShow(false, false);
    expect(show.state).toBe("closed");
  });
});

describe("About", () => {
  it("gets there once, in its own time, and comes back", () => {
    peel.on = true;
    expect(run(PEEL.open + 1).peeled).toBe(1);
    expect(peel.u).toBe(1);
    peel.on = false;
    expect(run(PEEL.shut + 1).peeled).toBe(0);
    expect(peel.u).toBe(0);
  });

  it("only goes white and clears again on a phone, both ways", () => {
    const seconds = (on: boolean) => {
      peel.on = on;
      let n = 0;
      while (peel.u !== (on ? 1 : 0)) {
        tick(FRAME, { calm: false, needed: false, plain: true });
        if (++n > 600) throw new Error("It never gets there");
        expect(peel.u <= 0.42 || peel.u === 1).toBe(true); // nothing in between, where the board would turn over
      }
      return n * FRAME;
    };
    expect(seconds(true)).toBeLessThan(1.1);
    expect(seconds(false)).toBeLessThan(1.1);
  });

  it("is there at once with reduced motion", () => {
    peel.on = true;
    expect(tick(FRAME, { calm: true, needed: false }).peeled).toBe(true);
  });
});

it("writes one line, and then the other", () => {
  expect(written(TIME.write)).toBe(0);
  expect(written(TIME.write + TIME.top + TIME.pause / 2)).toBe(1);
  expect(written(TIME.end)).toBe(2);
});
