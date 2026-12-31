import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { type Elevation, head, type Opening, type Span } from "./elevation";
import { around, arched, bar, ends, lights, patch } from "./officeFronts";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";
import { frontage, hangingSign, ledge, windows } from "./warehouseParts";

// The produce warehouses of 1906 on the corner of Allen and Wakefield Streets:
// two that stand as one, plain piers with windows between them for two floors
// over dark shops, and a top floor of glass and open terraces, added when they
// were made over in the 1990s. The Indian restaurant Masala has the south half.
//
// The council's block has the walls and roofs. Both fronts were measured off
// its aerial photos (2022), and look as they do in the agent's photos for a
// lease (Tommy's, 2025) and elphix's from the street (2021).
//
// Guessed: how far things stand out, and what's behind the shops' glass, apart
// from the paned windows and the arch over the corner door. The offices' board
// on the Wakefield Street side and the café's little signs are left blank.

const WHITE = 0xb8b8b8;
const PALE = 0xa6a6a6;
const GREY = 0x8e8e8e;
const LEDGE = 0xb0b0b0;
const DARK = 0x525252;
const PLINTH = 0x5c5c5c;
const DEEP = 0x404040;
const FRAME = 0xc0c0c0;
const TIMBER = 0x767676;

const DOWN = -0.9;
const FACE = 0.16;
const PIER = 0.34;

const UPPER: Span = [9.3, 11.25];
const LOWER: Span = [6.05, 7.95];
const BAND: Span = [11.6, 12.55];
const LIGHTS: Span = [13.42, 14.38];

/** Where the restaurant's half ends, and the plainer half begins. */
const JOIN = 18.2;

interface Front {
  /** The middles of its piers, and half of how wide they are. */
  piers: readonly number[];
  half: number;
  /** One floor's windows along it, and how many sashes each has. */
  rows: readonly (readonly [span: Span, sashes: number])[];
  span: Span;
  wall: number;
  pier: number;
  spandrel: number;
}

const MASALA: Front = {
  piers: [0.43, 3.78, 7.33, 10.93, 14.63, 17.93],
  half: 0.27,
  rows: [0.43, 3.78, 7.33, 10.93, 14.63].flatMap((u, i, all) => {
    const next = all[i + 1] ?? 17.93;

    return lights([u + 0.45, next - 0.45], 2, 0.5).map(
      (span) => [span, 1] as const
    );
  }),
  span: [0, JOIN],
  wall: WHITE,
  pier: WHITE,
  spandrel: GREY,
};

const NORTH: Front = {
  piers: [18.5, 22.18, 25.73, 29.33, 33.03, 36.73, 40.28, 42.1],
  half: 0.36,
  rows: [
    [[19.5, 20.45], 1],
    [[22.83, 25.1], 2],
    [[26.4, 28.66], 2],
    [[30.05, 32.3], 2],
    [[33.75, 36.0], 2],
    [[37.38, 39.62], 2],
    [[40.82, 41.66], 1],
  ],
  span: [JOIN, 42.34],
  wall: GREY,
  pier: PALE,
  spandrel: GREY,
};

const WAKEFIELD: Front = {
  piers: [0.26, 2.2, 4.6, 8.72, 12.95, 14.92],
  half: 0.28,
  rows: [
    [[0.8, 1.68], 1],
    [[2.92, 3.88], 1],
    [[5.25, 8.02], 3],
    [[9.55, 12.3], 3],
    [[13.55, 14.4], 1],
  ],
  span: [0, 15.19],
  wall: GREY,
  pier: PALE,
  spandrel: GREY,
};

function floors(wall: Elevation, glass: PaneBuilder, front: Front) {
  const { b } = wall;
  const { piers, half, rows, span } = front;

  const holes = rows.flatMap(([u]): Opening[] => [
    { u, y: UPPER },
    { u, y: LOWER },
  ]);

  b.use(front.wall);
  wall.skin(span, [5.2, BAND[1] + 0.05], FACE, holes, 0.02);

  for (const [u, sashes] of rows)
    for (const y of [UPPER, LOWER])
      for (const [i, part] of lights(u, sashes, 0.12).entries()) {
        windows(wall, glass, [{ u: part, y }], {
          v: 0.07,
          paint: FRAME,
          meet: 0.52,
          frame: 0.07,
          lit: 0.4,
        });

        if (!i) continue;
        b.use(FRAME);
        wall.block(around(part[0] - 0.06, 0.07), y, 0.13, 0.03, "upright");
      }

  for (const [u] of rows)
    for (const [low, high] of [UPPER, LOWER]) {
      b.use(LEDGE);
      wall.moulding(
        [u[0] - 0.1, u[1] + 0.1],
        [
          [FACE, low - 0.24],
          [FACE + 0.14, low - 0.2],
          [FACE + 0.14, low - 0.1],
          [0.08, low + 0.05],
        ]
      );
      b.use(front.spandrel);
      patch(wall, [u[0] - 0.05, u[1] + 0.05], [high + 0.06, high + 0.16], 0.19);
    }

  if (front.spandrel !== front.wall) {
    b.use(front.spandrel);

    for (const [i, u] of piers.entries())
      if (i)
        patch(
          wall,
          [piers[i - 1] + half, u - half],
          [8.12, 8.95],
          FACE + 0.012
        );
  }

  b.use(front.pier);

  for (const u of piers) wall.block(around(u, half), [5.3, 11.7], PIER, 0.1);
  bar(wall, span, BAND, PIER, 0.1);
}

