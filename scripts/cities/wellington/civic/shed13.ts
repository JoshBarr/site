import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, head, type Opening, type Span } from "./elevation";
import { sweep } from "./interislander";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// Shed 13, one of the Harbour Board's twin brick sheds of 1905 at Kumutoto:
// one tall storey of arched bays with yellow dressings, curved gables over
// its big doors, and a band of sloping glass right round its tiled roof.
//
// The council's 2022 model has the walls and all three slopes of the roof.
// Where the doors, windows, piers and roundels go was measured off that
// model's own photos (WCC and AAM, 2022). The shapes of the gables, the
// surrounds, the cornice and the bars of the glass are from photos on
// Wikimedia Commons, of the end near the ferry building and of the side on
// Customhouse Quay, and so are the canopies of glass and iron by the old wharf
// gates at both ends, which the block has as solid boxes. How far things stand
// out is by eye. The gates themselves are left out.

const BRICK = 0x565656;
const YELLOW = 0xa2a2a2;
const STONE = 0x6a6a6a;
const DOOR = 0x4a4a4a;
const FRAME = 0x5a5a5a;
const WHITE = 0xcacaca;
const PANE = 0x545454;
const IRON = 0x464646;
const DARK = 0x3c3c3c;

const DOWN = -2.2;

/** How far out the piers and the brick over the arches stand. */
const OUT = 0.2;

/** Where the arches spring from, and the brick's top under the cornice. */
const IMPOST: Span = [4.2, 4.56];
const FRIEZE = 5.98;

const CORNERS: Place[] = [
  [-13.49, 22.6],
  [-3.99, 26.92],
  [17.65, -20.59],
  [8.15, -24.92],
];

const around = (u: number, half: number): Span => [u - half, u + half];

/** What lies between two lines that keep pace, and the edge along the upper one. */
function between(
  wall: Elevation,
  under: readonly Span[],
  over: readonly Span[],
  v: number,
  back: number
) {
  for (let i = 1; i < under.length; i++) {
    const [p, q, r, s] = [under[i - 1], under[i], over[i], over[i - 1]];

    wall.face(
      [
        [p[0], p[1], v],
        [q[0], q[1], v],
        [r[0], r[1], v],
        [s[0], s[1], v],
      ],
      [0, 0, 1]
    );
    wall.face(
      [
        [s[0], s[1], back],
        [r[0], r[1], back],
        [r[0], r[1], v],
        [s[0], s[1], v],
      ],
      [s[1] - r[1], r[0] - s[0], 0]
    );
  }
}

/** A tall sash window with a rounded head, in a wide yellow surround. */
function sash(
  wall: Elevation,
  glass: PaneBuilder,
  u: number,
  half: number,
  y: Span
) {
  const { b } = wall;
  const hole: Opening = { u: around(u, half), y, rise: 0.2 };

  wall.glaze(glass, hole, { v: 0.07, across: 2, rise: 0.8, lit: 0.5 });
  b.use(FRAME);
  wall.block(around(u, half), around((y[0] + y[1]) / 2, 0.04), 0.1);
  b.use(YELLOW);

  const line = head(hole);

  // The corners the round head leaves, and the surround outside them.
  between(
    wall,
    line,
    line.map(([x]): Span => [x, y[1] + 0.02]),
    0.12,
    0
  );
  wall.surround(hole, 0.3, 0.17);
  wall.block(around(u, half + 0.42), [y[0] - 0.2, y[0]], 0.24);
  wall.block(around(u, half + 0.36), [y[0] - 0.62, y[0] - 0.2], 0.17);
}

