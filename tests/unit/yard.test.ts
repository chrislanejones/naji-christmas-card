import { Matrix4, Vector3 } from "three";
import { describe, expect, it, vi } from "vitest";
import { makeBits } from "../../src/Bits";
import { makeFarmland } from "../../src/explore";
import { bumpIce, open, STANDS, tank, tipTank } from "../../src/ice";
import type { Drive } from "../../src/Naji";
import { makeRoad, makeRun } from "../../src/scene";
import { shutOuthouse } from "../../src/Outhouse";
import { jugAt, kickJug, throwJug } from "../../src/rolling";
import { MARTINS, OUTHOUSE } from "../../src/privy";
import { makeBumps } from "../../src/world/bumps";
import { makeSeat } from "../../src/world/seat";
import { makeShowRun } from "../../src/world/showRun";
import { makeYard } from "../../src/world/yard";
import { closeShow, openShow, show, unfold } from "../../src/show";
import { sound } from "../../src/sound";
import { tick } from "../../src/world/clock";
import { field, scene } from "./farm";

function farm() {
  const land = makeFarmland(field(), scene), ground = { get: () => land, need: () => land };
  const him: Drive = { at: new Vector3(20, 0, 20), yaw: 0, pitch: 0, slope: 0, side: 0, lean: 0, strides: 0, full: 0 };
  const yard = makeYard({ scene, bits: makeBits(), ground, him, onFound: vi.fn() });
  return { land, ground, him, yard };
}

describe("putting the farm back", () => {
  it("stands the tank up, closes the ice, and tidies what came later", () => {
    const { land, yard } = farm();
    const ball = { reset: vi.fn(), step: vi.fn() }, treat = { reset: vi.fn(), take: () => false, show: vi.fn() };
    yard.setBall(ball as never);
    yard.setTreat(treat as never);
    // It takes a few good knocks, with a moment between them.
    for (let i = 0; i < 12 && !tipTank(STANDS.x - 1, 6, 0); i++) {
      bumpIce(5, 0);
      for (let k = 0; k < 60; k++) yard.step(1 / 60, land, false);
    }
    expect(tank.over).toBe(true);
    yard.reset();
    expect(tank.over).toBe(false);
    expect(tank.at.distanceTo(STANDS)).toBe(0);
    expect(open.broken.value).toBe(open.START);
    expect(ball.reset).toHaveBeenCalledOnce();
    expect(treat.reset).toHaveBeenCalledOnce();
  });

  it("nickers for the treat a moment later, unless you have left", () => {
    const { land, yard } = farm(), nicker = vi.spyOn(sound, "nicker").mockImplementation(() => {});
    const found = { reset: vi.fn(), take: () => true, show: vi.fn() };
    const seconds = (n: number) => {
      for (let i = 0; i < n * 60; i++) yard.step(1 / 60, land, false);
    };
    yard.setTreat(found as never);
    yard.step(1 / 60, land, false);
    found.take = () => false;
    seconds(2);
    expect(nicker).toHaveBeenCalledOnce();
    found.take = () => true;
    yard.step(1 / 60, land, false);
    found.take = () => false;
    yard.reset();
    seconds(2);
    expect(nicker).toHaveBeenCalledOnce();
  });

  it("stacks the hay again", () => {
    const { land, yard } = farm();
    const bale = yard.hay.bales[12];
    yard.hay.knock(12, 2, 1, 0);
    for (let i = 0; i < 60; i++) yard.step(1 / 60, land, false);
    expect(bale.at.distanceTo(bale.home)).toBeGreaterThan(0.3);
    yard.reset();
    expect(bale.at.distanceTo(bale.home)).toBe(0);
    expect(yard.hay.busy()).toBe(false);
  });
});

