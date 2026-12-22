import type { MeshStandardMaterial } from "three";

/** Seconds, for the breeze in his mane and tail. Stands still with reduced motion. */
export const breeze = { value: 0 };

/**
 * His mane and tail are 1,200 flat locks with strands drawn on them. All of this is in how they are drawn, so it
 * costs no triangles: tips that don't break up into dots from far off, roots that end unevenly instead of in a
 * straight cut, light that runs along the strands as on real hair, and a little breeze.
 * On each lock v is 1 at the root and 0 at the tip.
 */
export function brushed(material: MeshStandardMaterial) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uBreeze = breeze;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uBreeze;")
      .replace(
        "#include <begin_vertex>",
        /* glsl */ `#include <begin_vertex>
        {
          float loose = 1.0 - uv.y;
          loose *= loose;
          transformed.x += loose * (0.016 * sin(uBreeze * 1.7 + position.z * 5.0 + position.y * 3.0) + 0.006 * sin(uBreeze * 4.3 + position.y * 21.0));
          transformed.z += loose * 0.007 * sin(uBreeze * 2.3 + position.y * 6.0 + position.x * 30.0);
        }`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <alphatest_fragment>",
        /* glsl */ `
        // Small copies of the picture blur thin strands away: make up for it, or his tail thins out from afar.
        vec2 texel = vMapUv * 512.0;
        float blur = max(0.0, 0.5 * log2(max(dot(dFdx(texel), dFdx(texel)), dot(dFdy(texel), dFdy(texel)))));
        diffuseColor.a = min(1.0, diffuseColor.a * (1.0 + 0.32 * blur));
        float strand = fract(sin(floor(vMapUv.x * 120.0) * 12.9898) * 43758.5453);
        diffuseColor.a *= 1.0 - smoothstep(0.0, 0.03, vMapUv.y - 0.86 - 0.13 * strand);
        #include <alphatest_fragment>`,
      )
      // A lock seen from behind is lit like its front: turned round, half of them went black.
      .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\nnormal *= faceDirection;")
      .replace(
        "#include <opaque_fragment>",
        /* glsl */ `
        #if NUM_DIR_LIGHTS > 0
        {
          // Which way the strand runs here, from how v changes over the lock.
          vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition);
          float vx = dFdx(vMapUv.y), vy = dFdy(vMapUv.y);
          vec3 r1 = cross(py, normal), r2 = cross(normal, px);
          vec3 along = vx * r1 + vy * r2;
          along = normalize(along + normal * (strand - 0.5) * 0.35 * length(along) + 1e-9);
          vec3 half_ = normalize(directionalLights[0].direction + normalize(vViewPosition));
          float off = dot(along, half_);
          float shine = pow(max(0.0, 1.0 - off * off), 40.0) * smoothstep(-0.2, 0.5, dot(normal, directionalLights[0].direction));
          outgoingLight += (diffuseColor.rgb * 0.7 + vec3(0.02, 0.012, 0.008)) * shine;
        }
        #endif
        #include <opaque_fragment>`,
      );
  };
  material.customProgramCacheKey = () => "brushed";
}
