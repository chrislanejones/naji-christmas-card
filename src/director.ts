// Where the camera is at every moment of the card. One function of the clock, so close,
// skip, replay and the video recorder all land on the same picture.
//
// Places are written in Blender's map (x east, y north, z up, meters) with b(), because the
// farm was laid out there. b() turns them into web coordinates.
import { MathUtils, Vector3 } from "three";
import { TIME } from "./show";
import { smooth, smoother, type Road, type Run, type SceneData } from "./scene";

const b = (x: number, y: number, z: number) => new Vector3(x, z, -y);
const rad = MathUtils.degToRad;

export type Shot = { at: Vector3; look: Vector3; fov: number };
const shot = (): Shot => ({ at: new Vector3(), look: new Vector3(), fov: 40 });

/** Phones held upright see less across, so the camera opens up until it sees at least minH. */
function fovFor(base: number, minH: number, aspect: number) {
  const fromH = 2 * Math.atan(Math.tan(rad(minH) / 2) / aspect);
  return Math.max(base, MathUtils.radToDeg(fromH));
}

/**
 * Puts the camera, looking along `ahead` with a level horizon, where every point fits across
 * the picture with `clear` of the width left on each side. `middle` is where the points' middle
 * sits up or down (-1 bottom, 1 top).
 */
function frame(points: Vector3[], ahead: Vector3, fov: number, aspect: number, clear: number, middle: number, out: Vector3) {
  const right = new Vector3().crossVectors(ahead, UP).normalize();
  const up = new Vector3().crossVectors(right, ahead).normalize();
  const tanV = Math.tan(rad(fov) / 2);
  const tanH = tanV * aspect;
  const center = points.reduce((sum, p) => sum.add(p), new Vector3()).divideScalar(points.length);
  out.copy(center).addScaledVector(ahead, -30);
  const d = new Vector3();
  for (let pass = 0; pass < 24; pass++) {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const p of points) {
      d.subVectors(p, out);
      const z = d.dot(ahead);
      const x = d.dot(right) / (z * tanH);
      const y = d.dot(up) / (z * tanV);
      x0 = Math.min(x0, x); x1 = Math.max(x1, x);
      y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
    const depth = d.subVectors(center, out).dot(ahead);
    const k = Math.max((x1 - x0) / (2 - 4 * clear), (y1 - y0) / (2 - 4 * 0.05));
    out.addScaledVector(right, ((x0 + x1) / 2) * depth * tanH);
    out.addScaledVector(up, ((y0 + y1) / 2 - middle) * depth * tanV);
    out.addScaledVector(ahead, depth * (1 - k));
  }
  return out;
}

const UP = new Vector3(0, 1, 0);

/** Straight down at `pitch` degrees below the horizon, facing north (up the hill). */
const northDown = (pitch: number) => new Vector3(0, -Math.sin(rad(pitch)), -Math.cos(rad(pitch)));