describe("the hay he brushes in the show", () => {
  /** Plays the show at frames this long, with one much longer one on its way in. Counts the knocks. */
  const play = (frame: number, hitch = 0, away = 0) => {
    const { ground, him, yard } = farm();
    const road = makeRoad(scene), run = makeRun(scene, road), knock = vi.spyOn(yard.hay, "knock");
    const showRun = makeShowRun({ scene, road, run, him, seat: makeSeat(him, ground), ground, yard });
    const at = showRun.passesHay + away;
    openShow(false);
    show.state = "playing";
    unfold.u = 1;
    let done = false;
    while (show.t < at + 3) {
      const slow: boolean = hitch > 0 && !done && show.t + frame >= at;
      done ||= slow;
      tick(slow ? hitch : frame, { calm: false, needed: true });
      showRun.step(show.t, frame, { calm: false, visit: false });
    }
    const first = knock.mock.calls.map(([bale]) => bale);
    closeShow();
    showRun.step(show.t, frame, { calm: false, visit: false });
    return { first, home: yard.hay.bales[12].at.distanceTo(yard.hay.bales[12].home) };
  };

  it.each([
    ["60 frames a second", 1 / 60, 0, 0],
    ["10 frames a second", 0.1, 0, 0],
    ["a hitch just as he gets there", 1 / 60, 0.5, 0],
    ["one just before", 1 / 60, 0.5, -0.05],
    ["one just after", 1 / 60, 0.5, 0.05],
    ["three seconds in another app", 1 / 60, 3, 0],
  ])("falls once, all three bales: %s", (_, frame, hitch, away) => {
    expect(play(frame, hitch, away)).toEqual({ first: [12, 11, 4], home: 0 });
  });
});

describe("coming to meet him in the middle of his run", () => {
  const start = () => {
    const { ground, him, yard } = farm();
    const road = makeRoad(scene), run = makeRun(scene, road);
    const showRun = makeShowRun({ scene, road, run, him, seat: makeSeat(him, ground), ground, yard });
    let t = 0;
    const go = (seconds: number, visit: boolean) => {
      for (let i = 0; i < seconds * 60; i++) showRun.step((t += 1 / 60), 1 / 60, { calm: false, visit });
    };
    return { him, run, showRun, go, now: () => t };
  };

  it("pulls him up, and he gallops on from there", () => {
    const { him, run, showRun, go, now } = start();
    go(30, false);
    go(8, true);
    expect(him.full).toBe(0);
    const stood = him.at.clone();
    go(3, true);
    expect(him.at.distanceTo(stood)).toBeLessThan(0.01);
    const last = him.at.clone();
    go(1 / 60, false);
    expect(him.at.distanceTo(last)).toBeLessThan(0.3); // no jump
    go(4, false);
    expect(him.full).toBe(1);
    expect(showRun.busy(run.stops + 5)).toBe(true); // he is that much later now
    expect(now()).toBeLessThan(run.stops);
  });

  it("forgets that on a restart", () => {
    const { run, showRun, go } = start();
    go(30, false);
    go(8, true);
    go(4, false);
    showRun.step(0, 1 / 60, { calm: false, visit: false });
    expect(showRun.busy(run.stops + 5)).toBe(false);
  });

  it("stands at the water trough with reduced motion", () => {
    const { him, showRun } = start();
    showRun.step(26, 1 / 60, { calm: true, visit: false });
    expect(him.full).toBe(0);
    expect(him.at.distanceTo(new Vector3(...(scene.spots.trough as [number, number, number])))).toBeLessThan(4);
  });
});

describe("the outhouse", () => {
  it("opens the first time he runs into it, and says so once for each ride", () => {
    const { land, him, yard } = farm(), said = vi.fn(), me = { effort: 1, facing: Math.PI, lean: 0, spin: 0, rate: 0 };
    const bump = makeBumps({ scene, him, me, yard, bits: makeBits(), effects: {} as never, onFound: said });
    const into = () => bump({ x: OUTHOUSE.x, z: OUTHOUSE.z + 1.7, meters: 2 / 60, dt: 1 / 60, calm: false, land });
    expect(into().bumped).toBe(true);
    expect(said).toHaveBeenCalledOnce();
    into();
    expect(said).toHaveBeenCalledOnce();
    shutOuthouse();
    into();
    expect(said).toHaveBeenCalledTimes(2);
  });
});

