// The card's wire, out in the farm: a thin tube on the snow along the outside edge of his road and
// his lap, the same color as the wire on the "How this was made" page. It stays on the ground (it
// runs under the bottom rail where he hops) and well off the words, which sit inside the loop. A
// soft glow runs along it just ahead of him.
import { useFrame, useThree } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef } from "react";
import { CatmullRomCurve3, Color, Mesh, Raycaster, ShaderMaterial, TubeGeometry, Vector3 } from "three";
import type { Road, Run, SceneData } from "./scene";
import { show } from "./show";
import { WIRE } from "./wire";

/** How far out from the middle of his road, on his right (the outside of the loop). */
const OUT = 0.78;
const RADIUS = 0.022;

type Props = { data: SceneData; road: Road; run: Run; calm: boolean };

export function Wire({ data, road, run, calm }: Props) {
  const { scene } = useThree();
  const onRoad = useRef<Mesh>(null);
  const onLap = useRef<Mesh>(null);
  // Per path: its length along the wire at each meter along the path, to place the glow.
  const along = useRef<{ road: number[]; lap: number[] }>({ road: [], lap: [] });
  const materials = useMemo(() => [glowing(), glowing()] as const, []);

  useLayoutEffect(() => {
    let ground: Mesh | undefined;
    scene.traverse((o) => {
      const mesh = o as Mesh;
      if (mesh.isMesh && /ground/i.test(mesh.name) && mesh.userData.catcher !== true) ground = mesh; // not its shadow copy
    });
    if (!ground) return;
    ground.updateWorldMatrix(true, false);
    const built: Array<[Mesh | null, "road" | "lap", Path]> = [
      [onRoad.current, "road", data.road],
      [onLap.current, "lap", data.lap],
    ];
    for (const [mesh, name, path] of built) {
      if (!mesh) continue;
      const { points, lengths } = edge(path, ground);
      const curve = new CatmullRomCurve3(points, false, "centripetal");
      mesh.geometry.dispose();
      mesh.geometry = new TubeGeometry(curve, points.length * 2, RADIUS, 5, false);
      const total = curve.getLength();
      (mesh.material as ShaderMaterial).uniforms.uLength.value = total;
      along.current[name] = lengths.map((l) => (l / lengths[lengths.length - 1]) * total);
    }
  }, [scene, data]);

  useFrame(() => {
    const t = show.t;
    const now = road.where(run.at(t).meters);
    // On while he runs, gone once he stands at the water trough (and never with reduced motion).
    const on = calm ? 0 : Math.min(1, t / 1.5) * (1 - Math.min(1, Math.max(0, t - run.stops) / 1.5));
    const path = now.lap ? "lap" : "road";
    const lengths = along.current[path];
    const step = (now.lap ? data.lap : data.road).length / Math.max(1, lengths.length - 1);
    const head = sampleAt(lengths, now.meters / step);
    materials[0].uniforms.uOn.value = now.lap ? 0 : on;
    materials[1].uniforms.uOn.value = now.lap ? on : 0;
    materials[now.lap ? 1 : 0].uniforms.uHead.value = head;
  });

  return (
    <>
      <mesh ref={onRoad} material={materials[0]} frustumCulled={false} />
      <mesh ref={onLap} material={materials[1]} frustumCulled={false} />
    </>
  );
}

type Path = { length: number; points: [number, number, number][] };

/** The path's outside edge, set down on the snow: each point's height comes from the ground. */
function edge(path: Path, ground: Mesh) {
  const pts = path.points.map((p) => new Vector3(...p));
  const ray = new Raycaster();
  const down = new Vector3(0, -1, 0);
  const points: Vector3[] = [];
  const lengths: number[] = [];
  const ahead = new Vector3();
  const every = 2; // a point every 20 cm or so is plenty for a wire
  for (let i = 0; i < pts.length; i += every) {
    // Which way the path runs here, over about a meter, so the edge doesn't kink.
    ahead.subVectors(pts[Math.min(pts.length - 1, i + 5)], pts[Math.max(0, i - 5)]).setY(0).normalize();
    const p = pts[i].clone().add(new Vector3(-ahead.z, 0, ahead.x).multiplyScalar(OUT)); // his right
    ray.set(new Vector3(p.x, p.y + 6, p.z), down);
    const hit = ray.intersectObject(ground, false)[0];
    p.y = (hit ? hit.point.y : p.y) + RADIUS * 0.6; // half sunk in the snow
    if (points.length) lengths.push(lengths[lengths.length - 1] + p.distanceTo(points[points.length - 1]));
    else lengths.push(0);
    points.push(p);
  }
  // lengths is per kept point; spread it back over every path point for lookups by path meters.
  const perPoint: number[] = [];
  for (let i = 0; i < pts.length; i++) perPoint.push(sampleAt(lengths, i / every));
  return { points, lengths: perPoint };
}

function sampleAt(list: number[], f: number) {
  if (!list.length) return 0;
  const g = Math.min(list.length - 1.0001, Math.max(0, f));
  const i = Math.floor(g);
  return list[i] + (list[i + 1] - list[i]) * (g - i);
}

function glowing() {
  return new ShaderMaterial({
    uniforms: {
      uColor: { value: new Color(WIRE) },
      uGlow: { value: new Color("#ffd9a8") },
      uHead: { value: 0 },
      uLength: { value: 1 },
      uOn: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying float vS;
      uniform float uLength;
      void main() {
        vS = uv.x * uLength;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform vec3 uGlow;
      uniform float uHead;
      uniform float uOn;
      varying float vS;
      void main() {
        float d = vS - uHead; // meters ahead of him along the wire
        float glow = uOn * smoothstep(-0.6, 0.4, d) * exp(-max(d, 0.0) / 2.4);
        gl_FragColor = vec4(mix(uColor, uGlow, 0.85 * glow), 1.0);
        #include <colorspace_fragment>
      }`,
  });
}
