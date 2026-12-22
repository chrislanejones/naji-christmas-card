// The camera while you are down there with him. Explore: it rides along behind him. Meet Naji: it goes round him, close by.
// At the rope in the barn: it looks at Grandma's nativity over his head.
//
// Each frame of `follow` goes from where the camera was: along with him, at its distance, back behind him, round by however
// much you look away, and last out of whatever it must not be in. The order matters: each one starts from the last one's place.
import type { OrbitControls } from "@react-three/drei";
import type { ComponentRef } from "react";
import { Quaternion, Vector3, type PerspectiveCamera } from "three";
import { cut } from "../cut";
import { device } from "../device";
import type { Farmland } from "../explore";
import type { Drive, Riding } from "../Naji";
import { look, ride } from "../ride";
import { smoother } from "../scene";
import type { Ground } from "./ground";
import { circle, lookFrom, orbitTo, part, turnTo } from "./orbit";
import { inBarnAt, ROPE, type BarnSpot } from "./places";

export type Controls = ComponentRef<typeof OrbitControls>;

/** A touch screen: the view follows him all by itself, and looking around is calmer. */
const THUMBS = device.touch;

/** The camera's angle, down here. */
const FOV = 45;
/** How far up the view tips in the barn: nearly straight up. */
const TIPS = 1.15;
/** The second pad pushed all the way: how far the view goes round him, down on him from above, lower, and tipped up out of doors. */
const LOOK = { round: 2.9, down: 0.75, up: 0.3, tip: 0.3 };

type Now = { dt: number; aspect: number; calm: boolean; explore: boolean; visit: boolean; looking: boolean; onLooked?: () => void };
type Parts = { him: Drive; me: Riding; ground: Ground; barn: BarnSpot; atRope: () => boolean };

