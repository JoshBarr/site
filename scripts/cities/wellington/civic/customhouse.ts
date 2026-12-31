import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { sheet } from "./bowenParts";
import { Elevation, type Span } from "./elevation";
import { ends, patch } from "./officeFronts";
import { BentWall, panes, RAIL, rooms, spread } from "./officeGlass";
import type { Place } from "./plan";
import { board, PaneBuilder } from "./shapes";
import type { Civic } from "./types";
import { roll } from "./weathered";

// The Customhouse, 1 Hinemoa Street, by Studio Pacific, 2010: white folded
// bands round four floors of glass, sunshades on posts down its long west
// side, and a prow of dark timber at the south.
//
// The council's block has its shape right, the prow's too, and keeps its roofs
// and walls. The bands, the glass and the shades are set out from the
// council's photos of its four sides, 2022, and the architects' pictures of
// 2010; the prow's boards, windows and canopy from one of those, measured
// against the block. The frames on its roof are in the aerial photo of 2025.
//
// How far the bands stand out, the slats of the shades, which are more and
// thinner in life, and what's lit are guesses. The west side's ground floor
// is only as good as the council's photo of it.

const NORTH: Place = [-4.52, -23.92];
const EAST: Place = [31.76, 4.8];
const SOUTH: Place = [8.82, 34.06];
const WEST: Place = [-8.55, 20.62];

/** The west side bends a little all the way along. */
const BEND: readonly Place[] = [
  NORTH,
  [-6.55, -16.4],
  [-7.13, -12.8],
  [-8.43, -5],
  [-8.83, -1.3],
  [-9.03, 2.7],
  [-9.03, 12.8],
  [-8.54, 18.6],
  WEST,
];

/** The white bands, from the top one down. */
const BANDS: readonly Span[] = [
  [18.1, 19.9],
  [14.5, 16.4],
  [10.8, 12.7],
  [7.1, 9.05],
];

const PANEL = 4.8;
const FOOT = -1.8;
const CANOPY = 3.15;
const TIMBERS = 3.55;
const SILL = 5.35;
const PARAPET = 9.12;

const WHITE = 0xc6c6c6;
const FOLD = 0x6e6e6e;
const BOARDS = [0x464646, 0x4c4c4c, 0x424242];
const FRAME = 0x3c3c3c;
const EDGE = 0xbcbcbc;
const SHADE = 0xbcbcbc;
const LAMP = 0x808080;
const LIT = 0xffffff;

/** Dark upright boards, no two together quite the same. */
function boards(wall: Elevation, [l, r]: Span, [low, high]: Span, v: number) {
  const n = Math.max(1, Math.round((r - l) / 0.7));

  for (let i = 0; i < n; i++) {
    wall.b.use(BOARDS[Math.floor(roll(i * 7 + l * 13 + low * 3) * 2.99)]);
    patch(
      wall,
      [l + ((r - l) * i) / n, l + ((r - l) * (i + 1)) / n],
      [low, high],
      v
    );
  }
}

/**
 * A band of panels, each standing out at its left end and going back to its
 * right, so there's a slanting step from one to the next.
 */
function band(
  wall: Elevation,
  length: number,
  [low, high]: Span,
  lean: number,
  first: number
) {
  const [near, far] = [0.14, 0.52];
  const joints: Span[] = [[-0.1, -0.1]];

  for (let u = first; u < length - 1.6; u += PANEL)
    joints.push([u - lean * 0.95, u + lean * 0.95]);

  joints.push([length + 0.1, length + 0.1]);

  for (let i = 1; i < joints.length; i++) {
    const [[a, c], [d, e]] = [joints[i - 1], joints[i]];

    wall.b.use(WHITE);
    wall.face(
      [
        [a, low, far],
        [d, low, near],
        [e, high, near],
        [c, high, far],
      ],
      [0, 0, 1]
    );

    for (const [p, q, y, side] of [
      [a, d, low, -1],
      [c, e, high, 1],
    ]) {
      wall.b.use(side < 0 ? FOLD : WHITE);
      wall.face(
        [
          [p, y, 0],
          [p, y, far],
          [q, y, near],
          [q, y, 0],
        ],
        [0, side, 0]
      );
    }

    wall.b.use(i === 1 ? WHITE : FOLD);
    wall.face(
      [
        [a, low, 0],
        [a, low, far],
        [c, high, far],
        [c, high, 0],
      ],
      [-1, 0, 0]
    );
  }

  wall.b.use(WHITE);
  ends(wall, [-0.1, length + 0.1], [low, high], near);
}

