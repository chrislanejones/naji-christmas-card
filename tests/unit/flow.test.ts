import { describe, expect, it } from "vitest";
import { flow, shut, type Flow, type Step } from "../../src/page/flow";

const after = (steps: Step[], from: Flow = shut(true)) => steps.reduce(flow, from);
const greeting: Step[] = [{ type: "open" }, { type: "taken" }, { type: "ready" }, { type: "started", calm: false }, { type: "wreath gone" }, { type: "settled" }];

describe("where you are in the card", () => {
  it("is in one place at a time", () => {
    const riding = after([...greeting, { type: "go", place: "explore" }, { type: "look" }]);
    expect(riding).toMatchObject({ place: "explore", looking: true });
    expect(flow(riding, { type: "go", place: "about" })).toMatchObject({ place: "about", looking: false, fading: false });
  });

  it("closes from anywhere to a shut card that keeps what it has loaded", () => {
    for (const place of ["explore", "meet", "about"] as const) {
      const closed = after([...greeting, { type: "go", place }, { type: "arrived" }, { type: "close" }]);
      expect(closed).toEqual({ ...shut(true), ready: true });
    }
  });

  it("ignores what comes in late", () => {
    const back = after([...greeting, { type: "go", place: "about" }, { type: "back" }]);
    expect(flow(back, { type: "arrived" })).toBe(back); // the camera got to About as you left it
    expect(flow(back, { type: "look" })).toBe(back); // the barn, after going back to the card
    expect(flow(shut(true), { type: "taken" }).taken).toBe(false); // the 3D card, after closing
  });

  it("offers the still card once, and only while the farm is up", () => {
    expect(flow(shut(true), { type: "hopeless" }).offer).toBe(false);
    const riding = after([...greeting, { type: "go", place: "explore" }, { type: "hopeless" }]);
    expect(riding.offer).toBe(true);
    const on = after([{ type: "carry on" }, { type: "hopeless" }], riding);
    expect(on).toMatchObject({ offer: false, place: "explore", still: false });
    const still = flow(riding, { type: "still" });
    expect(still).toMatchObject({ still: true, failed: false, place: "card", offer: false });
    expect(flow(still, { type: "failed" })).toBe(still); // the 3D view going isn't a failure then
    expect(after([{ type: "retry" }, { type: "hopeless" }], still)).toMatchObject({ still: false, started: false, offer: false });
  });

  it("replays, and settles again", () => {
    const again = after([...greeting, { type: "fade" }, { type: "replay" }]);
    expect(again).toMatchObject({ started: true, settled: false, fading: false });
  });

  it("fades the wreath, or drops it at once with reduced motion", () => {
    expect(after([{ type: "open" }, { type: "started", calm: false }]).wreathGone).toBe(false);
    expect(after([{ type: "open" }, { type: "started", calm: true }]).wreathGone).toBe(true);
  });

  it("shows the picture when something fails, and loads it all again", () => {
    const failed = after([...greeting, { type: "go", place: "explore" }, { type: "failed" }]);
    expect(failed).toMatchObject({ failed: true, place: "card", open: true });
    expect(flow(failed, { type: "retry" })).toMatchObject({ failed: false, ready: false, started: false, settled: false, open: true });
    expect(shut(false).failed).toBe(true); // no 3D here
  });
});
