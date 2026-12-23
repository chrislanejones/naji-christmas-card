// Icicles under the barn's eaves, the hen house's roof and the rail he hops (tools/icicles.mjs and ringfence.mjs find the spots).
// Each is 2 triangles and they are one draw. In Explore the ones he can reach break off as he brushes
// past, turn over as they fall, and shatter. Slow devices have them too, but there they stay put.
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import { cutAt } from "./cut";
import { BufferAttribute, BufferGeometry, DoubleSide, DynamicDrawUsage, Euler, InstancedMesh, Matrix4, Quaternion, ShaderMaterial, Vector3 } from "three";
import { AIR, air } from "./air";
import type { Bits } from "./Bits";
import type { Farmland } from "./explore";
import type { Drive } from "./Naji";
import { pop } from "./pop";
import { level } from "./quality";
import { hear } from "./mood";
import { sound } from "./sound";
import type { Nose } from "./Vapors";

type Hung = [x: number, y: number, z: number, long: number, thick: number];
/** Along him from his middle, how high it reaches and how wide it is: hindquarters, back, chest. His head is `nose`. */
const BODY = [[-0.75, 1.55], [0, 1.6], [0.7, 1.75]];
const WIDE = 0.62;

/**
 * A flat strip that turns about its own length to face the eye, its top at 0 and its tip at -1. The shader draws the
 * icicle on it, so it is round and rippled from every side. Each instance makes it its own size.
 */
function strip() {
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, -1, 0, -1, -1, 0]), 3));
  g.setIndex([0, 3, 2, 0, 2, 1]);
  return g;
}

