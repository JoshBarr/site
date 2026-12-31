import type {
  ModelBuilder,
  Vec,
} from "../../../../src/components/scene/models/builder";
import { clearOf } from "./courtenayParts";
import { scroll } from "./cubaParts";
import type { Elevation, Opening, Span } from "./elevation";
import { arch, hood, pierced, sashed } from "./lowerCubaParts";
import { around, bar, patch, sheet } from "./officeFronts";
import type { PaneBuilder } from "./shapes";
import { crown } from "./riddifordMiddle";
import { upstand } from "./riddifordRow";
import { shade } from "./upperCubaParts";

// The upper floor that 179, 183 and 185 Riddiford Street share: round-headed
// windows between flat pilasters, a cornice on brackets, and a parapet with
// squat urns on its piers.

export const WALL = 0xb2b2b2;
export const TRIM = 0xc0c0c0;
export const FRAME = 0x5c5c5c;

/** The front, this far out from the council's block. */
export const PROUD = 0.28;

/**
 * The front down Riddiford Street as one straight wall, from the building's
 * corner, for a site this far east and south of 179's. The council's block
 * leans out by 0.3 m along it.
 */
export const streetFront = (b: ModelBuilder, [east, south]: Span = [0, 0]) =>
  clearOf(b, [-5.4 - east, -1.9 - south], [0.7 - east, 28.83 - south], PROUD);

/** The footpath along it. */
export const footpath = (u: number) => -1.26 + 0.022 * u;

/** The windows' sills and heads, and the cornice's top. */
const SILL = 5.25;
const HEAD = 7.35;
const CORNICE = 8.92;
const STRING = 7.98;

/** One of its windows, by its middle. */
export const roundHeaded = (u: number): Opening => ({
  u: around(u, 0.44),
  y: [SILL, HEAD],
  rise: 0.44,
});

/** A window with its sashes, and the moulding round its head. */
function light(wall: Elevation, glass: PaneBuilder, hole: Opening, i: number) {
  const { b } = wall;
  sashed(wall, glass, hole, {
    v: -0.2,
    paint: FRAME,
    meet: hole.rise ? 0.5 : 0,
    seed: 179 + i * 7 + Math.round(hole.u[0] * 3),
  });
  b.use(TRIM);

  if (!hole.rise) {
    wall.surround(hole, 0.1, 0.05);

    return;
  }

  const [l, r] = hole.u;
  const spring = hole.y[1] - hole.rise;
  hood(wall, hole, { wide: 0.17, v: 0.09, back: 0, gap: 0.05 });
  wall.block(around((l + r) / 2, 0.12), [hole.y[1], STRING], 0.14);

  for (const u of [
    [l - 0.2, l - 0.05],
    [r + 0.05, r + 0.2],
  ] satisfies Span[])
    wall.block(u, [SILL, spring], 0.06, 0, "upright");
}

/** An urn on a pier: a squat pot with a lid, seen from all round. */
function urn(wall: Elevation, u: number, v: number, y: number) {
  const ring = ([up, radius]: Span): Vec[] =>
    Array.from({ length: 6 }, (_, i) => {
      const turn = (i / 6) * Math.PI * 2;

      return wall.at([
        u + Math.cos(turn) * radius,
        y + up,
        v + Math.sin(turn) * radius,
      ]);
    });

  wall.b.use(0x505050);
  wall.b.loft(
    (
      [
        [0, 0.13],
        [0.12, 0.13],
        [0.34, 0.25],
        [0.46, 0.13],
        [0.5, 0.2],
        [0.66, 0.05],
      ] satisfies Span[]
    ).map(ring),
    { caps: false }
  );
}

/** A low round pediment on the cornice, dark inside. */
function segment(wall: Elevation, u: number) {
  const { b } = wall;

  const line = arch(
    { u: around(u, 1.72), y: [CORNICE - 0.05, CORNICE + 0.72], rise: 0.77 },
    8
  );

  b.use(0x646464);
  sheet(wall, line, 0.3);
  b.use(TRIM);
  wall.band(line, 0.2, 0.6);
}

export interface Upper {
  along: Span;
  /** Where the wall starts, under the verandah's roof. */
  low: number;
  /** Its pilasters, from left to right: the first and last end the cornice. */
  piers: readonly number[];
  windows: readonly Opening[];
  /** The top of its parapet at each end. */
  top: Span;
  /** If it runs on from a front to its left, whose last pier is its first. */
  joined?: boolean;
  /** Which piers have urns, and the middle of the bay with a pediment. */
  urns?: readonly number[];
  pediment?: number;
}

