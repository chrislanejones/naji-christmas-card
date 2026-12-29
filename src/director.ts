// Where the camera is at every moment of the card. One function of the clock, so close,
// skip, restart and the video recorder all land on the same picture.
//
// The card lies open on the table. Most of the time the camera is the back camera, outside the
// card past its bottom edge, so you see the whole farm on its board. It cuts in close now and
// then (Naji at the barn door, coming round the hay, running down the hill behind "Mer") and back out again,
// so nobody gets seasick. As he hops the striped rail the camera hovers up and over the words
// until it looks straight down on them, with his road round the edges of the picture.
//
// Places are written in Blender's map (x east, y north, z up, meters) with b(), because the
// farm was laid out there. b() turns them into web coordinates.
import { MathUtils, Vector3 } from "three";
import { growView, INNER, innerCorners, Y } from "./card";
import { fovFor, frame, northDown, upright } from "./framing";
import { TIME } from "./show";
import { smooth, smoother, type Road, type Run, type SceneData } from "./scene";

const b = (x: number, y: number, z: number) => new Vector3(x, z, -y);
const rad = MathUtils.degToRad;

export type Shot = { at: Vector3; look: Vector3; fov: number };
const shot = (): Shot => ({ at: new Vector3(), look: new Vector3(), fov: 40 });

