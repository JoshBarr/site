import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { column } from "./cubaParts";
import { type Elevation, head, type Opening, type Span } from "./elevation";
import { around, arched, bar, ends, lights, patch } from "./officeFronts";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";
import { frontage, ledge, part, windows } from "./warehouseParts";

// The post office of 1930 at 21 to 23 Cambridge Terrace, to the Government
// Architect John Mair's design: a tower of eight floors with four great fluted
// columns at its foot, under a dark storey and a white cornice, and a narrow
// wing at each side. Nothing's joined to it: it was always this tall, but for
// the glazed floor on the roof, which came when it was made a hostel in 2003.
//
// The council's block has the walls, wings and roofs. All that's on them was
// measured off its aerial photos (2022), and checked against a photo from the
// street by Barker and Associates (2025) and L Maule's of 2022. It has been
// strengthened since, and is being fitted out as a hotel.
//
// Guessed: how far things stand out, the doors between the columns, and the
// bars in the windows round the back. The hoarding is left blank.

const WALL = 0xa2a2a2;
const PIER = 0xaaaaaa;
const PALE = 0xb8b8b8;
const WHITE = 0xc4c4c4;
const DARK = 0x4a4a4a;
const DEEP = 0x404040;
const SASH = 0x565656;

const DOWN = -1.6;

/** Feet and heads of the tower's windows under the arched ones. */
const FLOORS: Span[] = [
  [24.37, 26.27],
  [20.77, 22.67],
  [17.17, 19.1],
  [13.55, 15.5],
];

const BAYS: Span[] = [
  [1.4, 2.8],
  [4.12, 5.52],
  [6.86, 8.26],
];

function tower(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;
  const whole: Span = [0, length];

  const round = BAYS.map((u): Opening => ({ u, y: [28.05, 29.85], rise: 0.7 }));

  const square = BAYS.flatMap((u) => FLOORS.map((y): Opening => ({ u, y })));

  b.use(WALL);
  wall.skin(whole, [11.4, 31.52], 0.2, [...round, ...square], 0.02);
  ends(wall, whole, [DOWN, 31.52], 0.2);

  for (const [i, hole] of round.entries()) {
    arched(wall, glass, hole, 0.08, WALL, { across: 1, lit: 0.4, seed: i + 3 });
    b.use(SASH);
    bar(wall, hole.u, [29.08, 29.15], 0.13, 0.08);
    patch(wall, around((hole.u[0] + hole.u[1]) / 2, 0.03), hole.y, 0.1);
    b.use(PALE);
    wall.band(head(hole), 0.16, 0.34, 0.2);
    wall.disc((hole.u[0] + hole.u[1]) / 2, 27.2, 0.33, 0.27, {
      sides: 10,
      back: 0.2,
    });
  }

  windows(wall, glass, square, {
    v: 0.08,
    paint: SASH,
    meet: 0.66,
    across: 3,
    frame: 0.05,
    lit: 0.35,
  });

  // Its piers go up past every floor, as far as the arches.
  b.use(PIER);

  for (const span of [
    [0.02, 1.16],
    [3.04, 3.88],
    [5.76, 6.62],
    [8.5, length - 0.02],
  ] satisfies Span[]) {
    wall.block(span, [12.9, 29.2], 0.36, 0.2);
    b.use(PALE);
    wall.block([span[0] - 0.02, span[1] + 0.02], [29.14, 29.36], 0.42, 0.2);
    b.use(PIER);
  }

  b.use(PALE);

  for (const u of BAYS)
    for (const [low, high] of [[28.05, 29.8], ...FLOORS] satisfies Span[]) {
      wall.block([u[0] - 0.12, u[1] + 0.12], [low - 0.26, low], 0.42, 0.1);

      if (high < 27)
        wall.block(
          [u[0] + 0.1, u[1] - 0.1],
          [low - 1.25, low - 0.5],
          0.25,
          0.2
        );
    }

  ledge(wall, [-0.12, length + 0.12], [30.55, 31.0], 0.46, 0.2);
  b.use(WHITE);
  wall.block([-0.06, length + 0.06], [31.0, 31.6], 0.34, -0.25);

  base(wall, glass);
}

