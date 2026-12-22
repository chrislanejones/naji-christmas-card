// In the shaders of his coat, blanket and straps: his ribs go out and in with his breath. In the shader of his eyes: his lids,
// which come down over them in the color of the skin around them. His file has bones for neither.
import { Matrix4, SkinnedMesh, type Mesh, type MeshStandardMaterial } from "three";
import { mood } from "./mood";

/** From a mesh's own points, before the bones move them, to what a bone sees, in meters. */
function seenBy(mesh: SkinnedMesh, bone: string) {
  const i = mesh.skeleton.bones.findIndex((b) => b.name === bone);
  return i < 0 ? null : new Matrix4().multiplyMatrices(mesh.skeleton.boneInverses[i], mesh.bindMatrix);
}

export function breathes(mesh: Mesh) {
  const look = mesh.material as MeshStandardMaterial;
  if (!(mesh as SkinnedMesh).isSkinnedMesh || look.userData.breathes) return;
  look.userData.breathes = true;
  const eyes = look.name === "eyes", own = seenBy(mesh as SkinnedMesh, eyes ? "Head" : "Spine");
  if (!own) return;
  const before = look.onBeforeCompile, key = look.customProgramCacheKey();
  look.onBeforeCompile = (shader, renderer) => {
    before.call(look, shader, renderer);
    Object.assign(shader.uniforms, { uOwn: { value: own }, uBack: { value: own.clone().invert() }, uChest: mood.chest, uLids: mood.lids });
    if (eyes) {
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nuniform mat4 uOwn;\nvarying vec3 vEye;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvEye = (uOwn * vec4(position, 1.0)).xyz;");
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\nuniform float uLids;\nvarying vec3 vEye;")
        .replace("#include <opaque_fragment>", /* glsl */ `
          {
            // Across the eye from his brow (-1) to his cheek (1). The upper lid does nearly all of it.
            float down = (vEye.z + 0.0195) / 0.0245, along = (vEye.y - 0.2155) / 0.0245;
            float edge = mix(-1.35, 0.62, uLids) + 0.18 * along * along * (1.0 - 2.0 * uLids);
            float lid = max(1.0 - smoothstep(edge - 0.05, edge + 0.05, down), smoothstep(0.62, 0.72, down) * smoothstep(0.7, 1.0, uLids));
            float crease = 1.0 - 0.35 * exp(-pow((down - edge + 0.55) / 0.12, 2.0)) - 0.55 * exp(-pow((down - edge) / 0.09, 2.0));
            vec3 skin = vec3(0.075, 0.03, 0.018) * crease * (0.5 + 1.3 * saturate(dot(normal, normalize(vec3(0.2, 0.9, 0.5)))));
            outgoingLight = mix(outgoingLight, skin, lid);
          }
          #include <opaque_fragment>`);
    } else {
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nuniform mat4 uOwn, uBack;\nuniform float uChest;")
        .replace("#include <begin_vertex>", /* glsl */ `#include <begin_vertex>
          {
            // Seen from his spine: x across him, y forward, z down.
            vec3 rib = (uOwn * vec4(position, 1.0)).xyz;
            float barrel = exp(-pow((rib.y - 0.42) / 0.34, 2.0)) * smoothstep(-0.3, 0.0, rib.z) * (1.0 - smoothstep(0.5, 0.62, rib.z)); // not his legs
            vec3 out_ = vec3(rib.x / 0.3 * 0.017, 0.0, 0.009 * smoothstep(0.1, 0.45, rib.z)) * barrel * (uChest - 0.4);
            transformed += (uBack * vec4(out_, 0.0)).xyz;
          }`);
    }
  };
  look.customProgramCacheKey = () => `${key}-breathes-${eyes}`;
  look.needsUpdate = true;
}
