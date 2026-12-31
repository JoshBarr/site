import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { axes } from "./axes";
import {
  CREAM,
  DARK,
  flue,
  FRAME,
  front,
  GREY,
  type Light,
  lightsAt,
  ribs,
  roof,
  WHITE,
} from "./eastParts";
import type { Elevation, Span } from "./elevation";
import { ends, patch, sheet } from "./officeFronts";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// Ahumairangi, Wellington East Girls' College's East Wing: classrooms of 1956
// with deep fins between their bays, clad again and fitted out by Naylor Love
// in 2023. Its covered bridge to the science block goes with it.
//
// The yard's side is from the builder's photos of it finished: its fins, its
// blades and ledges, the panes in each bay and the braces down one of them.
// Its heights and its roofs are from the council's lidar and aerial photo of
// 2025, as the council's 3D model has it inside its scaffolding.
//
// Guessed: the windows on the bank's side under the clerestory, those of the
// low end by the road, and how the bridge is held up.

const { at, side, block, outline } = axes(68);

/** The ends of its tall part, and of the lower one past that. */
const WEST = -29;
const STEP = 4.7;
const EAST = 19.7;

/** The yard's side, out to the ends of the fins, and where its glass is. */
const YARD = -7.9;
const GLASS = -6.55;
const BANK = 5;

const FOOT = -1.4;
const FIRST = 4.2;
const SECOND = 8.4;
const EAVE = 12.4;
const RIDGE = 14.4;

/** Where the fins are, and which bay's braced. */
const FINS = [EAST, 13.1, STEP, -3.8, -12.2, -20.6, WEST];
const BRACED = 4;

const m = (u: number) => EAST - u;

function yard(b: ModelBuilder, glass: PaneBuilder) {
  const outer = side(b, [EAST, YARD], [WEST, YARD]);
  const inner = side(b, [EAST, GLASS], [WEST, GLASS]);
  const deep = GLASS - YARD;

  FINS.slice(1).forEach((west, i) => {
    const bay: Span = [m(FINS[i]) + 0.12, m(west) - 0.12];
    const wide = bay[1] - bay[0];
    const short = wide < 5;

    for (const [foot, head] of [
      [FOOT, FIRST],
      [FIRST, SECOND],
    ]) {
      const sill = head - 2.75;

      const two = (y: Span): Light[] =>
        short
          ? [{ u: [bay[0] + 0.1, bay[1] - 0.1], y, across: 4, up: 2 }]
          : [
              { u: [bay[0] + 0.1, bay[0] + 3.6], y, across: 4, up: 2 },
              {
                u: [bay[0] + 4.1, bay[1] - 0.1],
                y,
                across: wide < 7 ? 3 : 4,
                up: 2,
              },
            ];

      front(
        inner,
        glass,
        bay,
        [foot, head],
        GREY,
        two([sill, head - 0.65]).map((light) => ({ ...light, tone: 0x5a5a5a }))
      );
      ribs(inner, bay, [foot + 0.1, sill - 0.1], 0x505050, { every: 0.3 });

      // The blades that keep the sun off, out at the ends of the fins.
      b.use(WHITE);

      for (const down of [0.5, 0.86, 1.22])
        outer.block(bay, [head - down, head - down + 0.17], 0, -0.3);
    }

    if (west < STEP) {
      const top: Span = [SECOND, EAVE];
      const y: Span = [SECOND + 0.55, EAVE - 0.35];
      front(inner, glass, bay, top, WHITE, [
        { u: [bay[0] + 0.3, bay[0] + 3.3], y, across: 3, up: 4 },
        { u: [bay[0] + 3.7, bay[1] - 0.3], y, across: 4, up: 4 },
      ]);
      b.use(DARK);
      inner.block([bay[0] + 3.35, bay[0] + 3.65], [SECOND + 0.4, EAVE], 0.05);
      b.use(WHITE);

      for (const down of [0.72, 1.06])
        outer.block(bay, [EAVE - down, EAVE - down + 0.17], 0, -0.3);
    }
  });

  // The fins, up to the lower roof or the higher one.
  FINS.forEach((u, i) => {
    const high = u > STEP ? SECOND : EAVE;
    b.use(WHITE);
    outer.block([m(u) - 0.12, m(u) + 0.12], [FOOT, high], 0, -deep, "upright");

    if (i !== BRACED && i !== BRACED + 1) return;

    b.use(GREY);
    outer.block([m(u) - 0.17, m(u) + 0.17], [FOOT, EAVE], 0.3, 0);
  });

  braces(b);

  // The ledges between storeys: a grey edge, and flat tops you see into.
  for (const [y, span] of [
    [FIRST, [-0.1, m(WEST) + 0.1]],
    [SECOND, [-0.1, m(WEST) + 0.1]],
  ] as const) {
    b.use(GREY);
    outer.block(span, [y - 0.14, y + 0.12], 0.18, -deep);
    b.use(0x8c8c8c);
    outer.block(span, [y + 0.12, y + 0.15], 0.1, -deep);
  }

  const pipe = [m(STEP) - 0.02, m(-12.2) + 0.32, m(WEST) - 0.1];
  b.use(FRAME);

  for (const u of pipe)
    outer.block([u - 0.06, u + 0.06], [FOOT, EAVE - 0.1], 0.13, 0, "upright");
}

