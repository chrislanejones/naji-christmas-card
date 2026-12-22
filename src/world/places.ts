// Spots in the barn, by its own two directions: along the aisle toward the doorway, and across it (the stalls are below zero).

/** The barn's middle on the farm, and which way its aisle points. From scene.json. */
export type BarnSpot = { x: number; z: number; turn: number };

/** The nativity's middle along the aisle, how far across he stands to look at it, and where the camera is behind his ears. */
export const ROPE = { u: 1.4, v: 0.42, set: -2.5, back: 0.5, side: 0.08, high: 2.75 };

/** A place in the barn: `along` the aisle from the nativity's middle, toward the doorway, and `across` it. */
export function inBarnAt({ x, z, turn }: BarnSpot, along: number, across: number) {
  const u = ROPE.u + along;
  return { x: x + u * Math.cos(turn) - across * Math.sin(turn), z: z - u * Math.sin(turn) - across * Math.cos(turn) };
}
