import { useAnimations, useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, type RefObject } from "react";
import {
  Euler,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  SphereGeometry,
  Vector3,
  type AnimationAction,
  type Group,
  type Object3D,
  type SkinnedMesh,
} from "three";

import type { Nose } from "./Vapors";
import { makeAlive } from "./alive";
import { breathes } from "./breathes";
import { buckleUp } from "./buckles";
import { sewn } from "./cloth";
import { makeEars, toEars } from "./ears";
import { makeGait, makeStepper, TROT, WALK } from "./gaits";
import { glowing } from "./glow";
import { brushed } from "./strands";
import { makeLegs } from "./legs";
import { mood } from "./mood";
import { onHim, settles } from "./settle";
import { level, strong } from "./strong";
import { makeTwitch } from "./twitch";

/** Built in Blender: run ./make_web.sh in the Naji folder. The card hands in its own copy (a blob: URL). */
export const NAJI_FILE = `${import.meta.env.BASE_URL}naji.glb`;

const STRIDE = 3.65; // meters he covers in one stride, at a full gallop
const STRIDE_SECONDS = 0.8;
const TURN = 2.6; // radians a second
const HOOVES = ["Front_hoofL", "Front_hoofR", "Hind_hoofL", "Hind_hoofR"];
const spot = new Vector3();
const nod = new Quaternion();
const tilted = new Quaternion();
const MIDDLE = 1.1; // how high the middle of his body is: he tips about it, so his feet stay under him
const turned = new Euler();
const ACROSS = new Vector3(1, 0, 0);

/** How much of the gallop's own swing his tail keeps: all of it would throw the end of it out flat, then curl it under. */
const SWING = 0.35;
/** How much further each joint of his tail tips up than in Blender, in degrees, standing and at a gallop: up, over, and down. */
const TAIL = [[-4, 6], [0, 4], [0, -6], [0, -15], [0, -8], [0, 3]].map((pair) => pair.map((a) => (a * Math.PI) / 180));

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
export type Riding = {
  effort: number;
  facing: number;
  lean: number;
  /** How fast he is wheeling round on his hindquarters, radians a second (left is above zero). */
  spin: number;
  /** How fast he is speeding up or slowing down: it builds up too. */
  gain?: number;
  /** How fast he is turning as he goes: it builds up and eases off, so nothing jerks. */
  rate: number;
};

/**
 * One step of riding him: turn toward the heading the short way round, slow for sharp turns like
 * a real horse, lean into the turn. `slope` is the hill ahead: up a steep one he goes a little slower.
 * Returns the strides he takes and the meters he covers.
 */
export function steer(me: Riding, want: Heading, dt: number, slope = 0, pace = 1) {
  const going = want.x !== 0 || want.z !== 0;
  let off = 0, rate = 0;
  if (going) {
    const goal = Math.atan2(want.x, want.z);
    off = Math.atan2(Math.sin(goal - me.facing), Math.cos(goal - me.facing));
    rate = Math.sign(off) * Math.min(TURN, Math.abs(off) * 7);
  }
  me.rate += Math.sign(rate - me.rate) * Math.min(Math.abs(rate - me.rate), 16 * dt);
  me.facing += me.rate * dt;
  const hill = slope > 0 ? Math.max(0.85, 1 - 0.3 * slope) : 1;
  const effort = going ? Math.max(0.3, (1 - Math.abs(off) / 2.2) * hill * pace) : 0;
  // Like a real one he leans into it: no jump from nothing to full, and he eases onto the speed he wants.
  const gain = Math.max(-0.85, Math.min(0.95, (effort - me.effort) * 5));
  me.gain = (me.gain ?? 0) + (gain - (me.gain ?? 0)) * Math.min(1, dt * 9);
  me.effort = Math.max(going ? Math.min(me.effort, 0) : 0, Math.min(1, me.effort + me.gain * dt));
  if (!going && me.effort < 0.02) me.effort = me.gain = 0;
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
  me.gain = 0;
  me.effort = Math.max(-0.35, me.effort - dt * (me.effort > 0 ? 1.6 : 0.8));
  if (me.effort < 0) me.facing += side * 0.8 * dt;
  me.lean += -me.lean * Math.min(1, dt * 5);
  const strides = (dt / STRIDE_SECONDS) * 0.75;
  return me.effort < 0 ? { strides: -strides, meters: STRIDE * strides * me.effort } : { strides, meters: STRIDE * strides * me.effort };
}

