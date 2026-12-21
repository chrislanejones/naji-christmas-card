import { OrbitControls, useGLTF } from "@react-three/drei";
import { Canvas, useFrame, useLoader, useThree } from "@react-three/fiber";
import { Suspense, use, useEffect, useLayoutEffect, useMemo, useRef, type ComponentRef } from "react";
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  DirectionalLight,
  FileLoader,
  MeshBasicMaterial,
  MultiplyBlending,
  NoColorSpace,
  Object3D,
  PerspectiveCamera,
  ShaderMaterial,
  ShadowMaterial,
  TextureLoader,
  Vector3,
  type Mesh,
  type Texture,
} from "three";
import { makeDirector, type Shot } from "./director";
import { Kicks } from "./Kicks";
import { Wire } from "./Wire";
import { Naji, type Drive } from "./Naji";
import { download, type Urls } from "./downloads";
import { makeRoad, makeRun, smooth, type SceneData } from "./scene";
import { show, TIME, written } from "./show";

// The files are built in Blender (./make_card.sh in the Naji folder, web_farm.py --card) and
// downloaded by downloads.ts, which counts the bytes for the wreath. Here they are blob: URLs.
let seen: Urls | null = null;

/** For "Try again": forget the last files so the next try parses fresh ones. */
export function forgetDownloads() {
  if (!seen) return;
  // One at a time: a list here would name a single cache entry made of all three.
  for (const file of [seen.farm, seen.words, seen.naji]) useGLTF.clear(file);
  useLoader.clear(FileLoader, seen.scene);
  useLoader.clear(TextureLoader, seen.shade);
  seen = null;
}

// Where the sun is in Blender, so Naji's live light matches the farm's painted light.
const SUN = new Vector3(0.453, -0.665, -0.593).normalize();

type Props = {
  calm: boolean;
  /** The card is turned over: stop drawing (the clock waits too). */
  paused?: boolean;
  onReady: () => void;
  onSettled: () => void;
};

export default function World({ calm, paused = false, onReady, onSettled }: Props) {
  return (
    <Canvas
      shadows="percentage"
      dpr={[1, 2]}
      camera={{ fov: 40, near: 0.1, far: 400, position: [-2.6, 2.25, 8.9] }}
      frameloop={paused ? "never" : "always"}
      aria-hidden
    >
      <color attach="background" args={["#c9d6e3"]} />
      <Suspense fallback={null}>
        <Farm calm={calm} onReady={onReady} onSettled={onSettled} />
      </Suspense>
    </Canvas>
  );
}

