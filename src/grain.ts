// Wood, drawn by the shader: for the barn's boards (Barn.tsx) and its floor (road.ts).
import { level } from "./quality";

/** Streaks along the wood. */
export const GRAIN = /* glsl */ `
  float dots(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  float soft(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(dots(i), dots(i + vec2(1.0, 0.0)), f.x), mix(dots(i + vec2(0.0, 1.0)), dots(i + 1.0), f.x), f.y);
  }
  /** Across the board and along it, in meters. Gone where it would be finer than the screen's dots. */
  float grain(vec2 at, float own) {
    float wave = at.x + 0.012 * sin(at.y * 2.1 + own * 40.0), fine = fwidth(at.x);
    return (soft(vec2(wave * 55.0, at.y * 1.7) + own * 91.0) - 0.5) * (1.0 - smoothstep(0.004, 0.012, fine))
      ${level > 0 ? "+ 0.6 * (soft(vec2(wave * 170.0, at.y * 4.3) + own * 37.0) - 0.5) * (1.0 - smoothstep(0.0012, 0.004, fine))" : ""}
      + 0.5 * (soft(vec2(at.x * 9.0, at.y * 0.8) + own * 17.0) - 0.5);
  }
  /** 1 on a line this far either side of 0, never thinner than the screen's dots but fainter instead. */
  float line(float d, float half_, float aa) { return (1.0 - smoothstep(half_ - aa * 0.5, half_ + aa, abs(d))) * min(1.0, 2.0 * half_ / max(aa, 1e-5)); }`;
