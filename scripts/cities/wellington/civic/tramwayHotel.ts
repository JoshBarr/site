import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { course, sashes, scroll } from "./cubaParts";
import { type Elevation, head, type Opening, type Span } from "./elevation";
import { fronts } from "./ghuzneeParts";
import { around, patch, post, rim } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import { hanging } from "./shopParts";
import { returns, shade } from "./upperCubaParts";
import type { Civic } from "./types";

// The Tramway Hotel of 1899, on the corner of Adelaide Road and Drummond
// Street, later the Adelaide: two storeys of red brick dressed in cream
// plaster, with round-headed windows below, bracketed ones above, a door
// across the corner, and a strip of old metal and glass over its cornice.
//
// The council's block is behind, with its roof and its plain west and south
// walls. How the two fronts are laid out is off the council's aerial photos
// (2022), and their heights and mouldings off Alixun's of April 2025 on
// Panoramax. It was shut by then, its ground floor boarded up and no lights on,
// and so it is here.
//
// Guessed: the parts of the long front behind the street's trees, and what's
// carved on the brackets. The beer's round sign is left off.

const BRICK = 0x646464;
const CREAM = 0xaeaeae;
const PALE = 0xbababa;
const DEEP = 0x8e8e8e;
const PLY = 0x969696;
const GREY = 0x7e7e7e;
const SASH = 0x8a8a8a;

const LINE: Place[] = [
  [7.9, 9.9],
  [10.55, -2.3],
  [9.5, -4.82],
  [-9.5, -9.85],
];

const PLINTH = -0.42;
const SILL = 0.02;
const IMPOST = 1.8;
const LEDGE: Span = [2.86, 3.62];
const STRING = 3.82;
const FOOT = 4.14;
const HEAD = 6.62;
const CORNICE: Span = [7.18, 7.84];
const TOP = 8.42;

interface Front {
  /** The middles of its pilasters, and of its arches along the ground floor. */
  pilasters: number[];
  arches: number[];
  /** Its doorways, and how wide each is from its middle. */
  doors: Span[];
  /** Upstairs, the windows that share a head. */
  groups: number[][];
  /** Whether its boards are of bare plywood, or painted. */
  boards: number;
}

const EAST: Front = {
  pilasters: [0.3, 5.12, 7.56, 12.1],
  arches: [1.62, 3.5, 9, 10.75],
  doors: [[6.34, 0.62]],
  groups: [[1.6, 3.5], [6.34], [9, 10.7]],
  boards: GREY,
};

const CORNER: Front = {
  pilasters: [],
  arches: [],
  doors: [[1.42, 0.66]],
  groups: [[1.42]],
  boards: PLY,
};

const NORTH: Front = {
  pilasters: [0.62, 4.36, 7, 13.45, 17.98],
  arches: [2.6, 5.62, 10.1, 12.22, 14.55, 15.82, 17.02, 18.9],
  doors: [[8.05, 0.72]],
  groups: [[2.6], [5.62], [8.05], [10.1], [12.22], [15.82], [18.9]],
  boards: PLY,
};

const arch = (u: number, half: number, foot: number): Opening => ({
  u: around(u, half),
  y: [foot, IMPOST + 0.12 + half],
  rise: half,
});

/** An arch on two little piers, its boards up and only its head still glass. */
function boarded(
  wall: Elevation,
  glass: PaneBuilder,
  hole: Opening,
  tone: number
) {
  const { b } = wall;
  const [l, r] = hole.u;
  const [low] = hole.y;
  sashes(wall, glass, hole, { v: -0.2, paint: SASH, meet: 0, lit: 0 });
  b.use(tone);
  patch(wall, hole.u, [low, IMPOST], -0.12);
  b.use(shade(tone, 0.7));
  patch(wall, hole.u, [IMPOST - 0.02, IMPOST + 0.06], -0.11);

  // The mouldings round it, a step out from each other, and its keystone.
  const line = head(hole);
  b.use(CREAM);
  wall.band(line, 0.13, 0.08, 0, false);
  b.use(PALE);
  rim(
    wall,
    line.map(([u, y]) => [
      (l + r) / 2 + (u - (l + r) / 2) * 1.3,
      IMPOST + 0.12 + (y - IMPOST - 0.12) * 1.3,
    ]),
    0.07,
    0.05
  );
  const top = hole.y[1];
  wall.block(around((l + r) / 2, 0.08), [top - 0.02, top + 0.32], 0.17);
}

