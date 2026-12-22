import { OrbitControls, useGLTF } from "@react-three/drei";
import { Canvas, useFrame, useLoader, useThree } from "@react-three/fiber";
import { lazy, Suspense, use, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode } from "react";
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  DirectionalLight,
  type HemisphereLight,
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
  Quaternion,
  Vector3,
  Vector4,
  type Mesh,
  type Texture,
  DoubleSide, FrontSide,
} from "three";
import { air, SUN } from "./air";
import { glow } from "./glow";
import { HoofShades } from "./HoofShades";
import { Sky } from "./Sky";
import { makeDirector, type Shot } from "./director";
import { Kicks } from "./Kicks";
import { Prints, type Press } from "./Prints";
import { CardModel } from "./CardModel";
import { aboutView, EDGE, growView, INNER, unfold, Y, type Sheet, type View } from "./card";
import { backUp, Naji, steer, wheel, type Drive, type Heading, type Riding } from "./Naji";
import type { BallGame } from "./Ball";
import type { TreatGame } from "./Treat";
import { makeFarmland, type Farmland, type Stance } from "./explore";
import { makeHay } from "./hay";
import { Barrow } from "./Barrow";
import { restack, strawPicture } from "./bale";
import { knockOuthouse, Outhouse, passOuthouse, shutOuthouse } from "./Outhouse";
import { Trailer } from "./Trailer";
import { makeBarrow } from "./muck";
import { makeBushes } from "./bushes";
import { Hens } from "./Hens";
import { Icicles } from "./Icicles";
import { IceSheet } from "./IceSheet";
import { bumpIce, open, kickTank, standTank, stepIce, stepLoose, stepTank, stillIce, tank, tipTank } from "./ice";
import { FlyingBits, makeBits, type Bits } from "./Bits";
import { Quiet } from "./Quiet";
import { sound } from "./sound";
import { breeze } from "./strands";
import { eased, level, startSharp, strong } from "./strong";
import { makeSteady } from "./steady";
import { Vapors, type Nose } from "./Vapors";
import { look, ride } from "./ride";
import { offRoad, upClose } from "./road";
import { plantFirs } from "./firs";
import { knockPole, Martins } from "./Martins";
import { knockTree, stepTrees } from "./trees";
import { MARTINS, OUTHOUSE } from "./privy";
import { growLeaves } from "./leaves";
import { Friend } from "./Friend";
import { hear, mood } from "./mood";
import { onHim } from "./settle";
import { makeJug } from "./jug";
import { barnUp, pop, popUp } from "./pop";
import { cut } from "./cut";
import { Barn } from "./Barn";
import { LONG, WIDE } from "./barn";
import { download, type Urls } from "./downloads";
import { makeRoad, makeRun, smooth, smoother, type Bale, type SceneData } from "./scene";
import { clear, PEEL, peel, show, TIME, WHITE, written } from "./show";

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

const THUMBS = window.matchMedia("(pointer: coarse)").matches; // a touch screen: looking around is calmer

/** His shadow is drawn at half the size on phones: a little softer, and a quarter of the work. */
const SHADOW: [number, number] = window.matchMedia("(pointer: coarse)").matches ? [512, 512] : [1024, 1024];

/**
 * The show's hay, kept quiet: he brushes the near stack that stands half in the road. The bottom bale is nudged aside, the
 * top one rolls off, and one bale slides down from the far row. Each: which bale, seconds after he reaches the hay, how
 * hard it is pushed away from him and up.
 */
const TOPPLE = [
  { bale: 12, late: 0, out: 1.1, up: 0.9 },
  { bale: 11, late: 0, out: 0.8, up: 0.3 },
  { bale: 4, late: 0.35, out: 0.7, up: 0.6 },
];
/** The camera feels it, barely: meters, and seconds. */
const THUMP = { far: 0.02, long: 0.3 };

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
  /** Meet Naji: the camera is close to him, and turns round him. */
  visit?: boolean;
  /** Explore: he stands at the rope in the barn, and we look at Grandma's nativity over his head. */
  looking?: boolean;
  /** Something was pressed: riding on from there. */
  onLooked?: () => void;
  /** What is in the barn, and his ball, for the fastest devices: only fetched once this is on. */
  barn?: boolean;
  onReady: () => void;
  onSettled: () => void;
  /** The camera has reached About. */
  onPeeled: () => void;
  /** Explore, fast devices: something silly happened. The words go across the screen. */
  onFound: (words: string) => void;
};

// Their code is fetched along with them, after Explore is pressed.
const BarnSign = lazy(() => import("./BarnSign"));
const BarnTv = lazy(() => import("./BarnTv"));
const Nativity = lazy(() => import("./Nativity"));
const Ball = lazy(() => import("./Ball"));
const Spill = lazy(() => import("./Spill"));
const Treat = lazy(() => import("./Treat"));

type WorldProps = Props & {
  /** The card is open (or opening): shut, the 3D card stands still behind the page's own. */
  open: boolean;
  name: string;
  from: string;
  loader?: ReactNode;
  onShown: () => void;
};

const sharpest = () => Math.min(2, Math.max(1, window.devicePixelRatio)); // more than 2 can't be seen

export default function World({ calm, made = false, still = false, explore = false, visit = false, looking = false, onLooked, barn = false, open, name, from, loader, onShown, onReady, onSettled, onPeeled, onFound }: WorldProps) {
  const [sharp, setSharp] = useState(() => Math.min(startSharp, sharpest())); // pixels drawn for each one on the page
  return (
    <Canvas
      shadows="percentage"
      dpr={sharp}
      gl={{ alpha: false }} // or the page shows through the soft edges of his hair, as pale specks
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
        <Depth />
        <Ease sharp={sharp} onEase={setSharp} still={still} scene={`${made} ${explore} ${visit} ${barn}`} />
        <Farm calm={calm} made={made} explore={explore} visit={visit} looking={looking} onLooked={onLooked} barn={barn} onReady={onReady} onSettled={onSettled} onPeeled={onPeeled} onFound={onFound} />
      </Suspense>
    </Canvas>
  );
}

/**
 * Phones tell close surfaces apart badly when the camera is made to see from 10 cm to 400 m: the paper
 * flickered against the card under it. From far off nothing is near, so start seeing further out.
 */
function Depth() {
  useFrame(({ camera }) => {
    const cam = camera as PerspectiveCamera;
    const { x, y, z } = cam.position;
    // How far the camera is from everything on the table, a swinging page (19 high) included.
    const away = Math.hypot(Math.max(0, Math.abs(x) - 20), Math.max(0, y - 20), Math.max(0, Math.abs(z + 4) - 15));
    const near = Math.max(0.15, away * 0.6);
    if (Math.abs(near - cam.near) < near * 0.02) return;
    cam.near = near;
    cam.updateProjectionMatrix();
  }, -0.5);
  return null;
}

