import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { sheet } from "./axes";
import { clearOf, flank } from "./courtenayParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { strut } from "./ghuzneeParts";
import type { Place } from "./plan";
import {
  boardsOn,
  cornerBay,
  footpath,
  PROUD,
  roundHeaded,
  streetFront,
  upper,
  WALL,
} from "./riddifordArcade";
import { flat } from "./riddifordRow";
import { PaneBuilder } from "./shapes";
import { lamps, posts, shade, shopRow } from "./upperCubaParts";
import type { Civic } from "./types";

// The corner of Riddiford and Constable Streets, 1895: one cream upper floor of
// round-headed windows that turns the corner, over shops.
//
// The council's block is behind the two fronts, less its verandahs. The upper
// floor's off the photos of the shoe shop across Constable Street (its lease
// listing, realestate.co.nz), Alixun's of April 2025 along Constable Street on
// Panoramax, and the council's aerial photos (2022), which gave every size.
//
// Guessed: how the shops' glass is split up, and most of what's under the
// Riddiford Street side of the verandah. The tenants' boards are left plain.
// The parapet is about 0.4 m too high, to cover the block's.

/** The block's corners: along Constable Street, and across the corner. */
const EAST: Place = [7.5, -5.6];
const NORTH: Place = [-4.06, -3.72];
const WEST: Place = [-5.4, -1.9];

/** The verandah's edge round the corner. */
const EDGE: Place[] = [
  [0.05, -7.42],
  [-5.52, -6.2],
  [-8.62, -2.62],
  [-7.82, 1.3],
];

const FLOOR = 2.95;
const PALE = 0xb8b8b8;
const DARK = 0x5a5a5a;

const constable = (u: number) => -0.98 - 0.026 * u;

const SMALL: Opening = { u: [8.48, 9.42], y: [6.1, 7.05] };

function fronts(b: ModelBuilder, glass: PaneBuilder) {
  const north = clearOf(b, EAST, NORTH, PROUD);
  const corner = clearOf(b, NORTH, WEST, PROUD);
  const west = streetFront(b);
  const across = corner.length;

  upper(north, glass, {
    along: [0.3, 7.95],
    low: FLOOR,
    piers: [0.75, 3.95, 7.72],
    windows: [roundHeaded(2.32), roundHeaded(5.5)],
    top: [10.95, 10.95],
    pediment: 2.35,
  });
  cornerBay(north, glass, {
    along: [7.95, north.length + 0.11],
    low: FLOOR,
    window: roundHeaded(9.55),
    top: 11.2,
    strips: [
      [7.95, 8.3],
      [north.length - 0.24, north.length + 0.11],
    ],
  });
  cornerBay(corner, glass, {
    along: [-0.11, across + 0.13],
    low: FLOOR,
    top: 11.2,
    strips: [],
  });
  cornerBay(west, glass, {
    along: [-0.13, 3.75],
    low: FLOOR,
    window: roundHeaded(1.92),
    top: 11.2,
    strips: [
      [-0.13, 0.22],
      [3.4, 3.75],
    ],
  });
  upper(west, glass, {
    along: [3.75, 10.5],
    low: FLOOR,
    piers: [3.98, 7.35, 10.5],
    windows: [roundHeaded(5.67), SMALL],
    top: [10.95, 10.86],
    pediment: 8.95,
  });

  // The front's east end, back to the block.
  b.use(WALL);
  flank(north, 0.3, -1, [-1.6, 8.92], 0, -PROUD);

  // The tall board across the corner, with nothing on it.
  b.use(0xa4a4a4);
  corner.block([0.12, across - 0.12], [4.75, 10.7], 0.07);

  return { north, corner, west };
}

function shops(
  { north, corner, west }: ReturnType<typeof fronts>,
  glass: PaneBuilder
) {
  const tone = shade(WALL, 0.84);
  const look = { tone, frame: 0x4c4c4c, riser: 0.45 };
  const wide = north.length;

  shopRow(
    north,
    glass,
    [
      { u: [0.7, 3.7], across: 2, show: "tables" },
      { u: [3.9, 6.9], across: 2, show: "tables" },
    ],
    {
      ...look,
      foot: constable,
      top: 1.75,
      up: FLOOR,
      seed: 11,
      along: [0.3, 7.4],
    }
  );

  // The band over the glass, paler than the wall.
  boardsOn(north, [[0.6, 7]], [1.85, 2.72], 0.02, 0xa8a8a8);
  shopRow(
    north,
    glass,
    [
      { u: [8.3, 9.9], across: 1, over: 1 },
      { u: [10.1, 11.1], door: true, across: 1, over: 1 },
    ],
    {
      ...look,
      foot: constable,
      top: 2.4,
      up: FLOOR,
      line: 1.75,
      seed: 21,
      along: [7.4, wide + 0.11],
    }
  );
  shopRow(corner, glass, [{ u: [0.25, corner.length - 0.25], across: 2 }], {
    ...look,
    foot: () => -1.28,
    top: 2.4,
    up: FLOOR,
    seed: 31,
    along: [-0.11, corner.length + 0.13],
  });
  shopRow(
    west,
    glass,
    [
      { u: [0.4, 3.4], across: 2 },
      { u: [4.3, 6.2], across: 2 },
      { u: [6.4, 7.3], door: true, across: 1 },
      { u: [7.8, 10.2], across: 2 },
    ],
    {
      ...look,
      foot: footpath,
      top: 2.4,
      up: FLOOR,
      seed: 41,
      along: [-0.13, 10.5],
    }
  );
}

