// A quick field for trying Naji out with the arrow keys. Not part of the card:
// delete this file and play.html when you're done with it.
import { Environment, OrbitControls } from "@react-three/drei";
import { Canvas, useFrame } from "@react-three/fiber";
import { StrictMode, Suspense, useEffect, useRef, type ComponentRef, type RefObject } from "react";
import { createRoot } from "react-dom/client";
import { Object3D, Vector3, type DirectionalLight } from "three";
import { Naji, type Heading } from "./Naji";

/** The arrow keys, as a direction on the screen: x is right, z is toward you. */
function useArrows() {
  const way = useRef<Heading>({ x: 0, z: 0 });
  useEffect(() => {
    const down = new Set<string>();
    const update = () => {
      way.current.x = Number(down.has("ArrowRight")) - Number(down.has("ArrowLeft"));
      way.current.z = Number(down.has("ArrowDown")) - Number(down.has("ArrowUp"));
    };
    const press = (e: KeyboardEvent) => {
      if (!e.key.startsWith("Arrow")) return;
      e.preventDefault();
      down.add(e.key);
      update();
    };
    const release = (e: KeyboardEvent) => {
      down.delete(e.key);
      update();
    };
    const drop = () => {
      down.clear();
      update();
    };
    window.addEventListener("keydown", press);
    window.addEventListener("keyup", release);
    window.addEventListener("blur", drop);
    return () => {
      window.removeEventListener("keydown", press);
      window.removeEventListener("keyup", release);
      window.removeEventListener("blur", drop);
    };
  }, []);
  return way;
}

function Field() {
  const arrows = useArrows();
  const heading = useRef<Heading>({ x: 0, z: 0 });
  const at = useRef(new Vector3());

  // "Up" always means away from you, even after you drag the view around.
  useFrame(({ camera }) => {
    const turn = Math.atan2(camera.position.x - at.current.x, camera.position.z - at.current.z);
    const { x, z } = arrows.current;
    heading.current.x = x * Math.cos(turn) + z * Math.sin(turn);
    heading.current.z = -x * Math.sin(turn) + z * Math.cos(turn);
    if (x === 0 && z === 0) heading.current.x = heading.current.z = 0;
  }, -1);

  return (
    <>
      <Suspense fallback={null}>
        <Naji heading={heading} at={at} />
      </Suspense>
      <Follow at={at} />
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <circleGeometry args={[400, 64]} />
        <meshStandardMaterial color="#4c8a34" roughness={1} />
      </mesh>
    </>
  );
}

/** The sun's shadow and the camera both travel with him. */
function Follow({ at }: { at: RefObject<Vector3> }) {
  const sun = useRef<DirectionalLight>(null);
  const orbit = useRef<ComponentRef<typeof OrbitControls>>(null);
  const aim = useRef(new Object3D());

  useFrame(({ camera }, delta) => {
    if (!sun.current || !orbit.current) return;
    const { target } = orbit.current;
    const ease = 1 - Math.exp(-delta * 6);
    const dx = (at.current.x - target.x) * ease;
    const dz = (at.current.z - target.z) * ease;
    target.x += dx;
    target.z += dz;
    camera.position.x += dx;
    camera.position.z += dz;
    aim.current.position.copy(at.current);
    aim.current.updateMatrixWorld();
    sun.current.target = aim.current;
    sun.current.position.set(at.current.x + 5, 9, at.current.z + 5);
  });

  return (
    <>
      <directionalLight ref={sun} intensity={3} color="#fff1dc" castShadow shadow-mapSize={[2048, 2048]} shadow-normalBias={0.02}>
        <orthographicCamera attach="shadow-camera" args={[-3, 3, 3, -3, 1, 25]} />
      </directionalLight>
      <OrbitControls ref={orbit} target={[0, 1.1, 0]} enablePan={false} minDistance={1.5} maxDistance={20} maxPolarAngle={1.5} />
    </>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Canvas shadows="percentage" dpr={[1, 2]} camera={{ position: [1.6, 1.9, 5.2], fov: 40 }}>
      <Field />
      <Suspense fallback={<color attach="background" args={["#bcd6ea"]} />}>
        <Environment preset="park" background backgroundBlurriness={0.04} environmentIntensity={0.9} />
      </Suspense>
    </Canvas>
  </StrictMode>,
);
