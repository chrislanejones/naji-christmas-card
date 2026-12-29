// The barn's corner: a big 1990s TV on a wooden cabinet, with one game in it (tvGame.ts, fetched when it starts). It shows its title. When Naji
// stops in front of it (watch.ts), the game takes over the screen (page/Arcade.tsx). It can't be turned off, and the cabinet doesn't open (the controllers must be in there). The picture is
// drawn pixel by pixel, so there is nothing to download but this code, and only the fastest devices
// fetch even that, once Explore is pressed (treats() in quality.ts).
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import {
  AdditiveBlending, BoxGeometry, BufferGeometry, CanvasTexture, CylinderGeometry, DoubleSide, Float32BufferAttribute, Group, Mesh,
  MeshBasicMaterial, NearestFilter, PlaneGeometry, ShaderMaterial, SRGBColorSpace,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { popUp } from "./pop";
import type { SceneData } from "./scene";
import { HIGH, title, WIDE } from "./tvArt";
import { LIGHT, watch } from "./watch";

/** Where it stands in the barn, by the doors on the empty side, and how it is turned to the room. */
const SPOT = { u: 1.72, v: 2.42, turn: -0.5 };
const CABINET = { wide: 1.36, tall: 0.6, deep: 0.62 };
const TV = { wide: 1.24, tall: 1.02, deep: 0.3 };
const SCREEN = { wide: 1.0, tall: 0.75, up: 0.075 };

// ---------------------------------------------------------------- the picture

function titleScreen() {
  const canvas = document.createElement("canvas");
  canvas.width = WIDE;
  canvas.height = HIGH;
  title(canvas.getContext("2d")!, 0);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.magFilter = NearestFilter;
  map.anisotropy = 8;
  return map;
}

// ---------------------------------------------------------------- the set

const paint = (shape: BufferGeometry, r: number, g: number, b: number) => {
  const plain = shape.index ? shape.toNonIndexed() : shape;
  plain.deleteAttribute("uv");
  const n = plain.getAttribute("normal");
  const color: number[] = [];
  for (let i = 0; i < n.count; i++) {
    // Lit from above and in front, like the painted barn.
    const light = 0.62 + 0.36 * Math.max(0, n.getZ(i)) + 0.5 * Math.max(0, n.getY(i)) - 0.3 * Math.max(0, -n.getY(i));
    color.push(r * light, g * light, b * light);
  }
  plain.setAttribute("color", new Float32BufferAttribute(color, 3));
  return plain;
};

function furniture() {
  const parts: BufferGeometry[] = [];
  const block = (w: number, h: number, d: number, x: number, y: number, z: number, [r, g, b]: number[]) =>
    parts.push(paint(new BoxGeometry(w, h, d), r, g, b).translate(x, y, z));
  const wood = [0.3, 0.13, 0.045], dark = [0.17, 0.07, 0.025], brass = [0.75, 0.5, 0.16];
  const shell = [0.05, 0.05, 0.056], edge = [0.085, 0.085, 0.095];
  // The cabinet: a top that overhangs, a plinth, two shut doors with raised panels and round knobs.
  const { wide, tall, deep } = CABINET;
  const front = deep / 2;
  block(wide, tall - 0.12, deep - 0.04, 0, tall / 2, -0.02, wood);
  block(wide + 0.08, 0.05, deep + 0.05, 0, tall - 0.025, 0, wood);
  block(wide - 0.06, 0.07, deep - 0.08, 0, 0.035, 0, dark);
  for (const side of [-1, 1]) {
    const x = (side * wide) / 4;
    block(wide / 2 - 0.05, tall - 0.2, 0.025, x, tall / 2 - 0.005, front - 0.03, dark);
    block(wide / 2 - 0.07, tall - 0.22, 0.03, x, tall / 2 - 0.005, front - 0.025, wood);
    block(wide / 2 - 0.2, tall - 0.35, 0.03, x, tall / 2 - 0.005, front - 0.012, [0.36, 0.165, 0.06]);
    parts.push(paint(new CylinderGeometry(0.022, 0.016, 0.04, 6).rotateX(Math.PI / 2), brass[0], brass[1], brass[2]).translate(side * 0.065, tall / 2, front + 0.02));
  }
  // The TV: a frame round the glass, a deep back that narrows, a chin with a grille and buttons.
  const middle = tall + 0.03 + TV.tall / 2;
  const glass = middle + SCREEN.up;
  const face = 0.24;
  const rim = (TV.wide - SCREEN.wide) / 2;
  const over = TV.tall / 2 - SCREEN.up - SCREEN.tall / 2;
  const chin = TV.tall / 2 + SCREEN.up - SCREEN.tall / 2;
  for (const side of [-1, 1]) block(rim, TV.tall, TV.deep, side * (TV.wide / 2 - rim / 2), middle, face - TV.deep / 2, shell);
  block(SCREEN.wide, over, TV.deep, 0, middle + TV.tall / 2 - over / 2, face - TV.deep / 2, shell);
  block(SCREEN.wide, chin, TV.deep, 0, middle - TV.tall / 2 + chin / 2, face - TV.deep / 2, shell);
  block(SCREEN.wide, SCREEN.tall, 0.02, 0, glass, face - 0.09, [0.01, 0.01, 0.012]);
  // The step just inside the frame.
  for (const side of [-1, 1]) {
    block(0.02, SCREEN.tall, 0.05, side * (SCREEN.wide / 2 - 0.01), glass, face - 0.035, edge);
    block(SCREEN.wide, 0.02, 0.05, 0, glass + side * (SCREEN.tall / 2 - 0.01), face - 0.035, edge);
    block(0.1, 0.03, 0.3, side * 0.4, tall + 0.015, 0.05, [0.02, 0.02, 0.022]); // feet
  }
  const back = new BoxGeometry(TV.wide - 0.06, TV.tall - 0.06, 0.42);
  const p = back.getAttribute("position");
  for (let i = 0; i < p.count; i++) if (p.getZ(i) < 0) p.setXY(i, p.getX(i) * 0.55, p.getY(i) * 0.62 - 0.08);
  parts.push(paint(back, shell[0], shell[1], shell[2]).translate(0, middle, face - TV.deep - 0.2));
  const low = middle - TV.tall / 2 + chin / 2;
  for (let i = 0; i < 9; i++) block(0.012, chin * 0.5, 0.012, -0.5 + i * 0.03, low, face + 0.002, [0.012, 0.012, 0.014]);
  for (let i = 0; i < 5; i++) block(0.045, 0.02, 0.016, 0.12 + i * 0.065, low, face + 0.004, edge);
  block(0.06, 0.05, 0.02, 0.52, low, face + 0.005, edge);
  block(0.014, 0.014, 0.016, 0.46, low, face + 0.006, [2.2, 0.12, 0.08]); // on, for ever
  // Rabbit ears.
  for (const side of [-1, 1]) {
    parts.push(paint(new CylinderGeometry(0.006, 0.008, 0.62, 6).translate(0, 0.31, 0).rotateZ(side * -0.55), 0.55, 0.56, 0.6).translate(side * 0.03, middle + TV.tall / 2 + 0.03, -0.12));
  }
  block(0.16, 0.05, 0.1, 0, middle + TV.tall / 2 + 0.02, -0.12, shell);
  return { set: mergeGeometries(parts), glass, face };
}

/** The glass bulges, and its picture has scan lines, a soft edge and the V-hold line that never settles. */
function screenPaint(calm: boolean, time: { value: number }) {
  const material = popUp(new MeshBasicMaterial({ map: titleScreen(), toneMapped: false }), "barn");
  const fold = material.onBeforeCompile;
  material.onBeforeCompile = (shader, gl) => {
    fold.call(material, shader, gl);
    shader.uniforms.uTv = time;
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uTv;").replace(
      "#include <map_fragment>",
      /* glsl */ `
      vec2 tube = vMapUv - 0.5;
      tube *= 1.0 + 0.09 * dot(tube, tube) * 2.0;
      vec2 at = tube + 0.5;
      // The line climbs the screen, bright under a dark band, and pulls the picture sideways as it goes by.
      float line = fract(uTv * 0.17) * 1.3 - 0.15;
      float off = at.y - line;
      float band = smoothstep(0.075, 0.0, abs(off));
      at.x += band * 0.02 * sin(off * 70.0) + 0.0007 * sin(at.y * 40.0 + uTv * 6.0);
      vec3 shown = vec3(texture2D(map, at + vec2(0.0016, 0.0)).r, texture2D(map, at).g, texture2D(map, at - vec2(0.0016, 0.0)).b);
      // PRESS START comes and goes, once a second and a bit.
      if (at.y < 0.125 && at.y > 0.03 && at.x > 0.235 && at.x < 0.765) shown = mix(shown, vec3(0.002, 0.002, 0.008), step(0.62, fract(uTv * 0.8)));
      shown = shown * 1.25 + vec3(0.012, 0.014, 0.022);
      shown *= mix(1.0, 0.45, smoothstep(0.07, 0.02, abs(off - 0.045)));
      shown += vec3(0.5, 0.55, 0.62) * smoothstep(0.012, 0.0, abs(off));
      // Scan lines fade out where they are too fine to draw, or they would crawl.
      float fine = clamp(1.0 - fwidth(at.y) * 192.0 * 0.9, 0.0, 1.0);
      shown *= 1.0 - 0.3 * fine * (0.5 + 0.5 * cos(at.y * 192.0 * 6.28318));
      vec2 rim = smoothstep(vec2(0.5), vec2(0.455), abs(tube));
      shown *= rim.x * rim.y * (1.0 - 0.7 * dot(tube, tube));
      shown += 0.05 * smoothstep(0.25, 0.0, length(tube - vec2(-0.27, 0.3))); // the window in the glass
      diffuseColor.rgb *= shown;`,
    );
  };
  material.customProgramCacheKey = () => `barn-tv-${calm}`;
  return material;
}

