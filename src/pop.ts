// The farm pops up out of the card part by part: the ground, then the trees in a wave, the barn,
// the bushes, the fences and the hay. tools/slim.mjs gives every point a hinge height and a turn in
// the order (the _POP attribute), so the whole farm still draws in the same few pieces.
// Fast devices get a real pop-up book: everything swings up from lying flat, the barn as a folding
// box, and rocks a little before it stands still. Elsewhere each part just grows up.
import { CUT } from "./cut";
import { Matrix4, type Material } from "three";
import { bent, BUSH_ORDER } from "./bushes";
import { air } from "./air";
import { Y } from "./card";
import { open, slosh, tank } from "./ice";
import { strong } from "./strong";
import { pushed, shiver } from "./trees";

/** 0 folded flat into the board, 1 standing. The one number the whole farm grows by. */
export const pop = { value: 0 };

/** Hinge heights are packed from LOW up, SPAN meters: the same numbers as in tools/slim.mjs. */
const LOW = -1;
const SPAN = 8;
/** Where the water trough stands (spots.trough in scene.json). */
const TX = "-0.85";
const TZ = "-3.1";
const GROUND = 0.3; // the ground is up by here
const TAKES = 0.2; // and each part takes this long
/** When the barn goes up (ORDER.barn in tools/slim.mjs), for its doors and for Naji inside it. */
const BARN = 0.3;

const ease = (x: number) => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};
/** How far up the barn is, 0 to 1. */
export const barnUp = () => ease((pop.value - BARN - (strong ? 0.1 : 0)) / TAKES);

/** Knocked-over hay: where each bale has got to (Explore). Standing where it was baked otherwise. */
export const BALES = 13;
/** And the ones on the trailer (load.ts), after those: they are not in farm.glb. */
const LOADED = 2;
export const baleMoves = Array.from({ length: BALES + LOADED }, () => new Matrix4());

/** 1 while a bale still has its cap of snow on (hay.ts). */
export const baleSnow = Array.from({ length: BALES + LOADED }, () => 1);

export type Part = "ground" | "field" | "tagged" | "barn" | "hay" | "ice";

/** Makes a material fold its shape flat by pop.value. */
export function popUp<M extends Material>(material: M, part: Part) {
  if (part === "barn") material.clippingPlanes = [CUT];
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uPop = pop;
    // Out on the farm the afternoon warms what the sun is on, and cools the shade.
    shader.uniforms.uAir = air;
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float uAir;")
      .replace(
        "#include <opaque_fragment>",
        `float bright = dot(outgoingLight, vec3(0.3, 0.6, 0.1));
        outgoingLight *= mix(vec3(1.0), mix(vec3(0.93, 0.985, 1.07), vec3(1.05, 1.025, 0.985), smoothstep(0.12, 0.62, bright)), uAir);
        #include <opaque_fragment>`,
      );
    if (part === "hay") Object.assign(shader.uniforms, { uBales: { value: baleMoves }, uCaps: { value: baleSnow } });
    if (part === "ice") shader.uniforms.uSlosh = { value: slosh };
    const tips = strong && (part === "tagged" || part === "ice"); // the water tank can go over
    if (tips) Object.assign(shader.uniforms, { uTank: { value: tank.tank }, uJug: { value: tank.jug }, uSpilt: tank.spilt, uBroken: open.broken });
    if (part === "tagged") Object.assign(shader.uniforms, { uBent: { value: bent }, uShiver: { value: shiver }, uPushed: { value: pushed } });
    const tagged = part === "tagged" || part === "hay" || part === "ice";
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        /* glsl */ `#include <common>
        uniform float uPop;
        ${tagged ? "attribute vec2 _pop;" : ""}
        ${part === "tagged" ? `uniform vec4 uBent[${bent.length}]; uniform vec4 uShiver; uniform vec2 uPushed;` : ""}
        ${part === "ice" ? "attribute vec2 _mid; uniform vec4 uSlosh;" : ""}
        ${tips ? "uniform mat4 uTank; uniform mat4 uJug; uniform float uSpilt; uniform float uBroken;" : ""}
        ${part === "hay" ? `attribute float _cap; uniform mat4 uBales[${BALES}]; uniform float uCaps[${BALES}];` : ""}
        float popEase(float x) { return smoothstep(0.0, 1.0, x); }`,
      )
      .replace(
        "#include <begin_vertex>",
        /* glsl */ `#include <begin_vertex>
        {
          float size = length(modelMatrix[1].xyz);
          vec3 spot = (modelMatrix * vec4(transformed, 1.0)).xyz;
          float up = popEase(uPop / ${GROUND.toFixed(2)});
          float hinge = ${Y.inner.toFixed(3)};
          ${tips && part === "tagged" ? TANK : ""}
          ${part === "tagged" ? BENT + SHIVER : ""}
          ${SHAPE[part]}
          transformed = (spot - modelMatrix[3].xyz) / size;
        }`,
      );
  };
  material.customProgramCacheKey = () => `pop-${part}-${strong}`;
  return material;
}