/** Steel up the front of one bay: a pair of legs to each storey. */
function braces(b: ModelBuilder) {
  const outer = side(b, [EAST, YARD], [WEST, YARD]);
  const [l, r] = [m(FINS[BRACED]), m(FINS[BRACED + 1])];
  const middle = (l + r) / 2;
  b.use(GREY);

  for (const [foot, head] of [
    [FOOT + 0.7, FIRST - 0.1],
    [FIRST + 0.15, SECOND - 0.1],
    [SECOND + 0.15, EAVE - 0.1],
  ])
    for (const [end, way] of [
      [l + 0.2, 1],
      [r - 0.2, -1],
    ])
      outer.shape(
        [
          [end, foot],
          [end + 0.3 * way, foot],
          [middle + 0.12 * way, head],
          [middle - 0.12 * way, head],
        ],
        0.28,
        0.08
      );

  for (const y of [FIRST, SECOND])
    outer.block([l, r], [y - 0.2, y + 0.16], 0.3);
}

/** The bank's side: a lean-to under a row of high windows. */
function bank(b: ModelBuilder, glass: PaneBuilder) {
  const wall = side(b, [WEST + 1, BANK], [STEP, BANK]);

  front(
    wall,
    glass,
    [0, wall.length],
    [FOOT, 11.9],
    WHITE,
    [
      ...lightsAt([1.2, 5.4, 9.6, 13.8, 26], 3.2, [9.3, 11], {
        across: 4,
        up: 2,
      }),
      ...lightsAt([5.4, 9.6, 13.8, 26.6], 2.4, [5.3, 6.9], {
        across: 3,
        up: 2,
      }),
    ],
    GREY
  );
  ribs(wall, [0, wall.length], [FOOT, 11.85], 0xb2b2b2, { every: 0.9 });

  const high = side(b, [WEST, 1.2], [STEP, 1.2]);

  front(
    high,
    glass,
    [0, high.length],
    [12.3, RIDGE - 0.1],
    GREY,
    (
      [
        [4.3, 7.4],
        [8.1, 11.3],
        [16.1, 19],
        [20, 23.5],
        [28, 31.4],
        [32, 33.5],
      ] as const
    ).map((u) => ({
      u,
      y: [13.45, 14.15],
      across: Math.round((u[1] - u[0]) / 0.85),
      up: 1,
    }))
  );
}

