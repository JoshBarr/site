import { random } from "../../../src/components/scene/random";
import {
  CLYDE_LANDING,
  type Plan,
  QUAYS,
  WATERFRONT_ORIGIN,
} from "../../../src/components/scene/port/wharfPlan";
import { BEAM, SCOPE } from "../../../src/components/scene/vessels/mooring";
import { BERTHS, KINDS, PLACES } from "./berths";
import { CLYDE_QUAY } from "./clydeQuay";
import { BREAKWATERS, PONTOONS } from "./marinaOutlines";
import { OCCUPANCY, SAILING } from "./moorings";

// The boats in the marinas and on the moorings, each clear of the others and
// of the wharves, pontoons and breakwaters. The survey's pens and buoys, and
// OpenStreetMap's pontoons, are each a metre or few out, so a boat put
// straight in its berth can lie across a finger or the boat next door.

/** A boat, in NZTM metres. */
export interface Moored {
  /** Its middle, or its buoy if it swings. */
  at: Plan;
  /** Compass bearing of its bow, radians; null on a buoy. */
  bearing: number | null;
  length: number;
  beam: number;
  sailing: boolean;
  /** Whose berth it's in, for counting. */
  place: string;
}

/** Of its berth's length, a boat's. */
const FILLS = [0.72, 0.92] as const;

/** Lengths on a swing mooring, m. */
const SWING_LENGTH = [7, 12] as const;

/** Clear of a pen's sides, m: fenders. */
const FENDERS = 0.6;

/** Water left between two hulls, or a hull and anything else, m. */
const GAP = 0.3;

/** The foot of a rock breakwater, m out from its top. */
export const ROCK_SPREAD = 2.5;

/** How far a boat may be moved, m, and by how much at a time. */
const REACH = { pen: 3, buoy: 8 } as const;
const STEP = 0.25;

/** What it may be cut to, of the size it came with, if moving won't do. */
const CUTS = [1, 0.9, 0.8, 0.7];

/** Boats further apart than this can't touch, moved or not, m. */
const NEIGHBOURS = 60;

/** Times round every boat before any's left out. */
const ROUNDS = 4;

/** Half the hull's plan, bow to stern: [across, of its beam; along, of its length]. */
const PLAN = [
  [0.17, 0.5],
  [0.36, 0.4],
  [0.46, 0.3],
  [0.5, 0.15],
  [0.5, -0.5],
] as const;

/** Something a hull can touch: outlines, and what they stick out past them. */
interface Shape {
  rings: Plan[][];
  spread: number;
  middle: Plan;
  radius: number;
}

function shape(rings: Plan[][], spread = 0): Shape {
  const es = rings[0].map(([e]) => e);
  const ns = rings[0].map(([, n]) => n);

  const middle: Plan = [
    (Math.min(...es) + Math.max(...es)) / 2,
    (Math.min(...ns) + Math.max(...ns)) / 2,
  ];

  const radius = Math.max(
    ...rings[0].map(([e, n]) => Math.hypot(e - middle[0], n - middle[1]))
  );

  return { rings, spread, middle, radius };
}

const points = (ring: number[]) =>
  Array.from({ length: ring.length / 2 }, (_, i): Plan => [
    ring[2 * i],
    ring[2 * i + 1],
  ]);

/** A straight strip `from` one side of a line `to` the other, m to its left. */
function strip([a, b]: Plan, [c, d]: Plan, from: number, to: number) {
  const long = Math.hypot(c - a, d - b);
  const [e, n] = [(b - d) / long, (c - a) / long];

  const at = (x: number, y: number, off: number): Plan => [
    WATERFRONT_ORIGIN[0] + x + e * off,
    WATERFRONT_ORIGIN[1] + y + n * off,
  ];

  return shape([[at(a, b, from), at(c, d, from), at(c, d, to), at(a, b, to)]]);
}

/** Each stretch of a wharf, from its edge in to the back of its deck. */
const wharves = [
  ...Object.values(QUAYS)
    .flat()
    .flatMap(({ path, apron = 5 }) =>
      path.slice(1).map((to, i) => strip(path[i], to, 0, -apron))
    ),
  ...CLYDE_LANDING.map(([a, b, width]) => strip(a, b, -width / 2, width / 2)),
];

/** All that's fixed. */
const FIXED: Shape[] = [
  ...PONTOONS.map((outline) => shape(outline.map(points))),
  ...BREAKWATERS.map(({ rock, outline }) =>
    shape(outline.map(points), rock ? ROCK_SPREAD : 0)
  ),
  ...wharves,
];

