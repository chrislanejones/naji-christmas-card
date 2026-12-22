// Bits that fly: ice chips and drops out of the trough, straw off a broken bale, snow off a tree as it springs up, or as he runs into it.
// One set of little boxes, reused, so it is a single draw. They land, lie there a while, and shrink.
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import { BoxGeometry, Color, DynamicDrawUsage, InstancedMesh, Matrix4, MeshBasicMaterial, Quaternion, Vector3 } from "three";
import { eased } from "./quality";

const POOL = 420;
const LIES = 5; // seconds a bit stays before it has shrunk away

type Bit = { at: Vector3; speed: Vector3; turn: Vector3; angle: number; spin: number; size: Vector3; age: number; drop: number };
type Kind = "ice" | "straw" | "snow" | "water" | "dust" | "flakes" | "clumps" | "powder";
const COLORS: Record<Kind, string[]> = { ice: ["#dcebf2", "#b9d3df", "#ffffff"], straw: ["#e3bd62", "#c9983d", "#f0d488"], snow: ["#ffffff", "#eef3f8", "#dfe8f0"], dust: ["#ffffff", "#f4f7fa", "#e6edf3"], flakes: ["#ffffff", "#f4f7fa", "#e6edf3"], clumps: ["#ffffff", "#eef3f8", "#dfe8f0"], powder: ["#ffffff", "#f4f7fa", "#e6edf3"], water: ["#7fa6bd", "#a9c8d8", "#5d8aa5"] };

/** The bits, for whoever throws them (world/). */
export function makeBits() {
  const mesh = new InstancedMesh(new BoxGeometry(1, 1, 1), new MeshBasicMaterial({ toneMapped: false }), POOL);
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  mesh.frustumCulled = false;
  const bits: Bit[] = Array.from({ length: POOL }, () => ({ at: new Vector3(), speed: new Vector3(), turn: new Vector3(1, 0, 0), angle: 0, spin: 0, size: new Vector3(), age: LIES, drop: 9.8 }));
  const m = new Matrix4(), q = new Quaternion(), s = new Vector3(), color = new Color();
  const none = new Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < POOL; i++) {
    mesh.setMatrixAt(i, none);
    mesh.setColorAt(i, color.set("#fff"));
  }
  mesh.visible = false;
  let next = 0;
  let live = 0;
  const some = (a: number, b: number) => a + Math.random() * (b - a);
  return {
    mesh,
    /** Throws `count` bits up from around a spot, mostly the way of vx, vz. */
    burst(kind: Kind, x: number, y: number, z: number, wide: number, long: number, count: number, vx: number, vz: number) {
      if (eased.cut > 0 && (kind === "snow" || kind === "dust" || kind === "flakes" || kind === "clumps" || kind === "powder")) count = Math.ceil(count / 2);
      for (let k = 0; k < count; k++) {
        const i = next++ % POOL;
        const b = bits[i];
        b.at.set(x + some(-wide, wide), y + some(0, 0.1), z + some(-long, long));
        b.speed.set(vx * some(0.1, 0.6) + some(-0.8, 0.8), some(1.2, 3.4), vz * some(0.1, 0.6) + some(-0.8, 0.8));
        b.turn.set(some(-1, 1), some(-1, 1), some(-1, 1)).normalize();
        b.angle = some(0, 6);
        b.spin = some(-12, 12);
        b.drop = 9.8;
        if (kind === "clumps" || kind === "powder") {
          // Off the branches: it lets go here and there all the way up, and only falls. The fine snow takes its time.
          const light = kind === "powder";
          b.at.y += some(-0.9, 0.7);
          b.speed.set(vx * some(0, 0.25) + some(-0.3, 0.3), some(-0.3, light ? 0.3 : 0.9), vz * some(0, 0.25) + some(-0.3, 0.3));
          b.drop = light ? some(0.7, 1.8) : 9.8;
          if (light) b.size.setScalar(some(0.008, 0.022));
          else b.size.setScalar(some(0.025, 0.04 + 0.05 * Math.random() ** 3));
        } else if (kind === "ice") b.size.set(some(0.02, 0.07), some(0.012, 0.025), some(0.02, 0.06));
        else if (kind === "snow" || kind === "water") b.size.setScalar(some(0.03, kind === "snow" ? 0.09 : 0.07));
        else if (kind === "flakes") b.size.set(some(0.006, 0.02), some(0.005, 0.012), some(0.006, 0.02));
        else if (kind === "dust") b.size.set(some(0.015, 0.05), some(0.01, 0.025), some(0.015, 0.05));
        else b.size.set(some(0.08, 0.2), 0.012, 0.014);
        b.age = 0;
        mesh.setColorAt(i, color.set(COLORS[kind][k % 3]));
      }
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.visible = true;
      live = LIES;
    },
    step(dt: number, height: (x: number, z: number) => number) {
      if (live <= 0) return;
      live -= dt;
      bits.forEach((b, i) => {
        if (b.age >= LIES) return;
        b.age += dt;
        const floor = height(b.at.x, b.at.z) || 0;
        if (b.at.y > floor + 0.01 || b.speed.y > 0) {
          b.speed.y -= b.drop * dt;
          b.at.addScaledVector(b.speed, dt);
          b.angle += b.spin * dt;
          if (b.at.y <= floor + 0.01) {
            b.at.y = floor + 0.01;
            b.speed.set(0, 0, 0);
          }
        }
        const left = b.age >= LIES ? 0 : Math.min(1, (LIES - b.age) / 1.2);
        mesh.setMatrixAt(i, m.compose(b.at, q.setFromAxisAngle(b.turn, b.angle), s.copy(b.size).multiplyScalar(left)));
      });
      mesh.instanceMatrix.needsUpdate = true;
      if (live <= 0) mesh.visible = false;
    },
  };
}
export type Bits = ReturnType<typeof makeBits>;

export function FlyingBits({ bits, height }: { bits: Bits; height: () => ((x: number, z: number) => number) | undefined }) {
  const mesh = useMemo(() => bits.mesh, [bits]);
  useFrame((_, delta) => {
    const h = height();
    if (h) bits.step(Math.min(delta, 0.05), h);
  });
  useEffect(() => () => void mesh.dispose(), [mesh]);
  return <primitive object={mesh} />;
}