function Farm({ calm, made = false, explore = false, visit = false, looking = false, onLooked, barn = false, onReady, onSettled, onPeeled, onFound }: Props) {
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
  const press = useRef<Press | null>(null);
  const nose = useMemo<Nose>(() => [], []);
  const orbit = useRef<ComponentRef<typeof OrbitControls>>(null);
  const resetFor = useRef(0); // seconds left of swinging the view back behind him
  const placedFor = useRef(0); // the card shape the settled camera was placed for
  // Explore: how he is going, where he may go, and whether the last frame was riding.
  const riding = useRef<Riding>({ effort: 0, facing: 0, lean: 0, spin: 0, rate: 0 });
  /** An about face under way: which way round, and the heading it ends at. */
  const tight = useRef(false); // turning tightly just now
  const about = useRef<{ way: number; goal: number; done: boolean; stuck: number } | null>(null);
  const farmland = useRef<Farmland | null>(null);
  const bits = useMemo(() => makeBits(), []);
  const treat = useRef<TreatGame | null>(null);
  const broke = useRef<Vector3[]>([]); // where a bale has just broken, and which way it was going
  const hay = useMemo(
    () =>
      makeHay(scene, strong, (at, vx, vz) => {
        if (!strong) return;
        broke.current = [at.clone(), new Vector3(vx, 0, vz)];
        bits.burst("straw", at.x, at.y, at.z, 0.4, 0.4, 70, vx, vz);
      }, (at, vx, vz) => bits.burst("snow", at.x, at.y + 0.28, at.z, 0.42, 0.42, strong ? 34 : 16, vx * 0.7, vz * 0.7)),
    [scene, bits],
  );
  const barrow = useMemo(() => makeBarrow(), []);
  const bushes = useMemo(() => makeBushes(), []);
  const lastT = useRef(0);
  const lastRun = useRef(0);
  const lastPop = useRef(0);
  const ball = useRef<BallGame | null>(null);
  const leaning = useRef(false); // touching something solid
  // Fast devices: his sprint (0 to 1, after a second of straight galloping), and the hop he is in.
  const sprint = useRef(0);
  const jump = useRef<{ t: number; long: number; from: Vector3; to: Vector3; yaw: number; goal: number } | null>(null);
  const stance = useMemo<{ from: Stance; to: Stance }>(() => ({ from: { x: 0, z: 0, yaw: 0 }, to: { x: 0, z: 0, yaw: 0 } }), []);
  const seated = useRef({ x: 1e9, z: 0, base: 0, slope: 0, side: 0, air: 0, tip: 0 });
  const dragging = useRef(false);
  const lookedUp = useRef(false); // with the pad, so the view comes down again once it is let go
  const tipped = useRef(0); // in the barn: how far the view is tipped up, to see the rafters and up into the tower
  /** Touch screens: how far you look away from where the view would be by itself (round, and up), and where it was last. */
  const glance = useRef({ round: 0, up: 0, lastRound: 0, lastUp: 0 });
  const room = useRef({ in: 0, open: 0, clear: 9 }); // how much the view is the barn's own, how far the barn is cut open, and seconds since it was in the way
  const rodeAt = useRef(0); // when he last moved: the view goes on round behind him after that, unless you have dragged it since
  const draggedAt = useRef(-Infinity); // when you last let go of the view, so it doesn't swing back at once
  const probe = useMemo(() => ({ x: 0, z: 0 }), []);
  const rodeLast = useRef(false);
  const aimedLast = useRef(false);
  const flat = useRef<View>({ at: new Vector3(), look: new Vector3(), fov: 34 });
  /** Meet Naji while he still runs: he pulls up, and once you leave he goes on from there, that much later. */
  const pause = useRef({ on: false, effort: 1, meters: 0, strides: 0, late: 0, more: 0 });
  const placed = useRef(false); // he has been stood at the rope
  const glide = useRef<{ k: number; at: Vector3; turn: Quaternion; fov: number; own: Vector3; ownTurn: Quaternion } | null>(null); // from there back to riding
  const hush = useRef(0); // seconds he has stood with you
  const turning = useRef(false); // Meet Naji turns by itself, until you do
  const away = useRef({ far: 6.5, aspect: 0, visit: false }); // how far behind him the camera rides, and the screen that was for
  const want = useMemo<Heading>(() => ({ x: 0, z: 0 }), []);
  const spare = useMemo(() => new Vector3(), []);
  const spareEye = useMemo(() => new Vector3(), []);
  const { camera, size, gl, scene: world, invalidate } = useThree();

  // One clock for everything: the camera, Naji, the doors, the pen and the snow all read show.t.
  // It keeps going past the greeting (the camera holds there) until he stands at the water trough.
  useFrame(({ gl: { domElement: canvas } }, delta) => {
    if (!calm) breeze.value += Math.min(delta, 0.05);
    if (show.state === "waiting" && unfold.u >= 1) show.state = "playing";
    // Riding keeps it going too, for the snow his hooves kick up.
    const running = show.state === "playing" || (show.state === "done" && (show.t < run.stops + 1 + pause.current.late || pause.current.on || explore || visit));
    if (running && !show.manual && !document.hidden) show.t += Math.min(delta, 0.1);
    if (show.state === "playing" && show.t >= TIME.end) {
      show.state = "done";
      onSettled();
    }
    if (show.state === "closed") show.t = 0;
    // About: wall time, like the cover's swing.
    if (peel.on ? peel.u < 1 : peel.u > 0) {
      const dt = calm ? 9 : Math.min(delta, 0.05);
      peel.u = Math.min(1, Math.max(0, peel.u + (peel.on ? dt / PEEL.open : -dt / PEEL.shut)));
      if (peel.u === 1) onPeeled();
    }
    canvas.style.opacity = String(clear(peel.u)); // the page behind the 3D view is white (.scene)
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
      barrow.reset();
      bushes.reset();
      ball.current?.reset();
      treat.current?.reset();
      broke.current = [];
      setTankUp();
      Object.assign(pause.current, { on: false, late: 0, more: 0 });
    }
    hayInShow(t, Math.min(delta, 0.05));
    rodeLast.current = false;
    const now = calm ? run.at(Infinity) : runOn(t, Math.min(delta, 0.05));
    const d = drive.current;
    road.at(now.meters, d.at);
    road.tangent(now.meters, ahead);
    d.yaw = Math.atan2(ahead.x, ahead.z);
    // Pulling up at the end of his last lap, he turns to look right at the iced-over water trough.
    if (trough && !pause.current.on && now.meters > road.length - 6) {
      const look = Math.atan2(trough[0] - d.at.x, trough[2] - d.at.z);
      const off = Math.atan2(Math.sin(look - d.yaw), Math.cos(look - d.yaw));
      d.yaw += off * (1 - now.full);
    }
    seat(d.at.y, Math.min(delta, 0.05));
    d.lean = -road.lean(now.meters) * (pause.current.on ? pause.current.effort : 1);
    d.strides = now.strides;
    d.full = now.full;
    write.value = written(t);
  }, -2);

  /** Where he is on his run. Come to meet him and he pulls up, clear of the hop. Leave, and he gallops on. */
  function runOn(t: number, dt: number) {
    const p = pause.current;
    if (t < lastRun.current) Object.assign(p, { on: false, late: 0, more: 0 });
    lastRun.current = t;
    if (!p.on) {
      const now = run.at(t - p.late);
      now.strides += p.more;
      const ends = now.meters + PULL;
      if (!visit || now.full < 1 || ends + 3 > run.brakes || road.hops.some((at) => ends > at - 3 && now.meters < at + 2)) return now;
      Object.assign(p, { on: true, effort: 1, meters: now.meters, strides: now.strides });
    }
    p.effort = Math.min(1, Math.max(0, p.effort + dt * (visit ? -0.6 : 0.8)));
    // Shorter, slower steps as he stops, the same as when you ride him (steer in Naji.tsx).
    const strides = p.effort > 0 ? (dt / 0.8) * (1 - 0.42 * (1 - p.effort)) : 0;
    p.strides += strides;
    p.meters += run.speed * 0.8 * strides * p.effort;
    if (!visit && p.effort === 1) {
      p.on = false;
      p.late = t - run.when(p.meters);
      p.more = p.strides - run.at(t - p.late).strides;
    }
    return { meters: p.meters, strides: p.strides, full: p.effort };
  }

  /**
   * Sets his feet on the hill. His front and back feet stand on the ground where they are, so he
   * neither floats over a crest nor sinks into a dip, and the bumps are eased out. `y` is where the
   * road (or the ground, riding) has him: anything above the ground is the hop, which tips him.
   */
  function seat(y: number, dt: number, plain = false) {
    const d = drive.current;
    const land = farmland.current;
    const s = seated.current;
    const sin = Math.sin(d.yaw), cos = Math.cos(d.yaw);
    const { x, z } = d.at;
    const h = (along: number, across: number) => (land ? land.height(x + sin * along + cos * across, z + cos * along - sin * across) : NaN);
    const front = h(FEET, 0), back = h(-FEET, 0), left = h(0, 0.3), right = h(0, -0.3), here = h(0, 0);
    const ok = !Number.isNaN(front + back + left + right + here);
    const slope = ok ? (front - back) / (2 * FEET) : 0;
    if (plain) {
      // Slow devices, riding: he just tips with the hill, all in one piece.
      s.slope += (slope - s.slope) * (1 - Math.exp(-dt * 14));
      Object.assign(d.at, { y });
      Object.assign(d, { slope: 0, side: 0, pitch: -Math.atan(s.slope) });
      Object.assign(s, { x, z, base: y, air: 0 });
      return;
    }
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
    d.uneven = strong && ok ? uneven : null;
  }

  const uneven = useCallback((x: number, z: number) => {
    const d = drive.current;
    const gx = d.slope * Math.sin(d.yaw) + d.side * Math.cos(d.yaw);
    const gz = d.slope * Math.cos(d.yaw) - d.side * Math.sin(d.yaw);
    const { air } = seated.current;
    const off = (farmland.current?.height(x, z) ?? NaN) - (d.at.y - air) - gx * (x - d.at.x) - gz * (z - d.at.z);
    return off * Math.min(1, Math.max(0, 1 - air / 0.15)); // in a hop his legs are his own
  }, []);

  /** Fast devices: snow shakes off each tree as it springs up. */
  function shakeSnow() {
    const now = pop.value, before = lastPop.current;
    lastPop.current = now;
    if (!strong || calm || now <= before || now - before > 0.2) return;
    for (const [x, z, r] of scene.solid.trees) {
      const when = 0.12 + 0.38 * Math.min(1, Math.max(0, (x + 17) / 34)) + 0.1; // ORDER.tree in slim.mjs, and a bit
      if (before < when && now >= when) bits.burst("snow", x, 2.2, z, r * 0.7, r * 0.7, 22, 0, -1.5);
    }
  }

  /** Explore: he ran into a tree, and its snow comes down, some of it on him. */
  function treeSnow({ x, z, r, snow }: { x: number; z: number; r: number; snow: number }, vx: number, vz: number) {
    const wide = Math.max(0.45, r * 0.72), foot = farmland.current?.height(x, z) || 0, many = strong ? 1 : 0.5;
    bits.burst("clumps", x, foot + 2.1, z, wide, wide, Math.round(80 * snow * many), vx, vz);
    bits.burst("powder", x, foot + 2.1, z, wide, wide, Math.round(150 * snow * many), vx, vz);
    onHim.value = Math.min(0.4, onHim.value + 0.12 * snow);
    sound.slide(snow);
  }

  /** In the show: he brushes past the hay and a few bales roll off. */
  function hayInShow(t: number, dt: number) {
    const before = lastT.current;
    lastT.current = t;
    if (t < before) hay.reset();
    if (calm || level === 0) return; // on slow devices the stack stays put
    const passed = (late: number) => before < passesHay + late && t >= passesHay + late && t - before <= 0.5; // Skip jumps past it
    for (const { bale, late, out, up } of TOPPLE) {
      if (!passed(late)) continue;
      const { at } = scene.solid.bales[bale];
      road.at(run.at(t).meters, spare);
      const dx = at[0] - spare.x, dz = at[2] - spare.z;
      const far = Math.hypot(dx, dz);
      road.tangent(run.at(t).meters, ahead);
      const vx = (dx / far) * out + ahead.x * 0.6, vz = (dz / far) * out + ahead.z * 0.6;
      hay.knock(bale, vx, up, vz);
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

  const barnSpot = useMemo(() => [...(scene.spots.barn as number[]), scene.spots.barnAisle as number], [scene]);
  const getLand = useCallback(() => farmland.current, []);
  const onBoards = useCallback((x: number, z: number) => (farmland.current?.inBarn(x, z) || farmland.current?.onTrailer(x, z)) ?? false, []); // the barn's floor, or the trailer
  const underRoof = useCallback((x: number, z: number) => farmland.current?.inBarn(x, z) ?? false, []);
  /** How deep in the barn's shade this is: all of it inside, and less and less out past its walls. */
  const shade = useCallback((x: number, z: number) => [0, 0.5, 1.1, 1.9].filter((out) => farmland.current?.inBarn(x, z, out)).length / 4, []);
  const getTreat = useCallback((game: TreatGame | null) => void (treat.current = game), []);
  const getBall = useCallback((game: BallGame | null) => void (ball.current = game), []);

  /** Explore: the sound of a hoof: it crunches in the snow, thuds on the road and knocks on the barn's floor. */
  function stepSound(hard: number) {
    const { at: { x, z }, yaw } = drive.current, land = farmland.current;
    const metal = land?.onTrailer(x, z) || land?.onTrailer(x + Math.sin(yaw) * 0.7, z + Math.cos(yaw) * 0.7);
    sound.step(hard, metal ? "metal" : onBoards(x, z) ? "barn" : offRoad(x, z) < 0.75 ? "road" : "snow");
  }

  function setTankUp() {
    stillIce();
    standTank();
    shutOuthouse();
    farmland.current?.moveTrough();
  }

  /** The tank going over: the boom, then the water and the ice as it lets go of them. */
  function spillTank(dt: number) {
    const land = farmland.current;
    if (land && tank.over) {
      const knock = stepLoose(dt, land, hay);
      if (knock > 0.8) sound.thud(Math.min(1, knock * 0.25));
      land.moveTrough(tank.at, tank.yaw);
    }
    if (!stepTank(dt)) return;
    onFound("Ice bucket challenge: won!");
    if (!strong) return;
    const x = tank.at.x + tank.side * 0.35, { z } = tank.at;
    bits.burst("water", x, 0.4, z, 0.2, 0.6, 130, tank.side * 4.5, 0);
    bits.burst("ice", x, 0.35, z, 0.2, 0.6, 60, tank.side * 3.5, 0);
  }

  /**
   * Fast devices: near the field's low rail and heading for it, he takes the hop by himself. It lines him up
   * with the gap, so he never catches the posts, and carries him well clear on the other side.
   */
  function startJump(land: Farmland) {
    const me = riding.current;
    const { at } = drive.current;
    const [g1, g2] = scene.spots.gapPosts as number[][];
    const over = at.z < g1[2] ? 1 : -1; // which way across the rail
    const near = Math.abs(at.z - g1[2]);
    if (me.effort < 0.12 || near < 0.4 || near > 2 || Math.cos(me.facing) * over < 0.55) return false;
    // Where he would cross, going straight on.
    const cross = at.x + Math.tan(me.facing) * (g1[2] - at.z);
    if (cross < g1[0] - 0.35 || cross > g2[0] + 0.35 || at.x < g1[0] - 1 || at.x > g2[0] + 1) return false;
    const middle = (g1[0] + g2[0]) / 2;
    const x = middle + Math.max(-0.3, Math.min(0.3, cross - middle));
    const to = new Vector3(x + Math.max(-0.4, Math.min(0.4, (x - at.x) * 0.3)), 0, g1[2] + over * 1.9);
    to.y = land.height(to.x, to.z);
    const from = at.clone();
    const goal = me.facing + Math.atan2(Math.sin(Math.atan2(to.x - from.x, to.z - from.z) - me.facing), Math.cos(Math.atan2(to.x - from.x, to.z - from.z) - me.facing));
    jump.current = { t: 0, long: Math.max(0.55, from.distanceTo(to) / Math.max(3.6, me.effort * 4.6)), from, to, yaw: me.facing, goal };
    return true;
  }

  /** One step of the hop. */
  function flyOn(land: Farmland, dt: number) {
    const j = jump.current!;
    const me = riding.current;
    const d = drive.current;
    j.t = Math.min(1, j.t + dt / j.long);
    d.at.lerpVectors(j.from, j.to, j.t);
    // Up in a curve that is highest right over the rail, wherever he took off.
    const rail = (scene.spots.gapPosts as number[][])[0][2];
    const top = Math.min(0.75, Math.max(0.25, (rail - j.from.z) / (j.to.z - j.from.z)));
    const k = j.t < top ? j.t / top : (1 - j.t) / (1 - top);
    me.facing = d.yaw = j.yaw + (j.goal - j.yaw) * smooth(Math.min(1, j.t * 2.5));
    me.effort = Math.max(me.effort, 0.75);
    me.lean *= 1 - Math.min(1, dt * 6);
    seat((land.height(d.at.x, d.at.z) || 0) + 0.78 * k * (2 - k), dt);
    d.lean = me.lean;
    d.strides += (dt / j.long) * 0.75;
    d.full = 1;
    if (j.t < 1) return;
    jump.current = null;
    sound.land(1);
  }

  /** The first bale to break had a treat in it, and he picks it up by walking into it. */
  function lookForTreat(land: Farmland) {
    const [at, way] = broke.current;
    if (at) treat.current?.show(at, way.x, way.z, land);
    broke.current = [];
    const { x, z } = drive.current.at;
    if (!treat.current?.take(x, z)) return;
    sound.treat();
    setTimeout(() => sound.nicker(), 900);
    onFound("You found the hidden treat!");
  }

  /** Explore: steer him with the keys or the pad, on the farm's ground, around the barn walls. */
  function rideOn(eye: Vector3, dt: number) {
    const d = drive.current;
    const me = riding.current;
    if (!farmland.current) farmland.current = makeFarmland(findGround(world), scene);
    const land = farmland.current;
    if (!rodeLast.current) {
      hay.reset();
      barrow.reset();
      bushes.reset();
      Object.assign(me, { effort: 0, facing: d.yaw, lean: 0, spin: 0, rate: 0 });
      about.current = null;
      sprint.current = 0;
      jump.current = null;
      setTankUp();
      rodeLast.current = true;
    }
    if (!looking) placed.current = false;
    else if (!placed.current) {
      placed.current = true;
      const at = inBarnAt(barnSpot, 0.42, ROPE.v);
      d.at.set(at.x, land.height(at.x, at.z) || 0, at.z);
      Object.assign(me, { effort: 0, facing: barnSpot[3], lean: 0, spin: 0, rate: 0 });
      jump.current = about.current = null;
      sprint.current = 0;
    }
    if (strong && (jump.current || startJump(land))) {
      flyOn(land, dt);
      hay.step(dt, land);
      barrow.step(dt, land);
      bushes.step(dt, d.at, me.facing, [], trodOn);
      ball.current?.step(dt, land, hay);
      stepIce(dt);
      spillTank(dt);
      return;
    }
    const facedLast = me.facing;
    // Up, left and right mean the way you see them, and the view swings round behind him as he goes.
    // Down backs him up slowly, still facing the same way. On the thumb pad there is no telling straight down from nearly so: there it turns him round.
    // Down and to a side is an about face: he wheels round that way, then goes on where he came from while it is held.
    // Left or right alone turns him tightly for as long as it is held (a thumb out of doors: he goes on round in a curve). Neither minds a fence: it only pushes him off a little.
    let moved;
    const push = Math.hypot(ride.x, ride.z), low = ride.z > 0.3 * push;
    // In the barn the view can't always swing round behind him, for the walls. When it can't, it is only ever: turn to where
    // you point, the short way, and go. Or he would turn and turn on the spot, waiting for the view to come round.
    const inside = land.inBarn(d.at.x, d.at.z), seen = Math.atan2(eye.x - d.at.x, eye.z - d.at.z) - glance.current.round; // looking around doesn't steer him
    const off = Math.atan2(ride.x, ride.z) + seen - me.facing, short = Math.atan2(Math.sin(off), Math.cos(off)); // from where he faces to where you point
    if (about.current && ride.z <= 0.1 * push) about.current = null;
    const beside = inside && Math.cos(seen - me.facing) > -0.55; // the view is not behind him
    if (beside && !about.current && push > 0.3 && low && (ride.thumb || Math.abs(ride.x) > 0.5 * ride.z)) {
      about.current = { way: Math.sign(short) || 1, goal: me.facing + short, done: Math.abs(short) < 0.5, stuck: 0 };
    } else if (!about.current && push > 0.3 && low && (ride.thumb || Math.abs(ride.x) > 0.5 * ride.z)) {
      // Straight back: he turns to the side with more room.
      const open = ride.x === 0 ? land.roomy(d.at.x, d.at.z) : null;
      const way = -Math.sign(ride.x) || (open && open.x * Math.cos(me.facing) - open.z * Math.sin(me.facing) < 0 ? -1 : 1);
      about.current = { way, goal: me.facing + way * Math.PI, done: false, stuck: 0 };
    }
    const left = about.current ? about.current.goal - me.facing : 0;
    if (about.current && left * about.current.way < 0.05) about.current.done = true;
    const corner = beside && !about.current && push > 0.3 && !low && Math.abs(short) > (tight.current ? 0.35 : 0.9);
    const wheeling = about.current ? !about.current.done : beside ? corner : push > 0.3 && !low && (inside || !ride.thumb) && Math.abs(ride.x) > (tight.current ? 0.65 : 0.85) * push; // a thumb wavers: once turning, he keeps at it
    tight.current = wheeling;
    if (wheeling) me.rate = 0;
    if (!wheeling) me.spin -= me.spin * Math.min(1, dt * 9);
    if (wheeling) {
      want.x = want.z = 0;
      moved = about.current ? wheel(me, about.current.way * 4.4, dt, left) : corner ? wheel(me, Math.sign(short) * 3.6, dt, short) : wheel(me, -ride.x * (inside && ride.thumb ? 1.8 : 2.9), dt); // in the barn a thumb needs time to stop him where you want
    } else if (!about.current && ride.z > 0.2 && low) moved = backUp(me, ride.x, dt);
    else {
      want.x = ride.x * Math.cos(seen) + ride.z * Math.sin(seen);
      want.z = -ride.x * Math.sin(seen) + ride.z * Math.cos(seen);
      if (about.current) {
        want.x = Math.sin(about.current.goal) * push;
        want.z = Math.cos(about.current.goal) * push;
      }
      if (ride.x === 0 && ride.z === 0) want.x = want.z = 0;
      else {
        const goal = land.guide(Object.assign(stance.from, { x: d.at.x, z: d.at.z, yaw: me.facing }), Math.atan2(want.x, want.z));
        want.x = Math.sin(goal) * push;
        want.z = Math.cos(goal) * push;
      }
      moved = steer(me, want, dt, d.slope, inside && ride.thumb ? Math.min(0.55, ride.pace) : ride.pace); // and there is no room to gallop
    }
    let { strides, meters } = moved;
    if (strong) {
      // Galloping straight on, he finds another gear.
      const flat = me.effort > 0.9 && (want.x !== 0 || want.z !== 0) && Math.abs(me.facing - facedLast) < dt * 1.2;
      sprint.current = Math.min(1, Math.max(0, sprint.current + (flat ? dt / 1.4 : -dt * 1.8)));
      meters *= 1 + 0.4 * sprint.current;
      strides *= 1 + 0.15 * sprint.current;
    }
    const wayX = Math.sin(me.facing), wayZ = Math.cos(me.facing);
    let x = d.at.x + wayX * meters;
    let z = d.at.z + wayZ * meters;
    // The barn's aisle is narrower than he is long, and a fence stops his nose: he steps over to where there is room as he turns.
    const room = wheeling ? land.roomy(d.at.x, d.at.z) : null;
    if (room) {
      const far = Math.hypot(room.x, room.z), step = Math.min(far, 1.5 * dt) / (far || 1);
      x = d.at.x + room.x * step;
      z = d.at.z + room.z * step;
    }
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
      const muck = barrow.bump(probe, 0.38, vx, vz, level === 0);
      if (muck === "tipped" || muck === "shoved") {
        sound.thud(muck === "tipped" ? 1 : 0.5);
        me.effort *= muck === "tipped" ? 0.55 : 0.85;
        sprint.current = 0;
      }
      if (muck === "tipped") {
        sound.hay(0.8);
        bits.burst("snow", barrow.at.x, 1, barrow.at.z, 0.45, 0.45, strong ? 40 : 18, vx * 0.6, vz * 0.6);
        if (strong) onFound("Oh, poop!");
      }
      const touched = land.pushOut(probe, 0.34) || ((stack || muck === "solid") && "solid");
      if (!touched) continue;
      solid = true;
      if (!calm && Math.hypot(probe.x - OUTHOUSE.x, probe.z - OUTHOUSE.z) < OUTHOUSE.r + 0.36 && knockOuthouse(probe.x, probe.z, vx, vz)) onFound("“Please flush twice. It’s a long way to Washington.”");
      const tree = calm ? null : knockTree(scene.solid.trees, probe.x, probe.z, vx, vz);
      if (tree) treeSnow(tree, vx, vz);
      if (Math.hypot(probe.x - MARTINS.x, probe.z - MARTINS.z) < MARTINS.r + 0.36) {
        const hard = knockPole(vx, vz);
        if (hard > 0) {
          sound.martins(0.4 + 0.6 * hard);
          hear("birds", MARTINS.x, MARTINS.z, 3);
        }
      }
      if (touched === "trough" && strong && tipTank(d.at.x, vx, vz)) {
        sound.spill(1);
        land.moveTrough(tank.at);
        me.effort *= 0.45;
        sprint.current = 0;
        leaning.current = true; // the tank makes its own noise
      } else if (touched === "trough" && tank.over) {
        const hit = kickTank(x + wayX * along, z + wayZ * along, vx, vz);
        if (hit > 0) {
          sound.thud(Math.min(1, 0.4 + hit * 0.15));
          me.effort *= 0.88; // it is light now
        }
        if (hit > 0 || pace > 2) leaning.current = true;
      } else if (touched === "trough" && strong && bumpIce(vx, vz)) {
        sound.ice(Math.min(1, 0.4 + pace * 0.15));
        const [tx, , tz] = scene.spots.trough as number[];
        bits.burst("ice", tx, 0.56, tz, 0.2, 0.4, Math.round(8 * open.broken.value), vx * 0.4, vz * 0.4); // a few chips, once there are loose bits
      }
      x = probe.x - wayX * along;
      z = probe.z - wayZ * along;
      if (touched !== "trough" || !tank.over) bumped = true;
    }
    // One knock as he runs into something, not a rattle all along the fence.
    if (solid && !leaning.current && pace > 0.8) sound.thud(Math.min(1, pace * 0.22));
    leaning.current = solid;
    if (!calm) passOuthouse(d.at.x, d.at.z, pace);
    stepTrees(dt);
    hay.step(dt, land);
    const thump = barrow.step(dt, land);
    if (thump > 0.15) sound.thud(thump);
    lookForTreat(land);
    ball.current?.step(dt, land, hay);
    stepIce(dt);
    spillTank(dt);
    // Slide along the barn or the farm's edge; head-on, he pulls up.
    const fromX = d.at.x, fromZ = d.at.z;
    // The whole of him stays out of the walls, and turning on the spot counts too.
    Object.assign(stance.from, { x: fromX, z: fromZ, yaw: facedLast });
    Object.assign(stance.to, { x, z, yaw: me.facing });
    if (land.keepOut(stance.from, stance.to)) bumped = true;
    d.at.set(stance.to.x, y, stance.to.z);
    me.facing = stance.to.yaw;
    if (about.current && wheeling) {
      // Up against a wall that way: round the other way instead.
      const turn = about.current;
      turn.stuck = Math.abs(me.facing - facedLast) < Math.abs(me.spin) * dt * 0.3 ? turn.stuck + dt : 0;
      if (turn.stuck > 0.25) Object.assign(turn, { way: -turn.way, goal: turn.goal - turn.way * 2 * Math.PI, stuck: -0.4 });
    }
    if (bumped && Math.abs(meters) > 1e-6) {
      // How much of the step he got: none against a tree, nearly all of it along a rail.
      const got = Math.max(0, ((d.at.x - fromX) * wayX + (d.at.z - fromZ) * wayZ) / meters);
      if (got < 0.75) me.effort -= me.effort * Math.min(1, dt * 7 * (1 - got));
    }
    const here = land.height(d.at.x, d.at.z);
    d.yaw = me.facing;
    seat(Number.isNaN(here) ? d.at.y : here + land.hop(d.at.x, d.at.z), dt, level === 0);
    bushes.step(dt, d.at, me.facing, BODY, trodOn);
    d.lean = me.lean;
    d.strides += strides;
    d.full = Math.min(1, Math.abs(me.effort));
  }

  /** He has stepped on a bush: its snow flies. */
  function trodOn(x: number, z: number, reach: number) {
    const y = farmland.current?.height(x, z) || 0, way = riding.current.facing;
    sound.bush(1);
    bits.burst("snow", x, y + 0.35, z, reach * 0.8, reach * 0.8, strong ? 26 : 12, Math.sin(way) * 0.8, Math.cos(way) * 0.8);
  }

  /** Grandma's nativity, from just behind his ears: down over the rope, coming a little closer as it settles. */
  function overTheRope(cam: PerspectiveCamera, dt: number, aspect: number) {
    const tall = aspect < 0.75, near = calm ? 1 : 1 - Math.exp(-(hush.current += dt) * 1.3), y = drive.current.at.y;
    const from = inBarnAt(barnSpot, ROPE.side, ROPE.back + 0.5 * (1 - near)), to = inBarnAt(barnSpot, 0, ROPE.set);
    cam.position.set(from.x, y + ROPE.high + 0.12 * (1 - near), from.z);
    cam.fov = tall ? 62 : 48;
    cam.updateProjectionMatrix();
    cam.lookAt(spare.set(to.x, y + (tall ? -0.45 : 0.62), to.z));
  }

  /** Explore: the camera rides along behind him; drag to look around him. Meet Naji: it circles him, close by. */
  function follow(cam: PerspectiveCamera, dt: number, aspect: number) {
    const controls = orbit.current;
    const d = drive.current;
    spare.copy(d.at).y += aspect < 0.75 && THUMBS ? 0.45 : 1.1; // an upright phone's buttons are low, so he stands higher
    if (!controls) return;
    if (away.current.aspect !== aspect || away.current.visit !== visit) {
      // An upright phone is narrow, so there he is further off. A pinch or the wheel changes it.
      away.current = { far: (visit ? 4.4 : 6.5) * Math.min(1.5, Math.max(1, 0.75 / aspect)), aspect, visit };
    }
    // In the barn the view comes closer and looks down more. Looking up at the rafters it comes in under them, right behind him.
    const inside = !visit && !!farmland.current?.inBarn(d.at.x, d.at.z, -0.1), r = room.current, soon = calm || !aimedLast.current;
    r.in += ((inside ? 1 : 0) - r.in) * (soon ? 1 : 1 - Math.exp(-dt * 3));
    const under = inside ? Math.min(1, (tipped.current / TIPS) * 2.5) : 0;
    const { far: outside } = away.current, near = Math.min(outside, aspect < 0.75 ? 6.6 : 5.2);
    const wanted = (outside + (near - outside) * r.in) * (1 - under) + 1.5 * under;
    if (!aimedLast.current) {
      aimedLast.current = true;
      turning.current = visit && !calm;
      hush.current = 0;
      glance.current.round = glance.current.up = 0;
      const from = visit ? d.yaw + 0.8 : d.yaw + Math.PI + (glide.current ? 0.85 : 0); // his good side, a little in front of him, or right behind him. From the rope: past the TV
      cam.position.set(d.at.x + Math.sin(from) * wanted * 0.97, d.at.y + 1.1 + wanted * (visit ? 0.12 : 0.25), d.at.z + Math.cos(from) * wanted * 0.97);
      controls.target.copy(spare);
      cam.fov = 45;
      cam.updateProjectionMatrix();
    } else {
      // First back to where the view would be by itself. How far you look away from there is put on again below.
      if (THUMBS && !visit) {
        const g = glance.current, { round, up } = lookFrom(spareEye.subVectors(cam.position, controls.target));
        if (dragging.current) {
          g.round = turnTo(g.lastRound - g.round, round);
          g.up += up - g.lastUp;
          if (riding.current.effort === 0) g.round = g.up = 0; // he stands: the view just stays where you drag it
        }
        orbitTo(cam, controls.target, round - g.round, up - g.up);
      }
      const ease = visit ? 1 : 1 - Math.exp(-dt * 6); // looking at him, he stays in the middle even at a gallop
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
    // The barn and the trees push the camera in close (below). Out of there, it drops back again.
    if (!dragging.current) {
      const now = cam.position.distanceTo(controls.target);
      if (now > 0.1) cam.position.sub(controls.target).multiplyScalar(1 + (wanted / now - 1) * (1 - Math.exp(-dt * (r.in > 0.05 ? 4 : 1.6)))).add(controls.target);
    }
    const usual = Math.atan2(1.1 + outside * 0.25 - (spare.y - d.at.y), outside * 0.97), goal = usual + (0.5 - usual) * r.in; // how high up behind him it starts
    // The button between the pads: back round behind him, at the height and distance it started from.
    if (look.reset) {
      look.reset = false;
      tipped.current = 0;
      away.current.aspect = 0; // forget the pinch
      resetFor.current = calm ? 0.001 : 0.9;
      draggedAt.current = 0;
    }
    if (dragging.current) resetFor.current = 0;
    if (resetFor.current > 0) {
      resetFor.current -= dt;
      const { far, round, up } = lookFrom(spareEye.subVectors(cam.position, controls.target)), k = calm ? 1 : 1 - Math.exp(-dt * 7);
      const off = d.yaw + Math.PI - round;
      const r = round + Math.atan2(Math.sin(off), Math.cos(off)) * k, u = up + (goal - up) * k, f = far + (wanted - far) * k;
      orbitTo(cam, controls.target, r, u, f);
    }
    if (visit) {
      // The arrow keys go round him and up over him. Until you touch anything, it turns slowly by itself.
      if (ride.x !== 0 || ride.z !== 0 || dragging.current) turning.current = false;
      // While he pulls up it stays by his good side, so that he can turn to it. It goes round once he has said hello.
      hush.current = d.full < 0.02 ? hush.current + dt : 0;
      const by = Math.atan2(cam.position.x - controls.target.x, cam.position.z - controls.target.z), off = d.yaw + 0.8 - by;
      const own = hush.current > 7 ? 0.16 : d.full < 0.02 ? 0 : 2 * Math.atan2(Math.sin(off), Math.cos(off));
      circle(cam, controls.target, (turning.current ? own : ride.x * 1.4) * dt, -ride.z * 0.8 * dt);
    }
    // Swing round behind him while he goes forward, unless you are looking around yourself.
    const effort = visit ? 0 : riding.current.effort;
    if (effort > 0.05) rodeAt.current = performance.now();
    const settles = THUMBS && !visit && !dragging.current && draggedAt.current < rodeAt.current;
    if (settles || (effort > 0.05 && (THUMBS || (!dragging.current && performance.now() - draggedAt.current > 1500)))) {
      // On touch screens it does all of it by itself: close behind him all the time, and back to its height.
      if (THUMBS && !calm) {
        const { far, up } = lookFrom(spareEye.subVectors(cam.position, controls.target));
        const u = up + (goal - up) * (1 - Math.exp(-dt * 1.4 * effort)), shrink = Math.cos(u) / Math.cos(up);
        cam.position.set(controls.target.x + spareEye.x * shrink, controls.target.y + Math.sin(u) * far, controls.target.z + spareEye.z * shrink);
      }
      const dx = cam.position.x - controls.target.x, dz = cam.position.z - controls.target.z;
      const off = Math.atan2(-Math.sin(d.yaw), -Math.cos(d.yaw)) - Math.atan2(dx, dz);
      const spin = Math.abs(riding.current.spin), most = THUMBS ? (2 + 0.3 * spin) * dt : Infinity; // never so fast that it makes you dizzy
      const quick = THUMBS ? Math.max(settles ? 1.6 : 0, 2.6 * Math.min(1, effort * 2.5)) : 1.1 * effort;
      const a = Math.max(-most, Math.min(most, Math.atan2(Math.sin(off), Math.cos(off)) * (1 - Math.exp(-dt * (quick + 0.7 * spin)))));
      cam.position.x = controls.target.x + dx * Math.cos(a) + dz * Math.sin(a);
      cam.position.z = controls.target.z - dx * Math.sin(a) + dz * Math.cos(a);
    }
    const own = THUMBS && !visit ? lookAway(cam, controls.target, dt, effort) : null;
    // Keep the camera out of the snow, the barn and the trees.
    const land = farmland.current, low = visit ? 0.25 : 0.6;
    if (land) {
      if (visit && land.inBarn(d.at.x, d.at.z, -0.1)) land.indoors(cam.position);
      else {
        if (under > 0) {
          land.indoors(spareEye.copy(cam.position));
          cam.position.lerp(spareEye, under);
        }
        // Just as far in as it needs to be: whole steps made the picture hop.
        const from = spareEye.copy(cam.position), blocked = (k: number) => {
          cam.position.lerpVectors(from, controls.target, k);
          return (visit && land.inBarn(cam.position.x, cam.position.z, 0.3)) || land.inTree(cam.position.x, cam.position.z);
        };
        let clear = 0;
        while (clear < 0.95 && blocked(clear)) clear += 0.05;
        if (clear > 0) {
          let still = clear - 0.05;
          for (let i = 0; i < 5; i++) {
            const half = (still + clear) / 2;
            if (blocked(half)) still = half;
            else clear = half;
          }
        }
        cam.position.lerpVectors(from, controls.target, clear);
      }
      const ground = land.height(cam.position.x, cam.position.z);
      if (!Number.isNaN(ground) && cam.position.y < ground + low) cam.position.y = ground + low;
    }
    controls.update();
    if (land && !visit) {
      // The barn opens where it is in the way, whether he is in it or behind it.
      const { x, z } = cam.position, between = inside || Array.from({ length: 12 }, (_, i) => i / 12).some((k) => land.inBarn(x + (d.at.x - x) * k, z + (d.at.z - z) * k, 0.4));
      r.clear = between ? 0 : r.clear + dt;
      r.open = Math.min(1, Math.max(0, soon && between ? 1 : r.open + (r.clear < 0.25 ? dt : -dt) / 0.45));
      const w = smoother(r.open), all = Math.hypot(d.at.x - x, d.at.z - z) + 0.5;
      cut(cam.position, d.at, w > 0 ? all + (0.45 + 3 * under - all) * w : undefined);
    } else cut(cam.position, d.at);
    if (THUMBS) {
      const { round, up } = lookFrom(spareEye.subVectors(cam.position, controls.target));
      Object.assign(glance.current, { lastRound: round, lastUp: up });
      if (own) Object.assign(glance.current, { round: turnTo(own.round, round), up: up - own.up }); // a wall may have stopped it sooner
    }
    // Out of the barn, or off he goes: level again.
    if (tipped.current > 0) {
      if (look.z >= 0 && (!land?.inBarn(d.at.x, d.at.z, -0.1) || lookedUp.current || (effort > 0.3 && !dragging.current))) tipped.current = tipped.current < 0.004 ? 0 : tipped.current * Math.exp(-dt * 3);
      if (tipped.current === 0) lookedUp.current = false;
      cam.rotateX(tipped.current);
    }
  }

  /** Touch screens: the second pad looks round him and up for as long as it is held, a drag while he goes for a moment longer. */
  function lookAway(cam: PerspectiveCamera, middle: Vector3, dt: number, effort: number) {
    const g = glance.current, held = look.x !== 0 || look.z !== 0;
    const { round, up } = lookFrom(spareEye.subVectors(cam.position, middle));
    if (held || (!dragging.current && (effort < 0.05 || performance.now() - draggedAt.current > 1200))) {
      const k = calm ? 1 : 1 - Math.exp(-dt * (held ? 7 : 4)), most = 5 * dt; // up is up: the camera sinks, and then the view tips
      const by = (-look.x * LOOK.round - g.round) * k;
      g.round += calm ? by : Math.max(-most, Math.min(most, by));
      g.up += ((look.z > 0 ? look.z * LOOK.down : look.z * LOOK.up) - g.up) * k;
      if (look.z < 0) {
        const { x, z } = drive.current.at, most = farmland.current?.inBarn(x, z, -0.1) ? TIPS : LOOK.tip;
        tipped.current += (-look.z * most - tipped.current) * k;
        lookedUp.current = true;
      }
    }
    const to = Math.min(1.25, Math.max(0.08, up + g.up));
    g.up = to - up;
    orbitTo(cam, middle, round + g.round, to);
    return held ? { round, up } : null;
  }

  // Dragging: once the view is as low as it goes, it tips up from there, but only in the barn.
  useEffect(() => {
    if (!explore) return;
    const canvas = gl.domElement;
    const move = (e: PointerEvent) => {
      const controls = orbit.current, { x, z } = drive.current.at;
      if (!e.isPrimary || !dragging.current || !controls || !farmland.current?.inBarn(x, z, -0.1)) return;
      lookedUp.current = false;
      if (tipped.current > 0 || (e.movementY < 0 && controls.getPolarAngle() > 1.33)) tipped.current = Math.min(TIPS, Math.max(0, tipped.current - (e.movementY * 3) / canvas.clientHeight));
    };
    canvas.addEventListener("pointermove", move);
    return () => canvas.removeEventListener("pointermove", move);
  }, [explore, gl]);

  // Meet Naji: sideways scrolling goes round him: two fingers on a trackpad, or the middle button and the little red
  // stick on a ThinkPad. Up and down still comes closer (OrbitControls does that).
  useEffect(() => {
    if (!visit) return;
    const canvas = gl.domElement;
    const roll = (e: WheelEvent) => {
      turning.current = false;
      const o = orbit.current;
      if (!o || e.ctrlKey || Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      circle(o.object, o.target, e.deltaX * 0.006 * (e.deltaMode ? 16 : 1), 0);
    };
    canvas.parentElement!.addEventListener("wheel", roll, { capture: true, passive: false });
    return () => canvas.parentElement?.removeEventListener("wheel", roll, { capture: true });
  }, [visit, gl]);

  // What Naji needs to know: that you have come to look at him, where his nose can go, and what happens to the snow he shakes off.
  useEffect(() => {
    mood.visit = visit;
    const { x, z } = inBarnAt(barnSpot, 0, ROPE.set);
    mood.gaze = looking ? new Vector3(x, 0.7, z) : null;
    mood.room = (x, z) => {
      const land = farmland.current;
      return !!land && land.allowed(x, z) && !land.inBarn(x, z, 0.5) && !land.pushOut({ x, z }, 0.3);
    };
    mood.shook = ({ x, y, z }, hard) => {
      const yaw = drive.current.yaw;
      for (const way of [-1, 1]) bits.burst("flakes", x, y - 0.05, z, 0.16, 0.16, Math.round(70 * hard), way * Math.cos(yaw) * 3, -way * Math.sin(yaw) * 3);
      onHim.value *= 0.45;
    };
  }, [visit, looking, bits, barnSpot]);

  // The camera, from the clock. Once settled it holds, and the drag controls take over.
  useFrame((_, delta) => {
    const cam = camera as PerspectiveCamera;
    const aspect = size.width / Math.max(1, size.height);
    const controls = orbit.current;
    if (explore || visit) {
      const dt = Math.min(delta, 0.05);
      if (looking && placed.current) {
        if (ride.x === 0 && ride.z === 0 && look.x === 0 && look.z === 0 && !look.reset && !dragging.current) {
          if (!glide.current) hush.current = 0;
          overTheRope(cam, dt, aspect);
          cut(cam.position, drive.current.at);
          room.current.open = 0;
          glide.current = { k: 0, at: cam.position.clone(), turn: cam.quaternion.clone(), fov: cam.fov, own: new Vector3(), ownTurn: new Quaternion() };
          aimedLast.current = false;
          return;
        }
        onLooked?.();
      }
      const g = glide.current;
      // The view backs off to where it rides, by its own reckoning, and what you see comes along gently.
      if (g && g.k > 0) {
        cam.position.copy(g.own);
        cam.quaternion.copy(g.ownTurn);
      }
      follow(cam, dt, aspect);
      if (g) {
        g.k = calm || !explore ? 1 : Math.min(1, g.k + dt / 0.9);
        g.own.copy(cam.position);
        g.ownTurn.copy(cam.quaternion);
        const w = smoother(g.k);
        cam.position.lerpVectors(g.at, g.own, w);
        cam.quaternion.slerpQuaternions(g.turn, g.ownTurn, w);
        cam.fov = g.fov + (45 - g.fov) * w;
        cam.updateProjectionMatrix();
        if (g.k === 1) glide.current = null;
      }
      placedFor.current = 0; // back to the card: the greeting view is placed again
      return;
    }
    aimedLast.current = false;
    glide.current = null;
    cut(cam.position, drive.current.at);
    room.current.open = 0;
    if (peel.u >= WHITE) {
      // About: it cuts to the whole card, seen at an angle, while everything is white. As the board turns over, it pans,
      // tilts and zooms in on the page beside it, so that a phone can show the words big enough.
      const page = aboutView(size.width, size.height, view.current), whole = growView(aspect, flat.current);
      const w = smoother((peel.u - 0.38) / 0.62);
      whole.look.sub(whole.at).multiplyScalar((Y.outer - whole.at.y) / whole.look.y).add(whole.at); // where it looks at the card
      cam.position.lerpVectors(whole.at, view.current.at, w);
      cam.fov = whole.fov + (view.current.fov - whole.fov) * w;
      cam.updateProjectionMatrix();
      cam.lookAt(spare.lerpVectors(whole.look, view.current.look, w));
      if (peel.u === 1) placeAbout(cam, size.width, size.height, spare, page);
      placedFor.current = 0;
      return;
    }
    if (peel.on && peel.u > 0) return; // still where it was, going white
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
    const hit = show.t - passesHay;
    if (level > 0 && !calm && hit > 0 && hit < THUMP.long) cam.position.y += THUMP.far * Math.sin(hit * 40) * (1 - hit / THUMP.long) ** 2;
    cam.fov = view.current.fov;
    cam.updateProjectionMatrix();
    cam.lookAt(view.current.look);
  }, -1);

  const passesHay = run.when(scene.landmarks["hay corner"].meters + 1);

  // Ready once everything has loaded and its shaders are built, so the first frames don't stall.
  useEffect(() => {
    gl.compile(world, camera);
    farmland.current ??= makeFarmland(findGround(world), scene); // now, so it never stalls the show
    if (import.meta.env.DEV) Object.assign(window, { cardScene: world, cardCamera: camera, cardDirector: director, cardRoad: road, cardRun: run, cardData: scene, cardDrive: drive.current, cardLand: () => farmland.current, cardUnfold: unfold, cardHay: hay, cardBarrow: barrow, cardPeel: peel, cardBits: bits, cardPasses: passesHay, cardRide: ride, cardLook: look, cardRiding: riding.current, cardBall: () => ball.current, cardTreat: () => treat.current, cardTank: tank, cardDust: onHim, cardIce: { open, bumpIce, tipTank }, cardJump: () => jump.current, cardSprint: () => sprint.current }); // for tests
    onReady();
  }, [gl, world, camera, onReady, director, road, run, scene, hay, barrow, bits, passesHay]);

  // The farm grows up out of the card as the clock starts, like a pop-up card opening.
  const grower = useRef<Group>(null);
  const land = useRef<Group>(null);
  const extra = useRef<Group>(null); // what is fetched late or flies about: away with the farm, and back once the barn stands round it
  useFrame(() => {
    const g = grower.current;
    if (!g) return;
    // Naji waits inside the barn, so he comes up with it. The farm's own parts fold in pop.ts.
    pop.value = Math.min(1, show.t / TIME.grow);
    shakeSnow();
    g.visible = (show.state === "playing" || show.state === "done") && peel.u < WHITE; // About leaves the board bare
    if (land.current) land.current.visible = g.visible;
    if (extra.current) extra.current.visible = g.visible && barnUp() >= 1;
    g.scale.y = Math.max(0.001, barnUp());
  }, -0.5);

  const done = show.state === "done";
  return (
    <>
      <group ref={land} visible={false}>
        <Land file={urls.farm} trees={scene.solid.trees} bales={scene.solid.bales} road={scene.road.points} barn={barnSpot} light={scene.barnLight} near={explore || visit} at={drive} />
        <Barn scene={scene} />
      </group>
      <group ref={grower} position-y={Y.inner} visible={false}>
        <group position-y={-Y.inner}>
          <Words file={urls.words} shadeFile={urls.shade} write={write} />
          <Naji drive={drive} calm={calm} file={urls.naji} feet={feet} nose={nose} />
          {level > 0 && !calm && <Vapors nose={nose} ground={drive} inside={underRoof} />}
          <Kicks feet={feet} ground={drive} onStep={explore || visit ? stepSound : undefined} press={press} inside={onBoards} />
        </group>
      </group>
      <group ref={extra} visible={false}>
        {strong && <primitive object={hay.mesh} />}
        <Barrow barrow={barrow} land={getLand} />
        {scene.trailer && <Trailer spot={scene.trailer} land={getLand} him={drive} />}
        <Outhouse />
        <Martins land={getLand} drive={drive} calm={calm} />
        {strong && <IceSheet file={urls.farm} />}
        {scene.icicles && <Icicles list={scene.icicles} land={getLand} bits={bits} drive={drive} nose={nose} free={explore} />}
        {level > 0 && <Prints land={getLand} pressRef={press} />}
        {strong && <HoofShades feet={feet} land={getLand} />}
        {strong && <Friend drive={drive} riding={explore} calm={calm} onFound={onFound} />}
        {strong && <Hens land={getLand} drive={drive} calm={calm} free={explore || visit} />}
        {barn &&
          [
            <BarnSign key="sign" scene={scene} />,
            <BarnTv key="tv" scene={scene} calm={calm} onPlaced={standsIn} />,
            <Nativity key="nativity" scene={scene} onPlaced={standsIn} />,
            <Ball key="ball" scene={scene} onGame={getBall} />,
            <Spill key="spill" land={getLand} />,
            <Treat key="treat" onGame={getTreat} />,
          ].map((thing) => (
            <Quiet key={thing.key}>
              <Suspense fallback={null}>{thing}</Suspense>
            </Quiet>
          ))}
        <FlyingBits bits={bits} height={() => farmland.current?.height} />
      </group>
      <Sky table={TABLE} out={explore || visit} land={getLand} him={drive} />
      <Light at={drive} inside={underRoof} shade={shade} bits={bits} />
      <Snow calm={calm} barn={barnSpot} />
      <OrbitControls
        ref={orbit}
        onStart={() => void (dragging.current = true)}
        onEnd={() => {
          dragging.current = false;
          draggedAt.current = performance.now();
          const o = orbit.current;
          if ((explore || visit) && o && room.current.in < 0.1) away.current.far = o.object.position.distanceTo(o.target);
        }}
        rotateSpeed={explore && THUMBS ? 0.5 : 1}
        enabled={(done || explore || visit) && !made}
        enablePan={false}
        enableDamping={false}
        // Riding: close behind him, all the way round. The greeting: a little drag either way.
        minDistance={visit ? 1.9 : explore ? 2.5 : 6}
        maxDistance={visit ? 10 : explore ? 13 : 18}
        minPolarAngle={explore || visit ? 0.25 : 0.05}
        maxPolarAngle={visit ? 1.6 : explore ? 1.4 : 0.95}
        minAzimuthAngle={explore || visit ? -Infinity : -0.7}
        maxAzimuthAngle={explore || visit ? Infinity : 0.7}
      />
    </>
  );
}

/** The farm, with Blender's light painted in: shown as is, no live lighting. */
/** Meters round Naji that can catch his shadow. */
const SHADE = 6;

/** The ground's points again, but only the triangles near him are drawn: that is all his shadow can land on. */
function nearGround(ground: Mesh) {
  const whole = ground.geometry;
  const all = whole.getIndex()!;
  const near = new BufferGeometry();
  for (const [name, a] of Object.entries(whole.attributes)) near.setAttribute(name, a);
  const index = new BufferAttribute(new Uint32Array(all.count), 1);
  near.setIndex(index);
  near.boundingSphere = whole.boundingSphere;
  ground.updateWorldMatrix(true, false);
  // Each triangle's reach: flat stretches are a few big ones.
  const boxes = new Float32Array((all.count / 3) * 4);
  const point = new Vector3();
  const points = whole.getAttribute("position");
  for (let i = 0; i < all.count; i++) {
    point.fromBufferAttribute(points, all.getX(i)).applyMatrix4(ground.matrixWorld);
    const b = Math.floor(i / 3) * 4;
    const first = i % 3 === 0;
    boxes[b] = first ? point.x : Math.min(boxes[b], point.x);
    boxes[b + 1] = first ? point.x : Math.max(boxes[b + 1], point.x);
    boxes[b + 2] = first ? point.z : Math.min(boxes[b + 2], point.z);
    boxes[b + 3] = first ? point.z : Math.max(boxes[b + 3], point.z);
  }
  const last = { x: Infinity, z: Infinity };
  return {
    near,
    /** Picks the triangles again once he has moved a meter. */
    follow({ x, z }: Vector3) {
      if (Math.hypot(x - last.x, z - last.z) < 1) return;
      Object.assign(last, { x, z });
      let n = 0;
      for (let t = 0; t < boxes.length / 4; t++) {
        const b = t * 4;
        if (boxes[b] > x + SHADE || boxes[b + 1] < x - SHADE || boxes[b + 2] > z + SHADE || boxes[b + 3] < z - SHADE) continue;
        for (let k = 0; k < 3; k++) index.array[n++] = all.getX(t * 3 + k);
      }
      near.setDrawRange(0, n);
      index.needsUpdate = true;
    },
  };
}

function Land({ file, trees, bales, road, barn, light, near, at }: { file: string; trees: number[][]; bales: Bale[]; road: number[][]; barn: number[]; light: SceneData["barnLight"]; near: boolean; at: { current: Drive } }) {
  const shade = useRef<ReturnType<typeof nearGround> | null>(null);
  const { scene } = useGLTF(file);
  const catcher = useMemo(() => popUp(new ShadowMaterial({ color: new Color("#26324a"), opacity: 0.3, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -16, clippingPlanes: EDGES }), "ground"), []);
  useFrame(() => {
    shade.current?.follow(at.current.at);
    // Up high his long shadow would run across the words as he passes: keep only a trace of it.
    catcher.opacity = near ? 0.3 : 0.3 - 0.22 * smooth((show.t - TIME.rise) / (TIME.over - TIME.rise));
  });
  useLayoutEffect(() => {
    let ground: Mesh | undefined;
    const farm: Mesh[] = [], added: (Mesh | null)[] = [];
    scene.traverse((part) => {
      const mesh = part as Mesh;
      if (mesh.userData.near) shade.current = mesh.userData.near as ReturnType<typeof nearGround>;
      if (!mesh.isMesh || mesh.userData.painted) return;
      const old = mesh.material as MeshBasicMaterial;
      const kind = /ground/i.test(mesh.name) ? "ground" : /snow_?field/i.test(mesh.name) ? "field" : /hay/i.test(mesh.name) ? "hay" : /\bice\b|_ice/i.test(mesh.name) ? "ice" : "tagged";
      if (kind === "hay") restack(mesh, bales);
      mesh.material = popUp(new MeshBasicMaterial({
        map: kind === "hay" ? strawPicture() : (old.map ?? null),
        side: kind === "hay" ? DoubleSide : FrontSide,
        vertexColors: Boolean(mesh.geometry.getAttribute("color")),
        toneMapped: false,
        fog: false,
        clippingPlanes: EDGES,
      }), kind);
      if (kind === "tagged") farm.push(mesh);
      if (kind === "ice") added.push(makeJug(mesh));
      if (kind === "ground" || kind === "field") upClose(mesh.material, kind, road, barn, light);
      // The card lies on a table: the snow stops at the board's edge.
      if (kind === "field") evenOut(mesh);
      // The shader moves the points, so the box three.js worked out from the file is no use.
      if (kind === "hay" || kind === "ice") mesh.frustumCulled = false;
      mesh.userData.painted = true;
      if (/ground/i.test(mesh.name)) ground = mesh;
    });
    if (level > 0) added.push(...farm.map((mesh) => plantFirs(mesh, trees)), ...farm.map((mesh) => growLeaves(mesh, trees)));
    for (const mesh of added) if (mesh) scene.add(mesh);
    // Naji's shadow lands on a see-through copy of the ground.
    if (ground && !ground.userData.catcher) {
      const copy = ground.clone();
      shade.current = nearGround(ground);
      copy.geometry = shade.current.near;
      copy.material = catcher;
      copy.receiveShadow = true;
      copy.renderOrder = 1;
      copy.userData = { painted: true, catcher: true };
      ground.userData.catcher = copy;
      ground.userData.near = shade.current;
      ground.parent?.add(copy);
    }
  }, [scene, catcher, road, trees, bales, barn, light]);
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

/** Tells the page where About's page of words is on the screen, for the words on it (.about). */
function placeAbout(cam: PerspectiveCamera, width: number, height: number, spare: Vector3, page: Sheet) {
  cam.updateMatrixWorld();
  const px = (x: number, z: number) => {
    spare.set(x, Y.outer, z).project(cam);
    return [((spare.x + 1) / 2) * width, ((1 - spare.y) / 2) * height];
  };
  const [x0, y0] = px(page.x - page.w / 2 + EDGE, page.z - page.h / 2 + EDGE);
  const [x1, y1] = px(page.x + page.w / 2 - EDGE, page.z + page.h / 2 - EDGE);
  const style = document.documentElement.style;
  for (const [name, value] of [["x", x0], ["y", y0], ["w", x1 - x0], ["h", y1 - y0]] as const) style.setProperty(`--about-${name}`, `${value.toFixed(1)}px`);
}

/** "Merry Christmas / from Chris, Becky, Naji and the cats", written in as the pen moves (write: 0 to 2). */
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
      .replace("void main() {", "void main() {\n  if (uWrite <= 0.0 || step(0.5, vWrite.y) + vWrite.x > uWrite) discard;");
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

/** Meters he takes to pull up when you come to meet him, and a bit. */
const PULL = 4.2;

/** The nativity's middle along the barn's aisle, how far across he stands to look at it, and where the camera is behind his ears. */
const ROPE = { u: 1.4, v: 0.42, set: -2.5, back: 0.5, side: 0.08, high: 2.75 };

/** A place in the barn: along the aisle toward the doorway from the nativity's middle, and across it. */
function inBarnAt([bx, , bz, turn]: number[], along: number, across: number) {
  const u = ROPE.u + along;
  return { x: bx + u * Math.cos(turn) - across * Math.sin(turn), z: bz - u * Math.sin(turn) - across * Math.cos(turn) };
}

/** How far up the view tips in the barn: nearly straight up. */
const TIPS = 1.15;

/** The second pad pushed all the way: how far the view goes round him, down on him from above, lower, and tipped up out of doors. */
const LOOK = { round: 2.9, down: 0.75, up: 0.3, tip: 0.3 };

/** `angle`, taken as how far it is from `from`, the short way. */
const turnTo = (from: number, angle: number) => Math.atan2(Math.sin(angle - from), Math.cos(angle - from));

/** Puts the camera round `middle`: which way from it, how high up, and how far off (or as far as it is). */
function orbitTo(cam: PerspectiveCamera, middle: Vector3, round: number, up: number, far = cam.position.distanceTo(middle)) {
  cam.position.set(Math.sin(round) * Math.cos(up), Math.sin(up), Math.cos(round) * Math.cos(up)).multiplyScalar(far).add(middle);
}

/** The light on Naji: with the card on its table, and out on the farm in the afternoon. */
const NOON = { sun: new Color("#fff3e2"), sky: new Color("#e4eefa"), snow: new Color("#b9b2a6") };
const LATE = { sun: new Color("#ffe2b5"), sky: new Color("#cfe0f0"), snow: new Color("#c6ccd6") };
/** And in the barn, where nothing is lit: what comes in at the doorway, and back off the red walls. */
const BARN = { sun: new Color("#f0e2d0"), sky: new Color("#d6d6d8"), snow: new Color("#8f6a55") };

/** Sunlight for Naji alone, from where Blender's sun is, with a tight shadow that follows him. */
function Light({ at, inside, shade, bits }: { at: { current: Drive }; bits: Bits; inside: (x: number, z: number) => boolean; shade: (x: number, z: number) => number }) {
  const sun = useRef<DirectionalLight>(null), sky = useRef<HemisphereLight>(null);
  const aim = useMemo(() => new Object3D(), []);
  const odd = useRef(false), deep = useRef(0);
  useFrame((_, delta) => {
    const light = sun.current;
    if (!light || !sky.current) return;
    // Out on the farm it is late afternoon: deeper sun, bluer sky, and more light back up off the snow.
    const { x, z } = at.current.at;
    const dim = (deep.current += (shade(x, z) - deep.current) * Math.min(1, delta * 4));
    light.color.copy(NOON.sun).lerp(LATE.sun, air.value).lerp(BARN.sun, dim);
    light.intensity = 2.6 + 0.3 * air.value - 1.3 * dim;
    sky.current.intensity = 1.5 + 0.35 * air.value - 0.35 * dim;
    sky.current.color.copy(NOON.sky).lerp(LATE.sky, air.value).lerp(BARN.sky, dim);
    sky.current.groundColor.copy(NOON.snow).lerp(LATE.snow, air.value).lerp(BARN.snow, dim);
    glow.uOut.value += ((inside(x, z) ? 0 : 1) - glow.uOut.value) * Math.min(1, delta * 5);
    glow.uTime.value += Math.min(0.1, delta);
    // Snow gathers on his back in a minute or so, and is gone a few strides into a gallop.
    const { full } = at.current, out = !inside(x, z);
    if (show.state === "opening" || show.state === "closed") onHim.value = 0;
    else if (full > 0.85) {
      onHim.value *= 1 - Math.min(1, delta * 0.9);
      // It rolls off his back and his blanket in clumps, behind him as he goes.
      if (level > 0 && onHim.value > 0.08 && Math.random() < delta * (strong ? 22 : 10)) {
        const { y } = at.current.at, yaw = at.current.yaw, long = 0.5 - Math.random() * 1.1;
        bits.burst("dust", x + Math.sin(yaw) * long, y + 1.35, z + Math.cos(yaw) * long, 0.24, 0.24, 3, Math.sin(yaw) * 4, Math.cos(yaw) * 4);
      }
    }
    else if (out) onHim.value += (0.4 - onHim.value) * (1 - Math.exp(-Math.min(0.1, delta) / 38));
    glow.uIce.value = strong && open.broken.value < 1 && tank.spilt.value < 0.5 ? air.value * smooth((3.4 - Math.hypot(x - tank.at.x, z - tank.at.z)) / 1.4) : 0;
    glow.uTank.value.copy(tank.at).y += 0.57;
    // Slow frames: his shadow is drawn every second one.
    const { shadow } = light;
    shadow.autoUpdate = eased.cut < 2;
    if (!shadow.autoUpdate) shadow.needsUpdate = odd.current = !odd.current;
    aim.position.copy(at.current.at);
    aim.updateMatrixWorld();
    light.target = aim;
    light.position.copy(at.current.at).addScaledVector(SUN, 12);
  });
  return (
    <>
      <directionalLight ref={sun} castShadow shadow-mapSize={SHADOW} shadow-normalBias={0.03}>
        <orthographicCamera attach="shadow-camera" args={[-2.6, 2.6, 2.6, -2.6, 2, 26]} />
      </directionalLight>
      <hemisphereLight ref={sky} />
    </>
  );
}

/** Where the camera is from him: how far, which way round, and how high up, in radians. */
const lookFrom = (from: Vector3) => {
  const far = from.length();
  return { far, round: Math.atan2(from.x, from.z), up: Math.asin(from.y / far) };
};

/** Draws less sharp, and leaves small things out, when a device can't keep up (steady.ts). `scene`: a new one takes a moment, which doesn't count. */
function Ease({ sharp, onEase, still, scene }: { sharp: number; onEase: (sharp: number) => void; still: boolean; scene: string }) {
  const steady = useRef<ReturnType<typeof makeSteady>>(null);
  const { width, height } = useThree((state) => state.size);
  useEffect(() => {
    steady.current ??= makeSteady({ sharp, most: sharpest(), cuts: 2 });
    if (import.meta.env.DEV) Object.assign(window, { cardSteady: steady.current, cardEased: eased }); // for tests
  }, [sharp]);
  // A new scene, or the phone turned round.
  useEffect(() => {
    steady.current?.limit(sharpest());
    steady.current?.pause();
  }, [scene, width, height]);
  useEffect(() => {
    const back = () => steady.current?.pause();
    document.addEventListener("visibilitychange", back);
    return () => document.removeEventListener("visibilitychange", back);
  }, []);
  useFrame((state, delta) => {
    const s = steady.current;
    if (!s || still || show.state === "closed" || show.state === "opening") return; // it only draws when asked, or it is still loading
    if (!s.frame(delta)) return;
    eased.cut = s.now.cut;
    if (s.now.sharp === state.viewport.dpr) return;
    state.setDpr(s.now.sharp); // at once, before this frame is drawn, so nothing flashes
    onEase(s.now.sharp);
  }, -1);
  return null;
}

/** Snow falling over the farm's board, like a snow globe: none over the table. */
function Snow({ calm, barn, count = 1800 }: { calm: boolean; barn: number[]; count?: number }) {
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
        uniforms: { uTime: { value: 0 }, uBarn: { value: new Vector4(barn[0], barn[2], Math.cos(barn[3]), Math.sin(barn[3])) }, uCenter: { value: new Vector3((INNER.x0 + INNER.x1) / 2, Y.inner + 6.2, (INNER.z0 + INNER.z1) / 2) }, uBox: { value: new Vector3(INNER.x1 - INNER.x0, 12, INNER.z1 - INNER.z0) }, uScale: { value: 400 } },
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

/** Takes the camera round a spot, and up over it or down beside it, at the distance it is. */
function circle(cam: Object3D, middle: Vector3, round: number, up: number) {
  if (round === 0 && up === 0) return;
  const x = cam.position.x - middle.x, y = cam.position.y - middle.y, z = cam.position.z - middle.z, far = Math.hypot(x, y, z);
  const a = Math.atan2(x, z) + round, b = Math.min(1.25, Math.max(-0.02, Math.asin(y / far) + up));
  cam.position.set(middle.x + Math.sin(a) * Math.cos(b) * far, middle.y + Math.sin(b) * far, middle.z + Math.cos(a) * Math.cos(b) * far);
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