function Farm({ calm, onReady, onSettled }: Props) {
  const urls = use(download());
  useEffect(() => {
    seen = urls;
  }, [urls]);
  const data = useLoader(FileLoader, urls.scene);
  const scene: SceneData = useMemo(() => JSON.parse(String(data)), [data]);
  const road = useMemo(() => makeRoad(scene), [scene]);
  const run = useMemo(() => makeRun(scene, road), [scene, road]);
  const director = useMemo(() => makeDirector(scene, road, run), [scene, road, run]);

  const write = useMemo(() => ({ value: 0 }), []);
  const drive = useRef<Drive>({ at: new Vector3(), yaw: 0, pitch: 0, lean: 0, strides: 0, full: 0 });
  const view = useRef<Shot>({ at: new Vector3(), look: new Vector3(), fov: 40 });
  const ahead = useMemo(() => new Vector3(), []);
  const feet = useMemo<Vector3[]>(() => [], []);
  const orbit = useRef<ComponentRef<typeof OrbitControls>>(null);
  const placedFor = useRef(0); // the card shape the settled camera was placed for
  const { camera, size, gl, scene: world, invalidate } = useThree();

  // One clock for everything: the camera, Naji, the doors, the pen and the snow all read show.t.
  // It keeps going past the greeting (the camera holds there) until he stands by his hay.
  useFrame((_, delta) => {
    if (show.state === "waiting") show.state = "playing";
    const running = show.state === "playing" || (show.state === "done" && show.t < run.stops + 1);
    if (running && !show.manual && !document.hidden) show.t += Math.min(delta, 0.1);
    if (show.state === "playing" && show.t >= TIME.end) {
      show.state = "done";
      onSettled();
    }
    if (show.state === "closed") show.t = 0;
  }, -3);

  // Naji and the pen, from the clock. With reduced motion he just stands by his hay.
  useFrame(() => {
    const t = show.t;
    const now = run.at(calm ? Infinity : t);
    const d = drive.current;
    road.at(now.meters, d.at);
    road.tangent(now.meters, ahead);
    d.yaw = Math.atan2(ahead.x, ahead.z);
    d.pitch = -Math.asin(Math.max(-1, Math.min(1, ahead.y)));
    d.lean = -road.lean(now.meters);
    d.strides = now.strides;
    d.full = now.full;
    write.value = written(t);
  }, -2);

  // The camera, from the clock. Once settled it holds, and the drag controls take over.
  useFrame(() => {
    const cam = camera as PerspectiveCamera;
    const aspect = size.width / Math.max(1, size.height);
    const controls = orbit.current;
    if (show.state === "done") {
      if (placedFor.current === aspect) return;
      placedFor.current = aspect;
      const last = director.last(aspect);
      cam.position.copy(last.at);
      cam.fov = last.fov;
      cam.updateProjectionMatrix();
      if (controls) {
        controls.target.copy(last.look);
        controls.update();
      } else cam.lookAt(last.look);
      invalidate();
      return;
    }
    placedFor.current = 0;
    director.at(show.t, aspect, view.current);
    cam.position.copy(view.current.at);
    cam.fov = view.current.fov;
    cam.updateProjectionMatrix();
    cam.lookAt(view.current.look);
  }, -1);

  // Ready once everything has loaded and its shaders are built, so the first frames don't stall.
  useEffect(() => {
    gl.compile(world, camera);
    if (import.meta.env.DEV) Object.assign(window, { cardScene: world, cardCamera: camera, cardDirector: director, cardRoad: road, cardRun: run, cardData: scene }); // for tests
    onReady();
  }, [gl, world, camera, onReady, director, road, run, scene]);

  const done = show.state === "done";
  return (
    <>
      <Land file={urls.farm} doors={scene.doors} />
      <Words file={urls.words} shadeFile={urls.shade} write={write} />
      <Sun at={drive} />
      <hemisphereLight args={["#e4eefa", "#b9b2a6", 1.5]} />
      <Naji drive={drive} file={urls.naji} feet={feet} />
      <Kicks feet={feet} ground={drive} />
      <Wire data={scene} road={road} run={run} calm={calm} />
      <Snow calm={calm} />
      <OrbitControls
        ref={orbit}
        enabled={done}
        enablePan={false}
        enableDamping={false}
        minDistance={6}
        maxDistance={18}
        minPolarAngle={0.05}
        maxPolarAngle={0.95}
        minAzimuthAngle={-0.7}
        maxAzimuthAngle={0.7}
      />
    </>
  );
}

