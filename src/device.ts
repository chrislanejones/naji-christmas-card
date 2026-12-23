// What the browser says about the device, before a single frame has been drawn. These are hints: a phone can be fast and a
// laptop slow. How it really goes is timed as it runs (steady.ts), and quality.ts decides what to do with both.
const said = navigator as { deviceMemory?: number; connection?: { saveData?: boolean } };

export type Device = {
  cores: number;
  /** Gigabytes, at most 8. Chrome says, Safari and Firefox don't. */
  memory?: number;
  /** Its main pointer is a finger. That says how it is held and steered, and nothing about how fast it is. */
  touch: boolean;
};

export const device: Device = {
  cores: navigator.hardwareConcurrency ?? 4,
  memory: said.deviceMemory,
  touch: window.matchMedia("(pointer: coarse)").matches,
};

/** A phone or a tablet, or a window as small as one: About opens straight on its page there, with nothing turning over. */
export const handheld = (width: number, height: number) => device.touch || width <= height || height <= 520;

/** Asked each time, because it can be switched while the card is open. */
export const savesData = () => Boolean(said.connection?.saveData);
