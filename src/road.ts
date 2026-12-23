// The road and the snow up close. The farm's ground is one small picture (3 cm a dot), soft when you ride over it.
// The shader finds the dirt in it by its color, makes its edges crisp, and lays grit, small stones and two worn
// tracks over it, and a fine grain and a few glints over the snow. No triangles and nothing to download. Not on slow devices.
import { LONG, WIDE as ACROSS } from "./barn";
import { SUN } from "./air";
import { GRAIN } from "./grain";
import { DataTexture, DataUtils, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, RedFormat, RepeatWrapping, Vector4, type Material } from "three";
import { level } from "./quality";

const SIZE = 512; // dots across the grain, which repeats every TILE meters
const TILE = 3.1;
const DOT = SIZE / TILE;

/** The same numbers every visit. */
function dice(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Red: soft blotches. Green: grit. Blue: little stones, lit from the sun's side. Alpha: glints. Far off it all fades to gray by itself (mipmaps). */
function grain() {
  const roll = dice(1225);
  const n = SIZE * SIZE;
  const out = new Uint8Array(n * 4);
  const blotch = new Float32Array(n), grit = new Float32Array(n);
  const layer = (into: Float32Array, cells: number, strong: number) => {
    const g = Float32Array.from({ length: cells * cells }, () => roll() - 0.5);
    const step = cells / SIZE;
    for (let y = 0; y < SIZE; y++) {
      const v = y * step, y0 = Math.floor(v), y1 = (y0 + 1) % cells, fy = (v - y0) ** 2 * (3 - 2 * (v - y0));
      for (let x = 0; x < SIZE; x++) {
        const u = x * step, x0 = Math.floor(u), x1 = (x0 + 1) % cells, fx = (u - x0) ** 2 * (3 - 2 * (u - x0));
        const top = g[y0 * cells + x0] * (1 - fx) + g[y0 * cells + x1] * fx;
        const low = g[y1 * cells + x0] * (1 - fx) + g[y1 * cells + x1] * fx;
        into[y * SIZE + x] += (top * (1 - fy) + low * fy) * strong;
      }
    }
  };
  for (const [cells, much] of [[8, 0.8], [19, 0.5], [47, 0.35], [101, 0.2]]) layer(blotch, cells, much);
  for (const [cells, much] of [[128, 0.7], [256, 0.7]]) layer(grit, cells, much);
  for (let i = 0; i < n; i++) {
    out[i * 4] = 255 * Math.min(1, Math.max(0, 0.5 + blotch[i]));
    out[i * 4 + 1] = 255 * Math.min(1, Math.max(0, 0.5 + grit[i]));
    out[i * 4 + 2] = 128;
    out[i * 4 + 3] = roll() > 0.9975 ? 255 : 0;
  }
  for (let k = 0; k < 420; k++) {
    const cx = roll() * SIZE, cy = roll() * SIZE, turn = roll() * Math.PI;
    const r = (0.008 + 0.028 * roll() ** 3) * DOT, flat = 0.6 + 0.35 * roll(), own = (roll() - 0.5) * 0.2;
    const reach = Math.ceil(r * 1.9);
    for (let y = -reach; y <= reach; y++) {
      for (let x = -reach; x <= reach; x++) {
        const at = (((Math.floor(cy) + y + SIZE) % SIZE) * SIZE + ((Math.floor(cx) + x + SIZE) % SIZE)) * 4 + 2;
        const far = (px: number, py: number) => Math.hypot(px * Math.cos(turn) + py * Math.sin(turn), (py * Math.cos(turn) - px * Math.sin(turn)) / flat) / r;
        const d = far(x, y);
        // The sun comes from -x, +z. The road lays this down turned (GROUND), so here that is nearly straight -x.
        if (d < 1) out[at] = 128 + 127 * Math.max(-1, Math.min(1, (0.34 + own + (0.6 * (0.27 * y - 0.96 * x)) / r) * Math.min(1, (1 - d) * 3)));
        else if (far(x - r * 0.65, y + r * 0.18) < 1.05 && out[at] === 128) out[at] = 84;
      }
    }
  }
  const t = new DataTexture(out, SIZE, SIZE);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = level === 2 ? 8 : 4;
  t.needsUpdate = true;
  return t;
}

const [X0, Z0, WIDE, DEEP] = [-17, -13, 34, 20]; // the piece of the farm the map below covers, in meters
const CELLS = 6; // to the meter
const FAR = 2.5;

let farFrom: Float32Array | null = null;
/** How far this spot is from the middle of his road, in meters (2.5 at most, and before the farm is drawn). */
export function offRoad(x: number, z: number) {
  const u = Math.floor((x - X0) * CELLS), v = Math.floor((z - Z0) * CELLS);
  return farFrom && u >= 0 && v >= 0 && u < WIDE * CELLS && v < DEEP * CELLS ? farFrom[v * WIDE * CELLS + u] : FAR;
}

/** The same for the shader, as a picture. */
function middle(points: number[][]) {
  const w = WIDE * CELLS, h = DEEP * CELLS, reach = Math.ceil(FAR * CELLS);
  const far = new Float32Array(w * h).fill(FAR);
  for (const [px, , pz] of points) {
    const cx = Math.floor((px - X0) * CELLS), cy = Math.floor((pz - Z0) * CELLS);
    for (let y = Math.max(0, cy - reach); y <= Math.min(h - 1, cy + reach); y++) {
      for (let x = Math.max(0, cx - reach); x <= Math.min(w - 1, cx + reach); x++) {
        const d = Math.hypot((x + 0.5) / CELLS + X0 - px, (y + 0.5) / CELLS + Z0 - pz);
        if (d < far[y * w + x]) far[y * w + x] = d;
      }
    }
  }
  farFrom = far;
  const t = new DataTexture(Uint16Array.from(far, (v) => DataUtils.toHalfFloat(v)), w, h, RedFormat, HalfFloatType);
  t.magFilter = t.minFilter = LinearFilter;
  t.needsUpdate = true;
  return t;
}

/** The floor's light, from scene.json. */
function planks({ floor, size: [wide, high] }: { floor: string; size: number[] }) {
  const rgb = Uint8Array.from(atob(floor), (c) => c.charCodeAt(0)), data = new Uint8Array(wide * high * 4).map((_, i) => (i % 4 === 3 ? 255 : rgb[(i >> 2) * 3 + (i % 4)]));
  const t = new DataTexture(data, wide, high);
  t.magFilter = t.minFilter = LinearFilter;
  t.needsUpdate = true;
  return t;
}

let made: { uGrain: { value: DataTexture }; uMiddle: { value: DataTexture } } | null = null;

/** Adds it to a popUp material (pop.ts): the farm's ground, or the plain snow round it. */
export function upClose<M extends Material>(material: M, part: "ground" | "field", road: number[][], [bx, , bz, turn]: number[], floor: { floor: string; size: number[] }) {
  if (level === 0) return material;
  made ??= { uGrain: { value: grain() }, uMiddle: { value: middle(road) } };
  const uniforms = made;
  const popped = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    popped.call(material, shader, renderer);
    Object.assign(shader.uniforms, uniforms, { uFloor: { value: planks(floor) }, uBarn: { value: new Vector4(bx, bz, Math.cos(turn), Math.sin(turn)) } });
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vSpot;")
      .replace("transformed = (spot -", "vSpot = spot;\n          transformed = (spot -");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vSpot;\nuniform sampler2D uGrain;\nuniform sampler2D uMiddle;\nuniform vec4 uBarn;\nuniform sampler2D uFloor;\n" + GRAIN + FENCE)
      .replace(part === "ground" ? "#include <map_fragment>" : "#include <color_fragment>", part === "ground" ? GROUND : `#include <color_fragment>\n{ ${SNOW} }`);
  };
  const key = material.customProgramCacheKey();
  material.customProgramCacheKey = () => `${key}-close`;
  return material;
}

