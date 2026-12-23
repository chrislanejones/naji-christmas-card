// Snow (and on the road, dirt) kicked up by his hooves: firm little clods that fly back from the hoof and fall,
// and a low puff of powder that hangs a moment. The page only says where and when a hoof struck, 8 numbers each,
// and the shader works out every flake from that: dots, so no triangles, and nothing sent per flake.
// It runs on the card's clock (show.t), so a still frame or a restart shows the same snow.
import { useFrame } from "@react-three/fiber";
import { useMemo } from "react";
import { BufferGeometry, ShaderMaterial, Vector3, Vector4 } from "three";
import type { Press } from "./Prints";
import { offRoad } from "./road";
import { show } from "./show";
import { level } from "./quality";

const STRIKES = 16; // hoofbeats in the air at most
const EACH = [12, 28, 44][level]; // flakes for one

type Props = {
  /** His four hooves in the world (Naji writes them every frame). */
  feet: Vector3[];
  /** The ground under him and how hard he is galloping (0 standing, 1 full). */
  ground: { current: { at: Vector3; full: number; yaw: number; slope: number; side: number } };
  /** A hoof has come down (for the sound of it). */
  onStep?: (hard: number) => void;
  /** And for the print it leaves (Prints.tsx). */
  press?: { current: Press | null };
  /** Under the barn's roof, where it is all dust and no snow. */
  inside?: (x: number, z: number) => boolean;
};