/** Its two ends, which are plain. */
function gables(b: ModelBuilder, glass: PaneBuilder) {
  const west = side(b, [WEST, YARD], [WEST, 1.2]);
  const slope = (v: number) => EAVE + ((v - YARD) / (1.2 - YARD)) * 1.95;

  front(west, glass, [0, west.length], [FOOT, EAVE], WHITE, [
    { u: [4.6, 5.6], y: [9.3, 11.4], across: 1, up: 3 },
    { u: [4.6, 5.6], y: [5.1, 7.2], across: 1, up: 3 },
  ]);
  sheet(
    west,
    [
      [0, EAVE],
      [west.length, EAVE],
      [west.length, slope(1.2)],
    ],
    0
  );
  ribs(west, [0, west.length], [FOOT, EAVE], 0xb2b2b2, { every: 0.6 });

  const lean = side(b, [WEST + 1, 1.2], [WEST + 1, BANK]);
  b.use(WHITE);
  sheet(
    lean,
    [
      [0, FOOT],
      [lean.length, FOOT],
      [lean.length, 11.9],
      [0, 12.5],
    ],
    0
  );

  // The end that stands over the lower roof.
  const east = side(b, [STEP, BANK], [STEP, YARD]);
  b.use(WHITE);
  sheet(
    east,
    [
      [0, 0],
      [BANK - 1.2, 0],
      [BANK - 1.2, 12.5],
      [0, 11.9],
    ],
    0
  );
  sheet(
    east,
    [
      [BANK - 1.2, 6],
      [east.length, 6],
      [east.length, EAVE],
      [BANK - 1.2, slope(1.2)],
    ],
    0
  );
  ribs(east, [BANK - 1, east.length], [8.6, EAVE], 0xb0b0b0, { every: 0.35 });
  ribs(east, [0.1, BANK - 1.3], [7.2, 11.8], 0xb0b0b0, { every: 0.35 });
  ladder(east, BANK + 1.5, [8.9, 14.9]);

  // The big pipe that comes out of it and bends down through the roof.
  b.use(0x7c7c7c);
  b.sides = 6;
  const pipe = [at(STEP, -3.4, 11.6), at(5.6, -3.4, 11.6), at(5.9, -3.4, 9.2)];
  b.cylinder(pipe[0], pipe[1], 0.2);
  b.cylinder(pipe[1], pipe[2], 0.2);
  b.sides = 8;
}

/** A ladder up from the lower roof, with its rails on past the higher one. */
function ladder(wall: Elevation, s: number, [foot, head]: Span) {
  wall.b.use(0x9c9c9c);

  for (const u of [s - 0.25, s + 0.25])
    wall.block([u - 0.03, u + 0.03], [foot, head], 0.42, 0.36, "upright");

  for (let y = foot + 0.4; y < head - 0.9; y += 0.6)
    wall.block([s - 0.25, s + 0.25], [y - 0.02, y + 0.02], 0.41, 0.37);
}

