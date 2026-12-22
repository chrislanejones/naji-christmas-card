// A soft shade under each of his hooves, darkest as it meets the ground, so he stands on the snow and not over it.
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import { BufferAttribute, BufferGeometry, DynamicDrawUsage, Mesh, ShaderMaterial, type Vector3 } from "three";
import type { Farmland } from "./explore";
import { eased } from "./quality";

const WIDE = 0.21, JOINT = 0.055; // meters: from its middle to its edge, and how high the hoof's joint sits when it stands

function makeShades() {
  const g = new BufferGeometry(), at = new BufferAttribute(new Float32Array(4 * 4 * 3), 3), dark = new BufferAttribute(new Float32Array(4 * 4), 1);
  at.setUsage(DynamicDrawUsage);
  dark.setUsage(DynamicDrawUsage);
  g.setAttribute("position", at);
  g.setAttribute("dark", dark);
  const corners = [-1, -1, 1, -1, 1, 1, -1, 1];
  g.setAttribute("spot", new BufferAttribute(new Float32Array([0, 1, 2, 3].flatMap(() => corners)), 2));
  g.setIndex([0, 1, 2, 3].flatMap((h) => [0, 2, 1, 0, 3, 2].map((k) => h * 4 + k)));
  const mesh = new Mesh(g, new ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -20,
    vertexShader: /* glsl */ `
      attribute vec2 spot;
      attribute float dark;
      varying vec3 vAt;
      void main() { vAt = vec3(spot, dark); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      varying vec3 vAt;
      void main() {
        float r = length(vAt.xy);
        float soft = 1.0 - smoothstep(0.1, 1.0, r);
        gl_FragColor = vec4(0.20, 0.24, 0.33, vAt.z * soft * soft);
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  return {
    mesh,
    follow(feet: Vector3[], land: Farmland) {
      mesh.visible = eased.cut < 2;
      if (!mesh.visible) return;
      for (let h = 0; h < 4; h++) {
        const foot = feet[h], ground = foot ? land.height(foot.x, foot.z) : NaN;
        const up = Math.max(0, (foot?.y ?? 9) - ground - JOINT);
        const much = Number.isNaN(ground) ? 0 : 0.5 * Math.max(0, 1 - up / 0.22) ** 2;
        for (let k = 0; k < 4; k++) {
          dark.setX(h * 4 + k, much);
          if (!much) { at.setXYZ(h * 4 + k, 0, -9, 0); continue; }
          const x = foot.x + corners[k * 2] * WIDE * (1 + up * 2), z = foot.z + corners[k * 2 + 1] * WIDE * (1 + up * 2), y = land.height(x, z);
          at.setXYZ(h * 4 + k, x, (Number.isNaN(y) ? ground : y) + 0.012, z);
        }
      }
      at.needsUpdate = dark.needsUpdate = true;
    },
  };
}

export function HoofShades({ feet, land }: { feet: Vector3[]; land: () => Farmland | null }) {
  const shades = useMemo(() => makeShades(), []);
  useEffect(() => () => {
    shades.mesh.geometry.dispose();
    (shades.mesh.material as ShaderMaterial).dispose();
  }, [shades]);
  useFrame(() => {
    const ground = land();
    if (ground) shades.follow(feet, ground);
  });
  return <primitive object={shades.mesh} />;
}