export function makeDirector(data: SceneData, road: Road, run: Run) {
  const outline = [...data.greeting.lines.top.outline, ...data.greeting.lines.low.outline].map((p) => new Vector3(...p));
  const ends = new Map<number, { back: Shot; last: Shot; grow: Shot; near: Shot }>();
  /** The back camera and the last view depend only on the screen's shape, so they are kept. */
  function settled(aspect: number) {
    const key = Math.round(aspect * 1000);
    let got = ends.get(key);
    if (got) return got;
    const grow = shot();
    growView(aspect, grow);
    // Upright phones: by the time the farm is up, the camera has moved in on its barn side.
    const tall = upright(aspect);
    const near = shot();
    near.fov = grow.fov;
    const nearAhead = northDown(44);
    const barnSide = [INNER.x0 + 1, 3].flatMap((x) => [INNER.z0, 4].map((z) => new Vector3(x, Y.inner, z)));
    frame(barnSide, nearAhead, near.fov, aspect, 0.01, 0, near.at);
    near.look.copy(near.at).addScaledVector(nearAhead, 40);

    // The back camera: past the card's bottom edge, the whole farm board in the picture. On an
    // upright phone it stands closer, lets the sides go, and turns to follow him (backCam).
    const back = shot();
    back.fov = fovFor(34, 46, aspect);
    const backAhead = northDown(36 + 8 * tall);
    frame([...innerCorners(0), ...innerCorners(3)], backAhead, back.fov, aspect, 0.02 - 0.32 * tall, 0.05, back.at);
    back.look.copy(back.at).addScaledVector(backAhead, 36);

    // Straight down on the words, at least 8% clear on each side (aimed at 10%, so a little of
    // his road shows round them).
    const last = shot();
    last.fov = MathUtils.radToDeg(2 * Math.atan(Math.tan(rad(50.9) / 2) / aspect));
    const lastAhead = northDown(88);
    const middle = -0.1 * smooth((1.15 - aspect) / 0.3);
    frame(outline, lastAhead, last.fov, aspect, 0.1, middle, last.at);
    last.look.copy(last.at).addScaledVector(lastAhead, 12);
    got = { back, last, grow, near };
    if (ends.size > 40) ends.clear();
    ends.set(key, got);
    return got;
  }

  const n = new Vector3();
  const ahead = new Vector3();
  const a = shot();
  const c = shot();
  const doorway = b(-9.66, 0.72, 1.15);

  // When things happen, from his run, so they follow the road if it is re-baked.
  const hayAt = run.when(data.landmarks["hay corner"].meters);
  const hop1 = run.when(road.hops[0]);
  const CUT = { back1: 6.2, hay: hayAt - 1.3, back2: hayAt + 1.4, hill: TIME.write, back3: TIME.write + 1.6 };

  /** Naji's spot at time t: from the road itself, so the camera never bobs with his stride. */
  function naji(t: number) {
    const m = run.at(t).meters;
    road.at(m, n);
    road.tangent(m, ahead);
    return m;
  }

  function door(t: number, aspect: number, out: Shot) {
    // In close at the barn, from high enough to see him come out: its lights,
    // then onto him as he comes out in his hat.
    out.at.copy(b(-4.5, -4.9, 2.9)).lerp(b(-5.0, -4.2, 2.9), smooth((t - 2.6) / 2.4));
    naji(t);
    out.look.copy(doorway).lerp(c.look.copy(n).add(UP_1), smooth((t - 4.0) / 1.0));
    out.fov = fovFor(34, 46, aspect);
  }

  function backCam(t: number, aspect: number, out: Shot) {
    // The back camera holds still and turns a little to keep him in view.
    const { back } = settled(aspect);
    naji(t);
    out.at.copy(back.at);
    out.look.copy(back.look).lerp(c.look.copy(n).add(UP_1), 0.3 + 0.45 * upright(aspect));
    out.fov = back.fov;
  }

  function hay(t: number, aspect: number, out: Shot) {
    // On the hay bales' side of the field, low: he goes away round the hay and comes back past it.
    naji(t);
    out.at.copy(b(6.0, -0.6, 2.9));
    out.look.copy(n).add(UP_1);
    out.fov = fovFor(32, 44, aspect);
  }

  function hill(t: number, aspect: number, out: Shot) {
    // Wide and still, from below the words: the pen writes "Mer" on the hill, he runs down behind it, the mountains behind
    // him. Any lower and the M lies too flat to read.
    naji(t);
    const tall = upright(aspect);
    out.at.copy(b(3.4, -2.6, 2.8)).lerp(c.at.copy(b(3.6, -3.6, 2.4)), tall);
    out.look.copy(b(2.2, 4, 2.1 - 0.65 * tall));
    out.fov = fovFor(46, 40, aspect);
  }

  /**
   * Blend toward another shot. The camera swings around him (angle, distance and height about
   * his spot) instead of going straight, so a blend from one side of him to the other never
   * passes through him.
   */
  const mix = (to: Shot, from: Shot, w: number, around = true) => {
    if (w <= 0) return;
    if (!around) {
      to.at.lerp(from.at, w);
      to.look.lerp(from.look, w);
      to.fov += (from.fov - to.fov) * w;
      return;
    }
    // n is his spot: every shot function sets it with naji(t).
    const ax = to.at.x - n.x, az = to.at.z - n.z;
    const bx = from.at.x - n.x, bz = from.at.z - n.z;
    const r0 = Math.hypot(ax, az), r1 = Math.hypot(bx, bz);
    let turn = Math.atan2(bz, bx) - Math.atan2(az, ax);
    turn -= Math.round(turn / (2 * Math.PI)) * 2 * Math.PI; // the short way round
    const angle = Math.atan2(az, ax) + turn * w;
    const r = r0 + (r1 - r0) * w;
    const y = to.at.y + (from.at.y - to.at.y) * w;
    to.at.set(n.x + r * Math.cos(angle), y, n.z + r * Math.sin(angle));
    to.look.lerp(from.look, w);
    to.fov += (from.fov - to.fov) * w;
  };

  return {
    /** The camera at time t, for a card this wide over its height. */
    at(t: number, aspect: number, out: Shot) {
      const { grow, last, near } = settled(aspect);
      if (t >= TIME.end) {
        out.at.copy(last.at);
        out.look.copy(last.look);
        out.fov = last.fov;
        return out;
      }
      // The back camera while the farm grows, then a pan and tilt in to the barn doors.
      out.at.copy(grow.at);
      out.look.copy(grow.look);
      out.fov = grow.fov;
      mix(out, near, upright(aspect) * smoother(t / 2.6), false);
      if (t > 2.4) { door(t, aspect, a); mix(out, a, smoother((t - 2.4) / 1.6), false); }
      // Then cuts: back camera, the hay, back camera, the hill, back camera.
      if (t > CUT.back1) backCam(t, aspect, out);
      if (t > CUT.hay) hay(t, aspect, out);
      if (t > CUT.back2) backCam(t, aspect, out);
      if (t > CUT.hill) hill(t, aspect, out);
      if (t > CUT.back3) backCam(t, aspect, out);
      // As he hops the striped rail: a slow hover up and over the words, straight down on them.
      if (t > TIME.rise) mix(out, last, smoother((t - TIME.rise) / (TIME.over - TIME.rise)), false);
      return out;
    },
    /** The last view, for the drag controls once settled. */
    last: (aspect: number) => settled(aspect).last,
    stops: run.stops,
    /** When each shot starts, for tests and notes. */
    marks: { hop1, ...CUT },
  };
}
export type Director = ReturnType<typeof makeDirector>;

const UP_1 = new Vector3(0, 1.05, 0);
