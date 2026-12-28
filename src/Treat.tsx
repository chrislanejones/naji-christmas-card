// The hidden treat: the first bale he breaks had a carrot in it. It turns in a glowing blue ring, the way
// things to pick up do in old video games, until he walks into it. Fetched with the ball and the TV
// (treats() in quality.ts). The ring is one flat picture that always faces you, the carrot about 500 triangles.
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import { CanvasTexture, ConeGeometry, Group, LatheGeometry, Mesh, MeshBasicMaterial, MeshLambertMaterial, SRGBColorSpace, Sprite, SpriteMaterial, Vector2, Vector3 } from "three";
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

const LONG = 0.62, WIDE = 0.13, LINES = 9;
/** Half its thickness, this far up from its tip (0 to 1): round shoulders, and a little pinched at each ridge. */
const thick = (up: number) => WIDE * Math.min(1, (0.02 + up) / 0.9) ** 0.8 * Math.sqrt(Math.min(1, (1 - up) / 0.09)) * (1 - 0.045 * Math.cos(up * LINES * 2 * Math.PI) ** 8);

/** Its skin, once round: the short dark lines across it that carrots have in cartoons, each with a light edge under it. */
function skin() {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d")!;
  const base = g.createLinearGradient(0, 0, 0, 256);
  base.addColorStop(0, "#c94f08");
  base.addColorStop(0.12, "#ea6a10");
  base.addColorStop(1, "#f47d1c");
  g.fillStyle = base;
  g.fillRect(0, 0, 256, 256);
  g.lineCap = "round";
  for (let line = 1; line < LINES; line++) for (let k = 0; k < 3; k++) {
    // Three to a ridge, some long and some short, never one under the other. They bow down in the middle.
    const x = ((k + (line % 2) * 0.5 + 0.13 * Math.sin(line * 5 + k * 3)) / 3) * 256, y = (line / LINES) * 256, long = 24 + 12 * Math.sin(line * 3 + k * 5);
    for (const over of [-256, 0, 256]) for (const [color, down, wide] of [["#ffa64d", 5, 3], ["#8f3606", 0, 5]] as const) {
      g.strokeStyle = color;
      g.lineWidth = wide;
      g.beginPath();
      g.moveTo(x + over - long, y + down - 2);
      g.quadraticCurveTo(x + over, y + down + 4, x + over + long, y + down - 2);
      g.stroke();
    }
  }
  const map = new CanvasTexture(c);
  map.colorSpace = SRGBColorSpace;
  return map;
}

function makeTreat() {
  const map = ring();
  const halo = new Sprite(new SpriteMaterial({ map, transparent: true, depthWrite: false, toneMapped: false }));
  halo.scale.setScalar(1.35);
  const orange = skin();
  // It glows a little by itself, so it is bright in the barn's shade too, and the sun still makes it round.
  const paint = [
    new MeshLambertMaterial({ map: orange, emissive: "#ffffff", emissiveMap: orange, emissiveIntensity: 0.35 }),
    new MeshBasicMaterial({ color: "#3f9a45", toneMapped: false }),
    new MeshBasicMaterial({ color: "#57b552", toneMapped: false }),
  ];
  const rings = Array.from({ length: LINES * 2 + 1 }, (_, i) => i / (LINES * 2)).concat(0.97, 0.985).sort((p, q) => p - q);
  const shapes = [new LatheGeometry(rings.map((up) => new Vector2(up === 1 ? 0 : thick(up), (up - 0.5) * LONG)), 12), new ConeGeometry(0.028, 0.3, 4)];
  // The rings are not evenly spaced, so the picture is laid on by height.
  const uv = shapes[0].getAttribute("uv"), at = shapes[0].getAttribute("position");
  for (let i = 0; i < uv.count; i++) uv.setY(i, at.getY(i) / LONG + 0.5);
  const carrot = new Group();
  carrot.add(new Mesh(shapes[0], paint[0]));
  for (const [i, lean] of [-0.6, -0.3, 0, 0.3, 0.6].entries()) {
    const leaf = new Mesh(shapes[1], paint[1 + (i % 2)]);
    leaf.position.set(lean * 0.16, 0.44 - Math.abs(lean) * 0.08, i % 2 ? 0.02 : -0.02);
    leaf.rotation.set(i % 2 ? 0.25 : -0.2, 0, -lean);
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
  const turn = (dt: number, eye: Vector3) => {
    if (!all.visible) return;
    age += dt;
    const out = Math.min(1, age / 0.35);
    all.scale.setScalar(Math.max(0.01, out * (1 + 0.25 * Math.sin(out * Math.PI))));
    all.position.copy(spot);
    all.position.y += Math.sin(age * 2.4) * 0.06;
    halo.position.copy(all.position).sub(eye).setLength(0.35); // behind the carrot, wherever you look from
    spin.rotation.y = age * 2.6;
    halo.material.opacity = 0.86 + 0.14 * Math.sin(age * 5);
  };
  const drop = () => {
    map.dispose();
    orange.dispose();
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
  useFrame(({ camera }, delta) => turn(Math.min(delta, 0.05), camera.position));
  return <primitive object={all} />;
}
