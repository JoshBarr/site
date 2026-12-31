import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { course, pediment } from "./cubaParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { around, bar, ends, lights, patch, rim, sheet } from "./officeFronts";
import type { Place } from "./plan";
import { board, PaneBuilder } from "./shapes";
import { wire } from "./teAroParts";
import type { Civic } from "./types";
import { hangingSign, ledge, part, windows } from "./warehouseParts";

// The black building of 1907 on the corner of Courtenay Place and Blair Street,
// with the bar Hummingbird at its foot: a tall plaster floor with a gable over
// the middle of it, a glass floor set back on top with a barrel vault at each
// street, and a flat verandah hung on rods round the corner.
//
// It was in scaffolding when the council flew over (2022), so its block has a
// box of that round it. All of it's made here instead, on the lines of the
// block's own walls behind the scaffolding, from the agent's photos for a sale
// (CBRE, 2025): two from a drone, one of the corner and one under the verandah.
//
// Guessed: how far the front is out from the glass floor, everything at the
// street past the corner shopfront, and the rooms behind the glass.

const BLACK = 0x484848;
const TRIM = 0x505050;
const DEEP = 0x3e3e3e;
const SASH = 0x9c9c9c;
const ROOF = 0x868686;
const PALE = 0xa2a2a2;
const TIMBER = 0x747474;
const TILE = 0x5c5c5c;
const STEEL = 0x565656;
const UNIT = 0xa8a8a8;

const DOWN = -1.0;

/** The parapet's top, and the deck behind it that the glass floor stands on. */
const TOP = 9.4;
const DECK = 9.16;

/** The underside of the first floor, over the shops. */
const CEILING = 3.85;

// Its corners on plan: Courtenay Place's from west to east, then Blair Street's
// far end, and the back.
const WEST: Place = [-10.9, 13.1];
const CORNER: Place = [2.1, 16.28];
const NORTH: Place = [11.8, -6.15];
const BACK: Place = [0.4, -11.8];

/** A barrel vault over a box with a wide window, out from the glass floor. */
function vault(
  wall: Elevation,
  glass: PaneBuilder,
  span: Span,
  { out, back, rise }: { out: number; back: number; rise: number }
) {
  const { b } = wall;
  const front = part(wall, span, out);
  const wide = front.length;
  const spring = 12.0;

  const arc = (reach: number, tall: number) =>
    Array.from({ length: 13 }, (_, i): Span => {
      const angle = (i / 12) * Math.PI;

      return [
        wide / 2 - Math.cos(angle) * reach,
        spring + Math.sin(angle) * tall,
      ];
    });

  const pane: Opening = { u: [0.55, wide - 0.55], y: [9.75, 11.7] };
  b.use(BLACK);
  front.skin([0, wide], [DECK, spring], 0, [pane], -0.14);
  windows(front, glass, [pane], {
    v: -0.1,
    paint: SASH,
    meet: 0,
    across: 2,
    frame: 0.05,
    lit: 0.7,
  });

  for (const [u, side] of [
    [0, -1],
    [wide, 1],
  ])
    front.face(
      [
        [u, DECK, 0],
        [u, DECK, -out],
        [u, spring, -out],
        [u, spring, 0],
      ],
      [side, 0, 0]
    );

  // Glass in its head too, with bars like a fan's.
  const fan = arc(wide / 2 - 0.35, rise - 0.3);
  sheet(front, arc(wide / 2, rise), -0.04);
  b.use(0x3a3a3a, 0x3c3c3c);
  sheet(front, fan, -0.02);
  b.use(SASH);
  rim(front, fan, 0.05, 0);

  for (const i of [3, 6, 9]) {
    const [u, y] = fan[i];
    rim(
      front,
      [
        [wide / 2 + (u - wide / 2) * 0.1, spring + 0.02],
        [u, y],
      ],
      0.04,
      0
    );
  }

  bar(front, [0.2, wide - 0.2], [spring - 0.06, spring + 0.06], 0.04, -0.1);
  b.use(TRIM);
  front.band(arc(wide / 2 + 0.05, rise), 0.14, 0.32, -out - back);
}

