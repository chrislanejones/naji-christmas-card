// Icicles under the barn's eaves, the fences' top rails and the hen house's roof (tools/icicles.mjs finds the spots).
// Each is a spike of 4 triangles and they are one draw. In Explore the ones he can reach break off as he brushes
// past, turn over as they fall, and shatter. Slow devices have them too, but there they stay put.
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import { BufferAttribute, BufferGeometry, DynamicDrawUsage, Euler, InstancedMesh, Matrix4, Quaternion, ShaderMaterial, Vector3 } from "three";
import type { Bits } from "./Bits";
import type { Farmland } from "./explore";
import type { Drive } from "./Naji";
import { pop } from "./pop";
import { level } from "./strong";
import { sound } from "./sound";
import type { Nose } from "./Vapors";

type Hung = [x: number, y: number, z: number, long: number, thick: number];
/** Along him from his middle, how high it reaches and how wide it is: hindquarters, back, chest. His head is `nose`. */
const BODY = [[-0.75, 1.55], [0, 1.6], [0.7, 1.75]];
const WIDE = 0.62;

/** A spike, its top at 0 and its tip at -1. Each instance makes it its own size. */
function spike() {
  const g = new BufferGeometry();
  const at: number[] = [];
  for (let k = 0; k < 4; k++) {
    const [a, b] = [(k / 4) * Math.PI * 2, ((k + 1) / 4) * Math.PI * 2];
    at.push(Math.cos(b), 0, Math.sin(b), Math.cos(a), 0, Math.sin(a), 0, -1, 0);
  }
  g.setAttribute("position", new BufferAttribute(new Float32Array(at), 3));
  return g;
}

function makeIcicles(list: Hung[]) {
  const material = new ShaderMaterial({
    vertexShader: /* glsl */ `
      varying vec3 vAt;
      varying float vDown;
      void main() {
        vDown = -position.y;
        vec4 at = modelMatrix * instanceMatrix * vec4(position, 1.0);
        vAt = at.xyz;
        gl_Position = projectionMatrix * viewMatrix * at;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vAt;
      varying float vDown;
      void main() {
        vec3 n = normalize(cross(dFdx(vAt), dFdy(vAt)));
        vec3 eye = normalize(cameraPosition - vAt);
        if (dot(n, eye) < 0.0) n = -n;
        float sun = max(0.0, dot(n, vec3(-0.453, 0.665, 0.593)) + 0.35);
        float rim = 1.0 - abs(dot(n, eye));
        // Milky where it hangs from the snow, clear and bluer toward the tip, with rings where it froze drop by drop.
        vec3 color = mix(vec3(0.93, 0.96, 0.99), vec3(0.62, 0.78, 0.88), smoothstep(0.0, 0.8, vDown));
        color *= 0.80 + 0.26 * sun + 0.035 * sin(vAt.y * 130.0);
        color += pow(max(0.0, dot(reflect(-eye, n), vec3(-0.453, 0.665, 0.593))), 12.0) * 0.5 + rim * rim * 0.12;
        gl_FragColor = vec4(min(color, 1.0), mix(0.95, 0.72, vDown));
      }`,
    transparent: true,
  });
  const mesh = new InstancedMesh(spike(), material, list.length);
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
