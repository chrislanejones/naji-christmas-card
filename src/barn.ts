// The barn, built here board by board: no model from Blender. Its walls, trim, studs, stalls, rafters, roof and the square tower on
// top are one shape for one draw. Pieces share their corners or go well into each other, so no light comes through and nothing flickers.
// How much light each corner gets is worked out once, with real rays, by tools/barnlight.mjs. After any change here, run that again.
// Here x runs along the aisle to the doorway, y is up, and z goes across to the stalls' side.
import { Color, Vector3 } from "three";

type P3 = [number, number, number];
/** What the shader draws on a piece (Barn.tsx): nothing, boards with battens, a timber, tight boards, snow, white paint, straw. */
const KIND = { plain: 0, batten: 1, timber: 2, boards: 3, snow: 4, paint: 5, straw: 6 };

export const LONG = 2.8, WIDE = 3.45; // half its length and width, outside
const IN = { x: 2.72, z: 3.4 }; // and inside
const EAVE = 2.6, BREAK = { z: 2.4, y: 4 }, RIDGE = 4.85, OUT = { x: 3.14, z: 3.75 }, THICK = 0.09;
const DOOR = { z: 1.25, y: 2.95 };
/** The two windows on the stalls' side, along x, and how high. */
const WINDOWS = [[-2.01, -0.75], [0.75, 2.01]], SILL = 1.28, HEAD = 2.15;
/** The square tower: half its width, its opening in the roof, and its heights. */
const TOWER = { r: 0.44, hole: 0.4, sill: 5.2, head: 5.74, top: 5.82 };

const RED = "#a8362a", INNER = "#a8553a", WOOD = "#a3714a", BEAM = "#8f623e", OLD = "#6d4a30", WHITE = "#ece8df", SNOW = "#f1f5fa", DARK = "#2b211b";

/** The underside of the roof, this far from the middle. */
export const under = (z: number) => {
  const a = Math.abs(z);
  return a < BREAK.z ? RIDGE - ((RIDGE - BREAK.y) * a) / BREAK.z : BREAK.y - ((BREAK.y - EAVE) * (a - BREAK.z)) / (WIDE - BREAK.z);
};

/** Along the front under the roof: where the Christmas bulbs hang, and which color: red, green, gold, blue. */
export const BULBS = Array.from({ length: 19 }, (_, i) => {
  // Even steps along the slope, not across.
  const low = Math.hypot(3.5 - BREAK.z, under(3.5) - BREAK.y), high = Math.hypot(BREAK.z, RIDGE - BREAK.y), all = low + high, d = Math.abs(i / 9 - 1) * all;
  const z = Math.sign(i - 9) * (d < high ? (d / high) * BREAK.z : BREAK.z + ((d - high) / low) * (3.5 - BREAK.z));
  return { at: [2.95, under(z) - 0.115, z] as P3, kind: i % 4 };
});

const hash = (n: number) => { const s = Math.abs(Math.sin(n * 127.1) * 43758.5453); return s - Math.floor(s); };