export function Kicks({ feet, ground, onStep, press, inside }: Props) {
  const { geometry, material, where, how } = useMemo(() => {
    const where = Array.from({ length: STRIKES }, () => new Vector4(0, 0, 0, -99)); // x, y, z and when
    const how = Array.from({ length: STRIKES }, () => new Vector4()); // the way he was going (x, z), how hard, how much of it is dirt
    const geometry = new BufferGeometry();
    geometry.setDrawRange(0, STRIKES * EACH);
    const material = new ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uScale: { value: 400 }, uMost: { value: 40 }, uWhere: { value: where }, uHow: { value: how } },
      vertexShader: /* glsl */ `
        uniform float uTime;
        uniform float uScale;
        uniform float uMost;
        uniform vec4 uWhere[${STRIKES}];
        uniform vec4 uHow[${STRIKES}];
        varying vec4 vColor;
        varying float vSoft;
        varying float vTurn;
        vec4 roll(float n) { // four numbers of its own for each flake
          vec4 p = fract(vec4(n) * vec4(0.1031, 0.1030, 0.0973, 0.1099));
          p += dot(p, p.wzxy + 33.33);
          return fract((p.xxyz + p.yzzw) * p.zywx);
        }
        void main() {
          int strike = gl_VertexID / ${EACH};
          vec4 at = uWhere[strike], how = uHow[strike];
          float age = uTime - at.w;
          vec4 r = roll(float(gl_VertexID) + 1.0);
          vec4 q = roll(float(gl_VertexID) + 777.0);
          bool powder = gl_VertexID % ${EACH} < ${Math.round(EACH * 0.3)};
          float life = powder ? 0.7 + 0.45 * r.w : 0.6 + 0.4 * r.w;
          if (age < 0.0 || age > life || r.z > 0.35 + 0.65 * how.z) {
            gl_Position = vec4(0.0, 0.0, 2.0, 1.0); // out of sight
            gl_PointSize = 0.0;
            return;
          }
          vec2 back = -how.xy, side = vec2(-back.y, back.x);
          vec3 p = at.xyz;
          float size;
          if (powder) {
            float out_ = 1.0 - exp(-3.5 * age);
            p.xz += (back * (0.45 * r.x - 0.05) + side * (r.y - 0.5) * 0.65) * out_ * (0.6 + 0.6 * how.z);
            p.y += 0.03 + (0.08 + 0.3 * q.x) * out_ * how.z;
            size = (0.13 + 0.17 * q.y) * (0.7 + 1.5 * out_);
          } else {
            // Thrown back off the hoof: up, over and down again, and then it lies there a moment.
            vec2 way = back * (0.35 + 1.5 * r.x) + side * (r.y - 0.5) * 1.3;
            float up = (0.9 + 2.3 * q.x * q.x + 0.4 * q.y) * (0.5 + 0.5 * how.z);
            float land = up / 4.9;
            float fly = min(age, land);
            p.xz += way * fly * how.z;
            p.y += 0.02 + max(0.0, up * fly - 4.9 * fly * fly);
            size = 0.022 + 0.05 * q.z * q.z * q.z;
          }
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          float dots = size * uScale / -mv.z;
          gl_PointSize = clamp(dots, 1.0, powder ? uMost : 0.5 * uMost);
          bool dirt = q.w < how.w * (powder ? 0.35 : 0.6);
          vec3 color = dirt ? mix(vec3(0.50, 0.41, 0.32), vec3(0.68, 0.59, 0.48), r.y) : vec3(0.955, 0.97, 1.0);
          float fade = 1.0 - smoothstep(powder ? 0.25 : 0.75, 1.0, age / life);
          float thick = powder ? (dirt ? 0.3 : 0.6) * smoothstep(0.0, 0.05, age) : 0.95;
          vColor = vec4(color, thick * fade * min(1.0, dots));
          vSoft = powder ? 1.0 : 0.0;
          vTurn = q.y * 6.28 + age * (q.x - 0.5) * 14.0;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        varying vec4 vColor;
        varying float vSoft;
        varying float vTurn;
        void main() {
          vec2 p = gl_PointCoord * 2.0 - 1.0;
          float r = length(p);
          float a = atan(p.y, p.x) + vTurn;
          // Powder is a soft ball. A clod is a small lump, lit from the upper left like the farm.
          float lump = 0.84 + 0.05 * sin(a * 3.0) + 0.05 * sin(a * 5.0 + 1.0) + 0.04 * sin(a * 7.0);
          float here = mix(1.0 - smoothstep(lump - 0.18, lump, r), (1.0 - smoothstep(0.0, 1.0, r)) * (0.85 + 0.15 * sin(a * 4.0)), vSoft);
          if (here * vColor.a < 0.01) discard;
          float shade = mix(0.86 - 0.17 * dot(p, vec2(0.6, 0.8)), 1.0, vSoft);
          gl_FragColor = vec4(min(vColor.rgb * shade * 1.06, 1.0), vColor.a * here);
        }`,
      transparent: true,
      depthWrite: false,
    });
    return { geometry, material, where, how };
  }, []);

  const state = useMemo(() => ({ next: 0, down: [true, true, true, true], last: -1 }), []);

  useFrame(({ camera, size, viewport }) => {
    const t = show.t;
    const tall = size.height * viewport.dpr;
    material.uniforms.uTime.value = t;
    material.uniforms.uScale.value = tall / (2 * Math.tan(((camera as { fov?: number }).fov ?? 40) * (Math.PI / 360)));
    material.uniforms.uMost.value = Math.min(90, tall * (level === 0 ? 0.04 : 0.08));
    // A restart or a skip back: forget the old snow.
    if (t < state.last - 0.05) for (const s of where) s.w = -99;
    state.last = t;
    const g = ground.current;
    if (g.full < 0.1 || feet.length < 4) return;
    // The ground under each hoof, on a hill as Naji is set on it (Naji.tsx).
    const gx = g.slope * Math.sin(g.yaw) + g.side * Math.cos(g.yaw);
    const gz = g.slope * Math.cos(g.yaw) - g.side * Math.sin(g.yaw);
    feet.forEach((hoof, h) => {
      const floor = g.at.y + gx * (hoof.x - g.at.x) + gz * (hoof.z - g.at.z);
      const down = hoof.y < floor + 0.09;
      if (down && !state.down[h]) {
        onStep?.(0.45 + 0.55 * g.full);
        press?.current?.(hoof, g.yaw);
        if (g.full >= 0.35) {
          const i = state.next;
          state.next = (i + 1) % STRIKES;
          where[i].set(hoof.x, Math.max(floor, hoof.y - 0.04), hoof.z, t);
          how[i].set(Math.sin(g.yaw), Math.cos(g.yaw), Math.min(1, g.full), inside?.(hoof.x, hoof.z) ? 3 : Math.min(1, Math.max(0, (1.3 - offRoad(hoof.x, hoof.z)) * 3)));
        }
      }
      state.down[h] = down;
    });
  });

  return <points geometry={geometry} material={material} frustumCulled={false} renderOrder={3} />;
}
