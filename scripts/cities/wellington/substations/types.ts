import type { Yard } from "./kit";

/** A level of a substation, with a grid of its own squared to what's on it. */
export interface Platform {
  id: string;
  /** Its grid's middle, m east and north of the plans' origin. */
  at: [e: number, n: number];
  /** How far its grid's turned, degrees from east round to north. */
  turn: number;
  /** How high its gravel is, m above the sea, in the middle of its grid. */
  level: number;
  /** How much its gravel climbs for each metre along `u`. */
  fall?: number;
  /** Where the grid's lines end on a gantry that's here, on its grid, and how
   * high its beam is, m: the power layer strings them to that, and leaves its
   * own plain one out (../power.ts). */
  ends?: [u: number, v: number, high: number][];
  build: (y: Yard) => void;
}