export default function BarnTv({ scene, calm, onPlaced }: { scene: SceneData; calm: boolean; onPlaced: (x: number, z: number, radius: number) => void }) {
  const { tv, tick, x, z, way, high, drop } = useMemo(() => {
    const time = { value: 1 };
    const [bx, , bz] = scene.spots.barn as number[];
    const angle = scene.spots.barnAisle as number;
    // Built facing us, then turned and stood in its corner. The turn goes into the points, because the
    // farm's folding (pop.ts) only knows parts that are moved.
    const stand = (shape: BufferGeometry) => shape.rotateY(SPOT.turn).translate(SPOT.u, 0, -SPOT.v).rotateY(angle).translate(bx, 0, bz);
    const { set, glass, face } = furniture();
    const bulge = new PlaneGeometry(SCREEN.wide - 0.02, SCREEN.tall - 0.02, 8, 6);
    const p = bulge.getAttribute("position");
    for (let i = 0; i < p.count; i++) p.setZ(i, 0.05 * (1 - (p.getX(i) / SCREEN.wide) ** 2 * 2 - (p.getY(i) / SCREEN.tall) ** 2 * 2));
    bulge.translate(0, glass, face - 0.065);
    const glow = new PlaneGeometry(2.1, 1.5).rotateX(-Math.PI / 2).translate(0, 0.045, 1.0);
    const soft = glowPicture();
    const paints = [
      popUp(new MeshBasicMaterial({ vertexColors: true, toneMapped: false }), "barn"),
      screenPaint(calm, time),
      popUp(new MeshBasicMaterial({ map: soft, transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false }), "barn"),
    ];
    const tv = new Group();
    [set, bulge, glow].forEach((shape, i) => {
      const mesh = new Mesh(stand(shape), paints[i]);
      mesh.frustumCulled = false; // the shader moves the points
      tv.add(mesh);
    });
    const c = Math.cos(angle), s = Math.sin(angle);
    const drop = () => {
      for (const shape of [set, bulge, glow]) shape.dispose();
      for (const m of paints) {
        m.map?.dispose();
        m.dispose();
      }
    };
    const at = { x: bx + SPOT.u * c - SPOT.v * s, z: bz - (SPOT.u * s + SPOT.v * c) }, way = SPOT.turn + angle, high = glass;
    const tick = (delta: number) => {
      time.value = (time.value + Math.min(delta, 0.1)) % 1000;
    };
    return { tv, tick, ...at, way, high, drop };
  }, [scene, calm]);
  useEffect(() => onPlaced(x, z, 0.62), [onPlaced, x, z]);
  const spot = useMemo(() => standHere(x, z, way), [x, z, way]);
  useEffect(() => drop, [drop]);
  useEffect(() => spot.drop, [spot]);
  useEffect(() => {
    if (calm) return;
    watch.tv = { x, z, way, high };
    return () => {
      watch.tv = null;
    };
  }, [x, z, way, high, calm]);
  useFrame((_, delta) => {
    if (calm) return;
    tick(delta);
    spot.follow(Math.min(delta, 0.1));
  });
  return (
    <>
      <primitive object={tv} />
      {!calm && <primitive object={spot.light} />}
    </>
  );
}

