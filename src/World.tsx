import { OrbitControls, useGLTF } from "@react-three/drei";
import { Canvas, useFrame, useLoader, useThree } from "@react-three/fiber";
import { lazy, Suspense, use, useCallback, useEffect, useLayoutEffect, useMemo, useRef, type ComponentRef, type ReactNode } from "react";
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
  Group,
  Object3D,
  PerspectiveCamera,
  Plane,
  Points,
  ShaderMaterial,
  ShadowMaterial,
  TextureLoader,
  Vector3,
  type Mesh,
  type Texture,
} from "three";
import { makeDirector, type Shot } from "./director";
import { Kicks } from "./Kicks";
import { CardModel, print } from "./CardModel";
import { INNER, madeView, PAGE, SPREAD, unfold, Y } from "./card";
import { backUp, Naji, steer, type Drive, type Heading, type Riding } from "./Naji";
import type { BallGame } from "./Ball";
import { makeFarmland, type Farmland } from "./explore";
import { makeHay } from "./hay";
import { bumpIce, stepIce, stillIce } from "./ice";
import { FlyingBits, makeBits } from "./Bits";
import { Quiet } from "./Quiet";
import { sound } from "./sound";
import { extras, level, strong, timeFrame } from "./strong";
import { ride } from "./ride";
import { barnUp, pop, popUp } from "./pop";
import { download, type Urls } from "./downloads";
import { makeRoad, makeRun, smooth, smoother, type SceneData } from "./scene";
import { FLAT, PEEL, peel, show, TIME, written } from "./show";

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

/** His shadow is drawn at half the size on phones: a little softer, and a quarter of the work. */
const SHADOW: [number, number] = window.matchMedia("(pointer: coarse)").matches ? [512, 512] : [1024, 1024];

/** Which bales topple in the show, and how many seconds after he reaches them. */
const TOPPLE: [number, number][] = [[4, 0], [6, 0.28]];

/** From his middle to his front feet, and to his back ones. */
const FEET = 0.75;

/** Riding: his chest and his hindquarters, meters ahead of his middle. */
const BODY = [0.7, -0.6];

/** The table the card lies on. */
export const TABLE = "#6f9476";

/** The farm stops at the glued-in board's edges: nothing of it shows past them. */
const EDGES = [
  new Plane(new Vector3(1, 0, 0), -INNER.x0),
  new Plane(new Vector3(-1, 0, 0), INNER.x1),
  new Plane(new Vector3(0, 0, 1), -INNER.z0),
  new Plane(new Vector3(0, 0, -1), INNER.z1),
];

type Props = {
  calm: boolean;
  /** "How this was made" is open (or opening). */
  made?: boolean;
  /** It has finished opening: nothing moves, so frames are drawn only when something changes. */
  still?: boolean;
  /** Riding Naji around the farm with the keys or the thumb pad. */
  explore?: boolean;
  /** What is in the barn, and his ball, for the fastest devices: only fetched once this is on. */
  barn?: boolean;
  onReady: () => void;
  onSettled: () => void;
  /** The board has turned over and lies still. */
  onPeeled: () => void;
};

// Their code is fetched along with them, after Explore is pressed.
const BarnSign = lazy(() => import("./BarnSign"));
const BarnTv = lazy(() => import("./BarnTv"));
const Ball = lazy(() => import("./Ball"));

type WorldProps = Props & {
  /** The card is open (or opening): shut, the 3D card stands still behind the page's own. */
  open: boolean;
  name: string;
  from: string;
  loader?: ReactNode;
  onShown: () => void;
};

