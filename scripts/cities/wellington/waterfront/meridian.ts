import type { Plan } from "../../../../src/components/scene/port/wharfPlan";

// The ground under the Meridian building's upper floors, for what's drawn off
// it: the walk round it (../monuments/meridianWalk.ts), its ground floor
// (../civic/meridianBuilding.ts) and the bank cut away (./kumutoto.ts). In
// metres east and north of the waterfront's origin, traced off the council's
// aerial photo of 2025 with heights off its lidar. How far back the ground
// floor is can't be seen from above: that's from two photos, lined up with the
// corners of the white box over it, and is right to half a metre or so.

/** The white box's corners, from its south-west one on round the harbour. */
export const BOX = {
  southWest: [-38.1, 264.98],
  southEast: [-12.75, 253.37],
  northEast: [4.36, 298.62],
  northWest: [-18.02, 308.97],
} satisfies Record<string, Plan>;

/** Places along a line, and `off` to the right of it. */
function frame(from: Plan, to: Plan) {
  const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const [e, n] = [(to[0] - from[0]) / long, (to[1] - from[1]) / long];

  return {
    long,
    at: (along: number, off: number): Plan => [
      from[0] + e * along + n * off,
      from[1] + n * along - e * off,
    ],
  };
}

const quay = frame(BOX.southWest, BOX.southEast);
const harbour = frame(BOX.southEast, BOX.northEast);
const north = frame(BOX.northEast, BOX.northWest);

/** Along the harbour's side from its south end, and in from under its edge. */
export const inHarbour = (along: number, back: number) =>
  harbour.at(along, -back);

/** Along the north side from its west end, and out towards the stream. */
export const outNorth = (along: number, out: number) =>
  north.at(north.long - along, out);

/** The ground floor's glass, from the quay's side round to the concrete. */
export const GLASS: Plan[] = [
  quay.at(0.4, -1.2),
  harbour.at(1.3, -6.15),
  harbour.at(47.75, -6.15),
  outNorth(7.3, -3.9),
];

/** The back of the room behind that, corner for corner. */
export const BACK: Plan[] = [
  quay.at(0.4, -6.4),
  harbour.at(6.6, -12.4),
  harbour.at(42.6, -12.4),
  outNorth(7.6, -8.6),
];

/** The columns in front of it on the harbour's side: along that, m. */
export const COLUMNS = [0, 1, 2, 3, 4, 5].map((i) => 1.8 + i * 8.95);

/** The concrete under the north-west corner, which leans in as it goes up. */
export const STACK = {
  foot: [
    outNorth(7.6, 0.1),
    outNorth(-0.9, 0.1),
    outNorth(-0.75, -4),
    outNorth(7.5, -4.4),
  ],
  head: [
    outNorth(7.1, -0.75),
    outNorth(0.55, -0.75),
    outNorth(0.6, -3.3),
    outNorth(7.1, -4.4),
  ],
} satisfies Record<string, Plan[]>;

/** The walk's height: it comes down a little from the square to the water. */
export function walkAt([e, n]: Plan) {
  const [a, b] = [BOX.northWest, BOX.northEast];
  const long = north.long;
  const [x, y] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
  const along = (e - a[0]) * x + (n - a[1]) * y;
  const out = (e - a[0]) * -y + (n - a[1]) * x;
  const t = Math.min(Math.max(along / 10, 0), 1);
  const west = 2.24 - 0.075 * Math.min(Math.max(out, 0), 4);

  return west + (2.08 - west) * t;
}

/**
 * Where the models stand on the harbour's bed: see CUT in ./kumutoto.ts. It's
 * convex, as those have to be, and starts well in from the walk's west end, as
 * the ground's fall to it takes a few metres, and the square beside it would
 * go down too.
 */
export const BED: Plan[] = [
  outNorth(4, -10),
  outNorth(4, 9),
  [8.5, 309],
  [14, 299.5],
  [11.5, 292.5],
  [-6, 290],
];