/** The glass floor: its windows, its posts, its two vaults and its roof. */
function glassFloor(b: ModelBuilder, glass: PaneBuilder) {
  const south = new Elevation(b, [-10.4, 11.6], [1.5, 14.2]);
  const east = new Elevation(b, [1.5, 14.2], [10.9, -7]);

  const look = { v: -0.09, paint: BLACK, frame: 0.07, lit: 0.6 };

  for (const [wall, holes] of [
    [
      south,
      [
        { u: [0.9, 3.7], y: [9.6, 12.1] },
        { u: [8.5, 11.6], y: [9.6, 12.1] },
      ],
    ],
    [
      east,
      [
        { u: [0.7, 2.1], y: [9.6, 12.1] },
        { u: [3.2, 7.7], y: [9.7, 12.05] },
        { u: [8.3, 11.9], y: [9.7, 12.05] },
        { u: [16.2, 18.4], y: [9.7, 12.05] },
        { u: [18.9, 22.5], y: [9.7, 12.05] },
      ],
    ],
  ] satisfies [Elevation, Opening[]][]) {
    b.use(BLACK);
    wall.skin([0, wall.length], [DECK - 0.1, 12.4], 0, holes, -0.12);

    for (const hole of holes)
      windows(wall, glass, [hole], {
        ...look,
        meet: hole.u[1] - hole.u[0] < 1.6 ? 0 : 0.64,
        across: Math.max(1, Math.round((hole.u[1] - hole.u[0]) / 0.85)),
      });
  }

  vault(south, glass, [4.02, 8.12], { out: 1.45, back: 3.6, rise: 1.35 });
  vault(east, glass, [12.36, 15.75], { out: 0.84, back: 3.6, rise: 1.4 });

  // Steel posts in front of the glass, with rails to the eaves.
  b.sides = 6;

  for (const u of [2.75, 7.95, 11.95, 16.05, 18.65, 22.1]) {
    b.use(BLACK);
    b.cylinder(east.at([u, DECK, 0.6]), east.at([u, 12.35, 0.6]), 0.1);
    wire(b, east.at([u, 12.2, 0.6]), east.at([u, 12.45, -0.1]), 0.05);
  }

  for (const [l, r] of [
    [2.75, 7.95],
    [7.95, 11.95],
    [16.05, 22.1],
  ])
    wire(b, east.at([l, 12.1, 0.6]), east.at([r, 12.1, 0.6]), 0.05);
  wire(b, east.at([8.1, 9.8, 0.6]), east.at([11.8, 12.0, 0.6]), 0.03);

  // The roof falls a little to Blair Street.
  const [p, q, r, s]: Vec[] = [
    [-10.5, 12.72, 11.75],
    [1.62, 12.5, 14.45],
    [11.15, 12.48, -6.9],
    [0.5, 12.72, -11.7],
  ];

  b.use(ROOF);
  b.polygon([0, 0, 0], [p, q, r]);
  b.polygon([0, 0, 0], [p, r, s]);
  b.use(TRIM);
  bar(south, [0, south.length + 0.2], [12.32, 12.6], 0.2);
  bar(east, [-0.2, east.length], [12.32, 12.56], 0.22);

  // An air conditioner on the deck, a dish, and the chimney at the back.
  b.use(UNIT);
  south.block([0.35, 1.3], [DECK, 9.95], 0.75, 0.35);
  b.use(0x6e6e6e);
  board(b, [-3.6, -1.1], [-2.7, -3.1], [12.3, 14.2], 0.9);
  b.use(PALE);
  board(b, [-3.65, -1.0], [-2.65, -3.2], [14.2, 14.38], 1.05);
}

/** Two sashes under two little arches, or three under one flat hood. */
function group(
  wall: Elevation,
  glass: PaneBuilder,
  holes: readonly Opening[],
  arches: boolean
) {
  const { b } = wall;
  const [l, r] = [holes[0].u[0], holes[holes.length - 1].u[1]];

  for (const hole of holes)
    windows(wall, glass, [hole], {
      v: -0.13,
      paint: SASH,
      meet: 0.5,
      frame: 0.05,
      lit: 0.5,
    });

  b.use(TRIM);
  wall.block([l - 0.3, r + 0.3], [4.72, 4.94], 0.16, 0);

  for (const u of [l - 0.16, r + 0.16])
    wall.block(around(u, 0.11), [4.94, 7.3], 0.1, 0);
  ledge(wall, [l - 0.32, r + 0.32], [7.22, 7.46], 0.2, 0);

  if (!arches) {
    ledge(wall, [l - 0.2, r + 0.2], [7.6, 7.84], 0.2, 0);

    return;
  }

  for (const { u } of holes) {
    const middle = (u[0] + u[1]) / 2;

    const line = Array.from({ length: 9 }, (_, i): Span => {
      const angle = (i / 8) * Math.PI;

      return [middle - Math.cos(angle) * 0.56, 7.44 + Math.sin(angle) * 0.4];
    });

    b.use(DEEP);
    sheet(wall, line, 0.02);
    b.use(TRIM);
    wall.band(line, 0.13, 0.17, 0);
  }
}

