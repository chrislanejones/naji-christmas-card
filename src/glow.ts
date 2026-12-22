// Naji out in the afternoon: the low sun along his edges, the snow's light under his belly and chin, the sky in his eyes, and
// light thrown up off the ice when he stands by the water tank. On top of what the card's one sun does to him.
import { Vector3, type MeshStandardMaterial } from "three";
import { AIR, air } from "./air";

export const glow = {
  /** 1 out of doors, 0 in the barn. */
  uOut: { value: 1 },
  /** How much light the ice throws on him, and where the ice is. */
  uIce: { value: 0 },
  uTank: { value: new Vector3() },
  uTime: { value: 0 },
};

/** Added last, over whatever the material does already (cloth.ts, strands.ts). */
export function glowing(material: MeshStandardMaterial) {
  if (material.userData.glowing) return;
  material.userData.glowing = true;
  const eyes = material.name === "eyes";
  // Hair and fur let the light through at their edges. Leather and hooves hardly do.
  const rim = { hair: 1.0, cloth: 0.7, brass: 0.15, coat: 0.6, hard: 0.2 }[material.name] ?? 0;
  const before = material.onBeforeCompile, key = material.customProgramCacheKey();
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    Object.assign(shader.uniforms, glow, { uAir: air });
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${AIR}\nuniform float uAir, uOut, uIce, uTime;\nuniform vec3 uTank;`)
      .replace("#include <opaque_fragment>", /* glsl */ `
        {
          mat3 turn = transpose(mat3(viewMatrix)); // from the screen to the world
          vec3 n = normalize(turn * normal), eye = normalize(turn * vViewPosition);
          float there = mix(0.35, 1.0, uAir) * uOut;
          float edge = pow(1.0 - saturate(dot(n, eye)), 3.0);
          float lit = smoothstep(-0.25, 0.75, dot(n, normalize(SEEN + vec3(0.0, 0.25, 0.0))));
          lit = max(lit, smoothstep(0.1, 0.95, -dot(eye, SEEN)) * smoothstep(-0.6, 0.1, dot(n, SEEN))); // the sun behind him
          ${eyes ? /* glsl */ `
          vec3 back = reflect(-eye, n), seen = back.y > 0.0 ? skyOf(back) : SNOWS * 0.8;
          seen = mix(TREES * 0.5, seen, smoothstep(0.015, 0.09, abs(back.y))); // the line of trees
          outgoingLight += seen * seen * (0.045 + 0.35 * edge * edge) * there;
          outgoingLight += vec3(1.0, 0.9, 0.72) * 1.8 * smoothstep(0.90, 0.95, dot(back, SUN)) * there;`
          : /* glsl */ `
          outgoingLight += ${rim.toFixed(2)} * edge * there * (0.12 + 1.9 * diffuseColor.rgb) * mix(0.35 * MIDDLE * MIDDLE, vec3(1.5, 1.08, 0.66), lit);
          outgoingLight += diffuseColor.rgb * smoothstep(0.1, 0.95, -n.y) * vec3(0.52, 0.60, 0.70) * there;`}
          ${material.name !== "brass" ? "" : /* glsl */ `
          if (diffuseColor.g > 0.5 * diffuseColor.r && diffuseColor.b < 0.4 * diffuseColor.g && diffuseColor.r > 0.2) {
            // Polished brass: it shows the sky, the snow and the line of trees in its own color.
            vec3 back = reflect(-eye, n), seen = back.y > 0.0 ? skyOf(back) : SNOWS * 0.55;
            seen = mix(TREES * 0.12, seen, smoothstep(0.03, 0.2, abs(back.y)));
            outgoingLight = outgoingLight * mix(1.0, 0.3, there) + diffuseColor.rgb * seen * 1.5 * there;
            outgoingLight += vec3(1.0, 0.8, 0.45) * 2.0 * smoothstep(0.86, 0.97, dot(back, SEEN)) * there;
          }`}
          if (uIce > 0.0) {
            // The sun comes up off the ice in slow bright threads.
            vec3 at = cameraPosition - turn * vViewPosition, to = uTank - at;
            float far = length(to);
            vec2 p = (at.xy + at.zz * vec2(0.7, 0.4)) * 7.0;
            p += 0.7 * vec2(sin(p.y * 1.3 + uTime * 0.9), sin(p.x * 1.1 - uTime * 0.7));
            float web = pow(1.0 - abs(sin(p.x) * 0.5 + sin(p.y * 1.2 + p.x * 0.4) * 0.5), 5.0);
            outgoingLight += (0.06 + diffuseColor.rgb) * vec3(1.0, 0.95, 0.84) * uIce * uOut * (0.4 + 2.6 * web) * saturate(dot(n, to / far) + 0.25) * (1.0 - smoothstep(0.5, 2.3, far));
          }
        }
        #include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => `${key}-glow-${material.name}`;
}