/** A big arched door under a curved gable with a scroll at its top. */
function portal(
  wall: Elevation,
  glass: PaneBuilder,
  hole: Opening,
  reach: number,
  glazed: boolean
) {
  const { b } = wall;
  const [l, r] = hole.u;
  const u = (l + r) / 2;
  const [, top] = hole.y;

  if (glazed) {
    wall.glaze(
      glass,
      { u: hole.u, y: [DOWN, top] },
      { v: 0.08, across: 4, rise: 1.15, from: 0, lit: 1, glow: 0x70 }
    );
    b.use(DARK);
    wall.block([l, r], [2.75, 2.9], 0.12);
  } else {
    b.use(DOOR);
    wall.block([l, r], [DOWN, top], 0.05, 0, "upright");
    b.use(DARK);
    wall.row([l + 0.35, r - 0.35], [DOWN, top], 0.055, 0.42, 0.025);
  }

  const line = head(hole);
  const n = line.length - 1;

  const outer = line.map(([x, y], i): Span => {
    const t = (2 * i) / n - 1;

    return [x + t * 0.42, y + 0.34 - Math.abs(t) * 0.02];
  });

  b.use(YELLOW);
  between(wall, line, outer, OUT + 0.18, OUT);

  /** The gable's curved top, half of it: how far from the middle, and up. */
  const rise: Span[] = [
    [reach - 0.35, 4.62],
    [reach - 0.6, 4.8],
    [reach - 0.95, 5.2],
    [reach * 0.55, 5.52],
    [reach * 0.36, 5.68],
    [reach * 0.27, 5.9],
    [0, 6],
  ];

  const over: Span[] = [
    ...rise.map(([x, y]): Span => [u - x, y]),
    ...rise
      .slice(0, -1)
      .reverse()
      .map(([x, y]): Span => [u + x, y]),
  ];

  // The brow of the arch at each of those, so the two lines keep pace.
  const under = over.map(([x]): Span => {
    const k = outer.findIndex(([at]) => at >= x);

    if (k <= 0) return [x, k === 0 ? outer[0][1] : outer[n][1]];

    const [p, q] = [outer[k - 1], outer[k]];

    return [x, p[1] + ((q[1] - p[1]) * (x - p[0])) / (q[0] - p[0])];
  });

  between(wall, under, over, OUT + 0.1, OUT);
  wall.band(over, 0.1, OUT + 0.24, OUT, false);
  wall.shape(
    [
      [u - 0.2, top + 0.1],
      [u + 0.2, top + 0.1],
      [u + 0.34, 5.75],
      [u + 0.2, 6.1],
      [u - 0.2, 6.1],
      [u - 0.34, 5.75],
    ],
    OUT + 0.36,
    OUT
  );

  for (const side of [-1, 1])
    wall.disc(u + side * 0.52, 5.62, 0.17, OUT + 0.3, { sides: 6, back: OUT });
}

/** A white roundel, with the shed's number on some. */
function roundel(
  wall: Elevation,
  u: number,
  y: number,
  v: number,
  text?: string
) {
  wall.b.use(WHITE);
  wall.disc(u, y, 0.32, v, { sides: 10, back: 0 });
  wall.b.use(DARK);

  if (text)
    wall.letters(text, [u, y - 0.16, v + 0.01], 0.32, {
      weight: 0.2,
      depth: 0.02,
      flat: true,
    });
  else wall.disc(u, y, 0.16, v + 0.01, { sides: 6 });
}

interface Side {
  start: Place;
  end: Place;
  /** How far along the photos' ruler the wall starts. */
  from: number;
  /** The middles of its doors, half as wide as `half`. */
  doors: number[];
  half: number;
  /** How far the gables over them reach either side. */
  reach: number;
  glazed: number[];
  windows: number[];
  /** Blind arches, and slabs of yellow at the foot of each. */
  blind: Span[];
  crests: number[];
  numbers: number[];
}

const LONG = {
  half: 1.68,
  reach: 2.95,
  crests: [18.2, 40.6],
  numbers: [16.6, 42.2],
};

const SIDES: Side[] = [
  // Towards Customhouse Quay.
  {
    ...LONG,
    start: CORNERS[3],
    end: CORNERS[0],
    from: 3.23,
    doors: [11.75, 24.35, 34.5, 47.1],
    glazed: [24.35, 47.1],
    windows: [6.9, 52.1],
    blind: [
      [3.95, 4.75],
      [15.3, 17.85],
      [18.45, 21.05],
      [28.15, 30.7],
      [37.95, 40.4],
      [41, 43.4],
      [54, 54.8],
    ],
  },
  // Towards the harbour.
  {
    ...LONG,
    start: CORNERS[1],
    end: CORNERS[2],
    from: 3.24,
    doors: [11.85, 24.6, 34.3, 47.1],
    glazed: [],
    windows: [7.2, 52],
    blind: [
      [4, 4.9],
      [15.4, 18],
      [18.65, 21.2],
      [28.3, 30.9],
      [37.95, 40.35],
      [41, 43.5],
      [53.9, 54.7],
    ],
  },
  {
    start: CORNERS[0],
    end: CORNERS[1],
    from: 1.5,
    doors: [7.15],
    half: 1.45,
    reach: 2.1,
    glazed: [],
    windows: [3.7, 10.45],
    blind: [],
    crests: [],
    numbers: [],
  },
  {
    start: CORNERS[2],
    end: CORNERS[3],
    from: -0.09,
    doors: [5.2],
    half: 1.45,
    reach: 2.1,
    glazed: [],
    windows: [1.95, 8.65],
    blind: [],
    crests: [],
    numbers: [],
  },
];

