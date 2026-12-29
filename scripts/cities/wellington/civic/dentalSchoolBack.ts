import type { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { axes, sheet } from "./axes";
import type { Elevation, Opening, Span } from "./elevation";
import { fill } from "./glass";
import { around, patch } from "./officeFronts";
import type { Look, PaneBuilder } from "./shapes";

// The dental nurses' school (dentalSchool.ts) from behind and above: the homes
// on its roof, its ends, the lift tower and what's been added in the yard. `u`
// is metres north along Willis Street, and `v` metres towards the street.

const { at, side, block, deck } = axes(23.6);

export const STONE = 0x9e9e9e;
export const TRIM = 0xaeaeae;
export const DARK = 0x464646;
export const FLOOR = 0x8c8c8c;
const ROOF = 0x4c4c4c;

const PANES: Look = { tone: 0.035, day: 0.62, night: 0.12, mesh: 0 };

export const SOUTH = -23;
export const NORTH = 24.3;
export const FACE = 11.1;
export const REAR = -5.6;

/** The terraces round the new top floors, and the parapet that hides them. */
export const TERRACE = 19.3;
export const HEAD = 21.5;

/** The new floors, front and back, and their eaves. */
const NEW: Span = [-2.8, 6.4];
const EAVES = 26.1;
const FOOT = -4;

/** Some windows of a wall, cut in it and glazed. */
function cut(
  wall: Elevation,
  glass: PaneBuilder,
  span: Span,
  height: Span,
  holes: Opening[],
  seed: number
) {
  wall.b.use(STONE);
  wall.skin(span, height, 0, holes, -0.22);

  holes.forEach((hole, i) => {
    const [wide, tall] = [hole.u[1] - hole.u[0], hole.y[1] - hole.y[0]];

    wall.glaze(glass, hole, {
      v: -0.15,
      across: wide > 1.5 ? 3 : wide > 1 ? 2 : 1,
      rise: tall > 1.4 ? 0.72 : 0,
      seed: seed + i * 7,
      lit: 0.4,
      look: PANES,
    });
  });
}

/** Two floors of homes behind the terraces, all glass in a dark frame. */
function front(b: ModelBuilder, glass: PaneBuilder) {
  const wall = side(b, [SOUTH, NEW[1]], [NORTH, NEW[1]]);
  const step = 3.07;
  const from = 4.15;
  const wide = step * 13 - 0.8;

  const floors: Span[] = [
    [TERRACE + 0.1, 22.6],
    [23.1, 25.2],
  ];

  const ends = [
    [1.6, 2.6],
    [44.6, 45.6],
  ].flatMap(([l, r]): Opening[] => [
    { u: [l, r], y: [20.4, 22.6] },
    { u: [l, r], y: floors[1] },
  ]);

  b.use(STONE);
  wall.skin(
    [0, wall.length],
    [TERRACE, EAVES],
    0,
    [{ u: [from, from + wide], y: [TERRACE, 25.25] }, ...ends],
    -0.3
  );

  ends.forEach((hole, i) =>
    wall.glaze(glass, hole, { v: -0.15, across: 1, seed: i + 3, look: PANES })
  );

  const bays = Array.from({ length: 13 }, (_, i): Span => [
    from + step * i,
    from + step * i + step - 0.8,
  ]);

  b.use(DARK);
  wall.skin(
    [from, from + wide],
    [TERRACE, 25.25],
    -0.12,
    bays.flatMap((u) => floors.map((y): Opening => ({ u, y }))),
    -0.3
  );

  const [x, z] = wall.place(0, -0.25);
  const [far, on] = wall.place(1, -0.25);

  // Each has two bays, on both floors, and one has three.
  for (const [i, j] of [
    [0, 2],
    [2, 4],
    [4, 6],
    [6, 9],
    [9, 11],
    [11, 13],
  ])
    fill(
      b,
      glass,
      {
        at: [x, z],
        right: [far - x, on - z],
        width: wall.length,
        foot: TERRACE,
        roof: [25.6, 25.6],
        deep: 4,
        panes: bays
          .slice(i, j)
          .flatMap(([l, r]) =>
            floors.flatMap(([low, high]) =>
              [0, 1, 2].map((k): [number, number, number, number] => [
                l + ((r - l) * k) / 3,
                l + ((r - l) * (k + 1)) / 3,
                low,
                high,
              ])
            )
          ),
        doors: [],
      },
      { lit: (i * 5) % 3 ? 0.8 : 0.4, seed: i * 17 + 3, look: PANES }
    );
}

/** The new top's back, where dark panels join its windows up in threes. */
function rear(b: ModelBuilder, glass: PaneBuilder) {
  const wall = side(b, [NORTH, NEW[0]], [SOUTH, NEW[0]]);
  /** Off the survey, whose middle is 24.3 m along. */
  const on = ([l, r]: Span): Span => [l + NORTH, r + NORTH];
  b.use(STONE);
  patch(wall, [0, wall.length], [TERRACE, EAVES], 0);

  for (const [l, r] of [
    [-23, -18.1],
    [-17, -11.9],
    [-10.9, -5.9],
    [4.5, 9.5],
    [10.6, 15.6],
    [16.6, 21.7],
  ]) {
    const [u, w] = on([l, r]);
    b.use(DARK);
    patch(wall, [u, w], [TERRACE + 0.05, 25.75], 0.02);

    for (const span of [
      [u + 0.1, u + 1.9],
      [w - 1.9, w - 0.1],
    ] satisfies Span[])
      for (const y of [
        [19.4, 21.8],
        [23.6, 25.7],
      ] satisfies Span[])
        wall.glaze(
          glass,
          { u: span, y },
          { across: 3, rise: 1, seed: span[0] + y[0], lit: 0.4, look: PANES }
        );
    b.use(0x5c5c5c);
    const middle = l < 0 && l > -20 ? u + 1 : w - 1.6;
    wall.block(around(middle, 1.1), [22.9, 23.65], 1, 0);
  }
}

/** A roof that's just rounded, its gutters and its vents. */
function roof(b: ModelBuilder) {
  const [low, high] = NEW;

  const curve = [0, 0.17, 0.4, 0.6, 0.83, 1].map((t): Span => [
    low - 0.12 + (high - low + 0.24) * t,
    EAVES + 0.3 * (1 - (2 * t - 1) ** 2),
  ]);

  b.use(ROOF);

  for (let i = 1; i < curve.length; i++) {
    const [[v, y], [w, z]] = [curve[i - 1], curve[i]];
    sheet(b, [
      at(SOUTH, v, y),
      at(SOUTH, w, z),
      at(NORTH, w, z),
      at(NORTH, v, y),
    ]);
  }

  b.use(TRIM);

  for (const v of [low - 0.2, high + 0.05])
    block(
      b,
      [SOUTH - 0.1, NORTH + 0.1],
      [v, v + 0.15],
      [EAVES - 0.2, EAVES + 0.1]
    );

  for (const u of [SOUTH - 0.12, NORTH])
    block(
      b,
      [u, u + 0.12],
      [low - 0.1, high + 0.1],
      [EAVES - 0.1, EAVES + 0.12]
    );
  b.use(0x8c8c8c);
  b.sides = 5;

  for (const [u, v] of [
    [-21.8, 1],
    [-19.4, 1.7],
    [-15.6, 1],
    [-13, 1.7],
    [-9.3, 1],
    [-6.8, 1.7],
    [-3.2, 1.1],
    [-0.3, 1.8],
    [2.6, 1.8],
    [6.5, 1.2],
    [8.8, 1.8],
    [12.9, 1.2],
    [15.3, 1.9],
    [21.2, 1.9],
    [23.8, 1.2],
  ])
    b.cylinder(at(u, v, 26.2), at(u, v, 26.75), 0.11);
  b.sides = 8;
}

export function penthouse(b: ModelBuilder, glass: PaneBuilder) {
  front(b, glass);
  rear(b, glass);
  roof(b);

  // Between one home's terrace and the next.
  for (const u of [-16.2, -9.9, -3.8, 5.4, 11.5, 17.7]) {
    b.use(STONE);
    block(b, [u - 0.1, u + 0.1], [NEW[1], FACE - 0.6], [TERRACE, 21.75]);
  }

  // Tables and pots, more or less where the photo has them.
  for (const [u, v, half, high] of [
    [-19.6, 8, 0.8, 0.72],
    [-14.4, 7.9, 1.2, 0.72],
    [-8.6, 7.9, 0.45, 0.7],
    [-6.2, 7.5, 0.5, 0.7],
    [8.9, 8.3, 0.75, 0.72],
    [13.5, 8.3, 0.55, 0.72],
    [22.2, 8.5, 0.6, 0.72],
    [6.1, 9.8, 0.35, 1.3],
    [18.4, 9.9, 0.4, 1.4],
  ]) {
    b.use(high > 1 ? 0x545454 : 0x7a7a7a);
    block(
      b,
      [u - half, u + half],
      [v - 0.45, v + 0.45],
      [TERRACE + (high > 1 ? 0 : 0.62), TERRACE + high]
    );
  }
}

/** Rails where the terraces come to the building's ends. */
export function steel(b: ModelBuilder) {
  b.use(0x585858);
  b.sides = 5;

  for (const u of [SOUTH + 0.15, NORTH - 0.15])
    for (const [from, to] of [
      [NEW[1], FACE - 0.6],
      [REAR + 0.3, NEW[0]],
    ]) {
      for (const y of [19.9, 20.4, 20.9, 21.4])
        b.cylinder(at(u, from, y), at(u, to, y), 0.025);

      for (const v of [from + 0.05, (from + to) / 2, to - 0.05])
        b.cylinder(at(u, v, TERRACE), at(u, v, 21.4), 0.03);
    }

  b.sides = 8;
}

/** A low block in the yard, with a wall round its roof. */
function annex(
  b: ModelBuilder,
  u: Span,
  [back, near]: Span,
  top: number,
  /** Its windows on the side away from the school. */
  holes: Opening[],
  glass: PaneBuilder
) {
  cut(
    side(b, [u[1], back], [u[0], back]),
    glass,
    [0, u[1] - u[0]],
    [FOOT, top],
    holes,
    u[0]
  );
  b.use(STONE);

  for (const [from, to] of [
    [
      [u[0], back],
      [u[0], near],
    ],
    [
      [u[1], near],
      [u[1], back],
    ],
  ] as const) {
    const wall = side(b, from, to);
    patch(wall, [0, wall.length], [FOOT, top], 0);
    wall.block([0, wall.length], [top - 0.6, top], 0.01, -0.2);
  }

  side(b, [u[1], back], [u[0], back]).block(
    [0, u[1] - u[0]],
    [top - 0.6, top],
    0.01,
    -0.2
  );
  b.use(FLOOR);
  deck(b, u, [back, near], top - 0.5);
}

function tower(b: ModelBuilder, glass: PaneBuilder) {
  const [south, north] = [-3.7, 4.8];
  const [out, top] = [-9.6, 24.5];
  const wall = side(b, [north, out], [south, out]);

  /** Off the survey, whose middle is 4.8 m along. */
  const slot = (l: number, r: number, low: number, high: number): Opening => ({
    u: [l + north, r + north],
    y: [low - 22, high - 22],
  });

  cut(
    wall,
    glass,
    [0, wall.length],
    [FOOT, top],
    [
      slot(-4.35, -3.4, 36.8, 39.2),
      slot(-4.35, -3.4, 32.2, 35),
      slot(1.95, 2.9, 39.7, 42),
      slot(1.95, 2.9, 34.6, 37.3),
      slot(1.95, 2.9, 29.2, 32.2),
      slot(-1, -0.45, 44, 45.2),
    ],
    201
  );

  const flanks = [
    [30.6, 33],
    [36, 38.4],
    [39.8, 42.2],
  ].map(([low, high]): Span => [low - 22, high - 22]);

  for (const [from, to, u] of [
    [[south, out], [south, REAR], 1.9],
    [[north, REAR], [north, out], 2.1],
  ] as const)
    cut(
      side(b, from, to),
      glass,
      [0, REAR - out],
      [FOOT, top],
      flanks.map((y): Opening => ({ u: around(u, 0.45), y })),
      u * 100
    );

  b.use(TRIM);

  for (const [from, to] of [
    [
      [north, out],
      [south, out],
    ],
    [
      [south, out],
      [south, REAR],
    ],
    [
      [north, REAR],
      [north, out],
    ],
  ] as const) {
    const run = side(b, from, to);
    run.block([0, run.length], [21.35, 21.55], 0.07);
    run.block([0, run.length], [top - 0.12, top], 0.06, -0.3);
  }

  b.use(FLOOR);
  deck(b, [south, north], [out, REAR], top - 0.15);
  b.use(STONE);
  block(b, [south, north], [REAR, NEW[0]], [TERRACE, 24.3]);
  b.use(0x7c7c7c);
  block(b, [-0.5, 2.4], [-8.4, -5.8], [top - 0.2, top + 0.35]);
}

export function back(b: ModelBuilder, glass: PaneBuilder) {
  const wall = side(b, [NORTH, REAR], [SOUTH, REAR]);

  const middles = [
    -21.9, -19.1, -15.9, -12.9, -9.8, -6.8, 5.5, 8.6, 11.6, 14.6, 17.7, 20.8,
  ];

  const rows: Span[] = [
    [17.9, 20],
    [13.8, 15.5],
    [7.9, 12.1],
    [3.6, 5.8],
    [-0.9, 2],
  ];

  const holes = middles.flatMap((middle) =>
    rows.map((y): Opening => ({
      u: around(middle + NORTH, middle < -21 ? 0.75 : 0.92),
      y,
    }))
  );

  // The tower stands in front of the middle.
  cut(
    wall,
    glass,
    [0, NORTH - 4.8],
    [FOOT, HEAD],
    holes.filter(({ u }) => u[1] < NORTH - 4.8),
    301
  );
  cut(
    wall,
    glass,
    [NORTH + 3.7, wall.length],
    [FOOT, HEAD],
    holes.filter(({ u }) => u[0] > NORTH + 3.7),
    401
  );
  b.use(TRIM);

  for (const span of [
    [0, NORTH - 4.8],
    [NORTH + 3.7, wall.length],
  ] satisfies Span[])
    wall.block(span, [HEAD - 0.12, HEAD], 0.05, -0.35);
  b.use(STONE);
  patch(
    side(b, [SOUTH, REAR + 0.3], [NORTH, REAR + 0.3]),
    [0, wall.length],
    [TERRACE, HEAD],
    0
  );

  // Balconies, on the wall and over the yard.
  for (const [l, r, low, high, out] of [
    [-20.7, -17.4, 11.9, 13.3, 1.2],
    [16, 19.2, 11.3, 12.7, 1.2],
    [-8.4, -5.4, 6.7, 7.8, 1.8],
    [3.8, 7.1, 6.7, 7.8, 1.8],
  ]) {
    b.use(TRIM);
    const u: Span = [l + NORTH, r + NORTH];
    wall.block(u, [low, low + 0.2], out);
    wall.block(u, [low, high], out, out - 0.12);

    for (const side of [u[0], u[1] - 0.12])
      wall.block([side, side + 0.12], [low, high], out);
  }

  ends(b, glass);
  tower(b, glass);

  const pair = (list: readonly number[], half: number, y: Span) =>
    list.map((u): Opening => ({ u: around(u, half), y }));

  annex(
    b,
    [-19.2, -10.2],
    [-9, REAR],
    8.5,
    [
      ...pair([1.3, 4.4, 7.5], 0.88, [3, 5.7]),
      ...pair([1.3, 4.4, 7.5], 0.88, [-1, 2]),
    ],
    glass
  );
  annex(
    b,
    [11.2, 24],
    [-8.7, REAR],
    8.5,
    pair([1.6, 4.7, 7.8, 10.9], 0.88, [3, 5.7]),
    glass
  );
  annex(b, [-23, -19.2], [-12, REAR], 4.6, [], glass);
  annex(b, [-3.6, 4.8], [-14, -9.6], 5.7, [], glass);
}

/** The south end, and the north: nearly blank, but for bathrooms. */
function ends(b: ModelBuilder, glass: PaneBuilder) {
  const south = side(b, [SOUTH, REAR], [SOUTH, FACE]);
  const north = side(b, [NORTH, FACE], [NORTH, REAR]);

  /** The survey's metres along from the middle, and up from the sea. */
  const holes = (
    list: readonly (readonly [number, number, number, number])[],
    middle: number
  ) =>
    list.map(([l, r, low, high]): Opening => ({
      u: [l + middle, r + middle],
      y: [low - 22, high - 22],
    }));

  for (const [wall, middle, own, low, high] of [
    [
      south,
      -REAR,
      [NEW[0] - REAR, NEW[1] - REAR],
      [
        [-4.2, -3, 39.9, 41.2],
        [-3.3, -2.5, 36.1, 37.6],
        [-1.6, -0.8, 36.1, 37.6],
        [-3.8, -3, 32.2, 33.8],
        [-1.6, -0.8, 32.2, 33.8],
        [1.8, 2.5, 32.5, 33.8],
        [-1.6, -0.8, 29.8, 31.1],
        [-3.8, -3, 26.7, 28.2],
        [-1.6, -0.8, 26.7, 28.2],
        [7.3, 9.6, 33, 33.9],
        [7.9, 9.6, 30.9, 31.5],
      ],
      [
        [1.4, 2.4, 45.5, 47.1],
        [3.9, 6.1, 45, 47.1],
        [3.9, 6.1, 42.8, 44.5],
      ],
    ],
    [
      north,
      FACE,
      [FACE - NEW[1], FACE - NEW[0]],
      [
        [-6.5, -5.6, 39.6, 41.2],
        [-1.7, -0.9, 39.5, 41.2],
        [-6.5, -5.6, 35.6, 37.3],
      ],
      [
        [-5.8, -3.5, 45.2, 47.6],
        [-5.8, -3.5, 42.6, 44.9],
        [-2, -1, 45.7, 47.5],
      ],
    ],
  ] as const) {
    cut(
      wall,
      glass,
      [0, wall.length],
      [FOOT, TERRACE],
      holes(low, middle),
      middle * 50
    );
    cut(wall, glass, own, [TERRACE, EAVES], holes(high, middle), middle * 70);
  }
}