/** The tank's own points: the ones by where it stands that come up with it (ORDER.trough in slim.mjs). */
const TANK = /* glsl */ `
          if (abs(_pop.y - 0.698) < 0.003 && abs(spot.x - ${TX}) < 0.5 && abs(spot.z - ${TZ}) < 0.75 && spot.y < 0.8) {
            // Spilt, the face of the water is gone, and the tank is hollow (Spill.tsx lines it).
            if (uSpilt > 0.5 && abs(spot.y - 0.534) < 0.012 && abs(spot.x - ${TX}) < 0.37) spot = vec3(${TX}, 0.03, ${TZ});
            spot = (uTank * vec4(spot, 1.0)).xyz;
          }`;

/** A bush he steps on: it goes flat, and its twigs out to the sides (bushes.ts). */
const BENT = BUSH_ORDER.map((order, i) => /* glsl */ `
          if (abs(_pop.y - ${order.toFixed(3)}) < 0.004 && uBent[${i}].w != 0.0 && distance(spot.xz, uBent[${i}].xy) < uBent[${i}].z) {
            float foot = ${LOW.toFixed(1)} + _pop.x * ${SPAN.toFixed(1)};
            spot.xz = uBent[${i}].xy + (spot.xz - uBent[${i}].xy) * (1.0 + 0.3 * uBent[${i}].w);
            spot.y = foot + (spot.y - foot) * (1.0 - 0.84 * uBent[${i}].w);
          }`).join("");

/** A tree he ran into: its top sways most. The barn and the fences by it come up at other times, so they stand still. */
const SHIVER = /* glsl */ `
          if (uShiver.w != 0.0 && _pop.y > 0.1 && _pop.y < 0.51 && abs(_pop.y - ${BARN.toFixed(2)}) > 0.003 && distance(spot.xz, uShiver.xy) < uShiver.z + 0.4) {
            float high = max(0.0, spot.y - (${LOW.toFixed(1)} + _pop.x * ${SPAN.toFixed(1)}));
            spot.xz += uPushed * uShiver.w * min(1.3, high * high * 0.22);
          }`;

// The files' parts are only moved and sized, never turned, so "world to part" is a plain division.
const stand = (base: string, order: string, over: string) => (strong ? fold(base, order, over) : grow(base, order));

/** Swings a part up on its hinge. `over` is the way it lies when folded, flat on the ground. */
const fold = (base: string, order: string, over: string) => /* glsl */ `
  float base = ${base};
  float order = ${order};
  float mine = clamp((uPop - order) / min(0.42, 1.0 - order), 0.0, 1.0);
  float still = 1.0 - mine;
  float swing = 1.5708 * (1.0 - still * still * cos(3.6 * mine)); // past upright and back
  float high = spot.y - base;
  vec2 over = ${over};
  spot.xz += over * high * cos(swing) * step(0.0005, still);
  spot.y = hinge + (base - hinge) * up + high * max(sin(swing), 0.1) - (mine < 0.05 ? 0.06 : 0.0);
  if (mine < 0.05) spot.y = min(spot.y, hinge + (base - hinge) * up - 0.06);`;

const grow = (base: string, order: string) => /* glsl */ `
  float base = ${base};
  float mine = popEase((uPop - ${order}) / ${TAKES.toFixed(2)});
  // Folded, it hides just under the paper. It never lies thinner than an eighth of its height, or
  // its dark undersides would show through. Standing up it goes a touch too far, then settles.
  float tall = mine < 0.02 ? 0.0 : max(mine, 0.12) * (1.0 + 0.07 * sin(mine * 3.14159));
  spot.y = hinge + (base - hinge) * up + (spot.y - base) * tall - (mine < 0.02 ? 0.06 : 0.0);`;

