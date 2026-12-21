// The farm pops up out of the card part by part: the ground, then the trees in a wave, the barn,
// the bushes, the fences and the hay. tools/slim.mjs gives every point a hinge height and a turn in
// the order (the _POP attribute), so the whole farm still draws in the same few pieces.
import { Matrix4, type Material } from "three";
import { Y } from "./card";

/** 0 folded flat into the board, 1 standing. The one number the whole farm grows by. */
export const pop = { value: 0 };

/** Hinge heights are packed from LOW up, SPAN meters: the same numbers as in tools/slim.mjs. */
const LOW = -1;
const SPAN = 8;
const GROUND = 0.3; // the ground is up by here
const TAKES = 0.2; // and each part takes this long
/** When the barn goes up (ORDER.barn in tools/slim.mjs), for its doors and for Naji inside it. */
const BARN = 0.3;

const ease = (x: number) => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};
/** How far up the barn is, 0 to 1. */
export const barnUp = () => ease((pop.value - BARN) / TAKES);

/** Knocked-over hay: where each bale has got to (Explore). Standing where it was baked otherwise. */
export const BALES = 13;
export const baleMoves = Array.from({ length: BALES }, () => new Matrix4());

export type Part = "ground" | "field" | "tagged" | "barn" | "hay";

/** Makes a material fold its shape flat by pop.value. */
export function popUp(material: Material, part: Part) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uPop = pop;
    if (part === "hay") shader.uniforms.uBales = { value: baleMoves };
    const tagged = part === "tagged" || part === "hay";
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        /* glsl */ `#include <common>
        uniform float uPop;
        ${tagged ? "attribute vec2 _pop;" : ""}
        ${part === "hay" ? `uniform mat4 uBales[${BALES}];` : ""}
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
          ${SHAPE[part]}
          transformed = (spot - modelMatrix[3].xyz) / size;
        }`,
      );
  };
  material.customProgramCacheKey = () => `pop-${part}`;
  return material;
}

// The files' parts are only moved and sized, never turned, so "world to part" is a plain division.
const stand = (base: string, order: string) => /* glsl */ `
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
  barn: stand("0.0", BARN.toFixed(2)),
  tagged: stand(`${LOW.toFixed(1)} + _pop.x * ${SPAN.toFixed(1)}`, "_pop.y"),
  hay: /* glsl */ `
    float bale = floor(_pop.y * 255.0 + 0.5);
    spot = (uBales[int(bale)] * vec4(spot, 1.0)).xyz;
    ${stand(`${LOW.toFixed(1)} + _pop.x * ${SPAN.toFixed(1)}`, `(0.6 + 0.2 * bale / ${BALES.toFixed(1)})`)}`,
};