/** The cornice and the floor over it: windows, and terraces with a rail. */
function topFloor(
  wall: Elevation,
  glass: PaneBuilder,
  shut: readonly (readonly [span: Span, panes: number])[],
  open: readonly Span[]
) {
  const { b, length } = wall;
  const whole: Span = [0, length];

  b.use(WHITE);
  wall.skin(
    whole,
    [13.1, 14.52],
    0.22,
    [...shut.map(([u]) => u), ...open].map((u) => ({ u, y: LIGHTS })),
    0.02
  );

  for (const [u, panes] of shut)
    windows(wall, glass, [{ u, y: LIGHTS }], {
      v: 0.07,
      paint: FRAME,
      meet: 0.7,
      across: panes,
      frame: 0.06,
      lit: 0.5,
    });

  for (const u of open) {
    b.use(DEEP, 0x181818);
    patch(wall, u, LIGHTS, 0.03);
    b.use(0x747474);
    patch(wall, u, [14.12, LIGHTS[1]], 0.035);
    b.use(0x8a8a8a);
    bar(wall, u, [13.8, 13.85], 0.2, 0.15);
  }

  b.use(DARK);
  ledge(wall, [-0.02, length + 0.02], [12.55, 13.16], 0.74, 0.1);
  b.use(LEDGE);
  wall.face(
    [
      [0, 13.17, 0.2],
      [length, 13.17, 0.2],
      [length, 13.17, 0.72],
      [0, 13.17, 0.72],
    ],
    [0, 1, 0]
  );
}

/** Masala's front: a long board, and doors that fold back. */
function masala(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;
  const span: Span = [0, JOIN];

  const bays = MASALA.piers
    .slice(1)
    .map((u, i): Span => [MASALA.piers[i] + 0.4, u - 0.4]);

  const holes = bays.map((u): Opening => ({ u, y: [DOWN, 3.75] }));
  b.use(DARK);
  wall.skin(span, [DOWN, 4.5], FACE, holes, 0.02);

  for (const [i, u] of bays.entries()) {
    const kind = { v: 0.08, paint: TIMBER, frame: 0.09, lit: 1, glow: 0x74 };
    windows(wall, glass, [{ u, y: [3.0, 3.75] }], {
      ...kind,
      meet: 0,
      across: 4,
    });

    for (const [k, leaf] of lights(u, 4, 0.04).entries()) {
      const middle = i === 2 && (k === 1 || k === 2);
      windows(wall, glass, [{ u: leaf, y: [middle ? 0.15 : 0.75, 2.92] }], {
        ...kind,
        meet: 0,
      });

      if (middle) continue;
      b.use(TIMBER);
      patch(wall, leaf, [DOWN, 0.75], 0.09);
    }
  }

  for (const u of MASALA.piers) {
    b.use(DARK);
    wall.block(around(u, 0.33), [DOWN, 4.35], 0.42, 0, "upright");
    b.use(PLINTH);
    wall.block(around(u, 0.39), [DOWN, 0.55], 0.5);
    wall.block(around(u, 0.39), [3.95, 4.2], 0.5);
    b.use(0x808080, 0xffffff);
    wall.block(around(u, 0.07), [2.9, 3.12], 0.56, 0.42);
  }

  b.use(0x7e7e7e);
  wall.block([-0.02, JOIN - 0.05], [4.3, 5.3], 0.6, 0.1);
  b.use(0x5e5e5e);
  bar(wall, [-0.04, JOIN - 0.03], [5.28, 5.4], 0.68, 0.1);
}

