import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { course, moved } from "./cubaParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { around, lights, patch } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import { barred, parts } from "./taranakiParts";
import type { Civic } from "./types";

// The John Chambers Building of 1917 by Hoggard, Prouse and Gummer: a long
// machinery warehouse between Cable Street and Jervois Quay, with a round end
// that looks up the quays, painted black with white windows in 2012.
//
// It's off Studio Pacific's and Willis Bond's photos from when they had done it
// up, by day and at dusk. Where each window is was read off the council's
// aerial photos of 2022, which also has the roofs and the brick water tower.
//
// Guessed: the ground floor on Jervois Quay past its first few bays, which is
// behind trees, and how far the mouldings stand out.

const BLACK = 0x4c4c4c;
const TRIM = 0x585858;
const SHADE = 0x3c3c3c;
const WHITE = 0xc8c8c8;
const STONE = 0x424242;

const EAST: Place = [27.38, 3.52];
const NORTH: Place = [-16.3, -31];
const SOUTH: Place = [-20.1, -25.7];

const OUT = 0.25;
const GLASS = 0.19;

/** Jervois Quay's side bends three times. */
const QUAY: Place[] = [
  [-19.85, -25.83],
  [-16.76, -18.64],
  [-9.55, -2.46],
  [0.99, 17.87],
  [7.45, 28.84],
];

/** The round end, as a line of short straight walls from Cable Street. */
const NOSE = (() => {
  const [dx, dz] = [SOUTH[0] - NORTH[0], SOUTH[1] - NORTH[1]];
  const half = Math.hypot(dx, dz) / 2;
  const rise = 1.75;
  const radius = (half ** 2 + rise ** 2) / (2 * rise);
  const reach = Math.asin(half / radius);
  const way: Place = [dx / half / 2, dz / half / 2];

  return Array.from({ length: 11 }, (_, i): Place => {
    const angle = reach * (i / 5 - 1);
    const along = half + Math.sin(angle) * radius;
    const out = rise - radius + Math.cos(angle) * radius;

    return [
      NORTH[0] + way[0] * along - way[1] * out,
      NORTH[1] + way[1] * along + way[0] * out,
    ];
  });
})();

/** A side's windows, all counted along it from one place. */
interface Side {
  start: Place;
  end: Place;
  /** How far along it this wall starts. */
  from: number;
  ribbon?: Span;
  /** Windows on their own at the ends: along, up, and panes each way. */
  bays?: readonly (readonly [u: Span, y: Span, panes: Span])[];
  /** Little square ones under the long ones. */
  small?: readonly (readonly [u: number, y: number])[];
  shops: readonly Span[];
  lamps?: readonly number[];
}

const RIBBONS: Span[] = [
  [7.95, 10.2],
  [12.55, 14.5],
];

const CABLE: Side = {
  start: EAST,
  end: [-16.11, -30.5],
  from: 0.9,
  ribbon: [8.6, 49],
  bays: [
    [
      [3.6, 6.9],
      [12.8, 14.7],
      [2, 3],
    ],
    [
      [3.6, 6.9],
      [8.15, 10.2],
      [2, 3],
    ],
    [
      [51.3, 55.1],
      [11.8, 14.7],
      [4, 4],
    ],
    [
      [51.3, 55.1],
      [7, 10.2],
      [4, 5],
    ],
  ],
  small: [
    ...[16.6, 20.3, 25.2, 31.3, 36.1, 41].map((u) => [u, 11.65] as const),
    ...[16.6, 19, 27.6, 31.3, 34.9, 37.4, 41, 45.9].map(
      (u) => [u, 6.95] as const
    ),
  ],
  shops: Array.from({ length: 10 }, (_, i): Span => [
    3.2 + i * 5.28,
    7.05 + i * 5.28,
  ]),
};

const quayShops = (count: number, from: number, wide = 3.6): Span[] =>
  Array.from({ length: count }, (_, i) => [
    from + i * 5.2,
    from + wide + i * 5.2,
  ]);

