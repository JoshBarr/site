import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { axes, sheet } from "./axes";
import type { Elevation, Opening, Span } from "./elevation";
import {
  banded,
  barred,
  DARK,
  FRAME,
  GREY,
  PANES,
  ROOF,
  SITE,
  WHITE,
} from "./girlsCollege";
import { around, patch } from "./officeFronts";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";
import { upright } from "./upright";

// Brook Block at Wellington Girls' College, on the corner of Murphy Street:
// two floors of 1941 with two more put on in 1994, strengthened from 2023 and
// opened again in April 2026.
//
// Laid out on the council's textured survey of 2022, then brought up to date
// from the college's photos of it finished, and the aerial photo of 2025: its
// bands of paint, its windows, its roof and the letters down its east end.
//
// Guessed: the south side, where the survey has scaffolding, how the stair at
// the east end's roofed, and what's in the rooms.

const { at, side, block, deck } = axes(66);

const FOOT = -6.6;
const BRICK = 0x5e5e5e;
const RED = 0x4e4e4e;

/** Its ends, and its sides: `u` runs along it from Murphy Street. */
const WEST = -39.8;
const EAST = 30.2;
const STREET = -13;
const YARD = -1.9;

/** Where its roof steps down to the lower one along the yard. */
const RIDGE = -5.2;

/** The paint's bands, from the ground up. */
const LOW: readonly [Span, number] = [[FOOT, 6.1], GREY];
const WHITE_LOW: readonly [Span, number] = [[6.1, 10.6], WHITE];
const MIDDLE: readonly [Span, number] = [[10.6, 13.5], GREY];
const TOP: readonly [Span, number] = [[13.5, 15.1], WHITE];
const BANDS = [LOW, WHITE_LOW, MIDDLE, TOP];

/** Groups of windows along the street's side, west of its stair and east. */
const GROUPS: readonly Span[] = [
  [-28.2, -23],
  [-20.5, -15.4],
  [-13, -7.7],
  [-5.4, -0.2],
  [2.3, 7.6],
  [9.8, 15],
];

const OLD: readonly Span[] = [
  [20, 25],
  [28.8, 31.7],
  [34.3, 39.2],
];