/** Everything over the verandah. */
export function upper(
  wall: Elevation,
  glass: PaneBuilder,
  {
    along,
    low,
    piers,
    windows,
    top,
    joined = false,
    urns = [],
    pediment,
  }: Upper
) {
  const { b } = wall;
  const [start, end] = [piers[0], piers[piers.length - 1]];

  const high = (u: number) =>
    top[0] + ((top[1] - top[0]) * (u - start)) / (end - start);

  b.use(WALL);
  pierced(wall, along, [low, CORNICE], 0, windows, -0.24);

  windows.forEach((hole, i) => light(wall, glass, hole, i));

  // The strings over and under the windows, and the one their arches rise from.
  b.use(TRIM);
  bar(wall, [start, end], [SILL - 0.16, SILL - 0.02], 0.11);
  bar(wall, [start, end], [STRING, STRING + 0.13], 0.09);

  const stops = [
    ...piers.map((u) => around(u, 0.18)),
    ...windows.map(({ u: [l, r] }): Span => [l - 0.22, r + 0.22]),
  ].toSorted((p, q) => p[0] - q[0]);

  stops.slice(1).forEach(([to], i) => {
    const from = stops[i][1];

    if (to - from > 0.15)
      bar(wall, [from, to], [HEAD - 0.56, HEAD - 0.42], 0.06);
  });

  // Pilasters, and a bracket over each.
  for (const u of joined ? piers.slice(1) : piers) {
    b.use(shade(WALL, 1.03));
    wall.block(around(u, 0.17), [SILL - 0.02, STRING], 0.08, 0, "upright");
    b.use(TRIM);
    wall.block(around(u, 0.24), [STRING - 0.16, STRING + 0.16], 0.15);
    scroll(wall, u, [STRING + 0.16, CORNICE - 0.32], 0.12, 0.42);
  }

  wall.moulding(
    [joined ? start : start - 0.2, end + 0.2],
    [
      [0, CORNICE - 0.4],
      [0.26, CORNICE - 0.3],
      [0.5, CORNICE - 0.18],
      [0.6, CORNICE - 0.14],
      [0.6, CORNICE - 0.02],
      [0, CORNICE + 0.05],
    ]
  );

  // The parapet, a little lower at each pier with the block behind it.
  crown(
    wall,
    piers.flatMap((u, i): Span[] =>
      i + 1 < piers.length
        ? [
            [u, high(u)],
            [piers[i + 1], high(u)],
          ]
        : []
    ),
    CORNICE,
    [0, -0.75],
    { tone: WALL, cap: TRIM, lip: 0.05 }
  );

  for (const [i, u] of piers.entries()) {
    if (joined && !i) continue;

    const y = high(piers[Math.max(i - 1, 0)]) + 0.1;
    b.use(WALL);
    wall.block(around(u, 0.2), [CORNICE, y - 0.1], 0.07, 0, "upright");
    b.use(TRIM);
    upstand(wall, around(u, 0.25), [y - 0.1, y + 0.06], 0.13, -0.5);

    if (urns.includes(u)) urn(wall, u, -0.18, y + 0.06);
  }

  if (pediment !== undefined) segment(wall, pediment);
}

/** A plain bay at the street corner, its parapet higher than the rest. */
export function cornerBay(
  wall: Elevation,
  glass: PaneBuilder,
  {
    along: [l, r],
    low,
    window,
    top,
    strips,
  }: {
    along: Span;
    low: number;
    window?: Opening;
    top: number;
    /** Flat strips up its two ends. */
    strips: readonly Span[];
  }
) {
  const { b } = wall;
  const holes = window ? [window] : [];
  b.use(WALL);
  pierced(wall, [l, r], [low, CORNICE], 0, holes, -0.24);

  for (const hole of holes) {
    light(wall, glass, hole, 0);
    b.use(TRIM);
    wall.block([hole.u[0] - 0.26, hole.u[1] + 0.26], [SILL - 0.16, SILL], 0.16);
  }

  crown(
    wall,
    [
      [l, top],
      [r, top],
    ],
    CORNICE,
    [0, -0.75],
    { tone: WALL, cap: TRIM, lip: 0.05 }
  );

  for (const strip of strips) {
    b.use(WALL);
    wall.block(strip, [low, top + 0.04], 0.07, 0, "upright");
    b.use(TRIM);
    upstand(
      wall,
      [strip[0] - 0.05, strip[1] + 0.05],
      [top + 0.04, top + 0.2],
      0.13,
      -0.5
    );
  }
}

/** Boards with nobody's name on them, along a verandah's edge. */
export function boardsOn(
  wall: Elevation,
  spans: readonly Span[],
  [low, high]: Span,
  v: number,
  tone: number
) {
  for (const span of spans) {
    wall.b.use(tone);
    patch(wall, span, [low, high], v);
  }
}
