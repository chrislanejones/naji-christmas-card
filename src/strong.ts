// A quick guess at how much power this device has to spare, for the extras that not everyone gets.
//   fast    the fold-up farm, hay that breaks apart, ice that rocks in the trough, bits that fly, the things in the barn
//   medium  (good phones too) hay he can knock about, and sound
//   slow    neither. Nothing you'd miss is behind this.
const cores = navigator.hardwareConcurrency ?? 4;
const memory = (navigator as { deviceMemory?: number }).deviceMemory; // Chrome says, Safari doesn't
const guess = () => {
  const touch = window.matchMedia("(pointer: coarse)").matches; // phones and tablets
  if (cores >= (touch ? 6 : 4) && (memory ?? 8) >= 8) return 2; // a Pixel 5 runs it all well. If one can't, it draws less sharp (Ease in World.tsx)
  return cores >= 4 && (memory ?? 4) >= 4 ? 1 : 0;
};

/** ?extras=fast, medium or slow on the link decides it by hand (1 and 0 are fast and slow). So does the button on the closed card, until the tab is shut. */
const KEY = "naji-triangles";
const chosen = () => {
  try {
    return window.sessionStorage.getItem(KEY);
  } catch {
    return null; // the browser keeps nothing for this page
  }
};
const asked = new URLSearchParams(window.location.search).get("extras") ?? chosen();
/** 2 fast, 1 medium, 0 slow. Decided once, as the page opens. */
export const level = asked === null ? guess() : ({ "0": 0, slow: 0, medium: 1 }[asked] ?? 2);
export const strong = level === 2;

/** Another level by hand. It is settled as the page opens, so this opens it again. */
export function choose(to: number) {
  const name = ["slow", "medium", "fast"][to], url = new URL(window.location.href);
  try {
    window.sessionStorage.setItem(KEY, name);
  } catch {
    url.searchParams.set("extras", name);
  }
  if (url.searchParams.has("extras")) {
    url.searchParams.set("extras", name);
    window.location.replace(url);
  } else window.location.reload();
}

/** How smoothly it has been drawing, in seconds a frame. Slow frames turn the extras off. */
const pace = { frame: 1 / 60 };
export function timeFrame(delta: number) {
  pace.frame += (Math.min(delta, 0.2) - pace.frame) * 0.02;
}
export const extras = () => strong && (asked !== null || pace.frame < 1 / 24);

/**
 * The barn's sign, portrait and TV: a fast device that has drawn the show fairly smoothly, on fair internet where
 * the browser says (Chrome does). Asked when Explore is pressed, and nothing is fetched before that.
 */
export function treats() {
  if (!extras()) return false;
  const net = (navigator as { connection?: { effectiveType?: string; downlink?: number; saveData?: boolean } }).connection;
  if (asked !== null || !net) return true;
  return !net.saveData && (net.effectiveType ?? "4g") === "4g" && (net.downlink ?? 10) >= 1.5;
}