function street(b: ModelBuilder, glass: PaneBuilder) {
  const wall = side(b, [EAST, STREET], [WEST, STREET]);
  /** The survey's metres west of the middle. */
  const on = ([l, r]: Span): Span => [l + EAST, r + EAST];

  const windows: { hole: Opening; across: number; up: number }[] = [];

  for (const group of [...GROUPS, ...OLD]) {
    const u = on(group);
    const across = u[1] - u[0] > 4 ? 5 : 3;

    windows.push(
      { hole: { u, y: [7.15, 9.35] }, across, up: 3 },
      { hole: { u, y: [10.95, 12.95] }, across, up: 2 },
      { hole: { u, y: [13.85, 14.85] }, across, up: 2 }
    );

    if (group[0] > 9)
      windows.push({ hole: { u, y: [2.35, 4.95] }, across, up: 3 });
  }

  // The second group has some low ones too, under its screens.
  windows.push({
    hole: { u: on([-20.4, -15.3]), y: [2.4, 3.4] },
    across: 5,
    up: 1,
  });

  const stair: Opening = { u: on([16.75, 17.85]), y: [2.6, 9.1] };
  const door: Opening = { u: on([16.4, 18]), y: [-0.1, 2.1] };

  // The stair's window goes through two bands, so each has its share.
  const holes = [
    ...windows.map(({ hole }) => hole),
    { u: stair.u, y: [stair.y[0], 6.1] },
    { u: stair.u, y: [6.1, stair.y[1]] },
    door,
  ] satisfies Opening[];

  banded(wall, [0, wall.length], BANDS, holes);

  for (const { hole, across, up } of windows)
    barred(wall, glass, hole, {
      across,
      up,
      tone: hole.y[0] > 13 && hole.u[1] < 46 ? RED : FRAME,
    });
  barred(wall, glass, stair, { across: 2, up: 9 });
  wall.glaze(glass, door, { v: -0.12, across: 2, lit: 1, look: PANES });

  // Ledges between the bands, and over and under the windows.
  b.use(WHITE);
  wall.block([0, wall.length], [13.52, 13.64], 0.14);
  b.use(0x6a6a6a);

  for (const y of [5.98, 10.55, 13.05, 1.9])
    wall.block([0, wall.length], [y, y + 0.1], 0.09);

  b.use(0x626262);

  for (const x of [-21.5, -14, 1, 16, 19.6, 33])
    wall.block(around(x + EAST, 0.07), [-3, 15], 0.17, 0, "upright");

  brickwork(wall, glass, on);
  screens(wall, on);
  entrance(wall, on);

  // Its name, by the corner.
  b.use(0x3a3a3a);
  wall.letters("WELLINGTON GIRLS' COLLEGE", [37 + EAST, 5.42, 0], 0.27, {
    depth: 0.05,
    weight: 0.15,
  });
  wall.letters("TE KURA MANAWAROA O PIPITEA", [37 + EAST, 5.06, 0], 0.18, {
    depth: 0.04,
    weight: 0.14,
  });
  b.use(0x9a9a9a);
  wall.disc(33.9 + EAST, 5.3, 0.34, 0.05, { back: 0 });
  b.use(0xc0c0c0);
  wall.disc(33.9 + EAST, 5.3, 0.25, 0.06);

  // The eave, its gutter and its white soffit.
  b.use(WHITE);
  wall.block([-0.6, wall.length + 0.25], [14.98, 15.14], 0.95, -0.2);
  b.use(DARK);
  wall.block([-0.7, wall.length + 0.35], [15.14, 15.32], 1.05, 0.7);
}

/** The bottom floor's brick, where the ground's lower, and its little windows. */
function brickwork(
  wall: Elevation,
  glass: PaneBuilder,
  on: (span: Span) => Span
) {
  const { b } = wall;
  b.use(BRICK);
  wall.block(on([-28.8, 15.6]), [FOOT, 0.55], 0.12);

  for (const [l, r, count] of [
    [-28.2, -23.4, 5],
    [-20.4, -15.6, 5],
    [-12.8, -10.6, 2],
  ])
    for (let i = 0; i < count; i++) {
      const [u, w] = on([
        l + ((r - l) * i) / count,
        l + ((r - l) * (i + 0.72)) / count,
      ]);

      barred(
        wall,
        glass,
        { u: [u, w], y: [-1.05, 0.2] },
        { across: 2, up: 3, v: 0.2 }
      );
    }

  b.use(0xa4a4a4);

  // The heat pumps along it.
  for (const x of [-16, -8.6, -6.8, 1.4])
    wall.block(around(x + EAST, 0.45), [0.95, 1.7], 0.5, 0.05);
}

/** Louvred screens over the old hall's windows, between long fins. */
function screens(wall: Elevation, on: (span: Span) => Span) {
  const { b } = wall;

  for (const [l, r, low, fins] of [
    [-32, -28.9, 1.7, 3],
    [-28.1, -22.6, 1.7, 6],
    [-20.8, -14.9, 3.6, 6],
    [-13, -7.5, 1.7, 6],
    [-5.5, 0.2, 1.7, 6],
    [2.2, 8, 1.7, 6],
  ]) {
    const [u, w] = on([l, r]);
    b.use(0x929292);
    wall.block([u, w], [low, 5.35], 0.42, 0.36);
    b.use(0x747474);

    for (let y = low + 0.2; y < 5.3; y += 0.3)
      patch(wall, [u, w], [y, y + 0.06], 0.43);
    b.use(FRAME);

    for (let i = 0; i <= fins; i++) {
      const x = u + ((w - u) * i) / fins;
      wall.block([x - 0.04, x + 0.04], [low - 0.35, 5.85], 0.75, 0, "all");
    }
  }
}

