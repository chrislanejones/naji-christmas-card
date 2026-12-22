// The winter afternoon round the farm: one number for how much of it there is, and its colors, shared by the sky
// (Sky.tsx), the farm's own light (pop.ts), the ice and Naji (glow.ts).
import { Vector3 } from "three";

/** 0 the card on its green table, 1 out on the farm on a winter afternoon. */
export const air = { value: 0 };

/** Toward the sun that lit the farm in Blender. */
export const SUN = new Vector3(-0.453, 0.665, 0.593).normalize();
/** Where you see it: the same way round, so every shadow points away from it, but low, as it is around four o'clock. */
export const SEEN = new Vector3(-0.453, 0.746 * 0.21, 0.593).normalize();

const three = (v: Vector3) => `vec3(${v.x.toFixed(4)}, ${v.y.toFixed(4)}, ${v.z.toFixed(4)})`;
/** The same, for shaders. The one place the sun is set for the page: tools/barnlight.mjs and tools/trailer.mjs have it too. */
export const SUN_WAY = three(SUN);
const hex = (color: string) => `vec3(${[1, 3, 5].map((i) => (parseInt(color.slice(i, i + 2), 16) / 255).toFixed(4)).join(", ")})`;

/** The colors here are as they look on the screen. Shaders that work in light square them, near enough. */
export const AIR = /* glsl */ `
  const vec3 SUN = ${SUN_WAY};
  const vec3 SEEN = ${three(SEEN)};
  const vec3 UPPER = ${hex("#91b4d2")};
  const vec3 MIDDLE = ${hex("#c4d9e8")};
  const vec3 HORIZON = ${hex("#f8e7d2")};
  const vec3 SUNLIGHT = ${hex("#ffe2b5")};
  const vec3 SHADED = ${hex("#afc5dc")};
  const vec3 TREES = ${hex("#78918d")};
  const vec3 SNOWS = ${hex("#dfe5ec")};
  /** The plain sky that way: up it goes from the warm horizon to blue, warmest round the sun. */
  vec3 skyOf(vec3 way) {
    float up = way.y / max(length(way.xz), 0.001);
    float side = 0.5 + 0.5 * dot(normalize(way.xz + 1e-5), normalize(SEEN.xz));
    vec3 low = mix(mix(MIDDLE, HORIZON, 0.45), HORIZON, side);
    vec3 c = mix(low, MIDDLE, smoothstep(0.0, 0.34, up));
    c = mix(c, UPPER, smoothstep(0.2, 1.1, up));
    return mix(c, SUNLIGHT, 0.35 * pow(max(0.0, dot(way, SEEN)), 14.0));
  }`;