/** The floors over the base: bands, with ribbons of glass between them. */
function floors(
  wall: Elevation,
  glass: PaneBuilder,
  length: number,
  seed: number,
  first: Span
) {
  BANDS.forEach((span, i) => {
    band(wall, length, span, i % 2 ? -1 : 1, first[i % 2]);

    const low = i < BANDS.length - 1 ? BANDS[i + 1][1] : SILL;
    rooms(wall, [0, length], [low, span[0]], { seed: seed + i });
    panes(wall, glass, [0, length], [low, span[0]], { pane: 1.25 });
  });
}

/** The glass floor set back on top, with its thin white roof. */
function topFloor(b: ModelBuilder, glass: PaneBuilder) {
  const west = new BentWall(b, [
    [-4.02, -22.75],
    [-5.72, -15.8],
    [-6.62, -11.4],
    [-7.22, -7.4],
    [-7.82, -2.8],
    [-8.22, 1.9],
    [-8.22, 11.8],
    [-8.02, 16.3],
    [-7.52, 20.22],
  ]);

  const walls: readonly (readonly [Elevation, number])[] = [
    [new Elevation(b, [25.85, 0.8], [-4.02, -22.75]), 38],
    [new Elevation(b, [3.6, 28.95], [25.85, 0.8]), 35.9],
    [new Elevation(b, [-7.52, 20.22], [3.6, 28.95]), 14.1],
    [west, west.round],
  ];

  walls.forEach(([wall, length], i) => {
    rooms(wall, [0, length], [19.9, 23.4], { seed: 61 + i * 3, wide: 6 });
    panes(wall, glass, [0, length], [19.9, 23.4], { pane: 1.25, rise: 1.75 });
    b.use(WHITE);
    wall.moulding(
      [-0.1, length + 0.1],
      [
        [0, 23.35],
        [0.18, 23.35],
        [0.18, 23.6],
        [-0.9, 23.6],
      ],
      false
    );
  });

  const rail = new Elevation(b, SOUTH, EAST);
  const corner = new Elevation(b, WEST, SOUTH);
  panes(rail, glass, [0, rail.length], [19.9, 20.9], {
    pane: 1.9,
    look: RAIL,
    v: -0.15,
  });
  panes(corner, glass, [15, corner.length], [19.9, 20.9], {
    pane: 1.9,
    look: RAIL,
    v: -0.15,
  });
}

/** Slatted shades that stand square to the west wall, on tall posts. */
function sunshades(b: ModelBuilder, west: BentWall) {
  const posts = 13;

  for (let i = 0; i < posts; i++) {
    const u = 1.2 + (i * (west.round - 2.6)) / (posts - 1);

    b.use(SHADE);
    west.block([u - 0.05, u + 0.05], [4.4, 23.2], 0.98, 0.86, "upright");

    for (let floor = 0; floor < 5; floor++) {
      const top = 22.9 - floor * 3.66;
      // Each floor's turn a little less or more than the last.
      const turn = (i + floor) % 2 ? 0.42 : 0.2;

      const slat = new Elevation(
        b,
        west.place(u - turn, 0.3),
        west.place(u + turn, 1.95)
      );

      const other = new Elevation(
        b,
        west.place(u + turn, 1.95),
        west.place(u - turn, 0.3)
      );

      for (let k = 0; k < 8; k++) {
        const y = top - k * 0.31;

        for (const side of [slat, other])
          patch(side, [0, side.length], [y - 0.16, y], 0.01);
      }

      b.use(SHADE);
      west.block([u - 0.04, u + 0.04], [top - 1.1, top - 1], 0.9, 0, "hung");
    }
  }
}

