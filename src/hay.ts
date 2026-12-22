// The hay in Explore. Each bale is a point with a spin: he bumps it, it hops away, tumbles, and comes
// to rest flat on one of its sides, ready to be knocked again. A bale on top of one that has gone drops
// down. On fast devices the third or fourth good knock breaks it into flakes, the thick slices a real
// bale is made of, and he can kick those about too. On medium ones a bale never breaks, and on slow
// ones they are solid and stay put (`block`). See quality.ts.
// No physics engine: a few numbers for each piece, and still pieces cost nothing.
import { BufferAttribute, BufferGeometry, DoubleSide, DynamicDrawUsage, InstancedMesh, Matrix4, MeshBasicMaterial, Quaternion, Vector3 } from "three";
import { onEnd, onSide, PAPER, strawPicture } from "./bale";
import type { Farmland } from "./explore";
import { loaded } from "./load";
import { baleMoves, baleSnow } from "./pop";
import type { SceneData } from "./scene";

const GRAVITY = 9.8;
const REACH = 0.42; // a bale's half-width on the ground, near enough
const FLAKES = 6; // to a bale
const TOUGH = [3, 4]; // knocks a bale takes: every other one is tougher
const KNOCK = 1.2; // slower than this is a nudge and doesn't count, meters a second
const BETWEEN = 0.7; // seconds before the next knock counts, so one charge is one knock
const UP = new Vector3(0, 1, 0);

type Body = {
  at: Vector3;
  speed: Vector3;
  turn: Quaternion;
  axis: Vector3;
  spin: number;
  /** Its own narrow, up and long ways before any turn, and half its size along each. */
  ways: Vector3[];
  half: Vector3;
  moving: boolean;
};
type Bale = Body & { home: Vector3; under: number[]; gone: boolean; split: boolean; knocks: number; wait: number };
type Flake = Body & { out: boolean; slot: number }; // slot: its place in the drawing, in the order bales broke

export type Hay = ReturnType<typeof makeHay>;
const some = (a: number, b: number) => a + Math.random() * (b - a);

