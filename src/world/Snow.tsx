// The falling snow: points that a shader moves, so it costs nothing on the main thread.
import { useFrame, useThree } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import { AdditiveBlending, BufferAttribute, BufferGeometry, ShaderMaterial, Vector3, Vector4, type PerspectiveCamera, type Points } from "three";
import { LONG, WIDE } from "../barn";
import { INNER, Y } from "../card";
import { eased } from "../quality";
import { peel, show, WHITE } from "../show";
import type { BarnSpot } from "./places";

/** Snow falling over the farm's board, like a snow globe: none over the table. */
export function Snow({ calm, barn, count = 1800 }: { calm: boolean; barn: BarnSpot; count?: number }) {
  const { camera, size } = useThree();
  const geometry = useMemo(() => {
    const g = new BufferGeometry();
    const p = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      // Even spread from the golden ratio, so every visit gets the same snow.
      p[i * 3] = (i * 0.8191725) % 1;
      p[i * 3 + 1] = (i * 0.6710436) % 1;
      p[i * 3 + 2] = (i * 0.5497005) % 1;
    }
    g.setAttribute("position", new BufferAttribute(p, 3));
    return g;
  }, [count]);
  const material = useMemo(
    () =>
      new ShaderMaterial({
        uniforms: { uTime: { value: 0 }, uBarn: { value: new Vector4(barn.x, barn.z, Math.cos(barn.turn), Math.sin(barn.turn)) }, uCenter: { value: new Vector3((INNER.x0 + INNER.x1) / 2, Y.inner + 6.2, (INNER.z0 + INNER.z1) / 2) }, uBox: { value: new Vector3(INNER.x1 - INNER.x0, 12, INNER.z1 - INNER.z0) }, uScale: { value: 400 } },
        vertexShader: /* glsl */ `
          uniform float uTime;
          uniform vec3 uCenter;
          uniform vec3 uBox;
          uniform vec4 uBarn;
          uniform float uScale;
          varying float vFade;
          varying vec2 vOwn;
          void main() {
            vec3 box = uBox;
            vec3 p = position * box;
            // Most are small. A few are big wet clumps, and those come down faster and swing less.
            float big = pow(fract(position.y * 53.1), 4.0);
            float speed = 0.42 + 0.3 * fract(position.x * 91.7) + 0.3 * big;
            p.y -= uTime * speed;
            float gust = 0.5 * sin(uTime * 0.21) + 0.3 * sin(uTime * 0.13 + 2.0); // now and then the air moves them all
            float swing = 0.3 - 0.15 * big, own = position.z * 40.0;
            p.x += sin(uTime * (0.5 + 0.4 * fract(own)) + own) * swing + gust;
            p.z += cos(uTime * (0.4 + 0.3 * fract(own * 1.7)) + position.x * 30.0) * swing * 0.7 + 0.4 * gust;
            vOwn = vec2(fract(own * 3.1) * 6.28 + uTime * (fract(own * 5.3) - 0.5) * 1.6, 0.35 + 0.65 * fract(own * 7.7));
            vec3 low = uCenter - box * 0.5;
            p = mod(p - low, box) + low;
            vec4 mv = modelViewMatrix * vec4(p, 1.0);
            float size = 0.026 + 0.05 * big + 0.012 * fract(position.x * 37.0);
            gl_PointSize = clamp(size * uScale / -mv.z, 1.0, 9.0);
            vFade = smoothstep(0.3, 1.2, -mv.z);
            gl_Position = projectionMatrix * mv;
            // None under the barn's roof.
            vec2 off = p.xz - uBarn.xy, in_ = abs(vec2(off.x * uBarn.z - off.y * uBarn.w, off.x * uBarn.w + off.y * uBarn.z));
            if (in_.x < ${LONG.toFixed(2)} && in_.y < ${WIDE.toFixed(2)} && p.y < 4.9 - 0.35 * in_.y) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
          }`,
        fragmentShader: /* glsl */ `
          varying float vFade;
          varying vec2 vOwn;
          void main() {
            // Clumps of crystals, no two alike, turning as they fall.
            vec2 at = gl_PointCoord - 0.5;
            float round = atan(at.y, at.x) + vOwn.x;
            float r = length(at) * (1.12 + 0.16 * vOwn.y * sin(round * 3.0) + 0.1 * sin(round * 5.0 + vOwn.y * 9.0));
            if (r > 0.5) discard;
            gl_FragColor = vec4(vec3(1.0), (1.0 - smoothstep(0.25, 0.5, r)) * 0.85 * vFade);
          }`,
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
      }),
    [barn],
  );
  const flakes = useRef<Points>(null), many = useRef(1);
  useFrame((state, delta) => {
    const cam = camera as PerspectiveCamera;
    if (flakes.current) flakes.current.visible = (show.state === "playing" || show.state === "done") && peel.u < WHITE;
    material.uniforms.uScale.value = (size.height * state.viewport.dpr) / (2 * Math.tan((cam.fov * Math.PI) / 360));
    if (!calm) material.uniforms.uTime.value += Math.min(delta, 0.1);
    // Slow frames: down to half as many flakes, a few at a time.
    const wanted = eased.cut > 0 ? 0.5 : 1;
    many.current += Math.max(-delta * 0.4, Math.min(delta * 0.4, wanted - many.current));
    geometry.setDrawRange(0, Math.round(count * many.current));
  });
  return <points ref={flakes} geometry={geometry} material={material} frustumCulled={false} renderOrder={3} visible={false} />;
}
