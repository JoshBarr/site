import {
  type Plan,
  WATERFRONT_ORIGIN,
} from "../../../../src/components/scene/port/wharfPlan";
import { SQUARE_OUTLINES } from "../squares/plans";
import { GROUNDS } from "./freyberg";
import parade from "./parade.json";

// Where the waterfront's own models have every wall, rail and step there is
// (../monuments). What OpenStreetMap or the aerial photos have as fences there
// is the same things again, or a kerb's shadow.
const RINGS: Plan[][] = [
  GROUNDS,
  // Whairepo Lagoon, from the boat ramp round to the Boatshed Steps.
  [
    [-70, -256],
    [-50, -250],
    [-8, -248],
    [18, -232],
    [58, -284],
    [52, -328],
    [12, -300],
    [12, -368],
    [-4, -400],
    [-20, -412],
    [-57, -396],
    [-66, -340],
    [-70, -300],
  ],
  // Point Jerningham.
  [
    [1962, -112],
    [2000, -60],
    [2040, -54],
    [2070, -70],
    [2082, -100],
    [2080, -140],
    [2068, -140],
    [2064, -98],
    [2044, -74],
    [2020, -68],
    [2002, -76],
    [1980, -102],
  ],
];

/**
 * This far from Oriental Parade's sea wall, m, out over the beach and back over
 * the promenade, which has nothing else on it once it's past the bay.
 */
const SEAWARD = 5;
const BACK = 1.6;
const PAST = 8;

/** Two lengths of it with less than this between them are one, m. */
const JOINT = 20;

for (const [i, { kind, line: own }] of parade.wall.entries()) {
  const back = kind === "low" || kind === "blocks" ? PAST : BACK;
  const next = parade.wall[i + 1]?.line[0];
  const last = own[own.length - 1];

  const joined =
    next && Math.hypot(next[0] - last[0], next[1] - last[1]) < JOINT;

  const line = joined ? [...own, next] : own;

  for (const [k, [e, n]] of line.slice(1).entries()) {
    const [a, b] = line[k];
    const long = Math.hypot(e - a, n - b);

    if (long < 0.01) continue;
    const [x, y] = [(e - a) / long, (n - b) / long];

    // The sea's on the left.
    RINGS.push([
      [a - x - y * SEAWARD, b - y + x * SEAWARD],
      [e + x - y * SEAWARD, n + y + x * SEAWARD],
      [e + x + y * back, n + y - x * back],
      [a - x + y * back, b - y - x * back],
    ]);
  }
}

const [east, north] = WATERFRONT_ORIGIN;

/** The same in NZTM, and the city's squares. */
export const MODELLED = [
  ...RINGS.map((ring) => ring.map(([e, n]): Plan => [east + e, north + n])),
  ...SQUARE_OUTLINES,
];
