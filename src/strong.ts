// Everyone gets the whole card. What a device can't keep up with is eased off as it runs (steady.ts), by how it really goes.
const cores = navigator.hardwareConcurrency ?? 4;
const memory = (navigator as { deviceMemory?: number }).deviceMemory; // Chrome says, Safari doesn't
const touch = window.matchMedia("(pointer: coarse)").matches; // phones and tablets

/** Only a first guess at how sharp to draw: 2 on a strong device, less on a weak one, until its frames have been timed. */
export const startSharp = cores >= (touch ? 6 : 4) && (memory ?? 8) >= 8 ? 2 : cores >= 4 && (memory ?? 4) >= 4 ? 1.5 : 1;

/** For testing: ?extras=medium or slow on the link leaves things out for good. */
const asked = new URLSearchParams(window.location.search).get("extras");
/** 2 everything, 1 medium, 0 slow. Decided once, as the page opens. */
export const level = { "0": 0, slow: 0, medium: 1 }[asked ?? ""] ?? 2;
export const strong = level === 2;

/**
 * What is left out just now because frames got slow: 1 half the snow, and the neighbors (house, silo, barns, water tower), so what
 * is left out there is the mountains and the trees. 2 also those, and half his shadow's work, the lens flare and small touches.
 */
export const eased = { cut: 0 };

/** The barn's sign, portrait and TV, and the ball. Asked when Explore is pressed, and not fetched for anyone saving data. */
export function treats() {
  const net = (navigator as { connection?: { saveData?: boolean } }).connection;
  return strong && !net?.saveData;
}