/** Under the bands, dark timber, and glass where it leans away from it. */
function base(b: ModelBuilder, glass: PaneBuilder, west: BentWall) {
  const north = new Elevation(b, EAST, NORTH);

  rooms(north, [0, north.length], [FOOT, SILL], { seed: 71, lit: 0.2 });
  panes(north, glass, [36, north.length], [FOOT, SILL], { rise: 2.2 });
  panes(north, glass, [0, 5], [FOOT, SILL], { rise: 2.2 });
  b.use(BOARDS[0]);
  north.shape(
    [
      [2.6, FOOT],
      [41, FOOT],
      [37, SILL + 0.05],
      [5, SILL + 0.05],
    ],
    0.14
  );

  // The west side's windows, and the ways in for vans between the posts.
  const { round } = west;

  boards(west, [0, round], [3.7, SILL], 0.06);
  boards(west, [0, round], [FOOT, 0.7], 0.06);
  boards(west, [28.4, 36.6], [0.7, 3.7], 0.06);
  boards(west, [43.6, round], [0.7, 3.7], 0.06);
  rooms(west, [0, 12], [0.7, 3.7], { seed: 75, lit: 0.6 });
  panes(west, glass, [0, 12], [0.7, 3.7], { rise: 1.5 });
  rooms(west, [36.6, 43.6], [0.7, 3.7], { seed: 77 });
  panes(west, glass, [36.6, 43.6], [0.7, 3.7], { rise: 1.5 });
  b.use(FRAME, 0x141414);
  spread(west, [12, 28.4], [FOOT, 3.7], 0.07);
  b.use(EDGE);

  for (const u of [14.2, 21.3, 28.3])
    west.block([u - 0.1, u + 0.1], [FOOT, 3.7], 0.16, 0, "upright");
}

/** Round the prow: down its west side, about its tip, and back to the street. */
const PROW: readonly Place[] = [
  [-7.13, 21.6],
  [-5.84, 29.2],
  [-3.14, 45.1],
  [-2.96, 45.52],
  [-2.5, 45.86],
  [-2, 46.02],
  [-1.62, 45.95],
  [-1.36, 45.74],
  [8.24, 33.54],
];

/** How far along it the tip ends, from its left. */
const TIP = 26.1;

function prow(b: ModelBuilder, glass: PaneBuilder) {
  const wall = new BentWall(b, PROW);
  const corner = wall.round;

  // Windows down both sides of it, which go on along the street to the end.
  const windows: readonly Span[] = [
    [1.9, 18.7],
    [TIP + 0.5, corner],
  ];

  for (const [i, span] of windows.entries()) {
    rooms(wall, span, [SILL, 7.1], { seed: 81 + i, lit: 0.45, v: 0.04 });
    panes(wall, glass, span, [SILL, 7.1], { pane: 1.25, v: 0.07 });
  }

  const street = new Elevation(b, SOUTH, EAST);
  boards(street, [0, street.length], [TIMBERS, SILL], 0.06);

  boards(wall, [0, corner], [7.1, PARAPET], 0.06);
  boards(wall, [0, corner], [TIMBERS, SILL], 0.06);
  boards(wall, [0, 1.9], [SILL, 7.1], 0.06);
  boards(wall, [18.7, TIP + 0.5], [SILL, 7.1], 0.06);

  // The parapets stand higher where there are seats behind them.
  for (const span of [
    [17, 22.5],
    [TIP + 0.5, TIP + 4.4],
  ] as const) {
    boards(wall, span, [PARAPET, 10], 0.06);
    b.use(BOARDS[0]);
    wall.moulding(
      span,
      [
        [0.06, 10],
        [-0.12, 10],
        [-0.12, PARAPET],
      ],
      false
    );
  }

  // White frames for shade on its roof, two on the parapets and one by the
  // wall.
  b.use(WHITE);

  for (const [[x, z], [dx, dz], bars, deep] of [
    [[-4.3, 38], [0.167, 0.986], 5, 1.8],
    [[-0.8, 44.6], [0.618, -0.786], 4, -1.8],
    [[0.75, 27.9], [0.79, 0.613], 3, -2.6],
  ] as const) {
    const wide = bars === 5 ? 1.3 : bars === 4 ? 1.35 : 2;
    const reach: Place = [dz * deep, -dx * deep];

    for (let i = 0; i < bars; i++) {
      const p: Place = [x + dx * wide * i, z + dz * wide * i];
      board(b, p, [p[0] + reach[0], p[1] + reach[1]], [9.85, 10], 0.12);
    }

    for (const k of [0, 1]) {
      const p: Place = [x + reach[0] * k, z + reach[1] * k];
      const run = wide * (bars - 1);
      board(b, p, [p[0] + dx * run, p[1] + dz * run], [9.85, 10], 0.12);
    }
  }

  canopy(b);
  foot(b, glass);
}

