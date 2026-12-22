// The big lit plastic nativity from Grandma's front yard: Joseph, Mary, and the baby in his straw manger, in the stall that is
// not Naji's. Blender baked the paint and the bulb's glow into one small picture, and tools/nativity.mjs made it one shape of
// about 2,500 triangles, so it is a single draw. It comes once Explore is pressed. A red rope hangs across
// the stall's opening: he can look in over it, but nobody walks in there (explore.ts).
import { useGLTF } from "@react-three/drei";
import { useEffect, useMemo } from "react";
import { AdditiveBlending, BufferAttribute, BufferGeometry, CanvasTexture, CatmullRomCurve3, Color, CylinderGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace, TubeGeometry, Vector3, type MeshStandardMaterial } from "three";
import { popUp } from "./pop";
import type { SceneData } from "./scene";
import { joined, painted } from "./shapes";

const FILE = `${import.meta.env.BASE_URL}nativity.glb`;
/** Along the aisle toward the doors, and across it: against the stall's back wall, facing its opening. */
const SPOT = { u: 1.4, v: -2.72 };
/** What he can't walk through, from the set's middle: Joseph, Mary and the manger. Right, forward, how far round. */
const SOLID = [[-0.62, 0, 0.42], [0.62, 0, 0.42], [0, 0.45, 0.5]];

/** The rope across the opening: red velvet, from one brass hook to the other. In the set's own directions, as SOLID is. */
function makeRope() {
  const y = 0.98, far = 1.47, a = -0.8, b = 0.64, spots: Vector3[] = [];
  for (let k = 0; k <= 6; k++) {
    const t = k / 6;
    spots.push(new Vector3(a + (b - a) * t, y - 0.8 * t * (1 - t), far));
  }
  const lit = (p: Vector3, i: number) => new Color("#a3121f").multiplyScalar(0.62 + 0.5 * ((i % 7) / 6 > 0.5 ? 0.3 : 1) - 0.25 * Math.abs(p.x + 0.08));
  const cap = (x: number) => painted(new CylinderGeometry(0.042, 0.042, 0.085, 7).rotateZ(Math.PI / 2).translate(x, y - 0.02, far), "#d9a441");
  return joined([painted(new TubeGeometry(new CatmullRomCurve3(spots), 12, 0.032, 6), lit), cap(a + 0.03), cap(b - 0.03)]);
}

/** A little warm light of its own, on the straw and on the boards behind. */
function glowPicture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const c = canvas.getContext("2d")!, g = c.createRadialGradient(32, 32, 2, 32, 32, 32);
  g.addColorStop(0, "rgb(66 43 17)");
  g.addColorStop(0.5, "rgb(28 17 6)");
  g.addColorStop(1, "rgb(0 0 0)");
  c.fillStyle = g;
  c.fillRect(0, 0, 64, 64);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  return map;
}

export default function Nativity({ scene, onPlaced }: { scene: SceneData; onPlaced: (x: number, z: number, radius: number) => void }) {
  const { scene: file } = useGLTF(FILE);
  const { set, solid, drop } = useMemo(() => {
    const [bx, , bz] = scene.spots.barn as number[], angle = scene.spots.barnAisle as number;
    // Parts are only moved in the farm's way of folding (pop.ts), so the turn goes into the points.
    const stand = (shape: BufferGeometry) => shape.rotateY(Math.PI).translate(SPOT.u, 0.02, -SPOT.v).rotateY(angle).translate(bx, 0, bz);
    file.updateMatrixWorld(true);
    let figures: Mesh | undefined;
    file.traverse((part) => void (part instanceof Mesh && (figures ??= part)));
    const { geometry, matrixWorld, material } = figures as Mesh<BufferGeometry, MeshStandardMaterial>;
    // The file packs its points in whole numbers, too small for the barn: unpacked here.
    const packed = geometry.getAttribute("position"), at = new Float32Array(packed.count * 3), p = new Vector3();
    for (let i = 0; i < packed.count; i++) p.fromBufferAttribute(packed, i).applyMatrix4(matrixWorld).toArray(at, i * 3);
    const shape = new BufferGeometry().setAttribute("position", new BufferAttribute(at, 3)).setAttribute("uv", geometry.getAttribute("uv"));
    shape.setIndex(geometry.index);
    const soft = glowPicture();
    const paint = popUp(new MeshBasicMaterial({ map: material.map, toneMapped: false }), "barn");
    const light = popUp(new MeshBasicMaterial({ map: soft, transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false }), "barn");
    const floor = new PlaneGeometry(2.6, 2.3).rotateX(-Math.PI / 2).translate(0, 0.03, 0.35), wall = new PlaneGeometry(2.6, 2.3).translate(0, 1, -0.58);
    const rope = makeRope(), velvet = popUp(new MeshBasicMaterial({ vertexColors: true, side: DoubleSide, toneMapped: false }), "barn");
    const set = new Group();
    set.name = "nativity";
    for (const [part, look] of [[shape, paint], [floor, light], [wall, light], [rope, velvet]] as const) {
      const mesh = new Mesh(stand(part), look);
      mesh.frustumCulled = false; // the shader moves the points
      set.add(mesh);
    }
    const c = Math.cos(angle), s = Math.sin(angle);
    const solid = SOLID.map(([right, ahead, r]) => {
      const u = SPOT.u - right, v = SPOT.v + ahead;
      return [bx + u * c - v * s, bz - (u * s + v * c), r];
    });
    const drop = () => {
      for (const part of [shape, floor, wall, rope]) part.dispose();
      for (const look of [paint, light, soft, velvet]) look.dispose();
    };
    return { set, solid, drop };
  }, [file, scene]);
  useEffect(() => {
    for (const [x, z, r] of solid) onPlaced(x, z, r);
  }, [onPlaced, solid]);
  useEffect(() => drop, [drop]);
  return <primitive object={set} />;
}
