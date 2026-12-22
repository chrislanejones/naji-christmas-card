// Where you are in the card, as one value that only `flow` changes. No React and no browser here, so every step can be tested.
// The clock and the camera are not in it: those change every frame (show.ts).

/** The card itself, riding him, standing with him, or About. Only one at a time. */
export type Place = "card" | "explore" | "meet" | "about";

export type Flow = {
  open: boolean;
  /** The picture card is shown instead: no 3D here, or something didn't load. */
  failed: boolean;
  /** The farm is loaded and its shaders are built. */
  ready: boolean;
  /** The show has started, and the wreath fades. */
  started: boolean;
  /** The wreath has faded out. */
  wreathGone: boolean;
  /** The 3D card has taken over from the page's own closed one. */
  taken: boolean;
  /** The words are written, and the camera rests on them. */
  settled: boolean;
  place: Place;
  /** About: the camera has reached the page, and its words can show. */
  arrived: boolean;
  /** Explore: at the rope in the barn, looking at Grandma's nativity. */
  looking: boolean;
  /** The farm is faded out for a moment, and comes back somewhere else. */
  fading: boolean;
};

export type Step =
  | { type: "open" | "close" | "ready" | "wreath gone" | "taken" | "settled" | "failed" | "retry" | "arrived" | "fade" | "replay" | "look" | "looked" | "back" }
  /** `calm`: reduced motion. The wreath goes at once. */
  | { type: "started"; calm: boolean }
  | { type: "go"; place: Exclude<Place, "card"> };

const atCard = { place: "card", arrived: false, looking: false, fading: false } as const;
const unplayed = { started: false, wreathGone: false, settled: false } as const;

export const shut = (has3D: boolean): Flow => ({ open: false, failed: !has3D, ready: false, taken: false, ...unplayed, ...atCard });

export function flow(now: Flow, step: Step): Flow {
  switch (step.type) {
    case "open":
      return { ...now, ...unplayed, open: true };
    case "close":
      return { ...now, ...unplayed, ...atCard, open: false, taken: false }; // what is loaded stays loaded
    case "ready":
      return { ...now, ready: true };
    case "started":
      return { ...now, started: true, wreathGone: now.wreathGone || step.calm };
    case "wreath gone":
      return { ...now, wreathGone: true };
    case "taken":
      return now.open ? { ...now, taken: true } : now;
    case "settled":
      return { ...now, settled: true };
    case "failed":
      return { ...now, ...atCard, failed: true };
    case "retry":
      return { ...now, ...unplayed, failed: false, ready: false };
    case "go":
      return { ...now, ...atCard, place: step.place };
    case "back":
      return { ...now, ...atCard };
    case "arrived":
      return now.place === "about" ? { ...now, arrived: true } : now;
    case "fade":
      return { ...now, fading: true };
    case "replay":
      return { ...now, settled: false, fading: false };
    case "look":
      return now.place === "explore" ? { ...now, looking: true, fading: false } : now;
    case "looked":
      return { ...now, looking: false };
  }
}
