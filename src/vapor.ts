// Soft clouds that hang in cold air: his breath, and what rises off the open water. Kept on the card's clock.
import { BufferAttribute, BufferGeometry, Points, ShaderMaterial, Vector3 } from "three";

type Look = { pool: number; life: number; small: number; big: number; thick: number; drag: number; rise: number };

export function makeVapor({ pool, life, small, big, thick, drag, rise }: Look) {
  const geometry = new BufferGeometry();
  const start = new Float32Array(pool * 3), motion = new Float32Array(pool * 3), born = new Float32Array(pool).fill(-99), lamp = new Float32Array(pool);
  geometry.setAttribute("position", new BufferAttribute(start, 3));
  geometry.setAttribute("motion", new BufferAttribute(motion, 3));
  geometry.setAttribute("born", new BufferAttribute(born, 1));
  geometry.setAttribute("lamp", new BufferAttribute(lamp, 1));
  const n = (x: number) => x.toFixed(3);
  const material = new ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uScale: { value: 400 } },
    vertexShader: /* glsl */ `
      attribute vec3 motion;
      attribute float born, lamp;
      uniform float uTime, uScale;
      varying float vFade, vLamp;
      void main() {
        vLamp = lamp;
        float age = uTime - born;
        float alive = step(0.0, age) * step(age, ${n(life)});
        float old = clamp(age / ${n(life)}, 0.0, 1.0);
        // Pushed out quickly, then the air stops it and it drifts up.
        vec3 p = position + motion * (1.0 - exp(-${n(drag)} * age)) / ${n(drag)} + vec3(0.0, ${n(rise)} * age, 0.0);
        p.x += 0.05 * old * sin(age * 1.7 + born * 9.0);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = alive * clamp(mix(${n(small)}, ${n(big)}, sqrt(old)) * (0.8 + 0.4 * fract(born * 37.1)) * uScale / -mv.z, 1.0, 220.0);
        vFade = alive * smoothstep(0.0, 0.08, old) * pow(1.0 - old, 1.4);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      varying float vFade, vLamp;
      void main() {
        float r = length(gl_PointCoord - 0.5) * 2.0;
        if (r > 1.0 || vFade <= 0.0) discard;
        gl_FragColor = vec4(mix(vec3(0.95, 0.97, 1.0), vec3(1.0, 0.8, 0.5), vLamp), (1.0 - r) * (1.0 - r) * ${n(thick)} * (1.0 + 0.3 * vLamp) * vFade);
      }`,
    transparent: true,
    depthWrite: false,
  });
  const points = new Points(geometry, material);
  points.frustumCulled = false;
  points.renderOrder = 4;
  let next = 0;
  return {
    points,
    /** One puff from here, pushed this way (meters a second), at time t. `warm`: how much lamplight falls on it. */
    puff(at: Vector3, push: Vector3, t: number, warm = 0) {
      const i = next;
      next = (next + 1) % pool;
      at.toArray(start, i * 3);
      push.toArray(motion, i * 3);
      born[i] = t;
      lamp[i] = warm;
      for (const name of ["position", "motion", "born", "lamp"]) geometry.getAttribute(name).needsUpdate = true;
    },
    clear() {
      born.fill(-99);
      geometry.getAttribute("born").needsUpdate = true;
    },
    /** Every frame: the time, and how many pixels a meter is, one meter away. */
    draw(t: number, scale: number) {
      material.uniforms.uTime.value = t;
      material.uniforms.uScale.value = scale;
    },
    drop() {
      geometry.dispose();
      material.dispose();
    },
  };
}

/** The same number for the same slot every time, 0 to 1. */
export function hash(x: number) {
  const s = Math.sin(x * 12.9898) * 43758.5453;
  return s - Math.floor(s);
}
