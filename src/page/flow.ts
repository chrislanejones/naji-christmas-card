// Where you are in the card, as one value that only `flow` changes. No React and no browser here, so every step can be tested.
// The clock and the camera are not in it: those change every frame (show.ts).

/** The card itself, riding him, standing with him, or About. Only one at a time. */
export type Place = "card" | "explore" | "meet" | "about";

export type Flow = {
  open: boolean;
  /** The picture card is shown instead: no 3D here, or something didn't load. */
  failed: boolean;
  /** They chose the picture card, because the farm ran too slowly here. Nothing is wrong, and they can go back. */
  still: boolean;
  /** Offering them that. Once is enough: `offered` stays on. */
  offer: boolean;
  offered: boolean;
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
  /** The Explore button is up already, before the others: from the C of "Christmas" on. */
  invited: boolean;
  /** All the buttons are up: from the word "cats" on. */
  all: boolean;
  /** The ring that flashes round Explore as they come up. Once. */
  ring: "not yet" | "on" | "over";
  place: Place;
  /** About: the camera has reached the page, and its words can show. */
  arrived: boolean;
  /** Explore: at the rope in the barn, looking at Grandma's nativity. */
  looking: boolean;
  /** The farm is faded out for a moment, and comes back somewhere else. */
  fading: boolean;
};

export type Step =
  | { type: "open" | "close" | "ready" | "wreath gone" | "taken" | "invite" | "cats" | "rung" | "settled" | "failed" | "retry" | "arrived" | "fade" | "look" | "looked" | "back" }
  /** It runs too slowly to use, they don't mind, or they would rather have the picture. */
  | { type: "hopeless" | "carry on" | "still" }
  /** `calm`: reduced motion. The wreath goes at once. */
  | { type: "started"; calm: boolean }
  | { type: "go"; place: Exclude<Place, "card"> };

const atCard = { place: "card", arrived: false, looking: false, fading: false } as const;
const unplayed = { started: false, wreathGone: false, settled: false, invited: false, all: false, ring: "not yet" } as const;

export const shut = (has3D: boolean): Flow => ({ open: false, failed: !has3D, ready: false, taken: false, still: false, offer: false, offered: false, ...unplayed, ...atCard });

/** The picture card is up, for either reason, and the 3D view is off the page. */
export const pictured = (now: Flow) => now.failed || now.still;

export function flow(now: Flow, step: Step): Flow {
  switch (step.type) {
    case "open":
      return { ...now, ...unplayed, open: true };
    case "close":
      return { ...now, ...unplayed, ...atCard, open: false, taken: false, offer: false }; // what is loaded stays loaded
    case "ready":
      return { ...now, ready: true };
    case "started":
      return { ...now, started: true, wreathGone: now.wreathGone || step.calm };
    case "wreath gone":
      return { ...now, wreathGone: true };
    case "taken":
      return now.open ? { ...now, taken: true } : now;
    case "settled":
      return { ...flow(now, { type: "cats" }), settled: true }; // skipped: all at once
    case "invite":
      return { ...now, invited: true };
    case "cats":
      return { ...now, invited: true, all: true, ring: now.ring === "not yet" ? "on" : now.ring };
    case "rung":
      return { ...now, ring: "over" };
    case "failed":
      return now.still ? now : { ...now, ...atCard, failed: true, offer: false };
    case "retry":
      return { ...now, ...unplayed, failed: false, still: false, ready: false, taken: false };
    case "hopeless":
      return now.offered || !now.open || pictured(now) ? now : { ...now, offer: true, offered: true };
    case "carry on":
      return { ...now, offer: false };
    case "still":
      return { ...now, ...atCard, still: true, offer: false };
    case "go":
      return { ...now, ...atCard, place: step.place, ring: "over" };
    case "back":
      return { ...now, ...atCard };
    case "arrived":
      return now.place === "about" ? { ...now, arrived: true } : now;
    case "fade":
      return { ...now, fading: true };
    case "look":
      return now.place === "explore" ? { ...now, looking: true, fading: false } : now;
    case "looked":
      return { ...now, looking: false };
  }
}