/** The fence round the farm (tools/ringfence.mjs has the same numbers): how far out it stands, its two boards, and its posts, `apart` along each side. */
const RAILS = { x: 17.2, back: -15.5, front: 7.5, boards: [[0.42, 0.57], [0.87, 1.02]], tall: 1.16, half: 0.08, apart: [34.4 / 10, 23 / 7] };
/** How far a meter of it throws its shadow, along x and z. */
const [PAST_X, PAST_Z] = [-SUN.x / SUN.y, -SUN.z / SUN.y];
const g = (n: number) => n.toFixed(4);
/** One side's shadow: "up" is how high on the fence the sun is stopped for this spot, "along" where on that side. */
const FENCE = /* glsl */ `
  uniform float uPop; // how far the farm has popped up (pop.ts)
  float fenceShade(float up, float along, float from, float to, float apart) {
    float soft = 0.02 + fwidth(up) + 0.03 * up, k = abs(fract((along - from) / apart + 0.5) - 0.5) * apart, wide = 0.02 + fwidth(along) + 0.03 * up;
    float board = ${RAILS.boards.map(([lo, hi]) => `smoothstep(${g(lo)} - soft, ${g(lo)} + soft, up) * (1.0 - smoothstep(${g(hi)} - soft, ${g(hi)} + soft, up))`).join(" + ")};
    float post = (1.0 - smoothstep(${g(RAILS.half)} - wide, ${g(RAILS.half)} + wide, k)) * (1.0 - smoothstep(${g(RAILS.tall)} - soft, ${g(RAILS.tall)} + soft, up));
    return up < 0.0 || along < from || along > to ? 0.0 : max(board, post);
  }`;
