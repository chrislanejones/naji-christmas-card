// Where Naji may go in Explore: on the farm's own ground (its height from the "Farm ground"
// mesh), not off its edge, and not through the barn's walls, the trees or the trough. The fence stands along that edge, so nothing more is needed for it. The bushes he steps on (bushes.ts).
// Everything he bumps into is a circle or a thick line on the ground plan, never the real shapes.
import { sag, share } from "./sag";
import { MARTINS, OUTHOUSE } from "./privy";
import { isBush } from "./bushes";
import { Vector3, type Mesh } from "three";
import { INNER } from "./card";
import type { SceneData } from "./scene";
import { level } from "./quality";

/** The barn from naji_route.py: length along the aisle, width, the aisle's half-width (meters). */
const BARN_SIZE = [5.6, 6.905, 1.253]; // since tools/barn.mjs
const STALLS = [[-1.95, -0.45]]; // the opening along the aisle to his own stall. The other one is the nativity's, with a rope across it: he stays out
const TV = { u: 1.72, deep: 1.2 }; // where the TV stands along the aisle, and how far out from the wall the camera stays there (BarnTv.tsx)
const BODY = 0.45; // about half his width, plus a little
const EDGE = 1.2; // keep this far in from the edge of the farm's ground
const TIGHT = 0.8; // and behind the barn, where there is just room between it and the fence
/** Half the striped rail he hops, up to its X's (tools/ringfence.mjs). */
export const RAIL = 1.1;
const CELL = 0.25;

/** Where he stands and which way he faces. */
export type Stance = { x: number; z: number; yaw: number };
/** Nose, chest, hindquarters and tail: how far ahead of his middle, and how big a circle. */
const WHOLE = [[1.2, 0.22], [0.7, 0.34], [-0.6, 0.34], [-1.1, 0.2]];

export type Farmland = {
  /** On the trailer or its ramp. */
  onTrailer: (x: number, z: number) => boolean;
  alongTrailer: (x: number, z: number) => number | null;
  /** The step to where there is room to turn round, by a tree or in the barn. Null where there is room already. */
  roomy: (x: number, z: number) => { x: number; z: number } | null;
  /** The ground's height here, or NaN off the farm. */
  height: (x: number, z: number) => number;
  /** He may stand here. */
  allowed: (x: number, z: number) => boolean;
  /** Inside the barn's walls (for keeping the camera out). */
  inBarn: (x: number, z: number, margin?: number) => boolean;
  /** Something new that stands on the farm (the barn's TV): a circle he can't walk through. */
  putDown: (x: number, z: number, radius: number) => void;
  /** The trough's middle is here now (knocked over), or back where it was built. */
  moveTrough: (at?: { x: number; z: number }, yaw?: number) => void;
  /**
   * Which way he should really go, for a wanted heading: lined up with the barn's doorway as he goes in
   * or out, and along a wall he has just run into. The same heading back when nothing is in his way.
   */
  guide: (at: Stance, goal: number) => number;
  /**
   * Keeps the whole of him, nose to tail, out of the barn's walls. Changes `to` so he slides
   * along them. If there is no room at all he stays as he was, at `from`. True if a wall touched him.
   */
  keepOut: (from: Stance, to: Stance) => boolean;
  /** Brings the camera to where no wall of the barn is between it and him: in there with him, or through the open doorway. */
  see: (him: { x: number; z: number }, eye: { x: number; y: number; z: number }) => void;
  /** In among a tree's branches (for the camera too). */
  inTree: (x: number, z: number) => boolean;
  /**
   * Pushes a circle at `spot` (x, z) out of whatever solid it is in, by changing `spot`.
   * Says if it touched something, and if that was the water trough.
   */
  pushOut: (spot: { x: number; z: number }, radius: number, noTrough?: boolean) => false | "solid" | "trough";
  /** How high his hop over the striped rail is here: 0 away from it. */
  hop: (x: number, z: number) => number;
};

