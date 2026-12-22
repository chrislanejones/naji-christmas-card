// Snow that stays where it lands: on whatever faces up, in patches with ragged edges, thickest where it is flat.
// On Naji it gathers while he stands or walks, and flies off when he gallops. On things left out it just lies there. Not on slow devices.
import { Vector3, type Mesh, type MeshStandardMaterial } from "three";
import { level } from "./quality";

/** How much lies on Naji: 0 none, 1 as much as he ever gets. */
export const onHim = { value: 0 };

/** Lets snow settle on a mesh. `much` is how much there is of it, or a uniform that says. */
export function settles(mesh: Mesh, much: number | { value: number }) {
  const material = mesh.material as MeshStandardMaterial;
  if (level === 0 || material.userData.settles) return;
  material.userData.settles = true;
  // The patches stay on the thing as it moves, so they go by its own points, whatever units those are in.
  mesh.geometry.computeBoundingBox();
  const size = mesh.geometry.boundingBox!.getSize(new Vector3()), real = typeof much === "number" ? 1 : 2.4 / Math.max(size.x, size.y, size.z);
  const amount = typeof much === "number" ? { value: much } : much;
  const soft = typeof much !== "number"; // flakes caught in his coat, not a layer
  const before = material.onBeforeCompile, key = material.customProgramCacheKey();
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    Object.assign(shader.uniforms, { uLies: amount, uReal: { value: real } });
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vOwn;\nuniform float uReal;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvOwn = position * uReal;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", /* glsl */ `#include <common>
        varying vec3 vOwn;
        uniform float uLies;
        float lump(vec3 p) {
          vec3 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          vec4 n = vec4(0.0, 57.0, 113.0, 170.0) + dot(i, vec3(1.0, 57.0, 113.0));
          vec4 a = fract(sin(n) * 43758.5453), b = fract(sin(n + 1.0) * 43758.5453);
          vec4 x = mix(a, b, f.x);
          vec2 y = mix(x.xz, x.yw, f.y);
          return mix(y.x, y.y, f.z);
        }`)
      .replace("#include <emissivemap_fragment>", /* glsl */ `#include <emissivemap_fragment>
        if (uLies > 0.004) {
          float up = (transpose(mat3(viewMatrix)) * normalize(mix(normal, nonPerturbedNormal, 0.6))).y; // mostly the shape, a little of the stitching
          float rough = ${soft ? "0.3 * lump(vOwn * 8.0) + 0.25 * lump(vOwn * 37.0) + 0.45 * lump(vOwn * 120.0)" : "0.5 * lump(vOwn * 9.0) + 0.3 * lump(vOwn * 31.0) + 0.2 * lump(vOwn * 95.0)"};
          float lies = smoothstep(0.0, ${soft ? "0.34" : "0.16"}, smoothstep(0.25, 0.95, up) * (0.45 + 0.85 * rough) - (1.0 - uLies));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.9, 0.95), 0.94 * lies);
          roughnessFactor = mix(roughnessFactor, 0.95, lies);
        }`);
  };
  material.customProgramCacheKey = () => `${key}-settles-${soft}`;
  material.needsUpdate = true;
}
