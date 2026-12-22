// The lid of ice on the water tank, on fast devices. Smooth and frosted at first, and only cracked round the
// milk jug. Every bump sends the cracks further, and where it has come apart the sheet goes and the loose
// pieces under it (pop.ts) are free to rock. The cracks run between those very pieces, so nothing jumps.
import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import { Mesh, PlaneGeometry, ShaderMaterial, Vector2, type BufferAttribute, type Object3D } from "three";
import { AIR, air } from "./air";
import { JUG, open, STANDS, tank } from "./ice";
import { pop } from "./pop";

const WIDE = 0.69, LONG = 1.225;

function makeSheet(world: Object3D) {
  // The loose pieces' own middles, seen from the tank's middle.
  const seeds: Vector2[] = [];
  world.traverse((part) => {
    const mids = (part as Mesh).geometry?.getAttribute("_mid") as BufferAttribute | undefined;
    const pops = (part as Mesh).geometry?.getAttribute("_pop") as BufferAttribute | undefined;
    if (!mids || !pops || seeds.length) return;
    const seen = new Set<number>();
    for (let i = 0; i < mids.count; i++) {
      const piece = Math.round(pops.getY(i) * 255);
      if (piece === 0 || seen.has(piece)) continue;
      seen.add(piece);
      seeds.push(new Vector2(mids.getX(i) * 2 - 1, mids.getY(i) * 2 - 1));
    }
  });
  if (!seeds.length) return null;
  const shape = new PlaneGeometry(WIDE, LONG).rotateX(-Math.PI / 2).translate(STANDS.x, 0.566, STANDS.z);
  const paint = new ShaderMaterial({
    uniforms: { uSeeds: { value: seeds }, uBroken: open.broken, uFront: open.front, uAir: air },
    vertexShader: /* glsl */ `
      varying vec2 vAt;
      varying vec3 vWorld;
      void main() {
        vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
        vAt = position.xz - vec2(${STANDS.x.toFixed(3)}, ${STANDS.z.toFixed(3)});
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      #define N ${seeds.length}
      ${AIR}
      uniform float uAir;
      varying vec3 vWorld;
      uniform vec2 uSeeds[N];
      uniform float uBroken, uFront;
      varying vec2 vAt;
      const vec2 JUG = vec2(${(JUG.x - STANDS.x).toFixed(3)}, ${(JUG.z - STANDS.z).toFixed(3)});
      const float FAR = ${open.FAR.toFixed(3)};
      float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
      }
      void main() {
        // The tank's rounded inside.
        vec2 q = abs(vAt) - vec2(${(WIDE / 2).toFixed(3)}, ${(LONG / 2).toFixed(3)}) + 0.15;
        float rim = 0.15 - length(max(q, 0.0)) - min(max(q.x, q.y), 0.0);
        if (rim < 0.0) discard;
        vec2 p = vAt + 0.012 * (vec2(noise(vAt * 38.0), noise(vAt * 38.0 + 7.0)) - 0.5); // cracks are never straight
        float near = 9.0;
        vec2 mine = vec2(0.0);
        for (int i = 0; i < N; i++) {
          vec2 d = p - uSeeds[i];
          float l = dot(d, d);
          if (l < near) { near = l; mine = uSeeds[i]; }
        }
        if (distance(mine, JUG) / FAR < uBroken) discard; // this piece is loose
        float edge = 9.0, hole = 9.0;
        for (int i = 0; i < N; i++) {
          vec2 d = uSeeds[i] - mine;
          if (dot(d, d) < 1e-6) continue;
          float gap = dot(0.5 * (uSeeds[i] + mine) - p, normalize(d));
          edge = min(edge, gap);
          if (distance(uSeeds[i], JUG) / FAR < uBroken) hole = min(hole, gap);
        }
        float fine = fwidth(vAt.x) + fwidth(vAt.y);
        // How far the cracks have run: not a neat circle, some get ahead.
        float reach = uFront + 0.16 * (noise(mine * 23.0) - 0.5) - distance(p, JUG) / FAR;
        float crack = (1.0 - smoothstep(0.001, 0.0035 + fine, edge)) * smoothstep(0.0, 0.12, reach);
        float frost = noise(vAt * 9.0) * 0.6 + noise(vAt * 31.0) * 0.4;
        vec3 ice = mix(vec3(0.36, 0.47, 0.54), vec3(0.62, 0.71, 0.76), frost);
        ice = mix(ice, vec3(0.74, 0.81, 0.85), 1.0 - smoothstep(0.0, 0.05, rim)); // whiter where it meets the tank
        ice *= 0.94 + 0.12 * hash(mine) * smoothstep(0.0, 0.2, reach);
        ice = mix(ice, vec3(0.93, 0.97, 1.0), crack * 0.85);
        ice = mix(ice, vec3(0.88, 0.94, 0.97), (1.0 - smoothstep(0.0, 0.012, hole)) * 0.8); // the broken lip
        // The afternoon in it: the sky where it is smooth, and a broken path of sun.
        vec3 eye = normalize(cameraPosition - vWorld);
        vec3 n = normalize(vec3(0.10 * (noise(vAt * 26.0) - 0.5) + 0.05 * (noise(vAt * 90.0) - 0.5), 1.0, 0.10 * (noise(vAt * 26.0 + 9.0) - 0.5)));
        vec3 back = reflect(-eye, n), sky = skyOf(back);
        float mirror = 0.10 + 0.9 * pow(1.0 - max(0.0, dot(n, eye)), 4.0);
        ice = mix(ice, sky * sky, 0.8 * uAir * mirror);
        ice += uAir * vec3(1.0, 0.86, 0.62) * (0.9 * pow(max(0.0, dot(back, SUN)), 160.0) + 0.16 * pow(max(0.0, dot(back, SUN)), 10.0));
        gl_FragColor = vec4(ice, 0.95);
        #include <colorspace_fragment>
      }`,
    transparent: true,
  });
  const sheet = new Mesh(shape, paint);
  sheet.frustumCulled = false;
  sheet.matrixAutoUpdate = false;
  sheet.renderOrder = 1;
  return {
    sheet,
    follow() {
      sheet.visible = pop.value >= 1 && tank.spilt.value < 0.5 && open.broken.value < 1;
      sheet.matrix.copy(tank.tank); // it goes over with the tank
    },
    drop() {
      shape.dispose();
      paint.dispose();
    },
  };
}

export function IceSheet({ file }: { file: string }) {
  const { scene } = useGLTF(file); // the farm, which is already here
  const ice = useMemo(() => makeSheet(scene), [scene]);
  useEffect(() => () => ice?.drop(), [ice]);
  useFrame(() => ice?.follow());
  return ice && <primitive object={ice.sheet} />;
}