/** The stair's door: a round canopy, and steps up to it from the yard. */
function entrance(wall: Elevation, on: (span: Span) => Span) {
  const { b } = wall;
  const [l, r] = on([16, 18.4]);
  const middle = (l + r) / 2;
  b.use(0x8c8c8c);

  const round = Array.from({ length: 9 }, (_, i): Span => {
    const angle = (Math.PI * i) / 8;

    return [middle - Math.cos(angle) * 1.2, 0.35 + Math.sin(angle) * 1.15];
  });

  const rim = [[l, 0] as const, ...round, [r, 0] as const];
  b.loft([2.15, 2.5].map((y) => rim.map(([u, v]): Vec => wall.at([u, y, v]))));
  const steps = 8;

  for (let i = 0; i < steps; i++)
    wall.block(
      [l - 0.2, r + 0.2],
      [FOOT + 3, -0.1 - i * 0.24],
      1 + (i + 1) * 0.3,
      i ? 1 + i * 0.3 : 0
    );
  b.use(BRICK);

  for (const u of [l - 0.6, r + 0.2])
    wall.block([u, u + 0.4], [FOOT + 3, 0.35], 2.4);

  b.use(WHITE);

  for (let i = 0; i < 5; i++)
    wall.block(
      around(middle, 0.68 - i * 0.05),
      [9.4 + i * 0.32, 9.52 + i * 0.32],
      0.3
    );

  for (const u of on([16.6, 17.86]))
    wall.block([u, u + 0.14], [2.6, 9.25], 0.12, 0, "upright");
}

/** Murphy Street's end: a gable that's higher on the street's side. */
function gable(b: ModelBuilder, glass: PaneBuilder) {
  const wall = side(b, [WEST, STREET], [WEST, YARD]);

  const windows: readonly (readonly [Span, number, number])[] = [
    [[1.35, 4.15], 2, 1],
    [[5.9, 8.45], 3, 6],
    [[10.75, 12.45], 2, 10],
  ];

  const holes = windows.map(([y]): Opening => ({ u: [1.3, 3.95], y }));
  const upper: Opening = { u: [1.3, 3.95], y: [13.75, 15.1] };

  banded(
    wall,
    [0, wall.length],
    [
      [[FOOT, 5.8], GREY],
      [[5.8, 10.45], WHITE],
      [[10.45, 13.5], GREY],
      [[13.5, 15.15], WHITE],
    ],
    [...holes, upper]
  );
  holes.forEach((hole, i) =>
    barred(wall, glass, hole, { across: 2, up: windows[i][1] })
  );
  barred(wall, glass, upper, { across: 2, up: 2, tone: RED });
  b.use(WHITE);
  const ridge = RIDGE - STREET;
  wall.shape(
    [
      [-0.95, 15.12],
      [wall.length + 0.4, 15.12],
      [ridge + 0.1, 16.05],
      [ridge, 17.15],
    ],
    0.01,
    -0.12
  );
  b.use(DARK);
  wall.band(
    [
      [-1.05, 15.18],
      [ridge, 17.2],
    ],
    0.13,
    0.16,
    -0.1
  );
  wall.band(
    [
      [ridge, 16.12],
      [wall.length + 0.5, 15.12],
    ],
    0.13,
    0.16,
    -0.1
  );
  b.use(0x6a6a6a);

  for (const y of [5.75, 13.44])
    wall.block([0, wall.length], [y, y + 0.05], 0.03);
}