/** The black walls over the verandah, along both streets. */
function upperWalls(b: ModelBuilder, glass: PaneBuilder) {
  const south = new Elevation(b, WEST, CORNER);
  const east = new Elevation(b, CORNER, NORTH);

  /** Where Blair Street's older, plainer half starts. */
  const join = 13.3;

  const pairs = [
    [1.5, 3.6],
    [9.8, 11.9],
  ].map((span) =>
    lights([span[0], span[1]], 2, 0.34).map((u): Opening => ({
      u,
      y: [4.95, 7.1],
    }))
  );

  const three: Opening[] = [
    { u: [5.45, 5.85], y: [4.95, 7.1] },
    { u: [6.1, 7.3], y: [4.95, 7.1] },
    { u: [7.55, 7.95], y: [4.95, 7.1] },
  ];

  b.use(BLACK);
  south.skin(
    [0, south.length],
    [CEILING, TOP],
    0,
    [...pairs.flat(), ...three],
    -0.18
  );

  for (const pair of pairs) group(south, glass, pair, true);
  group(south, glass, three, false);
  pediment(south, [4.45, 8.95], [8.95, 10.2], {
    v: 0.12,
    back: -0.3,
    out: 0.3,
    thick: 0.32,
    tone: TRIM,
    field: DEEP,
  });

  const few = [
    [5.7, 6.4],
    [9.1, 9.8],
    [11.7, 12.6],
  ].map(([l, r]): Opening => ({ u: [l, r], y: [5.2, 7.15] }));

  b.use(BLACK);
  east.skin([0, join], [CEILING, TOP], 0, few, -0.18);
  windows(east, glass, few, { v: -0.13, paint: BLACK, meet: 0.5, lit: 0.4 });

  const wide = [
    [14.25, 16.4],
    [17.3, 19.15],
    [20.05, 21.65],
    [22.5, 23.9],
  ].map(([l, r]): Opening => ({ u: [l, r], y: [5.2, 7.15] }));

  b.use(BLACK);
  east.skin([join, east.length], [CEILING, 9.28], -0.1, wide, -0.28);
  windows(east, glass, wide, {
    v: -0.23,
    paint: BLACK,
    meet: 0.68,
    across: 3,
    lit: 0.6,
  });
  b.use(TRIM);

  for (const u of [13.6, 16.85, 19.6, 22.08, 24.25])
    east.block(around(u, 0.24), [CEILING, 9.1], 0.06, -0.1);
  bar(east, [join, east.length], [7.75, 7.95], 0.0, -0.1);
  bar(east, [join, east.length], [9.08, 9.34], 0.1, -0.35);

  // Mouldings right round the corner, as far as the older half.
  const line: Place[] = [WEST, CORNER, east.place(join, 0)];
  course(b, line, [
    [0, 7.98],
    [0.07, 8.0],
    [0.07, 8.12],
    [0, 8.16],
  ]);
  course(b, line, [
    [0, 8.3],
    [0.12, 8.36],
    [0.14, 8.52],
    [0.34, 8.62],
    [0.44, 8.76],
    [0.44, 8.86],
    [0, 8.98],
  ]);
  course(b, line, [
    [0, 9.2],
    [0.09, 9.22],
    [0.09, TOP],
    [-0.34, TOP + 0.02],
  ]);

  // Air conditioners along the verandah's roof.
  for (const [u, low, tall, half] of [
    [8.7, 4.32, 1.35, 0.42],
    [10.7, 4.32, 1.5, 0.45],
    [11.75, 4.32, 1.5, 0.45],
    [14.6, 4.35, 1.3, 0.42],
    [17.7, 4.7, 0.75, 0.46],
    [19.55, 4.32, 0.5, 0.42],
    [21.5, 4.7, 0.72, 0.42],
  ]) {
    b.use(UNIT);
    east.block(around(u, half), [low, low + tall], 0.62, 0.26);
    b.use(0x6a6a6a);

    for (const y of tall > 1
      ? [low + tall * 0.27, low + tall * 0.73]
      : [low + tall / 2])
      east.disc(u - half * 0.1, y, Math.min(half, tall / 2) * 0.72, 0.625, {
        sides: 9,
      });
  }

  b.use(0x5c5c5c);
  b.polygon(
    [0, 0, 0],
    [WEST, CORNER, NORTH, BACK].map(([x, z]): Vec => [x, DECK, z])
  );
}

