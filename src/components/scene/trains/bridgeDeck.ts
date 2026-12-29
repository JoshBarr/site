import { BALLAST_TOE, RAIL_TOP, type Point, type RailNetwork } from "./network";

// What carries the railway over a road or a stream: a trough for the ballast
// between two girders, on piers. The council's 3D city has solid blocks there,
// up to the rails or over them, which the building bake leaves out
// (scripts/placement/structures.ts). Sizes are a guess at a usual one.

/** From a track's middle to its deck's edge, clear of a train's sides, m. */
export const DECK_HALF = 2.5;

/** Heights above the bed: the girders' tops, the trough's floor and soffit. */
const TOP = RAIL_TOP + 0.1;
const FLOOR = BALLAST_TOE + 0.08;
export const SOFFIT = -0.9;

const GIRDER = 0.25;

/** Tracks this near each other share a deck, m between their middles. */
const SHARED = 2 * DECK_HALF + 1;

/** Half a pier's length along the track, and how far it's in from the edge. */
const PIER = 0.6;
const INSET = 0.35;

/** Where a way's piers are: its point's place along it, and the foot's height. */
export type Piers = Map<number, [number, number][]>;

/** The deck's edges at a point, m left and right of the track. */
type Edges = [number, number];

export interface Deck {
  edges: Edges[];
  /** Whether the deck carries on past the edge, to the next track's. */
  joined: [boolean, boolean][];
  piers: [number, number][];
}

/** A corner of the deck's section, which can differ at a length's two ends. */
type Corner = [start: number, end: number, up: number];

/** Lays a face between two corners, and a flat one from its own points. */
interface Mould {
  strip(a: Corner, b: Corner): void;
  quad(a: Point, b: Point, c: Point, d: Point): void;
}

/** How far across from `p` the nearest other bridge's track is, either way. */
function neighbours(
  network: RailNetwork,
  own: RailNetwork["ways"][number],
  [x, , z]: Point,
  [u, v]: [number, number]
): Edges {
  const near: Edges = [Infinity, Infinity];

  for (const way of network.ways) {
    if (way === own || !(way.flags & network.flags.bridge)) continue;

    for (let i = 1; i < way.points.length; i++) {
      const [ax, , az] = network.point(way.points[i - 1]);
      const [bx, , bz] = network.point(way.points[i]);
      const [dx, dz] = [bx - ax, bz - az];
      const det = u * dz - v * dx;

      if (Math.abs(det) < 1e-6) continue;
      const across = ((ax - x) * dz - (az - z) * dx) / det;
      const along = ((ax - x) * v - (az - z) * u) / det;

      if (along < -0.1 || along > 1.1) continue;
      const side = Number(across > 0);
      near[side] = Math.min(near[side], Math.abs(across));
    }
  }

  return near;
}

export function deckOf(
  network: RailNetwork,
  way: RailNetwork["ways"][number],
  points: Point[],
  across: [number, number][],
  piers: [number, number][] = []
): Deck {
  const joined: Deck["joined"] = [];

  const edges = points.map((p, k): Edges => {
    const next = neighbours(network, way, p, across[k]);
    joined.push([next[0] < SHARED, next[1] < SHARED]);

    return [
      -(next[0] < SHARED ? next[0] / 2 : DECK_HALF),
      next[1] < SHARED ? next[1] / 2 : DECK_HALF,
    ];
  });

  return { edges, joined, piers };
}

/** The deck from point `i` to the next, and any pier under it there. */
export function layDeck(
  { edges, joined, piers }: Deck,
  i: number,
  at: (k: number, offset: number, up: number) => Point,
  { strip, quad }: Mould
) {
  const j = i + 1;
  // One deck where both ends are joined, or a girder closes the gap.
  const open = [0, 1].map((side) => joined[i][side] && joined[j][side]);
  const section: Corner[] = [];

  const corner = (side: number, inward: number, up: number) => {
    const by = side ? -inward : inward;
    section.push([edges[i][side] + by, edges[j][side] + by, up]);
  };

  // Up over the left girder, across the floor and down the right one.
  corner(0, 0, SOFFIT);

  if (!open[0]) {
    corner(0, 0, TOP);
    corner(0, GIRDER, TOP);
    corner(0, GIRDER, FLOOR);
  } else corner(0, 0, FLOOR);

  if (!open[1]) {
    corner(1, GIRDER, FLOOR);
    corner(1, GIRDER, TOP);
    corner(1, 0, TOP);
  } else corner(1, 0, FLOOR);

  corner(1, 0, SOFFIT);
  section.forEach((a, n) => strip(a, section[(n + 1) % section.length]));

  // The girders' and the floor's ends, at the banks.
  for (const k of [i, j]) {
    if (k > 0 && k < edges.length - 1) continue;
    const [left, right] = edges[k];

    const end = (a: number, b: number, low: number, high: number) => {
      const face = [
        at(k, a, low),
        at(k, a, high),
        at(k, b, high),
        at(k, b, low),
      ];

      const [p, q, r, s] = k ? face : face.reverse();
      quad(p, q, r, s);
    };

    end(left, right, SOFFIT, FLOOR);

    if (!open[0]) end(left, left + GIRDER, FLOOR, TOP);

    if (!open[1]) end(right - GIRDER, right, FLOOR, TOP);
  }

  for (const [k, foot] of piers) {
    // A pier at the last point's under the length before it.
    if (k !== i && !(k === j && j === edges.length - 1)) continue;
    const last = edges.length - 1;
    // At a bank it's a wall the deck's full width.
    const inset = k && k < last ? INSET : 0;
    const [left, right] = edges[k];
    const a = left + (joined[k][0] ? 0 : inset);
    const b = right - (joined[k][1] ? 0 : inset);
    const [p, q] = [at(i, 0, 0), at(j, 0, 0)];
    const length = Math.hypot(q[0] - p[0], q[2] - p[2]) || 1;
    const [dx, dz] = [(q[0] - p[0]) / length, (q[2] - p[2]) / length];

    const post = (offset: number, along: number, up: boolean): Point => {
      const [x, y, z] = at(k, offset, SOFFIT + 0.05);

      return [x + dx * along, up ? y : foot, z + dz * along];
    };

    const ring: [number, number][] = [
      [a, -PIER],
      [b, -PIER],
      [b, PIER],
      [a, PIER],
    ];

    ring.forEach(([o, s], n) => {
      const [O, S] = ring[(n + 1) % ring.length];
      quad(
        post(o, s, false),
        post(o, s, true),
        post(O, S, true),
        post(O, S, false)
      );
    });
  }
}