/** The tools: what everything here is sawn and nailed together with, and what has been made so far. */
function workshop() {
  const position: number[] = [], normal: number[] = [], color: number[] = [], wood: number[] = [], index: number[] = [];
  const c = new Color(), a = new Vector3(), b = new Vector3(), n = new Vector3();
  let piece = 0;
  /** A sheet of ni by nj cells. `wood` says how far across the grain and along it each corner is. `flip` turns its face round. */
  const sheet = (ni: number, nj: number, spot: (i: number, j: number) => P3, kind: number, paint: string, grain: (i: number, j: number) => [number, number], { skip, flip = false, shade = 1 }: { skip?: (i: number, j: number) => boolean; flip?: boolean; shade?: number } = {}) => {
    const first = position.length / 3, seed = hash(++piece * 3.7), sum = Array.from({ length: (ni + 1) * (nj + 1) }, () => new Vector3()), id = (i: number, j: number) => j * (ni + 1) + i;
    c.set(paint).multiplyScalar(shade);
    for (let j = 0; j <= nj; j++) for (let i = 0; i <= ni; i++) {
      position.push(...spot(i, j));
      color.push(c.r, c.g, c.b);
      wood.push(...grain(i, j), seed, kind);
    }
    for (let j = 0; j < nj; j++) for (let i = 0; i < ni; i++) {
      if (skip?.(i, j)) continue;
      const q = [id(i, j), id(i + 1, j), id(i + 1, j + 1), id(i, j + 1)], at = q.map((k) => new Vector3().fromArray(position, (first + k) * 3));
      n.crossVectors(a.subVectors(at[2], at[0]), b.subVectors(at[3], at[1]));
      if (n.lengthSq() < 1e-12) continue;
      if (flip) n.negate();
      for (const k of q) sum[k].add(n);
      for (const [r, s, t] of [[0, 1, 2], [0, 2, 3]]) if (q[r] !== q[s] && at[r].distanceToSquared(at[s]) > 1e-9 && at[s].distanceToSquared(at[t]) > 1e-9 && at[t].distanceToSquared(at[r]) > 1e-9) index.push(...(flip ? [q[r], q[t], q[s]] : [q[r], q[s], q[t]]).map((k) => first + k));
    }
    for (const s of sum) normal.push(...s.normalize().toArray());
  };
  const parts = (long: number, each = 1.6) => Math.max(1, Math.round(long / each));
  /** A straight timber from one end to the other: `w` wide and `h` high across it, `up` the way its height goes. */
  const beam = (from: P3, to: P3, w: number, h: number, paint: string, kind = KIND.timber, { up = [0, 1, 0] as P3, ends = true, shade = 1, each = 1.6, less = [] as number[] } = {}) => {
    const p = new Vector3(...from), way = new Vector3(...to).sub(p), long = way.length();
    way.divideScalar(long);
    const side = new Vector3().crossVectors(way, new Vector3(...up)).normalize(), high = new Vector3().crossVectors(side, way), N = parts(long, each);
    const at = (d: number, s: number, t: number): P3 => [p.x + way.x * d + side.x * s + high.x * t, p.y + way.y * d + side.y * s + high.y * t, p.z + way.z * d + side.z * s + high.z * t];
    const ring = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]];
    for (let k = 0; k < 4; k++) {
      if (less.includes(k)) continue; // a face nobody can see: 0 below, 1 right, 2 above, 3 left
      const [s0, t0] = ring[k], [s1, t1] = ring[(k + 1) % 4], wide = Math.hypot(s1 - s0, t1 - t0);
      sheet(N, 1, (i, j) => at((long * i) / N, j ? s1 : s0, j ? t1 : t0), kind, paint, (i, j) => [j * wide, (long * i) / N], { shade });
    }
    if (ends) for (const e of [0, 1]) sheet(1, 1, (i, j) => at(e * long, i ? w / 2 : -w / 2, j ? h / 2 : -h / 2), kind === KIND.timber ? KIND.plain : kind, paint, (i, j) => [i * w, j * h], { flip: e > 0, shade: shade * 0.85 });
  };
  /** An upright or level board against a wall, by its two corners. */
  const slab = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, paint: string, kind = KIND.timber, options: Parameters<typeof beam>[6] = {}) => {
    const d = [x1 - x0, y1 - y0, z1 - z0], m: P3 = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2];
    if (d[1] >= d[0] && d[1] >= d[2]) beam([m[0], y0, m[2]], [m[0], y1, m[2]], d[2], d[0], paint, kind, { up: [1, 0, 0], ...options });
    else if (d[0] >= d[2]) beam([x0, m[1], m[2]], [x1, m[1], m[2]], d[2], d[1], paint, kind, options);
    else beam([m[0], m[1], z0], [m[0], m[1], z1], d[0], d[1], paint, kind, options);
  };
  const made = () => ({ position: new Float32Array(position), normal: new Float32Array(normal), color: new Float32Array(color), wood: new Float32Array(wood), index: new Uint32Array(index) });
  return { sheet, beam, slab, made };
}