export function makeDirector(data: SceneData, road: Road, run: Run) {
  const outline = [...data.greeting.lines.top.outline, ...data.greeting.lines.low.outline].map((p) => new Vector3(...p));
  // His last dash, the field where he stops, and the words: what the high view has to hold.
  const dash: Vector3[] = [];
  for (const x of [-5.4, 10.8]) for (const y of [-1.2, 6.7]) for (const z of [0, 2.7]) dash.push(b(x, y, z));

  const ends = new Map<number, { god: Shot; last: Shot }>();
  /** The high view and the last view depend only on the card's shape, so they are kept. */
  function settled(aspect: number) {
    const key = Math.round(aspect * 1000);
    let got = ends.get(key);
    if (got) return got;
    const god = shot();
    god.fov = fovFor(40, 58, aspect);
    const godAhead = northDown(58);
    // Upright cards see far more top to bottom: keep the farm's front edge out of the bottom.
    frame(dash, godAhead, god.fov, aspect, 0.04, 0.02 - 0.34 * smooth((1.2 - aspect) / 0.4), god.at);
    god.look.copy(god.at).addScaledVector(godAhead, 20);

    // The words across the whole card, at least 8% clear on each side (aimed at 8.5%, since the
    // outline is the letters' base and their soft edges reach a pixel past it). Upright cards
    // keep the farm above them, so the words sit lower.
    const last = shot();
    last.fov = MathUtils.radToDeg(2 * Math.atan(Math.tan(rad(50.9) / 2) / aspect));
    const lastAhead = northDown(77);
    const middle = -0.28 * smooth((1.15 - aspect) / 0.3);
    frame(outline, lastAhead, last.fov, aspect, 0.085, middle, last.at);
    last.look.copy(last.at).addScaledVector(lastAhead, 12);
    got = { god, last };
    if (ends.size > 40) ends.clear();
    ends.set(key, got);
    return got;
  }

  const n = new Vector3();
  const ahead = new Vector3();
  const side = new Vector3();
  const p = new Vector3();
  const a = shot();
  const c = shot();
  const doorway = b(-9.66, 0.72, 1.15);

  // When things happen, from his run, so they follow the road if it is re-baked.
  const crest1 = run.when(data.landmarks.crest.meters);
  const hop1 = run.when(road.hops[0]);
  const lane2 = run.when(road.onRound(data.lap.rejoin, 1)); // back on the lane after the first hop
  const cornerOut = run.when(road.onRound(data.landmarks["hay corner"].meters + 4.2, 1));
  const CLOSE = { face: lane2 - 0.2, hooves: lane2 + 1.85, shoulder: cornerOut + 0.1 };
  const gap = b(-2.86, 1.72, 0); // the fence gap he hops (Blender map)

  /** Naji's spot at time t: from the road itself, so the camera never bobs with his stride. */
  function naji(t: number) {
    const m = run.at(t).meters;
    road.at(m, n);
    road.tangent(m, ahead);
    return m;
  }

  function opening(t: number, aspect: number, out: Shot) {
    // Barn on the left, the gate near the middle, the snow coming down.
    out.at.copy(b(0.6, -13.2, 3.1)).lerp(b(-1.0, -10.6, 2.6), smooth(t / 4.5) * 0.4);
    out.look.copy(b(-6.8, 0.4, 1.3));
    out.fov = fovFor(36, 50, aspect);
  }

  function door(t: number, aspect: number, out: Shot) {
    // In toward the lit doorway, then onto him as he comes out in his hat.
    out.at.copy(b(-2.9, -7.6, 1.95)).lerp(b(-3.4, -5.9, 1.7), smooth((t - 3) / 2.5));
    naji(t);
    out.look.copy(doorway).lerp(c.look.copy(n).add(UP_1), smooth((t - 4.1) / 1.0));
    out.fov = fovFor(34, 46, aspect);
  }

  function track(t: number, aspect: number, out: Shot) {
    // Shoulder height beside him, outside the field fence, so its posts slide past in front.
    naji(t);
    const x = Math.min(n.x, 1.0); // the fence ends at x 1.2: hold there as he drops into the U
    out.at.set(x - 1.7, n.y + 1.5, -4.0);
    out.look.set(x + 1.4, n.y + 1.0, n.z);
    out.fov = fovFor(38, 50, aspect);
  }

  function wide(t: number, aspect: number, out: Shot) {
    // Low in the hollow: he drops into the U, turns away round the hay and tops the hill
    // against the sky.
    naji(t);
    const k = smooth((t - 7) / 5);
    out.at.copy(b(1.2, -3.9, 1.35)).lerp(b(2.6, -4.3, 1.15), k); // inside the farm's front edge
    out.look.copy(n).add(UP_1);
    out.fov = fovFor(38 + 6 * k, 54, aspect);
  }

  function fence(t: number, aspect: number, out: Shot) {
    // By the field fence: up high while he comes down the back stretch (so the rails don't hide
    // him), down low for the hop, so he comes over the rail toward us.
    naji(t);
    const low = smooth((t - (hop1 - 2.6)) / 1.8);
    out.at.copy(b(-0.6, -0.9, 3.1)).lerp(b(1.15, -2.85, 0.75), low);
    out.look.copy(n).add(UP_1);
    // Hold the gap in the picture as he comes to it, so he lands in it.
    out.look.lerp(p.copy(gap).add(UP_HALF), 0.35 * low * (1 - smooth((t - hop1) / 0.6)));
    out.fov = fovFor(40 - 6 * low, 56, aspect);
  }

  /** Riding with him: `ahead` meters in front of him on his road, `across` to his left, `up` high. */
  function ride(t: number, front: number, across: number, up: number, out: Vector3) {
    const m = naji(t);
    road.at(m + front, out);
    road.tangent(m + front, side);
    side.set(side.z, 0, -side.x).normalize(); // his left
    return out.addScaledVector(side, across).add(p.set(0, up, 0));
  }

  function face(t: number, aspect: number, out: Shot) {
    // His face and Santa hat, from just in front of him: the camera runs ahead on the road.
    ride(t, 3.5, 0.5, 1.6, out.at);
    const m = naji(t);
    road.at(m + 1.2, out.look).add(p.set(0, 1.5, 0));
    out.fov = fovFor(30, 42, aspect);
  }

  function hooves(t: number, aspect: number, out: Shot) {
    // Down by the snow, a little ahead, looking back at his legs and the snow they kick up.
    ride(t, 3.0, 0.75, 0.32, out.at);
    const m = naji(t);
    road.at(m + 0.3, out.look).add(p.set(0, 0.5, 0));
    out.fov = fovFor(40, 52, aspect);
  }

  function shoulder(t: number, aspect: number, out: Shot) {
    // Beside him at shoulder height on his right, the red blanket in the middle of the picture.
    ride(t, 0.2, -2.7, 1.5, out.at);
    const m = naji(t);
    road.at(m, out.look).add(p.set(0, 1.15, 0));
    out.fov = fovFor(42, 54, aspect);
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
      const { god, last } = settled(aspect);
      if (t >= TIME.end) {
        out.at.copy(last.at);
        out.look.copy(last.look);
        out.fov = last.fov;
        return out;
      }
      opening(t, aspect, out);
      if (t > 3.0) { door(t, aspect, a); mix(out, a, smooth((t - 3.0) / 1.4)); }
      if (t > 5.0) { track(t, aspect, a); mix(out, a, smoother((t - 5.0) / 0.9)); }
      if (t > 7.0) { wide(t, aspect, a); mix(out, a, smoother((t - 7.0) / 1.4)); }
      if (t > crest1) { fence(t, aspect, a); mix(out, a, smoother((t - crest1) / 1.6)); }
      if (t > CLOSE.face) { face(t, aspect, a); mix(out, a, smoother((t - CLOSE.face) / 0.6)); }
      if (t > CLOSE.hooves) { hooves(t, aspect, a); mix(out, a, smoother((t - CLOSE.hooves) / 0.6)); }
      if (t > CLOSE.shoulder) { shoulder(t, aspect, a); mix(out, a, smoother((t - CLOSE.shoulder) / 0.6)); }
      // The rise and the turn to the greeting go straight: away from him, and far from him.
      if (t > TIME.rise) mix(out, god, smoother((t - TIME.rise) / (TIME.god - TIME.rise)), false);
      if (t > TIME.turn) mix(out, last, smoother((t - TIME.turn) / (TIME.end - TIME.turn)), false);
      return out;
    },
    /** The last view, for the drag controls once settled. */
    last: (aspect: number) => settled(aspect).last,
    stops: run.stops,
    /** When each shot starts, for tests and notes. */
    marks: { crest1, hop1, lane2, ...CLOSE },
  };
}
export type Director = ReturnType<typeof makeDirector>;

const UP_1 = new Vector3(0, 1.05, 0);
const UP_HALF = new Vector3(0, 0.5, 0);