/** A length of the bar's shopfront: tiles, glass, and lozenges of lead over. */
function shopfront(e: Elevation, glass: PaneBuilder, seed: number) {
  const { b, length } = e;
  const span: Span = [0, length];
  b.use(TILE);
  patch(e, span, [DOWN, 0.72], 0);
  b.use(TIMBER);
  bar(e, span, [0.72, 0.8], 0.05, -0.05);
  bar(e, span, [2.74, 2.84], 0.05, -0.05);
  bar(e, span, [3.56, 3.66], 0.05, -0.05);
  b.use(BLACK);
  patch(e, span, [3.66, CEILING + 0.05], 0);
  e.glaze(
    glass,
    { u: span, y: [0.8, 2.74] },
    { v: -0.02, across: 1, lit: 1, glow: 0x7c, seed }
  );
  b.use(0x929292, 0x6a6a6a);
  patch(e, span, [2.84, 3.56], -0.01);
  b.use(0x5a5a5a);
  const n = Math.max(1, Math.round(length / 0.32));

  for (let i = 0; i < n; i++) {
    const [l, r] = [i, i + 1].map((k) => (length * k) / n);
    rim(
      e,
      [
        [l, 2.84],
        [r, 3.56],
      ],
      0.016,
      0
    );
    rim(
      e,
      [
        [l, 3.56],
        [r, 2.84],
      ],
      0.016,
      0
    );
  }
}

