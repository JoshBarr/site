import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { sashes } from "./cubaParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { footway } from "./ghuzneeParts";
import { around, bar, ends, patch } from "./officeFronts";
import type { Place } from "./plan";
import { sideDoors, sideWindows, signboard } from "./riddifordMiddle";
import { flat, upstand } from "./riddifordRow";
import { PaneBuilder } from "./shapes";
import { lamps, shade, shopRow } from "./upperCubaParts";
import type { Civic } from "./types";

// 145 to 149 Riddiford Street: a plain modern block of offices over shops, on
// the corner of Green Street. Its windows are few, and those on the front are
// in deep steel frames, round one tall recess of glass.
//
// The council's block is behind it, less the canopy. The front's off Alixun's
// photos of April 2025 on Panoramax, and the other three sides off the
// council's aerial photos (2022).
//
// Guessed: how the glass under the canopy is split up, and the panes of the
// back windows. The companies' boards at the front's corners are left plain.

const WALL = 0xb6b6b6;
const JOINT = 0x9c9c9c;
const STEEL = 0x5a5a5a;
const DARK = 0x424242;

/** The front, a little out from the council's. */
const START: Place = [-9.29, -1.84];
const END: Place = [-6.79, 9.96];

const TOP = 10.26;
const EDGE = 2.2;

const ground = (u: number) => -0.72 + u * 0.012;
const box = (u: Span, y: Span): Opening => ({ u, y });

const LONG = box([3.5, 8.65], [7.5, 9.1]);
const TALL = box([3.6, 8.6], [3.95, 6.15]);

const SMALL = [box([1.05, 2.3], [4.65, 6.2]), box([9.9, 11.15], [4.65, 6.2])];

/** A steel frame that stands out round a window. */
function framed(wall: Elevation, hole: Opening, wide: number, v: number) {
  wall.b.use(STEEL);
  wall.surround(hole, wide, v, -0.05);
  wall.block(
    [hole.u[0] - wide, hole.u[1] + wide],
    [hole.y[0] - wide, hole.y[0]],
    v,
    -0.05
  );
}

function front(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;
  b.use(WALL);
  wall.skin([0, length], [3.6, TOP], 0, [LONG, TALL, ...SMALL], -0.2);
  ends(wall, [0, length], [-1.1, TOP], 0, -0.34);

  // Joints between its sheets.
  b.use(JOINT);

  for (const y of [7.02, 9.42])
    patch(wall, [0, length], around(y, 0.015), 0.006);

  for (const u of [2.95, 9.25]) {
    patch(wall, around(u, 0.015), [3.8, 4.3], 0.006);
    patch(wall, around(u, 0.015), [6.4, TOP], 0.006);
  }

  // The capping.
  b.use(STEEL);
  upstand(wall, [-0.04, length + 0.04], [TOP - 0.06, TOP + 0.1], 0.06, -0.4);

  framed(wall, LONG, 0.17, 0.17);
  sashes(wall, glass, LONG, {
    v: -0.08,
    paint: 0x4c4c4c,
    meet: 0,
    across: 5,
    lit: 1,
    glow: 0x70,
    frame: 0.06,
  });
  bar(wall, [LONG.u[0] + 1.03, LONG.u[1]], around(8.72, 0.02), -0.04, -0.08);

  for (const [i, hole] of SMALL.entries()) {
    framed(wall, hole, 0.14, 0.13);
    sashes(wall, glass, hole, {
      v: -0.08,
      paint: 0x4c4c4c,
      meet: 0.3,
      lit: i ? 1 : 0,
      seed: 5 + i,
    });
  }

  // The tall recess, dark, with slim mullions.
  sashes(wall, glass, TALL, {
    v: -0.15,
    paint: 0x3e3e3e,
    meet: 0.42,
    across: 4,
    lit: 1,
    glow: 0x58,
    frame: 0.07,
  });
  b.use(STEEL);
  wall.block([TALL.u[0], TALL.u[1]], [TALL.y[0] - 0.08, TALL.y[0]], 0.05);

  // A board at each end, and a bracket for one that's gone.
  b.use(DARK);
  wall.block([0.02, 1.95], [8.75, 9.95], 0.06);
  wall.block([length - 1.05, length - 0.02], [8.1, 9.7], 0.06);
  b.use(0x8a8a8a);

  for (const y of [7.35, 8.5])
    wall.block(around(10.35, 0.03), around(y, 0.03), 0.42);
  wall.block(around(10.35, 0.05), [7.1, 8.8], 0.46, 0.4, "all");
}

