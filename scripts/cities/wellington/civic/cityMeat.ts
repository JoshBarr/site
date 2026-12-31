import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import {
  balustrade,
  column,
  sashes,
  scroll,
  shops,
  verandah,
} from "./cubaParts";
import { Elevation, head, type Opening, type Span } from "./elevation";
import { around, bar, ends, patch, sheet } from "./officeFronts";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The City Meat Company building on Willis Street, of 1896, which was
// Fletcher's the chemist's first: a narrow stuccoed front with a balcony over
// two little columns, and a gabled niche between obelisks over its cornice.
// It was put back along with Stewart Dawson's, next door, by 2022.
//
// The council's 2022 model has the block behind, from when the front was
// wrapped in scaffolding with its parapet off. Everything on the front was
// measured off Architecture+'s photo of it square on, and the obelisks and
// scrolls off one of Architecture Now's (both after 2022). How far things
// stand out is by eye. The carving is left as plain panels, and the heads on
// the scrolls beside the niche are left off. What's in the shop's windows is
// made up.

const WALL = 0x989898;
const TRIM = 0xa8a8a8;
const SHADE = 0x747474;
const RED = 0x545454;
const LOUVRE = 0x3e3e3e;

/** The front's two edges along the block's wall: the rest is a dark gap. */
const SIDE = 1.1;
const END = 10;

/** How far its face is out from the block's wall, as next door's is. */
const OUT = 0.3;

const PIERS = [1.42, 3.4, 7.64, 9.68];
const SINGLES = [2.38, 8.54];
const MIDDLE = 5.52;

/** Up the wall. */
const LOWER: Span = [5.69, 8.1];
const UPPER: Span = [10.07, 12.37];
const CORNICE: Span = [14.1, 14.68];
const RAIL = 15.36;

const lower = (u: number, half: number): Opening => ({
  u: around(u, half),
  y: LOWER,
  rise: 0.2,
});

const upper = (u: number, half: number): Opening => ({
  u: around(u, half),
  y: UPPER,
  rise: half,
});

function windows(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;

  const below = [
    ...SINGLES.map((u) => lower(u, 0.5)),
    lower(4.8, 0.43),
    lower(6.24, 0.43),
  ];

  const above = [
    ...SINGLES.map((u) => upper(u, 0.46)),
    upper(4.7, 0.6),
    upper(6.34, 0.6),
  ];

  b.use(WALL);
  wall.skin([SIDE, END], [3.4, CORNICE[0]], OUT, [...below, ...above], 0.06);

  for (const hole of below) {
    sashes(wall, glass, hole, {
      v: 0.1,
      paint: RED,
      meet: 0.48,
      grid: [3, 6],
      lit: 0.5,
    });
    b.use(TRIM);
    wall.surround(hole, 0.17, OUT + 0.1, OUT);
  }

  for (const hole of above) {
    const [l, r] = hole.u;
    const u = (l + r) / 2;

    sashes(wall, glass, hole, {
      v: 0.1,
      paint: RED,
      meet: 0.42,
      lit: 0.5,
      frame: 0.09,
    });
    b.use(TRIM);
    wall.band(head(hole), 0.36, OUT + 0.06, OUT);
    wall.band(head(hole), 0.18, OUT + 0.13, OUT + 0.05);
    wall.shape(
      [
        [u - 0.1, UPPER[1] - 0.04],
        [u + 0.1, UPPER[1] - 0.04],
        [u + 0.18, 13.16],
        [u - 0.18, 13.16],
      ],
      OUT + 0.24,
      OUT
    );
  }

  // What the arches spring from, and the slim column between the pair.
  for (const [u, top] of [
    [1.78, 11.91],
    [2.98, 11.91],
    [3.96, 11.77],
    [7.08, 11.77],
    [7.94, 11.91],
    [9.14, 11.91],
  ])
    wall.block(around(u, 0.13), [top - 0.16, top], OUT + 0.17, OUT);

  column(wall, MIDDLE, [UPPER[0], UPPER[1] - 0.6], {
    tone: TRIM,
    radius: 0.1,
    v: OUT,
    fluted: false,
  });
}

