// The farm's own model: its materials are swapped for ones with the light already in the colors (pop.ts), the firs and
// leaves are planted on it, and Naji's shadow gets a see-through copy of the ground to land on.
import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef } from "react";
import { BufferAttribute, BufferGeometry, Color, DoubleSide, FrontSide, MeshBasicMaterial, Plane, ShadowMaterial, Vector3, type Mesh } from "three";
import { restack, strawPicture } from "../bale";
import { INNER } from "../card";
import { plantFirs } from "../firs";
import { makeJug } from "../jug";
import { growLeaves } from "../leaves";
import type { Drive } from "../Naji";
import { popUp } from "../pop";
import { level } from "../quality";
import { upClose } from "../road";
import { smooth, type Bale, type SceneData } from "../scene";
import { show, TIME } from "../show";
import type { BarnSpot } from "./places";

/** The farm stops at the glued-in board's edges: nothing of it shows past them. */
const EDGES = [
  new Plane(new Vector3(1, 0, 0), -INNER.x0),
  new Plane(new Vector3(-1, 0, 0), INNER.x1),
  new Plane(new Vector3(0, 0, 1), -INNER.z0),
  new Plane(new Vector3(0, 0, -1), INNER.z1),
];

/** Meters round Naji that can catch his shadow. */
const SHADE = 6;

/** The ground's points again, but only the triangles near him are drawn: that is all his shadow can land on. */
function nearGround(ground: Mesh, copy: Mesh) {
  const whole = ground.geometry;
  const all = whole.getIndex()!;
  const near = new BufferGeometry();
  for (const [name, a] of Object.entries(whole.attributes)) near.setAttribute(name, a);
  const index = new BufferAttribute(new Uint32Array(all.count), 1);
  near.setIndex(index);
  near.boundingSphere = whole.boundingSphere;
  ground.updateWorldMatrix(true, false);
  // Each triangle's reach: flat stretches are a few big ones.
  const boxes = new Float32Array((all.count / 3) * 4);
  const point = new Vector3();
  const points = whole.getAttribute("position");
  for (let i = 0; i < all.count; i++) {
    point.fromBufferAttribute(points, all.getX(i)).applyMatrix4(ground.matrixWorld);
    const b = Math.floor(i / 3) * 4;
    const first = i % 3 === 0;
    boxes[b] = first ? point.x : Math.min(boxes[b], point.x);
    boxes[b + 1] = first ? point.x : Math.max(boxes[b + 1], point.x);
    boxes[b + 2] = first ? point.z : Math.min(boxes[b + 2], point.z);
    boxes[b + 3] = first ? point.z : Math.max(boxes[b + 3], point.z);
  }
  const last = { x: Infinity, z: Infinity };
  copy.geometry = near;
  return {
    /** Picks the triangles again once he has moved a meter. */
    follow({ x, z }: Vector3) {
      if (Math.hypot(x - last.x, z - last.z) < 1) return;
      Object.assign(last, { x, z });
      let n = 0;
      for (let t = 0; t < boxes.length / 4; t++) {
        const b = t * 4;
        if (boxes[b] > x + SHADE || boxes[b + 1] < x - SHADE || boxes[b + 2] > z + SHADE || boxes[b + 3] < z - SHADE) continue;
        for (let k = 0; k < 3; k++) index.array[n++] = all.getX(t * 3 + k);
      }
      near.setDrawRange(0, n);
      copy.visible = n > 0;
      index.needsUpdate = true;
    },
  };
}