const FENCED = /* glsl */ `
  {
    vec4 up = vec4(vSpot.x + ${g(RAILS.x)}, vSpot.x - ${g(RAILS.x)}, vSpot.z - ${g(RAILS.front)}, vSpot.z - ${g(RAILS.back)}) / vec4(${g(PAST_X)}, ${g(PAST_X)}, ${g(PAST_Z)}, ${g(PAST_Z)});
    vec4 along = vec4(vSpot.zz - up.xy * ${g(PAST_Z)}, vSpot.xx - up.zw * ${g(PAST_X)});
    float shade = max(
      max(fenceShade(up.x, along.x, ${g(RAILS.back)}, ${g(RAILS.front)}, ${g(RAILS.apart[1])}), fenceShade(up.y, along.y, ${g(RAILS.back)}, ${g(RAILS.front)}, ${g(RAILS.apart[1])})),
      max(fenceShade(up.z, along.z, ${g(-RAILS.x)}, ${g(RAILS.x)}, ${g(RAILS.apart[0])}), fenceShade(up.w, along.w, ${g(-RAILS.x)}, ${g(RAILS.x)}, ${g(RAILS.apart[0])})));
    diffuseColor.rgb *= 1.0 - shade * smoothstep(0.56, 0.8, uPop) * vec3(0.3, 0.25, 0.19);
  }`;

/** The colors here are square roots of the light, near enough to how they look on the screen. */
const SNOW = /* glsl */ `
  float flatness = smoothstep(0.62, 0.86, abs(normalize(cross(dFdx(vSpot), dFdy(vSpot))).y)); // laid from above, it would streak down a bank
  vec4 bits = mix(vec4(0.5, 0.5, 0.5, 0.0), texture2D(uGrain, vSpot.xz / ${TILE.toFixed(2)}), flatness);
  vec3 look = sqrt(diffuseColor.rgb);
  float white = smoothstep(0.62, 0.8, look.b);
  look *= 1.0 + white * (0.045 * (bits.g - 0.5) + 0.025 * (bits.r - 0.5));
  // Each glint shows from its own few directions, so they come and go as you move.
  vec3 toEye = normalize(cameraPosition - vSpot);
  float turn = fract(dot(toEye, vec3(7.0, 5.0, 9.0)) + dot(floor(vSpot.xz * 9.0), vec2(0.37, 0.71)));
  look += white * smoothstep(0.35, 0.9, bits.a) * smoothstep(0.5, 0.0, abs(turn - 0.5) * 2.0) * 0.3;
  diffuseColor.rgb = look * look;${FENCED}`;