export function makeRideCamera({ him, me, ground, barn, atRope }: Parts) {
  const middle = new Vector3(), eye = new Vector3(), free = new Vector3(), aim = new Vector3();
  let aimed = false; // it is down here with him, so it goes on from where it was
  /** How far behind him it rides, and the screen and the scene that was for. */
  let away = { far: 6.5, aspect: 0, visit: false };

  // What you do with it yourself.
  let dragging = false;
  let draggedAt = -Infinity; // when you last let go of the view, so it doesn't swing back at once
  let rodeAt = 0; // when he last moved: the view goes on round behind him after that, unless you have dragged it since
  let backFor = 0; // seconds left of swinging the view back behind him (the button between the pads)
  /** Touch screens: how far you look away from where the view would be by itself (round, and up), and where it was last. */
  const glance = { round: 0, up: 0, lastRound: 0, lastUp: 0 };
  let tipped = 0; // how far the view is tipped up, to see the rafters and up into the tower
  let lookedUp = false; // with the pad, so the view comes down again once it is let go

  /** The barn: how much the view is its own in there, how far it is cut open, and seconds since it was in the way. */
  const room = { in: 0, open: 0, clear: 9 };

  // Meet Naji, and the rope.
  let turning = false; // it goes round him by itself, until you do
  let hush = 0; // seconds he has stood with you, or seconds at the rope
  /** From the rope back to riding: how far along that is, where the view was, and where it would be by itself. */
  let glide: { k: number; at: Vector3; turn: Quaternion; fov: number; own: Vector3; ownTurn: Quaternion } | null = null;

  const from = (cam: PerspectiveCamera, target: Vector3) => lookFrom(eye.subVectors(cam.position, target));
  const inBarn = (land: Farmland | null) => Boolean(land?.inBarn(him.at.x, him.at.z, -0.1));

  // ---------------------------------------------------------------- the rope

  /** Grandma's nativity, from just behind his ears: down over the rope, coming a little closer as it settles. */
  function overTheRope(cam: PerspectiveCamera, { dt, aspect, calm }: Now) {
    const tall = aspect < 0.75, near = calm ? 1 : part((hush += dt), 1.3), { y } = him.at;
    const back = inBarnAt(barn, ROPE.side, ROPE.back + 0.5 * (1 - near)), to = inBarnAt(barn, 0, ROPE.set);
    cam.position.set(back.x, y + ROPE.high + 0.12 * (1 - near), back.z);
    cam.fov = tall ? 62 : 48;
    cam.updateProjectionMatrix();
    cam.lookAt(aim.set(to.x, y + (tall ? -0.45 : 0.62), to.z));
    cut(cam.position, him.at);
    room.open = 0;
    glide = { k: 0, at: cam.position.clone(), turn: cam.quaternion.clone(), fov: cam.fov, own: new Vector3(), ownTurn: new Quaternion() };
    aimed = false;
  }

  /** The view backs off to where it rides, by its own reckoning, and what you see comes along gently. */
  function glideOn(cam: PerspectiveCamera, g: NonNullable<typeof glide>, { dt, calm, explore }: Now) {
    g.k = calm || !explore ? 1 : Math.min(1, g.k + dt / 0.9);
    g.own.copy(cam.position);
    g.ownTurn.copy(cam.quaternion);
    const w = smoother(g.k);
    cam.position.lerpVectors(g.at, g.own, w);
    cam.quaternion.slerpQuaternions(g.turn, g.ownTurn, w);
    cam.fov = g.fov + (FOV - g.fov) * w;
    cam.updateProjectionMatrix();
    if (g.k === 1) glide = null;
  }

  // ---------------------------------------------------------------- following him, one part at a time

  /** The first frame: his good side, a little in front of him, or right behind him. From the rope: past the TV. */
  function start(cam: PerspectiveCamera, target: Vector3, far: number, { visit, calm }: Now) {
    aimed = true;
    turning = visit && !calm;
    hush = 0;
    glance.round = glance.up = 0;
    const way = visit ? him.yaw + 0.8 : him.yaw + Math.PI + (glide ? 0.85 : 0);
    cam.position.set(him.at.x + Math.sin(way) * far * 0.97, him.at.y + 1.1 + far * (visit ? 0.12 : 0.25), him.at.z + Math.cos(way) * far * 0.97);
    target.copy(middle);
    cam.fov = FOV;
    cam.updateProjectionMatrix();
  }

  /** Along with him. First back to where the view would be by itself: how far you look away from there is put on again in `lookAway`. */
  function comeAlong(cam: PerspectiveCamera, target: Vector3, { dt, visit }: Now) {
    if (THUMBS && !visit) {
      const { round, up } = from(cam, target);
      if (dragging) {
        glance.round = turnTo(glance.lastRound - glance.round, round);
        glance.up += up - glance.lastUp;
        if (me.effort === 0) glance.round = glance.up = 0; // he stands: the view just stays where you drag it
      }
      orbitTo(cam, target, round - glance.round, up - glance.up);
    }
    // Looking at him, he stays in the middle even at a gallop.
    aim.subVectors(middle, target).multiplyScalar(visit ? 1 : part(dt, 6));
    target.add(aim);
    cam.position.add(aim);
  }

  /** The barn and the trees push the camera in close (`keepClear`). Out of there, it drops back to its distance again. */
  function dropBack(cam: PerspectiveCamera, target: Vector3, wanted: number, dt: number) {
    const now = cam.position.distanceTo(target);
    if (now > 0.1) cam.position.sub(target).multiplyScalar(1 + (wanted / now - 1) * part(dt, room.in > 0.05 ? 4 : 1.6)).add(target);
  }

  /** The button between the pads: back round behind him, at the height and distance it started from. */
  function swingBack(cam: PerspectiveCamera, target: Vector3, wanted: number, high: number, { dt, calm }: Now) {
    if (look.reset) {
      look.reset = false;
      tipped = 0;
      away.aspect = 0; // forget the pinch
      backFor = calm ? 0.001 : 0.9;
      draggedAt = 0;
    }
    if (dragging) backFor = 0;
    if (backFor <= 0) return;
    backFor -= dt;
    const { far, round, up } = from(cam, target), k = calm ? 1 : part(dt, 7);
    orbitTo(cam, target, round + turnTo(round, him.yaw + Math.PI) * k, up + (high - up) * k, far + (wanted - far) * k);
  }

  /** Meet Naji: the arrow keys go round him and up over him. Until you touch anything, it turns slowly by itself. */
  function goRound(cam: PerspectiveCamera, target: Vector3, dt: number) {
    if (ride.x !== 0 || ride.z !== 0 || dragging) turning = false;
    // While he pulls up it stays by his good side, so that he can turn to it. It goes round once he has said hello.
    const stands = him.full < 0.02;
    hush = stands ? hush + dt : 0;
    const by = Math.atan2(cam.position.x - target.x, cam.position.z - target.z);
    const own = hush > 7 ? 0.16 : stands ? 0 : 2 * turnTo(by, him.yaw + 0.8);
    circle(cam, target, (turning ? own : ride.x * 1.4) * dt, -ride.z * 0.8 * dt);
  }

  /** Swings round behind him while he goes forward, unless you are looking around yourself. */
  function getBehind(cam: PerspectiveCamera, target: Vector3, high: number, { dt, calm }: Now) {
    const { effort } = me, now = performance.now();
    if (effort > 0.05) rodeAt = now;
    // Touch screens: it goes on after he has stopped, until it is there.
    const settles = THUMBS && !dragging && draggedAt < rodeAt;
    if (!settles && !(effort > 0.05 && (THUMBS || (!dragging && now - draggedAt > 1500)))) return;
    if (THUMBS && !calm) {
      // And back to its height.
      const { far, up } = from(cam, target);
      const u = up + (high - up) * part(dt, 1.4 * effort), shrink = Math.cos(u) / Math.cos(up);
      cam.position.set(target.x + eye.x * shrink, target.y + Math.sin(u) * far, target.z + eye.z * shrink);
    }
    const dx = cam.position.x - target.x, dz = cam.position.z - target.z;
    const off = turnTo(Math.atan2(dx, dz), Math.atan2(-Math.sin(him.yaw), -Math.cos(him.yaw)));
    const spin = Math.abs(me.spin), most = THUMBS ? (2 + 0.3 * spin) * dt : Infinity; // never so fast that it makes you dizzy
    const quick = THUMBS ? Math.max(settles ? 1.6 : 0, 2.6 * Math.min(1, effort * 2.5)) : 1.1 * effort;
    const a = Math.max(-most, Math.min(most, off * part(dt, quick + 0.7 * spin)));
    cam.position.x = target.x + dx * Math.cos(a) + dz * Math.sin(a);
    cam.position.z = target.z - dx * Math.sin(a) + dz * Math.cos(a);
  }

  /**
   * Touch screens: the second pad looks round him and up for as long as it is held, a drag while he goes for a moment longer.
   * Says where the view would have been without it, while the pad is held.
   */
  function lookAway(cam: PerspectiveCamera, target: Vector3, { dt, calm }: Now) {
    const held = look.x !== 0 || look.z !== 0;
    const { round, up } = from(cam, target);
    if (held || (!dragging && (me.effort < 0.05 || performance.now() - draggedAt > 1200))) {
      const k = calm ? 1 : part(dt, held ? 7 : 4), most = 5 * dt; // up is up: the camera sinks, and then the view tips
      const by = (-look.x * LOOK.round - glance.round) * k;
      glance.round += calm ? by : Math.max(-most, Math.min(most, by));
      glance.up += ((look.z > 0 ? look.z * LOOK.down : look.z * LOOK.up) - glance.up) * k;
      if (look.z < 0) {
        tipped += (-look.z * (inBarn(ground.get()) ? TIPS : LOOK.tip) - tipped) * k;
        lookedUp = true;
      }
    }
    const to = Math.min(1.25, Math.max(0.08, up + glance.up));
    glance.up = to - up;
    orbitTo(cam, target, round + glance.round, to);
    return held ? { round, up } : null;
  }

  /** Out of the snow, the barn and the trees. `under`: how much you look up at the rafters, which is only from inside. */
  function keepClear(cam: PerspectiveCamera, target: Vector3, land: Farmland, under: number, visit: boolean) {
    if (visit && inBarn(land)) land.indoors(cam.position);
    else {
      if (under > 0) {
        land.indoors(free.copy(cam.position));
        cam.position.lerp(free, under);
      }
      // Just as far in as it needs to be: whole steps made the picture hop.
      free.copy(cam.position);
      const blocked = (k: number) => {
        const { x, z } = cam.position.lerpVectors(free, target, k);
        return (visit && land.inBarn(x, z, 0.3)) || land.inTree(x, z);
      };
      let clear = 0;
      while (clear < 0.95 && blocked(clear)) clear += 0.05;
      if (clear > 0) {
        let still = clear - 0.05;
        for (let i = 0; i < 5; i++) {
          const half = (still + clear) / 2;
          if (blocked(half)) still = half;
          else clear = half;
        }
      }
      cam.position.lerpVectors(free, target, clear);
    }
    const low = land.height(cam.position.x, cam.position.z) + (visit ? 0.25 : 0.6);
    if (cam.position.y < low) cam.position.y = low; // off the farm there is no height (NaN), and this is false
  }

  /** The barn opens where it is in the way, whether he is in it or behind it. */
  function openBarn(cam: PerspectiveCamera, land: Farmland, inside: boolean, under: number, { dt }: Now, atOnce: boolean) {
    const { x, z } = cam.position, dx = him.at.x - x, dz = him.at.z - z;
    let between = inside;
    for (let i = 0; i < 12 && !between; i++) between = land.inBarn(x + (dx * i) / 12, z + (dz * i) / 12, 0.4);
    room.clear = between ? 0 : room.clear + dt;
    room.open = Math.min(1, Math.max(0, atOnce && between ? 1 : room.open + (room.clear < 0.25 ? dt : -dt) / 0.45));
    const w = smoother(room.open), all = Math.hypot(dx, dz) + 0.5;
    cut(cam.position, him.at, w > 0 ? all + (0.45 + 3 * under - all) * w : undefined);
  }

  /** Tips the view up, and level again once he is out of the barn, or off he goes. */
  function tip(cam: PerspectiveCamera, inside: boolean, { dt, visit }: Now) {
    if (tipped <= 0) return;
    const leaves = !inside || lookedUp || (!visit && me.effort > 0.3 && !dragging);
    if (look.z >= 0 && leaves) tipped = tipped < 0.004 ? 0 : tipped * Math.exp(-dt * 3);
    if (tipped === 0) lookedUp = false;
    cam.rotateX(tipped);
  }

  function follow(cam: PerspectiveCamera, controls: Controls | null, now: Now) {
    const { dt, aspect, calm, visit } = now;
    middle.copy(him.at).y += aspect < 0.75 && THUMBS ? 0.45 : 1.1; // an upright phone's buttons are low, so he stands higher
    if (!controls) return;
    const { target } = controls, land = ground.get(), inside = inBarn(land), atOnce = calm || !aimed;
    if (away.aspect !== aspect || away.visit !== visit) {
      // An upright phone is narrow, so there he is further off. A pinch or the wheel changes it.
      away = { far: (visit ? 4.4 : 6.5) * Math.min(1.5, Math.max(1, 0.75 / aspect)), aspect, visit };
    }
    // In the barn the view comes closer and looks down more. Looking up at the rafters it comes in under them, right behind him.
    room.in += ((inside && !visit ? 1 : 0) - room.in) * (atOnce ? 1 : part(dt, 3));
    const under = inside && !visit ? Math.min(1, (tipped / TIPS) * 2.5) : 0;
    const outside = away.far, near = Math.min(outside, aspect < 0.75 ? 6.6 : 5.2);
    const wanted = (outside + (near - outside) * room.in) * (1 - under) + 1.5 * under;
    const usual = Math.atan2(1.1 + outside * 0.25 - (middle.y - him.at.y), outside * 0.97), high = usual + (0.5 - usual) * room.in; // how high up behind him it starts

    if (aimed) comeAlong(cam, target, now);
    else start(cam, target, wanted, now);
    if (!dragging) dropBack(cam, target, wanted, dt);
    swingBack(cam, target, wanted, high, now);
    if (visit) goRound(cam, target, dt);
    else getBehind(cam, target, high, now);
    const own = THUMBS && !visit ? lookAway(cam, target, now) : null;
    if (land) keepClear(cam, target, land, under, visit);
    controls.update();
    if (land && !visit) openBarn(cam, land, inside, under, now, atOnce);
    else cut(cam.position, him.at);
    if (THUMBS) {
      const { round, up } = from(cam, target);
      glance.lastRound = round;
      glance.lastUp = up;
      if (own) Object.assign(glance, { round: turnTo(own.round, round), up: up - own.up }); // a wall may have stopped it sooner
    }
    tip(cam, inside, now);
  }

  // ---------------------------------------------------------------- what Farm uses

  return {
    /** How far round you look away from where the view would be by itself: that doesn't steer him. */
    glance: () => glance.round,

    step(cam: PerspectiveCamera, controls: Controls | null, now: Now) {
      if (now.looking && atRope()) {
        const pressed = ride.x !== 0 || ride.z !== 0 || look.x !== 0 || look.z !== 0 || look.reset || dragging;
        if (!pressed) {
          if (!glide) hush = 0;
          return overTheRope(cam, now);
        }
        now.onLooked?.();
      }
      const g = glide;
      if (g && g.k > 0) {
        cam.position.copy(g.own);
        cam.quaternion.copy(g.ownTurn);
      }
      follow(cam, controls, now);
      if (g) glideOn(cam, g, now);
    },

    /** Back to the card: the next time it starts afresh, and the barn is whole again. */
    leave(cam: PerspectiveCamera) {
      aimed = false;
      glide = null;
      room.open = 0;
      cut(cam.position, him.at);
    },

    // What you do with a mouse or a finger on the picture itself.
    grab: () => void (dragging = true),
    /** Let go. How far off you have left it is how far it rides from now on. */
    drop(controls: Controls | null) {
      dragging = false;
      draggedAt = performance.now();
      if (controls && aimed && room.in < 0.1) away.far = controls.object.position.distanceTo(controls.target);
    },
    /** Dragging: once the view is as low as it goes, it tips up from there, but only in the barn. `up`: how much of the picture's height. */
    drag(controls: Controls | null, up: number) {
      if (!dragging || !controls || !inBarn(ground.get())) return;
      lookedUp = false;
      if (tipped > 0 || (up > 0 && controls.getPolarAngle() > 1.33)) tipped = Math.min(TIPS, Math.max(0, tipped + up * 3));
    },
    /** Sideways scrolling goes round him. */
    roll(controls: Controls | null, round: number) {
      turning = false;
      if (controls && round) circle(controls.object, controls.target, round, 0);
    },
  };
}
