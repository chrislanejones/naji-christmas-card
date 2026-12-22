// The one place that decides how much of the card a device gets. Three separate things:
//
//   level       what is there at all. Everyone gets everything. Only ?extras= on the link changes it, for testing.
//   startSharp  a first guess at how sharp to draw, from what the device says about itself (device.ts).
//   eased       what is left out for now because frames got slow. world/Ease.tsx sets it, from steady.ts.
//
// Reduced motion is none of these: that is what someone asked for, not how fast their device is (`calm` in App.tsx).
import { device, savesData, type Device } from "./device";

/** Only a first guess: 2 on a strong device, less on a weak one, until its frames have been timed. */
export function firstSharpness({ cores, memory, touch }: Device) {
  if (cores >= (touch ? 6 : 4) && (memory ?? 8) >= 8) return 2;
  return cores >= 4 && (memory ?? 4) >= 4 ? 1.5 : 1;
}
export const startSharp = firstSharpness(device);

/** The sharpest worth drawing on this screen: more than 2 can't be seen. */
export const sharpest = () => Math.min(2, Math.max(1, window.devicePixelRatio));

/** 2 everything, 1 medium, 0 slow. `asked` is ?extras= on the link, which leaves things out for good. */
export const levelOf = (asked: string | null) => ({ "0": 0, slow: 0, medium: 1 })[asked ?? ""] ?? 2;
/** Decided once, as the page opens. */
export const level = levelOf(new URLSearchParams(window.location.search).get("extras"));
export const strong = level === 2;

/** His shadow is drawn at half the size on phones: a little softer, and a quarter of the work. */
export const shadowSize: [number, number] = device.touch ? [512, 512] : [1024, 1024];

/**
 * What is left out just now because frames got slow: 1 half the snow, and the neighbors (house, silo, barns, water tower) are
 * their plain copies. 2 also the neighbors, the mountains and the trees out there, and half his shadow's work, the lens flare
 * and small touches.
 */
export const eased = { cut: 0 };
/** The most that `eased.cut` can be. */
export const CUTS = 2;

/** The barn's sign, portrait and TV, and the ball. Asked when Explore is pressed, and not fetched for anyone saving data. */
export const treats = () => strong && !savesData();
