// The farm's numbers from Blender (web_farm.py --card): Naji's road, his lap, his run, the doors
// and the words' outline. Everything here is in web coordinates: meters, y up.
import { Vector3 } from "three";
import { LAPS, TIME } from "./show";

type V3 = [number, number, number];
type Path = { length: number; step: number; points: V3[]; lean: number[] };

export type TrailerSpot = { at: number[]; turn: number; lean: number[]; long: number; wide: number; deck: number; ramp: number };
export type SceneData = {
  /** The little trailer: its middle on the ground, the way its ramp points, how the hill under it climbs (toward the ramp, and across), and its sizes in meters (tools/trailer.mjs). */
  trailer?: TrailerSpot;
  /** Where they hang, how long and how thick (tools/icicles.mjs). */
  icicles?: [number, number, number, number, number][];
  fps: number;
  strideFrames: number;
  /** Barn to the stop at the water trough. */
  road: Path;
  /**
   * Scene 3: from the field turn over the fence gap and back onto the lane. It leaves the road
   * `leave` meters along it and rejoins it at `rejoin`. The hop is in its points, `hop.at`
   * meters along it.
   */
  lap: Path & { leave: number; rejoin: number; hop: { at: number; span: number; height: number } };
  run: { meters: number[]; strides: number[]; full: number[]; brakeFrame: number };
  landmarks: Record<string, { meters: number; at: V3 }>;
  spots: Record<string, V3 | V3[] | number | number[]>;
  /** The barn's light, packed (tools/barnlight.mjs): a color for each of its corners, a small map of its floor, and which triangles nobody can see. */
  barnLight: { corners: string; floor: string; size: number[]; hidden: string };
  /**
   * What Naji can bump into in Explore, from tools/slim.mjs, on the ground plan (x, z): trees, bushes
   * and posts as [x, z, radius], fence rails as [x1, z1, x2, z2], the hay
   * bales, and how far each tree's branches reach (for the camera). A bale's `turn`
   * is the way its narrow side faces.
   */
  solid: { circles: number[][]; rails: number[][]; trees: number[][]; bales: Bale[] };
  greeting: { lines: Record<"top" | "low", { outline: V3[] }> };
};

/** One path by distance: where it is, which way it runs, how far he leans. */
function makePath(path: Path) {
  const pts = path.points.map((p) => new Vector3(...p));
  const step = path.length / (pts.length - 1);
  return {
    length: path.length,
    at(meters: number, out: Vector3) {
      const f = Math.min(pts.length - 1.0001, Math.max(0, meters / step));
      const i = Math.floor(f);
      return out.lerpVectors(pts[i], pts[i + 1], f - i);
    },
    lean: (meters: number) => sampleList(path.lean, meters / step),
  };
}

/**
 * His whole course: the first run to the field turn, then `laps` times the lap over the fence and
 * back round the U, and on the last time round he stops at the water trough. Distances along it are
 * "course meters"; the road's own landmarks map into each time round.
 */
export function makeRoad(data: SceneData, laps = LAPS) {
  const road = makePath(data.road);
  const lap = makePath(data.lap);
  const { leave, rejoin } = data.lap;
  /** One time round: the lap, then the road from the lane back to the field turn. */
  const round = lap.length + (leave - rejoin);
  type Piece = { from: number; to: number; path: typeof road; start: number };
  const pieces: Piece[] = [{ from: 0, to: leave, path: road, start: 0 }];
  let d = leave;
  for (let k = 0; k < laps; k++) {
    pieces.push({ from: d, to: d + lap.length, path: lap, start: 0 });
    d += lap.length;
    const end = k < laps - 1 ? leave : road.length;
    pieces.push({ from: d, to: d + end - rejoin, path: road, start: rejoin });
    d += end - rejoin;
  }
  const length = d;
  const piece = (m: number) => {
    for (const p of pieces) if (m < p.to) return p;
    return pieces[pieces.length - 1];
  };
  const behind = new Vector3();
  return {
    length,
    /** Course meters of one time round. */
    round,
    laps,
    /** Course meters where each hop is at its highest. */
    hops: Array.from({ length: laps }, (_, k) => leave + k * round + data.lap.hop.at),
    /** Course meters of a road landmark (or any road meters past the lane) on time round k (0 the first run). */
    onRound(roadMeters: number, k: number) {
      return k === 0 ? roadMeters : leave + lap.length + (k - 1) * round + (roadMeters - rejoin);
    },
    /** Which path he is on at these course meters, and how far along it. */
    where(meters: number) {
      const m = Math.max(0, Math.min(length, meters));
      const p = piece(m);
      return { lap: p.path === lap, meters: p.start + m - p.from };
    },
    /** Writes the spot at this distance into out. */
    at(meters: number, out: Vector3) {
      const p = piece(Math.max(0, Math.min(length, meters)));
      return p.path.at(p.start + Math.max(0, Math.min(length, meters)) - p.from, out);
    },
    /** The way the road runs here, smoothed over about a meter. */
    tangent(meters: number, out: Vector3) {
      this.at(Math.min(length, meters + 0.5), out);
      this.at(Math.max(0, meters - 0.5), behind);
      return out.sub(behind).normalize();
    },
    /** How far he leans into the turn here. */
    lean(meters: number) {
      const p = piece(Math.max(0, Math.min(length, meters)));
      return p.path.lean(p.start + meters - p.from);
    },
  };
}
export type Road = ReturnType<typeof makeRoad>;

