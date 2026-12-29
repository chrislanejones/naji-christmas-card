// The farm that grows out of the card: who does what, and when. It makes the parts, hands them to each other, and calls them
// in order each frame. What each one does is in its own file. docs/architecture.md has the map.
//
//   -3    the clock (clock.ts)
//   -2    Naji: on his run (showRun.ts), or as you ride him (riding.ts). Then the pen
//   -1    the camera (rideCamera.ts, cardCamera.ts)
//   -0.5  the farm growing up out of the card
import { OrbitControls } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef } from "react";
import { Vector3, type Group, type PerspectiveCamera } from "three";
import { Barn } from "../Barn";
import { Barrow } from "../Barrow";
import { FlyingBits, makeBits } from "../Bits";
import { Y } from "../card";
import { device, handheld } from "../device";
import { makeDirector } from "../director";
import { Friend } from "../Friend";
import { Hens } from "../Hens";
import { HoofShades } from "../HoofShades";
import { IceSheet } from "../IceSheet";
import { Icicles } from "../Icicles";
import { Kicks } from "../Kicks";
import { Martins } from "../Martins";
import { mood } from "../mood";
import { Naji, type Drive } from "../Naji";
import { Outhouse } from "../Outhouse";
import { barnUp, pop } from "../pop";
import { Prints, type Press } from "../Prints";
import { level, strong } from "../quality";
import { Quiet } from "../Quiet";
import { makeRoad, makeRun } from "../scene";
import { clear, peel, show, TIME, WHITE, written } from "../show";
import { Sky } from "../Sky";
import { breeze } from "../strands";
import { Trailer } from "../Trailer";
import { Vapors, type Nose } from "../Vapors";
import { makeCardCamera } from "./cardCamera";
import { tick } from "./clock";
import { makeEffects } from "./effects";
import { useFarmFiles } from "./files";
import { makeGround } from "./ground";
import { Land } from "./Land";
import { Light } from "./Light";
import { inBarnAt, ROPE } from "./places";
import { makeRideCamera, type Controls } from "./rideCamera";
import { makeRider } from "./riding";
import { makeSeat } from "./seat";
import { makeShowRun } from "./showRun";
import { Snow } from "./Snow";
import { exposeForTests } from "./forTests";
import { Words } from "./Words";
import { makeYard } from "./yard";

// Their code is fetched along with them, after Explore is pressed.
const BarnSign = lazy(() => import("../BarnSign"));
const BarnTv = lazy(() => import("../BarnTv"));
const Nativity = lazy(() => import("../Nativity"));
const Ball = lazy(() => import("../Ball"));
const Spill = lazy(() => import("../Spill"));
const Treat = lazy(() => import("../Treat"));

/** The most time one frame may take, in seconds: after a hitch everything goes on from where it was, and nobody jumps. */
const STEP = 0.05;

export type FarmProps = {
  calm: boolean;
  /** About is open (or opening): the picture can't be dragged. */
  made: boolean;
  /** Riding Naji around the farm with the keys or the thumb pad. */
  explore: boolean;
  /** Meet Naji: the camera is close to him, and turns round him. */
  visit: boolean;
  /** Explore: he stands at the rope in the barn, and we look at Grandma's nativity over his head. */
  looking: boolean;
  /** Something was pressed: riding on from there. */
  onLooked?: () => void;
  /** He has stopped before the TV in the barn. */
  onTv?: () => void;
  /** What is in the barn, and his ball: only fetched once this is on. */
  barn: boolean;
  /** The table's color, all round the card. */
  table: string;
  onReady: () => void;
  onCue: (moment: "invite" | "cats") => void;
  onSettled: () => void;
  /** The camera has reached About. */
  onPeeled: () => void;
  /** Explore, fast devices: something silly happened. The words go across the screen. */
  onFound: (words: string) => void;
  /** It couldn't be fetched, so there is nothing in the barn to go and see. */
  onNoNativity: () => void;
};