const SHAPE: Record<Part, string> = {
  // Lying flat, the ground keeps a little above the snow round it, so the two never fight.
  ground: "spot.y = hinge + (spot.y - hinge) * up + 0.04 * (1.0 - up);",
  field: "spot.y = hinge + (spot.y - hinge) * up + 0.012 * (1.0 - up);",
  barn: stand("0.0", BARN.toFixed(2), "vec2(1.0, 0.0)"),
  // The barn folds over sideways, like its doors above. The trees lie
  // toward the middle and the rest away from you, so it's their sunny sides that show.
  tagged: stand(
    `${LOW.toFixed(1)} + _pop.x * ${SPAN.toFixed(1)}`,
    "_pop.y",
    `(abs(base) < 0.02 && abs(_pop.y - ${BARN.toFixed(2)}) < 0.003 ? vec2(1.0, 0.0)
      : _pop.y < 0.31 ? vec2(0.9, -0.2) : _pop.y < 0.5 ? vec2(-0.9, -0.2) : vec2(0.2, -0.9))`,
  ),
  // Every piece slides with the water, bobs, tips and turns a little, each in its own time.
  ice: /* glsl */ `
    float piece = floor(_pop.y * 255.0 + 0.5);
    vec2 mid = vec2(${TX}, ${TZ}) + _mid * 2.0 - 1.0;
    vec2 off = spot.xz - mid;
    float jug = piece < 0.5 ? 1.0 : 0.0;
    float own = fract(piece * 0.618);
    float beat = uSlosh.w * (5.0 + 3.0 * own) + piece * 2.4;
    // Still frozen to the rest (IceSheet.tsx): it stays put. The jug bobs in its hole.
    float loose = ${strong ? `jug > 0.5 ? 1.0 : smoothstep(0.0, 0.06, uBroken - distance(mid, vec2(-0.95, -2.82)) / ${open.FAR.toFixed(2)})` : "1.0"};
    float rock = uSlosh.y * loose;
    ${strong ? "if (jug < 0.5) vColor.rgb = mix(vColor.rgb, vec3(0.3, 0.42, 0.5), 0.5); // as pale as the sheet it broke from" : ""}
    float yaw = rock * 0.5 * sin(beat * 0.6);
    vec2 turned = vec2(off.x * cos(yaw) - off.y * sin(yaw), off.x * sin(yaw) + off.y * cos(yaw));
    vec2 moved = mid - vec2(${TX}, ${TZ}) + uSlosh.xz * (0.6 + 0.5 * own) * loose;
    vec2 room = jug > 0.5 ? vec2(0.24, 0.50) : vec2(0.29, 0.55);
    moved = clamp(moved, -max(room, abs(mid - vec2(${TX}, ${TZ}))), max(room, abs(mid - vec2(${TX}, ${TZ}))));
    vec2 lean = rock * vec2(sin(beat), cos(beat * 1.1)) * (jug > 0.5 ? 0.35 : 0.55);
    // It leans as one stiff thing, turned about a level line. Sliding its points along instead would squash it.
    float tilt = atan(length(lean));
    vec3 line = vec3(-lean.y, 0.0, lean.x) / max(length(lean), 1e-5), arm = vec3(turned.x, spot.y - 0.534, turned.y);
    arm = arm * cos(tilt) + cross(line, arm) * sin(tilt) + line * dot(line, arm) * (1.0 - cos(tilt));
    spot = vec3(${TX} + moved.x, 0.534 + rock * 0.035 * (0.5 + 0.5 * sin(beat * 1.3)), ${TZ} + moved.y) + arm;
    ${strong ? `
    // Knocked over: the jug rolls away, and the water and the ice go with the tank until they are out.
    if (jug > 0.5) spot = (uJug * vec4(spot, 1.0)).xyz;
    else spot = uSpilt > 0.5 ? vec3(${TX}, -3.0, ${TZ}) : (uTank * vec4(spot, 1.0)).xyz;` : ""}
    ${stand("0.0", "0.7", "vec2(0.2, 0.9)")}`,
  hay: /* glsl */ `
    float bale = floor(_pop.y * 255.0 + 0.5);
    spot = (uBales[int(bale)] * vec4(spot, 1.0)).xyz;
    ${stand(`${LOW.toFixed(1)} + _pop.x * ${SPAN.toFixed(1)}`, `(0.6 + 0.2 * bale / ${BALES.toFixed(1)})`, "vec2(-0.9, 0.2)")}
    if (_cap > 0.5 && uCaps[int(bale)] < 0.5) spot = vec3(0.0, -30.0, 0.0); // its snow is off: under the table with it`,
};
