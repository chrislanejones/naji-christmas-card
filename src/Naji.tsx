import { useAnimations, useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, type RefObject } from "react";
import {
  MeshStandardMaterial,
  Vector3,
  type AnimationAction,
  type Group,
  type Mesh,
  type Object3D,
} from "three";

/** Built in Blender: run ./make_web.sh in the Naji folder. The card hands in its own copy (a blob: URL). */
export const NAJI_FILE = `${import.meta.env.BASE_URL}naji.glb`;

const STRIDE = 3.65; // meters he covers in one stride, at a full gallop
const STRIDE_SECONDS = 0.8;
const TURN = 2.6; // radians a second
const HOOVES = ["Front_hoofL", "Front_hoofR", "Hind_hoofL", "Hind_hoofR"];
const spot = new Vector3();

/** Which way he should go, flat on the ground. All zeros means stand still. */
export type Heading = { x: number; z: number };

/**
 * For the card: the road moves him, not the keys. Where he is, which way he faces, how far into
 * his gallop he is (strides) and how much of a gallop it is (full: 1 running, 0 standing).
 */
export type Drive = { at: Vector3; yaw: number; pitch: number; lean: number; strides: number; full: number };

/** How he is going while you ride him: which way he faces, how hard he runs, how far he leans. */
export type Riding = { effort: number; facing: number; lean: number };

/**
 * One step of riding him: turn toward the heading the short way round, slow for sharp turns like
 * a real horse, lean into the turn. Returns the strides he takes and the meters he covers.
 */
export function steer(me: Riding, want: Heading, dt: number) {
  const going = want.x !== 0 || want.z !== 0;
  let off = 0;
  if (going) {
    const goal = Math.atan2(want.x, want.z);
    off = Math.atan2(Math.sin(goal - me.facing), Math.cos(goal - me.facing));
    me.facing += Math.sign(off) * Math.min(Math.abs(off), TURN * dt);
  }
  const effort = going ? Math.max(0.3, 1 - Math.abs(off) / 2.2) : 0;
  me.effort += Math.sign(effort - me.effort) * Math.min(Math.abs(effort - me.effort), dt * (going ? 1.1 : 0.8));
  me.lean += (-Math.sign(off) * Math.min(Math.abs(off), 0.14) * me.effort - me.lean) * Math.min(1, dt * 5);
  // Shorter, slower steps as he stops, so his hooves match the ground. Same rule as the Blender run.
  const strides = (dt / STRIDE_SECONDS) * (1 - 0.42 * (1 - me.effort));
  return { strides, meters: STRIDE * strides * me.effort };
}

/**
 * One step of backing up: he walks slowly backward without turning round. `side` (-1 left, 1 right,
 * as you see it from behind him) swings his tail that way. His effort goes below zero, and so do the
 * strides, so his legs walk backward too.
 */
export function backUp(me: Riding, side: number, dt: number) {
  me.effort = Math.max(-0.35, me.effort - dt * (me.effort > 0 ? 1.6 : 0.8));
  if (me.effort < 0) me.facing += side * 0.8 * dt;
  me.lean += -me.lean * Math.min(1, dt * 5);
  const strides = (dt / STRIDE_SECONDS) * 0.75;
  return me.effort < 0 ? { strides: -strides, meters: STRIDE * strides * me.effort } : { strides, meters: STRIDE * strides * me.effort };
}

/** Where his four hooves are in the world, written every frame (for the kicked-up snow). */
type Feet = { feet?: Vector3[] };
type Steer = { heading: RefObject<Heading>; at: RefObject<Vector3>; drive?: undefined; file?: string } & Feet;
type Driven = { drive: RefObject<Drive>; heading?: undefined; at?: undefined; file?: string } & Feet;