/**
 * One step of wheeling round: he gathers himself, slows right down and turns nearly on the spot. `fast` is how fast to
 * turn, radians a second (left is above zero), `left` how much further there is to go, if it ends somewhere.
 */
export function wheel(me: Riding, fast: number, dt: number, left = Infinity) {
  const goal = Math.sign(fast) * Math.min(Math.abs(fast), 0.6 + Math.abs(left) * 6); // eases out at the end
  me.spin += Math.sign(goal - me.spin) * Math.min(Math.abs(goal - me.spin), 16 * dt);
  const turn = Math.sign(me.spin) * Math.min(Math.abs(me.spin) * dt, Math.abs(left));
  me.facing += turn;
  me.gain = 0;
  const effort = 0.32;
  me.effort += Math.sign(effort - me.effort) * Math.min(Math.abs(effort - me.effort), dt * 2.4);
  me.lean += (-Math.sign(fast) * 0.13 - me.lean) * Math.min(1, dt * 6);
  // His feet are quicker than he goes: he is stepping round.
  return { strides: (dt / STRIDE_SECONDS) * 0.85, meters: STRIDE * (dt / STRIDE_SECONDS) * 0.6 * me.effort };
}

/** Where his four hooves are in the world, written every frame (for the kicked-up snow). */
type Feet = { feet?: Vector3[]; nose?: Nose };
type Steer = { calm?: undefined; heading: RefObject<Heading>; at: RefObject<Vector3>; drive?: undefined; file?: string } & Feet;
type Driven = { drive: RefObject<Drive>; calm?: boolean; heading?: undefined; at?: undefined; file?: string } & Feet;