export function makeFarmland(ground: Mesh, data: SceneData, field?: Mesh): Farmland {
  // The ground's height on a grid, from its triangles (in world space: the file is quantized), and the plain snow's round it, to the card's edge.
  const world: Vector3[] = [], order: number[] = [];
  for (const mesh of field ? [ground, field] : [ground]) {
    mesh.updateWorldMatrix(true, false);
    const pos = mesh.geometry.getAttribute("position"), index = mesh.geometry.index, first = world.length;
    for (let i = 0; i < pos.count; i++) world.push(new Vector3().fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld));
    for (let i = 0; i < (index ? index.count : pos.count); i++) order.push(first + (index ? index.getX(i) : i));
  }
  let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity;
  for (const v of world) {
    minX = Math.min(minX, v.x);
    maxX = Math.max(maxX, v.x);
    minZ = Math.min(minZ, v.z);
    maxZ = Math.max(maxZ, v.z);
  }
  if (field) [minX, maxX, minZ, maxZ] = [Math.max(minX, INNER.x0), Math.min(maxX, INNER.x1), Math.max(minZ, INNER.z0), Math.min(maxZ, INNER.z1)];
  const nx = Math.ceil((maxX - minX) / CELL) + 1;
  const nz = Math.ceil((maxZ - minZ) / CELL) + 1;
  const grid = new Float32Array(nx * nz).fill(NaN);
  const tris = order.length / 3;
  const corner = (t: number, k: number) => world[order[t * 3 + k]];
  for (let t = 0; t < tris; t++) {
    const a = corner(t, 0), b = corner(t, 1), c = corner(t, 2);
    const det = (b.z - c.z) * (a.x - c.x) + (c.x - b.x) * (a.z - c.z);
    if (Math.abs(det) < 1e-9) continue;
    const i0 = Math.max(0, Math.floor((Math.min(a.x, b.x, c.x) - minX) / CELL));
    const i1 = Math.min(nx - 1, Math.ceil((Math.max(a.x, b.x, c.x) - minX) / CELL));
    const j0 = Math.max(0, Math.floor((Math.min(a.z, b.z, c.z) - minZ) / CELL));
    const j1 = Math.min(nz - 1, Math.ceil((Math.max(a.z, b.z, c.z) - minZ) / CELL));
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const x = minX + i * CELL, z = minZ + j * CELL;
        const wa = ((b.z - c.z) * (x - c.x) + (c.x - b.x) * (z - c.z)) / det;
        const wb = ((c.z - a.z) * (x - c.x) + (a.x - c.x) * (z - c.z)) / det;
        const wc = 1 - wa - wb;
        if (wa < -1e-4 || wb < -1e-4 || wc < -1e-4) continue;
        const y = wa * a.y + wb * b.y + wc * c.y, had = grid[j * nx + i];
        grid[j * nx + i] = had > y ? had : y; // the ground lies on the plain snow
      }
    }
  }
  const cell = (i: number, j: number) => (i < 0 || j < 0 || i >= nx || j >= nz ? NaN : grid[j * nx + i]);
  // The trailer: how high he stands on its bed or its ramp, and null beside it.
  const bed = data.trailer;
  const bedSpot = (s: number, w: number) => (bed ? [bed.at[0] + s * Math.sin(bed.turn) + w * Math.cos(bed.turn), bed.at[2] + s * Math.cos(bed.turn) - w * Math.sin(bed.turn)] : [0, 0]);
  const bedOwn = (x: number, z: number) => {
    const dx = x - bed!.at[0], dz = z - bed!.at[2];
    return [dx * Math.sin(bed!.turn) + dz * Math.cos(bed!.turn), dx * Math.cos(bed!.turn) - dz * Math.sin(bed!.turn)];
  };
  const onTrailer = (x: number, z: number) => {
    if (!bed) return null;
    const [s, w] = bedOwn(x, z);
    if (Math.abs(w) > bed.wide / 2 || s < -bed.long / 2 || s > bed.long / 2 + bed.ramp) return null;
    return bed.at[1] + bed.lean[0] * s + bed.lean[1] * w + 0.012 + bed.deck * Math.min(1, 1 - (s - bed.long / 2) / bed.ramp) - sag.value * share(s, bed);
  };
  const height = (x: number, z: number) => Math.max(bare(x, z), onTrailer(x, z) ?? -Infinity);
  const bare = (x: number, z: number) => {
    const fx = (x - minX) / CELL, fz = (z - minZ) / CELL;
    const i = Math.floor(fx), j = Math.floor(fz);
    const u = fx - i, v = fz - j;
    const h00 = cell(i, j), h10 = cell(i + 1, j), h01 = cell(i, j + 1), h11 = cell(i + 1, j + 1);
    return (h00 * (1 - u) + h10 * u) * (1 - v) + (h01 * (1 - u) + h11 * u) * v;
  };

  // The barn: its middle and the way its aisle points, from the Blender map (y north = -z here).
  const [bx, , bz] = data.spots.barn as number[];
  const angle = data.spots.barnAisle as number;
  const [length, width, aisle] = (data.spots.barnSize as number[] | undefined) ?? BARN_SIZE;
  const cos = Math.cos(angle), sin = Math.sin(angle);
  const local = (x: number, z: number) => {
    const du = x - bx, dv = -(z - bz); // Blender x, y
    return { u: du * cos + dv * sin, v: -du * sin + dv * cos };
  };
  const inBarn = (x: number, z: number, margin = 0) => {
    const { u, v } = local(x, z);
    return Math.abs(u) < length / 2 + margin && Math.abs(v) < width / 2 + margin;
  };
  const onFarm = (x: number, z: number) => {
    // The barn's back corner comes close to the edge: there he may go nearer, to get round behind it.
    const edge = x < bx ? [2, 2.5, 3, 3.5].reduce((near, reach, i) => (near === EDGE && inBarn(x, z, reach) ? TIGHT + ((EDGE - TIGHT) * i) / 4 : near), EDGE) : EDGE;
    for (const [dx, dz] of [[0, 0], [edge, 0], [-edge, 0], [0, edge], [0, -edge]]) {
      if (Number.isNaN(height(x + dx, z + dz))) return false;
    }
    return true;
  };
  const allowed = (x: number, z: number) => {
    if (!onFarm(x, z)) return false;
    if (!inBarn(x, z, BODY)) return true;
    // In through the big doorway at its front. Inside, the aisle, the empty side, and his own stall on the other side.
    const { u, v } = local(x, z);
    const right = u < length / 2 - 0.9 ? width / 2 - 0.9 : aisle - BODY;
    const left = STALLS.some(([from, to]) => u > from + BODY - 0.1 && u < to - BODY + 0.1) ? 0.9 - width / 2 : BODY - aisle;
    return v > left && v < right && u > -length / 2 + 0.6;
  };
  const see = (him: { x: number; z: number }, eye: { x: number; y: number; z: number }) => {
    const h = local(him.x, him.z), e = local(eye.x, eye.z), front = length / 2, inside = Math.abs(h.u) < front && Math.abs(h.v) < width / 2;
    let { u, v } = e;
    // Do they see each other through the big doorway?
    const through = () => {
      const k = (front - h.u) / (u - h.u);
      return (inside || h.u > front) && k > 0 && k < 1 && Math.abs(h.v + (v - h.v) * k) < aisle - 0.1;
    };
    let door = through();
    if (inside ? !door : door) {
      u = Math.min(front - 0.3, Math.max(0.35 - front, u));
      const tv = Math.min(1, Math.max(0, (1.7 - Math.abs(u - TV.u)) / 0.7)); // not in behind the TV
      v = Math.min(width / 2 - 0.35 - TV.deep * tv, Math.max(0.35 - width / 2, v));
      door = through();
    } else if (inside) return void (eye.y = Math.min(2.3, eye.y));
    if (!inside && !door) {
      [u, v] = [e.u, e.v];
      // He is outside, and no wall may come between: up to the first one, seen from him.
      let clear = 1;
      for (let i = 1; i <= 40 && clear === 1; i++) {
        const a = h.u + ((e.u - h.u) * i) / 40, b = h.v + ((e.v - h.v) * i) / 40, deep = Math.max(Math.abs(a) - front, Math.abs(b) - width / 2);
        if (deep < 0.3 && deep < Math.max(Math.abs(h.u) - front, Math.abs(h.v) - width / 2)) clear = (i - 1) / 40;
      }
      if (clear === 1) return;
      u = h.u + (e.u - h.u) * clear;
      v = h.v + (e.v - h.v) * clear;
    }
    eye.x = bx + u * cos - v * sin;
    eye.z = bz - (u * sin + v * cos);
    if (inside || door) eye.y = Math.min(2.3, eye.y);
  };

  // The trough and the trailer's sides are thick lines: [x1, z1, x2, z2, half their thickness].
  const [tx, , tz] = data.spots.trough as number[];
  const lines = [[tx, tz - 0.32, tx, tz + 0.32, 0.42]];
  if (bed) {
    // Its two long sides, ramp and all, and its front with the hitch: he goes on from behind and comes off the same way.
    const L = bed.long / 2, W = bed.wide / 2, line = (s1: number, w1: number, s2: number, w2: number, r: number) => lines.unshift([...bedSpot(s1, w1), ...bedSpot(s2, w2), r]);
    for (const w of [-1, 1]) {
      line(-L, w * W, L + bed.ramp - 0.2, w * W, 0.03);
      line(-0.42, w * (W + 0.17), 0.42, w * (W + 0.17), 0.13); // its wheels
    }
    line(-L, -W, -L, W, 0.03); // the board across its front
    line(-L - 0.2, 0, -2.3, 0, 0.12);
    if (level === 0) line(L + bed.ramp - 0.2, -W, L + bed.ramp - 0.2, W, 0.03); // on slow devices it is only to look at
  }
  const trough = lines[lines.length - 1];
  const moveTrough = (at = { x: tx, z: tz }, yaw = 0) => {
    const dx = Math.sin(yaw) * 0.32, dz = Math.cos(yaw) * 0.32;
    trough[0] = at.x - dx;
    trough[1] = at.z - dz;
    trough[2] = at.x + dx;
    trough[3] = at.z + dz;
  };

  // The barn's walls as lines along (u) and across (v) it, each half a wall inside the outline. The big
  // doorway leaves a gap in the front one, and so has the front of his own stall.
  const L = length / 2 - 0.08, W = width / 2 - 0.08;
  const walls = [[-L, -W, L, -W], [-L, W, L, W], [-L, -W, -L, W], [L, -W, L, -aisle], [L, aisle, L, W], [-L, -aisle, STALLS[0][0], -aisle], [STALLS[0][1], -aisle, L, -aisle], [0, -aisle, 0, -W]];
  /** Pushes him out of the walls, by changing him. Says how deep he still is. */
  const clear = (him: Stance) => {
    let deep = 0, touched = false;
    for (let round = 0; round < 4; round++) {
      deep = 0;
      for (const [along, r] of WHOLE) {
        const { u, v } = local(him.x + Math.sin(him.yaw) * along, him.z + Math.cos(him.yaw) * along);
        for (const [u1, v1, u2, v2] of walls) {
          const eu = u2 - u1, ev = v2 - v1;
          const k = Math.min(1, Math.max(0, ((u - u1) * eu + (v - v1) * ev) / (eu * eu + ev * ev)));
          const du = u - u1 - eu * k, dv = v - v1 - ev * k;
          const far = Math.hypot(du, dv) || 1e-6;
          const into = r + 0.08 - far;
          if (into <= 0) continue;
          touched = true;
          deep = Math.max(deep, into);
          const pu = (du / far) * into, pv = (dv / far) * into;
          him.x += pu * cos - pv * sin;
          him.z -= pu * sin + pv * cos;
          break; // the next circle sees where he is now
        }
      }
      if (deep === 0) break;
    }
    return { deep, touched };
  };
  /** Any part of him went from one side of a wall to the other between these two. */
  const crossed = (a: Stance, b: Stance) =>
    WHOLE.some(([along]) => {
      const p = local(a.x + Math.sin(a.yaw) * along, a.z + Math.cos(a.yaw) * along);
      const q = local(b.x + Math.sin(b.yaw) * along, b.z + Math.cos(b.yaw) * along);
      return walls.some(([u1, v1, u2, v2]) => {
        const side = (u: number, v: number) => (u2 - u1) * (v - v1) - (v2 - v1) * (u - u1);
        const across = (u: number, v: number) => (q.u - p.u) * (v - p.v) - (q.v - p.v) * (u - p.u);
        return side(p.u, p.v) * side(q.u, q.v) < 0 && across(u1, v1) * across(u2, v2) < 0;
      });
    });
  const him: Stance = { x: 0, z: 0, yaw: 0 };
  const was: Stance = { x: 0, z: 0, yaw: 0 };
  const probe: Stance = { x: 0, z: 0, yaw: 0 };
  let touching = false;
  /** Tries one small step from `was`, pushed out of the walls. False, and no step, if there is no room. */
  const tryStep = (dx: number, dz: number, turn: number, deep: number) => {
    Object.assign(him, { x: was.x + dx, z: was.z + dz, yaw: was.yaw + turn });
    const now = clear(him);
    touching ||= now.touched;
    if (now.deep <= Math.max(0.03, deep) && onFarm(him.x, him.z) && !crossed(was, him)) return true;
    Object.assign(him, was);
    return false;
  };
  /**
   * Near a tree, the trailer, the barn's outside or the farm's edge (where its fence is) he turns to go along it, a little more the
   * closer he is, and curls round its end by himself. Closer than he likes, he eases back out from it.
   * Only where he is counts, never what he bumped into a moment ago: that made him shake against the boards.
   */
  const TIGHTER = 0.45, NOSE = 0.85; // how close his side comes, and how much further his chest reaches
  const circles = [...data.solid.circles.filter(([x, z]) => !isBush(x, z)), [OUTHOUSE.x, OUTHOUSE.z, OUTHOUSE.r], [MARTINS.x, MARTINS.z, MARTINS.r]]; // he steps on the bushes
  type Skirt = { x1: number; z1: number; ex: number; ez: number; long: number; r: number; side: number; loose: [boolean, boolean]; what: "thing" | "barn" | "edge" };
  const skirted: Skirt[] = [];
  const skirt = ([x1, z1, x2, z2]: number[], r: number, side: number, what: Skirt["what"] = "thing", loose: [boolean, boolean] = [false, false]) =>
    skirted.push({ x1, z1, ex: x2 - x1, ez: z2 - z1, long: Math.hypot(x2 - x1, z2 - z1), r, side, loose, what });
  for (const [x, z, r] of circles) if (r > 0.2) skirt([x, z, x, z], r - 0.05, TIGHTER + 0.1);
  if (bed) {
    const L = bed.long / 2, W = bed.wide / 2;
    for (const w of [-W, W]) skirt([...bedSpot(-L, w), ...bedSpot(L + bed.ramp - 0.2, w)], 0, TIGHTER, "thing", [false, true]);
    for (const w of [-W - 0.17, W + 0.17]) skirt([...bedSpot(-0.42, w), ...bedSpot(0.42, w)], 0.13, TIGHTER);
    skirt([...bedSpot(-L, 0), ...bedSpot(-2.3, 0)], 0.12, TIGHTER);
    if (level === 0) skirt([...bedSpot(L + bed.ramp - 0.2, -W), ...bedSpot(L + bed.ramp - 0.2, W)], 0, TIGHTER);
  }
  const out = (u: number, v: number) => [bx + u * cos - v * sin, bz - (u * sin + v * cos)];
  for (const [u1, v1, u2, v2] of walls) if (Math.abs(v1) === W || v1 !== v2) skirt([...out(u1, v1), ...out(u2, v2)], 0.08, TIGHTER + 0.1, "barn", [Math.abs(v1) === aisle, Math.abs(v2) === aisle]);
  for (const [x1, z1, x2, z2] of [[minX, minZ, maxX, minZ], [maxX, minZ, maxX, maxZ], [maxX, maxZ, minX, maxZ], [minX, maxZ, minX, minZ]]) skirt([x1, z1, x2, z2], EDGE, 0.1, "edge");
  /** What is near him: which way it pushes, how far it is, and how squarely he may head into it (below zero: he has to head out). */
  const around = (x: number, z: number, reach: number) => {
    const inside = inBarn(x, z), behind = x < bx && inBarn(x, z, 2);
    const near: { nx: number; nz: number; far: number; into: number; side: number }[] = [];
    for (const s of skirted) {
      if ((s.what === "barn" && inside) || (s.what === "edge" && behind)) continue;
      const k = s.long ? Math.min(1, Math.max(0, ((x - s.x1) * s.ex + (z - s.z1) * s.ez) / s.long ** 2)) : 0;
      const dx = x - s.x1 - s.ex * k, dz = z - s.z1 - s.ez * k, long = Math.hypot(dx, dz) || 1e-6, far = long - s.r;
      const toEnd = Math.min(s.loose[0] ? k * s.long : 9, s.loose[1] ? (1 - k) * s.long : 9);
      const side = Math.min(s.side, TIGHTER + toEnd * 0.5);
      if (far < side + reach) near.push({ nx: dx / long, nz: dz / long, far, side, into: Math.max(-0.35, (far - side) / NOSE) });
    }
    // Something on both sides of him: straight on between them, no weaving.
    for (const n of near) if (n.into < 0 && near.some((o) => o.nx * n.nx + o.nz * n.nz < -0.3)) n.into = 0;
    return near.sort((a, b) => a.far - b.far);
  };
  // Which way he went when he met it, and for how many more frames he sticks to that.
  let turnedTo = 0, sticks = 0;
  const goAlong = (at: Stance, goal: number) => {
    let gx = Math.sin(goal), gz = Math.cos(goal), met = false;
    const fx = Math.sin(at.yaw), fz = Math.cos(at.yaw);
    const near = around(at.x, at.z, NOSE);
    for (const n of near) {
      if (-(gx * n.nx + gz * n.nz) <= n.into) continue;
      const tx = -n.nz, tz = n.nx;
      // Clearly along it: that way. Else on the way he is already going round, or the way he faces.
      const along = gx * tx + gz * tz;
      const wish = Math.abs(along) > 0.6 ? along : turnedTo || along + 0.6 * (fx * tx + fz * tz);
      const flat = Math.sqrt(1 - n.into ** 2);
      const go = (way: number) => [tx * way * flat - n.nx * n.into, tz * way * flat - n.nz * n.into];
      const fits = ([x, z]: number[]) => near.every((o) => -(x * o.nx + z * o.nz) <= o.into + 0.4); // a slight bend is no corner
      let way = wish < 0 ? -1 : 1;
      if (!fits(go(way)) && fits(go(-way))) way = -way; // out of a corner, not into it
      [gx, gz] = go(way);
      turnedTo = way;
      met = true;
    }
    if (met) sticks = 20;
    else if (--sticks < 0) turnedTo = 0;
    return met ? Math.atan2(gx, gz) : goal;
  };
  // The wall he last leaned on: the way it pushed him, and how many frames ago.
  const wall = { x: 0, z: 0, ago: 99 };
  const guide = (at: Stance, goal: number) => {
    const { u, v } = local(at.x, at.z);
    wall.ago++;
    // His heading in the barn's own directions: 1 is straight out of the doorway, -1 straight in.
    const out = Math.sin(goal) * cos - Math.cos(goal) * sin;
    const fromDoor = u - length / 2;
    if (Math.abs(out) > 0.55 && Math.abs(v) < 1.7 && (out < 0 ? fromDoor > -1.3 && fromDoor < 2.6 : fromDoor > -2.6 && fromDoor < 1.3)) {
      // Aim for the middle of the doorway, a little way ahead of him.
      const du = Math.sign(out) * 1.5, dv = -v;
      return Math.atan2(du * cos - dv * sin, -(du * sin + dv * cos));
    }
    // The same for a stall's opening, on his way in or out.
    const across = -Math.sin(goal) * sin - Math.cos(goal) * cos;
    const stall = Math.abs(across) > 0.7 && (across < 0 ? v < 1.3 : v < -0.6) && v > -width / 2 ? STALLS.find(([from, to]) => u > from - 0.1 && u < to + 0.1) : null;
    if (stall && inBarn(at.x, at.z)) {
      const du = (stall[0] + stall[1]) / 2 - u, dv = Math.sign(across) * 1.2;
      return Math.atan2(du * cos - dv * sin, -(du * sin + dv * cos));
    }
    if (bed && onTrailer(at.x, at.z) !== null && bedOwn(at.x, at.z)[0] < bed.long / 2 + bed.ramp - 0.3) {
      // On the trailer: straight up it or straight down it, whichever is nearer. It is too narrow to stand across.
      const down = Math.cos(goal - bed.turn);
      return (Math.abs(down) > 0.3 ? down : Math.cos(at.yaw - bed.turn)) > 0 ? bed.turn : bed.turn + Math.PI;
    }
    if (!inBarn(at.x, at.z, 0.2) || wall.ago > 20) return goAlong(at, goal);
    const into = Math.sin(goal) * wall.x + Math.cos(goal) * wall.z;
    if (into >= -0.05) return goal;
    // Along the wall, whichever way is nearer to where he was going (or already faces, if square on).
    let ax = Math.sin(goal) - into * wall.x, az = Math.cos(goal) - into * wall.z;
    if (Math.hypot(ax, az) < 0.2) {
      const side = Math.sin(at.yaw) * wall.z - Math.cos(at.yaw) * wall.x < 0 ? -1 : 1;
      ax = side * wall.z;
      az = -side * wall.x;
    }
    return Math.atan2(ax + wall.x * 0.12, az + wall.z * 0.12);
  };
  const keepOut = (from: Stance, to: Stance) => {
    const turned = Math.atan2(Math.sin(to.yaw - from.yaw), Math.cos(to.yaw - from.yaw));
    const mx = to.x - from.x, mz = to.z - from.z;
    // Small steps, so that at a gallop his nose can't be through a wall before it is noticed.
    const steps = Math.max(1, Math.ceil((Math.hypot(mx, mz) + Math.abs(turned) * 1.4) / 0.1));
    let touched = false;
    Object.assign(him, from);
    if (inBarn(to.x, to.z, 1.7) || inBarn(from.x, from.z, 1.7)) {
      touching = false;
      for (let i = 0; i < steps; i++) {
        Object.assign(was, him);
        const deep = clear(Object.assign(probe, him)).deep;
        const x = mx / steps, z = mz / steps, turn = turned / steps;
        // Tight against something: just the move, a slide along the farm's edge, or just the turn may still fit.
        const tries = [[x, z, turn], [x, z, 0], [0, z, turn], [x, 0, turn], [0, z, 0], [x, 0, 0], [0, 0, turn]];
        if (!tries.some(([dx, dz, dy]) => tryStep(dx, dz, dy, deep))) break;
      }
      touched = touching;
      const px = him.x - to.x, pz = him.z - to.z, far = Math.hypot(px, pz);
      if (touched && far > 1e-4) Object.assign(wall, { x: px / far, z: pz / far, ago: 0 });
    } else if (onFarm(to.x, to.z)) Object.assign(him, to);
    else {
      touched = true;
      him.yaw = to.yaw;
      if (onFarm(to.x, from.z)) him.x = to.x;
      else if (onFarm(from.x, to.z)) him.z = to.z;
    }
    if (bed && onTrailer(from.x, from.z) !== null) {
      // Turning round on the trailer he is longer than it is wide: his chest or his hindquarters may swing out over the
      // side, but he stays on the bed, and behind the board across its front.
      const W = bed.wide / 2 - 0.34, [s, w] = bedOwn(him.x, him.z), most = Math.max(...WHOLE.slice(1, 3).map(([along]) => -along * Math.cos(him.yaw - bed.turn)));
      const ns = Math.max(s, most + 0.37 - bed.long / 2), nw = ns < bed.long / 2 + bed.ramp - 0.3 ? Math.min(W, Math.max(-W, w)) : w;
      if (ns !== s || nw !== w) {
        [him.x, him.z] = bedSpot(ns, nw);
        touched = true;
      }
    }
    Object.assign(to, him);
    return touched;
  };

  const added: [number, number, number][] = [];
  const putDown = (x: number, z: number, radius: number) => {
    if (!added.some((a) => a[0] === x && a[1] === z)) added.push([x, z, radius]);
  };
  const pushOut = (spot: { x: number; z: number }, radius: number, noTrough = false) => {
    let touched = false as false | "solid" | "trough";
    const from = (x: number, z: number, r: number, what: "solid" | "trough" = "solid") => {
      const dx = spot.x - x, dz = spot.z - z;
      const far = Math.hypot(dx, dz);
      if (far >= r + radius || far < 1e-6) return;
      spot.x = x + (dx / far) * (r + radius);
      spot.z = z + (dz / far) * (r + radius);
      touched = what;
    };
    for (const [x, z, r] of circles) from(x, z, r);
    for (const [x, z, r] of added) from(x, z, r);
    lines.forEach(([x1, z1, x2, z2, r], i) => {
      if (noTrough && i === lines.length - 1) return;
      const ex = x2 - x1, ez = z2 - z1;
      const along = Math.min(1, Math.max(0, ((spot.x - x1) * ex + (spot.z - z1) * ez) / (ex * ex + ez * ez)));
      from(x1 + ex * along, z1 + ez * along, r, i === lines.length - 1 ? "trough" : "solid");
    });
    return touched;
  };

  // The striped rail. He can't bump into it, only into the X's at its ends: he hops it, as in his run.
  const [jx, , jz] = data.spots.jump as number[];
  const hop = (x: number, z: number) => {
    const near = Math.max(0, 1 - Math.abs(z - jz) / 1.6), over = Math.min(1, Math.max(0, (RAIL + 0.4 - Math.abs(x - jx)) / 0.5));
    return 0.62 * near * near * (3 - 2 * near) * over * over * (3 - 2 * over);
  };
  const inTree = (x: number, z: number) => data.solid.trees.some(([tx, tz, r]) => Math.hypot(x - tx, z - tz) < r + 0.15);
  /** Which way to step, and how far, to where there is room to turn round: off what is near, or in the barn to its open side. */
  const roomy = (x: number, z: number) => {
    if (!inBarn(x, z, 0.4)) {
      const step = { x: 0, z: 0 };
      const near = around(x, z, 0.6);
      // With something on both sides he stays in the middle of it.
      for (const n of near) {
        const room = Math.max(0, 1.2 - n.far) * (near.some((o) => o.nx * n.nx + o.nz * n.nz < -0.3) ? 0.5 : 1);
        step.x += n.nx * room;
        step.z += n.nz * room;
      }
      return Math.hypot(step.x, step.z) > 0.02 && onTrailer(x, z) === null ? step : null;
    }
    const { u, v } = local(x, z);
    const du = Math.min(L - 1.35, Math.max(1.35 - L, u)) - u, dv = (W - aisle) / 2 - v;
    return { x: du * cos - dv * sin, z: -(du * sin + dv * cos) };
  };
  /** How far along the trailer a spot is, or null for off it. */
  const alongTrailer = (x: number, z: number) => (onTrailer(x, z) === null ? null : bedOwn(x, z)[0]);
  return { height, allowed, roomy, alongTrailer, onTrailer: (x: number, z: number) => onTrailer(x, z) !== null, inBarn, inTree, see, putDown, moveTrough, guide, keepOut, pushOut, hop };
}