/** The part with two storeys, and the low end by the road. */
function low(b: ModelBuilder, glass: PaneBuilder) {
  // The dark box that hides what's on the lower roof.
  const box = side(b, [EAST, -6.9], [STEP + 1.8, -6.9]);
  b.use(DARK);
  box.block([0, box.length], [SECOND, 9.25], 0, -0.25);
  ribs(box, [0, box.length], [SECOND + 0.2, 9.2], 0x565656, { every: 0.5 });

  const back = side(b, [STEP, 3.3], [EAST, 3.3]);

  front(
    back,
    glass,
    [0, back.length],
    [FOOT, 6.8],
    WHITE,
    lightsAt([1.4, 5.8, 10.6], 2.6, [3.9, 5.6], { across: 3, up: 2 }),
    GREY
  );
  const step = side(b, [STEP, 1.2], [EAST, 1.2]);
  front(
    step,
    glass,
    [0, step.length],
    [6.6, 8.55],
    GREY,
    lightsAt([1.4, 5.8, 10.6], 2.6, [7.2, 8.1], { across: 3, up: 1 })
  );

  const [near, far] = [EAST, 25];
  const north = side(b, [far, -8], [near, -8]);
  front(north, glass, [0, north.length], [FOOT, 8.5], WHITE, [
    { u: [0.5, 2.3], y: [5.2, 7], across: 2, up: 2, tone: 0x5a5a5a },
    { u: [2.9, 4.7], y: [5.2, 7], across: 2, up: 2, tone: 0x5a5a5a },
    { u: [2.9, 4.7], y: [0.9, 3], across: 2, up: 2, tone: 0x5a5a5a },
  ]);
  sheet(
    north,
    [
      [0, 8.5],
      [north.length, 8.5],
      [north.length, 9.7],
      [0, 8.7],
    ],
    0
  );
  ribs(north, [0, north.length], [FOOT, 8.6], 0xb2b2b2, { every: 0.6 });

  const road = side(b, [far, 3.5], [far, -8]);
  front(road, glass, [0, road.length], [FOOT, 8.6], WHITE, [
    { u: [8.6, 10.4], y: [5.4, 7.1], across: 2, up: 2, tone: 0x5a5a5a },
    { u: [2, 3.8], y: [6.4, 7.6], across: 2, up: 1, tone: 0x5a5a5a },
  ]);
  ribs(road, [0, road.length], [FOOT, 8.6], 0xb2b2b2, { every: 0.6 });

  const south = side(b, [near, 3.5], [far, 3.5]);
  front(south, glass, [0, south.length], [FOOT, 8.7], WHITE, [
    { u: [0.6, 1.7], y: [1, 3.2], across: 2, up: 2 },
    { u: [2.5, 4.7], y: [5.2, 6.9], across: 3, up: 2 },
  ]);
  const over = side(b, [near, 1.2], [near, 3.5]);
  ends(over, [0, 0], [6.6, 8.7], 0);
  b.use(WHITE);
  const inside = side(b, [near, YARD], [near, 3.5]);
  patch(inside, [0, inside.length], [6.4, 8.7], 0);

  // A little annex on the bank, under a white roof.
  const annex: Span = [25, 29.6];
  b.use(CREAM);
  block(b, annex, [-2, 5.6], [FOOT, 5.3]);
  const side1 = side(b, [annex[1], 5.6], [annex[1], -2]);
  front(side1, glass, [0, side1.length], [3, 5.2], CREAM, [
    { u: [1.4, 3.2], y: [3.7, 4.8], across: 2, up: 1 },
    { u: [4.8, 5.8], y: [3.2, 5], across: 1, up: 1 },
  ]);
}

function roofs(b: ModelBuilder) {
  const corners = ([u0, u1]: Span, [v0, y0]: Span, [v1, y1]: Span): Vec[] => [
    at(u0, v0, y0),
    at(u1, v0, y0),
    at(u1, v1, y1),
    at(u0, v1, y1),
  ];

  const pale = { paint: 0x929292, seam: 0x9a9a9a };
  const dark = { paint: 0x585858, seam: 0x606060 };

  roof(b, corners([WEST - 0.35, STEP + 0.3], [YARD - 0.5, EAVE], [1.5, 14.5]), {
    ...pale,
    thick: 0.32,
  });
  roof(
    b,
    corners([WEST + 0.8, STEP + 0.2], [BANK + 0.35, 11.95], [1.2, 12.6]),
    pale
  );
  roof(b, corners([STEP, EAST], [YARD, 9.3], [1.5, 8.65]), dark);
  roof(b, corners([STEP, EAST], [3.6, 6.85], [1.2, 7.1]), dark);
  roof(
    b,
    [
      at(25.3, -8.3, 8.65),
      at(25.3, 3.8, 8.65),
      at(19.5, 3.8, 9.75),
      at(19.5, -8.3, 9.75),
    ],
    pale
  );
  roof(
    b,
    [
      at(29.9, -2.3, 5.35),
      at(29.9, 5.9, 5.35),
      at(25, 5.9, 6.2),
      at(25, -2.3, 6.2),
    ],
    {
      paint: 0xb0b0b0,
      seam: 0xbababa,
      edge: 0xa0a0a0,
    }
  );

  for (const [u, v, high] of [
    [-24.5, -2.5, 1],
    [-16.4, -2.2, 1.3],
    [-7.5, -3, 1],
    [0.9, -2.4, 2.4],
  ])
    flue(b, at(u, v, 13.3), high);

  flue(b, at(12, -4.6, 9), 1.6);
}

