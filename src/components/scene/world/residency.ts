/** Only the reason for a read is comparable across families. A terrain
 * level, a building pass and a tree band have different distance scales. */
export const Demand = {
  Coverage: 0,
  Detail: 1,
  Secondary: 2,
  Preload: 3,
} as const;

export type Demand = (typeof Demand)[keyof typeof Demand];

/** Owned by the selector from the start of a read through installation.
 * An unclaimed read can still warm the cache at preload priority. */
export interface Claim {
  demand: Demand;
  priority: number;
}

/** Ground first among equally urgent arrivals, then what stands on it. */
export const Layer = { Terrain: 0, Buildings: 1, Trees: 2 } as const;

export function byDemand(a: Claim, b: Claim) {
  return a.demand - b.demand || a.priority - b.priority;
}