const GROUND = /* glsl */ `
  {
    vec2 at = vSpot.xz;
    vec2 dirt = vec2(at.x * 0.8 - at.y * 0.6, at.x * 0.6 + at.y * 0.8); // turned, so the repeat doesn't line up with the snow's
    vec4 big = texture2D(uGrain, dirt / 9.7);
    vec4 fine = texture2D(uGrain, dirt / ${TILE.toFixed(2)});
    float flatness = smoothstep(0.62, 0.86, abs(normalize(cross(dFdx(vSpot), dFdy(vSpot))).y));
    fine = mix(vec4(0.5), fine, flatness);
    vec3 c = sqrt(texture2D(map, vMapUv).rgb);
    // Dirt is warm, grass is green and snow is neither.
    float warm = smoothstep(0.015, 0.115, c.r - c.b) * smoothstep(-0.05, 0.02, c.r - c.g);
    float mid = texture2D(uMiddle, (at - vec2(${X0.toFixed(1)}, ${Z0.toFixed(1)})) / vec2(${WIDE.toFixed(1)}, ${DEEP.toFixed(1)})).r;
    float near = 1.0 - smoothstep(1.5, 2.2, mid);
    // The soft edge between snow and dirt made crisp and ragged. In between, it keeps the picture's own light.
    float ragged = warm + (fine.r - 0.5) * 0.5 + (fine.g - 0.5) * 0.16;
    float crisp = smoothstep(0.40, 0.60, ragged);
    float edge = flatness * near * (1.0 - smoothstep(0.02, 0.1, c.g - c.r)); // not against the grass
    float light = c.g / mix(0.86, 0.755, warm);
    vec3 there = mix(vec3(0.855, 0.865, 0.875), vec3(0.795, 0.745, 0.675), crisp) * light;
    c = mix(c, there, edge * 4.0 * warm * (1.0 - warm));
    float road = mix(warm, crisp, edge) * near;
    // Two tracks worn into it, a little darker and smoother, not quite even.
    float wander = (big.r - 0.5) * 0.16;
    float track = (1.0 - smoothstep(0.08, 0.25, abs(mid - 0.42 + wander))) * (0.8 + 0.8 * (big.r - 0.5));
    track = clamp(track, 0.0, 1.0);
    c *= 1.0 - road * 0.15 * track * vec3(0.85, 1.0, 1.2);
    c *= 1.0 + road * (0.11 * (fine.g - 0.5) * (1.0 - 0.5 * track) + 0.07 * (fine.r - 0.5) + 0.06 * (big.r - 0.5));
    c += road * (1.0 - 0.75 * track) * smoothstep(0.35, 0.6, big.r + 0.15) * (fine.b - 0.502) * 0.75;
    // The snow piles up a little along the edge of the dirt, and shades it.
    c *= 1.0 - edge * 0.07 * smoothstep(0.45, 0.62, ragged) * (1.0 - smoothstep(0.62, 0.95, ragged));
    diffuseColor.rgb *= c * c;
    // In the barn: worn planks along the aisle, wisps of straw, and the light that gets in there (tools/barnlight.mjs).
    vec2 off = at - uBarn.xy, in_ = vec2(off.x * uBarn.z - off.y * uBarn.w, off.x * uBarn.w + off.y * uBarn.z);
    if (abs(in_.x) < ${(LONG + 0.05).toFixed(2)} && abs(in_.y) < ${ACROSS.toFixed(2)}) {
      float n = in_.y / 0.23, aa = fwidth(in_.y), own = dots(vec2(floor(n), 7.0)), x = (fract(n) - 0.5) * 0.23, joint = in_.x + own * 2.3;
      vec3 wood = vec3(0.33, 0.205, 0.118) * (0.86 + 0.28 * dots(vec2(floor(n), floor(joint / 2.3))) + 0.4 * grain(in_.yx, own));
      wood *= 1.0 - 0.75 * line(abs(x) - 0.115, 0.004, aa) - 0.6 * line((fract(joint / 2.3) - 0.5) * 2.3, 0.003, fwidth(joint));
      wood = mix(wood, wood * vec3(1.18, 1.14, 1.08) + 0.012, smoothstep(1.3, 0.1, abs(in_.y))); // paler where he walks
      float straw = smoothstep(0.70, 0.80, soft(vec2(in_.x * 52.0 + in_.y * 31.0, in_.y * 6.0 - in_.x * 8.0))) * smoothstep(0.42, 0.75, soft(in_ * 2.3) + 0.12 * abs(in_.y));
      wood = mix(wood, vec3(0.62, 0.44, 0.19), 0.75 * straw * (1.0 - smoothstep(0.01, 0.04, aa)));
      vec3 lit = texture2D(uFloor, in_ / vec2(${(LONG * 2).toFixed(2)}, ${(ACROSS * 2).toFixed(2)}) + 0.5).rgb;
      diffuseColor.rgb = wood * lit * lit * 1.4;
    }
  }
  { ${SNOW} }`;
