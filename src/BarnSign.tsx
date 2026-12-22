// On the barn's empty wall: Naji's portrait in a frame, and what he thinks of reindeer. Fast devices
// only (strong.ts), so nobody else downloads the picture. public/barn-sign.webp holds both, side by side.
import { useLoader } from "@react-three/fiber";
import { useMemo } from "react";
import { BoxGeometry, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace, TextureLoader } from "three";
import { popUp } from "./pop";
import type { SceneData } from "./scene";

const FILE = `${import.meta.env.BASE_URL}barn-sign.webp`;
const TALL = 1.5;
const UP = 1.55; // the middle of both, above the floor
const RIM = 0.11;
/** Along the wall: the middle, how wide, and which part of the picture. The door is to the right. */
const HUNG = [
  { u: 1.25, wide: 1.5, from: 0, to: 576 / 1344 },
  { u: -0.85, wide: 2, from: 576 / 1344, to: 1 },
];

export function BarnSign({ scene }: { scene: SceneData }) {
  const picture = useLoader(TextureLoader, FILE, (loader) => loader.setCrossOrigin("anonymous"));
  const sign = useMemo(() => {
    const map = picture.clone();
    map.colorSpace = SRGBColorSpace;
    map.anisotropy = 8;
    const paint = popUp(new MeshBasicMaterial({ map, toneMapped: false }), "barn");
    const wood = popUp(new MeshBasicMaterial({ vertexColors: true, toneMapped: false }), "barn");
    const group = new Group();
    const [x, , z] = scene.spots.barn as number[];
    const angle = scene.spots.barnAisle as number;
    const wall = (scene.spots.barnSize as number[])[1] / 2 - 0.16; // its inside face
    // Parts are only moved in the file's way of folding (pop.ts), so the turn goes into the points.
    const add = (shape: BoxGeometry | PlaneGeometry, material: MeshBasicMaterial, u: number, y: number, out: number) => {
      shape.translate(u, y, -wall + out).rotateY(angle).translate(x, 0, z);
      const mesh = new Mesh(shape, material);
      mesh.frustumCulled = false; // the shader moves the points
      group.add(mesh);
    };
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
      return box;
    };
    for (const { u, wide, from, to } of HUNG) {
      const face = new PlaneGeometry(wide, TALL);
      const uv = face.getAttribute("uv");
      for (let i = 0; i < uv.count; i++) uv.setX(i, from + (to - from) * uv.getX(i));
      add(face, paint, u, UP, 0.035);
      for (const side of [-1, 1]) {
        add(board(wide + RIM * 2, RIM, 0.09), wood, u, UP + side * (TALL / 2 + RIM / 2), 0.045);
        add(board(RIM, TALL, 0.09), wood, u + side * (wide / 2 + RIM / 2), UP, 0.045);
      }
    }
    return group;
  }, [picture, scene]);
  return <primitive object={sign} />;
}