function roof(b: ModelBuilder) {
  const [eave, low] = [STREET - 1, YARD + 0.45];
  const hip = 27.9;
  const end = 31.2;
  b.use(ROOF);
  const slope = (points: Vec[]) => sheet(b, points);
  const top = 17.25;
  slope([
    at(WEST - 0.15, eave, 15.28),
    at(WEST - 0.15, RIDGE, top),
    at(hip, RIDGE, top),
    at(end, eave, 15.28),
  ]);
  slope([
    at(hip, RIDGE, top),
    at(end, RIDGE + 0.4, 15.28),
    at(end, eave, 15.28),
  ]);

  // The lower roof, along the yard.
  for (const [from, to, edge] of [
    [WEST - 0.15, -4, low],
    [16.2, 26, -0.6],
  ])
    slope([
      at(from, RIDGE, 16.1),
      at(from, edge, 15.12),
      at(to, edge, 15.12),
      at(to, RIDGE, 16.1),
    ]);
  b.use(0x868686);

  // Its seams, further apart than in life.
  for (let u = WEST + 1; u < hip; u += 1.6)
    slope([
      at(u, eave, 15.3),
      at(u, RIDGE, top + 0.02),
      at(u + 0.07, RIDGE, top + 0.02),
      at(u + 0.07, eave, 15.3),
    ]);

  // Windows high up, that look out over the lower roof.
  const strip = side(b, [WEST, RIDGE + 0.02], [hip, RIDGE + 0.02]);
  b.use(DARK);
  patch(strip, [0, strip.length], [15, top], 0);
  b.use(0x2e2e2e, 0x101010);

  for (let u = 1.2; u < strip.length - 2; u += 2.1)
    patch(strip, [u, u + 1.75], [16.2, 16.95], 0.03);
  b.use(RED);
  strip.row([1.2, strip.length - 2], [16.15, 17], 0.05, 1.05, 0.08);
  strip.block([0, strip.length], [top - 0.12, top + 0.04], 0.35, -0.1);

  // Flues, on their stays, and small vents.
  b.sides = 6;

  for (const [u, v] of [
    [8.6, -12.2],
    [22.2, -11.6],
  ]) {
    b.use(0xa6a6a6);
    b.cylinder(at(u, v, 15.4), at(u, v, 18.4), 0.17);
    b.cylinder(at(u, v, 18.4), at(u, v, 18.9), 0.26);
    b.use(0x7a7a7a);

    for (const [du, dv] of [
      [-1.3, 0],
      [0.8, 1.1],
      [0.8, -1.1],
    ])
      b.cylinder(at(u + du, v + dv, 15.7), at(u, v, 17.6), 0.04);
  }

  b.sides = 8;
}

/** The yard's side, which the other block comes right up to. */
function yard(b: ModelBuilder, glass: PaneBuilder) {
  const bands = [
    [[FOOT, 6.8], GREY],
    [[6.8, 11.2], WHITE],
    [[11.2, 15.15], GREY],
  ] satisfies (readonly [Span, number])[];

  const wall = side(b, [WEST, YARD], [-4.2, YARD]);

  const windows: { hole: Opening; across: number; up: number }[] = [
    [7.9, 9, 12, 13.1],
    [7.9, 9, 7.3, 8.7],
    [7.9, 9, 3.3, 5.3],
  ].map(([l, r, low, high]) => ({
    hole: { u: [l, r], y: [low, high] },
    across: 2,
    up: 3,
  }));

  for (const u of [21.8, 24.8, 26.8, 28.8, 30.8, 32.8])
    windows.push({
      hole: { u: around(u, 0.55), y: [7.4, 8.7] },
      across: 2,
      up: 3,
    });

  for (const u of [21.8, 25.4, 29.1, 32.8])
    windows.push(
      { hole: { u: around(u, 0.62), y: [11.95, 13.4] }, across: 2, up: 2 },
      { hole: { u: around(u, 0.7), y: [3.2, 5.5] }, across: 2, up: 3 }
    );

  banded(
    wall,
    [0, wall.length],
    bands,
    windows.map(({ hole }) => hole)
  );

  for (const { hole, across, up } of windows)
    barred(wall, glass, hole, { across, up });

  for (const [from, to] of [
    [
      [-4.2, YARD],
      [-4.2, RIDGE],
    ],
    [
      [-4.2, RIDGE],
      [16.3, RIDGE],
    ],
    [
      [16.3, RIDGE],
      [16.3, -1],
    ],
  ] as const) {
    const plain = side(b, from, to);
    banded(plain, [0, plain.length], bands, []);
    b.use(GREY);
    patch(plain, [0, plain.length], [15.15, 16.1], 0);
  }

  // The lift that was put on when it was strengthened.
  b.use(WHITE);
  block(b, [-22.2, -19.3], [-5, -0.4], [FOOT, 16.6]);
  b.use(ROOF);
  block(b, [-22.35, -19.15], [-5.1, -0.25], [16.6, 16.75]);
  b.use(WHITE);
  wall.block([0, 17.4], [15, 15.12], 0.4);
  wall.block([20.6, wall.length], [15, 15.12], 0.4);
}