/** The farm, with Blender's light painted in: shown as is, no live lighting. */
export function Land({ file, trees, bales, road, barn, light, near, at }: { file: string; trees: number[][]; bales: Bale[]; road: number[][]; barn: BarnSpot; light: SceneData["barnLight"]; near: boolean; at: { current: Drive } }) {
  const shades = useRef<ReturnType<typeof nearGround>[]>([]);
  const { scene } = useGLTF(file);
  const catcher = useMemo(() => popUp(new ShadowMaterial({ color: new Color("#26324a"), opacity: 0.3, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -16, clippingPlanes: EDGES }), "ground"), []);
  useFrame(() => {
    for (const shade of shades.current) shade.follow(at.current.at);
    // Up high his long shadow would run across the words as he passes: keep only a trace of it.
    catcher.opacity = near ? 0.3 : 0.3 - 0.22 * smooth((show.t - TIME.rise) / (TIME.over - TIME.rise));
  });
  useLayoutEffect(() => {
    const snow: Mesh[] = []; // the ground, and the plain snow between it and the fence
    shades.current = [];
    const farm: Mesh[] = [], added: (Mesh | null)[] = [];
    scene.traverse((part) => {
      const mesh = part as Mesh;
      if (mesh.userData.near) shades.current.push(mesh.userData.near as ReturnType<typeof nearGround>);
      if (!mesh.isMesh || mesh.userData.painted) return;
      const old = mesh.material as MeshBasicMaterial;
      const kind = /ground/i.test(mesh.name) ? "ground" : /snow_?field/i.test(mesh.name) ? "field" : /hay/i.test(mesh.name) ? "hay" : /\bice\b|_ice/i.test(mesh.name) ? "ice" : "tagged";
      if (kind === "hay") restack(mesh, bales);
      mesh.material = popUp(new MeshBasicMaterial({
        map: kind === "hay" ? strawPicture() : (old.map ?? null),
        side: kind === "hay" ? DoubleSide : FrontSide,
        vertexColors: Boolean(mesh.geometry.getAttribute("color")),
        toneMapped: false,
        fog: false,
        clippingPlanes: EDGES,
      }), kind);
      if (kind === "tagged") farm.push(mesh);
      if (kind === "ice") added.push(makeJug(mesh));
      if (kind === "ground" || kind === "field") upClose(mesh.material, kind, road, [barn.x, 0, barn.z, barn.turn], light);
      // The card lies on a table: the snow stops at the board's edge.
      if (kind === "field") evenOut(mesh);
      // The shader moves the points, so the box three.js worked out from the file is no use.
      if (kind === "hay" || kind === "ice") mesh.frustumCulled = false;
      mesh.userData.painted = true;
      if (kind === "ground" || kind === "field") snow.push(mesh);
    });
    if (level > 0) added.push(...farm.map((mesh) => plantFirs(mesh, trees)), ...farm.map((mesh) => growLeaves(mesh, trees)));
    for (const mesh of added) if (mesh) scene.add(mesh);
    // Naji's shadow lands on a see-through copy of the ground.
    for (const ground of snow) {
      const copy = ground.clone(), near = nearGround(ground, copy);
      shades.current.push(near);
      copy.material = catcher;
      copy.receiveShadow = true;
      copy.renderOrder = 1;
      copy.userData = { painted: true, catcher: true };
      ground.userData.near = near;
      ground.parent?.add(copy);
    }
  }, [scene, catcher, road, trees, bales, barn, light]);
  return <primitive object={scene} />;
}

/**
 * The snow beyond the farm is only a few points, so the farm's shadows land on it as big gray
 * wedges that show from up high. Lift every point to at least the field's usual brightness.
 */
function evenOut(mesh: Mesh) {
  const color = mesh.geometry.getAttribute("color");
  if (!color) return;
  const order = [...Array(color.count).keys()].map((i) => [color.getX(i) + color.getY(i) + color.getZ(i), i]);
  order.sort((x, y) => x[0] - y[0]);
  const at = order[Math.floor(order.length * 0.75)][1];
  const floor = [color.getX(at), color.getY(at), color.getZ(at)].map((v) => v * 0.97);
  for (let i = 0; i < color.count; i++) {
    color.setXYZ(i, Math.max(floor[0], color.getX(i)), Math.max(floor[1], color.getY(i)), Math.max(floor[2], color.getZ(i)));
  }
  color.needsUpdate = true;
}