/** The street floor, with the bar's glass curving round the corner. */
function street(b: ModelBuilder, glass: PaneBuilder) {
  const south = new Elevation(b, WEST, CORNER);
  const east = new Elevation(b, CORNER, NORTH);
  const folding: Opening = { u: [1.4, 4.45], y: [DOWN, 3.56] };
  b.use(BLACK);
  south.skin([0, 4.75], [DOWN, CEILING + 0.05], -0.12, [folding], -0.3);

  for (const [i, u] of lights(folding.u, 4, 0.06).entries()) {
    windows(
      south,
      glass,
      [
        { u, y: [0.35, 2.7] },
        { u, y: [2.84, 3.56] },
      ],
      {
        v: -0.22,
        paint: TIMBER,
        meet: 0,
        lit: 1,
        glow: 0x7c,
        seed: i,
        frame: 0.08,
      }
    );
    b.use(TIMBER);
    patch(south, u, [DOWN, 0.35], -0.2);
  }

  // Past the long window there's a door at the back of a porch, and the curve.
  const bend = [0, 0.2, 0.4, 0.6, 0.8, 1].map((t): Place => {
    const [p, c, q] = [
      south.place(11.7, -0.12),
      [CORNER[0] - 0.05, CORNER[1] - 0.2],
      east.place(1.5, -0.12),
    ];

    const at = (k: 0 | 1) =>
      (1 - t) ** 2 * p[k] + 2 * t * (1 - t) * c[k] + t ** 2 * q[k];

    return [at(0), at(1)];
  });

  const line: Place[] = [
    south.place(4.75, -0.12),
    south.place(8.7, -0.12),
    south.place(9.25, -0.55),
    south.place(9.4, -1.2),
    south.place(10.7, -1.2),
    south.place(10.85, -0.5),
    ...bend,
    east.place(3.6, -0.12),
  ];

  for (let i = 1; i < line.length; i++) {
    const e = new Elevation(b, line[i - 1], line[i]);

    if (i !== 4) {
      shopfront(e, glass, i < 4 ? 1 : 2);
      continue;
    }

    windows(
      e,
      glass,
      [
        { u: [0.05, e.length - 0.05], y: [0.1, 2.7] },
        { u: [0, e.length], y: [2.84, 3.75] },
      ],
      { v: 0, paint: TIMBER, meet: 0, grid: [2, 4], lit: 1, glow: 0x80 }
    );
    b.use(TIMBER);
    patch(e, [0, e.length], [DOWN, 0.1], 0);
  }

  b.use(TRIM);

  for (const corners of [
    [
      south.at([8, 0, -1.3]),
      south.at([8, 0, 0]),
      south.at([13.38, 0, 0]),
      south.at([13.38, 0, -1.3]),
    ],
    [
      east.at([0, 0, -1.3]),
      east.at([0, 0, 0]),
      east.at([3.7, 0, 0]),
      east.at([3.7, 0, -1.3]),
    ],
  ])
    b.polygon(
      [0, 9, 0],
      corners.map(([x, , z]): Vec => [x, CEILING, z])
    );
  b.use(BLACK);
  b.sides = 8;
  b.cylinder(
    south.at([13.1, DOWN, -0.2]),
    south.at([13.1, CEILING + 0.05, -0.2]),
    0.1
  );

  // Blair Street: plain walls with a door or two, then the older half's piers.
  const doors: Opening[] = [
    { u: [7.4, 8.8], y: [DOWN, 2.6] },
    { u: [11.4, 12.7], y: [DOWN, 2.7] },
  ];

  const shown: Opening[] = [
    { u: [14.2, 16.4], y: [0.4, 3.1] },
    { u: [17.3, 19.2], y: [DOWN, 3.1] },
    { u: [20.0, 21.7], y: [0.4, 3.1] },
    { u: [22.5, 23.9], y: [0.4, 3.1] },
  ];

  b.use(BLACK);
  east.skin(
    [3.6, east.length],
    [DOWN, CEILING + 0.05],
    -0.12,
    [...doors, ...shown],
    -0.32
  );
  windows(east, glass, shown, {
    v: -0.25,
    paint: BLACK,
    meet: 0.72,
    across: 2,
    lit: 0.9,
    glow: 0x6c,
  });
  b.use(DEEP);

  for (const { u, y } of doors) patch(east, u, y, -0.26);
  b.use(TIMBER);
  patch(east, [11.5, 12.6], [-0.4, 2.1], -0.24);
  b.use(TRIM);

  for (const u of [13.6, 16.85, 19.6, 22.08, 24.25]) {
    east.block(around(u, 0.28), [DOWN, CEILING], 0.06, -0.12);
    east.block(around(u, 0.34), [DOWN, 0.4], 0.12, -0.12);
  }

  b.use(SASH);
  east.block([5.2, 5.7], [1.1, 1.8], -0.08, -0.12);
  b.use(0x808080, 0xffffff);

  for (const u of [7.05, 9.15])
    east.block(around(u, 0.09), [2.1, 2.4], 0.1, -0.1);
  b.use(BLACK);
  ends(east, [0, east.length], [DOWN, 9.28], -0.1, -0.5);

  hangingSign(south, [10.0, 2.95], {
    from: 0.35,
    wide: 2.2,
    tall: 0.46,
    board: 0xacacac,
  });
}

/**
 * The verandah round the corner: the council's slab is one with those along
 * the rest of the street, so it stays, with an edge, a roof and a ceiling here.
 */