/** The covered bridge over the bank to the science block's floor. */
function bridge(b: ModelBuilder) {
  const [l, r] = [-6.9, -4];
  const [near, far] = [BANK, 18.6];
  const floor = (v: number) => 8.4 + ((v - near) / (far - near)) * 1.1;
  const over = (v: number) => floor(v) + 3;
  const paint = 0xa8a8a8;

  const section = (v: number, low: number, high: number): Vec[] => [
    at(l, v, low),
    at(r, v, low),
    at(r, v, high),
    at(l, v, high),
  ];

  b.use(0x747474);
  b.loft([near, far].map((v) => section(v, floor(v) - 0.35, floor(v))));
  b.use(paint);

  for (const [from, to] of [
    [
      [r, far],
      [r, near],
    ],
    [
      [l, near],
      [l, far],
    ],
  ] as const) {
    const wall = side(b, from, to);
    const up = to[1] > from[1];
    const v = (along: number) => (up ? near + along : far - along);
    b.use(paint);
    sheet(
      wall,
      [
        [0, floor(v(0))],
        [wall.length, floor(v(wall.length))],
        [wall.length, over(v(wall.length))],
        [0, over(v(0))],
      ],
      0
    );

    // Its windows lean with the floor, narrower at the top.
    b.use(0x343434, 0x181818);

    for (let i = 0; i < 5; i++) {
      const s = 0.7 + i * 2.6;

      sheet(
        wall,
        [
          [s, floor(v(s)) + 1.05],
          [s + 1.9, floor(v(s + 1.9)) + 1.05],
          [s + (i % 2 ? 1.9 : 1.45), floor(v(s + 1.7)) + 2.4],
          [s + (i % 2 ? 0.45 : 0), floor(v(s + 0.2)) + 2.4],
        ],
        0.02
      );
    }
  }

  roof(
    b,
    [
      at(l - 0.25, near, over(near) + 0.15),
      at(l - 0.25, far, over(far) + 0.15),
      at(r + 0.25, far, over(far) + 0.15),
      at(r + 0.25, near, over(near) + 0.15),
    ],
    { paint: 0x828282, seam: 0x8a8a8a }
  );
  b.use(GREY);

  for (const v of [9.4, 14])
    for (const u of [l + 0.4, r - 0.4])
      block(b, [u - 0.12, u + 0.12], [v - 0.12, v + 0.12], [1, floor(v) - 0.3]);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  yard(b, glass);
  bank(b, glass);
  gables(b, glass);
  low(b, glass);
  roofs(b);
  bridge(b);

  return { solid: b.build(), glass: glass.build() };
}

export const eastWing: Civic = {
  id: "east-wing",
  name: "Wellington East Girls’ College, East Wing",
  osm: 645159268,
  site: [1749518.8, 5426113.1, 50.9],
  instead: "building",
  joined: true,
  gone: [
    {
      outline: outline([
        [-30.2, -9],
        [-7, -9],
        [-7, -10.5],
        [16.9, -10.5],
        [16.9, -14.8],
        [24.2, -14.8],
        [27, -10.4],
        [27, -3],
        [30.9, -3],
        [30.9, 7],
        [26, 8.9],
        [14, 8.9],
        [14, 7.2],
        [-3, 7.5],
        [-3.2, 19.4],
        [-8, 19.4],
        [-8, 7.5],
        [-30.2, 7],
      ]),
      high: 20,
      dark: true,
    },
    // A shed that stood in the yard, where the photo of 2025 has only the drive.
    {
      outline: outline([
        [-24.9, -16.6],
        [-18, -16.6],
        [-18, -11],
        [-24.9, -11],
      ]),
      high: 4,
      dark: true,
    },
  ],
  create,
};
