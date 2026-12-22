import type { MeshStandardMaterial } from "three";

/**
 * His blanket and Santa hat, drawn with texture instead of triangles: padded diamonds stitched into
 * the blanket, soft folds in the velvet, and fluff on the white fur. It only tilts the light, so the
 * shapes themselves can be very simple (tools/clothes.mjs makes them so).
 * Everything hangs on `vRest`, the shape he was built in, so it stays put as he moves.
 */
export function sewn(material: MeshStandardMaterial) {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vRest;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvRest = position * 1.08; // HAT_GROW in tools/clothes.mjs");
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        /* glsl */ `#include <common>
        varying vec3 vRest;
        float speck(vec3 p) {
          p = fract(p * 0.3183099 + 0.1);
          p *= 17.0;
          return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
        }
        float fluff(vec3 p) {
          vec3 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(mix(speck(i), speck(i + vec3(1, 0, 0)), f.x), mix(speck(i + vec3(0, 1, 0)), speck(i + vec3(1, 1, 0)), f.x), f.y),
                     mix(mix(speck(i + vec3(0, 0, 1)), speck(i + vec3(1, 0, 1)), f.x), mix(speck(i + vec3(0, 1, 1)), speck(i + vec3(1, 1, 1)), f.x), f.y), f.z);
        }
        vec2 stitches(vec3 p) {
          float round = atan(p.x, p.y + 0.5) * 0.44; // around him, like a tape measure
          return abs(sin(PI * vec2(p.z + round, p.z - round) / 0.155));
        }
        float curls(vec3 p) {
          return fluff(p * 46.0) * 0.6 + fluff(p * 105.0) * 0.4;
        }
        /** How far the cloth stands up at a spot. kind: 0 blanket, 1 velvet, 2 fur. */
        float height(vec3 p, int kind) {
          if (kind == 0) {
            vec2 s = stitches(p);
            return pow(s.x * s.y + 0.05, 0.5) * 0.013; // the 0.05 rounds the crease, or it glitters
          }
          if (kind == 1) return fluff(p * vec3(15.0, 8.0, 15.0)) * 0.022 + fluff(p * 80.0) * 0.0012;
          return curls(p) * 0.02;
        }`,
      )
      .replace(
        "#include <normal_fragment_maps>",
        /* glsl */ `#include <normal_fragment_maps>
        float seam = 0.0;
        {
          bool red = vColor.r > 3.0 * vColor.g;
          int kind = red ? (vRest.y < 0.0 ? 0 : 1) : (vRest.y > 0.0 && vColor.g > 0.3 ? 2 : 3);
          if (kind < 3) {
            // How much cloth one pixel covers: too much, and the pattern would shimmer.
            float size = length(fwidth(vRest));
            float near = 1.0 - (kind == 2 ? smoothstep(0.006, 0.026, size) : smoothstep(0.012, 0.045, size));
            if (kind == 0) { vec2 s = stitches(vRest); seam = pow(1.0 - min(s.x, s.y), 4.0) * near; }
            if (kind == 2) seam = (1.0 - smoothstep(0.2, 0.7, curls(vRest))) * near * 0.75;
            // Which way it rises, measured on the cloth and then turned to the screen: smooth from pixel to pixel.
            float here = height(vRest, kind);
            const vec2 e = vec2(0.0025, 0.0);
            vec3 rise = (vec3(height(vRest + e.xyy, kind), height(vRest + e.yxy, kind), height(vRest + e.yyx, kind)) - here) / e.x * near;
            vec3 across = dFdx(-vViewPosition), down = dFdy(-vViewPosition);
            vec3 r1 = cross(down, normal), r2 = cross(normal, across);
            float det = dot(across, r1) * faceDirection;
            vec3 lean = (dot(rise, dFdx(vRest)) * r1 + dot(rise, dFdy(vRest)) * r2) / max(abs(det), 1e-9);
            lean *= min(1.0, 0.9 / max(length(lean), 1e-4)); // never steeper than about 40 degrees
            normal = normalize(normal - sign(det) * lean);
          }
        }
        diffuseColor.rgb *= 1.0 - 0.38 * seam * seam;`,
      )
      .replace(
        "#include <opaque_fragment>",
        /* glsl */ `// Velvet: the edges that turn away catch a little light.
        outgoingLight += diffuseColor.rgb * 0.5 * pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 3.0);
        #include <opaque_fragment>`,
      );
  };
  material.customProgramCacheKey = () => "sewn";
}