function verandahs(b: ModelBuilder) {
  const south = new Elevation(b, WEST, CORNER);
  const east = new Elevation(b, CORNER, NORTH);
  const [low, high] = [4.0, 4.32];

  // The slab's own edge, from Courtenay Place's end to Blair Street's.
  const edge: Place[] = [
    [-10.6, 16.35],
    [0.05, 19.03],
    [1.87, 18.88],
    [3.71, 18.31],
    [4.52, 17.31],
    [5.36, 15.99],
    [14.85, -5.51],
  ];

  const kerb = new Elevation(b, edge[5], edge[6]);

  /** Its roof is pale round the corner and dark further along Blair Street. */
  const change = 6.2;
  const [wall, out] = [east.place(change + 0.6, 0), kerb.place(change, 0)];

  const pieces: { plan: Place[]; tone: number }[] = [
    { plan: [WEST, CORNER, edge[1], edge[0]], tone: 0xa8a8a8 },
    ...[2, 3, 4, 5].map((i) => ({
      plan: [CORNER, edge[i], edge[i - 1]],
      tone: 0xa8a8a8,
    })),
    { plan: [CORNER, wall, out, edge[5]], tone: 0xa8a8a8 },
    { plan: [wall, NORTH, edge[6], out], tone: 0x5e5e5e },
  ];

  for (const { plan, tone } of pieces) {
    const flat = (y: number) => plan.map(([x, z]): Vec => [x, y, z]);
    b.use(tone);
    b.polygon([0, 0, 0], flat(high));
    b.use(TRIM);
    b.polygon([0, 9, 0], flat(low));
  }

  b.use(BLACK);
  course(b, edge, [
    [0, low - 0.04],
    [0.06, low - 0.04],
    [0.06, high + 0.06],
    [0, high + 0.06],
  ]);

  // Beams under it, its lamps, and the rods.
  b.use(DEEP);

  for (const u of [1.0, 5.0, 9.0, 13.0])
    south.block(around(u, 0.05), [low - 0.12, low], 3.0, -0.1);

  for (const u of [0.4, 4, 7.4, 10.8, 14.2, 17.6, 21, 24.2])
    east.block(around(u, 0.05), [low - 0.12, low], 3.2, -0.1);
  b.use(0x808080, 0xffffff);

  for (const u of [3, 7, 11])
    south.block(around(u, 0.45), [low - 0.06, low], 1.44, 1.36);

  for (const u of [2.2, 9.1, 15.9, 22.6])
    east.block(around(u, 0.45), [low - 0.06, low], 1.54, 1.46);
  b.use(STEEL);

  for (const [side, spots, reach] of [
    [south, [0.9, 4.7, 8.8, 12.6], 2.85],
    [east, [0.6, 3.6, 6.8, 10.2, 13.6, 16.8, 19.6, 22.1, 24.2], 3.0],
  ] as const)
    for (const u of spots)
      wire(b, side.at([u, 7.7, 0]), side.at([u, high, reach]), 0.028);
}

/** The two walls it shares with its neighbours, up past the roof. */
function partyWalls(b: ModelBuilder, glass: PaneBuilder) {
  const west = new Elevation(b, BACK, WEST);
  const north = new Elevation(b, NORTH, BACK);

  for (const [wall, front] of [
    [west, [0, west.length - 0.55]],
    [north, [0.5, north.length]],
  ] satisfies [Elevation, Span][]) {
    b.use(PALE);
    wall.block(front, [DOWN, 13.38], 0, -0.25);
    b.use(BLACK);
    wall.block([0.02, wall.length - 0.02], [DOWN, TOP - 0.02], -0.02, -0.25);
  }

  const look = { v: 0.07, paint: BLACK, frame: 0.05, lit: 0.4 };

  windows(
    west,
    glass,
    [
      { u: [1.0, 2.1], y: [10.15, 11.45] },
      { u: [3.95, 5.4], y: [10.15, 11.45] },
      { u: [6.0, 6.7], y: [10.5, 11.95] },
      { u: [7.75, 8.5], y: [10.5, 11.95] },
      { u: [12.3, 13.1], y: [10.15, 11.75] },
      { u: [14.6, 16.1], y: [10.15, 11.75] },
      { u: [18.1, 19.6], y: [10.15, 11.75] },
      { u: [22.1, 23.6], y: [10.15, 11.75] },
    ],
    { ...look, meet: 0.5, across: 2 }
  );
  windows(
    north,
    glass,
    [
      { u: [2.65, 4.05], y: [10.3, 11.4] },
      { u: [8.0, 9.4], y: [10.4, 11.5] },
    ],
    { ...look, meet: 0.5, across: 2 }
  );
}

export const courtenay22: Civic = {
  id: "courtenay-22",
  name: "22 Courtenay Place",
  osm: 293131741,
  site: [1749273.6, 5427122.7, 3],
  instead: "building",
  joined: true,
  // It and its scaffolding, but not the roofs behind, which are other people's.
  gone: [
    {
      outline: [
        [0.3, -12.4],
        [3.2, -16.4],
        [11.5, -7.6],
        [15.4, -6.6],
        [12.9, -5.6],
        [2.5, 17.1],
        [-16.4, 12.2],
        [-14.8, 11.3],
        [-10.9, 11.4],
      ],
      high: 15,
      dark: true,
    },
  ],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    upperWalls(b, glass);
    glassFloor(b, glass);
    street(b, glass);
    verandahs(b);
    partyWalls(b, glass);

    return { solid: b.build(), glass: glass.build() };
  },
};