/** The rail the two sliding doors hang from: how far out from the barn's middle, how high, and half its length. */
export const RAIL = { x: LONG + 0.1, y: 3.1, half: 2.68 };
/** How far each door slides toward the middle. A hand's width stays open between them. */
export const SLIDE = 1.3;
/** One of them, as it stands open. `side` is 1 or -1, across the barn. */
export function buildDoor(side: 1 | -1) {
  const { beam, slab, made } = workshop();
  const mid = side * 1.96, z0 = mid - 0.625, z1 = mid + 0.625, y0 = 0.03, y1 = 2.97, half = 1.42, w = 0.12;
  const back = LONG + 0.07, face = LONG + 0.11, front = LONG + 0.135;
  slab(back, face, y0, y1, z0, z1, RED, KIND.batten, { each: 3 });
  const board = (a: number, b: number, c: number, d: number) => slab(face - 0.005, front, a, b, c, d, WHITE, KIND.paint, { each: 3 });
  for (const [a, b] of [[z0, z0 + w], [z1 - w, z1]]) board(y0, y1, a, b);
  for (const y of [y0, half, y1 - w]) board(y, y + w, z0 + w, z1 - w);
  // A brace in each half. The two doors mirror each other.
  const near = mid - side * (0.625 - w), far = mid + side * (0.625 - w), x = face + 0.008, brace = { ends: false, each: 3 };
  beam([x, half - 0.03, near], [x, y0 + w + 0.03, far], 0.022, 0.1, WHITE, KIND.paint, brace);
  beam([x, half + w + 0.03, far], [x, y1 - w - 0.03, near], 0.022, 0.1, WHITE, KIND.paint, brace);
  // Two iron straps up to the rail, and a pull by the doorway.
  for (const z of [mid - 0.42, mid + 0.42]) slab(front, front + 0.012, 2.72, RAIL.y + 0.07, z - 0.03, z + 0.03, DARK, KIND.plain, { each: 3 });
  const pull = mid - side * 0.565;
  slab(front, front + 0.035, 1.05, 1.3, pull - 0.014, pull + 0.014, DARK, KIND.plain, { each: 3 });
  return made();
}