/** The stair at the east end, with the block's name down it. */
function stairs(b: ModelBuilder, glass: PaneBuilder) {
  const [from, to] = [16.3, 32.3];
  const wall = side(b, [from, -1], [to, -1]);
  const head = 15.05;

  const windows = [
    [2.6, 13.4, 14.7, 2],
    [2.6, 10.7, 12.3, 2],
    [10.9, 13.3, 14.8, 2],
    [10.9, 11, 12.5, 2],
    [10.9, 5.8, 9, 3],
    [10.9, 1.2, 3.7, 3],
  ].map(([l, low, high, up]) => ({
    hole: { u: [l, l + 1.15], y: [low, high] } satisfies Opening,
    up,
  }));

  b.use(0x4c4c4c);
  wall.skin(
    [0, wall.length],
    [FOOT, head],
    0,
    windows.map(({ hole }) => hole),
    -0.17
  );

  for (const { hole, up } of windows) {
    barred(wall, glass, hole, { across: 1, up });
    b.use(DARK);
    wall.block(
      [hole.u[0] - 0.1, hole.u[1] + 0.1],
      [hole.y[1] + 0.1, hole.y[1] + 0.24],
      0.3
    );
  }

  const panel: Span = [4, 10.2];
  b.use(0x747474);
  patch(wall, panel, [-1.6, head], 0.02);
  b.use(0xc6c6c6);

  for (const [text, u, size, y] of [
    ["MANGA", 4.75, 2, 13.4],
    ["BROOK", 7.35, 2.4, 13.9],
  ] as const) {
    upright(wall, text, [u, y], { size, weight: 0.27, way: -1, out: 0.04 });
  }

  const door: Opening = { u: [4.6, 5.8], y: [-1.5, 0.7] };
  wall.glaze(glass, door, { v: 0.1, across: 2, lit: 1, look: PANES });

  b.use(0x5e5e5e);

  for (const y of [10, 5.6]) {
    wall.block([0, panel[0]], [y, y + 0.16], 0.08);
    wall.block([panel[1], wall.length], [y, y + 0.16], 0.08);
  }

  const end = side(b, [to, -1], [to, RIDGE - 0.2]);

  const tall: Opening[] = [
    { u: [1.1, 2.5], y: [11.6, 14.6] },
    { u: [1.1, 2.5], y: [4.6, 9.7] },
    { u: [1.1, 2.5], y: [0.6, 3.6] },
  ];

  b.use(0x4c4c4c);
  end.skin([0, end.length], [FOOT, head], 0, tall, -0.17);

  for (const hole of tall)
    barred(end, glass, hole, {
      across: 1,
      up: Math.round((hole.y[1] - hole.y[0]) / 0.62),
    });
  // Its roof's a flat slab, out over the walls.
  b.use(0x606060);
  block(b, [25.6, to + 0.8], [RIDGE - 1, -0.1], [head, head + 0.35]);
  b.use(0x8a8a8a);
  deck(b, [25.6, to + 0.8], [RIDGE - 1, -0.1], head + 0.36);
}