/** Pilasters: cut across by joints above, and by three bands below. */
function piers(wall: Elevation) {
  const { b } = wall;

  for (const u of PIERS) {
    b.use(TRIM);
    wall.block(around(u, 0.27), [5.15, 5.62], OUT + 0.2, OUT);
    wall.block(around(u, 0.21), [5.62, 8.52], OUT + 0.13, OUT, "upright");
    wall.block(around(u, 0.27), [8.52, 8.78], OUT + 0.22, OUT);

    for (const y of [6.36, 7.08, 7.8])
      wall.block(around(u, 0.23), [y, y + 0.17], OUT + 0.18, OUT + 0.13);

    wall.block(around(u, 0.27), [9.52, 10.12], OUT + 0.2, OUT);
    wall.block(around(u, 0.21), [10.12, 13], OUT + 0.13, OUT, "upright");
    wall.block(around(u, 0.28), [13, 13.24], OUT + 0.24, OUT);

    // Pairs of brackets go on up from them to the cornice.
    for (const side of [-0.13, 0.13])
      scroll(wall, u + side, [13.46, 14.3], 0.09, 0.5, OUT);

    b.use(SHADE);
    patch(wall, around(u, 0.13), [12.15, 12.85], OUT + 0.136);

    for (let y = 10.45; y < 12; y += 0.32)
      patch(wall, around(u, 0.21), [y, y + 0.035], OUT + 0.136);
  }
}

/** The bay in the middle: a pair of columns, and the balcony on them. */
function balcony(wall: Elevation) {
  const { b } = wall;
  const columns = [3.86, 7.18];

  b.use(TRIM);
  wall.moulding(
    [3.55, 7.49],
    [
      [OUT, 4.72],
      [OUT + 0.3, 4.98],
      [OUT + 0.62, 5.06],
      [OUT + 0.62, 5.18],
      [OUT, 5.18],
    ]
  );

  for (const u of [3.9, 7.14]) scroll(wall, u, [4.42, 4.98], 0.2, 0.45, OUT);

  for (const u of columns) {
    b.use(TRIM);
    wall.block(around(u, 0.24), [5.18, 5.84], OUT + 0.58, OUT);
    column(wall, u, [5.84, 8.78], { tone: TRIM, radius: 0.145, v: OUT + 0.34 });
  }

  balustrade(wall, [4.1, 6.94], [5.18, 5.72], OUT + 0.52, {
    tone: TRIM,
    every: 0.19,
    behind: SHADE,
  });

  b.use(TRIM);
  wall.block([3.62, 7.42], [8.78, 9.04], OUT + 0.55, OUT);
  wall.block([3.7, 7.34], [9.04, 9.36], OUT + 0.4, OUT, "upright");

  for (let i = 0; i < 7; i++)
    scroll(wall, 3.95 + i * 0.523, [9.03, 9.36], 0.08, 0.28, OUT + 0.4);

  wall.moulding(
    [3.5, 7.54],
    [
      [OUT, 9.34],
      [OUT + 0.72, 9.4],
      [OUT + 0.8, 9.54],
      [OUT + 0.8, 9.62],
      [OUT, 9.62],
    ]
  );
  balustrade(wall, [4, 7.04], [9.62, 10.32], OUT + 0.66, {
    tone: TRIM,
    every: 0.5,
    behind: SHADE,
  });

  b.use(TRIM);

  for (const u of [3.8, 7.24])
    wall.block(around(u, 0.2), [9.62, 10.36], OUT + 0.72, OUT);
}

/** The courses that go right across, and the parapet over them. */
function courses(wall: Elevation) {
  const { b } = wall;

  b.use(TRIM);

  for (const outline of [
    [
      [OUT, 4.85],
      [OUT + 0.12, 4.92],
      [OUT + 0.28, 5.04],
      [OUT + 0.28, 5.15],
      [OUT, 5.18],
    ],
    [
      [OUT, 9.08],
      [OUT + 0.1, 9.12],
      [OUT + 0.1, 9.26],
      [OUT + 0.34, 9.36],
      [OUT + 0.34, 9.5],
      [OUT, 9.54],
    ],
    [
      [OUT, 13.2],
      [OUT + 0.16, 13.24],
      [OUT + 0.16, 13.42],
      [OUT, 13.46],
    ],
    [
      [OUT, CORNICE[0]],
      [OUT + 0.15, 14.14],
      [OUT + 0.15, 14.26],
      [OUT + 0.55, 14.34],
      [OUT + 0.68, 14.58],
      [OUT + 0.68, CORNICE[1]],
      [-0.2, 14.72],
      [-0.2, CORNICE[0]],
    ],
  ] satisfies Span[][])
    wall.moulding([SIDE, END], outline);

  for (const u of SINGLES) {
    b.use(TRIM);
    wall.block(around(u, 0.5), [5.26, 5.5], OUT + 0.04, OUT);
    balustrade(wall, around(u, 0.54), [9.54, 9.94], OUT + 0.14, {
      tone: TRIM,
      back: OUT,
      every: 0.18,
      behind: SHADE,
    });
  }

  for (const span of [
    [1.67, 3.15],
    [7.89, 9.43],
  ] satisfies Span[])
    balustrade(wall, span, [14.7, 15.3], OUT + 0.08, {
      tone: TRIM,
      every: 0.21,
      behind: SHADE,
    });

  b.use(WALL);

  for (const span of [
    [3.65, 4.3],
    [6.74, 7.39],
  ] satisfies Span[])
    wall.block(span, [14.7, 15.26], OUT, -0.2);

  for (const u of PIERS) {
    b.use(TRIM);
    wall.block(around(u, 0.24), [14.7, RAIL], OUT + 0.14, -0.2);
    wall.block(around(u, 0.3), [RAIL, RAIL + 0.1], OUT + 0.2, -0.26);
    obelisk(wall, u);
  }

  // The parapet's back.
  b.use(SHADE);
  wall.face(
    [
      [SIDE, 13, -0.14],
      [END, 13, -0.14],
      [END, 15.3, -0.14],
      [SIDE, 15.3, -0.14],
    ],
    [0, 0, -1]
  );
}