export function Naji({ heading, at, drive, file = NAJI_FILE, feet }: Steer | Driven) {
  const place = useRef<Group>(null);
  const lift = useRef<Group>(null);
  const { scene, animations } = useGLTF(file);
  const { actions, mixer } = useAnimations(animations, scene);
  const now = useRef<Riding>({ effort: 0, facing: Math.PI / 2, lean: 0 });

  const hooves = useMemo(() => {
    const found: Object3D[] = [];
    scene.traverse((part) => {
      if (HOOVES.includes(part.name)) found.push(part);
    });
    return found;
  }, [scene]);

  useEffect(() => {
    scene.traverse((part) => {
      const mesh = part as Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      const look = mesh.material as MeshStandardMaterial;
      if (look.name === "coat") {
        look.bumpMap = look.map; // his painted hairs also make the fur catch light
        look.bumpScale = 1.5;
        look.roughness = 0.85; // hair, not wet skin
      }
      if (look.name === "hair") {
        look.transparent = false;
        look.alphaTest = 0.35;
        look.alphaToCoverage = true;
        look.depthWrite = true;
        look.roughness = 0.9;
      }
      look.needsUpdate = true;
    });
    for (const action of Object.values(actions)) action?.play();
  }, [scene, actions]);

  useFrame(() => {
    // The card's clock owns him: place him and his legs from it, and nothing else moves him.
    if (!drive || !place.current || !lift.current) return;
    const d = drive.current;
    const run = actions.run;
    if (run) {
      const long = run.getClip().duration;
      run.time = (((d.strides * STRIDE_SECONDS) % long) + long) % long; // backing up, strides count down
    }
    blend(run, d.full);
    blend(actions.stand, 1 - d.full);
    mixer.update(0);
    place.current.position.copy(d.at);
    place.current.rotation.set(d.pitch, d.yaw, 0, "YXZ");
    lift.current.rotation.z = d.lean;
    lift.current.position.y = 0;
    if (d.full < 1 && hooves.length) {
      place.current.updateMatrixWorld(true);
      const lowest = Math.min(...hooves.map((hoof) => hoof.getWorldPosition(spot).y)) - d.at.y;
      lift.current.position.y = (HOOF_JOINT - lowest) * Math.min(1, (1 - d.full) * 4);
    }
    writeFeet();
  });

  function writeFeet() {
    if (!feet || !place.current) return;
    place.current.updateMatrixWorld(true);
    hooves.forEach((hoof, i) => hoof.getWorldPosition(feet[i] ?? (feet[i] = new Vector3())));
  }

  useFrame((_, delta) => {
    if (!heading || !at || !place.current || !lift.current) return;
    const dt = Math.min(delta, 0.05);
    const me = now.current;
    const { strides, meters: speed } = steer(me, heading.current, dt);
    blend(actions.run, me.effort);
    blend(actions.stand, 1 - me.effort);
    mixer.update(strides * STRIDE_SECONDS * (me.effort > 0 ? 1 : 0));

    const p = place.current.position;
    p.x = clamp(p.x + Math.sin(me.facing) * speed);
    p.z = clamp(p.z + Math.cos(me.facing) * speed);
    place.current.rotation.set(0, me.facing, 0);
    lift.current.rotation.z = me.lean;

    // Between a gallop and a stand he can float or sink a little: keep his lowest hoof down.
    lift.current.position.y = 0;
    place.current.updateMatrixWorld(true);
    const lowest = Math.min(...hooves.map((hoof) => hoof.getWorldPosition(spot).y));
    if (hooves.length) lift.current.position.y = (HOOF_JOINT - lowest) * Math.min(1, (1 - me.effort) * 4);
    at.current.copy(p);
    writeFeet();
  });

  return (
    <group ref={place}>
      <group ref={lift}>
        <primitive object={scene} />
      </group>
    </group>
  );
}

const HOOF_JOINT = 0.055; // how high that joint sits when he stands
const FIELD = 60;
const clamp = (n: number) => Math.max(-FIELD, Math.min(FIELD, n));

function blend(action: AnimationAction | null, weight: number) {
  if (action) action.weight = weight;
}