export function makeHay(data: SceneData, breaks: boolean, onSplit?: (at: Vector3, vx: number, vz: number) => void, onShed?: (at: Vector3, vx: number, vz: number) => void) {
  const list = data.solid.bales;
  const body = (at: Vector3, turn: number, half: Vector3): Body => ({
    at,
    speed: new Vector3(),
    turn: new Quaternion(),
    axis: new Vector3(1, 0, 0),
    spin: 0,
    ways: [new Vector3(Math.cos(turn), 0, Math.sin(turn)), UP.clone(), new Vector3(-Math.sin(turn), 0, Math.cos(turn))],
    half,
    moving: false,
  });
  const bales: Bale[] = list.map((b, i) => ({
    ...body(new Vector3(...b.at), b.turn, new Vector3(b.wide / 2, b.tall / 2, b.long / 2)),
    home: new Vector3(...b.at),
    under: list.flatMap((o, k) => (k !== i && b.at[1] - o.at[1] > 0.3 && Math.hypot(b.at[0] - o.at[0], b.at[2] - o.at[2]) < 0.95 ? [k] : [])),
    gone: false,
    split: false,
    knocks: 0,
    wait: 0,
  }));
  // The two on the trailer come after the farm's own.
  for (const { at, ways, half } of data.trailer ? loaded(data.trailer) : []) bales.push({ ...body(at, 0, half), ways, home: at.clone(), under: [], gone: false, split: false, knocks: 0, wait: 0 });
  const flakes: Flake[] = bales.flatMap((b) =>
    Array.from({ length: FLAKES }, () => ({ ...body(new Vector3(), 0, b.half.clone().setZ(b.half.z / FLAKES)), ways: b.ways, out: false, slot: 0 })),
  );
  const mesh = new InstancedMesh(flakeShape(), new MeshBasicMaterial({ map: strawPicture(), vertexColors: true, toneMapped: false, side: DoubleSide }), flakes.length);
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.count = 0; // only the broken bales' flakes are drawn

  const way = new Vector3();
  const size = new Vector3();
  const back = new Matrix4();
  const own = new Matrix4();
  const step = new Quaternion();
  const nothing = new Matrix4().makeScale(0, 0, 0);

  /** How far it reaches below its middle, the way it is turned now. */
  const reachDown = (b: Body) => b.ways.reduce((sum, w, k) => sum + Math.abs(way.copy(w).applyQuaternion(b.turn).y) * b.half.getComponent(k), 0);

  const place = (b: Bale, i: number) => {
    if (b.split) baleMoves[i].copy(nothing);
    else baleMoves[i].makeRotationFromQuaternion(b.turn).setPosition(b.at).multiply(back.makeTranslation(-b.home.x, -b.home.y, -b.home.z));
  };
  const placeFlake = (f: Flake) => {
    own.makeBasis(f.ways[0], f.ways[1], f.ways[2]).scale(size.copy(f.half).multiplyScalar(2));
    mesh.setMatrixAt(f.slot, back.makeRotationFromQuaternion(f.turn).setPosition(f.at).multiply(own));
  };

  /** Turns a resting piece the last few degrees, so it lies flat on its nearest side. */
  const settle = (b: Body, dt: number) => {
    let best = 0, flattest = -1;
    b.ways.forEach((w, k) => {
      const y = Math.abs(way.copy(w).applyQuaternion(b.turn).y) / b.half.getComponent(k); // rather on its big side
      if (y > flattest) [best, flattest] = [k, y];
    });
    way.copy(b.ways[best]).applyQuaternion(b.turn);
    const goal = way.y < 0 ? way.negate() : way;
    const off = Math.acos(Math.min(1, goal.y));
    if (off < 0.004) return true;
    b.axis.crossVectors(goal, UP).normalize();
    b.turn.premultiply(step.setFromAxisAngle(b.axis, Math.min(off, dt * 5))).normalize();
    return false;
  };

  /** One step of flying, bouncing and coming to rest. */
  const tumble = (b: Body, dt: number, land: Farmland) => {
    b.speed.y -= GRAVITY * dt;
    const x = b.at.x + b.speed.x * dt, z = b.at.z + b.speed.z * dt;
    if (Number.isNaN(land.height(x + Math.sign(b.speed.x) * 0.7, z + Math.sign(b.speed.z) * 0.7)) || land.inBarn(x, z, 0.5)) {
      b.speed.x *= -0.3; // the edge of the board, or the barn's wall
      b.speed.z *= -0.3;
    } else {
      b.at.x = x;
      b.at.z = z;
    }
    b.at.y += b.speed.y * dt;
    b.turn.premultiply(step.setFromAxisAngle(b.axis, b.spin * dt)).normalize();
    const floor = (land.height(b.at.x, b.at.z) || 0) + reachDown(b);
    if (b.at.y > floor) return;
    b.at.y = floor;
    if (b.speed.y < -1.2) {
      b.speed.y *= -0.25;
      b.spin *= 0.6;
      return;
    }
    b.speed.y = 0;
    const drag = Math.exp(-dt * 5);
    b.speed.x *= drag;
    b.speed.z *= drag;
    b.spin *= Math.exp(-dt * 8);
    const flat = Math.abs(b.spin) < 0.8 && settle(b, dt);
    b.at.y = (land.height(b.at.x, b.at.z) || 0) + reachDown(b);
    if (flat && Math.hypot(b.speed.x, b.speed.z) < 0.05) b.moving = false;
  };

  /** Its cap of snow comes off, the first time it is knocked. */
  const shed = (b: Bale, i: number) => {
    if (!baleSnow[i]) return;
    baleSnow[i] = 0;
    onShed?.(b.at, b.speed.x, b.speed.z);
  };

  /** Breaks a bale: it vanishes and its flakes fan out from where it was, still going its way. */
  const split = (b: Bale, i: number) => {
    b.split = b.gone = true;
    b.moving = false;
    place(b, i);
    const long = way.copy(b.ways[2]).applyQuaternion(b.turn).clone();
    for (let k = 0; k < FLAKES; k++) {
      const f = flakes[i * FLAKES + k];
      const along = k - (FLAKES - 1) / 2;
      f.out = f.moving = true;
      f.slot = mesh.count++;
      f.turn.copy(b.turn);
      f.at.copy(b.at).addScaledVector(long, along * f.half.z * 2);
      f.speed.copy(b.speed).multiplyScalar(some(0.55, 1.05)).addScaledVector(long, along * some(0.35, 0.8));
      f.speed.y = Math.max(0.6, b.speed.y * 0.7) + some(0, 1.4);
      f.axis.set(some(-1, 1), some(-0.3, 0.3), some(-1, 1)).normalize();
      f.spin = some(1.5, 6);
      placeFlake(f);
    }
    mesh.visible = true;
    mesh.instanceMatrix.needsUpdate = true;
    onSplit?.(b.at, b.speed.x, b.speed.z);
  };

  return {
    bales,
    flakes,
    /** The loose flakes, to draw. */
    mesh,
    /** Puts every bale back where it was. */
    reset() {
      bales.forEach((b, i) => {
        b.at.copy(b.home);
        b.speed.set(0, 0, 0);
        b.turn.identity();
        b.spin = 0;
        b.moving = b.gone = b.split = false;
        b.knocks = b.wait = 0;
        baleMoves[i].identity();
        baleSnow[i] = 1;
      });
      for (const f of flakes) f.out = f.moving = false;
      mesh.visible = false;
      mesh.count = 0;
    },
    /** Anything still tumbling. */
    busy: () => bales.some((b) => b.moving) || flakes.some((f) => f.moving),
    /** Sends one bale off this way, in meters a second (for the show). */
    knock(i: number, vx: number, vy: number, vz: number) {
      const b = bales[i];
      b.speed.set(vx, vy, vz);
      b.axis.set(vz, 0, -vx).normalize();
      b.spin = 1 + Math.hypot(vx, vz);
      b.moving = b.gone = true;
      shed(b, i);
    },
    /** Slower devices: the bales are solid. Pushes a circle of him out of them. True if it touched. */
    block(spot: { x: number; z: number }, y: number, radius: number) {
      let touched = false;
      for (const b of bales) {
        if (b.split || b.at.y - y > 1.5) continue;
        const long = b.half.z - b.half.x;
        const { x: ex, z: ez } = b.ways[2];
        const along = Math.min(long, Math.max(-long, (spot.x - b.at.x) * ex + (spot.z - b.at.z) * ez));
        const x = b.at.x + ex * along, z = b.at.z + ez * along;
        const far = Math.hypot(spot.x - x, spot.z - z) || 1e-6;
        const near = b.half.x + radius;
        if (far >= near) continue;
        spot.x = x + ((spot.x - x) / far) * near;
        spot.z = z + ((spot.z - z) / far) * near;
        touched = true;
      }
      return touched;
    },
    /** He is at x, z (a circle of him), going this fast this way. True if he hit a bale. */
    bump(x: number, y: number, z: number, radius: number, vx: number, vz: number) {
      let hit = false;
      const speed = Math.hypot(vx, vz);
      const send = (b: Body, reach: number, push: number, up: number) => {
        const dx = b.at.x - x, dz = b.at.z - z;
        const far = Math.hypot(dx, dz) || 1e-6;
        if (far > radius + reach || b.at.y - y > 1.5) return false;
        if (b.moving && b.speed.lengthSq() > 1) return false; // already on its way
        // Mostly the way he is going, partly straight away from him. A walk only shoves it.
        b.speed.set((vx / (speed || 1)) * push * 0.7 + (dx / far) * push * 0.6, up, (vz / (speed || 1)) * push * 0.7 + (dz / far) * push * 0.6);
        b.axis.set(b.speed.z, 0, -b.speed.x).normalize(); // it rolls the way it flies
        b.spin = 1 + speed * 1.7;
        return (b.moving = true);
      };
      bales.forEach((b, i) => {
        if (b.split || !send(b, REACH, 0.8 + speed * 0.95, 0.8 + speed * 0.7)) return;
        hit = b.gone = true;
        shed(b, i);
        if (speed < KNOCK || b.wait > 0) return;
        b.wait = BETWEEN;
        b.knocks++;
        if (breaks && b.knocks >= TOUGH[i % 2]) split(b, i);
      });
      if (speed > 0.3) for (const f of flakes) if (f.out) send(f, 0.2, 0.4 + speed * 0.5, 0.4 + speed * 0.35);
      return hit;
    },
    step(dt: number, land: Farmland) {
      bales.forEach((b, i) => {
        b.wait = Math.max(0, b.wait - dt);
        // What it stood on has gone: down it comes.
        if (!b.moving && !b.gone && b.under.length && b.under.some((k) => bales[k].gone)) {
          b.moving = b.gone = true;
          const k = b.under.find((u) => bales[u].gone)!;
          b.axis.set(bales[k].home.z - b.home.z, 0, b.home.x - bales[k].home.x).normalize();
          b.spin = 1.6;
          shed(b, i);
        }
        if (!b.moving) return;
        tumble(b, dt, land);
        place(b, i);
      });
      if (!mesh.visible) return;
      flakes.forEach((f) => {
        if (!f.moving) return;
        tumble(f, dt, land);
        placeFlake(f);
        mesh.instanceMatrix.needsUpdate = true;
      });
    },
  };
}