export function Naji({ heading, at, drive, calm = false, file = NAJI_FILE, feet, nose }: Steer | Driven) {
  const place = useRef<Group>(null);
  const lift = useRef<Group>(null);
  const { scene, animations: made } = useGLTF(file);
  const animations = useMemo(() => {
    const stand = made.find((clip) => clip.name === "stand");
    return stand ? [...made, makeGait("walk", stand, WALK), makeGait("trot", stand, TROT)] : made;
  }, [made]);
  const stepper = useMemo(() => makeStepper(), []);
  const { actions, mixer } = useAnimations(animations, scene);
  const now = useRef<Riding>({ effort: 0, facing: Math.PI / 2, lean: 0, spin: 0, rate: 0 });

  const hooves = useMemo(() => {
    const found: Object3D[] = [];
    scene.traverse((part) => {
      if (HOOVES.includes(part.name)) found.push(part);
    });
    return found;
  }, [scene]);

  const legs = useMemo(() => makeLegs(hooves), [hooves]);

  const neck = useMemo(() => scene.getObjectByName("Neck"), [scene]);
  const head = useMemo(() => scene.getObjectByName("Head"), [scene]);
  const front = useMemo(() => ["L", "R"].flatMap((s) => [`Radius${s}`, `Front_cannon${s}`, `Front_pastern${s}`].flatMap((name) => scene.getObjectByName(name) ?? [])), [scene]);
  const posed = useRef<Quaternion>(null);
  const held = useRef<Quaternion>(null); // his head, before the twitch
  const twitch = useMemo(() => makeTwitch(), []);
  const alive = useMemo(() => makeAlive(), []);
  const ears = useMemo(() => makeEars(), []);
  useEffect(() => {
    if (!head) return;
    head.add(...ears.holders);
    return () => {
      head.remove(...ears.holders);
      ears.drop();
    };
  }, [head, ears]);
  const tail = useMemo(() => TAIL.flatMap((_, i) => scene.getObjectByName(`Tail${i}`) ?? []), [scene]);
  const tailWas = useRef<Quaternion[]>(null);
  /** Where each joint of it is on average as he gallops. */
  const tailRest = useMemo(() => {
    const run = animations.find((clip) => clip.name === "run");
    return tail.map((joint) => {
      const turns = run?.tracks.find((track) => track.name === `${joint.name}.quaternion`)?.values;
      if (!turns) return null;
      const sum = [0, 0, 0, 0];
      for (let i = 0; i < turns.length; i += 4) {
        const same = turns[i] * turns[0] + turns[i + 1] * turns[1] + turns[i + 2] * turns[2] + turns[i + 3] * turns[3] < 0 ? -1 : 1;
        for (let k = 0; k < 4; k++) sum[k] += turns[i + k] * same;
      }
      return new Quaternion(sum[0], sum[1], sum[2], sum[3]).normalize();
    });
  }, [animations, tail]);
  useEffect(() => {
    if (import.meta.env.DEV && drive) Object.assign(window, { cardTwitch: twitch, cardAlive: alive, cardMood: mood, cardTail: TAIL, cardGait: stepper, cardClips: animations });
  }, [twitch, alive, drive, stepper, animations]);

  useEffect(() => {
    if (strong) {
      const parts: Mesh[] = [];
      scene.traverse((part) => void parts.push(part as Mesh));
      parts.forEach(buckleUp);
    }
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
      const fresh = !look.userData.dressed; // once: sewing it again would take off the snow and the glow added after
      look.userData.dressed = true;
      if (fresh && look.name === "cloth" && level > 0) {
        const { skeleton, bindMatrix } = part as SkinnedMesh, joint = skeleton.bones.findIndex((bone) => bone.name === "Head");
        sewn(look, toEars().map((to) => to.multiply(skeleton.boneInverses[joint]).multiply(bindMatrix)));
      }
      if (look.name === "hair") {
        look.transparent = false;
        look.alphaTest = 0.35;
        look.alphaToCoverage = true;
        look.depthWrite = true;
        look.roughness = 0.9;
        if (fresh) brushed(look);
      }
      if (level > 0) {
        if (look.name !== "eyes" && look.name !== "brass") settles(mesh, onHim);
        glowing(look);
      }
      breathes(mesh);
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

  useFrame(({ camera }, delta) => {
    // The card's clock owns him: place him and his legs from it, and nothing else moves him.
    if (!drive || !place.current || !lift.current) return;
    const d = drive.current;
    stepper.step(Math.min(delta, 0.05), d.at, d.yaw, d.strides, d.full);
    const { share, reach, phase } = stepper;
    const run = actions.run;
    if (run) {
      const long = run.getClip().duration;
      run.time = (((phase * STRIDE_SECONDS) % long) + long) % long;
    }
    for (const slow of [actions.walk, actions.trot]) if (slow) slow.time = ((phase % 1) + 1) % 1;
    // A gallop that is slowing is a smaller one. What is left over he stands.
    const gallop = share.gallop * Math.max(0.62, Math.min(1, Math.abs(d.full)));
    const walk = share.walk * reach.walk, trot = share.trot * reach.trot;
    blend(run, gallop);
    blend(actions.walk, walk);
    blend(actions.trot, trot);
    blend(actions.stand, Math.max(0, 1 - gallop - walk - trot));
    // His neck: undo what the hill did last frame, let the gallop pose it, then lower it to climb or
    // lift it to go down.
    if (neck && posed.current) neck.quaternion.copy(posed.current);
    if (head && held.current) head.quaternion.copy(held.current);
    if (tailWas.current) tail.forEach((joint, i) => joint.quaternion.copy(tailWas.current![i]));
    legs.undo();
    mixer.update(0);
    if (neck) {
      (posed.current ??= new Quaternion()).copy(neck.quaternion);
      neck.quaternion.multiply(nod.setFromAxisAngle(ACROSS, Math.max(-0.22, Math.min(0.26, d.slope * 0.8))));
    }
    if (neck && head) {
      (held.current ??= new Quaternion()).copy(head.quaternion);
      const dt = Math.min(delta, 0.05);
      twitch.step(dt, Math.abs(d.full) < 0.02 && !mood.gaze, neck, head, d.yaw, front);
      walks(share.walk > 0.6 && Math.abs(d.full) > 0.05);
      alive.step(dt, neck, head, d.at, d.yaw, Math.abs(d.full), twitch.turn >= 0, calm, camera.position, ears.turn);
    }
    tailWas.current ??= tail.map(() => new Quaternion());
    const fast = gallop;
    tail.forEach((joint, i) => {
      tailWas.current![i].copy(joint.quaternion);
      const rest = tailRest[i];
      if (rest) joint.quaternion.slerp(rest, (1 - SWING) * fast);
      joint.quaternion.multiply(nod.setFromAxisAngle(ACROSS, TAIL[i][0] * (1 - fast) + TAIL[i][1] * fast));
    });
    // First as if the ground were level, to see where each foot belongs. Then his body, stiff as it is, goes
    // up or down the hill, only half as far over to the side as the hill is, and his legs do the rest (legs.ts).
    const gx = d.slope * Math.sin(d.yaw) + d.side * Math.cos(d.yaw);
    const gz = d.slope * Math.cos(d.yaw) - d.side * Math.sin(d.yaw);
    const body = place.current;
    body.matrixAutoUpdate = false;
    body.matrix.makeRotationFromEuler(turned.set(d.pitch, d.yaw, 0, "YXZ")).setPosition(d.at);
    lift.current.rotation.z = d.lean;
    lift.current.position.set(0, 0, 0);
    if (gallop < 0.999 && hooves.length) {
      body.updateMatrixWorld(true);
      const lowest = Math.min(...hooves.map((hoof) => hoof.getWorldPosition(spot).y)) - d.at.y;
      lift.current.position.y = (HOOF_JOINT - lowest) * Math.min(1, (1 - gallop) * 4);
    }
    body.updateMatrixWorld(true);
    legs.look();
    // His feet are noted: now his weight can go over to one side, and they stay where they are.
    const weight = alive.weight;
    lift.current.position.x = weight.over;
    lift.current.rotation.z += weight.over * 0.5;
    tilted.setFromEuler(turned.set(d.pitch - Math.atan(d.slope), d.yaw, 0.5 * Math.atan(d.side), "YXZ"));
    spot.set(0, MIDDLE, 0).applyQuaternion(tilted);
    body.matrix.makeRotationFromQuaternion(tilted).setPosition(d.at.x - spot.x, d.at.y + MIDDLE - spot.y, d.at.z - spot.z);
    body.updateMatrixWorld(true);
    legs.stand(body, d.yaw, gx, gz, d.at, d.uneven, Math.min(delta, 0.05), weight);
    writeFeet();
  });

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
    blend(actions.walk, 0);
    blend(actions.trot, 0);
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

const walks = (on: boolean) => void (mood.walking = on);

/** Seen from his head joint: y runs down his face to his lips, z back to his jaw. */
const NOSTRILS = [-1, 1].map((side) => ({ at: new Vector3(side * 0.06, 0.56, 0.01), way: new Vector3(side * 0.35, 1, -0.1) }));
const HOOF_JOINT = 0.055; // how high that joint sits when he stands
const FIELD = 60;
const clamp = (n: number) => Math.max(-FIELD, Math.min(FIELD, n));

function blend(action: AnimationAction | null, weight: number) {
  if (action) action.weight = weight;
}
