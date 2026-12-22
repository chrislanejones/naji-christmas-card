// The few things of a browser that the code looks at as it loads.
const nothing = () => {};
/** A canvas that takes every stroke and keeps none: some parts paint their boards and signs as they load. */
const paper = () => {
  const ink: object = new Proxy({}, { get: (_, name) => (name === "measureText" ? () => ({ width: 10 }) : name === "getImageData" ? (_x: number, _y: number, w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : () => ink), set: () => true });
  return { width: 1, height: 1, style: {}, setAttribute: nothing, getContext: () => ink };
};
Object.assign(globalThis, {
  window: Object.assign(globalThis, {
    location: new URL("http://localhost/"),
    devicePixelRatio: 2,
    matchMedia: () => ({ matches: false, addEventListener: nothing }),
    addEventListener: nothing,
    removeEventListener: nothing,
  }),
  document: { hidden: false, createElement: paper, addEventListener: nothing, removeEventListener: nothing },
});
