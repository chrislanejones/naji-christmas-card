import { OrbitControls, useGLTF } from "@react-three/drei";
import { Canvas, useFrame } from "@react-three/fiber";
import { Suspense, useEffect, useMemo, useRef } from "react";
import type { Group, Mesh, Points } from "three";

const ROAD_RADIUS = 3;
const LAP_SECONDS = 16; // same as one lap in the Blender video
const SNOW_TOP = 7;

/** Built in Blender: see text_naji.py in the Naji folder. */
const GREETING = `${import.meta.env.BASE_URL}greeting.glb`;
useGLTF.preload(GREETING);

export default function World({ running }: { running: boolean }) {
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Phones held upright need to stand back to fit the whole road.
  const upright = window.innerHeight > window.innerWidth;

  return (
    <Canvas
      shadows="percentage"
      dpr={[1, 2]}
      camera={{ position: upright ? [0, 6.5, 18] : [0, 4.6, 12.2], fov: 40 }}
      frameloop={running && !calm ? "always" : "demand"}
    >
      <color attach="background" args={["#b9ccdf"]} />
      <fog attach="fog" args={["#dfe8f0", 18, 42]} />
      <hemisphereLight args={["#eaf2fb", "#b8b0a4", 1.6]} />
      <directionalLight
        position={[6, 12, 9]}
        intensity={2.4}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-normalBias={0.04}
      >
        {/* Wide enough to cover both lines of lettering. */}
        <orthographicCamera attach="shadow-camera" args={[-9, 9, 9, -9, 1, 40]} />
      </directionalLight>

      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <circleGeometry args={[40, 64]} />
        <meshStandardMaterial color="#f4f7fb" roughness={1} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={0.01} receiveShadow>
        <ringGeometry args={[ROAD_RADIUS - 0.5, ROAD_RADIUS + 0.5, 96]} />
        <meshStandardMaterial color="#d9c29a" roughness={1} />
      </mesh>

      <Suspense fallback={null}>
        <Greeting />
      </Suspense>
      <Pine />
      <StandInHorse />
      <Snow />
      <OrbitControls
        target={[0, 1.3, 0]}
        enablePan={false}
        minDistance={4}
        maxDistance={24}
        maxPolarAngle={1.5}
      />
    </Canvas>
  );
}

/** "Merry Christmas" on candy canes, "from Chris, Becky and Naji" on the snowbank. */
function Greeting() {
  const { scene } = useGLTF(GREETING);
  useEffect(() => {
    scene.traverse((part) => {
      if ((part as Mesh).isMesh) part.castShadow = part.receiveShadow = true;
    });
  }, [scene]);
  return <primitive object={scene} />;
}

function Pine() {
  return (
    <group>
      <mesh position-y={0.3} castShadow>
        <cylinderGeometry args={[0.16, 0.2, 0.6]} />
        <meshStandardMaterial color="#6f4a30" />
      </mesh>
      {[0, 1, 2].map((i) => (
        <mesh key={i} position-y={1.1 + i * 0.65} castShadow>
          <coneGeometry args={[1.15 - i * 0.28, 1.2, 24]} />
          <meshStandardMaterial color="#3f6b4c" roughness={1} />
        </mesh>
      ))}
    </group>
  );
}

/** Boxes for now. Swap for <Naji /> once the compressed .glb exists (see NOTES.md). */
function StandInHorse() {
  const track = useRef<Group>(null);
  const body = useRef<Group>(null);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (track.current) track.current.rotation.y = (t / LAP_SECONDS) * Math.PI * 2;
    if (body.current) {
      body.current.position.y = Math.abs(Math.sin(t * 7)) * 0.12;
      body.current.rotation.z = Math.sin(t * 7) * 0.06;
    }
  });

  return (
    <group ref={track}>
      {/* Faces +x at the front of the ring, which is the way the track turns. */}
      <group ref={body} position-z={ROAD_RADIUS}>
        <Box at={[0, 0.85, 0]} size={[1, 0.42, 0.36]} />
        <Box at={[0.55, 1.2, 0]} size={[0.24, 0.62, 0.22]} tilt={-0.5} />
        <Box at={[0.8, 1.45, 0]} size={[0.42, 0.2, 0.2]} tilt={-0.35} />
        <Box at={[-0.58, 0.8, 0]} size={[0.1, 0.5, 0.1]} tilt={-0.35} color="#3a2318" />
        {[-0.38, 0.38].flatMap((x) =>
          [-0.12, 0.12].map((z) => (
            <Box key={`${x}${z}`} at={[x, 0.35, z]} size={[0.11, 0.7, 0.11]} />
          )),
        )}
        <mesh position={[0.66, 1.72, 0]} rotation-z={0.3} castShadow>
          <coneGeometry args={[0.13, 0.36, 20]} />
          <meshStandardMaterial color="#b3202c" roughness={1} />
        </mesh>
      </group>
    </group>
  );
}

type Vec3 = [number, number, number];

function Box({
  at,
  size,
  tilt = 0,
  color = "#8a4a2a",
}: {
  at: Vec3;
  size: Vec3;
  tilt?: number;
  color?: string;
}) {
  return (
    <mesh position={at} rotation-z={tilt} castShadow>
      <boxGeometry args={size} />
      <meshStandardMaterial color={color} roughness={1} />
    </mesh>
  );
}

function Snow({ count = 700 }) {
  const flakes = useRef<Points>(null);
  const positions = useMemo(() => scatter(count), [count]);

  useFrame((_, delta) => {
    const spots = flakes.current?.geometry.attributes.position;
    if (!spots) return;
    // A tab left in the background hands back one huge delta, so cap it.
    const fall = Math.min(delta, 0.1) * 0.7;
    for (let i = 0; i < spots.count; i++) {
      const y = spots.getY(i) - fall;
      spots.setY(i, y < 0 ? y + SNOW_TOP : y);
    }
    spots.needsUpdate = true;
  });

  return (
    <points ref={flakes} frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial color="#ffffff" size={0.06} transparent opacity={0.9} />
    </points>
  );
}

/** Even spread from the golden ratio, so every visit gets the same snow. */
function scatter(count: number) {
  const out = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    out[i * 3] = (((i * 0.8191725) % 1) - 0.5) * 18;
    out[i * 3 + 1] = ((i * 0.6710436) % 1) * SNOW_TOP;
    out[i * 3 + 2] = (((i * 0.5497005) % 1) - 0.5) * 18;
  }
  return out;
}
