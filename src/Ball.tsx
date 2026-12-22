// Naji's ball: a big horse ball in the card's colors, by the corner of the barn that faces the water tank.
// He bumps it and it rolls: down hills, off fences, trees, bales and the barn, through the big doors, and
// over the field's low rail if he hits it hard enough. A few numbers and no physics engine. Only the fastest
// devices fetch it, once Explore is pressed (treats() in strong.ts).
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import { Color, Float32BufferAttribute, Mesh, MeshStandardMaterial, Quaternion, SphereGeometry, Vector3 } from "three";
import type { Farmland } from "./explore";
import type { Hay } from "./hay";
import { pop } from "./pop";
import type { SceneData } from "./scene";
import { sound } from "./sound";

const R = 0.36; // meters: knee high to him
/** Along the barn's aisle toward us, and across it toward the empty side: just off the corner. */
const SPOT = { u: 3.55, v: 3.15 };
const HIM = 0.42; // each half of him is a circle this big
const GRAVITY = 9.8;
const BOUNCE = 0.62;
const TOP = 8; // meters a second
const HOP = 3.4; // and upward: about as high as his back

export type BallGame = ReturnType<typeof makeGame>;

function makeGame(scene: SceneData) {
  const [bx, , bz] = scene.spots.barn as number[];
  const angle = scene.spots.barnAisle as number;
  const cos = Math.cos(angle), sin = Math.sin(angle);
  const home = new Vector3(bx + SPOT.u * cos - SPOT.v * sin, 0, bz - (SPOT.u * sin + SPOT.v * cos));
  const [g1, g2] = scene.spots.gapPosts as number[][];
  const railTop = (scene.spots.bottomRail as number[])[0] + 0.06;

  const at = home.clone();
  const speed = new Vector3();
  const turn = new Quaternion();
  const step = new Quaternion();
  const axis = new Vector3();
  const probe = { x: 0, z: 0 };
  let rolling = false;
  let ground: Farmland | undefined;
  // Where it was a moment ago: a ball that has got nowhere lies still.
  const was = { x: 0, z: 0, time: 0 };

  /** Turns it back from something whose face points this way. */
  const bounce = (nx: number, nz: number) => {
    const into = speed.x * nx + speed.z * nz;
    if (into >= 0) return;
    speed.x -= (1 + BOUNCE) * into * nx;
    speed.z -= (1 + BOUNCE) * into * nz;
    if (into < -0.8) sound.ball(Math.min(1, -into * 0.16));
  };

  /** Moves it along the ground, unless something is in the way: then it bounces. */
  const move = (dx: number, dz: number, land: Farmland, hay: Hay) => {
    const x = at.x + dx, z = at.z + dz;
    probe.x = x;
    probe.z = z;
    // The field's low rail: only a ball in the air clears it.
    const low = at.y - R - land.height(at.x, at.z) < railTop;
    const rail = g1[2];
    if (low && x > g1[0] && x < g2[0] && Math.abs(z - rail) < R + 0.05) probe.z = rail + Math.sign(at.z - rail) * (R + 0.05);
    land.pushOut(probe, R);
    hay.block(probe, at.y - R, R);
    const px = probe.x - x, pz = probe.z - z;
    const out = Math.hypot(px, pz);
    if (out > 1e-6) bounce(px / out, pz / out);
    if (land.allowed(probe.x, probe.z)) {
      at.x = probe.x;
      at.z = probe.z;
      return true;
    }
    // The barn's walls, and the farm's edge: its face points to where there is room.
    let nx = 0, nz = 0;
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      if (!land.allowed(probe.x + Math.cos(a) * 0.3, probe.z + Math.sin(a) * 0.3)) continue;
      nx += Math.cos(a);
      nz += Math.sin(a);
    }
    const long = Math.hypot(nx, nz);
    if (long > 0.01) bounce(nx / long, nz / long);
    else speed.set(-speed.x * BOUNCE, speed.y, -speed.z * BOUNCE);
    return false;
  };

  return {
    at,
    speed,
    turn,
    home,
    /** Back to the corner of the barn, lying still. */
    reset() {
      at.copy(home);
      at.y = (ground?.height(at.x, at.z) || 0) + R;
      speed.set(0, 0, 0);
      turn.identity();
      rolling = false;
    },
    /** Half of him is at x, z, going this fast this way. */
    bump(x: number, y: number, z: number, vx: number, vz: number, land: Farmland, hay: Hay) {
      const dx = at.x - x, dz = at.z - z;
      const far = Math.hypot(dx, dz) || 1e-6;
      const near = HIM + R;
      if (far >= near || at.y - R - y > 1.3) return;
      const nx = dx / far, nz = dz / far;
      const into = (speed.x - vx) * nx + (speed.z - vz) * nz;
      if (into < -0.05) {
        // Off his chest or his legs, and partly on the way he is going, so he can dribble it.
        speed.x += -1.45 * into * nx + vx * 0.3;
        speed.z += -1.45 * into * nz + vz * 0.3;
        speed.y = Math.max(speed.y, -into * 0.42);
        if (into < -0.5) sound.ball(Math.min(1, 0.25 - into * 0.14));
        rolling = true;
      }
      // Pinned against something, it squirts up instead of sticking to him.
      if (!move(nx * (near - far), nz * (near - far), land, hay)) speed.y = Math.max(speed.y, 1.8);
    },
    step(dt: number, land: Farmland, hay: Hay) {
      if (ground !== land) {
        ground = land;
        at.y = land.height(at.x, at.z) + R;
      }
      if (!rolling) return;
      const fast = Math.hypot(speed.x, speed.z);
      if (fast > TOP) {
        speed.x *= TOP / fast;
        speed.z *= TOP / fast;
      }
      speed.y = Math.min(speed.y, HOP);
      const x = at.x, z = at.z;
      move(speed.x * dt, speed.z * dt, land, hay);
      speed.y -= GRAVITY * dt;
      at.y += speed.y * dt;
      const floor = (land.height(at.x, at.z) || 0) + R;
      if (at.y <= floor) {
        // How fast the ground itself rises under it as it rolls.
        const rise = Math.min(1.5, Math.max(-1.5, (floor - R - (land.height(x, z) || 0)) / dt));
        at.y = floor;
        const hit = speed.y - rise;
        if (hit < -1.1) {
          speed.y = rise - hit * BOUNCE;
          if (hit < -1.6) sound.ball(Math.min(0.7, -hit * 0.12));
        } else speed.y = rise;
        // Hills pull it down, and the snow slows it.
        const e = 0.3;
        const gx = (land.height(at.x + e, at.z) - land.height(at.x - e, at.z)) / (2 * e) || 0;
        const gz = (land.height(at.x, at.z + e) - land.height(at.x, at.z - e)) / (2 * e) || 0;
        speed.x -= gx * GRAVITY * 0.7 * dt;
        speed.z -= gz * GRAVITY * 0.7 * dt;
        const now = Math.hypot(speed.x, speed.z);
        const slower = Math.max(0, now * Math.exp(-dt * 0.45) - 0.55 * dt);
        if (now > 0) {
          speed.x *= slower / now;
          speed.z *= slower / now;
        }
        was.time += dt;
        let stuck = false;
        if (was.time > 0.8) {
          stuck = Math.hypot(at.x - was.x, at.z - was.z) < 0.04;
          Object.assign(was, { x: at.x, z: at.z, time: 0 });
        }
        if (stuck || (slower < 0.04 && Math.hypot(gx, gz) < 0.09)) {
          speed.set(0, 0, 0);
          rolling = false;
        }
      }
      // It turns as far as it has rolled.
      const mx = at.x - x, mz = at.z - z;
      const gone = Math.hypot(mx, mz);
      if (gone > 1e-6) turn.premultiply(step.setFromAxisAngle(axis.set(mz / gone, 0, -mx / gone), gone / R)).normalize();
    },
  };
}