/** The ground floor: brick, piers beside each arch, a band where they spring. */
function below(
  wall: Elevation,
  glass: PaneBuilder,
  { pilasters, arches, doors, boards }: Front
) {
  const { b, length } = wall;
  const all: Span = [0, length];

  const windows = arches.map((u) => arch(u, 0.4, SILL));
  const ways = doors.map(([u, half]) => arch(u, half, -0.95));
  const holes = [...windows, ...ways];

  b.use(BRICK);
  wall.skin(all, [-1.9, LEDGE[0]], 0, holes, -0.24);

  for (const hole of holes) {
    boarded(wall, glass, hole, boards);
    const door = hole.y[0] < SILL;
    b.use(CREAM);

    for (const [u, side] of [
      [hole.u[0], -1],
      [hole.u[1], 1],
    ]) {
      const pier: Span = side < 0 ? [u - 0.17, u] : [u, u + 0.17];
      wall.block(
        pier,
        [door ? -1.9 : SILL, IMPOST - 0.06],
        0.09,
        -0.05,
        "upright"
      );
    }

    if (door) continue;
    b.use(PALE);
    wall.block(
      [hole.u[0] - 0.24, hole.u[1] + 0.24],
      [SILL - 0.13, SILL],
      0.16,
      -0.12
    );
  }

  // The band runs between the arches, and the plinth between the doors.
  const gaps = (openings: Opening[], pad: number) => {
    const edges = openings.map(({ u }) => u).toSorted((p, q) => p[0] - q[0]);

    let from = 0;

    return [...edges, [length, length] as const].flatMap(([l, r]): Span[] => {
      const span: Span = [from, l + pad];
      from = r - pad;

      return span[1] - span[0] > 0.05 ? [span] : [];
    });
  };

  b.use(PALE);

  for (const span of gaps(holes, 0))
    wall.block(span, [IMPOST - 0.06, IMPOST + 0.12], 0.13, -0.05);

  for (const span of gaps(ways, -0.18)) {
    b.use(DEEP);
    wall.block(span, [-1.9, PLINTH - 0.08], 0.09);
    b.use(PALE);
    wall.block(span, [PLINTH - 0.08, PLINTH], 0.13);
  }

  for (const u of pilasters) {
    b.use(CREAM);
    wall.block(around(u, 0.25), [-1.9, LEDGE[0]], 0.14, 0, "upright");
    b.use(PALE);
    wall.block(around(u, 0.31), [-1.9, PLINTH + 0.04], 0.21);
    wall.block(around(u, 0.3), [IMPOST - 0.08, IMPOST + 0.14], 0.21);
    b.use(DEEP);

    // Its grooves, below where the arches spring.
    for (const du of [-0.12, 0, 0.12])
      patch(wall, around(u + du, 0.02), [PLINTH + 0.15, IMPOST - 0.16], 0.146);
    b.use(CREAM);
    scroll(wall, u, [LEDGE[0] - 0.85, LEDGE[0] + 0.02], 0.17, 0.34, 0.14);
  }
}