const RING = 0.85, HIGH_UP = 2.5; // meters: the light on the floor, and how high its beam starts

/** Where he should stand to play: a beam from the roof onto a round light on the floor. It grows as he comes, and its ring fills while he stays (watch.ts). */
function standHere(x: number, z: number, way: number) {
  const uniforms = { uClose: { value: 0 }, uStay: { value: 0 }, uTime: { value: 0 } };
  const paint = (fragmentShader: string) =>
    new ShaderMaterial({
      uniforms, transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide, toneMapped: false,
      vertexShader: /* glsl */ `varying vec2 vAt; void main() { vAt = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `varying vec2 vAt; uniform float uClose, uStay, uTime;\n${fragmentShader}`,
    });
  const floor = new Mesh(new PlaneGeometry(2, 2).rotateX(-Math.PI / 2), paint(/* glsl */ `
    void main() {
      vec2 p = vAt * 2.0 - 1.0;
      float r = length(p), fine = fwidth(r), around = fract(atan(p.x, p.y) / 6.28318 + 1.0);
      float pool = (1.0 - smoothstep(0.2, 0.86, r)) * (0.22 + 0.14 * uStay);
      float ring = smoothstep(0.80 - fine, 0.80 + fine, r) * (1.0 - smoothstep(0.94 - fine, 0.94 + fine, r));
      float full = uStay > 0.0 ? step(around, uStay) : 0.0;
      float light = pool + ring * mix(0.38 + 0.08 * sin(uTime * 2.4), 1.0, full);
      gl_FragColor = vec4(vec3(1.0, 0.80, 0.42) * light * uClose, 1.0);
    }`));
  const beam = new Mesh(new CylinderGeometry(0.16, 0.86, 1, 40, 1, true).translate(0, 0.5, 0), paint(/* glsl */ `
    void main() { gl_FragColor = vec4(vec3(1.0, 0.84, 0.52) * uClose * (0.17 + 0.10 * uStay) * pow(1.0 - vAt.y, 1.3), 1.0); }`));
  const light = new Group();
  light.position.set(x + Math.sin(way) * LIGHT, 0.055, z + Math.cos(way) * LIGHT);
  light.rotation.y = way;
  floor.renderOrder = beam.renderOrder = 2;
  light.add(floor, beam);
  light.visible = false;
  return {
    light,
    follow(delta: number) {
      const ease = 1 - Math.exp(-delta * 7);
      uniforms.uClose.value += (watch.close - uniforms.uClose.value) * ease;
      uniforms.uStay.value = watch.stay;
      uniforms.uTime.value += delta;
      const { value: close } = uniforms.uClose, wide = RING * (0.35 + 0.65 * close);
      light.visible = close > 0.02;
      floor.scale.set(wide, 1, wide);
      beam.scale.set(wide, HIGH_UP, wide);
    },
    drop() {
      for (const it of [floor, beam]) {
        it.geometry.dispose();
        it.material.dispose();
      }
    },
  };
}

/** The screen's light on the floor in front of it. */
function glowPicture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const c = canvas.getContext("2d")!;
  const g = c.createRadialGradient(32, 18, 2, 32, 26, 32);
  g.addColorStop(0, "rgb(74 60 84)");
  g.addColorStop(1, "rgb(0 0 0)");
  c.fillStyle = "#000";
  c.fillRect(0, 0, 64, 64);
  c.fillStyle = g;
  c.fillRect(0, 0, 64, 64);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  return map;
}
