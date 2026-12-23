// The words in the snow: the letters, and their soft shadow on the ground, both uncovered as the pen moves.
import { useGLTF } from "@react-three/drei";
import { useLoader } from "@react-three/fiber";
import { useLayoutEffect } from "react";
import { MeshBasicMaterial, MultiplyBlending, NoColorSpace, ShaderMaterial, TextureLoader, type BufferAttribute, type BufferGeometry, type Mesh, type Texture } from "three";

/** "Merry Christmas / from Chris, Becky, Naji (the horse) and the cats", written in as the pen moves (write: 0 to 2). */
export function Words({ file, shadeFile, write }: { file: string; shadeFile: string; write: { value: number } }) {
  const { scene } = useGLTF(file);
  const shadeMap = useLoader(TextureLoader, shadeFile) as Texture;
  useLayoutEffect(() => {
    shadeMap.colorSpace = NoColorSpace;
    shadeMap.flipY = false;
    shadeMap.needsUpdate = true;
    scene.traverse((part) => {
      const mesh = part as Mesh;
      if (!mesh.isMesh || mesh.userData.written) return;
      mesh.userData.written = true;
      if (/shade/i.test(mesh.name)) {
        mesh.material = shadeMaterial(shadeMap, write);
        mesh.renderOrder = 2;
        return;
      }
      // The pen time rides in the first UV map: u along the pen, v the line (0 top, 1 signature).
      const geometry = mesh.geometry as BufferGeometry;
      const uv = geometry.getAttribute("uv");
      if (uv) {
        geometry.setAttribute("write", uv as BufferAttribute);
        geometry.deleteAttribute("uv");
      }
      mesh.material = penMaterial(write);
      mesh.frustumCulled = false;
    });
  }, [scene, shadeMap, write]);
  return <primitive object={scene} />;
}

function penMaterial(write: { value: number }) {
  const mat = new MeshBasicMaterial({ vertexColors: true, toneMapped: false, fog: false });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uWrite = write;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec2 write;\nvarying vec2 vWrite;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvWrite = write;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float uWrite;\nvarying vec2 vWrite;")
      .replace("void main() {", "void main() {\n  if (uWrite <= 0.0 || step(0.5, vWrite.y) + vWrite.x > uWrite) discard;");
  };
  mat.customProgramCacheKey = () => "pen";
  return mat;
}

/** The words' soft shadow, laid over the ground: red is the light left, green and blue the pen. */
function shadeMaterial(map: Texture, write: { value: number }) {
  return new ShaderMaterial({
    uniforms: { map: { value: map }, uWrite: write },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D map;
      uniform float uWrite;
      varying vec2 vUv;
      void main() {
        vec3 s = texture2D(map, vUv).rgb;
        float when = step(0.5, s.b) + s.g;
        float shown = clamp((uWrite - when) / 0.04, 0.0, 1.0);
        gl_FragColor = vec4(vec3(mix(1.0, pow(s.r, 0.45), shown * 0.85)), 1.0);
      }`,
    blending: MultiplyBlending,
    premultipliedAlpha: true,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -4,
  });
}