/** An obelisk on a bulb, with a bud at its tip. */
function obelisk(wall: Elevation, u: number) {
  const { b } = wall;

  const at = ([y, half]: Span): Vec[] =>
    [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ].map(([along, out]) => wall.at([u + along * half, y, 0.06 + out * half]));

  b.use(TRIM);
  b.loft(
    [
      [15.46, 0.2],
      [15.62, 0.12],
      [15.76, 0.24],
      [15.94, 0.24],
      [16.02, 0.15],
      [16.1, 0.17],
      [16.66, 0.08],
      [16.7, 0.11],
      [16.78, 0.06],
      [16.9, 0.09],
      [17.02, 0.01],
    ].map(([y, half]) => at([y, half])),
    { caps: false }
  );
}

/** The niche over the cornice, with columns, a cornice and a round gable. */
function niche(wall: Elevation) {
  const { b } = wall;
  const back = -0.6;

  b.use(WALL);
  wall.block([4.3, 6.74], [14.68, 16.6], OUT - 0.08, back);
  wall.block([4.05, 6.99], [16.6, 17.3], OUT + 0.05, back);
  wall.block([4.55, 6.49], [17.3, 17.9], OUT, back + 0.1);

  const shell: Opening = {
    u: around(MIDDLE, 0.34),
    y: [14.95, 16.42],
    rise: 0.34,
  };

  const line = head(shell);

  b.use(TRIM);
  wall.surround(shell, 0.12, OUT, OUT - 0.08);
  b.use(SHADE);
  patch(wall, shell.u, [14.95, line[0][1]], OUT - 0.07);

  // The shell in its head, ribs lit and shaded in turn.
  for (let i = 1; i < line.length; i++) {
    b.use(i % 2 ? TRIM : SHADE);
    sheet(
      wall,
      [[MIDDLE, line[0][1] - 0.05], line[i - 1], line[i]],
      OUT - 0.07
    );
  }

  for (const u of [4.82, 6.22]) {
    b.use(TRIM);
    wall.block(around(u, 0.19), [14.68, 14.92], OUT + 0.26, OUT - 0.08);
    column(wall, u, [14.92, 16.48], {
      tone: TRIM,
      radius: 0.12,
      v: OUT + 0.06,
      fluted: false,
    });
  }

  b.use(TRIM);

  for (const [span, outline] of [
    [
      [3.9, 7.14],
      [
        [back, 16.46],
        [OUT + 0.3, 16.5],
        [OUT + 0.3, 16.86],
        [OUT + 0.55, 17.08],
        [OUT + 0.55, 17.24],
        [back, 17.32],
      ],
    ],
    [
      [4.42, 6.62],
      [
        [back + 0.1, 17.78],
        [OUT + 0.08, 17.8],
        [OUT + 0.28, 17.92],
        [OUT + 0.28, 18],
        [back + 0.1, 18.04],
      ],
    ],
  ] satisfies [Span, Span[]][])
    wall.moulding(span, outline);

  // The round gable, a shade darker in its middle, and the finial on it.
  const gable = head({ u: [4.72, 6.32], y: [18, 18.6], rise: 0.58 });

  b.use(SHADE);
  wall.shape([...gable].reverse(), OUT, back + 0.2);
  b.use(TRIM);
  wall.band(gable, 0.14, OUT + 0.16, back + 0.2);
  wall.shape(
    [
      [MIDDLE - 0.08, 18.05],
      [MIDDLE + 0.08, 18.05],
      [MIDDLE + 0.15, 18.82],
      [MIDDLE - 0.15, 18.82],
    ],
    OUT + 0.22,
    -0.1
  );
  wall.shape(
    [
      [MIDDLE - 0.06, 18.82],
      [MIDDLE + 0.06, 18.82],
      [MIDDLE + 0.1, 19],
      [MIDDLE, 19.25],
      [MIDDLE - 0.1, 19],
    ],
    OUT + 0.14,
    OUT - 0.04
  );

  // Scrolls against its sides.
  for (const side of [-1, 1]) {
    const at = (u: number, y: number): Span => [MIDDLE + side * u, y];

    wall.shape(
      [
        at(1.2, 14.72),
        at(1.78, 14.72),
        at(1.76, 15.1),
        at(1.5, 15.5),
        at(1.46, 16),
        at(1.2, 16.3),
      ],
      OUT - 0.12,
      -0.2
    );
    wall.disc(MIDDLE + side * 1.58, 15.02, 0.24, OUT - 0.02, {
      sides: 10,
      back: OUT - 0.12,
    });
  }

  b.use(SHADE);

  for (const [[l, r], [low, high]] of [
    [
      [4.05, 6.99],
      [14.1, 17.3],
    ],
    [
      [4.55, 6.49],
      [17.3, 18],
    ],
  ])
    wall.face(
      [
        [l, low, back + 0.02],
        [r, low, back + 0.02],
        [r, high, back + 0.02],
        [l, high, back + 0.02],
      ],
      [0, 0, -1]
    );
}

