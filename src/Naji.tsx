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

/** Built in Blender: run ./make_web.sh in the Naji folder. */
const FILE = `${import.meta.env.BASE_URL}naji.glb`;
useGLTF.preload(FILE);

const STRIDE = 3.65; // meters he covers in one stride, at a full gallop
const STRIDE_SECONDS = 0.8;
const TURN = 2.6; // radians a second
const HOOVES = ["Front_hoofL", "Front_hoofR", "Hind_hoofL", "Hind_hoofR"];
const spot = new Vector3();

/** Which way he should go, flat on the ground. All zeros means stand still. */
export type Heading = { x: number; z: number };

export function Naji({ heading, at }: { heading: RefObject<Heading>; at: RefObject<Vector3> }) {
  const place = useRef<Group>(null);
  const lift = useRef<Group>(null);
  const { scene, animations } = useGLTF(FILE);
  const { actions, mixer } = useAnimations(animations, scene);
  const now = useRef({ effort: 0, facing: Math.PI / 2, lean: 0 });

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

  useFrame((_, delta) => {
    if (!place.current || !lift.current) return;
    const dt = Math.min(delta, 0.05);
    const me = now.current;
    const want = heading.current;
    const going = want.x !== 0 || want.z !== 0;

    // Turn toward the arrow, the short way round.
    let off = 0;
    if (going) {
      const goal = Math.atan2(want.x, want.z);
      off = Math.atan2(Math.sin(goal - me.facing), Math.cos(goal - me.facing));
      me.facing += Math.sign(off) * Math.min(Math.abs(off), TURN * dt);
    }
    // He slows for sharp turns, like a real horse.
    const effort = going ? Math.max(0.3, 1 - Math.abs(off) / 2.2) : 0;
    me.effort += Math.sign(effort - me.effort) * Math.min(Math.abs(effort - me.effort), dt * (going ? 1.1 : 0.8));
    me.lean += (-Math.sign(off) * Math.min(Math.abs(off), 0.14) * me.effort - me.lean) * Math.min(1, dt * 5);

    // Shorter, slower steps as he stops, so his hooves match the ground. Same rule as the Blender run.
    const strides = (dt / STRIDE_SECONDS) * (1 - 0.42 * (1 - me.effort));
    blend(actions.run, me.effort);
    blend(actions.stand, 1 - me.effort);
    mixer.update(strides * STRIDE_SECONDS * (me.effort > 0 ? 1 : 0));

    const speed = STRIDE * strides * me.effort;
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
