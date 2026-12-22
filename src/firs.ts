// The farm's firs, as real ones grow: rings of drooping branches round a trunk, needles along every twig and snow lying
// on top. One small picture of a branch, drawn as the farm loads, is all there is to them, so nothing more is fetched.
// They stand exactly where the file's simple ones did, as tall and as wide, and pop up with the farm the same way (pop.ts).
// Slow devices keep the simple ones.
import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  DoubleSide,
  Mesh,
  MeshBasicMaterial,
  SRGBColorSpace,
  Vector3,
} from "three";
import { popUp } from "./pop";
import { SUN } from "./air";
import { strong } from "./quality";

/** The same row of chances every time, so the trees are the same on every visit. */
function chances(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

/** One branch from above, its foot at the bottom: a twig with smaller ones off it, all needles, and snow along them. */
function branch() {
  const W = 256, H = 320, c = document.createElement("canvas");
  [c.width, c.height] = [W, H];
  const g = c.getContext("2d")!, roll = chances(77);
  g.lineCap = "round";
  const line = (x: number, y: number, u: number, v: number, wide: number, color: string) => {
    g.strokeStyle = color;
    g.lineWidth = wide;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(u, v);
    g.stroke();
  };
  type Twig = [x: number, y: number, way: number, long: number];
  const twigs: Twig[] = [[W / 2, H - 2, -Math.PI / 2, H - 26]];
  for (let k = 0; k < 11; k++) for (const s of [-1, 1]) {
    const up = 0.06 + k * 0.083 + (roll() - 0.5) * 0.035;
    twigs.push([W / 2, H - 2 - up * (H - 26), -Math.PI / 2 + s * (1.02 - 0.3 * up + (roll() - 0.5) * 0.14), (1 - up) ** 0.72 * 128 * (0.82 + 0.3 * roll()) + 10]);
  }
  const needles = (dark: boolean) => {
    for (const [x, y, way, long] of twigs) {
      for (let d = 2; d < long; d += dark ? 2.6 : 3.4) for (const s of [-1, 1]) {
        const a = way + s * (0.62 + roll() * 0.45), l = (dark ? 15 : 11) * (0.75 + 0.45 * roll()) * Math.min(1, 0.55 + (long - d) / 40);
        const px = x + Math.cos(way) * d, py = y + Math.sin(way) * d, tone = roll();
        line(px, py, px + Math.cos(a) * l, py + Math.sin(a) * l, dark ? 2.6 : 1.7, dark ? `rgb(${26 + tone * 14}, ${52 + tone * 20}, ${40 + tone * 12})` : `rgb(${54 + tone * 34}, ${92 + tone * 38}, ${62 + tone * 24})`);
      }
    }
  };
  needles(true);
  for (const [x, y, way, long] of twigs) line(x, y, x + Math.cos(way) * long * 0.9, y + Math.sin(way) * long * 0.9, 2.4, "#4d3a2a");
  needles(false);
  // Snow: it lies in patches over several twigs at once, thick in the middle and thin at the edges, with bare green between.
  for (const [x, y, way, long] of twigs) {
    for (let d = 8; d < long * 0.97; d += 3) {
      const px = x + Math.cos(way) * d, py = y + Math.sin(way) * d;
      const lies = 0.5 + 0.3 * Math.sin(px * 0.047 + 1.3 * Math.sin(py * 0.021)) + 0.3 * Math.sin(py * 0.052 + 1.1 * Math.sin(px * 0.034)) + (roll() - 0.5) * 0.34;
      if (lies < 0.44) continue;
      const r = (2.5 + 11 * Math.min(1, (lies - 0.44) * 2)) * (1 - 0.35 * (d / long)), cold = roll();
      g.fillStyle = `rgb(${222 + cold * 27}, ${231 + cold * 20}, ${243 + cold * 11})`;
      g.beginPath();
      g.ellipse(px + (roll() - 0.5) * 7, py + (roll() - 0.5) * 7, r * (1 + 0.5 * roll()), r * 0.85, way + (roll() - 0.5), 0, Math.PI * 2);
      g.fill();
    }
  }
  // Bark, for the trunk, where every branch starts.
  g.fillStyle = "#54402f";
  g.fillRect(W / 2 - 16, H - 26, 32, 26);
  const picture = new CanvasTexture(c);
  picture.colorSpace = SRGBColorSpace;
  picture.anisotropy = 4;
  return picture;
}

type Fir = { x: number; z: number; low: number; high: number; wide: number; pop: [number, number] };

/** Takes the file's firs out of the farm's mesh, and says where they were. `trees` are x, z and how far the branches reach. */
function dig(farm: Mesh, trees: number[][]): Fir[] {
  farm.updateWorldMatrix(true, false);
  const geometry = farm.geometry, at = geometry.getAttribute("position"), pop = geometry.getAttribute("_pop"), index = geometry.index;
  if (!pop || !index) return [];
  const spots = new Float32Array(at.count * 3), p = new Vector3();
  for (let i = 0; i < at.count; i++) p.fromBufferAttribute(at, i).applyMatrix4(farm.matrixWorld).toArray(spots, i * 3);
  const gone = new Uint8Array(at.count), firs: Fir[] = [];
  for (const [x, z, r] of trees) {
    // What comes up with this tree: the points at its trunk say when that is.
    const near: number[] = [];
    for (let i = 0; i < at.count; i++) if (Math.hypot(spots[i * 3] - x, spots[i * 3 + 2] - z) < r + 0.35) near.push(i);
    const trunk = near.filter((i) => Math.hypot(spots[i * 3] - x, spots[i * 3 + 2] - z) < 0.3).sort((a, b) => spots[b * 3 + 1] - spots[a * 3 + 1])[0];
    if (trunk === undefined) continue;
    const mine = near.filter((i) => Math.abs(pop.getX(i) - pop.getX(trunk)) < 0.006 && Math.abs(pop.getY(i) - pop.getY(trunk)) < 0.006);
    const ys = mine.map((i) => spots[i * 3 + 1]), low = Math.min(...ys), high = Math.max(...ys);
    const reach = (from: number, to: number) => Math.max(0, ...mine.filter((i) => { const k = (spots[i * 3 + 1] - low) / (high - low); return k >= from && k < to; }).map((i) => Math.hypot(spots[i * 3] - x, spots[i * 3 + 2] - z)));
    if (reach(0.86, 1.01) > 0.42 * reach(0.1, 0.6)) continue; // a round tree
    for (const i of mine) gone[i] = 1;
    firs.push({ x, z, low, high, wide: reach(0.1, 0.6), pop: [pop.getX(trunk), pop.getY(trunk)] });
  }
  const left: number[] = [];
  for (let i = 0; i < index.count; i += 3) {
    const t = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
    if (!t.every((k) => gone[k])) left.push(...t);
  }
  if (firs.length) geometry.setIndex(left);
  return firs;
}

const sun = new Vector3().copy(SUN).normalize();

/** Puts real firs where the simple ones stand. */
export function plantFirs(farm: Mesh, trees: number[][]) {
  const firs = dig(farm, trees);
  if (!firs.length) return null;
  const pos: number[] = [], uvs: number[] = [], tints: number[] = [], pops: number[] = [], index: number[] = [];
  const out = new Vector3(), side = new Vector3(), n = new Vector3(), v = new Vector3(), foot = new Vector3();
  firs.forEach((fir, f) => {
    const roll = chances(991 + f * 137), tall = fir.high - fir.low;
    const put = (p: Vector3, u: number, w: number, light: number, shade: number) => {
      pos.push(p.x, p.y, p.z);
      uvs.push(u, w);
      // Out of the sun it is dimmer, and bluer.
      tints.push(light * (0.6 + 0.42 * shade), light * (0.7 + 0.31 * shade), light * (0.86 + 0.1 * shade));
      pops.push(...fir.pop);
      return pos.length / 3 - 1;
    };
    // Its trunk, in the picture's one brown spot: the twig's foot.
    const thick = 0.035 + 0.022 * tall;
    const ring = [0, 1].map((k) => Array.from({ length: 7 }, (_, i) => {
      const a = (i / 6) * Math.PI * 2;
      return put(v.set(fir.x + Math.cos(a) * thick * (1 - 0.85 * k), fir.low + k * tall * 0.93, fir.z + Math.sin(a) * thick * (1 - 0.85 * k)), 0.5, 0.04, 0.9, Math.max(0, Math.cos(a) * sun.x + Math.sin(a) * sun.z));
    }));
    for (let i = 0; i < 6; i++) index.push(ring[0][i], ring[1][i], ring[0][i + 1], ring[0][i + 1], ring[1][i], ring[1][i + 1]);

    const rings = Math.round((strong ? 11 : 8.5) + tall * (strong ? 2 : 1.4));
    let round = roll() * 6;
    for (let k = 0; k < rings; k++) {
      const t = 0.13 + 0.85 * Math.pow(k / (rings - 1), 0.94);
      const long = fir.wide * (Math.pow(1 - t, 0.85) * 1.1 + 0.05);
      const many = Math.max(4, Math.round((strong ? 9 : 7.5) * (1 - 0.55 * t)));
      for (let b = 0; b < many; b++) {
        const a = round + ((b + (roll() - 0.5) * 0.5) / many) * Math.PI * 2;
        const l = long * (0.8 + 0.36 * roll()), half = Math.min(l * 0.42, 0.52) + 0.03;
        const rise = -0.42 + 0.95 * t * t + (roll() - 0.5) * 0.16; // low branches hang, the top ones reach up
        out.set(Math.cos(a), 0, Math.sin(a));
        side.set(-out.z, 0, out.x);
        foot.set(fir.x, fir.low + tall * (t + (roll() - 0.5) * 0.03), fir.z);
        n.set(out.x * 0.75, 0.66, out.z * 0.75).normalize();
        const shade = Math.max(0, Math.min(1, 0.25 + 0.95 * n.dot(sun)));
        const rows = [0, 0.5, 1].map((s) => {
          const y = l * (rise * s - 0.2 * s * s + 0.12 * s * s * s);
          const dim = 0.5 + 0.55 * Math.pow(s, 0.7);
          return [-1, 0, 1].map((e) =>
            put(v.copy(foot).addScaledVector(out, l * (s - 0.03)).addScaledVector(side, e * half).setY(foot.y + y - Math.abs(e) * half * 0.42), 0.5 + e * 0.5, s, dim, shade));
        });
        for (let r = 0; r < 2; r++) for (let e = 0; e < 2; e++) {
          const [p, q, u, w] = [rows[r][e], rows[r][e + 1], rows[r + 1][e], rows[r + 1][e + 1]];
          index.push(p, q, u, q, w, u);
        }
      }
      round += 0.9 + roll() * 0.5;
    }
    // Its tip: two narrow branches standing up, across each other.
    for (const a of [0.4, 0.4 + Math.PI / 2]) {
      const h = tall * 0.13, w = h * 0.24, [x, z] = [Math.cos(a) * w, Math.sin(a) * w], y = fir.high - h;
      const four = [[-1, 0], [1, 0], [-1, 1], [1, 1]].map(([e, s]) => put(v.set(fir.x + e * x, y + s * h, fir.z + e * z), 0.5 + e * 0.5, s, 0.95, 0.7));
      index.push(four[0], four[1], four[2], four[1], four[3], four[2]);
    }
  });
  const shape = new BufferGeometry();
  shape.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
  shape.setAttribute("uv", new BufferAttribute(new Float32Array(uvs), 2));
  shape.setAttribute("color", new BufferAttribute(new Float32Array(tints), 3));
  shape.setAttribute("_pop", new BufferAttribute(new Float32Array(pops), 2));
  shape.setIndex(index);
  const look = popUp(new MeshBasicMaterial({ map: branch(), vertexColors: true, side: DoubleSide, alphaTest: 0.4, alphaToCoverage: true, toneMapped: false, fog: false, clippingPlanes: (farm.material as MeshBasicMaterial).clippingPlanes }), "tagged");
  const popped = look.onBeforeCompile;
  look.onBeforeCompile = (shader, gl) => {
    popped.call(look, shader, gl);
    shader.fragmentShader = shader.fragmentShader.replace("#include <map_fragment>", /* glsl */ `#include <map_fragment>
      {
        // Far off, the needles blur together instead of thinning out.
        vec2 step2 = fwidth(vMapUv) * vec2(256.0, 320.0);
        diffuseColor.a *= 1.0 + 0.45 * max(0.0, log2(max(step2.x, step2.y)));
        // From below there is no snow on it, only dark needles.
        if (!gl_FrontFacing) diffuseColor.rgb = mix(vec3(0.02, 0.05, 0.034) * (0.7 + 0.8 * min(diffuseColor.g, 0.5)), diffuseColor.rgb, 0.14);
      }`);
  };
  look.customProgramCacheKey = () => `firs-${strong}`;
  const mesh = new Mesh(shape, look);
  mesh.name = "firs";
  mesh.frustumCulled = false; // the shader moves its points
  mesh.userData.painted = true;
  return mesh;
}