export function buildBarn() {
  const { sheet, beam, slab, made } = workshop();
  // ------------------------------------------------------------------ the two gable walls, outside and in
  const across = [-3.45, -3.1, -2.75, -2.4, -2.02, -1.64, -1.25, -0.84, -0.42, 0, 0.42, 0.84, 1.25, 1.64, 2.02, 2.4, 2.75, 3.1, 3.45];
  const LOW = 5, HIGH = 4;
  /** Rows that go round the doorway's top, and still meet at every upright line. */
  const row = (z: number, j: number) => {
    const s = Math.abs(z), split = s <= DOOR.z ? DOOR.y : DOOR.y + ((1.75 - DOOR.y) * (s - DOOR.z)) / (WIDE - DOOR.z), top = under(z) + 0.05;
    return j <= LOW ? (split * j) / LOW - (j ? 0 : 0.03) : split + ((top - split) * (j - LOW)) / HIGH;
  };
  // Inside there is less to light, so fewer of them do.
  const some = across.filter((z, i) => i % 2 === 0 || Math.abs(z) === DOOR.z || Math.abs(z) === BREAK.z), lows = [0, 2, 3.4, LOW, LOW + 2, LOW + HIGH], all = Array.from({ length: LOW + HIGH + 1 }, (_, j) => j);
  for (const [x, flip, kind, paint, door] of [[LONG, true, KIND.batten, RED, true], [IN.x, false, KIND.boards, INNER, true], [-LONG, false, KIND.batten, RED, false], [-IN.x, true, KIND.boards, INNER, false]] as const) {
    const zs = x === LONG ? across : some, js = x === LONG ? all : lows;
    sheet(zs.length - 1, js.length - 1, (i, j) => [x, row(zs[i], js[j]), zs[i]], kind, paint, (i, j) => [zs[i] + 5, row(zs[i], js[j])], { flip, skip: (i, j) => door && js[j] < LOW && Math.abs(zs[i] + zs[i + 1]) / 2 < DOOR.z });
  }
  // The long walls. The stalls' side has two windows.
  const along = [-2.8, -2.4, -2.01, -1.59, -1.17, -0.75, -0.375, 0, 0.375, 0.75, 1.17, 1.59, 2.01, 2.4, 2.8], ups = [-0.03, 0.4, 0.85, SILL, 1.72, HEAD, EAVE + 0.05];
  for (const s of [1, -1]) for (const [z, flip, kind, paint] of [[WIDE, false, KIND.batten, RED], [IN.z, true, KIND.boards, INNER]] as const) {
    sheet(along.length - 1, ups.length - 1, (i, j) => [along[i], ups[j], s * z], kind, paint, (i, j) => [along[i] + 5, ups[j]], { flip: s > 0 ? flip : !flip, skip: (i, j) => s > 0 && j >= 3 && j <= 4 && WINDOWS.some(([l, r]) => along[i] >= l - 0.01 && along[i + 1] <= r + 0.01) });
  }

  // ------------------------------------------------------------------ white trim outside
  const trim = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) => slab(x0, x1, y0, y1, z0, z1, WHITE, KIND.paint, { each: 0.8 });
  for (const s of [-1, 1]) {
    // Round the doorway, through the wall's whole thickness, the crossboard resting on the two uprights.
    trim(IN.x - 0.02, LONG + 0.06, -0.03, 2.88, s > 0 ? 1.182 : -1.322, s > 0 ? 1.322 : -1.182);
    for (const t of [-1, 1]) {
      const X = t * LONG, Z = s * WIDE, o = 0.045, i = 0.13;
      trim(Math.min(X + t * o, X - t * i), Math.max(X + t * o, X - t * i), -0.03, EAVE - 0.08, Math.min(Z + s * o, Z - s * 0.01), Math.max(Z + s * o, Z - s * 0.01));
      trim(Math.min(X + t * o, X - t * 0.01), Math.max(X + t * o, X - t * 0.01), -0.03, EAVE - 0.08, Math.min(Z - s * 0.01, Z - s * i), Math.max(Z - s * 0.01, Z - s * i));
    }
    // Under the roof's slopes, front and back.
    for (const t of [-1, 1]) for (const [z0, z1] of [[-0.02, BREAK.z + 0.02], [BREAK.z - 0.02, WIDE + 0.04]]) beam([t * (LONG + 0.025), under(z0) - 0.055, s * z0], [t * (LONG + 0.025), under(z1) - 0.055, s * z1], 0.06, 0.13, WHITE, KIND.paint, { each: 0.45 });
    trim(-LONG, LONG, EAVE - 0.12, EAVE + 0.02, s > 0 ? WIDE : -WIDE - 0.04, s > 0 ? WIDE + 0.04 : -WIDE);
  }
  trim(IN.x - 0.02, LONG + 0.06, 2.88, 3.02, -1.322, 1.322);
  // The square over the doorway: the lamp is screwed to its bottom board (Barn.tsx).
  trim(LONG, LONG + 0.06, 3.27, 3.4, -0.56, 0.56);
  trim(LONG, LONG + 0.06, 4.1, 4.23, -0.56, 0.56);
  for (const s of [-1, 1]) trim(LONG, LONG + 0.06, 3.4, 4.1, s > 0 ? 0.43 : -0.56, s > 0 ? 0.56 : -0.43);
  // The windows' frames, and a crossed half door under each.
  for (const [l, r] of WINDOWS) {
    const z0 = IN.z - 0.02, z1 = WIDE + 0.06;
    trim(l - 0.06, r + 0.06, SILL - 0.1, SILL, z0, z1 + 0.03);
    trim(l - 0.06, r + 0.06, HEAD, HEAD + 0.1, z0, z1);
    trim(l - 0.06, l + 0.03, SILL, HEAD, z0, z1);
    trim(r - 0.03, r + 0.06, SILL, HEAD, z0, z1);
    const y0 = 0.1, y1 = SILL - 0.13, Z = [WIDE, WIDE + 0.045] as const;
    trim(l, r, y0, y0 + 0.09, ...Z);
    trim(l, r, y1 - 0.09, y1, ...Z);
    trim(l, l + 0.09, y0 + 0.09, y1 - 0.09, ...Z);
    trim(r - 0.09, r, y0 + 0.09, y1 - 0.09, ...Z);
    beam([l + 0.07, y0 + 0.07, WIDE + 0.016], [r - 0.07, y1 - 0.07, WIDE + 0.016], 0.03, 0.08, WHITE, KIND.paint, { ends: false });
    beam([l + 0.07, y1 - 0.07, WIDE + 0.021], [r - 0.07, y0 + 0.07, WIDE + 0.021], 0.03, 0.08, WHITE, KIND.paint, { ends: false });
  }

  // ------------------------------------------------------------------ the frame inside: studs, plates, rafters, the ridge
  for (const s of [-1, 1]) {
    for (const x of [-2.67, -2.1, -0.66, 0.66, 2.1, 2.67]) slab(x - 0.045, x + 0.045, -0.03, EAVE - 0.1, s > 0 ? 3.31 : -IN.z - 0.02, s > 0 ? IN.z + 0.02 : -3.31, BEAM, KIND.timber, { ends: false });
    slab(-IN.x, IN.x, EAVE - 0.1, EAVE + 0.02, s > 0 ? 3.28 : -IN.z - 0.02, s > 0 ? IN.z + 0.02 : -3.28, BEAM, KIND.timber, { ends: false });
    slab(-IN.x, IN.x, 1.04, 1.12, s > 0 ? 3.345 : -IN.z - 0.02, s > 0 ? IN.z + 0.02 : -3.345, BEAM, KIND.timber, { ends: false }); // a rail between them
    for (const x of [-2.67, -1.62, -0.52, 0.52, 1.62, 2.67]) {
      beam([x, under(0) - 0.05, 0], [x, under(BREAK.z) - 0.05, s * BREAK.z], 0.08, 0.13, BEAM, KIND.timber, { ends: false, less: [2] });
      beam([x, under(BREAK.z) - 0.05, s * BREAK.z], [x, under(3.42) - 0.05, s * 3.42], 0.08, 0.13, BEAM, KIND.timber, { ends: false, less: [2] });
    }
    beam([-IN.x, under(BREAK.z) - 0.1, s * (BREAK.z - 0.02)], [IN.x, under(BREAK.z) - 0.1, s * (BREAK.z - 0.02)], 0.1, 0.13, WOOD, KIND.timber, { ends: false });
    beam([s * IN.x, RIDGE - 0.15, 0], [s * 0.47, RIDGE - 0.15, 0], 0.09, 0.2, WOOD, KIND.timber);
    // Round the opening for the tower.
    beam([-0.52, under(0.44) - 0.03, s * 0.44], [0.52, under(0.44) - 0.03, s * 0.44], 0.08, 0.16, WOOD, KIND.timber, { ends: false });
    for (const t of [-1, 1]) beam([t * 0.44, under(0) - 0.05, 0], [t * 0.44, under(0.44) - 0.05, s * 0.44], 0.08, 0.16, WOOD, KIND.timber, { ends: false });
  }
  for (const x of [-1.62, 1.62]) beam([x + 0.06, 3.92, -2.42], [x + 0.06, 3.92, 2.42], 0.05, 0.13, BEAM, KIND.timber, { ends: false }); // ties across
  for (const z of [-2.4, 0, 1.25, 2.4]) slab(-IN.x - 0.02, -2.65, -0.03, under(z), z - 0.045, z + 0.045, BEAM, KIND.timber, { ends: false });
  for (const z of [-2.4, 2.4]) slab(2.65, IN.x + 0.02, -0.03, under(z), z - 0.045, z + 0.045, BEAM, KIND.timber, { ends: false });
  // The stalls: three posts and the beam they carry, with braces, a wall between the two, and short fronts either side of each way in.
  const S = 1.25;
  for (const x of [-2.64, 0, 2.6]) slab(x - 0.065, x + 0.065, -0.03, 2.93, S - 0.065, S + 0.065, WOOD, KIND.timber, { ends: false, each: 1.3 });
  slab(-IN.x, IN.x, 2.92, 3.08, S - 0.06, S + 0.06, WOOD, KIND.timber, { ends: false, each: 1.3 });
  for (const [x, t] of [[-2.64, 1], [0, -1], [0, 1], [2.6, -1]]) beam([x + t * 0.05, 2.45, S], [x + t * 0.52, 2.94, S], 0.07, 0.08, WOOD, KIND.timber, { ends: false });
  for (let k = 0; k < 6; k++) slab(-0.028, 0.028, 0.03 + k * 0.25, 0.265 + k * 0.25, S + 0.05, IN.z + 0.01, WOOD, KIND.timber, { ends: false, shade: 0.88 + 0.22 * hash(k + 3) });
  slab(-0.05, 0.05, 1.505, 1.575, S + 0.05, IN.z + 0.01, BEAM, KIND.timber, { ends: false });
  // Dark behind the gaps, so no daylight twinkles through them.
  const GAP = "#3a2415";
  for (const flip of [false, true]) sheet(1, 1, (i, j) => [0, 0.03 + j * 1.49, S + 0.05 + i * (IN.z - S - 0.05)], KIND.plain, GAP, () => [0, 0], { flip });
  for (const [l, r] of [[-2.6, -1.95], [-0.45, -0.05], [0.05, 0.73], [2.23, 2.56]]) {
    for (let k = 0; k < 5; k++) slab(l, r, 0.04 + k * 0.26, 0.28 + k * 0.26, S - 0.03, S + 0.03, WOOD, KIND.timber, { shade: 0.86 + 0.26 * hash(l * 9 + k) });
    for (const flip of [false, true]) sheet(1, 1, (i, j) => [l + i * (r - l), 0.04 + j * 1.28, S], KIND.plain, GAP, () => [0, 0], { flip });
    const x = l === -2.6 || l === 0.05 ? r : l; // the open end
    slab(x - 0.04, x + 0.04, -0.03, 1.36, S - 0.05, S + 0.05, BEAM, KIND.timber);
  }
  for (const [l, r] of [[-IN.x, 0], [0, IN.x]]) sheet(4, 3, (i, j) => [l + ((r - l) * i) / 4, 0.03, S + ((IN.z - S) * j) / 3], KIND.straw, "#c79a45", (i, j) => [l + ((r - l) * i) / 4 + 5, S + ((IN.z - S) * j) / 3], { flip: true });
  // The light switch by the doorway, off, with its pipe up the wall and along to the lamp.
  slab(2.695, IN.x + 0.01, 1.3, 1.44, -1.66, -1.57, "#e9e4d6", KIND.plain, { each: 1 });
  slab(2.675, 2.7, 1.335, 1.365, -1.625, -1.605, "#d8d2c2", KIND.plain, { each: 1 });
  slab(2.69, IN.x + 0.01, 1.44, under(1.615) + 0.02, -1.63, -1.6, "#6f6a62", KIND.plain, { ends: false, each: 1 });

  // ------------------------------------------------------------------ the roof: boards below, snow above, dark wood at its edges
  const lines = [0, 0.4, 1.05, 1.72, BREAK.z, 2.85, 3.3, OUT.z], xs = [-3.14, -2.8, -2.3, -1.75, -1.2, -0.75, -0.4, 0, 0.4, 0.75, 1.2, 1.75, 2.3, 2.8, 3.14];
  const hole = (i: number, j: number) => j === 0 && xs[i] > -0.41 && xs[i + 1] < 0.41;
  const slope = (j: number) => { let d = 0; for (let k = 1; k <= j; k++) d += Math.hypot(lines[k] - lines[k - 1], under(lines[k]) - under(lines[k - 1])); return d; };
  const deep = (x: number, z: number) => {
    // Thick and soft: lumps, thinner to the edges, where it rounds off.
    const edge = Math.min(1, (OUT.x - Math.abs(x)) / 0.3), low = Math.min(1, (OUT.z - Math.abs(z)) / 0.4), lump = 0.5 + 0.5 * Math.sin(x * 2.3 + z * 1.7) * Math.cos(x * 0.9 - z * 2.9);
    return THICK + 0.045 + (0.12 + 0.09 * lump) * (0.55 + 0.45 * Math.sqrt(Math.max(0, edge))) * (0.55 + 0.45 * Math.sqrt(Math.max(0, low)));
  };
  const over = (x: number, z: number): P3 => { // straight out from the slope, and straight up at the ridge
    const flat = Math.abs(z) < 0.01, d = deep(x, z), k = Math.abs(z) < BREAK.z - 0.01 ? 0.334 : Math.abs(z) < BREAK.z + 0.01 ? 0.65 : 0.8;
    return [x + (Math.abs(x) > 3.1 ? Math.sign(x) * 0.045 : 0), under(z) + d * (flat ? 1.05 : Math.sqrt(1 - k * k)) , z + Math.sign(z) * (flat ? 0 : d * k)];
  };
  for (const s of [-1, 1]) {
    const few = [-3.14, -2.8, -1.6, -0.4, 0.4, 1.6, 2.8, 3.14], steps = [0, 1, 2, 4, 6, 7];
    sheet(few.length - 1, steps.length - 1, (i, j) => [few[i], under(lines[steps[j]]), s * lines[steps[j]]], KIND.boards, WOOD, (i, j) => [slope(steps[j]) + 5, few[i]], { flip: s < 0, skip: (i, j) => j === 0 && i === 3 });
    sheet(xs.length - 1, lines.length - 1, (i, j) => over(xs[i], s * lines[j]), KIND.snow, SNOW, (i, j) => [xs[i], lines[j]], { flip: s > 0, skip: hole });
    // The snow's edge, over a dark board, along the eaves and up the slopes.
    const E = under(OUT.z), low = (x: number) => over(x, s * OUT.z);
    sheet(xs.length - 1, 1, (i, j) => (j ? low(xs[i]) : [low(xs[i])[0], E + 0.06, s * (OUT.z + 0.05)]), KIND.snow, SNOW, (i, j) => [xs[i], j], { flip: s < 0 });
    beam([-OUT.x, E + 0.02, s * (OUT.z + 0.01)], [OUT.x, E + 0.02, s * (OUT.z + 0.01)], 0.05, 0.12, OLD, KIND.timber);
    for (const t of [-1, 1]) {
      sheet(lines.length - 1, 1, (i, j) => { const p = over(t * OUT.x, s * lines[i]); return j ? p : [p[0] - t * 0.012, under(lines[i]) + 0.085, s * lines[i]]; }, KIND.snow, SNOW, (i, j) => [i, j], { flip: s * t > 0 });
      for (const [z0, z1] of [[-0.01, BREAK.z + 0.02], [BREAK.z - 0.02, OUT.z + 0.03]]) beam([t * (OUT.x - 0.005), under(z0) + 0.025, s * z0], [t * (OUT.x - 0.005), under(z1) + 0.025, s * z1], 0.05, 0.15, OLD, KIND.timber, { each: 0.6 });
    }
  }

  // ------------------------------------------------------------------ the square tower: open below, a window on every side
  const { r: R, sill, head, top } = TOWER, inner = R - 0.05;
  for (let k = 0; k < 4; k++) {
    // Each side is the first one, turned.
    const turn = (x: number, y: number, z: number): P3 => (k === 0 ? [x, y, z] : k === 1 ? [z, y, -x] : k === 2 ? [-x, y, -z] : [-z, y, x]);
    const wall = (y0: (x: number) => number, y1: number, z: number, flip: boolean, paint: string, kind: number) => sheet(4, 1, (i, j) => { const x = -R + (R * i) / 2; return turn(x, j ? y1 : y0(x), z); }, kind, paint, (i, j) => [(R * i) / 2 + 3, j * 0.4], { flip });
    const foot = (x: number) => (k % 2 ? under(x) : under(R)) - 0.12;
    wall(foot, sill, R, false, RED, KIND.boards);
    wall(foot, sill, inner, true, INNER, KIND.boards);
    wall(() => head, top, R, false, RED, KIND.plain);
    const board = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) => {
      const p = turn(x0, y0, z0), q = turn(x1, y1, z1);
      trim(Math.min(p[0], q[0]), Math.max(p[0], q[0]), y0, y1, Math.min(p[2], q[2]), Math.max(p[2], q[2]));
    };
    board(-R - 0.03, -R + 0.07, sill - 0.38, top, R - 0.07, R + 0.03); // a corner post
    board(-R + 0.07, R - 0.03, sill - 0.05, sill, inner - 0.02, R + 0.045);
    board(-R + 0.07, R - 0.03, head, head + 0.05, inner - 0.02, R + 0.03);
    board(-0.014, 0.014, sill, head, R - 0.035, R - 0.007);
    board(-R + 0.07, -0.014, (sill + head) / 2 - 0.014, (sill + head) / 2 + 0.014, R - 0.035, R - 0.007);
    board(0.014, R - 0.07, (sill + head) / 2 - 0.014, (sill + head) / 2 + 0.014, R - 0.035, R - 0.007);
    // Its little roof, and the snow on it.
    const o = 0.6, peak = 6.34;
    sheet(2, 2, (i, j) => { const w = o * (1 - j / 2); return turn(-w + w * i, top - 0.02 + ((peak - 0.12 - top) * j) / 2, w); }, KIND.boards, OLD, (i, j) => [j * 0.35 + 3, i], { flip: true });
    sheet(2, 1, (i, j) => turn(-o + o * i, top - 0.02 + j * 0.05, o), KIND.timber, OLD, (i, j) => [j * 0.05, i]);
    sheet(4, 3, (i, j) => { const w = [o + 0.015, o - 0.005, o * 0.55, 0.0][j], y = [top + 0.03, top + 0.11, top + 0.37, peak + 0.03][j]; return turn(-w + (w * i) / 2, y, w); }, KIND.snow, SNOW, (i, j) => [i, j]);
  }
  // The weather vane, pointing out of the northwest.
  beam([0, 6.28, 0], [0, 6.86, 0], 0.022, 0.022, DARK, KIND.plain, { up: [1, 0, 0] });
  beam([-0.3, 6.7, 0], [0.26, 6.7, 0], 0.016, 0.022, DARK, KIND.plain);
  for (const flip of [false, true]) {
    sheet(1, 1, (i, j) => [i ? 0.42 : 0.24, 6.7 + (i ? 0 : j ? 0.075 : -0.075), 0], KIND.plain, DARK, () => [0, 0], { flip });
    sheet(1, 1, (i, j) => [i ? -0.24 : -0.42, 6.7 + (j ? 1 : -1) * (i ? 0.02 : 0.085), 0], KIND.plain, DARK, () => [0, 0], { flip });
  }

  // The bulbs' wire.
  BULBS.slice(1).forEach(({ at }, i) => {
    const from = BULBS[i].at, up = 0.05, mid: P3 = [at[0] - 0.035, (from[1] + at[1]) / 2 + up - 0.035, (from[2] + at[2]) / 2];
    beam([mid[0], from[1] + up, from[2]], mid, 0.01, 0.01, "#1f2a22", KIND.plain, { ends: false });
    beam(mid, [mid[0], at[1] + up, at[2]], 0.01, 0.01, "#1f2a22", KIND.plain, { ends: false });
  });
  return made();
}