function side(b: ModelBuilder, glass: PaneBuilder, it: Side) {
  const wall = new Elevation(b, it.start, it.end);
  const { length } = wall;
  const at = (u: number) => u - it.from;

  const doors = it.doors.map((u) => ({
    hole: {
      u: around(at(u), it.half),
      y: [DOWN, 4.98],
      rise: 0.72,
    } satisfies Opening,
    glazed: it.glazed.includes(u),
  }));

  const niches = [
    ...it.windows.map((u) => around(at(u), 1.2)),
    ...it.blind.map(([l, r]): Span => [at(l), at(r)]),
  ].map(([l, r]): Opening => ({
    u: [l, r],
    y: [DOWN, 5.18],
    rise: Math.min(0.55, (r - l) * 0.24),
  }));

  const holes = [...doors.map(({ hole }) => hole), ...niches].toSorted(
    (p, q) => p.u[0] - q.u[0]
  );

  b.use(BRICK);
  wall.skin([0, length], [DOWN, FRIEZE], OUT, holes);

  // Each pier has a yellow impost where the arches spring, and a grey foot.
  [...holes, { u: [length, length] satisfies Span }].forEach(
    ({ u: [r] }, i) => {
      const l = i ? holes[i - 1].u[1] : 0;

      if (r - l < 0.2) return;

      b.use(YELLOW);
      wall.block([l - 0.03, r + 0.03], IMPOST, OUT + 0.1, 0.02);
      b.use(STONE);
      wall.moulding(
        [l, r],
        [
          [OUT + 0.06, DOWN],
          [OUT + 0.06, 0.5],
          [OUT, 0.5],
        ]
      );
    }
  );

  for (const { hole, glazed } of doors)
    portal(wall, glass, hole, it.reach, glazed);

  for (const u of it.windows) sash(wall, glass, at(u), 0.62, [1.82, 4.86]);

  for (const [l, r] of it.blind) {
    b.use(YELLOW);

    if (r - l > 1.5)
      wall.block([at(l) + 0.02, at(r) - 0.02], [1.28, 1.72], 0.14);
  }

  for (const u of it.crests) roundel(wall, at(u), 5.62, OUT + 0.05);

  for (const u of it.numbers) roundel(wall, at(u), 4.75, 0.06, "13");

  // Pipes from the gutter, down the middle of some of the piers.
  if (length < 20) return;

  b.use(YELLOW);

  for (const u of [8.85, 21.9, 44.15].map(at))
    b.cylinder(
      wall.at([u, 0.2, OUT + 0.09]),
      wall.at([u, 6.3, OUT + 0.09]),
      0.05
    );
}

/** The deep yellow cornice, hollowed out under the eaves, and the gutter. */
function cornice(b: ModelBuilder) {
  b.use(YELLOW);
  sweep(b, CORNERS, [
    [OUT, FRIEZE],
    [OUT + 0.1, FRIEZE],
    [OUT + 0.1, FRIEZE + 0.14],
    [OUT + 0.02, FRIEZE + 0.14],
    [OUT + 0.02, 6.44],
    [OUT + 0.14, 6.66],
    [OUT + 0.42, 6.84],
  ]);
  sweep(b, CORNERS, [
    [0.72, 6.88],
    [0.92, 6.9],
    [0.94, 7.08],
    [0.76, 7.08],
  ]);
}

