// The puddle, once he has knocked the water tank over (ice.ts). It spreads over the snow, lying on the
// ground's own bumps. Fetched with the TV and the ball (treats() in strong.ts).
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import { BufferAttribute, CircleGeometry, Mesh, MeshBasicMaterial } from "three";
import type { Farmland } from "./explore";
import { tank } from "./ice";

const RINGS = 40, WIDE = 1.35;

function makePuddle(land: () => Farmland | null) {
  // Rings of points from the middle out, so it can follow the ground and have a wavy, see-through edge.
  const shape = new CircleGeometry(1, RINGS);
  const rings = 5;
  const at = new Float32Array((RINGS * rings + 1) * 3), color = new Float32Array((RINGS * rings + 1) * 4), index: number[] = [];
  color.set([0.2, 0.33, 0.43, 0.78]);
  for (let r = 0; r < rings; r++) {
    for (let k = 0; k < RINGS; k++) {
      const i = 1 + r * RINGS + k, next = 1 + r * RINGS + ((k + 1) % RINGS);
      color.set(r < 3 ? [0.2, 0.33, 0.43, 0.78] : r === 3 ? [0.44, 0.6, 0.7, 0.7] : [0.75, 0.85, 0.9, 0], i * 4);
      if (r === 0) index.push(0, next, i);
      else index.push(i - RINGS, next - RINGS, next, i - RINGS, next, i);
    }
  }
  shape.deleteAttribute("uv");
  shape.deleteAttribute("normal");
  shape.setAttribute("position", new BufferAttribute(at, 3));
  shape.setAttribute("color", new BufferAttribute(color, 4));
  shape.setIndex(index);
  const paint = new MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 });
  const puddle = new Mesh(shape, paint);
  puddle.frustumCulled = false;
  puddle.visible = false;
  let drawn = -1;
  const lay = () => {
    const here = land();
    puddle.visible = tank.puddle > 0 && here !== null;
    if (!puddle.visible || !here || drawn === tank.puddle) return;
    drawn = tank.puddle;
    const grown = 1 - (1 - drawn) ** 3;
    const cx = tank.wet.x + tank.side * 0.95, cz = tank.wet.z;
    const put = (i: number, x: number, z: number) => at.set([x, (here.height(x, z) || 0) + 0.02, z], i * 3);
    put(0, cx, cz);
    for (let r = 0; r < rings; r++) {
      for (let k = 0; k < RINGS; k++) {
        const a = (k / RINGS) * Math.PI * 2;
        const wavy = 1 + 0.13 * Math.sin(a * 3 + 1) + 0.09 * Math.sin(a * 5 + 2.2) + 0.05 * Math.sin(a * 9);
        const far = WIDE * grown * wavy * [0.3, 0.6, 0.85, 0.95, 1][r];
        put(1 + r * RINGS + k, cx + Math.cos(a) * far, cz + Math.sin(a) * far * 0.85);
      }
    }
    shape.getAttribute("position").needsUpdate = true;
  };
  const drop = () => {
    shape.dispose();
    paint.dispose();
  };
  return { puddle, lay, drop };
}

export default function Spill({ land }: { land: () => Farmland | null }) {
  const { puddle, lay, drop } = useMemo(() => makePuddle(land), [land]);
  useEffect(() => drop, [drop]);
  useFrame(lay);
  return <primitive object={puddle} />;
}