export default function World({ calm, made = false, still = false, explore = false, barn = false, open, name, from, loader, onShown, onReady, onSettled, onPeeled }: WorldProps) {
  return (
    <Canvas
      shadows="percentage"
      dpr={[1, 2]}
      camera={{ fov: 30, near: 0.1, far: 400, position: [9.5, 60, -4] }}
      frameloop={!open ? "never" : still ? "demand" : "always"}
      onCreated={({ gl }) => {
        gl.localClippingEnabled = true;
      }}
      aria-hidden
    >
      <color attach="background" args={[TABLE]} />
      <CardModel
        made={made}
        open={open}
        name={name}
        from={from}
        calm={calm}
        loader={loader}
        onShown={onShown}
      />
      <Suspense fallback={null}>
        <Farm calm={calm} made={made} explore={explore} barn={barn} onReady={onReady} onSettled={onSettled} onPeeled={onPeeled} />
      </Suspense>
    </Canvas>
  );
}

function Farm({ calm, made = false, explore = false, barn = false, onReady, onSettled, onPeeled }: Props) {
  const urls = use(download());
  useEffect(() => {
    seen = urls;
  }, [urls]);
  const data = useLoader(FileLoader, urls.scene);
  const scene: SceneData = useMemo(() => JSON.parse(String(data)), [data]);
  const road = useMemo(() => makeRoad(scene), [scene]);
  const run = useMemo(() => makeRun(scene, road), [scene, road]);
  const trough = scene.spots.trough as number[] | undefined; // where his hay used to be
  const director = useMemo(() => makeDirector(scene, road, run), [scene, road, run]);

  const write = useMemo(() => ({ value: 0 }), []);
  const drive = useRef<Drive>({ at: new Vector3(), yaw: 0, pitch: 0, slope: 0, side: 0, lean: 0, strides: 0, full: 0 });
  const view = useRef<Shot>({ at: new Vector3(), look: new Vector3(), fov: 40 });
  const ahead = useMemo(() => new Vector3(), []);
  const feet = useMemo<Vector3[]>(() => [], []);
  const orbit = useRef<ComponentRef<typeof OrbitControls>>(null);
  const placedFor = useRef(0); // the card shape the settled camera was placed for
  // Explore: how he is going, where he may go, and whether the last frame was riding.
  const riding = useRef<Riding>({ effort: 0, facing: 0, lean: 0 });
  const farmland = useRef<Farmland | null>(null);
  const bits = useMemo(() => makeBits(), []);
  const hay = useMemo(
    () =>
      makeHay(scene, strong, (at, vx, vz) => {
        if (!extras()) return;
        bits.burst("straw", at.x, at.y, at.z, 0.4, 0.4, 70, vx, vz);
        bits.burst("snow", at.x, at.y + 0.3, at.z, 0.3, 0.3, 14, vx, vz);
      }),
    [scene, bits],
  );
  const lastT = useRef(0);
  const lastPop = useRef(0);
  const ball = useRef<BallGame | null>(null);
  const leaning = useRef(false); // touching something solid
  const seated = useRef({ x: 1e9, z: 0, base: 0, slope: 0, side: 0, air: 0, tip: 0 });
  const dragging = useRef(false);
  const draggedAt = useRef(-Infinity); // when you last let go of the view, so it doesn't swing back at once
  const probe = useMemo(() => ({ x: 0, z: 0 }), []);
  const rodeLast = useRef(false);
  const aimedLast = useRef(false);
  const peelFrom = useRef<Shot | null>(null); // where the camera was when the board started to turn
  const want = useMemo<Heading>(() => ({ x: 0, z: 0 }), []);
  const spare = useMemo(() => new Vector3(), []);
  const { camera, size, gl, scene: world, invalidate } = useThree();

  // One clock for everything: the camera, Naji, the doors, the pen and the snow all read show.t.
  // It keeps going past the greeting (the camera holds there) until he stands at the water trough.
  useFrame((_, delta) => {
    timeFrame(delta);
    if (show.state === "waiting" && unfold.u >= 1) show.state = "playing";
    // Riding keeps it going too, for the snow his hooves kick up.
    const running = show.state === "playing" || (show.state === "done" && (show.t < run.stops + 1 || explore));
    if (running && !show.manual && !document.hidden) show.t += Math.min(delta, 0.1);
    if (show.state === "playing" && show.t >= TIME.end) {
      show.state = "done";
      onSettled();
    }
    if (show.state === "closed") show.t = 0;
    // "How this was made": wall time, like the cover's swing.
    if (peel.on ? peel.u < 1 : peel.u > 0) {
      const dt = calm ? 9 : Math.min(delta, 0.05);
      peel.u = Math.min(1, Math.max(0, peel.u + (peel.on ? dt / PEEL.open : -dt / PEEL.shut)));
      if (peel.u === 1) onPeeled();
    }
  }, -3);

  // Naji and the pen, from the clock. With reduced motion he just stands at the water trough.
  useFrame(({ camera: eye }, delta) => {
    const t = show.t;
    if (explore) {
      rideOn(eye.position, Math.min(delta, 0.05));
      write.value = written(t);
      return;
    }
    if (rodeLast.current) {
      hay.reset(); // back to the card: the hay is stacked again
      ball.current?.reset();
      stillIce();
    }
    hayInShow(t, Math.min(delta, 0.05));
    rodeLast.current = false;
    const now = run.at(calm ? Infinity : t);
    const d = drive.current;
    road.at(now.meters, d.at);
    road.tangent(now.meters, ahead);
    d.yaw = Math.atan2(ahead.x, ahead.z);
    // Pulling up at the end of his last lap, he turns to look right at the iced-over water trough.
    if (trough && now.meters > road.length - 6) {
      const look = Math.atan2(trough[0] - d.at.x, trough[2] - d.at.z);
      const off = Math.atan2(Math.sin(look - d.yaw), Math.cos(look - d.yaw));
      d.yaw += off * (1 - now.full);
    }
    seat(d.at.y, Math.min(delta, 0.05));
    d.lean = -road.lean(now.meters);
    d.strides = now.strides;
    d.full = now.full;
    write.value = written(t) * (1 - smooth(peel.u / (FLAT * 0.6))); // the pen takes the words back first
  }, -2);

  /**
   * Sets his feet on the hill. His front and back feet stand on the ground where they are, so he
   * neither floats over a crest nor sinks into a dip, and the bumps are eased out. `y` is where the
   * road (or the ground, riding) has him: anything above the ground is the hop, which tips him.
   */
  function seat(y: number, dt: number) {
    const d = drive.current;
    const land = farmland.current;
    const s = seated.current;
    const sin = Math.sin(d.yaw), cos = Math.cos(d.yaw);
    const { x, z } = d.at;
    const h = (along: number, across: number) => (land ? land.height(x + sin * along + cos * across, z + cos * along - sin * across) : NaN);
    const front = h(FEET, 0), back = h(-FEET, 0), left = h(0, 0.3), right = h(0, -0.3), here = h(0, 0);
    const ok = !Number.isNaN(front + back + left + right + here);
    const slope = ok ? (front - back) / (2 * FEET) : 0;
    const side = ok ? (left - right) / 0.6 : 0;
    const air = ok ? y - here : 0;
    const base = ok ? (front + back) / 2 : y;
    const jumped = Math.hypot(x - s.x, z - s.z) > 1; // Skip, Replay, or the first frame
    const ease = jumped ? 1 : 1 - Math.exp(-dt * 14);
    s.slope += (slope - s.slope) * ease;
    s.side += (side - s.side) * ease;
    s.base = jumped ? base : s.base + (base - s.base) * (1 - Math.exp(-dt * 30));
    const climb = jumped || dt === 0 ? 0 : (air - s.air) / Math.max(0.2, Math.hypot(x - s.x, z - s.z));
    s.tip += ((air > 0.03 ? -Math.atan(climb) * 0.8 : 0) - s.tip) * ease;
    Object.assign(s, { x, z, air });
    d.at.y = s.base + air;
    d.slope = s.slope;
    d.side = s.side;
    d.pitch = s.tip;
  }

  /** Fast devices: snow shakes off each tree as it springs up. */
  function shakeSnow() {
    const now = pop.value, before = lastPop.current;
    lastPop.current = now;
    if (!extras() || calm || now <= before || now - before > 0.2) return;
    for (const [x, z, r] of scene.solid.trees) {
      const when = 0.12 + 0.38 * Math.min(1, Math.max(0, (x + 17) / 34)) + 0.1; // ORDER.tree in slim.mjs, and a bit
      if (before < when && now >= when) bits.burst("snow", x, 2.2, z, r * 0.7, r * 0.7, 22, 0, -1.5);
    }
  }

  /** In the show: as he thunders past the hay, two bales topple off the stack. */
  function hayInShow(t: number, dt: number) {
    const before = lastT.current;
    lastT.current = t;
    if (t < before) hay.reset();
    if (calm || level === 0) return; // on slow devices the stack stays put
    for (const [bale, late] of TOPPLE) {
      const when = passesHay + late;
      if (before >= when || t < when || t - before > 0.5) continue; // Skip jumps past it
      const { at } = scene.solid.bales[bale];
      road.at(run.at(t).meters, spare);
      const dx = at[0] - spare.x, dz = at[2] - spare.z;
      const far = Math.hypot(dx, dz);
      road.tangent(run.at(t).meters, ahead);
      const vx = (dx / far) * 1.3 + ahead.x * 1.5, vz = (dz / far) * 1.3 + ahead.z * 1.5;
      hay.knock(bale, vx, 2.2, vz);
    }
    if (hay.busy() && farmland.current) hay.step(dt, farmland.current);
  }

  /** The TV has been stood in the barn: he can't walk through it. */
  const standsIn = useCallback(
    (x: number, z: number, radius: number) => {
      farmland.current ??= makeFarmland(findGround(world), scene);
      farmland.current.putDown(x, z, radius);
    },
    [world, scene],
  );

  const getBall = useCallback((game: BallGame | null) => void (ball.current = game), []);

  /** Explore: the sound of a hoof, duller in the snow than on the barn's floor. */
  function stepSound(hard: number) {
    const { x, z } = drive.current.at;
    sound.step(hard, farmland.current?.inBarn(x, z) ?? false);
  }

  /** Explore: steer him with the keys or the pad, on the farm's ground, around the barn walls. */
  function rideOn(eye: Vector3, dt: number) {
    const d = drive.current;
    const me = riding.current;
    if (!farmland.current) farmland.current = makeFarmland(findGround(world), scene);
    const land = farmland.current;
    if (!rodeLast.current) {
      hay.reset();
      Object.assign(me, { effort: 0, facing: d.yaw, lean: 0 });
      rodeLast.current = true;
    }
    // Up, left and right mean the way you see them, and the view swings round behind him as he goes.
    // Down backs him up slowly, still facing the same way, instead of spinning him round.
    let moved;
    if (ride.z > 0.2 && ride.z > 0.6 * Math.abs(ride.x)) moved = backUp(me, ride.x, dt);
    else {
      const turn = Math.atan2(eye.x - d.at.x, eye.z - d.at.z);
      want.x = ride.x * Math.cos(turn) + ride.z * Math.sin(turn);
      want.z = -ride.x * Math.sin(turn) + ride.z * Math.cos(turn);
      if (ride.x === 0 && ride.z === 0) want.x = want.z = 0;
      moved = steer(me, want, dt, d.slope);
    }
    const { strides, meters } = moved;
    const wayX = Math.sin(me.facing), wayZ = Math.cos(me.facing);
    let x = d.at.x + wayX * meters;
    let z = d.at.z + wayZ * meters;
    const y = d.at.y;
    // He is two circles, chest and hindquarters. Anything solid pushes them out, so he slides along
    // a fence and stops at a tree. Hay goes flying and slows him down.
    let bumped = false;
    let solid = false;
    const pace = Math.abs(meters) / dt;
    for (const along of BODY) {
      const vx = (wayX * meters) / dt, vz = (wayZ * meters) / dt;
      if (level > 0 && hay.bump(x + wayX * along, y, z + wayZ * along, 0.42, vx, vz)) {
        me.effort *= 0.8;
        sound.hay(Math.min(1, 0.35 + pace * 0.15));
      }
      probe.x = x + wayX * along;
      probe.z = z + wayZ * along;
      ball.current?.bump(x + wayX * along, y, z + wayZ * along, vx, vz, land, hay);
      const stack = level === 0 && hay.block(probe, y, 0.34);
      const touched = land.pushOut(probe, 0.34) || (stack && "solid");
      if (!touched) continue;
      solid = true;
      if (touched === "trough" && extras() && bumpIce(vx, vz)) {
        sound.ice(Math.min(1, 0.4 + pace * 0.15));
        const [tx, , tz] = scene.spots.trough as number[];
        bits.burst("ice", tx, 0.56, tz, 0.25, 0.5, Math.round(14 + 14 * Math.hypot(vx, vz)), vx, vz);
      }
      x = probe.x - wayX * along;
      z = probe.z - wayZ * along;
      bumped = true;
    }
    // One knock as he runs into something, not a rattle all along the fence.
    if (solid && !leaning.current && pace > 0.8) sound.thud(Math.min(1, pace * 0.22));
    leaning.current = solid;
    hay.step(dt, land);
    ball.current?.step(dt, land, hay);
    stepIce(dt);
    // Slide along the barn or the farm's edge; head-on, he pulls up.
    const fromX = d.at.x, fromZ = d.at.z;
    if (land.allowed(x, z)) d.at.set(x, y, z);
    else if (land.allowed(x, d.at.z)) d.at.x = x;
    else if (land.allowed(d.at.x, z)) d.at.z = z;
    else bumped = true;
    if (bumped && Math.abs(meters) > 1e-6) {
      // How much of the step he got: none against a tree, nearly all of it along a rail.
      const got = Math.max(0, ((d.at.x - fromX) * wayX + (d.at.z - fromZ) * wayZ) / meters);
      if (got < 0.75) me.effort -= me.effort * Math.min(1, dt * 7 * (1 - got));
    }
    const here = land.height(d.at.x, d.at.z);
    d.yaw = me.facing;
    seat(Number.isNaN(here) ? d.at.y : here + land.hop(d.at.x, d.at.z), dt);
    d.lean = me.lean;
    d.strides += strides;
    d.full = Math.min(1, Math.abs(me.effort));
  }

  /** Explore: the camera rides along behind him; drag to look around him. */
  function follow(cam: PerspectiveCamera, dt: number) {
    const controls = orbit.current;
    const d = drive.current;
    spare.copy(d.at).y += 1.1;
    if (!controls) return;
    if (!aimedLast.current) {
      aimedLast.current = true;
      cam.position.set(d.at.x - Math.sin(d.yaw) * 6.5, d.at.y + 2.8, d.at.z - Math.cos(d.yaw) * 6.5);
      controls.target.copy(spare);
      cam.fov = 45;
      cam.updateProjectionMatrix();
    } else {
      const ease = 1 - Math.exp(-dt * 6);
      const dx = (spare.x - controls.target.x) * ease;
      const dy = (spare.y - controls.target.y) * ease;
      const dz = (spare.z - controls.target.z) * ease;
      controls.target.x += dx;
      controls.target.y += dy;
      controls.target.z += dz;
      cam.position.x += dx;
      cam.position.y += dy;
      cam.position.z += dz;
    }
    // Swing round behind him while he goes forward, unless you are looking around yourself.
    const effort = riding.current.effort;
    if (effort > 0.05 && !dragging.current && performance.now() - draggedAt.current > 1500) {
      const dx = cam.position.x - controls.target.x, dz = cam.position.z - controls.target.z;
      const off = Math.atan2(-Math.sin(d.yaw), -Math.cos(d.yaw)) - Math.atan2(dx, dz);
      const a = Math.atan2(Math.sin(off), Math.cos(off)) * (1 - Math.exp(-dt * 1.1 * effort));
      cam.position.x = controls.target.x + dx * Math.cos(a) + dz * Math.sin(a);
      cam.position.z = controls.target.z - dx * Math.sin(a) + dz * Math.cos(a);
    }
    // Keep the camera out of the snow, the barn and the trees.
    const land = farmland.current;
    if (land) {
      if (land.inBarn(d.at.x, d.at.z, -0.1)) land.indoors(cam.position);
      else for (let k = 0; k < 24 && (land.inBarn(cam.position.x, cam.position.z, 0.3) || land.inTree(cam.position.x, cam.position.z)); k++) cam.position.lerp(controls.target, 0.1);
      const ground = land.height(cam.position.x, cam.position.z);
      if (!Number.isNaN(ground) && cam.position.y < ground + 0.6) cam.position.y = ground + 0.6;
    }
    controls.update();
  }

  // The camera, from the clock. Once settled it holds, and the drag controls take over.
  useFrame((_, delta) => {
    const cam = camera as PerspectiveCamera;
    const aspect = size.width / Math.max(1, size.height);
    const controls = orbit.current;
    if (explore) {
      follow(cam, Math.min(delta, 0.05));
      placedFor.current = 0; // back to the card: the greeting view is placed again
      return;
    }
    aimedLast.current = false;
    if (peel.on || peel.u > 0) {
      const last = director.last(aspect);
      if (!peelFrom.current) {
        peelFrom.current = { at: cam.position.clone(), look: controls ? controls.target.clone() : last.look.clone(), fov: cam.fov };
      } else if (peel.u === 1) {
        // Going back always ends on the greeting's own view.
        peelFrom.current.at.copy(last.at);
        peelFrom.current.look.copy(last.look);
        peelFrom.current.fov = last.fov;
      }
      const from = peelFrom.current;
      const w = smoother(peel.u / 0.8);
      madeView(aspect, view.current);
      cam.position.copy(from.at).lerp(view.current.at, w);
      cam.fov = from.fov + (view.current.fov - from.fov) * w;
      cam.updateProjectionMatrix();
      cam.lookAt(spare.copy(from.look).lerp(view.current.look, w));
      if (peel.u === 1) placeAbout(cam, size.width, size.height, spare);
      placedFor.current = 0;
      return;
    }
    peelFrom.current = null;
    if (show.state === "closed" || show.state === "opening" || show.state === "waiting") return; // the card's own camera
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

  const passesHay = run.when(scene.landmarks["hay corner"].meters + 1);

  // Ready once everything has loaded and its shaders are built, so the first frames don't stall.
  useEffect(() => {
    gl.compile(world, camera);
    farmland.current ??= makeFarmland(findGround(world), scene); // now, so it never stalls the show
    if (import.meta.env.DEV) Object.assign(window, { cardScene: world, cardCamera: camera, cardDirector: director, cardRoad: road, cardRun: run, cardData: scene, cardDrive: drive.current, cardLand: () => farmland.current, cardUnfold: unfold, cardHay: hay, cardPeel: peel, cardBits: bits, cardPasses: passesHay, cardRide: ride, cardRiding: riding.current, cardBall: () => ball.current }); // for tests
    onReady();
  }, [gl, world, camera, onReady, director, road, run, scene, hay, bits, passesHay]);

  // The farm grows up out of the card as the clock starts, like a pop-up card opening.
  const grower = useRef<Group>(null);
  const land = useRef<Group>(null);
  useFrame(() => {
    const g = grower.current;
    if (!g) return;
    // Naji waits inside the barn, so he comes up with it. The farm's own parts fold in pop.ts.
    // For "How this was made" it all folds flat again, and the board's own print takes over.
    pop.value = Math.min(1, show.t / TIME.grow) * (1 - Math.min(1, peel.u / FLAT));
    shakeSnow();
    g.visible = (show.state === "playing" || show.state === "done") && peel.u < FLAT;
    if (land.current) land.current.visible = g.visible;
    g.scale.y = Math.max(0.001, barnUp());
  }, -0.5);

  const done = show.state === "done";
  return (
    <>
      <group ref={land} visible={false}>
        <Land file={urls.farm} doors={scene.doors} explore={explore} />
      </group>
      <group ref={grower} position-y={Y.inner} visible={false}>
        <group position-y={-Y.inner}>
          <Words file={urls.words} shadeFile={urls.shade} write={write} />
          <Naji drive={drive} file={urls.naji} feet={feet} />
          <Kicks feet={feet} ground={drive} onStep={explore ? stepSound : undefined} />
        </group>
      </group>
      {strong && <primitive object={hay.mesh} />}
      {barn &&
        [
          <BarnSign key="sign" scene={scene} />,
          <BarnTv key="tv" scene={scene} calm={calm} onPlaced={standsIn} />,
          <Ball key="ball" scene={scene} onGame={getBall} />,
        ].map((thing) => (
          <Quiet key={thing.key}>
            <Suspense fallback={null}>{thing}</Suspense>
          </Quiet>
        ))}
      <FlyingBits bits={bits} height={() => farmland.current?.height} />
      <Sun at={drive} />
      <hemisphereLight args={["#e4eefa", "#b9b2a6", 1.5]} />
      <Snow calm={calm} />
      <OrbitControls
        ref={orbit}
        onStart={() => void (dragging.current = true)}
        onEnd={() => {
          dragging.current = false;
          draggedAt.current = performance.now();
        }}
        enabled={(done || explore) && !made}
        enablePan={false}
        enableDamping={false}
        // Riding: close behind him, all the way round. The greeting: a little drag either way.
        minDistance={explore ? 2.5 : 6}
        maxDistance={explore ? 11 : 18}
        minPolarAngle={explore ? 0.25 : 0.05}
        maxPolarAngle={explore ? 1.4 : 0.95}
        minAzimuthAngle={explore ? -Infinity : -0.7}
        maxAzimuthAngle={explore ? Infinity : 0.7}
      />
    </>
  );
}

/** The farm, with Blender's light painted in: shown as is, no live lighting. */
function Land({ file, doors, explore }: { file: string; doors: SceneData["doors"]; explore: boolean }) {
  const { scene } = useGLTF(file);
  const catcher = useMemo(() => popUp(new ShadowMaterial({ color: new Color("#26324a"), opacity: 0.3, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2, clippingPlanes: EDGES }), "ground"), []);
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
    catcher.opacity = explore ? 0.3 : 0.3 - 0.22 * smooth((show.t - TIME.rise) / (TIME.over - TIME.rise));
    const open = smooth((show.t - TIME.doors) / (TIME.doorsOpen - TIME.doors));
    for (const door of sliding) door.node.position.copy(door.open).addScaledVector(door.shut, 1 - open);
  });
  useLayoutEffect(() => {
    let ground: Mesh | undefined;
    scene.traverse((part) => {
      const mesh = part as Mesh;
      if (!mesh.isMesh || mesh.userData.painted) return;
      const old = mesh.material as MeshBasicMaterial;
      const kind = /ground/i.test(mesh.name) ? "ground" : /snow_?field/i.test(mesh.name) ? "field" : /hay/i.test(mesh.name) ? "hay" : /\bice\b|_ice/i.test(mesh.name) ? "ice" : /door/i.test(mesh.name) ? "barn" : "tagged";
      mesh.material = popUp(new MeshBasicMaterial({
        map: old.map ?? null,
        vertexColors: Boolean(mesh.geometry.getAttribute("color")),
        toneMapped: false,
        fog: false,
        clippingPlanes: EDGES,
      }), kind);
      // The card lies on a table: the snow stops at the board's edge.
      if (kind === "field") {
        const [red, green, blue] = evenOut(mesh);
        print.snow.color.setRGB(red, green, blue);
      }
      if (kind === "ground") {
        print.ground.map = old.map ?? null;
        print.ground.needsUpdate = true;
      }
      // The shader moves the points, so the box three.js worked out from the file is no use.
      if (kind === "hay") mesh.frustumCulled = false;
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
  if (!color) return [0.8, 0.82, 0.85];
  const order = [...Array(color.count).keys()].map((i) => [color.getX(i) + color.getY(i) + color.getZ(i), i]);
  order.sort((x, y) => x[0] - y[0]);
  const at = order[Math.floor(order.length * 0.75)][1];
  const floor = [color.getX(at), color.getY(at), color.getZ(at)].map((v) => v * 0.97);
  for (let i = 0; i < color.count; i++) {
    color.setXYZ(i, Math.max(floor[0], color.getX(i)), Math.max(floor[1], color.getY(i)), Math.max(floor[2], color.getZ(i)));
  }
  color.needsUpdate = true;
  return floor;
}

/** Tells the page where the bare right page is on the screen, for the words on it (.about). */
function placeAbout(cam: PerspectiveCamera, width: number, height: number, spare: Vector3) {
  cam.updateMatrixWorld();
  const px = (x: number, z: number) => {
    spare.set(x, Y.outer, z).project(cam);
    return [((spare.x + 1) / 2) * width, ((1 - spare.y) / 2) * height];
  };
  const [x0, y0] = px(SPREAD.x + 0.4, SPREAD.z - PAGE.h / 2 + 0.7);
  const [x1, y1] = px(INNER.x1 - 0.9, SPREAD.z + PAGE.h / 2 - 0.7);
  const style = document.documentElement.style;
  for (const [name, value] of [["x", x0], ["y", y0], ["w", x1 - x0], ["h", y1 - y0]] as const) style.setProperty(`--about-${name}`, `${value.toFixed(1)}px`);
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
    <directionalLight ref={sun} intensity={2.6} color="#fff3e2" castShadow shadow-mapSize={SHADOW} shadow-normalBias={0.03}>
      <orthographicCamera attach="shadow-camera" args={[-2.6, 2.6, 2.6, -2.6, 2, 26]} />
    </directionalLight>
  );
}

/** Snow falling over the farm's board, like a snow globe: none over the table. */
function Snow({ calm, count = 1800 }: { calm: boolean; count?: number }) {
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
        uniforms: { uTime: { value: 0 }, uCenter: { value: new Vector3((INNER.x0 + INNER.x1) / 2, Y.inner + 6.2, (INNER.z0 + INNER.z1) / 2) }, uBox: { value: new Vector3(INNER.x1 - INNER.x0, 12, INNER.z1 - INNER.z0) }, uScale: { value: 400 } },
        vertexShader: /* glsl */ `
          uniform float uTime;
          uniform vec3 uCenter;
          uniform vec3 uBox;
          uniform float uScale;
          varying float vFade;
          void main() {
            vec3 box = uBox;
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
  const flakes = useRef<Points>(null);
  useFrame((state, delta) => {
    const cam = camera as PerspectiveCamera;
    if (flakes.current) flakes.current.visible = (show.state === "playing" || show.state === "done") && peel.u < 0.1;
    material.uniforms.uScale.value = (size.height * state.viewport.dpr) / (2 * Math.tan((cam.fov * Math.PI) / 360));
    if (!calm) material.uniforms.uTime.value += Math.min(delta, 0.1);
  });
  return <points ref={flakes} geometry={geometry} material={material} frustumCulled={false} renderOrder={3} visible={false} />;
}

/** The farm's own ground (not its see-through shadow copy). */
function findGround(world: Object3D): Mesh {
  let ground: Mesh | undefined;
  world.traverse((o) => {
    const mesh = o as Mesh;
    if (mesh.isMesh && /ground/i.test(mesh.name) && mesh.userData.catcher !== true) ground = mesh;
  });
  if (!ground) throw new Error("The farm has no ground mesh");
  return ground;
}