/** Two storeys of dark plaster: columns, a beam, and three wide windows. */
function base(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;
  const whole: Span = [0, length];
  b.use(WHITE);
  ledge(wall, [-0.3, length + 0.3], [11.55, 12.75], 0.95);
  wall.block([-0.1, length + 0.1], [12.75, 13.15], 0.5);
  wall.row([0, length], [11.36, 11.6], 0.62, 0.36, 0.18, 0.2);

  // What grows in the box on it.
  b.use(0x5c5c5c);
  wall.block([3.8, 5.9], [13.15, 13.42], 0.42, 0.22);

  for (const [i, u] of [4.0, 4.38, 4.7, 5.1, 5.5].entries())
    wall.disc(u + 0.1, 13.5 + (i % 2) * 0.1, 0.3, 0.44, {
      sides: 6,
      back: 0.2,
    });

  const wide = [
    [1.15, 2.95],
    [3.88, 5.72],
    [6.62, 8.42],
  ].map(([l, r]): Opening => ({ u: [l, r], y: [9.72, 11.2] }));

  b.use(DARK);
  wall.skin(whole, [9.3, 11.42], 0.3, wide, 0.03);
  windows(wall, glass, wide, {
    v: 0.12,
    paint: DEEP,
    meet: 0,
    grid: [3, 2],
    lit: 0.8,
  });
  b.use(DARK);

  for (const u of [0.55, 3.41, 6.17, 9.0])
    wall.block(around(u, 0.34), [9.6, 11.36], 0.42, 0.3);

  ledge(wall, [-0.34, length + 0.34], [8.86, 9.62], 1.1);
  wall.block([-0.12, length + 0.12], [7.7, 8.9], 0.78);
  b.use(0x5c5c5c);
  bar(wall, [-0.14, length + 0.14], [8.05, 8.16], 0.84, 0.7);

  const doors = [
    [1.5, 2.6],
    [4.02, 5.56],
    [6.98, 8.08],
  ].map(([l, r]): Opening => ({ u: [l, r], y: [DOWN, 7.4] }));

  b.use(DARK);
  wall.skin(whole, [DOWN, 7.75], 0.14, doors, 0.02);

  for (const [i, { u }] of doors.entries()) {
    b.use(DEEP);
    patch(wall, u, [DOWN, 7.4], 0.04);
    windows(
      wall,
      glass,
      [
        { u, y: [5.55, 7.3] },
        { u, y: [2.5, 4.75] },
      ],
      { v: 0.1, paint: DEEP, meet: 0, across: 2, lit: 1, glow: 0x74 }
    );
    windows(wall, glass, [{ u, y: [-0.85, 2.3] }], {
      v: 0.1,
      paint: DEEP,
      meet: 0,
      across: i === 1 ? 4 : 2,
      lit: 1,
      glow: 0x84,
    });
    b.use(0x626262);
    ledge(wall, [u[0] - 0.1, u[1] + 0.1], [4.85, 5.45], 0.42, 0.1);
    b.use(DARK);
    bar(wall, u, [2.3, 2.52], 0.24, 0.1);
  }

  for (const u of [0.72, 3.3, 6.27, 8.83])
    column(wall, u, [-0.35, 7.72], {
      tone: 0x4e4e4e,
      radius: 0.44,
      v: 0.22,
    });
  b.use(DEEP);

  for (const u of [0.72, 3.3, 6.27, 8.83])
    wall.block(around(u, 0.64), [DOWN, -0.35], 0.86);
}

/** A wing: windows two by two up it, and a dark foot with a door. */
function wing(
  wall: Elevation,
  glass: PaneBuilder,
  {
    top,
    pairs,
    floors,
    foot,
    small,
  }: {
    top: number;
    pairs: readonly [Span, Span];
    floors: readonly Span[];
    foot: number;
    /** A window over all the rest, one across both. */
    small?: Span;
  }
) {
  const { b, length } = wall;
  const whole: Span = [0, length];

  const holes = floors.flatMap((y, i) =>
    pairs.map((u): Opening => ({ u, y, rise: small || i ? 0 : 0.34 }))
  );

  const over: Opening[] = small
    ? [{ u: [pairs[0][0], pairs[1][1]], y: small }]
    : [];

  b.use(WALL);
  wall.skin(whole, [foot, top], 0.16, [...holes, ...over], 0.02);
  ends(wall, whole, [DOWN, top], 0.16);
  windows(wall, glass, [...holes, ...over], {
    v: 0.07,
    paint: SASH,
    meet: 0.6,
    frame: 0.05,
    lit: 0.4,
  });
  b.use(PALE);

  for (const [low] of [...floors, ...(small ? [small] : [])])
    wall.block(
      [pairs[0][0] - 0.1, pairs[1][1] + 0.1],
      [low - 0.24, low],
      0.3,
      0.1
    );
  ledge(wall, whole, [top - 0.4, top + 0.03], 0.3, 0.1);
  bar(wall, whole, [top - 1.5, top - 1.38], 0.21, 0.16);
  ledge(wall, whole, [foot - 0.35, foot], 0.34);

  const [l, r]: Span = [pairs[0][0] - 0.15, pairs[1][1] + 0.15];
  const door: Opening = { u: [l, r], y: [DOWN, 2.3] };
  const light: Opening = { u: [l, r], y: [2.6, foot - 1] };
  b.use(DARK);
  wall.skin(whole, [DOWN, foot - 0.3], 0.16, [door, light], 0.02);
  windows(wall, glass, [door, light], {
    v: 0.08,
    paint: DEEP,
    meet: 0,
    across: 2,
    lit: 0.8,
  });
}

