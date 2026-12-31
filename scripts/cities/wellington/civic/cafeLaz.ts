import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { barges, boards, type Gable, gableWall, slopeAt } from "./chapelParts";
import { sashes, scroll } from "./cubaParts";
import { Elevation, head, type Opening, type Span } from "./elevation";
import { around, patch } from "./officeFronts";
import type { Place } from "./plan";
import { setBack, sideDoors, sideWindows, signboard } from "./riddifordMiddle";
import { PaneBuilder } from "./shapes";
import {
  bullnose,
  lamps,
  posts,
  returns,
  shade,
  shopRow,
} from "./upperCubaParts";
import type { Civic } from "./types";

// Café Laz, 121 Riddiford Street, on the corner of Emmett Street: a small
// timber shop with round-headed windows, a gable over them, and a curved iron
// verandah it shares with the shop next door.
//
// The council's block is behind it, less that verandah. The front's off
// Alixun's photos of April 2025 on Panoramax, and the side on Emmett Street
// off the council's aerial photos (2022), without the mural painted on it.
//
// Guessed: the window at the front's north end, and the gable, behind a tree
// in every photo, and the plain shop next door, under the same verandah.

const BOARDS = 0xb8b8b8;
const TRIM = 0xc8c8c8;
const EDGES = 0xa2a2a2;
const RED = 0x585858;
const OCHRE = 0x808080;

/** The front, a little out from the council's. */
const START: Place = [-10.35, 0.158];
const END: Place = [-9.263, 5.345];

const EAVES = 7.86;
const EDGE = 2.2;

/** How far the verandah goes past the front, along next door's. */
const PAST = -6.5;

/** How far next door's front is behind this one. */
const NEXT = -0.58;

const GABLE: Gable = {
  middle: 2.6,
  top: 9.36,
  pitch: 0.475,
  reach: 3.24,
  out: 0.2,
};

const ground = (u: number) => -0.36 + u * 0.012;
const box = (u: Span, y: Span): Opening => ({ u, y });

/** The round-headed sashes: one, then a pair. */
const HOLES = [1.05, 3.12, 4].map((u): Opening => ({
  u: around(u, 0.33),
  y: [5.3, 7.22],
  rise: 0.33,
}));

function upstairs(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;
  b.use(BOARDS);
  wall.skin([0, length], [3.7, EAVES], 0, HOLES, -0.17);
  boards(wall, [3.7, 7.4], () => [0.18, length - 0.18], {
    paint: shade(BOARDS, 0.76),
    every: 0.22,
    skip: HOLES.map(({ u, y }) => ({
      u: [u[0] - 0.16, u[1] + 0.16],
      y: [y[0] - 0.24, y[1] + 0.2],
    })),
  });

  for (const [i, hole] of HOLES.entries()) {
    const [l, r] = hole.u;
    const line = head(hole);
    const spring = line[0][1];
    sashes(wall, glass, hole, {
      v: -0.12,
      paint: TRIM,
      meet: 0.52,
      lit: 0.6,
      seed: 30 + i * 4,
    });
    b.use(TRIM);
    wall.band(line, 0.13, 0.1);
    b.use(EDGES);
    wall.band(
      line.map(([u, y]): Span => {
        const middle = (l + r) / 2;
        const k = 1 + 0.13 / ((r - l) / 2);

        return [middle + (u - middle) * k, spring + (y - spring) * k];
      }),
      0.04,
      0.14
    );
    b.use(TRIM);
    wall.block(
      around((l + r) / 2, 0.06),
      [hole.y[1] + 0.02, hole.y[1] + 0.24],
      0.17
    );

    for (const u of [l - 0.065, r + 0.065])
      wall.block(around(u, 0.065), [hole.y[0], spring], 0.08, 0, "upright");
  }

  // Their sills, one for the pair, on small blocks.
  for (const [l, r] of [
    [HOLES[0].u[0], HOLES[0].u[1]],
    [HOLES[1].u[0], HOLES[2].u[1]],
  ]) {
    wall.block([l - 0.2, r + 0.2], [5.18, 5.3], 0.15);
    wall.row([l - 0.12, r + 0.12], [5.02, 5.18], 0.1, r - l, 0.12, 0);
  }

  for (const u of [0.1, length - 0.1])
    wall.block(around(u, 0.1), [3.7, 7.5], 0.05, 0, "upright");
}