const JERVOIS: Side[] = [
  {
    start: QUAY[0],
    end: QUAY[1],
    from: 0,
    bays: [
      [
        [1.45, 5.85],
        [11.8, 14.6],
        [4, 4],
      ],
      [
        [1.45, 5.85],
        [6.5, 10.15],
        [4, 5],
      ],
    ],
    shops: [[1.8, 6]],
    lamps: [1.1, 6.9],
  },
  {
    start: QUAY[1],
    end: QUAY[2],
    from: 7.8,
    ribbon: [8.3, 25.52],
    small: [
      [8.9, 6.95],
      [10.9, 6.95],
      [14.6, 6.95],
      [18.4, 6.95],
      [22.3, 6.95],
    ],
    shops: quayShops(3, 8.6, 3.5),
    lamps: [12.9, 18.1, 23.3],
  },
  {
    start: QUAY[2],
    end: QUAY[3],
    from: 25.5,
    ribbon: [25.5, 47.9],
    small: [
      [29.6, 11.65],
      [38, 11.65],
      [27.4, 6.95],
      [33.6, 6.95],
      [41.2, 6.95],
    ],
    shops: quayShops(4, 26.3),
    lamps: [30.7, 35.9, 41.1, 46.3],
  },
  {
    start: QUAY[3],
    end: QUAY[4],
    from: 48.4,
    bays: [
      [
        [48.7, 53.2],
        [12.5, 14.5],
        [6, 3],
      ],
      [
        [48.7, 53.2],
        [7.95, 10.2],
        [6, 4],
      ],
      [
        [54.8, 59.4],
        [12.5, 14.5],
        [4, 3],
      ],
      [
        [54.8, 59.4],
        [8.15, 10.3],
        [6, 4],
      ],
    ],
    shops: [
      [49.4, 53],
      [54.6, 57.5],
      [57.9, 59.4],
    ],
    lamps: [53.8],
  },
];

function side(b: ModelBuilder, glass: PaneBuilder, plan: Side) {
  const wall = new Elevation(b, plan.start, plan.end);
  const { length } = wall;
  const on = ([l, r]: Span): Span => [l - plan.from, r - plan.from];

  // The long windows are cut into lengths, so they aren't all lit at once.
  const { ribbon } = plan;

  const strips = ribbon
    ? RIBBONS.flatMap((y) =>
        lights(on(ribbon), Math.round((ribbon[1] - ribbon[0]) / 5), 0.001).map(
          (u): Opening => ({ u, y })
        )
      )
    : [];

  const long = ribbon
    ? RIBBONS.map((y): Opening => ({ u: on(ribbon), y }))
    : [];

  const bays = (plan.bays ?? []).map(([u, y, panes]) => ({
    hole: { u: on(u), y },
    panes,
  }));

  const small = (plan.small ?? []).map(([u, y]): Opening => ({
    u: around(u - plan.from, 0.42),
    y: around(y, 0.46),
  }));

  const shops = plan.shops.map((u): Opening => ({ u: on(u), y: [1.05, 4.65] }));

  b.use(BLACK);
  wall.skin([0, length], [5.4, 17], OUT, [
    ...long,
    ...bays.map(({ hole }) => hole),
    ...small,
  ]);
  wall.skin([0, length], [-1.6, 5.4], OUT, shops);

  // Closes the gap behind where two walls meet at a bend.
  for (const u of [0, length]) {
    const glazed = long.some((hole) => u >= hole.u[0] && u <= hole.u[1]);

    wall.block(around(u, 0.12), [-1.6, 17], glazed ? 0.08 : OUT - 0.005, -0.2);
  }

  for (const hole of strips)
    barred(wall, glass, hole, {
      v: GLASS,
      paint: WHITE,
      posts: parts(4),
      rails: [0.34, 0.67],
      half: 0.032,
      frame: 0.055,
      lit: 0.55,
      glow: 0x84,
    });

  for (const { hole, panes } of bays)
    barred(wall, glass, hole, {
      v: GLASS,
      paint: WHITE,
      posts: parts(panes[0]),
      rails: parts(panes[1]),
      half: 0.032,
      frame: 0.07,
      lit: 0.7,
      glow: 0x84,
    });

  for (const hole of small)
    barred(wall, glass, hole, {
      v: GLASS,
      paint: WHITE,
      frame: 0.07,
      lit: 0.5,
      glow: 0x90,
    });

  for (const hole of shops) {
    barred(wall, glass, hole, {
      v: GLASS,
      paint: WHITE,
      posts: parts(hole.u[1] - hole.u[0] > 2 ? 3 : 2),
      rails: [0.3, 0.6],
      half: 0.035,
      frame: 0.07,
      lit: 0.8,
      glow: 0x5c,
    });
    b.use(STONE);
    wall.block(
      [hole.u[0] - 0.1, hole.u[1] + 0.1],
      [0.5, 0.72],
      OUT + 0.05,
      OUT
    );
  }

  // Broad piers between the shops, on a plinth.
  b.use(TRIM);

  const edges = [0, ...shops.flatMap(({ u }) => [...u]), length];

  for (let i = 0; i < edges.length; i += 2)
    if (edges[i + 1] - edges[i] > 0.7) {
      const pier: Span = [edges[i] + 0.14, edges[i + 1] - 0.14];

      wall.block(pier, [0.95, 4.75], OUT + 0.12, OUT, "upright");
      wall.block(
        [pier[0] - 0.05, pier[1] + 0.05],
        [4.75, 4.95],
        OUT + 0.2,
        OUT
      );
      wall.block([pier[0] - 0.05, pier[1] + 0.05], [-1, 0.95], OUT + 0.18, OUT);
    }

  // Blocks under the big ledge.
  wall.row([0.1, length - 0.1], [5.02, 5.3], OUT + 0.5, 1.05, 0.34, OUT);

  for (const u of plan.lamps ?? []) {
    b.use(0x606060);
    wall.block(around(u - plan.from, 0.09), [4.5, 4.78], OUT + 0.5, OUT + 0.1);
    b.use(0x808080, 0xffffff);
    wall.block(around(u - plan.from, 0.07), [4.44, 4.5], OUT + 0.48, OUT + 0.3);
    // What it washes over the pier.

    for (const [i, glow] of [
      0x585858, 0x3a3a3a, 0x242424, 0x121212,
    ].entries()) {
      b.use(TRIM, glow);
      patch(
        wall,
        around(u - plan.from, 0.34),
        [3.75 - i * 0.85, 4.6 - i * 0.85],
        OUT + 0.125
      );
    }
  }
}

