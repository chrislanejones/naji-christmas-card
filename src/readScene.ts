// scene.json, checked as it comes in. It is written by Blender and the tools, so a wrong one is a broken build: better a clear
// message and the picture card than a horse at NaN.
import type { SceneData } from "./scene";

const isNumber = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const isList = (v: unknown, least = 1): v is unknown[] => Array.isArray(v) && v.length >= least;
const numbers = (least: number) => (v: unknown) => isList(v, least) && v.every(isNumber);
const rows = (least: number, wide: number) => (v: unknown) => isList(v, least) && v.every(numbers(wide));
const text = (v: unknown) => typeof v === "string" && v.length > 0;

/** What the card can't do without, by where it is in the file. The trailer and the icicles may be missing. */
const NEEDED: Record<string, (v: unknown) => boolean> = {
  fps: isNumber,
  "road.length": isNumber,
  "road.points": rows(2, 3),
  "road.lean": numbers(2),
  "lap.length": isNumber,
  "lap.points": rows(2, 3),
  "lap.lean": numbers(2),
  "lap.leave": isNumber,
  "lap.rejoin": isNumber,
  "lap.hop.at": isNumber,
  "run.meters": numbers(2),
  "run.strides": numbers(2),
  "run.full": numbers(2),
  "run.brakeFrame": isNumber,
  "landmarks.hay corner.meters": isNumber,
  "spots.barn": numbers(3),
  "spots.barnAisle": isNumber,
  "spots.gapPosts": rows(2, 3),
  "spots.bottomRail": numbers(1),
  "spots.trough": numbers(3),
  "barnLight.corners": text,
  "barnLight.floor": text,
  "barnLight.hidden": text,
  "barnLight.size": numbers(2),
  "solid.circles": rows(0, 3),
  "solid.rails": rows(0, 4),
  "solid.trees": rows(0, 3),
  "solid.bales": (v) => isList(v, 13) && v.every((b) => numbers(3)((b as { at?: unknown } | null)?.at)),
  "greeting.lines.top.outline": rows(1, 3),
  "greeting.lines.low.outline": rows(1, 3),
};

const at = (data: unknown, path: string) => path.split(".").reduce<unknown>((v, key) => (v as Record<string, unknown> | null | undefined)?.[key], data);

export function readScene(json: string): SceneData {
  const data: unknown = JSON.parse(json);
  const wrong = Object.entries(NEEDED).filter(([path, good]) => !good(at(data, path))).map(([path]) => path);
  if (wrong.length) throw new Error(`scene.json: missing or wrong: ${wrong.join(", ")}`);
  return data as SceneData;
}