/** His run in the card: stands, sets off, gallops every lap, then Blender's own stop. */
export type Run = {
  at: (t: number) => { meters: number; strides: number; full: number };
  /** When he is standing still by his hay. */
  stops: number;
  /** Meters along the road where he starts to pull up for good. */
  brakes: number;
  /** The time he reaches these course meters. */
  when: (meters: number) => number;
  /** Meters a second at a full gallop. */
  speed: number;
};

export function makeRun(data: SceneData, road: Road): Run {
  const { meters, strides, full, brakeFrame } = data.run;
  const fps = data.fps;
  const v = (meters[1] - meters[0]) * fps; // meters a second at a full gallop
  const r = (strides[1] - strides[0]) * fps; // strides a second at a full gallop
  const sample = (list: number[], f: number) => {
    const i = Math.min(list.length - 2, Math.max(0, Math.floor(f)));
    return list[i] + (list[i + 1] - list[i]) * Math.min(1, Math.max(0, f - i));
  };
  // Blender's stop is for the road alone; the laps come before it, so it starts that much later.
  const extra = road.length - data.road.length;
  const brakeAt = sample(meters, brakeFrame) + extra;
  const brakeStrides = sample(strides, brakeFrame);

  // Table at 120 a second: the start (no skating: shorter, slower steps), the gallop, the stop.
  const dt = 1 / 120;
  const s: number[] = [0];
  const n: number[] = [0];
  const k: number[] = [0];
  let tau = 0;
  while (s[s.length - 1] < brakeAt) {
    tau += dt;
    const e = smooth(Math.min(1, tau / TIME.ramp));
    const rate = r * (1 - 0.42 * (1 - e));
    s.push(Math.min(brakeAt, s[s.length - 1] + v * (rate / r) * e * dt));
    n.push(n[n.length - 1] + rate * dt);
    k.push(e);
  }
  const strideAtBrake = n[n.length - 1];
  const last = meters.length - 1;
  for (let u = dt; brakeFrame + u * fps <= last; u += dt) {
    const f = brakeFrame + u * fps;
    s.push(sample(meters, f) + extra);
    n.push(strideAtBrake + sample(strides, f) - brakeStrides);
    k.push(sample(full, f));
  }
  const stops = TIME.run + (s.length - 1) * dt;
  return {
    stops,
    brakes: brakeAt,
    speed: v,
    at(t) {
      if (t <= TIME.run) return { meters: 0, strides: 0, full: 0 };
      const f = (t - TIME.run) / dt;
      const i = Math.floor(f);
      if (i >= s.length - 1) return { meters: s[s.length - 1], strides: n[n.length - 1], full: 0 };
      const w = f - i;
      return { meters: s[i] + (s[i + 1] - s[i]) * w, strides: n[i] + (n[i + 1] - n[i]) * w, full: k[i] + (k[i + 1] - k[i]) * w };
    },
    when(m) {
      let lo = 0;
      let hi = s.length - 1;
      if (m >= s[hi]) return stops;
      while (hi - lo > 1) {
        const mid = (lo + hi) >> 1;
        if (s[mid] < m) lo = mid;
        else hi = mid;
      }
      const w = (m - s[lo]) / Math.max(1e-9, s[hi] - s[lo]);
      return TIME.run + (lo + w) * dt;
    },
  };
}

function sampleList(list: number[], f: number) {
  const i = Math.min(list.length - 2, Math.max(0, Math.floor(f)));
  return list[i] + (list[i + 1] - list[i]) * Math.min(1, Math.max(0, f - i));
}

export const smooth = (x: number) => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};

export const smoother = (x: number) => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * c * (c * (c * 6 - 15) + 10);
};

/** Where a bale of hay lies, and its size. */
export type Bale = { at: V3; wide: number; long: number; tall: number; turn: number };