/** The round end: three tall windows that bend with it, one over another. */
function nose(b: ModelBuilder, glass: PaneBuilder) {
  const walls = NOSE.slice(1).map((end, i) => new Elevation(b, NOSE[i], end));

  const windows: Span[] = [
    [0.5, 4.6],
    [6.75, 10.2],
    [11.9, 14.75],
  ];

  const last = walls.length - 1;

  for (const [i, wall] of walls.entries()) {
    const { length } = wall;
    const span: Span = [0, length];

    b.use(BLACK);

    if (!i || i === last) {
      patch(wall, span, [-1.6, 18.2], 0);
      continue;
    }

    for (const y of [
      [-1.6, windows[0][0]],
      [windows[0][1], windows[1][0]],
      [windows[1][1], windows[2][0]],
      [windows[2][1], 18.2],
    ] satisfies Span[])
      patch(wall, span, y, 0);

    for (const [floor, y] of windows.entries()) {
      const rows = [5, 5, 4][floor];

      // They're each lit as one, all the way round.
      barred(
        wall,
        glass,
        { u: span, y },
        {
          v: -0.12,
          paint: WHITE,
          rails: parts(rows),
          half: 0.032,
          frame: 0,
          lit: 1,
          glow: [0x48, 0x90, 0x6c][floor],
        }
      );
      b.use(WHITE);

      for (const [low, high] of [
        [y[0], y[0] + 0.08],
        [y[1] - 0.08, y[1]],
      ])
        patch(wall, span, [low, high], -0.075);

      for (const u of i % 2 ? [0.035] : i === last - 1 ? [length - 0.04] : [])
        patch(wall, around(u, 0.035), y, -0.075);

      b.use(SHADE);
      wall.face(
        [
          [0, y[1], -0.12],
          [length, y[1], -0.12],
          [length, y[1], 0],
          [0, y[1], 0],
        ],
        [0, -1, 0]
      );
      b.use(TRIM);
      wall.face(
        [
          [0, y[0], -0.12],
          [length, y[0], -0.12],
          [length, y[0], 0],
          [0, y[0], 0],
        ],
        [0, 1, 0]
      );
    }

    b.use(TRIM);
    wall.row([0.05, length], [5.02, 5.3], 0.32, 0.55, 0.28, 0);
  }

  // The sides of its windows, at the wall's own thickness.
  b.use(SHADE);

  for (const y of windows)
    for (const [wall, u, facing] of [
      [walls[1], 0, 1],
      [walls[last - 1], walls[last - 1].length, -1],
    ] as const)
      wall.face(
        [
          [u, y[0], -0.12],
          [u, y[0], 0],
          [u, y[1], 0],
          [u, y[1], -0.12],
        ],
        [facing, 0, 0]
      );
}

