// The hidden treat: the first bale he breaks had a carrot in it. It turns in a glowing blue ring, the way
// things to pick up do in old video games, until he walks into it. Fetched with the ball and the TV
// (treats() in quality.ts). The ring is one flat picture that always faces you, the carrot about 60 triangles.
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import { CanvasTexture, ConeGeometry, Group, Mesh, MeshBasicMaterial, SRGBColorSpace, Sprite, SpriteMaterial, Vector3 } from "three";
import type { Farmland } from "./explore";

const REACH = 1; // meters: this near him, he has it
const WAITS = 0.7; // seconds before he can: long enough to see it
const HIGH = 0.8;

export type TreatGame = ReturnType<typeof makeTreat>["game"];

function ring() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const glow = g.createRadialGradient(64, 64, 8, 64, 64, 63);
  glow.addColorStop(0, "rgb(120 205 255 / 0.2)");
  glow.addColorStop(0.6, "rgb(60 150 255 / 0.32)");
  glow.addColorStop(0.76, "rgb(20 110 255 / 0.95)");
  glow.addColorStop(0.83, "rgb(150 225 255 / 1)");
  glow.addColorStop(0.89, "rgb(20 100 255 / 0.8)");
  glow.addColorStop(1, "rgb(20 90 255 / 0)");
  g.fillStyle = glow;
  g.fillRect(0, 0, 128, 128);
  const map = new CanvasTexture(c);
  map.colorSpace = SRGBColorSpace;
  return map;
}

function makeTreat() {
  const map = ring();
  const halo = new Sprite(new SpriteMaterial({ map, transparent: true, depthWrite: false, toneMapped: false }));
  halo.scale.setScalar(1.35);
  const paint = ["#f07a1c", "#3f9a45"].map((color) => new MeshBasicMaterial({ color, toneMapped: false }));
  const shapes = [new ConeGeometry(0.13, 0.62, 9), new ConeGeometry(0.035, 0.26, 4)];
  const carrot = new Group();
  carrot.add(new Mesh(shapes[0], paint[0]));
  carrot.children[0].rotation.x = Math.PI;
  for (const lean of [-0.45, 0, 0.45]) {
    const leaf = new Mesh(shapes[1], paint[1]);
    leaf.position.set(lean * 0.16, 0.41, 0);
    leaf.rotation.z = -lean;
    carrot.add(leaf);
  }
  carrot.rotation.z = 0.35;
  const spin = new Group().add(carrot);
  const all = new Group().add(halo, spin);
  all.visible = false;

  const spot = new Vector3();
  let found = false, age = 0;
  const game = {
    /** A bale broke here, hit this way. The first time, the treat turns up beside it. */
    show(at: Vector3, vx: number, vz: number, land: Farmland) {
      if (found || all.visible) return;
      const way = Math.atan2(vz, vx);
      const next = { x: at.x, z: at.z };
      // Ahead of him and to one side, where he can get to it.
      for (const turn of [0.7, -0.7, 1.5, -1.5, 2.4, -2.4, Math.PI]) {
        const x = at.x + Math.cos(way + turn) * 2.2, z = at.z + Math.sin(way + turn) * 2.2;
        const free = { x, z };
        if (!land.allowed(x, z) || land.inBarn(x, z, 0.6) || land.pushOut(free, 0.7)) continue;
        Object.assign(next, { x, z });
        break;
      }
      spot.set(next.x, (land.height(next.x, next.z) || 0) + HIGH, next.z);
      age = 0;
      all.visible = true;
    },
    /** He is here. True once, as he picks it up. */
    take(x: number, z: number) {
      if (!all.visible || age < WAITS || Math.hypot(x - spot.x, z - spot.z) > REACH) return false;
      all.visible = false;
      return (found = true);
    },
    /** Back in the hay. */
    reset() {
      found = all.visible = false;
    },
    spot,
    showing: () => all.visible,
  };
  const turn = (dt: number) => {
    if (!all.visible) return;
    age += dt;
    const out = Math.min(1, age / 0.35);
    all.scale.setScalar(Math.max(0.01, out * (1 + 0.25 * Math.sin(out * Math.PI))));
    all.position.copy(spot);
    all.position.y += Math.sin(age * 2.4) * 0.06;
    spin.rotation.y = age * 2.6;
    halo.material.opacity = 0.86 + 0.14 * Math.sin(age * 5);
  };
  const drop = () => {
    map.dispose();
    halo.material.dispose();
    for (const thing of [...paint, ...shapes]) thing.dispose();
  };
  return { all, game, turn, drop };
}

export default function Treat({ onGame }: { onGame: (game: TreatGame | null) => void }) {
  const { all, game, turn, drop } = useMemo(() => makeTreat(), []);
  useEffect(() => {
    onGame(game);
    return () => onGame(null);
  }, [game, onGame]);
  useEffect(() => drop, [drop]);
  useFrame((_, delta) => turn(Math.min(delta, 0.05)));
  return <primitive object={all} />;
}
