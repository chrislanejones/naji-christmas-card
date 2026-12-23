// The camera over the card, once it has opened: the show's own cuts and moves (director.ts), the greeting it settles on, and
// About's page. While the cover opens it belongs to CardModel, and down with him to rideCamera.ts.
import { Vector3, type PerspectiveCamera } from "three";
import { aboutView, EDGE, growView, Y, type Sheet, type View } from "../card";
import { handheld } from "../device";
import type { Director, Shot } from "../director";
import { level } from "../quality";
import { smoother } from "../scene";
import { peel, show, WHITE } from "../show";
import type { Controls } from "./rideCamera";

/** As he brushes the hay the camera feels it, barely: meters, and seconds. */
const THUMP = { far: 0.02, long: 0.3 };

type Now = { width: number; height: number; calm: boolean };

export function makeCardCamera(director: Director, passesHay: number) {
  const view: Shot = { at: new Vector3(), look: new Vector3(), fov: 40 };
  const whole: View = { at: new Vector3(), look: new Vector3(), fov: 34 };
  const spot = new Vector3();
  let placedFor = 0; // the screen's shape the settled camera was placed for

  /**
   * About: it cuts to the whole card, seen at an angle, while everything is white. As the board turns over, it pans, tilts
   * and zooms in on the page beside it. Phones and tablets are there at once.
   */
  function overAbout(cam: PerspectiveCamera, { width, height }: Now) {
    const page = aboutView(width, height, view);
    growView(width / Math.max(1, height), whole);
    const w = handheld(width, height) ? 1 : smoother((peel.u - 0.38) / 0.62);
    whole.look.sub(whole.at).multiplyScalar((Y.outer - whole.at.y) / whole.look.y).add(whole.at); // where it looks at the card
    cam.position.lerpVectors(whole.at, view.at, w);
    cam.fov = whole.fov + (view.fov - whole.fov) * w;
    cam.updateProjectionMatrix();
    cam.lookAt(spot.lerpVectors(whole.look, view.look, w));
    if (peel.u === 1) placeAbout(cam, width, height, page);
  }

  /** Tells the page where About's page of words is on the screen, for the words on it (.about). */
  function placeAbout(cam: PerspectiveCamera, width: number, height: number, page: Sheet) {
    cam.updateMatrixWorld();
    const px = (x: number, z: number) => {
      spot.set(x, Y.outer, z).project(cam);
      return [((spot.x + 1) / 2) * width, ((1 - spot.y) / 2) * height];
    };
    const [x0, y0] = px(page.x - page.w / 2 + EDGE, page.z - page.h / 2 + EDGE);
    const [x1, y1] = px(page.x + page.w / 2 - EDGE, page.z + page.h / 2 - EDGE);
    const { style } = document.documentElement;
    for (const [name, value] of [["x", x0], ["y", y0], ["w", x1 - x0], ["h", y1 - y0]] as const) style.setProperty(`--about-${name}`, `${value.toFixed(1)}px`);
  }

  /** Settled: placed once for each shape of the screen, and then a drag may move it. */
  function overGreeting(cam: PerspectiveCamera, controls: Controls | null, aspect: number) {
    if (placedFor === aspect) return false;
    placedFor = aspect;
    const last = director.last(aspect);
    cam.position.copy(last.at);
    cam.fov = last.fov;
    cam.updateProjectionMatrix();
    if (controls) {
      controls.target.copy(last.look);
      controls.update();
    } else cam.lookAt(last.look);
    return true;
  }

  function inShow(cam: PerspectiveCamera, aspect: number, calm: boolean) {
    director.at(show.t, aspect, view);
    cam.position.copy(view.at);
    const hit = show.t - passesHay;
    if (level > 0 && !calm && hit > 0 && hit < THUMP.long) cam.position.y += THUMP.far * Math.sin(hit * 40) * (1 - hit / THUMP.long) ** 2;
    cam.fov = view.fov;
    cam.updateProjectionMatrix();
    cam.lookAt(view.look);
  }

  return {
    /** One frame. True when it has been put somewhere new and the picture must be drawn again. */
    step(cam: PerspectiveCamera, controls: Controls | null, now: Now) {
      const aspect = now.width / Math.max(1, now.height);
      if (peel.u >= WHITE) {
        overAbout(cam, now);
        placedFor = 0;
        return false;
      }
      if (peel.on && peel.u > 0) return false; // still where it was, going white
      if (show.state === "done") return overGreeting(cam, controls, aspect);
      if (show.state !== "playing") return false; // the card's own camera (CardModel)
      placedFor = 0;
      inShow(cam, aspect, now.calm);
      return false;
    },
    /** The camera has been elsewhere: the greeting is placed again. */
    forget: () => void (placedFor = 0),
  };
}