/** The dark street floor of the rest, all but its windows and doors. */
function base(
  wall: Elevation,
  span: Span,
  piers: readonly number[],
  holes: Opening[]
) {
  const { b } = wall;
  b.use(DARK);
  wall.skin(span, [DOWN, 5.05], FACE, holes, 0.02);
  b.use(0x747474);
  ledge(wall, span, [4.98, 5.4], 0.6, 0.1);

  for (const u of piers) {
    b.use(DARK);
    wall.block(around(u, 0.4), [DOWN, 4.6], 0.42, 0, "upright");
    b.use(PLINTH);
    wall.block(around(u, 0.46), [DOWN, 0.6], 0.5);
    wall.block(around(u, 0.46), [4.3, 4.6], 0.5);
  }
}

/** Windows with white bars, as the café and the shop beside it have. */
const paned = (wall: Elevation, glass: PaneBuilder, holes: Opening[]) => {
  for (const hole of holes) {
    const wide = hole.u[1] - hole.u[0];
    windows(wall, glass, [hole], {
      v: 0.07,
      paint: FRAME,
      meet: 0.7,
      across: Math.max(1, Math.round(wide / 0.8)),
      frame: 0.08,
      lit: 1,
      glow: 0x90,
    });
    wall.b.use(PLINTH);
    ledge(
      wall,
      [hole.u[0] - 0.25, hole.u[1] + 0.25],
      [hole.y[0] - 0.3, hole.y[0]],
      0.32,
      0.1
    );
  }
};

function allenStreet(b: ModelBuilder, glass: PaneBuilder) {
  const wall = frontage(b, [4.76, 22.72], [0.4263, -0.9046], 42.34);
  floors(wall, glass, MASALA);
  floors(wall, glass, NORTH);
  topFloor(
    wall,
    glass,
    [
      [[0.65, 2.85], 3],
      [[3.4, 6.8], 5],
      [[7.45, 10.45], 4],
      [[14.65, 16.85], 3],
      [[18.65, 21.05], 3],
      [[25.65, 28.25], 3],
      [[29.35, 31.85], 3],
      [[33.05, 35.25], 3],
    ],
    [
      [10.95, 14.05],
      [21.6, 24.85],
      [35.85, 38.95],
      [40.05, 41.6],
    ]
  );
  masala(wall, glass);

  const lit: Opening[] = [
    { u: [30.0, 32.4], y: [0.95, 3.95] },
    { u: [33.7, 36.1], y: [0.95, 3.95] },
    { u: [37.4, 39.6], y: [0.95, 3.95] },
  ];

  const doors: Opening[] = [
    { u: [19.35, 21.2], y: [DOWN, 3.7] },
    { u: [22.8, 25.1], y: [DOWN, 3.7] },
    { u: [26.4, 28.65], y: [DOWN, 3.7] },
  ];

  // The corner's door is set back at a slant, under an arch.
  const corner: Opening = { u: [40.8, 42.12], y: [DOWN, 3.9], rise: 0.5 };
  base(wall, [JOIN, wall.length], NORTH.piers.slice(1, -1), [
    ...lit,
    ...doors,
    corner,
  ]);
  paned(wall, glass, lit);
  b.use(DEEP);

  for (const { u, y } of doors) patch(wall, u, y, 0.04);
  b.use(0x4e4e4e);
  const shutter = doors[1].u;

  for (let y = -0.5; y < 3.5; y += 0.2)
    bar(wall, [shutter[0] + 0.1, shutter[1] - 0.1], [y, y + 0.12], 0.08, 0.04);
  windows(
    wall,
    glass,
    [
      { u: [19.6, 20.95], y: [0.2, 2.5] },
      { u: [19.6, 20.95], y: [2.65, 3.5] },
      { u: [26.65, 28.4], y: [0.2, 2.5] },
      { u: [26.65, 28.4], y: [2.65, 3.5] },
    ],
    { v: 0.1, paint: DARK, meet: 0, across: 2, lit: 1, glow: 0x74 }
  );

  arched(wall, glass, corner, 0.06, DARK, { across: 1, lit: 1, glow: 0x50 });
  b.use(TIMBER);
  bar(wall, corner.u, [2.5, 2.66], 0.12, 0.06);

  for (const u of [40.9, 41.46, 42.02])
    wall.block(around(u, 0.06), [DOWN, 2.5], 0.12, 0.06, "upright");
  patch(wall, [40.96, 41.4], [DOWN, 2.5], 0.08);
  b.use(PLINTH);
  wall.band(head(corner), 0.2, 0.3, 0.1);
  hangingSign(wall, [19.0, 2.9], {
    from: 0.5,
    wide: 0.7,
    tall: 0.5,
    board: 0x9c9c9c,
  });

  // The parapet that rises where the two halves meet.
  b.use(WHITE);
  ends(wall, [0, wall.length], [5.2, 14.5], 0.2);
  b.use(DARK);
  ends(wall, [0, wall.length], [DOWN, 5.2], FACE);
}

