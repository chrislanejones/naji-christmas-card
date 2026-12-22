// A quick guess at whether this device has power to spare, for the extras that only fast ones get
// (the fold-up farm, hay that breaks apart, ice that rocks in the trough, bits that fly). Nothing you'd miss is behind this.
const quick = () => {
  if (window.matchMedia("(pointer: coarse)").matches) return false; // phones and tablets
  if ((navigator.hardwareConcurrency ?? 4) < 6) return false;
  if (((navigator as { deviceMemory?: number }).deviceMemory ?? 8) < 8) return false;
  return true;
};

/** ?extras=1 or ?extras=0 on the link decides it by hand. */
const asked = new URLSearchParams(window.location.search).get("extras");
/** Decided once, as the page opens. */
export const strong = asked ? asked !== "0" : quick();

/** How smoothly it has been drawing, in seconds a frame. Slow frames turn the extras off. */
const pace = { frame: 1 / 60 };
export function timeFrame(delta: number) {
  pace.frame += (Math.min(delta, 0.2) - pace.frame) * 0.02;
}
export const extras = () => strong && (asked === "1" || pace.frame < 1 / 35);
