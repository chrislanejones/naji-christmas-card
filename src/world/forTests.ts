// While developing only (pnpm dev, and the browser tests): the card's insides on `window`, by the names the tests use.
import type { Camera, Object3D } from "three";
import type { Bits } from "../Bits";
import { unfold, peel } from "../show";
import type { Director } from "../director";
import { bumpIce, open, tank, tipTank } from "../ice";
import { jugAt, throwJug } from "../rolling";
import type { Drive } from "../Naji";
import { look, ride } from "../ride";
import type { Road, Run, SceneData } from "../scene";
import { onHim } from "../settle";
import type { Ground } from "./ground";
import type { Rider } from "./riding";
import type { ShowRun } from "./showRun";
import type { Yard } from "./yard";

type Insides = { world: Object3D; camera: Camera; scene: SceneData; him: Drive; ground: Ground; bits: Bits; director: Director; road: Road; run: Run; yard: Yard; showRun: ShowRun; rider: Rider };

export function exposeForTests({ world, camera, scene, him, ground, bits, director, road, run, yard, showRun, rider }: Insides) {
  Object.assign(window, {
    cardScene: world, cardCamera: camera, cardData: scene, cardDrive: him, cardLand: ground.get, cardBits: bits,
    cardDirector: director, cardRoad: road, cardRun: run, cardPasses: showRun.passesHay,
    cardUnfold: unfold, cardPeel: peel, cardRide: ride, cardLook: look, cardDust: onHim, cardTank: tank, cardIce: { open, bumpIce, tipTank, throwJug, jugAt },
    cardHay: yard.hay, cardBarrow: yard.barrow, cardBall: yard.ball, cardTreat: yard.treat,
    cardRiding: rider.me, cardJump: rider.hop, cardSprint: rider.sprint,
  });
}
