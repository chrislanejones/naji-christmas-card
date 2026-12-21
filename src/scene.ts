// The farm's numbers from Blender (web_farm.py --card): Naji's road, his run, the words' outline.
// Everything here is in web coordinates: meters, y up.
import { Vector3 } from "three";
import { TIME } from "./show";

export const BASE = import.meta.env.BASE_URL;
export const SCENE_FILE = `${BASE}scene.json`;

type V3 = [number, number, number];

export type SceneData = {
  fps: number;
  strideFrames: number;
  road: { length: number; step: number; points: V3[]; lean: number[] };
  run: { meters: number[]; strides: number[]; full: number[]; brakeFrame: number };
  landmarks: Record<string, { meters: number; at: V3 }>;
  spots: Record<string, V3 | V3[] | number>;
  greeting: { lines: Record<"top" | "low", { outline: V3[] }> };
};

/** His run in the card: stands, sets off, then Blender's own gallop and stop. */
export type Run = { at: (t: number) => { meters: number; strides: number; full: number }; stops: number };

export function makeRun(data: SceneData): Run {
  const { meters, strides, full, brakeFrame } = data.run;
  const fps = data.fps;
  const v = (meters[1] - meters[0]) * fps; // meters a second at a full gallop
  const r = (strides[1] - strides[0]) * fps; // strides a second at a full gallop
  const sample = (list: number[], f: number) => {
    const i = Math.min(list.length - 2, Math.max(0, Math.floor(f)));
    return list[i] + (list[i + 1] - list[i]) * Math.min(1, Math.max(0, f - i));
  };
  const brakeAt = sample(meters, brakeFrame);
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
    s.push(sample(meters, f));
    n.push(strideAtBrake + sample(strides, f) - brakeStrides);
    k.push(sample(full, f));
  }
  const stops = TIME.run + (s.length - 1) * dt;
  return {
    stops,
    at(t) {
      if (t <= TIME.run) return { meters: 0, strides: 0, full: 0 };
      const f = (t - TIME.run) / dt;
      const i = Math.floor(f);
      if (i >= s.length - 1) return { meters: s[s.length - 1], strides: n[n.length - 1], full: 0 };
      const w = f - i;
      return { meters: s[i] + (s[i + 1] - s[i]) * w, strides: n[i] + (n[i + 1] - n[i]) * w, full: k[i] + (k[i + 1] - k[i]) * w };
    },
  };
}

/** The road by distance: where he is, which way the road runs, and how far he leans. */
export function makeRoad(data: SceneData) {
  const pts = data.road.points.map((p) => new Vector3(...p));
  const step = data.road.length / (pts.length - 1);
  const ahead = new Vector3();
  const lean = (meters: number) => sampleList(data.road.lean, meters / step);
  return {
    length: data.road.length,
    /** Writes the spot at this distance into out. */
    at(meters: number, out: Vector3) {
      const f = Math.min(pts.length - 1.0001, Math.max(0, meters / step));
      const i = Math.floor(f);
      return out.lerpVectors(pts[i], pts[i + 1], f - i);
    },
    /** The way the road runs here, smoothed over about a meter. */
    tangent(meters: number, out: Vector3) {
      const a = Math.max(0, meters - 0.5);
      const b = Math.min(data.road.length, meters + 0.5);
      this.at(b, out);
      this.at(a, ahead);
      return out.sub(ahead).normalize();
    },
    lean,
  };
}
export type Road = ReturnType<typeof makeRoad>;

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