/** Out over the pavement, pale-edged, with lamps in it. */
function canopy(b: ModelBuilder) {
  const edge: readonly Place[] = [
    [-5.84, 29.2],
    [-8.3, 29.6],
    [-5.4, 46.3],
    [-4.6, 47.3],
    [-3.2, 48.1],
    [-2, 48.3],
    [-0.7, 48.1],
    [0.6, 47.3],
    [3.9, 42.8],
    [32.95, 6],
    EAST,
    SOUTH,
    [8.24, 33.54],
  ];

  const rim = new BentWall(b, edge.slice(0, 11));
  const cover = [...edge, ...PROW.slice(2, 8).toReversed()];
  b.use(EDGE);
  spread(rim, [0, rim.round], [CANOPY, TIMBERS], 0);
  sheet(b, cover, TIMBERS, "up");
  b.use(0x8c8c8c, 0x363636);
  sheet(b, cover, CANOPY, "down");

  b.use(LAMP, LIT);

  for (const [x, z] of [
    [-6.7, 32],
    [-5.8, 37],
    [-5, 42],
    [-4, 46],
    [-2, 47.2],
    [0.2, 46],
    [3.4, 41.6],
    [6.6, 37.6],
    [11.8, 31.4],
    [16.9, 25],
    [22, 18.6],
    [27.1, 12.2],
  ])
    sheet(
      b,
      [
        [x - 0.15, z - 0.15],
        [x + 0.15, z - 0.15],
        [x + 0.15, z + 0.15],
        [x - 0.15, z + 0.15],
      ],
      CANOPY - 0.02,
      "down"
    );
}

/** The glass under the canopy, round the prow and on along the street. */
function foot(b: ModelBuilder, glass: PaneBuilder) {
  const wall = new BentWall(b, PROW);
  const { round } = wall;

  rooms(wall, [8, round], [FOOT, CANOPY], { seed: 87, lit: 0.6, tone: 0x3e });
  panes(wall, glass, [8, round], [-1, CANOPY], { pane: 1.15 });
  boards(wall, [0, 7], [FOOT, CANOPY], 0.06);

  // The timber's edge leans, and the glass comes up to it.
  b.use(BOARDS[0]);
  wall.face(
    [
      [7, FOOT, 0.09],
      [8, FOOT, 0.09],
      [9.3, CANOPY, 0.09],
      [7, CANOPY, 0.09],
    ],
    [0, 0, 1]
  );

  const street = new Elevation(b, SOUTH, EAST);
  const long = street.length;
  rooms(street, [0, long], [FOOT, CANOPY], { seed: 91, lit: 0.6 });
  panes(street, glass, [0, long], [-0.8, CANOPY], { pane: 1.25, rise: 2.8 });
  b.use(BOARDS[1]);

  for (const u of [11.8, 24.4])
    street.block([u, u + 1.6], [FOOT, CANOPY], 0.12, 0, "upright");
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const west = new BentWall(b, BEND);
  const north = new Elevation(b, EAST, NORTH);
  const street = new Elevation(b, SOUTH, EAST);
  const south = new Elevation(b, WEST, SOUTH);

  floors(north, glass, north.length, 11, [2.1, 1.4]);
  floors(street, glass, street.length, 21, [2, 1]);
  floors(south, glass, south.length, 31, [3.6, 2.5]);
  floors(west, glass, west.round, 41, [2.4, 3]);
  topFloor(b, glass);
  sunshades(b, west);
  base(b, glass, west);
  prow(b, glass);

  const plant = new Elevation(b, [23.35, 1.25], [-1.25, -18.55]);
  b.use(0x3c3c3c);
  plant.letters("THE CUSTOMHOUSE", [23.6, 23.75, 0.03], 1, {
    flat: true,
    depth: 0.05,
    weight: 0.16,
  });

  return { solid: b.build(), glass: glass.build() };
}

export const customhouse: Civic = {
  id: "customhouse",
  name: "The Customhouse",
  osm: 914050973,
  site: [1749382.8, 5428892.6, 3.2],
  // The canopy, which the survey has lower than it is and in two halves, and
  // a frame on the prow's roof that it took for a box.
  gone: [
    {
      outline: [
        [34, 5.8],
        [31.7, 4.75],
        [8.1, 33.4],
        [-1.9, 45.4],
        [-3.3, 44.9],
        [-5.7, 29.1],
        [-8.6, 29.3],
        [-5.7, 46.6],
        [-4.6, 47.8],
        [-2, 48.7],
        [0.9, 47.6],
      ],
      high: 3.5,
    },
    {
      outline: [
        [-1.2, 29.3],
        [3, 32.6],
        [5, 30.4],
        [0.9, 27],
      ],
      high: 13,
    },
  ],
  create,
};
