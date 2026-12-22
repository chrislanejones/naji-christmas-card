import { useAnimations, useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, type RefObject } from "react";
import {
  Euler,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  SphereGeometry,
  Vector3,
  type AnimationAction,
  type Group,
  type Object3D,
} from "three";

import type { Nose } from "./Vapors";
import { sewn } from "./cloth";
import { brushed } from "./strands";
import { level } from "./strong";
import { makeTwitch } from "./twitch";

/** Built in Blender: run ./make_web.sh in the Naji folder. The card hands in its own copy (a blob: URL). */
export const NAJI_FILE = `${import.meta.env.BASE_URL}naji.glb`;

const STRIDE = 3.65; // meters he covers in one stride, at a full gallop
const STRIDE_SECONDS = 0.8;
const TURN = 2.6; // radians a second
const HOOVES = ["Front_hoofL", "Front_hoofR", "Hind_hoofL", "Hind_hoofR"];
const spot = new Vector3();
const nod = new Quaternion();
const facing = new Matrix4();
const turned = new Euler();
const ACROSS = new Vector3(1, 0, 0);

/**
 * In Blender his tail goes up and then straight down, like a wrench. This spreads that one sharp bend over all
 * six joints: how much further each one tips up, in degrees, standing and at a gallop, when it streams out more.
 */
const TAIL = [[-34, -20], [8, 12], [20, 20], [16, 14], [0, -2], [-10, -13]].map((pair) => pair.map((a) => (a * Math.PI) / 180));

/** Which way he should go, flat on the ground. All zeros means stand still. */
export type Heading = { x: number; z: number };

/**
 * For the card: the road moves him, not the keys. Where he is, which way he faces, how far into
 * his gallop he is (strides) and how much of a gallop it is (full: 1 running, 0 standing).
 */
export type Drive = {
  at: Vector3;
  yaw: number;
  /** His whole body tipped back (the hop), in radians. */
  pitch: number;
  /** How steeply the ground rises ahead of him, and to his left. */
  slope: number;
  side: number;
  lean: number;
  strides: number;
  full: number;
  /** How far the ground at a spot is above (or below) the straight slope he is set on. Null: leave his legs be. */
  uneven?: ((x: number, z: number) => number) | null;
};

/** How he is going while you ride him: which way he faces, how hard he runs, how far he leans. */
export type Riding = { effort: number; facing: number; lean: number };

/**
 * One step of riding him: turn toward the heading the short way round, slow for sharp turns like
 * a real horse, lean into the turn. `slope` is the hill ahead: up a steep one he goes a little slower.
 * Returns the strides he takes and the meters he covers.
 */