/** A boat's hull, lying to `wind` (radians, where it's from) on a buoy. */
export function hullOf(boat: Moored, wind = 0): Shape {
  const heading = boat.bearing ?? wind;
  const [s, c] = [Math.sin(heading), Math.cos(heading)];
  const astern = boat.bearing === null ? boat.length / 2 + SCOPE : 0;

  const at = (across: number, along: number): Plan => {
    const [u, v] = [across * boat.beam, along * boat.length - astern];

    return [boat.at[0] + c * u + s * v, boat.at[1] - s * u + c * v];
  };

  return shape([
    [
      ...PLAN.map(([across, along]) => at(across, along)),
      ...PLAN.toReversed().map(([across, along]) => at(-across, along)),
    ],
  ]);
}

const near = (a: Shape, middle: Plan, radius: number) =>
  Math.hypot(a.middle[0] - middle[0], a.middle[1] - middle[1]) <
  a.radius + a.spread + radius + GAP;

/** How far a point is from a stretch of outline, m. */
function toEdge([e, n]: Plan, [a, b]: Plan, [c, d]: Plan) {
  const long = (c - a) ** 2 + (d - b) ** 2;
  const t = long ? ((e - a) * (c - a) + (n - b) * (d - b)) / long : 0;
  const u = Math.min(1, Math.max(0, t));

  return Math.hypot(e - a - u * (c - a), n - b - u * (d - b));
}

function inside(rings: Plan[][], [e, n]: Plan) {
  let odd = false;

  for (const ring of rings)
    ring.forEach(([a, b], i) => {
      const [c, d] = ring[(i + 1) % ring.length];

      if (b > n !== d > n && e < a + ((n - b) * (c - a)) / (d - b)) odd = !odd;
    });

  return odd;
}

const side = ([a, b]: Plan, [c, d]: Plan, [e, n]: Plan) =>
  (c - a) * (n - b) - (d - b) * (e - a);

const crosses = (a: Plan, b: Plan, c: Plan, d: Plan) =>
  side(a, b, c) > 0 !== side(a, b, d) > 0 &&
  side(c, d, a) > 0 !== side(c, d, b) > 0;

/** How far a point is from a shape, m: nothing inside it. */
function clearOf(point: Plan, { rings, spread }: Shape) {
  if (inside(rings, point)) return 0;
  let least = Infinity;

  for (const ring of rings)
    ring.forEach((a, i) => {
      least = Math.min(least, toEdge(point, a, ring[(i + 1) % ring.length]));
    });

  return Math.max(0, least - spread);
}

/** The water between a hull and a shape, m: none if they overlap. */
export function between(hull: Shape, other: Shape) {
  const [outline] = hull.rings;

  if (clearOf(hull.middle, other) === 0) return 0;
  // Its own middle's no nearer than this to what it touches.
  let least = Infinity;

  for (const ring of other.rings)
    for (let j = 0; j < ring.length; j++) {
      const c = ring[j];
      const d = ring[(j + 1) % ring.length];

      if (toEdge(hull.middle, c, d) - hull.radius >= least) continue;

      for (let i = 0; i < outline.length; i++) {
        const a = outline[i];
        const b = outline[(i + 1) % outline.length];

        if (crosses(a, b, c, d)) return 0;
        least = Math.min(least, toEdge(a, c, d), toEdge(c, a, b));
      }

      // Wholly within the hull.
      if (inside(hull.rings, c)) return 0;
    }

  return Math.max(0, least - other.spread);
}

/** Round its buoy, how far a boat's hull ever gets, m. */
const sweep = ({ length, beam }: Moored) =>
  Math.hypot(length + SCOPE, beam / 2);

/** Whether a boat's clear of what's fixed, whatever the wind. */
export function clearOfFixed(boat: Moored, fixed = FIXED, gap = GAP) {
  if (boat.bearing === null) {
    const reach = sweep(boat) + gap;

    return fixed.every(
      (other) =>
        !near(other, boat.at, reach) || clearOf(boat.at, other) >= reach
    );
  }

  const hull = hullOf(boat);

  return fixed.every(
    (other) =>
      !near(other, hull.middle, hull.radius) || between(hull, other) >= gap
  );
}

/** Whether two boats are clear of each other, whatever the wind. */
export function clearOfBoat(a: Moored, b: Moored, gap = GAP): boolean {
  const apart = Math.hypot(a.at[0] - b.at[0], a.at[1] - b.at[1]);

  // On buoys they swing together, so one only ever reaches the other's place
  // if it's the longer of the two.
  if (a.bearing === null && b.bearing === null)
    return (
      apart >=
      Math.hypot(Math.max(a.length, b.length), (a.beam + b.beam) / 2) + gap
    );

  if (a.bearing === null) return clearOfFixed(a, [hullOf(b)], gap);

  if (b.bearing === null) return clearOfBoat(b, a, gap);

  if (apart > a.length + b.length) return true;

  return between(hullOf(a), hullOf(b)) >= gap;
}

