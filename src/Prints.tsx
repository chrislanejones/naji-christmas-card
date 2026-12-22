// The hoofprints he leaves in the snow: a flat print where each hoof comes down (Kicks.tsx says when).
// Virginia's snow never lasts long before it turns warm again, so off the road some prints go right through to green grass.
// All of them are one draw of 2 triangles each. The oldest melts away as the newest is made.
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import { DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh, Matrix4, PlaneGeometry, ShaderMaterial, Vector3 } from "three";
import type { Farmland } from "./explore";
import { offRoad } from "./road";
import { show } from "./show";
import { level } from "./strong";

/** How many stay: about four times round the farm on fast devices, and one and a half on medium. */
const MOST = level === 2 ? 640 : 240;
const WIDE = 0.21, LONG = 0.23; // of the whole square, with the pushed-up snow round the print

export type Press = (hoof: Vector3, yaw: number) => void;

function makePrints(land: () => Farmland | null) {
  const shape = new PlaneGeometry(WIDE, LONG).rotateX(-Math.PI / 2); // its toe is -z
  const order = new InstancedBufferAttribute(new Float32Array(MOST).fill(-1), 1).setUsage(DynamicDrawUsage);
  shape.setAttribute("order", order);
  // How much grass shows in it (0 none, 1 all of the bottom), and a number of its own for the way the blades lie.
  const grass = new InstancedBufferAttribute(new Float32Array(MOST * 2), 2).setUsage(DynamicDrawUsage);
  shape.setAttribute("grass", grass);
  const material = new ShaderMaterial({
    uniforms: { uMade: { value: 0 } },
    vertexShader: /* glsl */ `
      attribute float order;
      attribute vec2 grass;
      flat varying vec2 vGrass;
      uniform float uMade;
      varying vec2 vAt;
      varying vec2 vSun;
      varying float vLeft;
      void main() {
        vAt = uv * 2.0 - 1.0;
        vGrass = grass;
        // Which way the sun is, seen from the print: that side of the hole is in shade.
        vec3 sun = vec3(-0.453, 0.665, 0.593); // SUN in World.tsx, turned round
        vSun = normalize(vec2(dot(sun, instanceMatrix[0].xyz), -dot(sun, instanceMatrix[2].xyz)));
        float age = uMade - order;
        vLeft = order < 0.0 ? 0.0 : 1.0 - smoothstep(${(MOST * 0.7).toFixed(1)}, ${(MOST - 1).toFixed(1)}, age);
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vAt;
      varying vec2 vSun;
      varying float vLeft;
      flat varying vec2 vGrass;
      float roll(vec2 p) { return fract(sin(dot(p, vec2(12.99, 78.23))) * 43758.5); }
      void main() {
        // Round at the toe, straighter at the heels, with the notch of the frog at the back.
        vec2 p = vec2(vAt.x * (vAt.y < 0.0 ? 1.0 - 0.14 * vAt.y : 1.0), vAt.y);
        float r = length(p * vec2(1.3, 1.22));
        float notch = 1.0 - smoothstep(-0.06, 0.03, abs(vAt.x) - 0.22 * clamp(-vAt.y - 0.12, 0.0, 1.0));
        notch *= smoothstep(0.1, 0.25, -vAt.y);
        float hole = (1.0 - smoothstep(0.86, 1.02, r)) * (1.0 - 0.75 * notch);
        float lit = dot(normalize(vAt + 1e-4), vSun);
        float rim = smoothstep(0.86, 1.0, r) * (1.0 - smoothstep(1.04, 1.24, r));
        float wall = smoothstep(0.45, 0.95, r) * hole;
        vec3 shade = mix(vec3(0.24, 0.24, 0.30), vec3(0.13, 0.13, 0.19), wall * smoothstep(-0.2, 0.9, lit));
        float dark = hole * (0.27 + 0.22 * wall * lit);
        float bright = rim * 0.5 * smoothstep(-0.1, 0.9, lit);
        float a = max(dark, bright) * vLeft;
        vec3 color = mix(shade, vec3(0.99, 0.99, 1.0), bright / (dark + bright + 1e-4));
        if (vGrass.x > 0.0) {
          // Short flattened blades: thin stripes, each its own length and green, all leaning one way.
          float lean = vGrass.y * 6.28;
          vec2 g = mat2(cos(lean), -sin(lean), sin(lean), cos(lean)) * vAt;
          float blade = floor(g.x * 12.0 + 1.3 * sin(g.y * 2.6 + vGrass.y * 9.0));
          float tuft = floor(g.y * 2.6 + roll(vec2(blade, 5.0)) * 3.0);
          float own = roll(vec2(blade, floor(vGrass.y * 64.0)));
          float reach = vGrass.x * (0.72 + 0.5 * own);
          float green = hole * (1.0 - smoothstep(reach - 0.12, reach + 0.12, r * (0.8 + 0.4 * abs(g.y))));
          vec3 blades = mix(vec3(0.34, 0.47, 0.22), vec3(0.55, 0.67, 0.37), roll(vec2(blade + 3.0, tuft))) * (0.96 - 0.34 * wall * lit);
          color = mix(color, blades, green);
          a = mix(a, 0.94 * vLeft, green);
        }
        if (a < 0.01) discard;
        gl_FragColor = vec4(color, a);
      }`,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -4,
  });
  const mesh = new InstancedMesh(shape, material, MOST);
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.count = 0;

  const m = new Matrix4();
  const [side, up, back, way] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
  const made = material.uniforms.uMade;
  let last = -1;
  return {
    mesh,
    /** A replay or a skip back: fresh snow. */
    step() {
      if (show.t < last - 0.05) {
        made.value = 0;
        mesh.count = 0;
      }
      last = show.t;
    },
    press(hoof: Vector3, yaw: number) {
      const ground = land();
      if (!ground || ground.inBarn(hoof.x, hoof.z) || ground.onTrailer(hoof.x, hoof.z)) return; // no snow there
      const y = ground.height(hoof.x, hoof.z);
      const e = 0.12;
      const sx = ground.height(hoof.x + e, hoof.z) - ground.height(hoof.x - e, hoof.z);
      const sz = ground.height(hoof.x, hoof.z + e) - ground.height(hoof.x, hoof.z - e);
      if (Number.isNaN(y + sx + sz) || hoof.y > y + 0.22) return; // off the farm, or up in a jump
      up.set(-sx, 2 * e, -sz).normalize();
      way.set(Math.sin(yaw), 0, Math.cos(yaw));
      side.crossVectors(way, up).normalize();
      back.crossVectors(side, up);
      const i = made.value % MOST;
      m.makeBasis(side, up, back).setPosition(hoof.x, y + 0.012, hoof.z);
      mesh.setMatrixAt(i, m);
      order.setX(i, made.value);
      // Thin snow comes in patches a few meters wide, so the green prints do too. Never in the road's dirt.
      const thin = Math.sin(hoof.x * 1.1 + 1.7 * Math.sin(hoof.z * 0.6)) * Math.sin(hoof.z * 1.3 + 0.8 * Math.sin(hoof.x * 0.9));
      const own = hash(made.value + hoof.x * 7);
      const green = offRoad(hoof.x, hoof.z) > 1.35 ? Math.min(1, Math.max(0, 0.45 + thin * 0.9 + (own - 0.5) * 0.9)) : 0;
      grass.setXY(i, green < 0.3 ? 0 : green, hash(made.value * 3 + 1));
      made.value++;
      mesh.count = Math.min(MOST, made.value);
      mesh.instanceMatrix.needsUpdate = order.needsUpdate = grass.needsUpdate = true;
    },
    dispose() {
      shape.dispose();
      material.dispose();
      mesh.dispose();
    },
  };
}

function hash(x: number) {
  const s = Math.sin(x * 12.9898) * 43758.5453;
  return s - Math.floor(s);
}

type Props = {
  land: () => Farmland | null;
  /** Where Kicks finds what to call when a hoof comes down. */
  pressRef: { current: Press | null };
};

export function Prints({ land, pressRef }: Props) {
  const prints = useMemo(() => makePrints(land), [land]);
  useEffect(() => {
    pressRef.current = prints.press;
    return () => {
      pressRef.current = null;
      prints.dispose();
    };
  }, [prints, pressRef]);
  useFrame(() => prints.step(), -0.25);
  return <primitive object={prints.mesh} />;
}