/** A group's windows, each between two brackets, under a head they share. */
function group(wall: Elevation, glass: PaneBuilder, middles: number[]) {
  const { b } = wall;
  const half = 0.4;

  const span: Span = [
    middles[0] - half - 0.26,
    middles[middles.length - 1] + half + 0.26,
  ];

  for (const u of middles) {
    const hole: Opening = { u: around(u, half), y: [FOOT, HEAD] };
    sashes(wall, glass, hole, { v: -0.2, paint: SASH, lit: 0 });
    b.use(CREAM);

    for (const side of [-1, 1]) {
      const at = u + side * (half + 0.11);
      wall.block(around(at, 0.11), [STRING, HEAD], 0.09, -0.06, "upright");
      scroll(wall, at, [HEAD - 0.72, HEAD], 0.1, 0.2, 0.09);
      b.use(PALE);
      wall.block(around(at, 0.14), [HEAD - 0.86, HEAD - 0.76], 0.14);
      b.use(CREAM);
    }

    b.use(PALE);
    wall.block(around(u, half + 0.05), [FOOT - 0.1, FOOT], 0.13, -0.16);
    b.use(DEEP);
    patch(wall, around(u, half), [STRING, FOOT - 0.1], 0.02);
  }

  b.use(CREAM);
  wall.block(span, [HEAD, HEAD + 0.24], 0.16, -0.05);
  b.use(PALE);
  wall.moulding(
    [span[0] - 0.08, span[1] + 0.08],
    [
      [0, HEAD + 0.22],
      [0.2, HEAD + 0.24],
      [0.36, HEAD + 0.34],
      [0.36, HEAD + 0.4],
      [0, HEAD + 0.46],
    ]
  );
}

function above(
  wall: Elevation,
  glass: PaneBuilder,
  { pilasters, groups }: Front
) {
  const { b, length } = wall;

  const holes = groups.flat().map((u): Opening => ({
    u: around(u, 0.4),
    y: [FOOT, HEAD],
  }));

  b.use(BRICK);
  wall.skin([0, length], [LEDGE[1] - 0.1, CORNICE[0]], 0, holes, -0.24);

  for (const middles of groups) group(wall, glass, middles);

  for (const u of pilasters) {
    b.use(CREAM);
    wall.block(around(u, 0.22), [LEDGE[1], CORNICE[0]], 0.13, 0, "upright");
    b.use(PALE);
    wall.block(around(u, 0.27), [LEDGE[1], STRING + 0.12], 0.19);
    wall.block(around(u, 0.27), [CORNICE[0] - 0.36, CORNICE[0] - 0.26], 0.2);
    wall.block(around(u, 0.25), [5.3, 5.38], 0.17);
  }

  b.use(CREAM);
  wall.row(
    [0.08, length - 0.08],
    [CORNICE[0] + 0.14, CORNICE[0] + 0.28],
    0.17,
    0.24,
    0.12,
    0.05
  );
}

/** The mouldings that go all the way round: ledge, string and cornice. */
function mouldings(b: ModelBuilder, face: readonly Place[]) {
  b.use(CREAM);
  course(b, face, [
    [0, LEDGE[0]],
    [0.08, LEDGE[0] + 0.03],
    [0.08, LEDGE[0] + 0.3],
    [0.3, LEDGE[0] + 0.4],
  ]);
  b.use(PALE);
  course(b, face, [
    [0.3, LEDGE[0] + 0.4],
    [0.42, LEDGE[0] + 0.52],
    [0.46, LEDGE[0] + 0.64],
    [0.42, LEDGE[1] - 0.06],
    [0, LEDGE[1] + 0.02],
  ]);
  course(b, face, [
    [0, STRING - 0.06],
    [0.09, STRING - 0.03],
    [0.09, STRING + 0.05],
    [0, STRING + 0.08],
  ]);
  b.use(CREAM);
  course(b, face, [
    [0, CORNICE[0] - 0.02],
    [0.05, CORNICE[0]],
    [0.05, CORNICE[0] + 0.3],
    [0.28, CORNICE[0] + 0.36],
  ]);
  b.use(PALE);
  course(b, face, [
    [0.28, CORNICE[0] + 0.36],
    [0.46, CORNICE[0] + 0.48],
    [0.5, CORNICE[1] - 0.06],
    [0.46, CORNICE[1]],
    [-0.5, CORNICE[1] + 0.03],
  ]);
}

