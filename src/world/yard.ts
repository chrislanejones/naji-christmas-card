// Everything on the farm that he can knock about, and the one place that puts it all back: the hay, the wheelbarrow, the
// bushes, the ball, the treat, the water tank, its milk jug and the outhouse door. What happens as he hits them is in bumps.ts.
import { Vector3 } from "three";
import type { BallGame } from "../Ball";
import type { Bits } from "../Bits";
import { makeBushes } from "../bushes";
import { makeHay } from "../hay";
import { standTank, stepIce, stepLoose, stepTank, stillIce, tank } from "../ice";
import { makeBarrow } from "../muck";
import type { Drive } from "../Naji";
import { shutOuthouse } from "../Outhouse";
import { floatJug, stepJug } from "../rolling";
import { strong } from "../quality";
import type { SceneData } from "../scene";
import { sound } from "../sound";
import type { TreatGame } from "../Treat";
import { stepTrees } from "../trees";
import type { Farmland } from "../explore";
import type { Ground } from "./ground";

type Parts = { scene: SceneData; bits: Bits; ground: Ground; him: Drive; onFound: (words: string) => void };

export function makeYard({ scene, bits, ground, him, onFound }: Parts) {
  let broke: { at: Vector3; x: number; z: number } | null = null; // where a bale has just broken, and which way it was going
  let ball: BallGame | null = null, treat: TreatGame | null = null; // they come later, once Explore is pressed
  let thanks = 0; // seconds until he nickers for his treat. Counted here, so it goes when you do
  const hay = makeHay(
    scene,
    strong,
    (at, vx, vz) => {
      if (!strong) return;
      broke = { at: at.clone(), x: vx, z: vz };
      bits.burst("straw", at.x, at.y, at.z, 0.4, 0.4, 70, vx, vz);
    },
    (at, vx, vz) => bits.burst("snow", at.x, at.y + 0.28, at.z, 0.42, 0.42, strong ? 34 : 16, vx * 0.7, vz * 0.7),
  );
  const barrow = makeBarrow(), bushes = makeBushes();

  /** The first bale to break had a treat in it, and he picks it up by walking into it. */
  function lookForTreat(land: Farmland) {
    if (broke) treat?.show(broke.at, broke.x, broke.z, land);
    broke = null;
    if (!treat?.take(him.at.x, him.at.z)) return;
    sound.treat();
    thanks = 0.9;
    onFound("You found the hidden treat!");
  }

  /** The tank going over: the boom, then the water and the ice as it lets go of them. */
  function spillTank(dt: number, land: Farmland) {
    if (tank.over) {
      const knock = stepLoose(dt, land, hay);
      if (knock > 0.8) sound.thud(Math.min(1, knock * 0.25));
      land.moveTrough(tank.at, tank.yaw);
      const tap = stepJug(dt, land, hay);
      if (tap > 0.8) sound.thud(Math.min(0.35, tap * 0.1)); // it is only plastic
    }
    if (!stepTank(dt)) return;
    onFound("Ice bucket challenge: won!");
    if (!strong) return;
    const x = tank.at.x + tank.side * 0.35, { z } = tank.at;
    bits.burst("water", x, 0.4, z, 0.2, 0.6, 130, tank.side * 4.5, 0);
    bits.burst("ice", x, 0.35, z, 0.2, 0.6, 60, tank.side * 3.5, 0);
  }

  return {
    hay,
    barrow,
    bushes,
    ball: () => ball,
    treat: () => treat,
    setBall: (game: BallGame | null) => void (ball = game),
    setTreat: (game: TreatGame | null) => void (treat = game),

    /** All of it as it was before he came. Called as Explore starts, and again as it ends, so the card is tidy too. */
    reset() {
      hay.reset();
      barrow.reset();
      bushes.reset();
      ball?.reset();
      treat?.reset();
      broke = null;
      thanks = 0;
      stillIce();
      standTank();
      floatJug();
      shutOuthouse();
      ground.get()?.moveTrough();
    },

    /** One step of all that is still moving. In the air over the rail he can't reach the trees or a treat. */
    step(dt: number, land: Farmland, flying: boolean) {
      if (!flying) stepTrees(dt);
      hay.step(dt, land);
      const thump = barrow.step(dt, land);
      if (!flying) {
        if (thump > 0.15) sound.thud(thump);
        lookForTreat(land);
      }
      if (thanks > 0 && (thanks -= dt) <= 0) sound.nicker();
      ball?.step(dt, land, hay);
      stepIce(dt);
      spillTank(dt, land);
    },
  };
}
export type Yard = ReturnType<typeof makeYard>;
