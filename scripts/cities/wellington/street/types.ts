import type { FurnitureKind } from "./furniture";

export type Spot = [e: number, n: number];

/** What's drawn at a place: the ground's height, and what's in the way. */
export interface Seen {
  y: number;
  blocked: boolean;
  road: boolean;
}

/** Something standing in the street: what, metres east and north of the
 * waterfront's origin, its drawn height, the bearing it faces, and its size
 * (its own unit by kind: hoops, metres) or 0 for the plainest. */
export type SettledThing = [
  kind: FurnitureKind,
  east: number,
  north: number,
  y: number,
  facing: number,
  size: number,
];

/** One flight of stairs, from the bottom. */
export interface SettledFlight {
  id: number;
  wide: number;
  rails: boolean;
  /** The drawn height at its foot, and each riser's, m. */
  foot: number;
  riser: number;
  /** Where each riser is: its middle, and the way up there. */
  steps: [east: number, north: number, ahead: [e: number, n: number]][];
  /** Where the top step ends. */
  end: [east: number, north: number];
  /** The ground either side by each step, left and right, and at the end. */
  sides: [left: number, right: number][];
}

export interface Settled {
  things: SettledThing[];
  flights: SettledFlight[];
  /** A painted line from one place to another, its height every third. */
  bays: number[][];
}