/** A pale box of a verandah round the corner, and a lower dark one each side. */
function verandahs({ north, corner, west }: ReturnType<typeof fronts>) {
  const { b } = north;
  const [e, n, w, s] = EDGE;

  const line: Place[] = [
    north.place(7.1, 0),
    north.place(north.length + 0.11, 0),
    corner.place(corner.length + 0.13, 0),
    west.place(4.02, 0),
  ];

  const at = ([x, z]: Place, y: number): Vec => [x, y, z];

  // Its roof, a little below the top of its boards, and its underside.
  for (const [y, up] of [
    [4.25, true],
    [3.08, false],
  ] as const) {
    b.use(up ? 0xa2a2a2 : 0x6a6a6a);

    for (const [p, q, r, t] of [
      [line[0], line[1], n, e],
      [line[1], line[2], w, n],
      [line[2], line[3], s, w],
    ])
      sheet(
        b,
        [p, q, r, t].map((place) => at(place, y)),
        up
      );
  }

  const ring: Place[] = [line[0], e, n, w, s, line[3]];

  for (let i = 1; i < ring.length; i++) {
    const side = new Elevation(b, ring[i - 1], ring[i]);
    b.use(PALE);
    side.block([0, side.length], [3, 4.5], 0.05, -0.05);
    b.use(shade(PALE, 0.7));
    side.face(
      [
        [0, 4.25, -0.05],
        [side.length, 4.25, -0.05],
        [side.length, 4.5, -0.05],
        [0, 4.5, -0.05],
      ],
      [0, 0, -1]
    );

    if (i === 1 || i === ring.length - 1) continue;

    // Two boards on each long side, dark along the foot.
    const on: Span = [side.length * 0.1, side.length * 0.9];
    boardsOn(side, [on], [3.5, 4.35], 0.057, 0xa0a0a0);
    boardsOn(side, [on], [3.18, 3.5], 0.057, 0x4c4c4c);
  }

  flat(north, [0.3, 7.1], {
    edge: [2.78, 3.6],
    reach: 2.2,
    board: DARK,
    roof: 0x7a7a7a,
  });
  flat(west, [4.02, 10.5], {
    edge: [2.95, 3.95],
    reach: 2.72,
    board: DARK,
    roof: 0x7a7a7a,
  });

  // Stays on Constable Street, from under the string to the verandah's edge.
  b.use(0x9a9a9a);

  for (const u of [0.75, 2.35, 3.95, 5.6, 7])
    strut(north, [u, 6.35, 0.05], [u, 3.6, 2.15], 0.022);

  lamps(north, [0.6, 7], 2.88, 1.1, 2.2);
  lamps(north, [8, 11.4], 3.06, 1.4, 1.8);
  lamps(west, [0.4, 10.3], 3.05, 1.35, 2.4);
  b.use(0xa8a8a8);
  posts(north, [7.2], 2.55, constable, 3.05, 0.045);
  posts(west, [3.95], 2.6, footpath, 3.05, 0.045);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const walls = fronts(b, glass);
  shops(walls, glass);
  verandahs(walls);

  return { solid: b.build(), glass: glass.build() };
}

export const riddiford179: Civic = {
  id: "riddiford-179",
  name: "Commercial Building of 1895, 179 Riddiford Street",
  osm: 553203267,
  site: [1748995.1, 5424874.9, 24.1],
  // The verandahs, down to the far end of 183's, and their posts.
  gone: [
    {
      outline: [
        [7.6, -5.75],
        [-4.1, -3.95],
        [-5.55, -1.95],
        [-1.05, 19.6],
        [-4.2, 20.3],
        [-9.3, -2.7],
        [-5.7, -6.9],
        [7.2, -9.4],
      ],
      high: 4.7,
    },
  ],
  create,
};
