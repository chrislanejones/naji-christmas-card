// The winter sky and the country round the farm: a late December afternoon in Virginia. The card lies on its green table
// until the farm pops up. Then the afternoon comes in round it, and goes again as the camera climbs over the words.
// The sky, the hills and the trees far off are one shader on what the farm leaves empty, so they cost no triangles. The
// card lies in the snow, cream face and green edge and all, and that snow is a ring of real ground (makeMeadow).
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import {
  AdditiveBlending, BufferAttribute, BufferGeometry, Color, DoubleSide, LinearMipmapLinearFilter, Matrix4, Mesh, RepeatWrapping, ShaderMaterial,
  TextureLoader, Vector2, Vector3, type PerspectiveCamera, type Texture,
} from "three";
import { AIR, SEEN, air } from "./air";
import { SPREAD, Y } from "./card";
import type { Farmland } from "./explore";
import { LANE, makeHouse } from "./house";
import { show, TIME } from "./show";
import { eased, level, strong } from "./quality";

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

const NOISE = /* glsl */ `
  float hash(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
  float drift(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }`;

const TALL = 0.1994; // how high the picture of the mountains reaches: up for each step out, as tools/ridge.py made it

function makeDome(table: string) {
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const uniforms = { uAir: air, uTime: { value: 0 }, uFar: { value: 1 }, uReal: { value: 0 }, uRidges: { value: null as Texture | null }, uWide: { value: 1 }, uBack: { value: new Matrix4() }, uTable: { value: new Color(table).convertLinearToSRGB() } };
  const material = new ShaderMaterial({
    uniforms,
    depthWrite: false,
    vertexShader: /* glsl */ `
      uniform mat4 uBack;
      varying vec3 vWay;
      void main() {
        vec4 far = uBack * vec4(position.xy, 1.0, 1.0);
        vWay = far.xyz / far.w - cameraPosition;
        gl_Position = vec4(position.xy, 1.0, 1.0); // behind everything, so only the empty part is painted
      }`,
    fragmentShader: /* glsl */ `
      ${AIR}
      ${NOISE}
      uniform float uAir, uTime, uFar, uReal, uWide;
      uniform sampler2D uRidges;
      uniform vec3 uTable;
      varying vec3 vWay;
      const float TALL = ${TALL.toFixed(4)};
      /** A row of firs along the horizon, n of them all the way round: how much of this spot they cover. */
      float firs(float round, float up, float n, float foot, float tall, float px) {
        float x = round * n, i = floor(x), own = hash(vec2(mod(i, n), n));
        float clump = smoothstep(0.25, 0.7, drift(vec2(round * n / 17.0, n)));
        float high = tall * (0.35 + 0.65 * own) * mix(0.35, 1.0, clump);
        float t = (foot + high - up) / high; // 0 at its tip, 1 at its foot
        float f = (x - i - 0.5 + 0.3 * (own - 0.5)) * 6.2832 / n; // sideways, as big as up is
        float wide = high * 0.27 * t * (0.72 + 0.28 * fract(t * 4.0)); // its boughs hang in tiers
        float tree = smoothstep(-px, px, wide - abs(f)) * step(0.0, t);
        float wood = foot + tall * 0.24 * clump * (0.7 + 0.6 * drift(vec2(round * n * 1.3, 3.0))); // the wood behind them
        return max(tree, smoothstep(-px, px, wood - up));
      }
      void main() {
        vec3 way = normalize(vWay);
        float up = way.y / max(length(way.xz), 0.001);
        float px = max(length(fwidth(way)), 0.0004);
        vec3 c = skyOf(way);
        float warm = 0.5 + 0.5 * dot(normalize(way.xz + 1e-5), normalize(SEEN.xz));
        if (up > -0.02) {
          // Thin clouds, drawn out by the wind.
          vec2 at = way.xz / (max(way.y, 0.0) + 0.16);
          at = vec2(at.x * 0.8 + at.y * 0.6, at.y * 0.8 - at.x * 0.6);
          at.x += uTime * 0.006;
          float wisps = drift(at * vec2(0.7, 2.6) + 1.7 * drift(at * 0.8));
          ${level > 0 ? "wisps = 0.6 * wisps + 0.27 * drift(at * vec2(1.9, 8.0) + 5.0) + 0.13 * drift(at * vec2(5.0, 19.0));" : ""}
          c = mix(c, mix(vec3(0.95, 0.97, 0.99), vec3(1.0, 0.95, 0.88), warm), 0.62 * smoothstep(${level > 0 ? "0.45, 0.8" : "0.3, 1.0"}, wisps) * smoothstep(0.03, 0.22, up));
          // The sun: small, soft, and only a little glow round it.
          float near = max(0.0, dot(way, SEEN));
          c += (1.0 - c) * (0.95 * smoothstep(0.99978, 0.99990, near) + 0.5 * pow(near, 900.0) + 0.22 * pow(near, 60.0)) * vec3(1.0, 0.96, 0.86);
          if (uFar > 0.0) {
          // The Blue Ridge (tools/ridge.py), and two rows of firs, each paler the further off it is.
          vec3 open = c;
          float a = atan(way.x, way.z), round = a / 6.2832 + 0.5;
          vec3 haze = mix(c, HORIZON, 0.35 * warm);
          if (uReal > 0.0 && up < TALL) {
            // How big a spot is on the picture is worked out here, as the usual way leaves a seam where it meets itself.
            vec4 ridge = textureLod(uRidges, vec2(1.0 - round, max(up, 0.0) / TALL), max(0.0, log2(px * uWide / 6.2832)));
            vec3 land = mix(ridge.rgb, haze, 0.10 + 0.22 * warm + 0.35 * (1.0 - smoothstep(0.0, 0.035, up)));
            c = mix(c, land, ridge.a * uReal);
          }
          if (uReal < 1.0) {
          // Until the picture is there: plain hills.
          float plain = 1.0 - uReal;
          float far = 0.062 + 0.020 * sin(a * 3.0 + 1.0) + 0.012 * sin(a * 7.0 + 2.0) + 0.004 * sin(a * 17.0);
          float close = 0.036 + 0.014 * sin(a * 4.0 + 4.0) + 0.007 * sin(a * 9.0) + 0.002 * sin(a * 31.0);
          c = mix(c, mix(SHADED, haze, 0.45), plain * smoothstep(-px, px, far - up));
          c = mix(c, mix(mix(SHADED, TREES, 0.45), haze, 0.38), plain * smoothstep(-px, px, close - up));
          }
          c = mix(c, mix(TREES, haze, 0.42), firs(round, up, 420.0, 0.006, 0.034, px));
          c = mix(c, mix(TREES * 0.86, haze, 0.14), firs(round, up, 230.0, -0.004, 0.056, px));
          c = mix(open, c, uFar);
          }
          c = mix(c, mix(SNOWS, HORIZON, 0.45 * warm), 0.6 * (1.0 - smoothstep(-0.004, 0.022, up))); // mist along the ground
        }
        if (up < 0.0005) {
          // The snow the card lies on: soft drifts, lost in the mist further off.
          vec2 at = cameraPosition.xz + way.xz * (cameraPosition.y + 1.2) / max(-way.y, 0.002);
          float drifts = drift(at * vec2(0.05, 0.11)) * 0.65 + drift(at * 0.3) * 0.35;
          vec3 snow = mix(mix(SNOWS, HORIZON, 0.35 * warm), mix(SNOWS, SHADED, 0.16 * smoothstep(0.35, 0.8, drifts)), smoothstep(0.02, 0.2, -up));
          c = mix(c, snow, 1.0 - smoothstep(-0.006, 0.0005, up));
        }
        c += (hash(gl_FragCoord.xy) - 0.5) / 255.0; // no bands
        gl_FragColor = vec4(mix(uTable, c, uAir), 1.0);
      }`,
  });
  const mesh = new Mesh(g, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 50; // after the farm
  if (level > 0) new TextureLoader().load(`${import.meta.env.BASE_URL}blue-ridge.webp`, (picture) => {
    picture.wrapS = RepeatWrapping;
    picture.minFilter = LinearMipmapLinearFilter;
    uniforms.uRidges.value = picture;
    uniforms.uWide.value = picture.image.width;
  }, undefined, () => undefined); // without it the plain hills stay
  const drop = () => uniforms.uRidges.value?.dispose();
  return { mesh, uniforms, drop };
}

/** How much of the snow round the card there is: all of it down beside him, none from up high, where the sky paints it. */
const near = { value: 0 };
/** And how much of the neighbors: none on a device that drops frames. */

const SIDE = 14; // points along each side of the card
const RINGS = [-0.12, 2, 5, 10, 18, 45, 380]; // meters out from its edge
const LIES = Y.outer - Y.outerT * 0.6; // it has sunk in a little, so its green side still shows

/** The snow round the card. The card itself lies on it, with its cream face and its green edge all round the farm. */
function makeMeadow() {
  const [x0, x1, z0, z1] = [SPREAD.x - SPREAD.w / 2, SPREAD.x + SPREAD.w / 2, SPREAD.z - SPREAD.h / 2, SPREAD.z + SPREAD.h / 2];
  const corners = [[x0, z0], [x0, z1], [x1, z1], [x1, z0]];
  const at: number[] = [], index: number[] = [], round = SIDE * 4;
  for (let i = 0; i < round; i++) {
    const [ax, az] = corners[Math.floor(i / SIDE)], [bx, bz] = corners[(Math.floor(i / SIDE) + 1) % 4], t = (i % SIDE) / SIDE;
    const x = ax + (bx - ax) * t, z = az + (bz - az) * t;
    const long = Math.hypot(x - SPREAD.x, z - SPREAD.z), wx = (x - SPREAD.x) / long, wz = (z - SPREAD.z) / long;
    RINGS.forEach((out, k) => {
      const px = x + wx * out, pz = z + wz * out;
      const swell = 0.35 * Math.sin(px * 0.13 + 1) * Math.cos(pz * 0.11) * smooth(1, 14, out) * (1 - smooth(60, 300, out));
      at.push(px, LIES + swell, pz);
      if (!k) return;
      const a = i * RINGS.length + k, b = ((i + 1) % round) * RINGS.length + k;
      index.push(a - 1, a, b, a - 1, b, b - 1);
    });
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(at), 3));
  g.setIndex(index);
  g.computeVertexNormals();
  const material = new ShaderMaterial({
    uniforms: { uNear: near },
    transparent: true, // it comes in over the table
    side: DoubleSide,
    vertexShader: /* glsl */ `
      varying vec3 vAt, vN;
      void main() {
        vN = normal;
        vAt = position;
        gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      ${AIR}
      ${NOISE}
      ${LANE}
      uniform float uNear;
      varying vec3 vAt, vN;
      void main() {
        vec3 way = vAt - cameraPosition;
        float far = length(way);
        float warm = 0.5 + 0.5 * dot(normalize(way.xz + 1e-5), normalize(SEEN.xz));
        vec3 n = normalize(vN);
        float light = clamp(dot(n.y < 0.0 ? -n : n, SUN) / SUN.y, 0.6, 1.15);
        vec3 c = mix(SHADED, SNOWS * vec3(1.0, 0.992, 0.978), smoothstep(0.6, 1.0, light));
        float drifts = drift(vAt.xz * vec2(0.22, 0.5)) * 0.6 + drift(vAt.xz * 1.3) * 0.4 * (1.0 - smoothstep(20.0, 60.0, far));
        c = mix(c, SHADED, 0.22 * smoothstep(0.45, 0.8, drifts));
        c = mix(c, mix(SNOWS, HORIZON, 0.35 * warm), smoothstep(15.0, 130.0, far));
        // The neighbors' gravel, plowed: the snow heaped along it, two tracks, and snow left between them (house.ts).
        vec2 track = lane(vAt.xz);
        if (track.x < 2.0) {
          float px = max(fwidth(track.x), 0.02), rag = track.x + 0.35 * (drift(vAt.xz * 1.7) - 0.5);
          float stones = drift(vAt.xz * 7.0) * 0.6 + drift(vAt.xz * 19.0) * 0.4;
          vec3 gravel = mix(vec3(0.56, 0.52, 0.47), vec3(0.74, 0.70, 0.64), mix(0.5, stones, 1.0 - smoothstep(12.0, 45.0, far)));
          float left = 0.34 * (1.0 - smoothstep(0.1, 0.75, track.y + 0.5 * (drift(vAt.xz * 2.3) - 0.5)));
          gravel = mix(mix(gravel, SNOWS, left), HORIZON, 0.35 * smoothstep(25.0, 130.0, far));
          c = mix(c, SHADED * 0.96, 0.55 * (1.0 - smoothstep(0.0, 0.5 + px, abs(rag - 0.25))));
          c = mix(c, vec3(0.97, 0.98, 1.0), 0.6 * (1.0 - smoothstep(0.0, 0.45 + px, abs(rag - 0.8))));
          c = mix(gravel, c, smoothstep(-px, px, rag));
        }
        // The card's own shade on it, longer on the side away from the sun.
        vec2 past = abs(vAt.xz + SUN.xz * 0.35 - vec2(${SPREAD.x.toFixed(1)}, ${SPREAD.z.toFixed(1)})) - vec2(${(SPREAD.w / 2).toFixed(1)}, ${(SPREAD.h / 2).toFixed(1)});
        c *= mix(vec3(0.62, 0.69, 0.79), vec3(1.0), smoothstep(-0.25, 0.4, length(max(past, 0.0)) + min(max(past.x, past.y), 0.0)));
        gl_FragColor = vec4(c, uNear);
      }`,
  });
  const mesh = new Mesh(g, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;
  return mesh;
}

/** Light in the lens: a soft bloom on the sun, and a few faint rings of it across the picture. Gone behind the barn. */
function makeFlare() {
  // Each: how far along the line from the sun through the middle (0 the sun, 1 the middle), how big, which look, how strong.
  const spots = [[0, 0.55, 0, 0.26], [0.55, 0.05, 1, 0.09], [1.28, 0.09, 1, 0.07], [1.62, 0.035, 1, 0.12], [2.05, 0.17, 2, 0.06]];
  const corner: number[] = [], spot: number[] = [], index: number[] = [];
  spots.forEach((s, i) => {
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      corner.push(x, y, 0);
      spot.push(...s);
    }
    index.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
  });
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(corner), 3));
  g.setAttribute("spot", new BufferAttribute(new Float32Array(spot), 4));
  g.setIndex(index);
  const uniforms = { uSun: { value: new Vector2() }, uAspect: { value: 1 }, uMuch: { value: 0 } };
  const material = new ShaderMaterial({
    uniforms, transparent: true, depthTest: false, depthWrite: false, blending: AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute vec4 spot;
      uniform vec2 uSun;
      uniform float uAspect;
      varying vec2 vAt;
      varying vec2 vKind;
      void main() {
        vAt = position.xy;
        vKind = spot.zw;
        gl_Position = vec4(uSun * (1.0 - spot.x) + position.xy * spot.y * vec2(1.0 / uAspect, 1.0) * min(1.0, uAspect), 0.0, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uMuch;
      varying vec2 vAt;
      varying vec2 vKind;
      void main() {
        float r = length(vAt);
        if (r > 1.0) discard;
        vec3 c;
        if (vKind.x < 0.5) c = vec3(1.0, 0.86, 0.62) * (pow(1.0 - r, 3.0) + 0.25 * pow(max(0.0, 1.0 - abs(vAt.y) * 26.0), 2.0) * (1.0 - r));
        else if (vKind.x < 1.5) c = vec3(1.0, 0.80, 0.55) * (0.55 + 0.45 * smoothstep(0.4, 0.95, r)) * (1.0 - smoothstep(0.9, 1.0, r));
        else c = mix(vec3(1.0, 0.7, 0.4), vec3(0.5, 0.75, 1.0), smoothstep(0.78, 0.95, r)) * smoothstep(0.66, 0.84, r) * (1.0 - smoothstep(0.86, 1.0, r));
        gl_FragColor = vec4(c * vKind.y * uMuch, 1.0);
      }`,
  });
  const mesh = new Mesh(g, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 1000;
  mesh.visible = false;
  return { mesh, uniforms };
}

type Look = {
  /** Riding him, or looking at him: out on the farm all the time. */
  out: boolean;
  land: () => Farmland | null;
  /** Where Naji is: he can stand in the sun's way too. */
  him: { current: { at: Vector3 } };
};
type Props = Look & { table: string };

function makeSky(table: string) {
  const dome = makeDome(table), meadow = makeMeadow(), flare = strong ? makeFlare() : null;
  const [house, plain] = makeHouse(LIES);
  const all = flare ? [dome.mesh, meadow, house.mesh, plain.mesh, flare.mesh] : [dome.mesh, meadow, house.mesh, plain.mesh];
  const way = new Vector3();
  let here = 1, plainly = 0; // how much of the neighbors there is, and of their plain copy
  return {
    all,
    /** Returns true while it is still changing. */
    step(cam: PerspectiveCamera, aspect: number, delta: number, { out, land, him }: Look) {
      cam.updateMatrixWorld();
      // The afternoon comes in as the farm pops up, with the neighbors in it, and stays for every view after that:
      // the greeting from above, About, and riding. Only the closed card lies on the table.
      const want = out || show.state === "done" ? 1 : show.state === "playing" ? smooth(0.35, TIME.grow + 0.5, show.t) : 0;
      const most = show.manual ? 1 : Math.min(0.05, delta) * 1.5;
      air.value += Math.max(-most, Math.min(most, want - air.value));
      near.value = air.value;
      dome.mesh.visible = air.value > 0.002;
      // What is far off goes when frames get slow, and comes back when they don't: first the neighbors get plainer, then they go, and the hills with them (quality.ts).
      const ease = show.manual ? 1 : Math.min(0.05, delta) * 1.2;
      const toward = (now: number, to: number) => now + Math.max(-ease, Math.min(ease, to - now));
      const u = dome.uniforms;
      u.uFar.value = toward(u.uFar.value, eased.cut < 2 ? 1 : 0);
      if (u.uRidges.value) u.uReal.value = toward(u.uReal.value, 1);
      here = toward(here, eased.cut < 1 ? 1 : 0);
      // The plain copy is all there behind the real one before that fades, and until it is back.
      plainly = eased.cut === 1 && here > 0 ? 1 : eased.cut === 0 && here === 1 ? 0 : eased.cut === 0 ? plainly : toward(plainly, eased.cut < 2 ? 1 : 0);
      house.shown.value = near.value * here;
      plain.shown.value = near.value * plainly;
      meadow.visible = near.value > 0.002;
      // Once it is all there it is drawn like any ground.
      meadow.material.depthWrite = near.value > 0.5;
      for (const { mesh, shown } of [house, plain]) {
        mesh.visible = shown.value > 0.002;
        mesh.material.depthWrite = shown.value > 0.02;
      }
      dome.uniforms.uTime.value += Math.min(0.1, delta);
      dome.uniforms.uBack.value.multiplyMatrices(cam.matrixWorld, cam.projectionMatrixInverse);
      if (flare) {
        // Is anything between the camera and the sun? The barn, a tree, a hill, or him.
        const { x, y, z } = cam.position, ground = land();
        way.copy(SEEN).multiplyScalar(100).add(cam.position).project(cam);
        let clear = air.value > 0.3 && way.z < 1 && Math.abs(way.x) < 1.25 && Math.abs(way.y) < 1.25;
        for (let far = 0; clear && ground && far < 34; far += 0.6) {
          const px = x + SEEN.x * far, py = y + SEEN.y * far, pz = z + SEEN.z * far;
          if (py < 6.5 && ground.inBarn(px, pz, 0.3)) clear = false;
          if (py < 4.2 && ground.inTree(px, pz)) clear = false;
          if (py < ground.height(px, pz)) clear = false;
          if (Math.hypot(px - him.current.at.x, pz - him.current.at.z) < 0.9 && py < him.current.at.y + 2.1) clear = false;
        }
        const f = flare.uniforms;
        const much = clear ? air.value * (1 - smooth(0.85, 1.2, Math.max(Math.abs(way.x), Math.abs(way.y)))) : 0;
        f.uMuch.value += (much - f.uMuch.value) * Math.min(1, delta * 7);
        if (clear) f.uSun.value.set(way.x, way.y);
        f.uAspect.value = aspect;
        flare.mesh.visible = f.uMuch.value > 0.01 && eased.cut < 2;
      }
      return air.value !== want;
    },
    drop() {
      dome.drop();
      for (const mesh of all) {
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
    },
  };
}

export function Sky({ table, ...look }: Props) {
  const sky = useMemo(() => makeSky(table), [table]);
  useEffect(() => () => sky.drop(), [sky]);
  // After the camera has been placed (world/Farm.tsx).
  useFrame(({ camera, size, invalidate }, delta) => {
    if (sky.step(camera as PerspectiveCamera, size.width / Math.max(1, size.height), delta, look)) invalidate();
  }, -0.4);
  return sky.all.map((mesh) => <primitive key={mesh.id} object={mesh} />);
}
