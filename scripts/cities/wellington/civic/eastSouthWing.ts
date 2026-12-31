import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { axes } from "./axes";
import {
  CONCRETE,
  DARK,
  FRAME,
  front,
  lamp,
  type Light,
  lightsAt,
  roof,
  WHITE,
} from "./eastParts";
import type { Span } from "./elevation";
import { patch, sheet } from "./officeFronts";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// Pukeahu, Wellington East Girls' College's South Wing: classrooms of the
// 1960s, two floors of steel windows between concrete posts along the drive,
// made deeper on the side to the bank in 1999.
//
// Its fronts are from the council's oblique photos of 2022 and the engineers'
// drawings of 2016 that the ministry gave out: ten bays, with the way in at
// the fourth from the north, the stair's tall window, and the open ground
// floor at the north-east corner. Its roofs, with the gutter between them,
// are from the 2025 aerial photo and the council's lidar.
//
// The scaffolding there in 2025 is left out. Guessed: the doors, and the side
// of the gutter that can't be seen from the ground.

const { at, side, block, deck, outline } = axes(344);

const FOOT = -1;
const DRIVE = -11.6;
const BANK = 5;
const DEEP = 8.6;
const [SOUTH, NORTH] = [-16, 25.2];
/** Where the deeper part starts, and the stair at the south end stops. */

const STEP = 12.4;
const NOTCH = -8;
const STAIR = -12;

const PALE = 0xb4b4b4;
const POST = 0xa2a2a2;
const PANEL = 0x9e9e9e;
const PLINTH = 0x8e8e8e;

const BAY = 4.03;

function drive(b: ModelBuilder, glass: PaneBuilder) {
  const wall = side(b, [NORTH, DRIVE], [SOUTH, DRIVE]);
  const lights: Light[] = [];

  for (let i = 0; i < 10; i++) {
    const u: Span = [i * BAY + 0.32, (i + 1) * BAY - 0.12];
    lights.push({ u, y: [5.95, 7.3], across: 6, up: 2 });

    if (i === 3)
      lights.push(
        { u: [u[0] + 0.9, u[1] - 0.9], y: [0.1, 2.6], across: 3, up: 1 },
        { u, y: [3.6, 4.7], across: 6, up: 1 }
      );
    else lights.push({ u, y: [0.95, 4.7], across: 6, up: 6 });
  }

  front(wall, glass, [0, wall.length], [FOOT, 7.6], PANEL, lights);
  b.use(POST);

  for (let i = 0; i <= 10; i++) {
    const u = Math.min(i * BAY + 0.1, wall.length - 0.18);
    wall.block([u - 0.17, u + 0.17], [FOOT, 7.55], 0.26, 0, "upright");
  }

  b.use(WHITE);
  wall.block([-0.15, wall.length + 0.15], [7.42, 7.86], 0.42, -0.3);
  b.use(POST);
  wall.block([0, wall.length], [4.82, 5.02], 0.12);

  // The way in, under a flat hood.
  const door = 3 * BAY + 2.1;
  b.use(WHITE);
  wall.block([door - 1.7, door + 1.7], [2.85, 3.1], 1.7);
  b.use(DARK);

  for (const u of [door - 1.5, door + 1.5])
    wall.block([u - 0.06, u + 0.06], [FOOT, 2.85], 1.6, 1.48, "upright");

  b.use(CONCRETE);
  wall.block([door - 1.8, door + 1.8], [FOOT, 0.06], 1.8);
  lamp(wall, [door, 2.74], 0.1);
}