/** Every step within `reach` of nothing, the shortest first. */
function steps(reach: number) {
  const count = Math.round(reach / STEP);
  const all: Plan[] = [];

  for (let i = -count; i <= count; i++)
    for (let j = -count; j <= count; j++)
      if (Math.hypot(i, j) <= count) all.push([i * STEP, j * STEP]);

  return all.sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
}

const STEPS = { pen: steps(REACH.pen), buoy: steps(REACH.buoy) };

/** The boat moved, or cut down if it must be, clear of all but land. */
function moved(boat: Moored, others: Moored[]) {
  const kind = boat.bearing === null ? "buoy" : "pen";
  const reach = REACH[kind] + (kind === "buoy" ? sweep(boat) : boat.length);
  const fixed = FIXED.filter((other) => near(other, boat.at, reach));

  for (const cut of CUTS)
    for (const [e, n] of STEPS[kind]) {
      const to: Moored = {
        ...boat,
        at: [boat.at[0] + e, boat.at[1] + n],
        length: boat.length * cut,
        beam: boat.beam * cut,
      };

      if (
        clearOfFixed(to, fixed) &&
        others.every((other) => clearOfBoat(to, other))
      )
        return to;
    }

  return null;
}

/** The boats, each moved clear of everything, less any there's no room for. */
export function fitBoats(boats: Moored[]) {
  const fitted = boats.map((boat) => moved(boat, []));

  /** The boats that could ever reach this one. */
  const round = ({ at: [e, n] }: Moored, i: number) =>
    fitted.filter(
      (other): other is Moored =>
        other !== null &&
        other !== fitted[i] &&
        Math.hypot(e - other.at[0], n - other.at[1]) < NEIGHBOURS
    );

  const touching = (boat: Moored, i: number) =>
    round(boat, i).filter((other) => !clearOfBoat(boat, other)).length;

  // Moving one may make room for the next. When that gets nowhere, the one
  // that touches most goes, and the rest have another try.
  for (let turn = 0; ; turn++) {
    let worst = -1;
    let most = 0;
    let settling = false;

    fitted.forEach((boat, i) => {
      if (!boat || !touching(boat, i)) return;

      // From where it was, so it isn't walked away from its berth.
      const to = moved(boats[i], round(boats[i], i));

      if (to) {
        fitted[i] = to;
        settling = true;

        return;
      }

      const count = touching(boat, i);

      if (count > most) [worst, most] = [i, count];
    });

    if (worst < 0) break;

    if (!settling || turn >= ROUNDS) fitted[worst] = null;
  }

  return fitted.filter((boat) => boat !== null);
}

/** A boat in each berth that has one, as the survey has the berths. */
export function boatsInBerths(): Moored[] {
  return BERTHS.flatMap(
    ([e, n, bearing, length, width, kind, place], i): Moored[] => {
      if (random(i * 4) >= OCCUPANCY[PLACES[place]]) return [];
      const swings = KINDS[kind] === "swing";
      const size = random(i * 4 + 2);

      const boatLength = swings
        ? SWING_LENGTH[0] + size * (SWING_LENGTH[1] - SWING_LENGTH[0])
        : length * (FILLS[0] + size * (FILLS[1] - FILLS[0]));

      const beam = swings
        ? boatLength * BEAM
        : Math.min(boatLength * BEAM, Math.max(width - FENDERS, 1.5));

      // Bow in or stern in, either way along the pen.
      const flip = random(i * 4 + 3) < 0.5 ? 180 : 0;

      return [
        {
          at: [e, n],
          bearing: swings ? null : ((bearing + flip) * Math.PI) / 180,
          length: boatLength,
          beam,
          sailing: random(i * 4 + 1) < SAILING,
          place: PLACES[place],
        },
      ];
    }
  );
}

/** The boats traced off the photos. */
export const boatsSeen: Moored[] = CLYDE_QUAY.map(
  ([sailing, [e, n], [se, sn], beam]) => ({
    at: [(e + se) / 2, (n + sn) / 2],
    bearing: Math.atan2(e - se, n - sn),
    length: Math.hypot(e - se, n - sn),
    beam,
    sailing,
    place: "Clyde Quay",
  })
);

export const mooredBoats = () => fitBoats([...boatsSeen, ...boatsInBerths()]);