/** The farm, with Blender's light painted in: shown as is, no live lighting. */
function Land({ file, doors }: { file: string; doors: SceneData["doors"] }) {
  const { scene } = useGLTF(file);
  const catcher = useMemo(() => new ShadowMaterial({ color: new Color("#26324a"), opacity: 0.3, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }), []);
  // The barn doors slide along the front wall like automatic doors: nearly shut at first, open
  // before he reaches the doorway, from the clock (so Replay shuts them and Skip opens them).
  const sliding = useMemo(() => {
    const found: { node: Object3D; open: Vector3; shut: Vector3 }[] = [];
    for (const [name, door] of Object.entries(doors ?? {})) {
      const node = scene.getObjectByName(name.replace(/ /g, "_")) ?? scene.getObjectByName(name);
      if (node) found.push({ node, open: new Vector3(...door.at), shut: new Vector3(...door.shut) });
    }
    return found;
  }, [scene, doors]);
  useFrame(() => {
    // Up high his long shadow would run across the words as he passes: keep only a trace of it.
    catcher.opacity = 0.3 - 0.22 * smooth((show.t - TIME.rise) / (TIME.god - TIME.rise));
    const open = smooth((show.t - TIME.doors) / (TIME.doorsOpen - TIME.doors));
    for (const door of sliding) door.node.position.copy(door.open).addScaledVector(door.shut, 1 - open);
  });
  useLayoutEffect(() => {
    let ground: Mesh | undefined;
    scene.traverse((part) => {
      const mesh = part as Mesh;
      if (!mesh.isMesh || mesh.userData.painted) return;
      const old = mesh.material as MeshBasicMaterial;
      mesh.material = new MeshBasicMaterial({
        map: old.map ?? null,
        vertexColors: Boolean(mesh.geometry.getAttribute("color")),
        toneMapped: false,
        fog: false,
        depthWrite: !/sky/i.test(mesh.name),
      });
      if (/sky/i.test(mesh.name)) mesh.renderOrder = -1;
      if (/snow_?field/i.test(mesh.name)) evenOut(mesh);
      mesh.userData.painted = true;
      if (/ground/i.test(mesh.name)) ground = mesh;
    });
    // Naji's shadow lands on a see-through copy of the ground.
    if (ground && !ground.userData.catcher) {
      const copy = ground.clone();
      copy.material = catcher;
      copy.receiveShadow = true;
      copy.renderOrder = 1;
      copy.userData = { painted: true, catcher: true };
      ground.userData.catcher = copy;
      ground.parent?.add(copy);
    }
  }, [scene, catcher]);
  return <primitive object={scene} />;
}

/**
 * The snow beyond the farm is only a few points, so the farm's shadows land on it as big gray
 * wedges that show from up high. Lift every point to at least the field's usual brightness.
 */
function evenOut(mesh: Mesh) {
  const color = mesh.geometry.getAttribute("color");
  if (!color) return;
  const order = [...Array(color.count).keys()].map((i) => [color.getX(i) + color.getY(i) + color.getZ(i), i]);
  order.sort((x, y) => x[0] - y[0]);
  const at = order[Math.floor(order.length * 0.75)][1];
  const floor = [color.getX(at), color.getY(at), color.getZ(at)].map((v) => v * 0.97);
  for (let i = 0; i < color.count; i++) {
    color.setXYZ(i, Math.max(floor[0], color.getX(i)), Math.max(floor[1], color.getY(i)), Math.max(floor[2], color.getZ(i)));
  }
  color.needsUpdate = true;
}

/** "Merry Christmas / from Chris, Becky and Naji", written in as the pen moves (write: 0 to 2). */
function Words({ file, shadeFile, write }: { file: string; shadeFile: string; write: { value: number } }) {
  const { scene } = useGLTF(file);
  const shadeMap = useLoader(TextureLoader, shadeFile) as Texture;
  useLayoutEffect(() => {
    shadeMap.colorSpace = NoColorSpace;
    shadeMap.flipY = false;
    shadeMap.needsUpdate = true;
    scene.traverse((part) => {
      const mesh = part as Mesh;
      if (!mesh.isMesh || mesh.userData.written) return;
      mesh.userData.written = true;
      if (/shade/i.test(mesh.name)) {
        mesh.material = shadeMaterial(shadeMap, write);
        mesh.renderOrder = 2;
        return;
      }
      // The pen time rides in the first UV map: u along the pen, v the line (0 top, 1 signature).
      const geometry = mesh.geometry as BufferGeometry;
      const uv = geometry.getAttribute("uv");
      if (uv) {
        geometry.setAttribute("write", uv as BufferAttribute);
        geometry.deleteAttribute("uv");
      }
      mesh.material = penMaterial(write);
      mesh.frustumCulled = false;
    });
  }, [scene, shadeMap, write]);
  return <primitive object={scene} />;
}