/** The east end's top floor, and the white wing that's lower than it. */
function east(b: ModelBuilder, glass: PaneBuilder) {
  const upper = side(b, [EAST, RIDGE], [EAST, STREET]);
  const ribbon: Opening = { u: [1.2, 7.4], y: [13.75, 14.85] };
  banded(upper, [0, upper.length], [MIDDLE, TOP], [ribbon]);
  barred(upper, glass, ribbon, { across: 5, up: 1, tone: RED });
  b.use(WHITE);
  upper.block([-0.2, upper.length + 1], [14.98, 15.14], 1, -0.2);
  upper.block([0, upper.length], [13.52, 13.64], 0.14);

  const [near, far] = [EAST, 34];
  const [south, north] = [-4.6, STREET];
  const top = 9.8;
  const wing = side(b, [far, south], [far, north]);

  const little = [6.75, 9.05].flatMap((y) =>
    [1.6, 2.5, 3.3, 4.3, 5.2, 6.1].map((u): Opening => ({
      u: [u, u + 0.58],
      y: [y, y + 0.6],
    }))
  );

  const bands = [
    [[FOOT, 6.1], 0x7e7e7e],
    [[6.1, top], WHITE],
  ] satisfies (readonly [Span, number])[];

  banded(wing, [0, wing.length], bands, little);

  for (const hole of little) barred(wing, glass, hole, { across: 1, up: 1 });
  b.use(WHITE);
  wing.block([0, wing.length], [6.02, 6.18], 0.06);

  for (const [from, to] of [
    [
      [far, north],
      [near, north],
    ],
    [
      [near, south],
      [far, south],
    ],
  ] as const) {
    const wall = side(b, from, to);
    banded(wall, [0, wall.length], bands, []);
  }

  b.use(WHITE);
  block(
    b,
    [near - 0.2, far + 0.7],
    [north - 0.7, south + 0.7],
    [top, top + 0.24]
  );
  b.use(ROOF);
  const y = top + 0.25;
  const [s, n] = [south + 0.7, north - 0.7];
  const middle = (s + n) / 2;
  const peak = at(near, middle, 11.7);
  sheet(b, [at(far + 0.7, n, y), at(far + 0.7, s, y), peak]);
  sheet(b, [at(far + 0.7, s, y), at(near, s, y), peak]);
  sheet(b, [at(far + 0.7, n, y), at(near, n, y), peak]);
}

/** Covered ways round the east end, roofed in white iron bent to a half round. */
function coveredWays(b: ModelBuilder) {
  const arch = Array.from({ length: 9 }, (_, i): Span => {
    const angle = (Math.PI * i) / 8;

    return [-Math.cos(angle), Math.sin(angle)];
  });

  b.use(0xaaaaaa);

  for (const [corners, foot] of [
    [
      (off: number, end: number) =>
        [35.75 + off * 1.5, end ? 2 : -17.4] as const,
      -2.1,
    ],
    [
      (off: number, end: number) =>
        [end ? 34.4 : 25.2, -15.5 + off * 1.3] as const,
      -1.4,
    ],
  ] as const)
    b.loft(
      [0, 1].map((end) =>
        [...arch, [1, -3] as const, [-1, -3] as const].map(([off, up]): Vec => {
          const [u, v] = corners(off, end);

          return at(u, v, foot + up * 1.3);
        })
      )
    );
}

export const brookBlock: Civic = {
  id: "brookBlock",
  name: "Wellington Girls' College, Brook Block",
  osm: 976016304,
  site: SITE,
  instead: "building",
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    street(b, glass);
    gable(b, glass);
    roof(b);
    yard(b, glass);
    stairs(b, glass);
    east(b, glass);
    coveredWays(b);

    return { solid: b.build(), glass: glass.build() };
  },
};