function wakefieldStreet(b: ModelBuilder, glass: PaneBuilder) {
  const wall = frontage(b, [22.81, -15.59], [-0.9045, -0.4265], 15.19);
  floors(wall, glass, WAKEFIELD);
  topFloor(
    wall,
    glass,
    [
      [[5.2, 8.05], 3],
      [[9.45, 12.05], 3],
    ],
    [
      [0.55, 1.95],
      [2.65, 4.2],
      [13.2, 14.5],
    ]
  );

  const lit: Opening[] = [
    { u: [2.85, 3.9], y: [1.45, 3.9] },
    { u: [5.25, 8.05], y: [1.45, 3.9] },
    { u: [9.4, 12.25], y: [1.45, 3.9] },
  ];

  const door: Opening = { u: [13.55, 14.5], y: [DOWN, 3.2] };
  base(wall, [0, wall.length], WAKEFIELD.piers.slice(1), [...lit, door]);
  paned(wall, glass, lit);
  b.use(DEEP);
  patch(wall, door.u, door.y, 0.05);
  b.use(PLINTH);
  wall.block([1.8, 13.3], [DOWN, 0.25], 0.36);

  // A pale diamond on each of three piers.
  b.use(FRAME);

  for (const u of [4.6, 8.72, 12.95])
    wall.shape(
      [
        [u, 2.2],
        [u + 0.17, 2.42],
        [u, 2.64],
        [u - 0.17, 2.42],
      ],
      0.45,
      0.42
    );

  // The offices' board, and signs that hang out over the footpath.
  b.use(0x5a5a5a);
  wall.block([0.1, 5.1], [11.62, 12.5], 0.44, 0.3);

  for (const u of [0.55, 4.6, 12.95])
    hangingSign(wall, [u, 3.1], {
      from: 0.55,
      wide: 0.5,
      tall: 1.5,
      board: 0x464646,
    });
  b.use(0x9a9a9a);

  // Two air conditioners on the ledge.
  for (const u of [10.75, 11.9])
    wall.block(around(u, 0.42), [5.42, 6.02], 0.66, 0.2);
  b.use(PALE);
  ends(wall, [0, wall.length], [5.2, 14.5], 0.2);
  b.use(DARK);
  ends(wall, [0, wall.length], [DOWN, 5.2], FACE);
}

/** The backs, over the car park, and what's on the roof. */
function behind(b: ModelBuilder, glass: PaneBuilder) {
  const look = { v: 0.1, paint: FRAME, meet: 0.5, frame: 0.08, lit: 0.35 };
  const main = frontage(b, [8.5, -22.3], [-0.407, 0.9134], 31);

  const high = [7.7, 11.2, 15.6, 18.2, 29.6].map((u): Opening => ({
    u: around(u, 0.52),
    y: [12.9, 14.15],
  }));

  windows(main, glass, high, look);
  windows(
    main,
    glass,
    [
      { u: [25.8, 26.8], y: [9.9, 11.4] },
      { u: [25.8, 26.8], y: [6.5, 8.0] },
    ],
    look
  );
  b.use(DARK);

  for (const y of [
    [12.6, 14.4],
    [9.4, 11.1],
    [6.0, 7.8],
  ] satisfies Span[])
    patch(main, [23.0, 24.1], y, 0.04);
  b.use(0x7a7a7a);

  for (const y of [12.2, 8.9, 5.6])
    main.block([22.6, 24.6], [y, y + 0.1], 1.1, 0);

  const wing = frontage(b, [-12.2, 1.7], [-0.4077, 0.9131], 17.5);

  windows(
    wing,
    glass,
    [3.55, 7.35, 10.55].map((u): Opening => ({
      u: around(u, 0.55),
      y: [12.9, 14.15],
    })),
    { ...look, v: 0.18 }
  );

  // Louvres round the plant on the roof.
  b.use(0x7c7c7c);

  for (const [side, wide] of [
    [frontage(b, [4.7, 5.9], [0.4058, -0.914], 5.9), 5.7],
    [frontage(b, [4.8, -0.1], [-0.4061, 0.9138], 4.9), 4.8],
  ] as const)
    for (let y = 16.2; y < 19; y += 0.42)
      bar(side, [0.2, wide], [y, y + 0.16], 0.09, 0.0);
}

export const allenWarehouses: Civic = {
  id: "allen-warehouses",
  name: "Allen Street Warehouses",
  osm: 292242006,
  site: [1749234.5, 5427224.1, 2],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    allenStreet(b, glass);
    wakefieldStreet(b, glass);
    behind(b, glass);

    return { solid: b.build(), glass: glass.build() };
  },
};