describe("the martins' pole", () => {
  const PARTS = [[-1.2, 0.18], [-0.9, 0.25], [-0.3, 0.37], [0.1, 0.35], [0.7, 0.28], [1.1, 0.18], [1.4, 0.12]]; // of him, a little slimmer than he is
  /** How deep in him the pole is. Not above zero: it is outside. */
  const deep = (x: number, z: number, facing: number) =>
    Math.max(...PARTS.map(([along, r]) => MARTINS.r + r - Math.hypot(x + Math.sin(facing) * along - MARTINS.x, z + Math.cos(facing) * along - MARTINS.z)));

  function rider() {
    const { land, him, yard } = farm();
    const me = { effort: 1, facing: 0, lean: 0, spin: 0, rate: 0 }, effects = { martins: vi.fn(), treeSnow: vi.fn() };
    const bump = makeBumps({ scene, him, me, yard, bits: makeBits(), effects: effects as never, onFound: vi.fn() });
    /** One step, as in riding.ts: what is in the way, then the walls. */
    const step = (meters: number, turn: number, dt: number) => {
      const from = { x: him.at.x, z: him.at.z, yaw: me.facing };
      me.facing += turn;
      const hit = bump({ x: from.x + Math.sin(me.facing) * meters, z: from.z + Math.cos(me.facing) * meters, meters, dt, calm: true, land });
      const to = { x: hit.x, z: hit.z, yaw: me.facing };
      land.keepOut(from, to);
      him.at.set(to.x, 0, to.z);
      me.facing = to.yaw;
      return deep(him.at.x, him.at.z, me.facing);
    };
    return { him, me, step };
  }

  it.each([[1 / 60, "60"], [1 / 20, "20"]])("never goes through him as he gallops at it from any side (%s s a frame)", (dt) => {
    vi.spyOn(sound, "thud").mockImplementation(() => {});
    let worst = -1;
    for (let way = 0; way < 6.28; way += 0.2) for (let aside = -0.6; aside <= 0.6; aside += 0.1) {
      const { him, me, step } = rider();
      me.facing = way;
      him.at.set(MARTINS.x - Math.sin(way) * 2.6 + Math.cos(way) * aside, 0, MARTINS.z - Math.cos(way) * 2.6 - Math.sin(way) * aside);
      for (let t = 0; t < 1; t += dt) worst = Math.max(worst, step(6.4 * dt, 0, dt));
    }
    expect(worst).toBeLessThan(0.02);
  });

  it("is not swept by his middle, his head or his tail as he wheels round beside it", () => {
    vi.spyOn(sound, "thud").mockImplementation(() => {});
    let worst = -1;
    for (let way = 0; way < 6.28; way += 0.4) for (const beside of [0.55, 0.8, 1.2]) for (const turn of [4.4, -4.4]) {
      const { him, me, step } = rider();
      me.facing = way;
      him.at.set(MARTINS.x - Math.cos(way) * beside, 0, MARTINS.z + Math.sin(way) * beside);
      for (let t = 0; t < 2; t += 1 / 60) worst = Math.max(worst, step(0.8 / 60, turn / 60, 1 / 60));
    }
    expect(worst).toBeLessThan(0.02);
  });
});

describe("the milk jug", () => {
  it("comes out of the tank whole, lies on the snow, and rolls when he kicks it", () => {
    const { land, yard } = farm();
    const seconds = (n: number) => {
      for (let i = 0; i < n * 60; i++) yard.step(1 / 60, land, false);
    };
    for (let i = 0; i < 12 && !tipTank(STANDS.x - 1, 6, 0); i++) {
      bumpIce(5, 0);
      seconds(1);
    }
    throwJug();
    seconds(6);
    const lies = jugAt.clone();
    // Its lowest side is on the snow, not in it.
    expect(lies.y - land.height(lies.x, lies.z)).toBeGreaterThan(0.075);
    expect(lies.y - land.height(lies.x, lies.z)).toBeLessThan(0.11);
    expect(Math.hypot(lies.x - STANDS.x, lies.z - STANDS.z)).toBeGreaterThan(1);
    expect(kickJug(lies.x - 0.4, lies.y, lies.z, 3, 0)).toBeGreaterThan(1);
    seconds(4);
    expect(Math.hypot(jugAt.x - lies.x, jugAt.z - lies.z)).toBeGreaterThan(0.8);
    expect(jugAt.y - land.height(jugAt.x, jugAt.z)).toBeGreaterThan(0.075);
    yard.reset();
    expect(tank.jug.equals(new Matrix4())).toBe(true);
    expect(kickJug(jugAt.x, jugAt.y, jugAt.z, 3, 0)).toBe(0); // back in the tank
  });
});