/** The band of sloping glass round the roof, in yellow bars. */
function monitor(b: ModelBuilder) {
  const foot: Vec[] = [
    [-10.35, 9.32, 21.16],
    [-5.38, 9.32, 23.43],
    [14.14, 9.32, -19.42],
    [9.19, 9.32, -21.67],
  ];

  const top: Vec[] = [
    [-8.74, 11.2, 20.77],
    [-5.58, 11.2, 22.2],
    [12.86, 11.2, -18.72],
    [9.72, 11.2, -20.13],
  ];

  for (let i = 0; i < 4; i++) {
    const [p, q, r, s] = [foot[i], foot[(i + 1) % 4], top[(i + 1) % 4], top[i]];
    const long = Math.hypot(q[0] - p[0], q[2] - p[2]);
    const out = [-(q[2] - p[2]) / long, (q[0] - p[0]) / long];

    /** A place on the slope: `u` along it, `v` up it, and `off` m out of it. */
    const at = (u: number, v: number, off: number): Vec => {
      const on = (k: 0 | 1 | 2) => {
        const low = p[k] + (q[k] - p[k]) * u;
        const high = s[k] + (r[k] - s[k]) * u;

        return low + (high - low) * v;
      };

      return [
        on(0) + out[0] * off * 0.86,
        on(1) + off * 0.5,
        on(2) + out[1] * off * 0.86,
      ];
    };

    /** A bar on the slope: its face, and the edges that show. */
    const strip = ([l, m]: Span, [low, high]: Span, off: number) => {
      const inside = at((l + m) / 2, (low + high) / 2, 0);
      const wide = (m - l) * long > 1;

      b.quad(
        at((l + m) / 2, (low + high) / 2, -1),
        at(l, low, off),
        at(m, low, off),
        at(m, high, off),
        at(l, high, off)
      );

      for (const [p, q] of wide
        ? [
            [
              [l, low],
              [m, low],
            ],
            [
              [l, high],
              [m, high],
            ],
          ]
        : [
            [
              [l, low],
              [l, high],
            ],
            [
              [m, low],
              [m, high],
            ],
          ])
        b.quad(
          inside,
          at(p[0], p[1], 0),
          at(q[0], q[1], 0),
          at(q[0], q[1], off),
          at(p[0], p[1], off)
        );
    };

    b.use(PANE, 0x383838);
    b.quad(
      [2, 5, 1],
      at(0, 0, 0.04),
      at(1, 0, 0.04),
      at(1, 1, 0.04),
      at(0, 1, 0.04)
    );
    b.use(YELLOW);
    strip([0, 1], [0, 0.07], 0.12);
    strip([0, 1], [0.93, 1], 0.14);

    // Every fourth bar is a stout one.
    const bars = Math.max(4, Math.round(long / 4)) * 4;

    for (let k = 0; k <= bars; k++) {
      const wide = (k % 4 ? 0.07 : 0.17) / long;
      const u = Math.min(Math.max(k / bars, wide / 2), 1 - wide / 2);

      strip([u - wide / 2, u + wide / 2], [0.05, 0.95], k % 4 ? 0.09 : 0.14);
    }
  }
}

/** The canopies by the gates: their corners, and the height of their roofs. */
const CANOPIES: { corners: Place[]; high: number }[] = [
  {
    corners: [
      [-16.67, 24.86],
      [-12.4, 26.71],
      [-11.19, 23.93],
      [-15.46, 22.08],
    ],
    high: 3.66,
  },
  {
    corners: [
      [6.4, -26.18],
      [10.68, -24.34],
      [11.89, -27.12],
      [7.61, -28.97],
    ],
    high: 3.55,
  },
];

/** A roof of dark glass on iron beams, and a post at each corner. */
function canopy(b: ModelBuilder, corners: Place[], high: number) {
  const at = ([x, z]: Place, y: number): Vec => [x, y, z];

  b.use(0x5e5e5e);
  b.loft([
    corners.map((p) => at(p, high - 0.12)),
    corners.map((p) => at(p, high - 0.08)),
  ]);
  b.use(IRON);

  /** A square iron beam between two places, its top at `y`. */
  const beam = (p: Place, q: Place, y: number, half: number) => {
    const long = Math.hypot(q[0] - p[0], q[1] - p[1]);

    const side = [
      (-(q[1] - p[1]) / long) * half,
      ((q[0] - p[0]) / long) * half,
    ];

    b.slab(
      [
        [p[0] - side[0], y, p[1] - side[1]],
        [q[0] - side[0], y, q[1] - side[1]],
        [q[0] + side[0], y, q[1] + side[1]],
        [p[0] + side[0], y, p[1] + side[1]],
      ],
      [0, -half * 2, 0]
    );
  };

  corners.forEach((p, i) => {
    beam(p, corners[(i + 1) % 4], high - 0.08, 0.08);
    b.box(
      [p[0] - 0.07, DOWN, p[1] - 0.07],
      [p[0] + 0.07, high - 0.1, p[1] + 0.07]
    );
  });

  const [p, q, r, s] = corners;

  for (const t of [0.25, 0.5, 0.75]) {
    const on = (from: Place, to: Place): Place => [
      from[0] + (to[0] - from[0]) * t,
      from[1] + (to[1] - from[1]) * t,
    ];

    beam(on(p, q), on(s, r), high - 0.02, 0.04);
  }
}

export const shed13: Civic = {
  id: "shed13",
  name: "Shed 13",
  osm: 153924602,
  site: [1748937, 5428301.5, 2],
  gone: CANOPIES.map(({ corners, high }) => {
    const x = corners.reduce((sum, p) => sum + p[0], 0) / 4;
    const z = corners.reduce((sum, p) => sum + p[1], 0) / 4;

    return {
      outline: corners.map((p): Place => [
        x + (p[0] - x) * 1.06,
        z + (p[1] - z) * 1.06,
      ]),
      high: high + 0.4,
    };
  }),
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();

    for (const one of SIDES) side(b, glass, one);

    cornice(b);
    monitor(b);

    for (const { corners, high } of CANOPIES) canopy(b, corners, high);

    return { solid: b.build(), glass: glass.build() };
  },
};