/** Six panels, red, cream and green, with a cream button at each end. */
function paintedBall() {
  const shape = new SphereGeometry(R, 48, 24).toNonIndexed();
  const at = shape.getAttribute("position");
  const colors = ["#a81f36", "#f6eddc", "#24634a"].map((c) => new Color(c));
  const color: number[] = [];
  for (let t = 0; t < at.count; t += 3) {
    const x = (at.getX(t) + at.getX(t + 1) + at.getX(t + 2)) / 3;
    const y = (at.getY(t) + at.getY(t + 1) + at.getY(t + 2)) / 3;
    const z = (at.getZ(t) + at.getZ(t + 1) + at.getZ(t + 2)) / 3;
    const panel = Math.floor(((Math.atan2(z, x) / (Math.PI * 2) + 1) % 1) * 6) % 3;
    const c = colors[Math.abs(y) > R * 0.965 ? 1 : panel];
    for (let k = 0; k < 3; k++) color.push(c.r, c.g, c.b);
  }
  shape.setAttribute("color", new Float32BufferAttribute(color, 3));
  // Lying a little on its side, so all three colors show.
  return shape.rotateZ(0.9).rotateY(0.5);
}

export default function Ball({ scene, onGame }: { scene: SceneData; onGame: (game: BallGame | null) => void }) {
  const { game, ball, follow, drop } = useMemo(() => {
    const game = makeGame(scene);
    const ball = new Mesh(paintedBall(), new MeshStandardMaterial({ vertexColors: true, roughness: 0.42 }));
    ball.castShadow = true;
    const follow = () => {
      ball.position.copy(game.at);
      ball.quaternion.copy(game.turn);
      // It comes up last when the farm pops up, and goes first when it folds away.
      const up = Math.max(0, pop.value * 8 - 7);
      ball.visible = up > 0;
      ball.scale.setScalar(Math.max(0.001, up));
    };
    const drop = () => {
      ball.geometry.dispose();
      ball.material.dispose();
    };
    return { game, ball, follow, drop };
  }, [scene]);
  useEffect(() => {
    onGame(game);
    return () => onGame(null);
  }, [game, onGame]);
  useEffect(() => drop, [drop]);
  useFrame(follow);
  return <primitive object={ball} />;
}