/** The bank's side, whose windows are in small sets, each its own shape. */
function bank(b: ModelBuilder, glass: PaneBuilder) {
  // From the stair block to where the ground floor's open.
  const wall = side(b, [NOTCH, BANK], [STEP, BANK]);
  const m = (along: number) => along - 9.6;
  const small = { across: 1, up: 1 };

  front(wall, glass, [0, wall.length], [FOOT, 7.05], PALE, [
    { u: [m(11.3), m(11.9)], y: [5.2, 5.6], ...small },
    { u: [m(12.9), m(14.1)], y: [5.2, 5.6], across: 2, up: 1 },
    { u: [m(15.1), m(15.7)], y: [5.2, 5.6], ...small },
    { u: [m(18.7), m(22.1)], y: [4.6, 5.7], across: 5, up: 2 },
    { u: [m(24.7), m(28.1)], y: [1.35, 6.5], across: 5, up: 8 },
  ]);
  b.use(POST);

  for (const along of [10.2, 14.3, 18.2, 22.4, 29.7])
    wall.block(
      [m(along) - 0.07, m(along) + 0.07],
      [FOOT, 7],
      0.08,
      0,
      "upright"
    );

  b.use(PLINTH);
  wall.block([m(10.2), m(24.2)], [FOOT, 1.3], 0.1);
  b.use(0x7e7e7e);

  for (const along of [11.4, 12.9, 15, 17, 19, 20, 21.4])
    patch(wall, [m(along), m(along) + 0.5], [1.95, 2.1], 0.02);

  // The bay between that and the stair, under a flat roof.
  const bay = side(b, [STAIR, BANK - 0.6], [NOTCH, BANK - 0.6]);
  front(bay, glass, [0, bay.length], [FOOT, 6.4], PALE, [
    { u: [0.5, 3.6], y: [2.6, 5.3], across: 5, up: 4 },
  ]);
  const turn = side(b, [NOTCH, BANK], [NOTCH, -0.5]);
  front(turn, glass, [0, turn.length], [FOOT, 7.7], PALE);

  const flight = side(b, [-17.8, BANK + 0.7], [STAIR, BANK + 0.7]);
  front(flight, glass, [0, flight.length], [FOOT, 7.2], PALE, [
    { u: [1.3, 1.75], y: [6.1, 6.9], across: 1, up: 2 },
    { u: [4, 5.2], y: [-0.1, 2.1], across: 1, up: 1, tone: 0x5a5a5a },
  ]);
  lamp(flight, [4.6, 2.4]);
  const inner = side(b, [STAIR, BANK + 0.7], [STAIR, -2.5]);
  front(inner, glass, [0, inner.length], [FOOT, 7.2], PALE);
  const south = side(b, [-18.6, -2.6], [-17.8, BANK + 0.7]);
  front(south, glass, [0, south.length], [3, 7.8], PALE);
}

/** The corner that's up on posts, with the yard running in under it. */
function corner(b: ModelBuilder, glass: PaneBuilder) {
  const floor = 3.55;
  const wall = side(b, [STEP, DEEP], [NORTH, DEEP]);

  front(wall, glass, [0, wall.length], [floor, 6.5], PALE, [
    { u: [4.7, 8], y: [4.2, 5.9], across: 5, up: 3 },
    { u: [10, 10.45], y: [5.55, 5.95], across: 1, up: 1 },
    { u: [10.75, 11.2], y: [5.55, 5.95], across: 1, up: 1 },
  ]);
  const flank = side(b, [STEP, BANK], [STEP, DEEP]);
  front(flank, glass, [0, flank.length], [floor, 6.6], PALE);
  sheet(
    flank,
    [
      [0, 6.6],
      [flank.length, 6.5],
      [0, 7.1],
    ],
    0
  );

  // What holds it up: walls with ways through them, and one post.
  b.use(PALE);

  for (const span of [
    [0, 1],
    [4.3, 4.8],
    [6, wall.length],
  ] as const)
    wall.block(span, [FOOT, floor], 0, -0.3);

  b.use(0x8a8a8a);
  deck(b, [STEP, NORTH - 6.8], [BANK - 0.4, DEEP], floor + 0.02, false);
  const back = side(b, [STEP, BANK - 0.4], [NORTH - 6.8, BANK - 0.4]);
  front(back, glass, [0, back.length], [FOOT, floor], PANEL, [
    { u: [0.8, 2.6], y: [0, 2.2], across: 2, up: 1, tone: 0x5a5a5a },
    { u: [3.4, 5.4], y: [1.1, 2.6], across: 3, up: 2 },
  ]);
  lamp(back, [1.7, 2.5]);

  const north = side(b, [NORTH, DEEP], [NORTH, -0.5]);

  const lights: Light[] = [
    { u: [0.8, 2.1], y: [4.7, 5.9], across: 2, up: 2 },
    { u: [5, 8.5], y: [4.2, 5.9], across: 5, up: 3 },
  ];

  front(north, glass, [0, north.length], [FOOT, 6.5], PALE, lights);
  sheet(
    north,
    [
      [0, 6.5],
      [north.length, 6.5],
      [north.length, 7.9],
    ],
    0
  );
}