function penMaterial(write: { value: number }) {
  const mat = new MeshBasicMaterial({ vertexColors: true, toneMapped: false, fog: false });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uWrite = write;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec2 write;\nvarying vec2 vWrite;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvWrite = write;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float uWrite;\nvarying vec2 vWrite;")
      .replace("void main() {", "void main() {\n  if (step(0.5, vWrite.y) + vWrite.x > uWrite) discard;");
  };
  mat.customProgramCacheKey = () => "pen";
  return mat;
}

/** The words' soft shadow, laid over the ground: red is the light left, green and blue the pen. */
function shadeMaterial(map: Texture, write: { value: number }) {
  return new ShaderMaterial({
    uniforms: { map: { value: map }, uWrite: write },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D map;
      uniform float uWrite;
      varying vec2 vUv;
      void main() {
        vec3 s = texture2D(map, vUv).rgb;
        float when = step(0.5, s.b) + s.g;
        float shown = clamp((uWrite - when) / 0.04, 0.0, 1.0);
        gl_FragColor = vec4(vec3(mix(1.0, pow(s.r, 0.45), shown * 0.85)), 1.0);
      }`,
    blending: MultiplyBlending,
    premultipliedAlpha: true,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -4,
  });
}

/** Sunlight for Naji alone, from where Blender's sun is, with a tight shadow that follows him. */
function Sun({ at }: { at: { current: Drive } }) {
  const sun = useRef<DirectionalLight>(null);
  const aim = useMemo(() => new Object3D(), []);
  useFrame(() => {
    const light = sun.current;
    if (!light) return;
    aim.position.copy(at.current.at);
    aim.updateMatrixWorld();
    light.target = aim;
    light.position.copy(at.current.at).addScaledVector(SUN, -12);
  });
  return (
    <directionalLight ref={sun} intensity={2.6} color="#fff3e2" castShadow shadow-mapSize={[1024, 1024]} shadow-normalBias={0.03}>
      <orthographicCamera attach="shadow-camera" args={[-2.6, 2.6, 2.6, -2.6, 2, 26]} />
    </directionalLight>
  );
}

/** One snowfall that travels with the camera, so there are always flakes nearby. */
function Snow({ calm, count = 1600 }: { calm: boolean; count?: number }) {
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
        uniforms: { uTime: { value: 0 }, uCenter: { value: new Vector3() }, uScale: { value: 400 } },
        vertexShader: /* glsl */ `
          uniform float uTime;
          uniform vec3 uCenter;
          uniform float uScale;
          varying float vFade;
          void main() {
            vec3 box = vec3(24.0, 14.0, 24.0);
            vec3 p = position * box;
            float speed = 0.45 + 0.35 * fract(position.x * 91.7);
            p.y -= uTime * speed;
            p.x += sin(uTime * 0.5 + position.z * 40.0) * 0.3;
            p.z += cos(uTime * 0.4 + position.x * 30.0) * 0.2;
            vec3 low = uCenter - box * 0.5;
            p = mod(p - low, box) + low;
            vec4 mv = modelViewMatrix * vec4(p, 1.0);
            float size = 0.03 + 0.03 * fract(position.y * 53.1);
            gl_PointSize = clamp(size * uScale / -mv.z, 1.0, 9.0);
            vFade = smoothstep(0.3, 1.2, -mv.z);
            gl_Position = projectionMatrix * mv;
          }`,
        fragmentShader: /* glsl */ `
          varying float vFade;
          void main() {
            float r = length(gl_PointCoord - 0.5);
            if (r > 0.5) discard;
            gl_FragColor = vec4(vec3(1.0), (1.0 - smoothstep(0.25, 0.5, r)) * 0.85 * vFade);
          }`,
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
      }),
    [],
  );
  useFrame((state, delta) => {
    const cam = camera as PerspectiveCamera;
    material.uniforms.uCenter.value.copy(cam.position);
    material.uniforms.uScale.value = (size.height * state.viewport.dpr) / (2 * Math.tan((cam.fov * Math.PI) / 360));
    if (!calm) material.uniforms.uTime.value += Math.min(delta, 0.1);
  });
  return <points geometry={geometry} material={material} frustumCulled={false} renderOrder={3} />;
}