export function steer(me: Riding, want: Heading, dt: number, slope = 0) {
  const going = want.x !== 0 || want.z !== 0;
  let off = 0;
  if (going) {
    const goal = Math.atan2(want.x, want.z);
    off = Math.atan2(Math.sin(goal - me.facing), Math.cos(goal - me.facing));
    me.facing += Math.sign(off) * Math.min(Math.abs(off), TURN * dt);
  }
  const hill = slope > 0 ? Math.max(0.85, 1 - 0.3 * slope) : 1;
  const effort = going ? Math.max(0.3, (1 - Math.abs(off) / 2.2) * hill) : 0;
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
type Feet = { feet?: Vector3[]; nose?: Nose };
type Steer = { heading: RefObject<Heading>; at: RefObject<Vector3>; drive?: undefined; file?: string } & Feet;
type Driven = { drive: RefObject<Drive>; heading?: undefined; at?: undefined; file?: string } & Feet;

export function Naji({ heading, at, drive, file = NAJI_FILE, feet, nose }: Steer | Driven) {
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

  // Each leg's joints between its top and its hoof, in the order of `hooves`.
  const legs = useMemo(
    () =>
      hooves.map((hoof) => {
        const joints: Object3D[] = [];
        for (let part = hoof.parent; part && joints.length < 3; part = part.parent) joints.push(part);
        return { joints, posed: joints.map(() => new Vector3()), moved: false, by: 0 };
      }),
    [hooves],
  );

  const neck = useMemo(() => scene.getObjectByName("Neck"), [scene]);
  const head = useMemo(() => scene.getObjectByName("Head"), [scene]);
  const posed = useRef<Quaternion>(null);
  const held = useRef<Quaternion>(null); // his head, before the twitch
  const twitch = useMemo(() => makeTwitch(), []);
  const tail = useMemo(() => TAIL.flatMap((_, i) => scene.getObjectByName(`Tail${i}`) ?? []), [scene]);
  const tailWas = useRef<Quaternion[]>(null);
  useEffect(() => {
    if (import.meta.env.DEV && drive) Object.assign(window, { cardTwitch: twitch });
  }, [twitch, drive]);

  useEffect(() => {
    scene.traverse((part) => {
      const mesh = part as Mesh;
      if (!mesh.isMesh) return;
      mesh.receiveShadow = true;
      mesh.castShadow = mesh.name !== "eyes"; // they are inside his head
      mesh.frustumCulled = false;
      const look = mesh.material as MeshStandardMaterial;
      if (look.name === "coat") {
        look.bumpMap = look.map; // his painted hairs also make the fur catch light
        look.bumpScale = 1.5;
        look.roughness = 0.85; // hair, not wet skin
      }
      if (look.name === "cloth" && level > 0) sewn(look);
      if (look.name === "hair") {
        look.transparent = false;
        look.alphaTest = 0.35;
        look.alphaToCoverage = true;
        look.depthWrite = true;
        look.roughness = 0.9;
        brushed(look);
      }
      look.needsUpdate = true;
    });
    for (const action of Object.values(actions)) action?.play();
    // He is a gelding: the sheath, a soft fold of dark skin under his belly in front of his hind legs.
    const spine = scene.getObjectByName("Spine");
    if (!spine) return;
    const fold = new Mesh(new SphereGeometry(1, 10, 7), new MeshStandardMaterial({ color: "#2b1710", roughness: 0.9 }));
    fold.scale.set(0.055, 0.13, 0.06); // seen from his spine: across, forward, down
    fold.position.set(0, 0.185, 0.4);
    fold.rotation.x = 0.36; // along the slope of his belly
    fold.castShadow = true;
    spine.add(fold);
    return () => {
      spine.remove(fold);
      fold.geometry.dispose();
      fold.material.dispose();
    };
  }, [scene, actions]);

  useFrame((_, delta) => {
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
    // His neck: undo what the hill did last frame, let the gallop pose it, then lower it to climb or
    // lift it to go down.
    if (neck && posed.current) neck.quaternion.copy(posed.current);
    if (head && held.current) head.quaternion.copy(held.current);
    if (tailWas.current) tail.forEach((joint, i) => joint.quaternion.copy(tailWas.current![i]));
    for (const leg of legs) {
      if (leg.moved) leg.joints.forEach((joint, i) => joint.position.copy(leg.posed[i]));
      leg.moved = false;
    }
    mixer.update(0);
    if (neck) {
      (posed.current ??= new Quaternion()).copy(neck.quaternion);
      neck.quaternion.multiply(nod.setFromAxisAngle(ACROSS, Math.max(-0.22, Math.min(0.26, d.slope * 0.8))));
    }
    if (neck && head) {
      (held.current ??= new Quaternion()).copy(head.quaternion);
      twitch.step(Math.min(delta, 0.05), Math.abs(d.full) < 0.02, neck, head, d.yaw);
    }
    tailWas.current ??= tail.map(() => new Quaternion());
    const fast = Math.min(1, Math.abs(d.full));
    tail.forEach((joint, i) => {
      tailWas.current![i].copy(joint.quaternion);
      joint.quaternion.multiply(nod.setFromAxisAngle(ACROSS, TAIL[i][0] * (1 - fast) + TAIL[i][1] * fast));
    });
    // On a hill his body follows the slope but his legs stay upright, as a real horse's do. So he is
    // sheared to the ground, not tipped: every point goes up by the slope under it.
    const gx = d.slope * Math.sin(d.yaw) + d.side * Math.cos(d.yaw);
    const gz = d.slope * Math.cos(d.yaw) - d.side * Math.sin(d.yaw);
    place.current.matrixAutoUpdate = false;
    place.current.matrix
      .set(1, 0, 0, d.at.x, gx, 1, gz, d.at.y, 0, 0, 1, d.at.z, 0, 0, 0, 1)
      .multiply(facing.makeRotationFromEuler(turned.set(d.pitch, d.yaw, 0, "YXZ")));
    lift.current.rotation.z = d.lean;
    lift.current.position.y = 0;
    if (d.full < 1 && hooves.length) {
      place.current.updateMatrixWorld(true);
      const lowest = Math.min(...hooves.map((hoof) => hoof.getWorldPosition(spot).y - gx * (spot.x - d.at.x) - gz * (spot.z - d.at.z))) - d.at.y;
      lift.current.position.y = (HOOF_JOINT - lowest) * Math.min(1, (1 - d.full) * 4);
    }
    if (d.uneven) reach(d.uneven);
    writeFeet();
  });

  /**
   * A hill is never one straight slope: over its top his far feet would hang in the air, and in a dip they
   * would sink. So each leg gets a little longer or shorter, to the ground right under its own hoof.
   */
  function reach(uneven: (x: number, z: number) => number) {
    place.current!.updateMatrixWorld(true);
    legs.forEach((leg, i) => {
      hooves[i].getWorldPosition(spot);
      const by = uneven(spot.x, spot.z);
      leg.by = Number.isNaN(by) ? 0 : Math.max(-0.3, Math.min(0.3, by));
      leg.joints.forEach((joint, j) => {
        leg.posed[j].copy(joint.position);
        // A third of it at each joint. Straight up in the world, seen from the joint's own parent.
        const up = matrix.copy(joint.parent!.matrixWorld).invert().elements;
        const third = leg.by / leg.joints.length;
        joint.position.x += up[4] * third;
        joint.position.y += up[5] * third;
        joint.position.z += up[6] * third;
      });
      leg.moved = true;
    });
  }

  function writeFeet() {
    if (!feet || !place.current) return;
    place.current.updateMatrixWorld(true);
    hooves.forEach((hoof, i) => hoof.getWorldPosition(feet[i] ?? (feet[i] = new Vector3())));
    if (!nose || !head) return;
    NOSTRILS.forEach(({ at, way }, i) => {
      const n = (nose[i] ??= { at: new Vector3(), way: new Vector3() });
      head.localToWorld(n.at.copy(at));
      n.way.copy(way).transformDirection(head.matrixWorld);
    });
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

/** Seen from his head joint: y runs down his face to his lips, z back to his jaw. */
const NOSTRILS = [-1, 1].map((side) => ({ at: new Vector3(side * 0.06, 0.56, 0.01), way: new Vector3(side * 0.35, 1, -0.1) }));
const matrix = new Matrix4();
const HOOF_JOINT = 0.055; // how high that joint sits when he stands
const FIELD = 60;
const clamp = (n: number) => Math.max(-FIELD, Math.min(FIELD, n));

function blend(action: AnimationAction | null, weight: number) {
  if (action) action.weight = weight;
}