/** Its ends, and the clerestory over the gutter down its middle. */
function ends(b: ModelBuilder, glass: PaneBuilder) {
  // The front half's end is one big plain panel in a pale frame.
  const north = side(b, [NORTH, -2.8], [NORTH, DRIVE]);
  front(north, glass, [0, north.length], [FOOT, 7.65], PANEL, [
    { u: [5.9, 7.4], y: [0, 2.6], across: 2, up: 1, tone: 0x5a5a5a },
  ]);
  b.use(WHITE);

  for (const [u, y] of [
    [
      [0, 0.24],
      [3.4, 7.95],
    ],
    [
      [north.length - 0.24, north.length],
      [FOOT, 7.7],
    ],
    [
      [0.24, north.length - 0.24],
      [3.3, 3.6],
    ],
  ] as const)
    north.block(u, y, 0.1);

  lamp(north, [6.6, 2.85]);

  const south = side(b, [SOUTH, DRIVE], [SOUTH, -2.8]);
  front(south, glass, [0, south.length], [FOOT, 7.7], PALE, [
    { u: [3.2, 4.4], y: [5.6, 6.8], across: 2, up: 2 },
  ]);

  for (const wall of [north, south]) {
    const flip = wall === north;
    b.use(WHITE);
    sheet(
      wall,
      [[0, 7.6], [wall.length, 7.6], flip ? [0, 8.05] : [wall.length, 8.05]],
      0.02
    );
  }

  const high = side(b, [SOUTH, -2.9], [NORTH, -2.9]);
  front(
    high,
    glass,
    [0, high.length],
    [6.4, 8],
    PALE,
    lightsAt(
      Array.from({ length: 10 }, (_, i) => 0.5 + i * BAY),
      3.3,
      [6.95, 7.65],
      { across: 4, up: 1 }
    )
  );

  const low = side(b, [NORTH, -0.5], [NOTCH, -0.5]);
  front(low, glass, [0, low.length], [6.4, 7.85], PALE);
}

function roofs(b: ModelBuilder) {
  const main = { paint: 0x929292, seam: 0x9e9e9e, edge: 0xb0b0b0 };
  const pale = { paint: 0xa8a8a8, seam: 0xb2b2b2, edge: 0xb0b0b0 };

  const slope = (
    [s, n]: Span,
    [low, y]: Span,
    [high, z]: Span,
    paint: typeof main
  ) => {
    const points: Vec[] = [
      at(s, low, y),
      at(n, low, y),
      at(n, high, z),
      at(s, high, z),
    ];

    roof(b, points, paint);
  };

  slope([SOUTH - 0.3, NORTH + 0.2], [DRIVE + 0.3, 7.65], [-2.5, 8.15], main);
  slope([NOTCH - 0.2, STEP], [BANK + 0.4, 7.05], [-0.7, 8], pale);
  slope([STEP, NORTH + 0.2], [DEEP + 0.4, 6.5], [-0.7, 8], pale);
  // The strips of it that let light in.
  b.use(0xbcbcbc);

  const strip = (u: number, wide: number) =>
    b.polygon(at(u, 4, -20), [
      at(u, DEEP + 0.3, 6.56),
      at(u + wide, DEEP + 0.3, 6.56),
      at(u + wide, -0.6, 8.03),
      at(u, -0.6, 8.03),
    ]);

  strip(16.4, 0.8);

  // The stair's falls to the north, on to the flat bit by the gutter.
  roof(
    b,
    [
      at(STAIR + 0.2, BANK + 1, 7.05),
      at(STAIR + 0.2, -2.7, 7.05),
      at(-18.8, -2.7, 7.85),
      at(-18, BANK + 1, 7.85),
    ],
    pale
  );
  b.use(0x9c9c9c);
  deck(b, [STAIR, NOTCH], [-2.9, BANK - 0.4], 6.45);
  b.use(0x747474);
  deck(b, [NOTCH, NORTH], [-2.9, -0.5], 6.5);
  b.use(WHITE);
  block(b, [NORTH - 0.2, NORTH + 0.1], [-2.9, -0.5], [6.3, 7]);
  b.use(FRAME);
  block(b, [-16.9, -16.4], [-1, -0.5], [7.4, 8]);

  // Gutters and pipes down the bank's side.
  const wall = side(b, [NOTCH, BANK], [STEP, BANK]);
  b.use(0xa8a8a8);
  wall.block([-0.2, wall.length], [6.9, 7.03], 0.52, 0.4);

  for (const u of [4.6, 12.7])
    wall.block([u - 0.05, u + 0.05], [FOOT, 6.95], 0.18, 0.08, "upright");
}

export const eastSouthWing: Civic = {
  id: "east-south-wing",
  name: "Wellington East Girls’ College, South Wing",
  osm: 645159025,
  site: [1749446.7, 5426045.6, 50.9],
  instead: "building",
  joined: true,
  gone: [
    {
      outline: outline([
        [-16.7, -12.6],
        [26, -12.6],
        [26, 9.6],
        [11.9, 9.6],
        [11.9, 6.4],
        [-18.3, 6.4],
        [-19.4, -4.4],
        [-16.7, -4.4],
      ]),
      high: 14,
      dark: true,
    },
  ],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    drive(b, glass);
    bank(b, glass);
    corner(b, glass);
    ends(b, glass);
    roofs(b);

    return { solid: b.build(), glass: glass.build() };
  },
};
