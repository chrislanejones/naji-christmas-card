// The card itself, in the farm's units (meters, web axes: x east, y up, z south). It is a 5×7
// hard card lying open on the table: two 5×7 pages side by side make a 10×7 spread, the fold
// running north–south through x 0. The farm sits on a second hard board glued across both pages,
// with a margin of the outer card showing all round.
import { MathUtils, Vector3 } from "three";
import { fovFor, frame, northDown, upright } from "./framing";

const rad = MathUtils.degToRad;

/** The open spread: 10 by 7, so one page is 5 by 7. */
export const SPREAD = { w: 38, h: 26.6, x: 0, z: -4 };
export const PAGE = { w: SPREAD.w / 2, h: SPREAD.h };
/** The green edge of the card stock, then its cream face, then the glued-in board. */
export const EDGE = 0.5;
export const MARGIN = 1.5;
export const INNER = {
  x0: SPREAD.x - SPREAD.w / 2 + MARGIN,
  x1: SPREAD.x + SPREAD.w / 2 - MARGIN,
  z0: SPREAD.z - SPREAD.h / 2 + MARGIN,
  z1: SPREAD.z + SPREAD.h / 2 - MARGIN,
};
/** Heights: the farm's snow starts at the inner board's top. */
export const Y = { inner: -0.42, innerT: 0.3, outerT: 0.4, outer: -0.72 }; // outer: the card's top

/** The cover stands this far open while closed, so it reads as a card you can open. */
export const AJAR = 12;
/** Seconds for the cover to swing open, before the clock starts. */
export const UNFOLD = 1.8;

export { unfold } from "./show";

/** The cover's turn about the fold: -180° shut on the right page, 0 open flat on the left. */
export const coverAngle = (u: number) => rad(-180 + AJAR) * (1 - MathUtils.smootherstep(u, 0, 1));

export type View = { at: Vector3; look: Vector3; fov: number; up?: Vector3 };

/**
 * Straight down on the closed card, sized so it matches the page's own closed card (the CSS one
 * the 3D card takes over from): `share` is how much of the screen's height the card fills.
 */
export function closedView(aspect: number, share: number, out: View) {
  out.fov = 30;
  const top = Y.inner + Y.innerT + Y.outerT; // the cover's front when shut
  const d = PAGE.h / 2 / (share * Math.tan(rad(out.fov) / 2));
  const cx = SPREAD.x + PAGE.w / 2;
  out.at.set(cx, top + d, SPREAD.z + 0.001);
  out.look.set(cx, top, SPREAD.z);
  return out;
}

/** About's part of the card's right page, lying flat: its middle and its size. */
export type Sheet = { x: number; z: number; w: number; h: number };
/**
 * About, straight down, for a screen this big (pixels): zoomed in on the card's right page, with the turned-over board and its
 * chip beside it where there is room. An upright phone gets the page as wide as its screen, its buttons on the table under
 * it. A phone on its side is zoomed in further, on the top part of the page.
 */
export function aboutView(width: number, height: number, out: View): Sheet {
  const tall = width <= height, low = !tall && height <= 520, shape = PAGE.h / PAGE.w;
  const above = tall ? 88 : low ? 12 : height * 0.03, below = tall ? 88 : above;
  const room = height - above - below;
  const w = low ? Math.min(600, width - 200) : Math.min(width - 20, tall ? width : room / shape); // the page's width, in pixels
  const h = Math.min(room, w * shape), px = PAGE.w / w; // px: meters in a pixel
  const top = SPREAD.z - PAGE.h / 2, x = SPREAD.x + PAGE.w / 2, z = top + (height / 2 - above) * px;
  out.fov = 34;
  out.at.set(x, Y.outer + (height * px) / 2 / Math.tan(rad(out.fov) / 2), z + 0.001);
  out.look.set(x, Y.outer, z);
  return { x, z: top + (h * px) / 2, w: PAGE.w, h: h * px };
}
/** The spread's corners, and the farm board's, for framing. */
export const spreadCorners = () => {
  const x0 = SPREAD.x - SPREAD.w / 2, x1 = SPREAD.x + SPREAD.w / 2;
  const z0 = SPREAD.z - SPREAD.h / 2, z1 = SPREAD.z + SPREAD.h / 2;
  return [new Vector3(x0, Y.outer, z0), new Vector3(x1, Y.outer, z0), new Vector3(x0, Y.outer, z1), new Vector3(x1, Y.outer, z1)];
};
export const innerCorners = (lift = 0) => [
  new Vector3(INNER.x0, Y.inner + lift, INNER.z0),
  new Vector3(INNER.x1, Y.inner + lift, INNER.z0),
  new Vector3(INNER.x0, Y.inner + lift, INNER.z1),
  new Vector3(INNER.x1, Y.inner + lift, INNER.z1),
];

/**
 * The back camera: outside the card, past its bottom edge, looking up the card at about 38°,
 * far enough back to see the whole card as the farm grows up out of it. On an upright phone it
 * looks down more steeply and the card goes nearly edge to edge, so the card fills more of the screen.
 */
export function growView(aspect: number, out: View) {
  out.fov = fovFor(34, 46, aspect);
  const tall = upright(aspect);
  const ahead = northDown(38 + 24 * tall);
  frame(spreadCorners(), ahead, out.fov, aspect, 0.06 - 0.05 * tall, 0.0, out.at);
  out.look.copy(out.at).addScaledVector(ahead, 40);
  return out;
}
