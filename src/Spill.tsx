// The puddle, and the hollow inside of the tank, once he has knocked the water tank over (ice.ts). It spreads over the snow, lying on the
// ground's own bumps. Fetched with the TV and the ball (treats() in quality.ts).
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import { BufferAttribute, BufferGeometry, CircleGeometry, DoubleSide, Float32BufferAttribute, Mesh, MeshBasicMaterial } from "three";
import type { Farmland } from "./explore";
import { STANDS, tank } from "./ice";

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

/** It goes wherever the tank goes, once the water is out. */
function follow(lining: Mesh) {
  lining.visible = tank.spilt.value > 0.5;
  lining.matrix.copy(tank.tank);
}

/** The empty tank's inside: black plastic with some daylight in it, wet below, and the pale line the water left. */
function makeLining() {
  // Rows going down: how high, how far out across and along, and its color.
  const wall = (y: number) => [0.286 + 0.126 * (y - 0.052), 0.552 + 0.122 * (y - 0.052)];
  const rows: [number, number[]][] = [
    [0.6, [0.05, 0.052, 0.054]], [0.546, [0.034, 0.036, 0.038]], [0.541, [0.27, 0.3, 0.31]], [0.522, [0.2, 0.23, 0.24]], [0.512, [0.026, 0.034, 0.04]], [0.06, [0.05, 0.07, 0.082]],
  ];
  const at: number[] = [], color: number[] = [], index: number[] = [], CORNER = 4, round = CORNER * 4;
  for (const [y, paint] of rows) {
    const [w, l] = wall(y), r = 0.14;
    for (let q = 0; q < 4; q++) for (let k = 0; k < CORNER; k++) {
      const a = ((q + k / (CORNER - 1)) * Math.PI) / 2, sx = q === 0 || q === 3 ? 1 : -1, sz = q < 2 ? 1 : -1;
      at.push(STANDS.x + sx * (w - r) + Math.cos(a) * r, y, STANDS.z + sz * (l - r) + Math.sin(a) * r);
      const day = 0.75 + 0.5 * Math.max(0, Math.cos(a - 0.7)); // one side has more of the sky
      color.push(...paint.map((c) => c * day));
    }
  }
  for (let row = 1; row < rows.length; row++) for (let i = 0; i < round; i++) {
    const a = (row - 1) * round + i, b = (row - 1) * round + ((i + 1) % round);
    index.push(a, b, a + round, b, b + round, a + round);
  }
  const floor = (rows.length - 1) * round;
  for (let i = 1; i < round - 1; i++) index.push(floor, floor + i + 1, floor + i);
  const shape = new BufferGeometry().setAttribute("position", new Float32BufferAttribute(at, 3)).setAttribute("color", new Float32BufferAttribute(color, 3)).setIndex(index);
  const paint = new MeshBasicMaterial({ vertexColors: true, toneMapped: false, side: DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  const lining = new Mesh(shape, paint);
  lining.name = "tank lining";
  lining.frustumCulled = lining.matrixAutoUpdate = lining.visible = false;
  return lining;
}

export default function Spill({ land }: { land: () => Farmland | null }) {
  const { puddle, lay, drop } = useMemo(() => makePuddle(land), [land]);
  useEffect(() => drop, [drop]);
  const lining = useMemo(() => makeLining(), []);
  useEffect(() => () => {
    lining.geometry.dispose();
    lining.material.dispose();
  }, [lining]);
  useFrame(() => {
    lay();
    follow(lining);
  });
  return (
    <>
      <primitive object={puddle} />
      <primitive object={lining} />
    </>
  );
}
