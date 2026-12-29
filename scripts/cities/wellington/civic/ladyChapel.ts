import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, head, type Span } from "./elevation";
import type { Place } from "./plan";
import type { Civic } from "./types";

// The Lady Chapel beside Wellington Cathedral: St Paul's from Paraparaumu, a
// timber church of 1905 by Frederick de Jersey Clere, brought down the coast on
// trucks in 1990 and put together again here with a rounded altar end added.
//
// The council's 2022 model has its walls and roofs. Its ten windows are here,
// each a lancet in a painted frame that comes to a straight-sided point: where
// they are is measured off the council's aerial photos, and what they look like
// is from the cathedral's own pictures of the church at Paraparaumu and on its
// way. A tree hides most of the north side, so its windows there are spaced as
// the south's are, and the one on the altar end's south-west side is a guess
// from there being ten.

/**
 * White, as the city's own white boards come out. The block is one with the
 * Cathedral's, in its concrete, so these cover it.
 */
const BOARDS = 0x999999;
const GROOVE = 0x767676;
const PAINT = 0xa6a6a6;
const FRAME = 0x8a8a8a;
const SHADE = 0x9a9a9a;
const GLASS = 0x404040;
const BAR = 0x8c8c8c;
const BASE = 0x808080;
const LIT = 0x606060;

/** The altar end's walls, from the north round to the south. */
const ALTAR: Place[] = [
  [-5.36, -2.82],
  [-5.86, -2.84],
  [-7.29, -2.38],
  [-8.34, -1.42],
  [-8.48, 0.78],
  [-7.75, 1.98],
  [-6.34, 2.59],
  [-5.64, 2.64],
];

const flat = (wall: Elevation, points: Span[], v: number) =>
  wall.face(
    points.map(([u, y]) => [u, y, v]),
    [0, 0, 1]
  );

const strip = (wall: Elevation, [l, r]: Span, [low, high]: Span, v: number) =>
  flat(
    wall,
    [
      [l, low],
      [r, low],
      [r, high],
      [l, high],
    ],
    v
  );

/** Boards over a wall, from the ground to its eaves. */
function boards(wall: Elevation, [l, r]: Span, [foot, eave]: Span) {
  wall.b.use(BOARDS);
  strip(wall, [l, r], [foot, eave], 0.025);
  wall.b.use(GROOVE);

  for (let y = foot + 0.22; y < eave - 0.2; y += 0.22)
    strip(wall, [l, r], [y - 0.01, y + 0.01], 0.035);
}

function lancet(wall: Elevation, u: number, [sill, top]: Span, lit = false) {
  const { b } = wall;
  const half = 0.19;
  const edge = half + 0.15;

  b.use(FRAME);
  wall.shape(
    [
      [u - edge, sill],
      [u + edge, sill],
      [u + edge, top - 0.4],
      [u, top + 0.3],
      [u - edge, top - 0.4],
    ],
    0.08
  );
  wall.block([u - edge - 0.05, u + edge + 0.05], [sill - 0.12, sill], 0.14);

  const hole = {
    u: [u - half, u + half],
    y: [sill + 0.05, top],
    rise: half * 2,
    pointed: true,
  } as const;

  b.use(GLASS, lit ? LIT : 0);
  flat(
    wall,
    [[u - half, hole.y[0]], ...head(hole), [u + half, hole.y[0]]],
    0.09
  );

  // Two lights and their bars.
  b.use(BAR);
  strip(wall, [u - 0.015, u + 0.015], [sill + 0.05, top - 0.24], 0.1);

  for (const y of [0.32, 0.64])
    strip(
      wall,
      [u - half, u + half],
      [sill + (top - sill) * y - 0.015, sill + (top - sill) * y + 0.015],
      0.1
    );
}

/** A gutter under the eaves, a board along the foot, and one up each corner. */
function trim(wall: Elevation, foot: number, eave: number, corners: boolean) {
  const { b, length } = wall;
  boards(wall, [0, length], [foot, eave]);
  b.use(PAINT);
  wall.moulding(
    [-0.05, length + 0.05],
    [
      [0, eave - 0.3],
      [0.05, eave - 0.3],
      [0.05, eave - 0.1],
      [0.2, eave - 0.08],
      [0.24, eave + 0.06],
      [0.1, eave + 0.07],
    ]
  );

  if (corners)
    for (const u of [0, length - 0.14])
      wall.block([u, u + 0.14], [foot, eave - 0.3], 0.055, 0, "upright");

  b.use(BASE);
  wall.block([0, length], [-0.5, foot], 0.05, 0);
}

function create() {
  const b = new ModelBuilder();
  const south = new Elevation(b, [-5.66, 3.16], [6.1, 3.75]);
  const north = new Elevation(b, [6.83, -2.68], [-5.34, -3.29]);

  trim(south, 1.4, 5.84, true);
  trim(north, 2.1, 5.84, true);

  [1.07, 3.77, 6.47, 9.22].forEach((u, i) =>
    lancet(south, u, [3.4, 4.85], i > 1)
  );
  [3, 5.7, 8.4, 11.1].forEach((u, i) => lancet(north, u, [3.4, 4.85], i < 2));

  // The altar end, with a window on each of its slanting sides.
  for (let i = 1; i < ALTAR.length; i++) {
    const wall = new Elevation(b, ALTAR[i - 1], ALTAR[i]);
    trim(wall, 1.6, 5.66, false);

    if (i === 3 || i === 5) lancet(wall, wall.length / 2, [3.3, 4.5], true);
  }

  // The gable over it: boards down its slopes, and a slatted vent in the peak.
  const west = new Elevation(b, [-5.34, -3.29], [-5.66, 3.16]);
  const middle = west.length / 2;

  const slope: Span[] = [
    [-0.25, 5.62],
    [middle, 9.12],
    [west.length + 0.25, 5.62],
  ];

  boards(west, [0, 0.46], [1.6, 5.7]);
  boards(west, [west.length - 0.52, west.length], [1.6, 5.7]);
  b.use(BOARDS);
  flat(
    west,
    [
      [0, 5.7],
      [west.length, 5.7],
      [middle, 9.1],
    ],
    0.025
  );
  b.use(PAINT);
  west.band(slope, 0.24, 0.2, -0.05);
  b.use(SHADE);
  strip(west, [middle - 0.2, middle + 0.2], [8.15, 8.72], 0.04);

  // And a ridge along the roof.
  b.use(SHADE);

  const ridge = (x: number, z: number, y: number): Vec[] => [
    [x, y - 0.14, z - 0.2],
    [x, y + 0.04, z],
    [x, y - 0.14, z + 0.2],
  ];

  b.loft([ridge(-5.7, -0.07, 9.36), ridge(6, 0.5, 9.36)], {
    caps: false,
    ring: false,
  });

  return { solid: b.build() };
}

export const ladyChapel: Civic = {
  id: "ladyChapel",
  name: "Lady Chapel",
  osm: 908234834,
  site: [1748846.8, 5429080.6, 17.5],
  // A splinter eleven metres tall that stands in the air by the cathedral.
  gone: [
    {
      outline: [
        [11.8, -0.6],
        [12.7, -0.6],
        [12.7, 2.9],
        [11.8, 2.9],
      ],
      high: 16.6,
    },
  ],
  create,
};