/** The cornice across at the eaves, and the gable over it. */
function gable(wall: Elevation) {
  const { b, length } = wall;
  b.use(shade(BOARDS, 0.94));
  gableWall(wall, GABLE, [0, length], EAVES, 0);
  boards(
    wall,
    [EAVES, GABLE.top - 0.2],
    (y) => {
      const half = (GABLE.top - y) / GABLE.pitch - 0.1;

      return [
        Math.max(0, GABLE.middle - half),
        Math.min(length, GABLE.middle + half),
      ];
    },
    { paint: shade(BOARDS, 0.72), every: 0.22 }
  );
  barges(wall, GABLE, { wide: 0.26, paint: TRIM, edge: 0x6c6c6c });

  // A cross piece between them, and a post up to the peak.
  b.use(TRIM);
  wall.block([1.4, 3.8], [8.62, 8.74], 0.16, 0.06);
  wall.block(
    around(GABLE.middle, 0.06),
    [8.3, slopeAt(GABLE, GABLE.middle) - 0.2],
    0.18,
    0.06
  );

  wall.moulding(
    [-0.06, length + 0.06],
    [
      [0, 7.5],
      [0.05, 7.5],
      [0.05, 7.62],
      [0.26, 7.72],
      [0.34, 7.86],
      [0, 7.92],
    ]
  );
  b.use(EDGES);
  wall.row([0.3, length - 0.3], [7.6, 7.72], 0.2, 0.3, 0.1, 0.04);
  b.use(TRIM);

  for (const u of [0.1, length - 0.1])
    scroll(wall, u, [7.02, 7.72], 0.07, 0.26, 0.04);

  // The cornice goes round the corner to the block's own eaves.
  const side = new Elevation(
    b,
    wall.place(length, 0),
    wall.place(length, -0.34)
  );

  side.moulding(
    [0, side.length],
    [
      [0, 7.5],
      [0.05, 7.62],
      [0.26, 7.72],
      [0.34, 7.86],
      [0, 7.92],
    ]
  );
}

function verandah(wall: Elevation) {
  const { b, length } = wall;
  const end = length + 0.25;
  bullnose(wall, [PAST, end], {
    high: 4.42,
    low: 3.34,
    reach: EDGE,
    paint: 0x868686,
    rib: 0x707070,
    gutter: 0xb8b8b8,
  });

  setBack(wall, [PAST, 0], 4.42, NEXT, 0x7c7c7c);

  // Its south end's dark, with the café's board hung under it.
  const turn = new Elevation(b, wall.place(end, EDGE), wall.place(end, 0));
  b.use(0x4a4a4a);
  turn.face(
    [
      [0.04, 3.36, 0.02],
      [EDGE, 3.36, 0.02],
      [EDGE, 4.38, 0.02],
      [EDGE * 0.5, 4.28, 0.02],
      [EDGE * 0.22, 4.06, 0.02],
      [EDGE * 0.06, 3.7, 0.02],
    ],
    [0, 0, 1]
  );
  signboard(turn, [0.12, EDGE - 0.05], [2.4, 3.24], 0.02, RED);

  b.use(0x8a8a8a);
  posts(
    wall,
    [PAST + 0.2, -4.4, -2.2, 0, 2.6, length + 0.1],
    EDGE - 0.1,
    ground,
    3.3,
    0.045
  );
  lamps(wall, [0.3, length - 0.2], 3.24, 1.1, 2.4);
}

/** Next door's shop, under the same verandah: a plain front, as a guess. */
function nextDoor(wall: Elevation, glass: PaneBuilder) {
  const shop = new Elevation(
    wall.b,
    wall.place(PAST + 0.1, NEXT),
    wall.place(-0.02, NEXT)
  );

  shopRow(
    shop,
    glass,
    [
      { u: [0.4, 2.5], across: 2 },
      { u: [2.75, 3.75], door: true, across: 1, over: 1 },
      { u: [4, 6], across: 2 },
    ],
    {
      foot: ground,
      top: 2.85,
      up: 3.7,
      line: 2.3,
      tone: 0x626262,
      frame: 0x9c9c9c,
      riser: 0.6,
      glow: 0x80,
      seed: 119,
    }
  );
}