/** Mouldings right round it, and a parapet that's plain at the round end. */
function ledges(b: ModelBuilder) {
  const cable = moved([EAST, [-16.11, -30.5]], OUT);
  const quay = moved(QUAY, OUT);
  const round = [cable[0], ...NOSE, ...quay.slice(1)];

  b.use(TRIM);
  course(b, round, [
    [0, 5.26],
    [0.56, 5.3],
    [0.62, 5.5],
    [0.76, 5.72],
    [0.76, 5.84],
    [0, 6.12],
  ]);

  // Over the long windows the cornice has three steps, and over the end two.
  const from = new Elevation(b, cable[1], cable[0]).place(6.4, 0);
  const to = new Elevation(b, quay[0], quay[1]).place(7.7, 0);

  for (const line of [
    [cable[0], from],
    [to, ...quay.slice(2)],
  ]) {
    b.use(TRIM);
    course(b, line, [
      [0, 14.95],
      [0.16, 15],
      [0.16, 15.25],
      [0.34, 15.4],
      [0.34, 15.65],
      [0.08, 15.75],
      [0.08, 16.2],
      [0.26, 16.32],
      [0.26, 16.6],
      [0.06, 16.7],
    ]);
    b.use(BLACK);
    course(b, line, [
      [0.06, 16.7],
      [0.06, 17.9],
      [0.14, 17.94],
      [0.14, 18.1],
      [-0.4, 18.1],
    ]);
  }

  const end = [from, ...NOSE, to];
  b.use(TRIM);
  course(b, end, [
    [0, 15.1],
    [0.16, 15.14],
    [0.24, 15.36],
    [0.24, 15.5],
    [0, 15.62],
  ]);
  b.use(BLACK);
  course(b, end, [
    [0.02, 16.9],
    [0.02, 18.35],
    [0.12, 18.4],
    [0.12, 18.56],
    [-0.4, 18.56],
    [-0.4, 17],
  ]);

  // The piers where the long sides meet the round end.
  const cableSide = new Elevation(b, EAST, [-16.11, -30.5]);
  const quaySide = new Elevation(b, QUAY[0], QUAY[1]);
  b.use(BLACK);
  cableSide.block(
    [cableSide.length - 0.1, cableSide.length + 0.52],
    [-1.6, 18.2],
    OUT,
    -0.3,
    "upright"
  );
  quaySide.block([-0.3, 0.1], [-1.6, 18.2], OUT, -0.3, "upright");

  // A flat strip marks where the round end's bay stops, on each street.
  b.use(TRIM);

  for (const [wall, u] of [
    [cableSide, 48.9],
    [quaySide, 7.3],
  ] satisfies [Elevation, number][])
    wall.block(around(u, 0.3), [6.1, 18.5], OUT + 0.14, OUT);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();

  side(b, glass, CABLE);

  for (const plan of JERVOIS) side(b, glass, plan);
  nose(b, glass);
  ledges(b);

  // The deck behind the round end's parapet, and its flagpole.
  b.use(0x606060);
  b.polygon(
    [-17, 0, -27],
    NOSE.map(([x, z]): Vec => [x, 17.05, z])
  );
  b.use(WHITE);
  b.sides = 6;
  b.cylinder([-18.6, 17, -28.6], [-18.6, 25, -28.6], 0.06);
  b.sides = 8;

  return { solid: b.build(), glass: glass.build() };
}

export const johnChambers: Civic = {
  id: "john-chambers",
  name: "John Chambers Building",
  osm: 1160956638,
  site: [1748986.4, 5427493.7, 1.9],
  create,
};
