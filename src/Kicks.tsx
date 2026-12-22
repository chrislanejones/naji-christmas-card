// Snow kicked up by his hooves: a small puff each time a hoof strikes the ground at a gallop.
// The puffs move on the card's clock (show.t), so a still frame or a replay shows the same snow.
import { useFrame } from "@react-three/fiber";
import { useMemo } from "react";
import { BufferAttribute, BufferGeometry, NormalBlending, ShaderMaterial, Vector3 } from "three";
import type { Press } from "./Prints";
import { show } from "./show";

const POOL = 320; // flakes in flight at most
const PER_STRIKE = 9;
const LIFE = 0.75; // seconds a flake lasts

type Props = {
  /** His four hooves in the world (Naji writes them every frame). */
  feet: Vector3[];
  /** The ground under him and how hard he is galloping (0 standing, 1 full). */
  ground: { current: { at: Vector3; full: number; yaw: number; slope: number; side: number } };
  /** A hoof has come down (for the sound of it). */
  onStep?: (hard: number) => void;
  /** And for the print it leaves (Prints.tsx). */
  press?: { current: Press | null };
};

export function Kicks({ feet, ground, onStep, press }: Props) {
  const { geometry, material, start, motion, born } = useMemo(() => {
    const g = new BufferGeometry();
    const start = new Float32Array(POOL * 3);
    const motion = new Float32Array(POOL * 3);
    const born = new Float32Array(POOL).fill(-99);
    g.setAttribute("position", new BufferAttribute(start, 3));
    g.setAttribute("motion", new BufferAttribute(motion, 3));
    g.setAttribute("born", new BufferAttribute(born, 1));
    const m = new ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uScale: { value: 400 } },
      vertexShader: /* glsl */ `
        attribute vec3 motion;
        attribute float born;
        uniform float uTime;
        uniform float uScale;
        varying float vFade;
        void main() {
          float age = uTime - born;
          float alive = step(0.0, age) * step(age, ${LIFE.toFixed(2)});
          vec3 p = position + motion * age * (1.0 - 0.45 * age) - vec3(0.0, 2.6 * age * age, 0.0);
          p.y = max(p.y, position.y - 0.02);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          float size = (0.035 + 0.05 * fract(born * 37.1 + position.x * 13.7)) * (1.0 + age * 1.6);
          gl_PointSize = alive * clamp(size * uScale / -mv.z, 1.0, 26.0);
          vFade = alive * (1.0 - smoothstep(0.35, ${LIFE.toFixed(2)}, age));
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        varying float vFade;
        void main() {
          float r = length(gl_PointCoord - 0.5);
          if (r > 0.5 || vFade <= 0.0) discard;
          gl_FragColor = vec4(vec3(0.97, 0.98, 1.0), (1.0 - smoothstep(0.15, 0.5, r)) * 0.75 * vFade);
        }`,
      transparent: true,
      depthWrite: false,
      blending: NormalBlending,
    });
    return { geometry: g, material: m, start, motion, born };
  }, []);

  const state = useMemo(() => ({ next: 0, down: [true, true, true, true], last: -1 }), []);

  useFrame(({ camera, size, viewport }) => {
    const t = show.t;
    material.uniforms.uTime.value = t;
    material.uniforms.uScale.value =
      (size.height * viewport.dpr) / (2 * Math.tan(((camera as { fov?: number }).fov ?? 40) * (Math.PI / 360)));
    // A replay or a skip back: forget the old snow.
    if (t < state.last - 0.05) {
      born.fill(-99);
      geometry.getAttribute("born").needsUpdate = true;
    }
    state.last = t;
    const g = ground.current;
    if (g.full < 0.1 || feet.length < 4) return;
    // The ground under each hoof, on a hill as Naji is set on it (Naji.tsx).
    const gx = g.slope * Math.sin(g.yaw) + g.side * Math.cos(g.yaw);
    const gz = g.slope * Math.cos(g.yaw) - g.side * Math.sin(g.yaw);
    let added = false;
    feet.forEach((hoof, h) => {
      const floor = g.at.y + gx * (hoof.x - g.at.x) + gz * (hoof.z - g.at.z);
      const down = hoof.y < floor + 0.09;
      if (down && !state.down[h]) {
        onStep?.(0.45 + 0.55 * g.full);
        press?.current?.(hoof, g.yaw);
      }
      if (down && !state.down[h] && g.full >= 0.5) {
        for (let k = 0; k < PER_STRIKE; k++) {
          const i = state.next;
          state.next = (state.next + 1) % POOL;
          // The same flake gets the same push every time: a hash of its slot, not Math.random.
          const a = hash(i * 3.1 + h) * Math.PI * 2;
          const out = 0.25 + 0.55 * hash(i * 7.7 + 1);
          start[i * 3] = hoof.x + Math.cos(a) * 0.05;
          start[i * 3 + 1] = Math.max(floor, hoof.y - 0.04);
          start[i * 3 + 2] = hoof.z + Math.sin(a) * 0.05;
          motion[i * 3] = Math.cos(a) * out;
          motion[i * 3 + 1] = 0.6 + 0.9 * hash(i * 1.3 + 5);
          motion[i * 3 + 2] = Math.sin(a) * out;
          born[i] = t;
        }
        added = true;
      }
      state.down[h] = down;
    });
    if (added) {
      for (const name of ["position", "motion", "born"]) geometry.getAttribute(name).needsUpdate = true;
    }
  });

  return <points geometry={geometry} material={material} frustumCulled={false} renderOrder={3} />;
}

function hash(x: number) {
  const s = Math.sin(x * 12.9898) * 43758.5453;
  return s - Math.floor(s);
}
