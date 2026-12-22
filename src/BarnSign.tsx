// In the barn: Naji's portrait, small, inside his stall, and what he thinks of reindeer on the wall across
// from it. They come once Explore is pressed (treats() in quality.ts), so nobody
// else downloads the picture. public/barn-sign.webp holds both, side by side.
import { useLoader } from "@react-three/fiber";
import { useMemo } from "react";
import { BoxGeometry, type BufferGeometry, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace, TextureLoader } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { popUp } from "./pop";
import type { SceneData } from "./scene";

const FILE = `${import.meta.env.BASE_URL}barn-sign.webp`;
/**
 * u along the aisle toward the doors, v across it toward the empty side: the middle of each, how high it
 * hangs, its size, which way it faces, and which part of the picture it is.
 */
const HUNG = [
  { u: -2.63, v: -2.25, up: 1.75, wide: 0.72, tall: 0.72, rim: 0.06, turn: Math.PI / 2, from: 0, to: 576 / 1344 },
  { u: -0.75, v: 3.29, up: 1.55, wide: 2, tall: 1.5, rim: 0.11, turn: 0, from: 576 / 1344, to: 1 },
];

export default function BarnSign({ scene }: { scene: SceneData }) {
  const picture = useLoader(TextureLoader, FILE, (loader) => loader.setCrossOrigin("anonymous"));
  const sign = useMemo(() => {
    const map = picture.clone();
    map.colorSpace = SRGBColorSpace;
    map.anisotropy = 8;
    const paint = popUp(new MeshBasicMaterial({ map, color: "#d9d2c8", toneMapped: false }), "barn");
    const wood = popUp(new MeshBasicMaterial({ vertexColors: true, toneMapped: false }), "barn");
    const [x, , z] = scene.spots.barn as number[];
    const angle = scene.spots.barnAisle as number;
    // Parts are only moved in the file's way of folding (pop.ts), so the turn goes into the points.
    type Spot = (typeof HUNG)[number];
    const faces: BufferGeometry[] = [], frames: BufferGeometry[] = [];
    const add = (shape: BufferGeometry, to: BufferGeometry[], at: Spot, right: number, up: number, out: number) =>
      to.push(shape.translate(right, at.up + up, out).rotateY(at.turn).translate(at.u, 0, -at.v).rotateY(angle).translate(x, 0, z));
    // Lit from the front and above, like the painted barn.
    const board = (wide: number, tall: number, deep: number) => {
      const box = new BoxGeometry(wide, tall, deep);
      const n = box.getAttribute("normal");
      const color: number[] = [];
      for (let i = 0; i < n.count; i++) {
        const light = n.getY(i) > 0.5 ? 1.25 : n.getY(i) < -0.5 ? 0.4 : n.getZ(i) > 0.5 ? 1 : 0.65;
        color.push(0.36 * light, 0.17 * light, 0.055 * light);
      }
      box.setAttribute("color", new Float32BufferAttribute(color, 3));
      box.setIndex([...box.index!.array].slice(0, 30)); // the last side is its back, against the wall
      return box;
    };
    for (const at of HUNG) {
      const { wide, tall, rim, from, to } = at;
      const face = new PlaneGeometry(wide, tall);
      const uv = face.getAttribute("uv");
      for (let i = 0; i < uv.count; i++) uv.setX(i, from + (to - from) * uv.getX(i));
      add(face, faces, at, 0, 0, 0.035);
      for (const side of [-1, 1]) {
        add(board(wide + rim * 2, rim, 0.09), frames, at, 0, side * (tall / 2 + rim / 2), 0.045);
        add(board(rim, tall, 0.09), frames, at, side * (wide / 2 + rim / 2), 0, 0.045);
      }
    }
    const group = new Group();
    for (const [shapes, look] of [[faces, paint], [frames, wood]] as const) {
      const mesh = new Mesh(mergeGeometries(shapes), look);
      mesh.frustumCulled = false; // the shader moves the points
      group.add(mesh);
    }
    return group;
  }, [picture, scene]);
  return <primitive object={sign} />;
}