/** The side over the low roofs next door, its letters and its hoarding. */
function northEast(b: ModelBuilder, glass: PaneBuilder) {
  const wall = frontage(b, [9, -6.1], [-0.9135, -0.4067], 18);

  // Each of its three walls is further back than the one below.
  const [low, middle, high] = [
    part(wall, [0, 17], -0.08),
    part(wall, [0, 17], -3.68),
    part(wall, [0, 17.6], -4.48),
  ];

  // Over the rows of windows that the block's drawn with, which aren't there.
  b.use(WALL);
  patch(low, [0, 8.42], [3, 24.4], 0.05);
  patch(middle, [0.24, 8.62], [24.4, 27.8], 0.05);
  patch(middle, [8.62, 17.1], [4.6, 27.8], 0.05);
  patch(high, [1.72, 17.6], [27.75, 33.4], 0.05);

  const look = {
    v: 0.1,
    paint: SASH,
    meet: 0.68,
    across: 3,
    frame: 0.06,
    lit: 0.35,
  };

  const grid = [
    [9.33, 11.73],
    [13.73, 16.13],
  ].flatMap((u) =>
    [
      [24.54, 26.4],
      [20.84, 23.04],
      [17.24, 19.44],
      [13.64, 15.84],
      [10.04, 12.34],
    ].map(([foot, top]): Opening => ({ u: [u[0], u[1]], y: [foot, top] }))
  );

  const wide: Opening[] = [
    ...grid,
    { u: [0.83, 3.03], y: [24.7, 26.4] },
    { u: [4.83, 7.03], y: [24.7, 26.4] },
  ];

  windows(middle, glass, wide, look);
  b.use(PALE);

  for (const { u, y } of wide)
    middle.block([u[0] - 0.12, u[1] + 0.12], [y[0] - 0.24, y[0]], 0.2);
  ledge(middle, [0.24, 17.2], [27.62, 27.86], 0.2);
  b.use(DEEP);

  // The board on the lowest one, and its lamps.
  low.block([1.73, 7.33], [15.24, 22.94], 0.16);
  b.use(0x666666);

  for (const u of [2.75, 5.45])
    low.block(around(u, 0.04), [22.94, 23.5], 0.75, 0);
  b.use(0x808080, 0xc0c0c0);

  for (const u of [2.75, 5.45])
    low.block(around(u, 0.24), [23.42, 23.5], 0.85, 0.6);
  b.use(PALE);
  ledge(low, [-0.02, 8.4], [24.3, 24.58], 0.16);

  const four = [2.4, 6.55, 10.85, 15.2].map((u): Opening => ({
    u: around(u, 0.62),
    y: [28.75, 30.75],
    rise: 0.62,
  }));

  for (const [i, hole] of four.entries()) {
    windows(high, glass, [hole], { ...look, across: 2, seed: i * 5 + 1 });
    b.use(PALE);
    high.band(head(hole), 0.12, 0.16);
    high.block([hole.u[0] - 0.12, hole.u[1] + 0.12], [28.55, 28.75], 0.18);
  }

  // The floor on the roof, glass from end to end under a roof that sails out.
  const strip = lights([1.95, 17.4], 6, 0.3).map((u): Opening => ({
    u,
    y: [31.75, 33.05],
  }));

  windows(high, glass, strip, { ...look, meet: 0, across: 4, lit: 0.6 });
  b.use(DARK);
  high.block([1.3, 18.2], [33.3, 33.62], 0.95, -0.4);

  // Pipes down it.
  b.use(PIER);

  for (const [u, foot, top] of [
    [4.4, 28, 31.6],
    [9.0, 28, 30.4],
    [17.05, 28, 31.6],
  ])
    high.block(around(u, 0.05), [foot, top], 0.13);
}