export function Farm({ calm, made, explore, visit, looking, onLooked, onTv, barn, table, onReady, onCue, onSettled, onPeeled, onFound, onNoNativity }: FarmProps) {
  const { urls, scene } = useFarmFiles();
  const { camera, size, gl, scene: world, invalidate } = useThree();
  const orbit = useRef<Controls>(null);

  // Naji, and what his parts tell each other. Written every frame and read by whoever draws or follows him: no React updates.
  const him = useMemo<{ current: Drive }>(() => ({ current: { at: new Vector3(), yaw: 0, pitch: 0, slope: 0, side: 0, lean: 0, strides: 0, full: 0 } }), []);
  const feet = useMemo<Vector3[]>(() => [], []);
  const nose = useMemo<Nose>(() => [], []);
  const press = useRef<Press | null>(null);
  const write = useMemo(() => ({ value: 0 }), []); // the pen: 0 to 2, a line each

  const spot = useMemo(() => {
    const [x, , z] = scene.spots.barn as number[];
    return { x, z, turn: scene.spots.barnAisle as number };
  }, [scene]);
  const bits = useMemo(() => makeBits(), []);
  const ground = useMemo(() => makeGround(world, scene), [world, scene]);
  const parts = useMemo(() => {
    const road = makeRoad(scene), run = makeRun(scene, road), director = makeDirector(scene, road, run);
    const drive = him.current, seat = makeSeat(drive, ground), effects = makeEffects({ bits, ground, him: drive, scene });
    const yard = makeYard({ scene, bits, ground, him: drive, onFound });
    const showRun = makeShowRun({ scene, road, run, him: drive, seat, ground, yard });
    const rider = makeRider({ scene, him: drive, ground, yard, seat, effects, bits, barn: spot, onFound });
    const rideCamera = makeRideCamera({ him: drive, me: rider.me, ground, barn: spot, atRope: rider.atRope });
    const cardCamera = makeCardCamera(director, showRun.passesHay);
    return { road, run, director, effects, yard, showRun, rider, rideCamera, cardCamera };
  }, [scene, him, ground, bits, spot, onFound]);
  const { effects, yard, showRun, rider, rideCamera, cardCamera } = parts;
  const down = explore || visit; // with him, away from the card

  useFrame(({ gl: { domElement: canvas } }, delta) => {
    if (!calm) breeze.value += Math.min(delta, STEP);
    // Riding keeps the clock going too, for the snow his hooves kick up.
    const { cue, settled, peeled } = tick(delta, { calm, needed: down || showRun.busy(show.t), plain: handheld(size.width, size.height) });
    if (cue) onCue(cue);
    if (settled) onSettled();
    if (peeled) onPeeled();
    canvas.style.opacity = String(clear(peel.u)); // the page behind the 3D view is white (.scene)
  }, -3);

  useFrame(({ camera: eye }, delta) => {
    const dt = Math.min(delta, STEP);
    if (explore) rider.step({ eye: eye.position, glance: rideCamera.glance(), calm, looking }, dt);
    else {
      if (rider.stop()) showRun.reset();
      showRun.step(show.t, dt, { calm, visit });
    }
    write.value = written(show.t);
  }, -2);

  // Once settled on the greeting it holds, and the drag controls take over.
  useFrame((_, delta) => {
    const cam = camera as PerspectiveCamera, { width, height } = size;
    if (down) {
      rideCamera.step(cam, orbit.current, { dt: Math.min(delta, STEP), aspect: width / Math.max(1, height), calm, explore, visit, looking, onLooked, onTv });
      cardCamera.forget();
      return;
    }
    rideCamera.leave();
    if (cardCamera.step(cam, orbit.current, { width, height, calm })) invalidate();
  }, -1);

  // The farm grows up out of the card as the clock starts, like a pop-up card opening.
  const grower = useRef<Group>(null);
  const land = useRef<Group>(null);
  const extra = useRef<Group>(null); // what is fetched late or flies about: away with the farm, and back once the barn stands round it
  useFrame(() => {
    const g = grower.current;
    if (!g) return;
    // Naji waits inside the barn, so he comes up with it. The farm's own parts fold in pop.ts.
    pop.value = Math.min(1, show.t / TIME.grow);
    effects.growing(calm);
    g.visible = (show.state === "playing" || show.state === "done") && peel.u < WHITE; // About leaves the board bare
    if (land.current) land.current.visible = g.visible;
    if (extra.current) extra.current.visible = g.visible && barnUp() >= 1;
    g.scale.y = Math.max(0.001, barnUp());
  }, -0.5);

  // Dragging the picture up in the barn, to see the rafters.
  useEffect(() => {
    if (!explore) return;
    const canvas = gl.domElement;
    const move = (e: PointerEvent) => void (e.isPrimary && rideCamera.drag(orbit.current, -e.movementY / canvas.clientHeight));
    canvas.addEventListener("pointermove", move);
    return () => canvas.removeEventListener("pointermove", move);
  }, [explore, gl, rideCamera]);

  // Meet Naji: sideways scrolling goes round him: two fingers on a trackpad, or the middle button and the little red
  // stick on a ThinkPad. Up and down still comes closer (OrbitControls does that).
  useEffect(() => {
    const box = gl.domElement.parentElement;
    if (!visit || !box) return;
    const roll = (e: WheelEvent) => {
      const sideways = !e.ctrlKey && Math.abs(e.deltaX) > Math.abs(e.deltaY);
      rideCamera.roll(orbit.current, sideways ? e.deltaX * 0.006 * (e.deltaMode ? 16 : 1) : 0);
      if (!sideways) return;
      e.preventDefault();
      e.stopImmediatePropagation();
    };
    box.addEventListener("wheel", roll, { capture: true, passive: false });
    return () => box.removeEventListener("wheel", roll, { capture: true });
  }, [visit, gl, rideCamera]);

  // What Naji needs to know: that you have come to look at him, where his nose can go, and what happens to the snow he shakes off.
  useEffect(() => {
    const { x, z } = inBarnAt(spot, 0, ROPE.set);
    mood.visit = visit;
    mood.gaze = looking ? new Vector3(x, 0.7, z) : null;
    mood.room = (x, z) => {
      const land = ground.get();
      return !!land && land.allowed(x, z) && !land.inBarn(x, z, 0.5) && !land.pushOut({ x, z }, 0.3);
    };
    mood.shook = effects.shook;
  }, [visit, looking, spot, ground, effects]);

  // Ready once everything has loaded and its shaders are built, so the first frames don't stall.
  useEffect(() => {
    gl.compile(world, camera);
    ground.need(); // now, so it never stalls the show
    if (import.meta.env.DEV) exposeForTests({ world, camera, scene, him: him.current, ground, bits, ...parts });
    onReady();
  }, [gl, world, camera, scene, him, ground, bits, parts, onReady]);

  const underRoof = useCallback((x: number, z: number) => ground.get()?.inBarn(x, z) ?? false, [ground]);
  const ballAt = useCallback(() => yard.ball()?.at, [yard]);
  /** How deep in the barn's shade this is: all of it inside, and less and less out past its walls. */
  const shade = useCallback((x: number, z: number) => [0, 0.5, 1.1, 1.9].filter((out) => ground.get()?.inBarn(x, z, out)).length / 4, [ground]);
  /** Something has been stood in the barn (the TV, the nativity): he can't walk through it. */
  const standsIn = useCallback((x: number, z: number, radius: number) => ground.need().putDown(x, z, radius), [ground]);

  return (
    <>
      <group ref={land} visible={false}>
        <Land file={urls.farm} trees={scene.solid.trees} bales={scene.solid.bales} road={scene.road.points} barn={spot} light={scene.barnLight} near={down} at={him} />
        <Barn scene={scene} him={him} explore={explore} calm={calm} inside={underRoof} ball={ballAt} />
      </group>
      <group ref={grower} position-y={Y.inner} visible={false}>
        <group position-y={-Y.inner}>
          <Words file={urls.words} shadeFile={urls.shade} write={write} />
          <Naji drive={him} calm={calm} file={urls.naji} feet={feet} nose={nose} />
          {level > 0 && !calm && <Vapors nose={nose} ground={him} inside={underRoof} />}
          <Kicks feet={feet} ground={him} onStep={down ? effects.hoof : undefined} press={press} inside={effects.onBoards} />
        </group>
      </group>
      <group ref={extra} visible={false}>
        {strong && <primitive object={yard.hay.mesh} />}
        <Barrow barrow={yard.barrow} land={ground.get} />
        {scene.trailer && <Trailer spot={scene.trailer} land={ground.get} him={him} />}
        <Outhouse />
        <Martins land={ground.get} drive={him} calm={calm} />
        {strong && <IceSheet file={urls.farm} />}
        {scene.icicles && <Icicles list={scene.icicles} land={ground.get} bits={bits} drive={him} nose={nose} free={explore} />}
        {level > 0 && <Prints land={ground.get} pressRef={press} />}
        {strong && <HoofShades feet={feet} land={ground.get} />}
        {strong && <Friend drive={him} down={down} calm={calm} onFound={onFound} />}
        {strong && <Hens land={ground.get} drive={him} calm={calm} free={down} />}
        {barn &&
          [
            <BarnSign key="sign" scene={scene} />,
            <BarnTv key="tv" scene={scene} calm={calm} onPlaced={standsIn} />,
            <Nativity key="nativity" scene={scene} onPlaced={standsIn} />,
            <Ball key="ball" scene={scene} onGame={yard.setBall} />,
            <Spill key="spill" land={ground.get} />,
            <Treat key="treat" onGame={yard.setTreat} />,
          ].map((thing) => (
            <Quiet key={thing.key} onGone={thing.key === "nativity" ? onNoNativity : undefined}>
              <Suspense fallback={null}>{thing}</Suspense>
            </Quiet>
          ))}
        <FlyingBits bits={bits} height={() => ground.get()?.height} />
      </group>
      <Sky table={table} out={down} land={ground.get} him={him} />
      <Light at={him} inside={underRoof} shade={shade} bits={bits} />
      <Snow calm={calm} barn={spot} />
      <OrbitControls
        ref={orbit}
        onStart={rideCamera.grab}
        onEnd={() => rideCamera.drop(orbit.current)}
        rotateSpeed={explore && device.touch ? 0.5 : 1}
        enabled={(show.state === "done" || down) && !made}
        enablePan={false}
        enableDamping={false}
        // Riding: close behind him, all the way round. The greeting: a little drag either way.
        minDistance={visit ? 1.9 : explore ? 0.4 : 6} // riding, the barn's walls bring it in close; you can only come to 2.5 (rideCamera.ts)
        maxDistance={visit ? 10 : explore ? 13 : 18}
        minPolarAngle={down ? 0.25 : 0.05}
        maxPolarAngle={visit ? 1.6 : explore ? 1.4 : 0.95}
        minAzimuthAngle={down ? -Infinity : -0.7}
        maxAzimuthAngle={down ? Infinity : 0.7}
      />
    </>
  );
}