/** The side on Emmett Street, its windows on the council's wall. */
function side(b: ModelBuilder, glass: PaneBuilder) {
  const wall = new Elevation(b, [-9, 5.35], [11, 1.13]);
  sideWindows(
    wall,
    glass,
    [
      box([4.8, 5.6], [5.1, 7.1]),
      box([6.6, 7.5], [5.1, 7.1]),
      box([8.1, 9], [5.1, 7.1]),
      box([10.95, 12.2], [5.3, 6.7]),
      box([14.1, 15.5], [5.3, 6.7]),
      box([17.6, 18.5], [5.1, 7.1]),
      box([14.65, 15.55], [1.6, 3.9]),
    ],
    { paint: TRIM, sill: TRIM, lit: 0.45 }
  );
  sideWindows(wall, glass, [box([11, 12.2], [1.3, 3.8])], {
    paint: 0xa0a0a0,
    sill: 0xa0a0a0,
    meet: 0.7,
    lit: 0,
  });
  sideDoors(wall, [box([8, 8.8], [-0.1, 2.9])], [0x9a9a9a, 0x5a5a5a]);

  // The café's dark foot, with four framed panels on it.
  b.use(0x484848);
  patch(wall, [0.02, 6.4], [-0.6, 3.02], 0.02);
  b.use(0x6a6a6a);
  wall.block([0.02, 6.4], [3.02, 3.1], 0.06);

  for (const [i, u] of [1.25, 2.6, 3.95, 5.3].entries()) {
    b.use(0xa8a8a8);
    wall.surround(box(around(u, 0.46), [1, 2.4]), 0.06, 0.07);
    b.use(i ? 0x606060 : 0x9a9a9a);
    patch(wall, around(u, 0.46), [1, 2.4], 0.035);
  }
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const wall = new Elevation(b, START, END);
  const { length } = wall;
  upstairs(wall, glass);
  gable(wall);
  returns(wall, BOARDS, [-0.7, EAVES]);

  shopRow(
    wall,
    glass,
    [
      { u: [0.35, 1.3], door: true, across: 1, over: 1 },
      { u: [1.6, 2.6], show: "tables" },
      { u: [3.35, 4.75], show: "tables" },
    ],
    {
      foot: ground,
      top: 2.45,
      up: 3.7,
      line: 2.1,
      tone: OCHRE,
      frame: 0xb0b0b0,
      riser: 0.95,
      glow: 0x88,
      seed: 121,
    }
  );
  // The menu, and a board over the windows.
  b.use(0xbcbcbc);
  wall.block([2.74, 3.2], [0.95, 2.2], 0.03);
  b.use(0x6a6a6a);
  wall.row([2.8, 3.14], [1.1, 2.05], 0.034, 0.12, 0.05);
  b.use(RED);
  wall.block([0.3, length - 0.25], [2.55, 2.95], 0.05);

  // An air conditioner by the corner.
  b.use(0x9a9a9a);
  wall.block([4.5, 5.28], [4.58, 5.16], 0.42, 0.04);
  b.use(0x5a5a5a);
  wall.disc(4.82, 4.87, 0.22, 0.426, { sides: 12 });

  verandah(wall);
  nextDoor(wall, glass);
  side(b, glass);

  return { solid: b.build(), glass: glass.build() };
}

export const cafeLaz: Civic = {
  id: "cafe-laz",
  name: "Café Laz, 121 Riddiford Street",
  osm: 971105642,
  site: [1748950.4, 5425111.2, 20],
  // The verandah, with next door's: the council has the two as one.
  gone: [
    {
      outline: [
        [-14.3, -6],
        [-11.4, -6.6],
        [-8.6, -0.8],
        [-8.6, 4.9],
        [-7.6, 4.9],
        [-7.5, 5.8],
        [-11.8, 6.6],
      ],
      high: 3.95,
    },
  ],
  create,
};