/** Its back and its other side: plain walls, with the windows of its rooms. */
function behind(b: ModelBuilder, glass: PaneBuilder) {
  const look = { v: 0.2, paint: SASH, meet: 0.66, frame: 0.05, lit: 0.35 };

  const heights: Span[] = [
    [25.5, 27.6],
    [21.9, 24.0],
    [18.25, 20.4],
    [14.75, 16.8],
    [11.15, 13.4],
    [7.4, 9.4],
  ];

  const back = frontage(b, [-10.7, -6.7], [-0.411, 0.9117], 6.7);

  b.use(WALL);
  patch(back, [0, 6.76], [2.8, 33.45], 0.15);

  const rooms = heights.flatMap((y): Opening[] => [
    { u: [1.45, 2.5], y },
    { u: [4.05, 5.65], y },
  ]);

  windows(back, glass, rooms, { ...look, across: 2 });

  const wing = frontage(b, [-9.3, 1.4], [-0.404, 0.9148], 4.7);

  const pairs = [
    [21.5, 23.6],
    [18.1, 20.1],
    [14.5, 16.5],
    [11.1, 13.0],
  ].flatMap(([foot, top]): Opening[] => [
    { u: [0.9, 1.8], y: [foot, top] },
    { u: [2.7, 3.55], y: [foot, top] },
  ]);

  b.use(WALL);
  patch(wing, [0, 4.7], [0, 33.05], 0.12);

  const wide = [32.1, 29.3, 25.8].map((foot): Opening => ({
    u: [1.2, 3.0],
    y: [foot, foot + 0.95],
  }));

  windows(wing, glass, [...pairs, ...wide], look);

  const side = frontage(b, [-13.4, -0.6], [0.9133, 0.4076], 10);

  b.use(WALL);
  patch(side, [0.5, 9.5], [0, 33.45], 0.14);

  const few = [
    [23.3, 25.2],
    [20.0, 21.8],
    [16.0, 18.0],
    [12.4, 14.3],
  ].flatMap(([foot, top]): Opening[] => [
    { u: [1.8, 3.1], y: [foot, top] },
    { u: [3.7, 4.4], y: [foot, top] },
  ]);

  windows(side, glass, few, look);
  b.use(PALE);

  for (const [wall, holes, out] of [
    [back, rooms, 0.3],
    [wing, pairs, 0.3],
    [side, few, 0.3],
  ] as const)
    for (const { u, y } of holes)
      wall.block([u[0] - 0.08, u[1] + 0.08], [y[0] - 0.18, y[0]], out);
}

export const cambridgePostOffice: Civic = {
  id: "cambridge-post-office",
  name: "Cambridge Terrace Post Office",
  osm: 919975138,
  site: [1749299.5, 5427006.9, 5.2],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    const wall = frontage(b, [1.3, 11], [0.4064, -0.9137], 18.7);
    tower(part(wall, [4.39, 13.94], 0.5), glass);

    wing(part(wall, [0, 4.36], -0.13), glass, {
      top: 27.8,
      pairs: [
        [1.1, 1.95],
        [2.15, 3.0],
      ],
      floors: [
        [20.67, 22.67],
        [17.17, 18.87],
        [13.57, 15.37],
        [10.17, 11.87],
        [6.4, 8.1],
      ],
      foot: 5.7,
      small: [24.37, 25.57],
    });
    wing(part(wall, [14.95, 18.67], 0.12), glass, {
      top: 24.54,
      pairs: [
        [0.72, 1.45],
        [1.62, 2.35],
      ],
      floors: [
        [20.87, 22.87],
        [17.37, 19.37],
        [13.77, 15.67],
        [10.37, 12.27],
        [6.4, 8.4],
      ],
      foot: 5.7,
    });

    // The roof floor's front, over the tower.
    const attic = part(wall, [4.8, 14.6], -1.12);

    const strip: Opening[] = [
      { u: [2.8, 4.3], y: [31.75, 33.05] },
      { u: [5.4, 8.7], y: [31.75, 33.05] },
    ];

    windows(attic, glass, strip, { v: 0.1, paint: SASH, meet: 0, across: 3 });
    b.use(DARK);
    attic.block([-0.1, 10.4], [33.35, 33.62], 0.7, -0.4);
    northEast(b, glass);
    behind(b, glass);

    return { solid: b.build(), glass: glass.build() };
  },
};