function street(wall: Elevation, glass: PaneBuilder) {
  const { length } = wall;
  shopRow(
    wall,
    glass,
    [
      { u: [0.5, 1.5], door: true, across: 1, over: 1 },
      { u: [2.2, 5.2], across: 3, over: 3, show: "tables" },
      { u: [5.4, 6.8], door: true, across: 2, over: 2 },
      { u: [7.4, 9], across: 2, over: 2 },
      { u: [9.6, length - 0.5], across: 2, over: 2 },
    ],
    {
      foot: ground,
      top: 3.2,
      up: 3.62,
      line: 2.3,
      tone: shade(WALL, 0.86),
      frame: 0x464646,
      riser: 0.2,
      glow: 0x90,
      seed: 149,
    }
  );
  flat(wall, [-1.05, length], {
    edge: [3.42, 3.84],
    reach: EDGE,
    board: 0x6c6c6c,
    roof: 0x787878,
  });
  signboard(wall, [-1.05, length], [3.78, 3.88], EDGE + 0.1, 0x9a9a9a, 0.12);
  lamps(wall, [0.4, length - 0.4], 3.54, 1.1, 2);
}

/** Windows one above another, at the same places on each floor. */
const rows = (us: readonly Span[], ys: readonly Span[]) =>
  ys.flatMap((y) => us.map((u) => box(u, y)));

/** The other three sides: plain windows on the council's own walls. */
function sides(b: ModelBuilder, glass: PaneBuilder) {
  const north = new Elevation(b, [17.6, -7.53], [-9, -1.86]);
  const south = new Elevation(b, [-6.5, 10.03], [20.2, 4.33]);
  const east = new Elevation(b, [20.23, 4.3], [17.33, -9.3]);

  const steel = { paint: STEEL, sill: STEEL, meet: 0.32, lit: 0.6 };

  const pairs: Span[] = [
    [10.7, 12],
    [15.2, 16.5],
  ];

  sideWindows(
    north,
    glass,
    [
      ...rows(
        [[1.7, 3], ...pairs, [24.3, 25.6]],
        [
          [7.35, 8.8],
          [4.45, 5.9],
        ]
      ),
      ...rows(pairs, [[1.5, 3.05]]),
    ],
    steel
  );
  sideWindows(
    north,
    glass,
    rows(
      [
        [5.2, 5.95],
        [21.05, 21.8],
      ],
      [
        [6.5, 7.5],
        [3.7, 4.7],
      ]
    ),
    { ...steel, meet: 0 }
  );
  sideWindows(north, glass, [box([23.6, 26.3], [0.2, 2.9])], {
    ...steel,
    across: 2,
    meet: 0.72,
    lit: 1,
  });
  sideWindows(
    south,
    glass,
    rows(
      [
        [5.1, 6.3],
        [9.8, 11],
        [14.4, 15.9],
        [18.9, 20.1],
        [23.3, 24.6],
      ],
      [[7.5, 8.9]]
    ),
    steel
  );
  sideWindows(
    east,
    glass,
    [
      box([2.55, 3.75], [7.5, 8.7]),
      box([8.7, 9.95], [7.5, 8.7]),
      box([2.85, 4.05], [1.8, 2.8]),
    ],
    steel
  );
  sideDoors(north, [box([21.2, 22.4], [0.1, 2.6])], [STEEL, 0x707070]);
  sideDoors(south, [box([15.2, 16.1], [0.9, 2.9])], [STEEL, 0x707070]);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const wall = new Elevation(b, START, END);
  front(wall, glass);
  street(wall, glass);
  sides(b, glass);

  return { solid: b.build(), glass: glass.build() };
}

export const riddiford149: Civic = {
  id: "riddiford-149",
  name: "Offices, 145 to 149 Riddiford Street",
  osm: 561923548,
  site: [1748965.4, 5425032.9, 21.2],
  // Its canopy.
  gone: [
    {
      outline: footway(
        [
          [-9.25, -3.4],
          [-6.4, 10.3],
        ],
        3.2
      ),
      high: 4,
    },
  ],
  create,
};