/** What's left over the cornice: sheet metal, and a strip of old windows. */
function attic(east: Elevation, corner: Elevation, north: Elevation) {
  const { b } = east;
  const [low, high] = [CORNICE[1], TOP + 0.02];
  const v = -0.1;

  for (const [wall, open] of [
    [
      east,
      [
        [0.15, 1.9],
        [11.1, 12.3],
      ],
    ],
    [corner, []],
    [north, [[0.35, 19.3]]],
  ] satisfies [Elevation, Span[]][]) {
    const all: Span = [0, wall.length];
    b.use(0x8c8c8c);
    wall.skin(
      all,
      [low, high],
      v,
      open.map((u): Opening => ({ u, y: [low + 0.06, high - 0.09] })),
      v - 0.1
    );
    b.use(0xa8a8a8);
    wall.block(all, [high - 0.04, high + 0.04], v + 0.05, -0.55);

    for (const [l, r] of open) {
      b.use(0x3c3c3c);
      patch(wall, [l, r], [low + 0.06, high - 0.09], v - 0.08);
      b.use(0xa2a2a2);

      for (let u = l + 0.6; u < r - 0.2; u += 0.86)
        patch(wall, around(u, 0.05), [low + 0.06, high - 0.09], v - 0.02);
    }
  }

  // The joints in the metal on Adelaide Road.
  b.use(0x747474);

  for (const u of [3.8, 5.7, 7.6, 9.4])
    patch(east, around(u, 0.015), [low, high - 0.04], v + 0.01);
}

/** The bar's hanging board, by the pilaster over its door. */
function board(east: Elevation) {
  const { b } = east;
  b.use(0x505050);
  east.block(around(7.56, 0.025), [5.12, 5.18], 1.6, 0.1);
  b.use(0xbcbcbc);
  hanging(east, 7.56, [0.42, 1.5], [3.9, 5.12], 0.05);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const [east, corner, north] = fronts(b, LINE);

  for (const [wall, front] of [
    [east, EAST],
    [corner, CORNER],
    [north, NORTH],
  ] satisfies [Elevation, Front][]) {
    below(wall, glass, front);
    above(wall, glass, front);
  }

  mouldings(b, [
    east.place(0, 0),
    corner.place(0, 0),
    north.place(0, 0),
    north.place(north.length, 0),
  ]);
  attic(east, corner, north);
  board(east);

  // The columns each side of the door across the corner.
  for (const u of [0.42, corner.length - 0.42]) {
    b.use(CREAM);
    post(corner, [u, 0.2], [-0.5, IMPOST - 0.1], 0.13);
    b.use(PALE);
    corner.block(around(u, 0.19), [-1.9, -0.5], 0.4);
    corner.block(around(u, 0.19), [IMPOST - 0.12, IMPOST + 0.12], 0.4);
  }

  // The doorstep, out to where the two footpaths meet.
  b.use(0x7c7c7c);
  const [mid, high] = [corner.length / 2, -0.8];
  corner.face(
    [
      [0, high, 0],
      [corner.length, high, 0],
      [mid + 0.3, high - 0.01, 2.5],
      [mid - 0.3, high - 0.01, 2.5],
    ],
    [0, 1, 0]
  );

  // Both fronts' far ends, round to the walls of the block.
  returns(east, DEEP, [-1.9, TOP], [0, 0.4]);
  returns(north, DEEP, [-1.9, TOP], [north.length - 0.4, north.length]);

  return { solid: b.build(), glass: glass.build() };
}

export const tramwayHotel: Civic = {
  id: "tramway-hotel",
  name: "Tramway Hotel",
  osm: 769149410,
  site: [1748869.6, 5425834.3, 12.1],
  create,
};