export const cityMeat: Civic = {
  id: "city-meat",
  name: "City Meat Company Building",
  osm: 1082235409,
  site: [1748719.6, 5427920.6, 2.8],
  // The hoardings and the old verandah, and the shop's wall, which shares
  // their corners: it's put back below.
  gone: [
    {
      outline: [
        [2.9, 7.7],
        [5.4, 8.25],
        [10, -0.7],
        [10.3, -7],
        [13.5, -7],
        [13.5, 11.5],
        [2.9, 11.5],
      ],
      high: 6.2,
    },
  ],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    const wall = new Elevation(b, [5.6, 8.5], [10.2, -0.4]);

    windows(wall, glass);
    piers(wall);
    balcony(wall);
    courses(wall);
    niche(wall);

    b.use(WALL);
    ends(wall, [SIDE, END], [3.4, CORNICE[0]], OUT, -0.02);

    // The gap beside it, all louvres.
    b.use(LOUVRE);
    patch(wall, [0, SIDE], [3.4, 13.1], 0.04);
    b.use(0x4c4c4c);

    for (let y = 3.7; y < 13; y += 0.34)
      wall.face(
        [
          [0.05, y, 0.05],
          [SIDE, y, 0.05],
          [SIDE, y + 0.14, 0.12],
          [0.05, y + 0.14, 0.12],
        ],
        [0, -0.4, 1]
      );

    shops(
      wall,
      glass,
      [
        { span: [1.4, 2.3], door: [1.4, 2.3], seed: 3 },
        { span: [2.6, 9.6], door: [4.4, 6.1], seed: 11 },
      ],
      { foot: () => -0.3, top: 2.75, v: 0.08, tone: RED, frame: 0x484848 }
    );
    b.use(WALL);
    wall.block([0.2, 1.2], [-0.8, 0.3], 0.42, 0);
    wall.block([0.25, 1.15], [0.3, 3.3], 0.34, 0, "upright");
    b.use(SHADE);

    for (let y = 0.75; y < 3.1; y += 0.45)
      patch(wall, [0.25, 1.15], [y, y + 0.04], 0.346);

    verandah(wall, [0.3, 9.96], {
      out: 2.75,
      edge: [3.2, 3.82],
      soffit: 3.3,
      board: RED,
      top: 0x5c5c5c,
      under: 0x707070,
      rods: PIERS.map((u) => [u, 4.75] as const),
      lamps: [2.2, 5.2, 8.2],
    });
    b.use(0x646464);

    for (const y of [3.18, 3.78])
      bar(wall, [0.28, 9.98], [y, y + 0.07], 2.84, 2.75);

    for (const u of [0.31, 3.5, 6.72, 9.95])
      wall.block(around(u, 0.05), [3.2, 3.82], 2.85, 2.75, "upright");

    return { solid: b.build(), glass: glass.build() };
  },
};