function makeIcicles(list: Hung[]) {
  const material = new ShaderMaterial({
    uniforms: { uAir: air, uCut: cutAt },
    vertexShader: /* glsl */ `
      varying vec2 vAt;
      varying vec3 vWorld;
      varying vec3 vSide;
      varying vec3 vAxis;
      varying vec3 vSize; // how long, how thick, and a number all its own
      void main() {
        mat4 m = modelMatrix * instanceMatrix;
        vec3 top = m[3].xyz, down = -m[1].xyz;
        float thick = length(m[0].xyz);
        vSize = vec3(length(down), thick, fract(dot(top.xz, vec2(12.9898, 78.233))) * 6.283 + float(gl_InstanceID));
        vAxis = -down / max(vSize.x, 1e-5);
        vec3 mid = top + down * 0.5;
        vSide = normalize(cross(vAxis, cameraPosition - mid) + 1e-5);
        vAt = vec2(position.x * 2.0, -position.y); // the strip is twice as wide, for its bends and its foot
        vWorld = top + down * vAt.y + vSide * vAt.x * thick;
        gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      ${AIR}
      uniform float uAir;
      uniform vec4 uCut; // the part of the barn that is left out (cut.ts)
      varying vec2 vAt;
      varying vec3 vWorld;
      varying vec3 vSide;
      varying vec3 vAxis;
      varying vec3 vSize;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float drift(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
      }
      // What the ice shows of the world round it: the snow below, a pale sky above, darker things level with it.
      vec3 around(vec3 way) {
        vec3 level = vec3(0.62, 0.75, 0.81);
        vec3 c = mix(level, vec3(0.93, 0.96, 1.0), smoothstep(0.05, 0.75, way.y));
        c = mix(c, mix(TREES, skyOf(way), smoothstep(0.02, 0.1, way.y)), 0.75 * uAir);
        return mix(c, vec3(0.90, 0.95, 0.99), smoothstep(0.0, 0.5, -way.y));
      }
      void main() {
        if (dot(uCut.xyz, vWorld) + uCut.w < 0.0) discard;
        float v = vAt.y, tall = vSize.x, own = vSize.z, down = v * tall;
        // Its outline: thick at the foot, long and thin below, with the ripples real ones have, about a centimeter
        // and a half apart, and a round drop at the end. It hangs a little crooked.
        float ripple = down * 6.283 / 0.026 + 7.0 * drift(vec2(down * 22.0, own));
        // Stronger here, gone there, and gone from afar, where they would only shimmer.
        float rough = smoothstep(0.25, 0.8, drift(vec2(down * 13.0, own + 7.0))) * (1.0 - smoothstep(0.7, 2.2, fwidth(ripple)));
        float swell = drift(vec2(down * 16.0, own + 3.0)) - 0.5;
        float r = mix(1.0, 0.17, pow(v, 0.75)) + 0.75 * exp(-down / (0.35 * vSize.y + 0.004));
        r *= 1.0 + 0.30 * swell * (1.0 - v) + 0.05 * rough * sin(ripple);
        float left = (1.0 - v) * tall / (0.2 * vSize.y);
        r *= left < 1.0 ? sqrt(max(0.0, 1.0 - (1.0 - left) * (1.0 - left))) : 1.0;
        float bend = 0.55 * v * (sin(own * 3.0) * v + 0.45 * sin(v * 5.0 + own));
        float x = (vAt.x - bend) / max(r, 0.001), edge = fwidth(vAt.x) / max(r, 0.001);
        float cover = 1.0 - smoothstep(1.0 - edge, 1.0 + 0.4 * edge, abs(x));
        if (cover < 0.01) discard;
        x = clamp(x, -0.999, 0.999);
        vec3 eye = normalize(cameraPosition - vWorld);
        vec3 ahead = normalize(cross(vSide, vAxis));
        if (dot(ahead, eye) < 0.0) ahead = -ahead;
        vec3 n = normalize(vSide * x + ahead * sqrt(1.0 - x * x) + vAxis * (0.36 * rough * cos(ripple) - 0.10));
        // Clear ice: it bends the world behind it and mirrors the world in front, more so at its edges.
        float facing = clamp(dot(n, eye), 0.0, 1.0), mirror = 0.03 + 0.97 * pow(1.0 - facing, 5.0);
        vec3 color = mix(around(refract(-eye, n, 0.763)), around(reflect(-eye, n)), mirror);
        // A milky thread of trapped air down its middle, and white frost at the foot.
        float air = exp(-7.0 * x * x) * (1.0 - 0.8 * v) * (0.35 + 0.65 * drift(vec2(down * 60.0, own)));
        float frost = exp(-down / 0.05) * (0.7 + 0.5 * drift(vec2(x * 3.0 + own, down * 90.0)));
        float white = clamp(0.62 * air + frost, 0.0, 1.0);
        color = mix(color * vec3(0.90, 0.97, 1.0), vec3(0.95, 0.97, 1.0), white);
        // The dark line just inside each edge that makes glass look like glass, then the sun on the ripples.
        color *= 1.0 - 0.24 * smoothstep(0.55, 0.86, abs(x)) * (1.0 - smoothstep(0.88, 1.0, abs(x))) * (1.0 - white);
        vec3 gold = mix(vec3(1.0), vec3(1.0, 0.86, 0.62), uAir);
        color += gold * (pow(max(0.0, dot(reflect(-eye, n), SUN)), 22.0) + 0.5 * pow(max(0.0, dot(n, normalize(SUN + eye))), 90.0));
        color += gold * 0.55 * uAir * pow(max(0.0, dot(refract(-eye, n, 0.763), SEEN)), 40.0); // the low sun, through the ice
        float solid = mix(0.55, 0.96, max(white, smoothstep(0.35, 1.0, abs(x))));
        gl_FragColor = vec4(min(color, 1.0), cover * solid);
      }`,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
  });
  const mesh = new InstancedMesh(strip(), material, list.length);
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  mesh.frustumCulled = false;
  const all = list.map(([x, y, z, long, thick], i) => ({
    home: new Vector3(x, y, z), at: new Vector3(), speed: new Vector3(), long, thick,
    turn: i * 2.4, tip: new Vector3(), spin: new Vector3(), state: "hangs" as "hangs" | "falls" | "gone",
  }));
  const m = new Matrix4(), q = new Quaternion(), e = new Euler(), size = new Vector3();
  let grown = -1;
  const put = (i: number) => {
    const s = all[i];
    // They grow down last of all, once everything else stands.
    const own = s.state === "gone" ? 0 : Math.min(1, Math.max(0, (grown - 0.9) * 10 * 1.6 - (i % 7) * 0.1));
    mesh.setMatrixAt(i, m.compose(s.at, q.setFromEuler(e.set(s.tip.x, s.turn + s.tip.y, s.tip.z)), size.set(s.thick, s.long, s.thick).multiplyScalar(Math.max(own, 1e-5))));
    mesh.instanceMatrix.needsUpdate = true;
  };
  const reset = () => {
    for (const s of all) {
      s.state = "hangs";
      s.at.copy(s.home);
      s.tip.set(0, 0, 0);
    }
    all.forEach((_, i) => put(i));
  };
  reset();
  return {
    mesh,
    all,
    reset,
    step(dt: number, land: Farmland | null, bits: Bits, him: Drive, nose: Nose, free: boolean) {
      if (grown !== pop.value) {
        grown = pop.value;
        all.forEach((_, i) => put(i));
      }
      if (!free || !land) return;
      const wayX = Math.sin(him.yaw), wayZ = Math.cos(him.yaw);
      const head = nose[0]?.at;
      all.forEach((s, i) => {
        if (s.state === "hangs" && him.full > 0.08) {
          const low = s.at.y - s.long;
          let hit = BODY.some(([along, tall]) => low < him.at.y + tall && s.at.y > him.at.y + 0.3 && Math.hypot(s.at.x - him.at.x - wayX * along, s.at.z - him.at.z - wayZ * along) < WIDE);
          // Head and ears: from his nose back over his neck.
          if (!hit && head) hit = low < head.y + 0.55 && s.at.y > head.y - 0.5 && Math.hypot(s.at.x - head.x + wayX * 0.25, s.at.z - head.z + wayZ * 0.25) < 0.5;
          if (!hit) return;
          s.state = "falls";
          const push = 0.6 + 1.6 * him.full;
          s.speed.set(wayX * push + 0.5 * Math.sin(i * 5), 0.3 + 0.5 * him.full, wayZ * push + 0.5 * Math.cos(i * 5));
          s.spin.set(3 * Math.sin(i * 3), 2, 3 * Math.cos(i * 7)).multiplyScalar(1 + him.full);
          sound.ice(0.35 + 0.3 * s.long);
        }
        if (s.state !== "falls") return;
        s.speed.y -= 9.8 * dt;
        s.at.addScaledVector(s.speed, dt);
        s.tip.addScaledVector(s.spin, dt);
        const floor = land.height(s.at.x, s.at.z);
        if (s.at.y < (Number.isNaN(floor) ? -2 : floor + 0.05)) {
          s.state = "gone";
          if (!Number.isNaN(floor)) sound.tinkle(0.5 + s.long);
          hear("ice", s.at.x, s.at.z);
          if (!Number.isNaN(floor)) bits.burst("ice", s.at.x, floor + 0.04, s.at.z, 0.05, 0.05, 4 + Math.round(s.long * 14), s.speed.x * 0.6, s.speed.z * 0.6);
        }
        put(i);
      });
    },
    dispose() {
      mesh.geometry.dispose();
      material.dispose();
      mesh.dispose();
    },
  };
}

type Props = {
  list: Hung[];
  land: () => Farmland | null;
  bits: Bits;
  drive: { current: Drive };
  nose: Nose;
  /** Riding (Explore). They all hang there again each time that starts or ends. */
  free: boolean;
};

export function Icicles({ list, land, bits, drive, nose, free }: Props) {
  const made = useMemo(() => makeIcicles(list), [list]);
  useEffect(() => made.reset(), [made, free]);
  useEffect(() => {
    if (import.meta.env.DEV) Object.assign(window, { cardIcicles: made.all });
    return () => made.dispose();
  }, [made]);
  useFrame((_, delta) => made.step(Math.min(delta, 0.05), land(), bits, drive.current, nose, free && level > 0));
  return <primitive object={made.mesh} />;
}