/** One flake, 1 by 1 by 1: a lumpy slab with straws sticking out all round it. */
function flakeShape() {
  const at: number[] = [], color: number[] = [], uv: number[] = [];
  // The same lump every time, so a reload looks the same.
  let seed = 7;
  const rand = (a: number, b: number) => a + ((seed = (seed * 16807) % 2147483647) / 2147483647) * (b - a);
  // `on`: its place in the picture of straw. The loose straws are plain gold.
  const corner = (p: number[], shade: number, on?: number[]) => {
    at.push(...p);
    uv.push(...(on ?? PAPER));
    if (on) color.push(shade, shade, shade);
    else color.push(0.8 * shade, 0.59 * shade, 0.27 * shade);
  };
  const N = 5;
  const lump = new Map<string, number[]>();
  const point = (p: number[]) => {
    const key = p.join();
    if (!lump.has(key)) lump.set(key, p.map((v, k) => v + rand(-1, 1) * (k === 2 ? 0.1 : 0.035)));
    return lump.get(key)!;
  };
  for (let axis = 0; axis < 3; axis++) {
    for (const side of [-0.5, 0.5]) {
      const [u, v] = [(axis + 1) % 3, (axis + 2) % 3];
      const cuts = (k: number) => (k === 2 ? 1 : N);
      for (let i = 0; i < cuts(u); i++) {
        for (let j = 0; j < cuts(v); j++) {
          const p = ([[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]] as const).map(([a, b]) => {
            const q = [0, 0, 0];
            q[axis] = side;
            q[u] = (i + a) / cuts(u) - 0.5;
            q[v] = (j + b) / cuts(v) - 0.5;
            return point(q);
          });
          for (let t = 0; t < 6; t += 3) {
            const shade = rand(0.74, 0.92);
            for (let k = 0; k < 3; k++) {
              const q = p[t + k].map((n) => Math.min(1, Math.max(0, n + 0.5)));
              corner(p[t + k], shade, axis === 2 ? onEnd(q[0], q[1]) : onSide(0.4 + 0.1 * q[2], q[axis ? 0 : 1]));
            }
          }
        }
      }
    }
  }
  // Straws lying on its two big sides, light and dark, so it reads as hay and not as a block.
  for (let i = 0; i < 56; i++) {
    const [x, y, a] = [rand(-0.48, 0.48), rand(-0.48, 0.48), rand(0, Math.PI)];
    const z = (i % 2 ? 1 : -1) * rand(0.52, 0.66), long = rand(0.08, 0.2), wide = 0.017;
    const shade = rand(0.6, 1.2);
    const c = Math.cos(a), s = Math.sin(a);
    corner([x - c * long - s * wide, y - s * long + c * wide, z], shade);
    corner([x - c * long + s * wide, y - s * long - c * wide, z], shade);
    corner([x + c * long, y + s * long, z], shade);
  }
  for (let i = 0; i < 44; i++) {
    const a = rand(0, Math.PI * 2);
    const reach = 0.5 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)));
    const from = [Math.cos(a) * reach * 0.8, Math.sin(a) * reach * 0.8, rand(-0.5, 0.5)];
    const lean = a + rand(-0.9, 0.9), long = rand(0.16, 0.42), wide = 0.02;
    const to = [from[0] + Math.cos(lean) * long, from[1] + Math.sin(lean) * long, from[2] + rand(-0.6, 0.6)];
    const shade = rand(0.85, 1.25);
    corner([from[0] - Math.sin(lean) * wide, from[1] + Math.cos(lean) * wide, from[2]], shade * 0.8);
    corner([from[0] + Math.sin(lean) * wide, from[1] - Math.cos(lean) * wide, from[2]], shade * 0.8);
    corner(to, shade);
  }
  const shape = new BufferGeometry();
  shape.setAttribute("position", new BufferAttribute(new Float32Array(at), 3));
  shape.setAttribute("color", new BufferAttribute(new Float32Array(color), 3));
  shape.setAttribute("uv", new BufferAttribute(new Float32Array(uv), 2));
  return shape;
}
