import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, head, type Opening, type Span } from "./elevation";
import { cooler, railing, ribbon, spar } from "./masseyParts";
import { around, bar, patch, rim, sheet } from "./officeFronts";
import type { Place } from "./plan";
import type { Civic } from "./types";

// Massey University's Blocks 3, 4, 6 and 9, which the council has as one block
// with the library and Block 5: those two are in masseyLibrary.ts, with the
// court under the glass pyramid. The council's walls and roofs are right for all four,
// and stay. What's here is what they lack: the navy ends and the bands
// of windows of Block 3 and Block 4 on Wallace Street, the steel braces on
// Block 4, its glass stair and the rails round the roofs; the arched dormers
// and the entrances of Block 9; and Block 6's windows and brick panels.
//
// The street side is off Alixun's photos on Panoramax (April 2025). Block 9's
// arches and its canopy are off a photo of about 1999 in the university
// library's archive. The rest, and all the sizes, are off the council's aerial
// photos of 2022 and 2025, and the blocks' names are off the campus map of 2026.
//
// Guessed: where the steel stair on Block 3 lands, how the glass stair is lit,
// Block 6's south wall, and the foot of anything behind the trees.

const WHITE = 0xb4b4b4;
const PALE = 0x969696;
const PANEL = 0x848484;
const NAVY = 0x505050;
const NAVY_LIGHT = 0x5c5c5c;
const STEEL = 0x3e3e3e;
const RAIL = 0xa4a4a4;
const FRAME = 0x707070;
const BRICK = 0x666666;
const LETTERS = 0xd0d0d0;

/** Block 3 and Block 4's rows of windows. */
const ROWS: readonly Span[] = [
  [14.3, 15.6],
  [10.65, 11.95],
  [7, 8.3],
];

/** Block 3's long side has them a little taller. */
const UPPER: readonly Span[] = [
  [14.4, 15.6],
  [10.75, 12.1],
];

function offenberger(b: ModelBuilder) {
  // Thin piers all along the side over the trees, close together.
  const west = new Elevation(b, [-54.02, -58.8], [-54.02, -12]);

  for (const y of UPPER) {
    ribbon(west, [0.3, 46.5], y, { rooms: 11, panes: 44, frame: FRAME });
    b.use(PALE);
    bar(west, [0.1, 46.7], [y[0] - 0.14, y[0]], 0.14);
  }

  b.use(WHITE);

  for (let i = 0; i <= 22; i++)
    west.block(
      around(0.12 + i * 2.116, 0.1),
      [i > 17 ? 4.6 : 8, 15.7],
      0.34,
      0,
      "upright"
    );

  const north = new Elevation(b, [-30.1, -58.84], [-54, -58.84]);
  ribbon(north, [5.5, 20.8], [14, 15.3], { frame: FRAME });
  ribbon(north, [5.5, 15.5], [10.7, 11.9], { frame: FRAME });
  ribbon(north, [17.4, 20.8], [10.7, 11.9], { frame: FRAME });
  b.use(WHITE);

  for (const [l, r, y] of [
    [5.3, 21, 13.86],
    [5.3, 15.6, 10.56],
    [17.3, 21, 10.56],
  ])
    bar(north, [l, r], [y, y + 0.14], 0.16);

  b.use(NAVY);
  north.block([15.95, 16.95], [9.2, 11.4], 0.06);

  // The clerestory over the lower roof behind.
  const clerestory = new Elevation(b, [-30.06, -25.6], [-30.06, -58]);
  ribbon(clerestory, [0.2, 32.2], [14.5, 15.6], { frame: FRAME });
  b.use(PALE);

  for (let i = 0; i <= 10; i++)
    clerestory.block(
      around(0.3 + i * 3.18, 0.12),
      [12, 15.7],
      0.22,
      0,
      "upright"
    );

  const east = new Elevation(b, [-23.42, -12], [-23.42, -52.4]);

  for (const u of [0.7, 3.7, 6.8, 9.9])
    ribbon(east, [u, u + 1.4], [14.1, 15.05], { rooms: 1, panes: 2 });

  ribbon(east, [24.9, 27.2], [8.3, 9.7], { rooms: 1, panes: 3 });
  b.use(NAVY);
  east.block([31.8, 40.3], [2, 11.35], 0.05);

  for (const y of [8.6, 5.7, 2.9])
    ribbon(east, [32.1, 40], [y, y + 2.1], { v: 0.08, rooms: 2, panes: 6 });

  sign(b);
  plant(b);
}

/** The end that faces down Wallace Street, painted navy. */
function sign(b: ModelBuilder) {
  const south = new Elevation(b, [-54.1, -11.96], [-30, -11.96]);
  b.use(NAVY);
  patch(south, [0, 19.8], [2.5, 15.7], 0.04);
  ribbon(south, [1.1, 19.7], [14.35, 15.55], {
    v: 0.06,
    panes: 13,
    frame: NAVY_LIGHT,
    bars: [15.1],
  });
  ribbon(south, [0.9, 19.5], [10.7, 12.15], {
    v: 0.06,
    panes: 13,
    frame: NAVY_LIGHT,
  });
  b.use(NAVY_LIGHT);
  bar(south, [0.9, 19.7], [14.2, 14.35], 0.14);
  bar(south, [0.7, 19.7], [10.55, 10.7], 0.14);
  b.use(LETTERS);
  south.letters("3", [1.35, 12.75, 0.05], 0.95, { flat: true });
  south.letters("MASSEY UNIVERSITY", [8.6, 6.3, 0.05], 0.55, {
    flat: true,
    weight: 0.14,
  });

  // A plain shield, over the name.
  sheet(
    south,
    [
      [8.12, 7.35],
      [8.6, 7.02],
      [9.08, 7.35],
      [9.08, 8.2],
      [8.12, 8.2],
    ],
    0.06
  );

  // The bank beside it is held up by a wall in the same navy, and a steel stair
  // goes up the side of the building from there.
  b.use(NAVY);
  b.box([-59.6, 2, -12.6], [-54.02, 8.55, -12.15]);
  b.box([-59.6, 2, -17], [-59.2, 8.55, -12.6]);
  b.use(PANEL);
  b.box([-59.2, 8, -17], [-54.02, 8.45, -12.6]);
  b.use(RAIL);
  railing(
    b,
    [
      [-59.4, 8.5, -17],
      [-59.4, 8.5, -12.4],
      [-54.6, 8.5, -12.4],
    ],
    { every: 0.55, under: [0.12] }
  );

  const flights: [Vec, Vec][] = [
    [
      [-55.9, 8.5, -13.6],
      [-55.9, 10.7, -17.6],
    ],
    [
      [-54.9, 10.7, -17.6],
      [-54.9, 12.9, -13.6],
    ],
  ];

  for (const [p, q] of flights) {
    for (const x of [-0.42, 0.42]) {
      const [l, r] = [p, q].map(([px, y, z]): Vec => [px + x, y, z]);
      b.use(STEEL);
      spar(b, l, r, 0.13, 4);
      b.use(RAIL);
      railing(b, [l, r], { every: 1.4 });
    }

    b.use(STEEL);

    for (let i = 0; i < 9; i++) {
      const t = (i + 0.5) / 9;
      const [y, z] = [p[1] + 2.2 * t, p[2] + (q[2] - p[2]) * t];
      b.box([p[0] - 0.4, y - 0.03, z - 0.14], [p[0] + 0.4, y + 0.02, z + 0.14]);
    }
  }

  b.use(STEEL);
  b.box([-56.4, 10.55, -18.8], [-54.05, 10.7, -17.6]);
  b.box([-55.4, 12.75, -13.6], [-54.05, 12.9, -12.3]);

  for (const [x, y, z] of [
    [-56.3, 10.6, -18.7],
    [-56.3, 10.6, -17.7],
    [-55.35, 12.8, -12.4],
  ])
    spar(b, [x, 8.3, z], [x, y, z], 0.07, 4);

  const west = new Elevation(b, [-54.02, -58.8], [-54.02, -12]);
  b.use(NAVY);
  patch(west, [45.2, 46.1], [12.9, 15], 0.09);
}

/** The glazed plant room on Block 3, its flues, and the rail round the roof. */
function plant(b: ModelBuilder) {
  const [x0, x1, z0, z1] = [-49.36, -36.84, -40.56, -35.34];

  for (const [from, to] of [
    [
      [x0, z0],
      [x0, z1],
    ],
    [
      [x0, z1],
      [x1, z1],
    ],
    [
      [x1, z1],
      [x1, z0],
    ],
    [
      [x1, z0],
      [x0, z0],
    ],
  ] as const) {
    const wall = new Elevation(b, [from[0], from[1]], [to[0], to[1]]);
    ribbon(wall, [0.3, wall.length - 0.3], [20.1, 21.5], {
      rooms: 1,
      lit: 0,
      panes: Math.round(wall.length / 1.05),
      frame: 0xa0a0a0,
      bars: [20.8],
      glass: 0x4a4a4a,
    });
    b.use(WHITE);
    bar(wall, [-0.25, wall.length + 0.25], [21.9, 22.12], 0.25);
  }

  b.use(PALE);

  for (const x of [-47.6, -46.4, -40.2])
    b.cylinder([x, 17, -34.7], [x, 21.4, -34.7], 0.22);

  b.use(RAIL);
  railing(b, [
    [-30.3, 17.3, -58.9],
    [-54.4, 17.3, -58.9],
    [-54.4, 17.3, -11.8],
    [-34.6, 17.3, -11.8],
  ]);
}

function wallaceStreet(b: ModelBuilder) {
  const west = new Elevation(b, [-39.7, -4.95], [-39.7, 37.4]);
  const east = new Elevation(b, [-18.06, 37.4], [-18.06, -4.85]);
  const bay = 4.68;

  for (const y of ROWS) {
    ribbon(west, [0.2, 42.2], y, { rooms: 9, panes: 36, frame: FRAME });
    ribbon(east, [0.3, 42], y, { rooms: 12, panes: 36, frame: FRAME });
    b.use(WHITE);
    bar(west, [0.1, 42.3], [y[0] - 0.12, y[0]], 0.13);
    bar(east, [0.1, 42.2], [y[0] - 0.12, y[0]], 0.13);
  }

  ribbon(west, [23.6, 42.1], [1.76, 3.1], {
    rooms: 4,
    panes: 34,
    frame: FRAME,
    wide: 0.1,
  });

  for (let i = 0; i <= 9; i++) {
    const u = Math.min(Math.max(0.22 + i * bay, 0.25), 42.1);
    b.use(WHITE);
    west.block(around(u, 0.24), [-0.6, 15.9], 0.42, 0, "upright");
    b.use(PALE);
    east.block(around(u, 0.13), [2, 15.9], 0.24, 0, "upright");
  }

  for (const i of [2, 6]) brace(west, 0.22 + (i + 0.5) * bay, bay);

  const south = new Elevation(b, [-39.86, 37.42], [-18, 37.42]);
  b.use(NAVY);
  patch(south, [0, south.length], [-0.4, 17.45], 0.04);
  patch(
    new Elevation(b, [-39.9, 36.9], [-39.9, 37.46]),
    [0, 0.56],
    [-0.4, 15.9],
    0
  );
  b.use(WHITE);
  bar(south, [0, south.length], [17.45, 17.55], 0.1, -0.2);

  stair(b);
  slot(b);

  b.use(RAIL);
  railing(b, [
    [-39.9, 17.4, -4.9],
    [-39.9, 17.4, 37.4],
    [-18, 17.4, 37.4],
    [-18, 16.4, -4.8],
  ]);

  for (const [x, z] of [
    [-32.6, 34.8],
    [-31, 34.8],
    [-24.6, 34.6],
    [-37.4, 34.2],
  ])
    cooler(b, [x, 16.2, z], [1.2, 1.7, 1]);

  // A duct that goes round the middle of the roof.
  b.use(PANEL);

  const ducts: [Vec, Vec][] = [
    [
      [-35.5, 16.2, 17.4],
      [-26, 16.9, 18],
    ],
    [
      [-35.5, 16.2, 29.4],
      [-26, 16.9, 30],
    ],
    [
      [-26.6, 16.2, 18],
      [-26, 16.9, 29.4],
    ],
  ];

  for (const [p, q] of ducts) b.box(p, q);
}

/** Dark steel over a bay, put there against earthquakes: legs that lean together, floor by floor. */
function brace(wall: Elevation, u: number, bay: number) {
  const { b } = wall;
  b.use(STEEL);

  for (const y of [12.6, 9, 5.4]) {
    wall.block(
      [u - bay / 2 - 1, u + bay / 2 + 1],
      [y - 0.16, y + 0.16],
      0.62,
      0.42
    );

    for (const side of [-1, 1])
      wall.block(
        around(u + side * (bay / 2 + 0.75), 0.34),
        [y - 0.42, y + 0.42],
        0.58,
        0.42
      );
  }

  for (const [foot, top] of [
    [12.7, 15.8],
    [9.1, 12.5],
    [5.5, 8.9],
    [1.6, 5.3],
  ])
    for (const side of [-1, 1]) {
      const [low, high] = [u + side * (bay / 2 - 0.3), u + side * 0.35];

      const line: Span[] = [
        [low, foot],
        [high, top],
      ];

      wall.band(side < 0 ? line : line.toReversed(), 0.34, 0.6, 0.42);
    }
}

/** The glass stair that stands against Block 4's navy end. */
function stair(b: ModelBuilder) {
  const [l, r, wall, front] = [-29.98, -26.95, 37.46, 43.02];

  const sides: [Elevation, number][] = [
    [new Elevation(b, [l, wall], [l, front]), 8],
    [new Elevation(b, [l, front], [r, front]), 5],
    [new Elevation(b, [r, front], [r, wall]), 8],
  ];

  for (const [side, panes] of sides) {
    const long = side.length;
    b.use(0x565656, 0x363636);
    patch(side, [0, long], [-0.3, 18.85], 0.04);

    // The flights inside, back and forth.
    b.use(0x9c9c9c, 0x5c5c5c);

    for (let i = 0; i < 9; i++) {
      const y = 0.6 + i * 1.83;

      if (panes === 5) {
        patch(side, [0.2, long - 0.2], [y + (i % 2) * 0.3, y + 0.24], 0.05);
        continue;
      }

      const [p, q] = i % 2 ? [0.9, long - 1.1] : [long - 1.1, 0.9];
      sheet(
        side,
        [
          [p, y],
          [q, y + 1.83],
          [q, y + 2.1],
          [p, y + 0.27],
        ],
        0.05
      );
    }

    b.use(STEEL);

    for (let i = 0; i <= panes; i++)
      patch(side, around((long * i) / panes, 0.045), [-0.3, 18.85], 0.07);

    for (let y = 1; y < 18.8; y += 1.22)
      patch(side, [0, long], [y, y + 0.06], 0.075);
  }

  b.use(0x5a5a5a);

  for (const [x, z] of [
    [l, front],
    [r, front],
    [l, wall + 0.1],
    [r, wall + 0.1],
  ])
    spar(b, [x, -0.3, z], [x, 18.9, z], 0.13, 4);

  b.use(WHITE);
  const ridge = (l + r) / 2;

  b.prism(
    [
      [l - 0.5, 18.85],
      [r + 0.5, 18.85],
      [r + 0.5, 19.08],
      [ridge, 19.62],
      [l - 0.5, 19.08],
    ],
    35.95,
    43.5
  );
}

/** The lift tower between Blocks 3 and 4, and the dark glass under it. */
function slot(b: ModelBuilder) {
  const west = new Elevation(b, [-34.36, -13.1], [-34.36, -1]);
  b.use(NAVY);
  patch(west, [1.1, 8.2], [2, 15.8], 0.03);
  ribbon(west, [3.6, 7.2], [3.4, 15.4], {
    v: 0.05,
    rooms: 1,
    panes: 4,
    lit: 1,
    glass: 0x3a3a3a,
    frame: FRAME,
    bars: [5.1, 6.8, 8.5, 10.2, 11.9, 13.6],
  });
  b.use(0x4a4a4a);
  patch(west, [2.6, 3.5], [17.6, 19.7], 0.03);
  b.use(WHITE);
  bar(west, [-0.1, 12.2], [23.75, 23.98], 0.14);

  const south = new Elevation(b, [-34.3, -0.96], [-30, -0.96]);
  b.use(0x4c4c4c);
  patch(south, [0.4, 1.8], [19.6, 23.2], 0.03);
  patch(south, [2.6, 3.7], [20.4, 22.6], 0.03);

  // Aerials, and a stair that winds up to them.
  b.use(RAIL);

  for (const [x, z] of [
    [-34.1, -12.7],
    [-34.1, -1.2],
    [-30.3, -1.3],
  ]) {
    spar(b, [x, 22.6, z], [x, 26.2, z], 0.05);
    b.box([x - 0.13, 24.6, z - 0.13], [x + 0.13, 26, z + 0.13]);
  }

  b.use(PANEL);
  spar(b, [-33, 16.2, 0.4], [-33, 21.4, 0.4], 0.09, 4);

  for (let i = 0; i < 20; i++) {
    const [a, c] = [i * 0.5, (i + 1) * 0.5];
    const y = 16.4 + i * 0.24;
    b.slab(
      [
        [-33, y, 0.4],
        [-33 + Math.cos(a) * 0.95, y, 0.4 + Math.sin(a) * 0.95],
        [-33 + Math.cos(c) * 0.95, y, 0.4 + Math.sin(c) * 0.95],
      ],
      [0, 0.06, 0]
    );
  }
}

/** One of Block 9's round-headed windows, up through the edge of its roof. */
function dormer(wall: Elevation, u: number, foot = 10.45) {
  const { b } = wall;

  const hole: Opening = {
    u: around(u, 1.26),
    y: [foot, 13.42],
    rise: 1.2,
  };

  const line = head(hole);
  const spring = 13.42 - 1.2;
  b.use(0x343434, 0x2a2a2a);
  sheet(wall, [[u - 1.26, foot], ...line, [u + 1.26, foot]], 0.05);
  b.use(WHITE);
  rim(wall, line, 0.2, 0.09);

  for (const side of [-1, 1])
    patch(wall, around(u + side * 1.32, 0.08), [foot, spring], 0.09);

  bar(wall, around(u, 1.45), [foot - 0.12, foot], 0.16);
  patch(wall, around(u, 1.26), around(spring, 0.05), 0.075);

  // Its bars fan out from the middle, over a short pier.
  for (const angle of [-54, -27, 0, 27, 54]) {
    const turn = (angle * Math.PI) / 180;
    const [s, c] = [Math.sin(turn), Math.cos(turn)];
    sheet(
      wall,
      [
        [u - c * 0.03, spring + s * 0.03],
        [u + c * 0.03, spring - s * 0.03],
        [u + s * 1.22 + c * 0.03, spring + c * 1.16 - s * 0.03],
        [u + s * 1.22 - c * 0.03, spring + c * 1.16 + s * 0.03],
      ],
      0.075
    );
  }

  b.use(PALE);
  wall.block(around(u, 0.36), [foot, spring - 0.25], 0.14, 0.05);
}

function studentServices(b: ModelBuilder) {
  const north = new Elevation(b, [5.3, -37.22], [-17.7, -37.22]);
  const south = new Elevation(b, [-17.7, -18.52], [4.9, -18.52]);
  const east = new Elevation(b, [6.52, -20], [6.52, -35.7]);
  const west = new Elevation(b, [-19.1, -36.3], [-19.1, -19.5]);

  for (const x of [-12.85, -5.9, 0.1]) dormer(north, 5.3 - x);

  for (const x of [-12.2, -5.2, 0.7]) dormer(south, x + 17.7);

  for (const z of [-24.75, -30.8]) dormer(east, -20 - z);

  const small = { frame: WHITE, rooms: 1 };

  for (const [u, wide, panes] of [
    [1, 1.9, 2],
    [6.6, 3.7, 4],
    [16.2, 1.9, 2],
    [20.4, 1.6, 2],
  ])
    ribbon(north, [u, u + wide], [8.5, 9.7], { ...small, panes });

  ribbon(east, [0.1, 4.2], [8.5, 9.7], { ...small, panes: 4 });
  ribbon(east, [4.9, 9.7], [8.5, 9.7], { ...small, panes: 5 });
  ribbon(east, [10.8, 15.1], [8.5, 9.7], { ...small, panes: 4 });

  for (const [u, wide] of [
    [1.5, 2.2],
    [8.2, 2.4],
    [14.4, 2.2],
  ])
    ribbon(south, [u, u + wide], [8.7, 9.8], { ...small, panes: 3 });

  for (const u of [1.4, 5.2, 12, 15.2])
    ribbon(west, [u, u + 1.7], [8.5, 9.7], { ...small, panes: 2 });

  // Its white gutter, all round.
  b.use(WHITE);

  const gutters: [Elevation, Span, number[]][] = [
    [north, [0, 23], [5.2, 11.2, 18.15]],
    [south, [0, 22.6], [5.5, 12.5, 18.4]],
    [east, [0, 15.7], [4.75, 10.8]],
    [west, [0, 16.8], [8.55]],
  ];

  for (const [wall, span, gaps] of gutters)
    for (const part of between(span, gaps))
      bar(wall, part, [11.72, 11.96], 0.14);

  // The arched porch at the back.
  const porch = new Elevation(b, [-20.16, -29.2], [-20.16, -26.3]);
  dormer(porch, 1.45, 10.2);

  slates(b);
  canopy(b);
  courtyard(b);
}

/** Block 9's roof is dark slate up to a white flat top: its corners, foot and head. */
const SLATE: [Place, Place][] = [
  [
    [-17.7, -37.1],
    [-13.6, -32.3],
  ],
  [
    [5.25, -37.1],
    [1, -32.3],
  ],
  [
    [6.4, -35.7],
    [1.6, -31.7],
  ],
  [
    [6.4, -20],
    [1.6, -24],
  ],
  [
    [4.95, -18.6],
    [1, -23.4],
  ],
  [
    [-17.7, -18.6],
    [-13.6, -23.4],
  ],
  [
    [-19, -19.9],
    [-14.2, -24],
  ],
  [
    [-19, -36.2],
    [-14.2, -31.7],
  ],
];

function slates(b: ModelBuilder) {
  b.use(0x545454);

  SLATE.forEach(([foot, top], i) => {
    const [nextFoot, nextTop] = SLATE[(i + 1) % SLATE.length];

    b.quad(
      [-6.3, 9, -27.8],
      [foot[0], 11.72, foot[1]],
      [nextFoot[0], 11.72, nextFoot[1]],
      [nextTop[0], 16.5, nextTop[1]],
      [top[0], 16.5, top[1]]
    );
  });
}

/** What's left of a run once each dormer has had its width. */
const between = ([from, to]: Span, gaps: number[]): Span[] =>
  [...gaps, to + 1.5].map((gap, i): Span => [
    i ? gaps[i - 1] + 1.5 : from,
    Math.min(gap - 1.5, to),
  ]);

/** The way in from the bank: a bridge to a glass barrel vault. */
function canopy(b: ModelBuilder) {
  const end = new Elevation(b, [-9.36, -42.2], [-9.36, -40]);
  const arch: Opening = { u: [0.05, 2.15], y: [8.2, 10.72], rise: 0.6 };
  const line = head(arch);
  b.use(0x3c3c3c, 0x323232);
  sheet(end, [[0.05, 8.2], ...line, [2.15, 8.2]], 0.03);
  b.use(WHITE);
  rim(end, line, 0.16, 0.07);

  for (const angle of [-60, -30, 0, 30, 60]) {
    const turn = (angle * Math.PI) / 180;
    const [s, c] = [Math.sin(turn), Math.cos(turn)];
    sheet(
      end,
      [
        [1.1 - c * 0.025, 9.75 + s * 0.025],
        [1.1 + c * 0.025, 9.75 - s * 0.025],
        [1.1 + s * 1.05 + c * 0.025, 9.75 + c * 0.9 - s * 0.025],
        [1.1 + s * 1.05 - c * 0.025, 9.75 + c * 0.9 + s * 0.025],
      ],
      0.05
    );
  }

  bar(end, [0.05, 2.15], [9.7, 9.8], 0.08);

  const side = new Elevation(b, [-5.8, -42.24], [-9.3, -42.24]);
  ribbon(side, [0.2, 3.4], [7.8, 10.1], { rooms: 1, panes: 4, frame: WHITE });

  b.use(PANEL);
  b.slab(
    [
      [-9.4, 7.65, -42.1],
      [-19.6, 8.95, -42.1],
      [-19.6, 8.95, -40.1],
      [-9.4, 7.65, -40.1],
    ],
    [0, -0.3, 0]
  );
  b.box([-14.6, 2, -41.5], [-14.2, 8, -40.7]);
  b.use(RAIL);

  for (const z of [-42.05, -40.15])
    railing(
      b,
      [
        [-19.4, 8.95, z],
        [-9.5, 7.68, z],
      ],
      { every: 0.9 }
    );
}

/** Block 9's ground floor on the court to the east, with a terrace on it. */
function courtyard(b: ModelBuilder) {
  const wall = new Elevation(b, [9.76, -15.4], [9.76, -40.3]);

  const bays: Span[] = [
    [3.4, 5.9],
    [6.45, 8.8],
    [15.4, 17.8],
    [18.3, 20.65],
    [21.4, 23.85],
  ];

  bays.forEach((bay, i) => {
    ribbon(wall, bay, [0.15, 3.2], {
      v: 0.06,
      rooms: 1,
      panes: 4,
      lit: i % 2 ? 0 : 1,
      frame: 0x909090,
      bars: [2.4],
    });
  });

  b.use(WHITE);

  for (const u of [3.1, 6.2, 9.05, 15.1, 18.05, 21, 24.2])
    wall.block(around(u, 0.2), [-0.3, 3.4], 0.3, 0, "upright");

  // Glass on sloping ribs keeps the rain off.
  for (const [l, r] of [
    [2.9, 9.9],
    [14.9, 24.3],
  ]) {
    for (const under of [0, 0.05]) {
      b.use(under ? 0x5c5c5c : 0x9c9c9c);
      wall.face(
        [
          [l, 5.6 - under, 0],
          [r, 5.6 - under, 0],
          [r, 4.85 - under, 1.6],
          [l, 4.85 - under, 1.6],
        ],
        [0, under ? -1 : 1, under ? -0.4 : 0.4]
      );
    }

    b.use(WHITE);
    const ribs = Math.round((r - l) / 2.3);

    for (let i = 0; i <= ribs; i++) {
      const u = l + ((r - l) * i) / ribs;
      spar(b, wall.at([u, 5.68, 0]), wall.at([u, 4.9, 1.65]), 0.07, 4);
      spar(b, wall.at([u, 4.2, 0]), wall.at([u, 4.95, 1.4]), 0.05);
    }

    spar(b, wall.at([l, 4.85, 1.62]), wall.at([r, 4.85, 1.62]), 0.07, 4);
  }

  // The gate in the middle: a pale frame round dark slats.
  const gate = new Elevation(b, [9.95, -26], [9.95, -29.6]);
  b.use(WHITE);
  gate.block([0, 0.5], [-0.3, 8.25], 0.24, 0, "upright");
  gate.block([3.1, 3.6], [-0.3, 8.25], 0.24, 0, "upright");
  gate.block([0, 3.6], [7.75, 8.3], 0.26);
  gate.block([0.5, 3.1], [3.05, 3.4], 0.2);
  b.use(0x4a4a4a);
  patch(gate, [0.5, 3.1], [3.4, 7.75], 0.03);
  b.use(0x686868);

  for (let y = 3.6; y < 7.6; y += 0.36)
    patch(gate, [0.55, 3.05], [y, y + 0.16], 0.06);

  ribbon(gate, [0.5, 3.1], [-0.1, 3.05], { rooms: 1, lit: 1, panes: 4 });
  b.use(0x9c9c9c);
  gate.block([0.1, 3.5], [3, 3.08], 1.5, 0.2);

  b.use(RAIL);
  railing(b, [
    [6.6, 7, -40.2],
    [9.5, 7, -40.2],
    [9.6, 7, -29.8],
  ]);

  // The glass roof at the corner, and the slats beside it.
  b.use(WHITE);

  for (let i = 0; i <= 6; i++) {
    const x = 0 + i * 1.5;
    spar(b, [x, 6.48, -18.4], [x, 6.48, -15.5], 0.045);
  }

  for (let i = 0; i < 4; i++) {
    const z = -23.4 + i * 1.5;
    spar(b, [6.6, 6.48, z], [9.3, 6.48, z], 0.045);
  }

  b.use(0x5e5e5e);

  for (let i = 0; i < 9; i++)
    b.box([-4.9 + i * 0.55, 4.4, -18.3], [-4.78 + i * 0.55, 4.55, -12.2]);
}

/** The dark glass wall that closes the court between Blocks 4 and 5. */
function courtWall(b: ModelBuilder) {
  const south = new Elevation(b, [-18, 37.38], [-2.2, 37.38]);
  b.use(NAVY_LIGHT);
  patch(south, [0, 15.7], [-0.2, 12], 0.03);
  b.use(PALE);
  bar(south, [0, 15.7], [11.85, 12.12], 0.2);
  ribbon(south, [0.2, 15.6], [8.7, 11.5], {
    panes: 13,
    rooms: 4,
    bars: [10.6],
  });
  ribbon(south, [0.2, 4], [4.9, 7.8], { panes: 4, rooms: 1 });
  ribbon(south, [4.4, 13.2], [5, 7.8], { panes: 8, rooms: 2 });
  ribbon(south, [0.2, 4], [0.6, 3.6], { panes: 4, rooms: 1 });

  b.use(RAIL);
  railing(
    b,
    [
      [-13.7, 4.75, 38],
      [-13.7, 4.75, 49.3],
      [-10, 4.75, 49],
      [-7.2, 4.75, 47],
      [-5.6, 4.75, 44],
      [-5, 4.75, 40.4],
    ],
    { every: 1.8 }
  );
}

function blockSix(b: ModelBuilder) {
  const north = new Elevation(b, [67.3, 29.46], [37, 29.46]);
  ribbon(north, [0.4, 29.9], [11.75, 12.3], {
    panes: 24,
    rooms: 1,
    lit: 0,
    frame: 0x5c5c5c,
  });
  ribbon(north, [0.5, 29.8], [8.35, 10], { panes: 30, rooms: 6 });
  ribbon(north, [3, 27.4], [6, 7], { panes: 18, rooms: 6, frame: PALE });
  b.use(WHITE);
  bar(north, [0, 30.3], [10.1, 11.7], 0.12);
  bar(north, [0, 30.3], [7.15, 8.25], 0.12);

  for (let i = 0; i <= 6; i++)
    north.block(around(0.25 + i * 4.97, 0.16), [7.1, 11.75], 0.2, 0, "upright");

  for (let i = 0; i < 12; i++)
    if (i % 2) {
      const u = 3 + i * 2.03;
      patch(north, [u, u + 1.1], [5.9, 7.1], 0.09);
    }

  const wing = new Elevation(b, [79.5, 32.86], [67.3, 32.86]);
  b.use(BRICK);
  patch(wing, [0, 12.2], [6.4, 8.9], 0.03);
  b.use(WHITE);

  for (let i = 0; i <= 4; i++)
    wing.block(around(0.2 + i * 2.95, 0.15), [3, 9], 0.16, 0, "upright");

  bar(wing, [0, 12.2], [8.75, 9.12], 0.2);
  ribbon(wing, [0.6, 11.6], [5.1, 6.1], { panes: 12, rooms: 4 });

  // Its roof stops short of the ridge, with windows to the south under that.
  const upper = new Elevation(b, [37, 37.66], [67.2, 37.66]);
  ribbon(upper, [0.3, 29.9], [12.8, 15], { panes: 24, rooms: 6 });
  b.use(WHITE);

  for (let i = 0; i <= 6; i++)
    upper.block(around(0.3 + i * 4.93, 0.14), [12.4, 15.4], 0.2, 0, "upright");

  bar(upper, [0, 30.2], [15.4, 15.75], 0.45);

  const south = new Elevation(b, [37.1, 54.94], [79.4, 54.94]);
  b.use(BRICK);
  patch(south, [0.3, 19.8], [4.6, 7.1], 0.02);
  ribbon(south, [0.5, 19.6], [7.2, 8.4], { panes: 20, rooms: 5 });
  b.use(WHITE);

  for (let i = 0; i <= 4; i++)
    south.block(around(0.4 + i * 4.8, 0.14), [4.6, 8.9], 0.12, 0, "upright");

  bar(south, [-0.2, 42.6], [8.9, 9.2], 0.3);
  b.use(NAVY);
  patch(south, [20.6, 22.2], [4.6, 7.2], 0.03);
  patch(south, [31.5, 32.6], [4.2, 6.7], 0.03);

  for (const u of [24, 27, 34.5, 37.5, 40])
    ribbon(south, [u, u + 1.4], [7, 7.8], { rooms: 1, panes: 2 });

  const east = new Elevation(b, [79.54, 54.9], [79.54, 32.9]);

  for (const u of [4, 9.5, 15.6])
    ribbon(east, [u, u + 2], [6.3, 7.6], { rooms: 1, panes: 2 });

  const link = new Elevation(b, [32.8, 33.76], [24.7, 33.76]);
  ribbon(link, [0.4, 7.7], [10.8, 12.3], { panes: 7, rooms: 2 });
  ribbon(link, [0.4, 7.7], [7.4, 8.9], { panes: 7, rooms: 2 });
  ribbon(link, [2.6, 7.7], [3, 5.6], { panes: 5, rooms: 1 });

  const foot = new Elevation(b, [22.1, 56.34], [36.3, 55.94]);
  ribbon(foot, [2, 13.4], [9.6, 11.3], { panes: 10, rooms: 3 });

  // Extractors, in the rows they stand in.
  b.use(0x9a9a9a);

  for (const [x, z] of [
    [38.4, 46],
    [38.4, 48],
    [38.4, 51.5],
    [44.2, 40.2],
    [44.2, 43.2],
    [44.2, 46.2],
    [44.2, 51.4],
    [40.2, 53.2],
    [54.6, 53],
    [59, 53],
    [65.7, 53],
    [58.6, 47.4],
    [64.4, 47.4],
    [72, 51],
    [73.8, 51],
    [76.8, 51],
  ]) {
    b.sides = 6;
    b.cylinder([x, 9, z], [x, z > 49 ? 10.6 : 11.7, z], 0.32);
    b.sides = 8;
  }
}

export const masseyWallace: Civic = {
  id: "massey-wallace",
  name: "Massey University, Blocks 3, 4, 6 and 9",
  osm: 25374031,
  site: [1748636.1, 5426117.3, 30.5],
  // The only panes read off its photos were Block 5's: see masseyLibrary.ts.
  instead: "glass",
  create: () => {
    const b = new ModelBuilder();
    offenberger(b);
    wallaceStreet(b);
    studentServices(b);
    courtWall(b);
    blockSix(b);

    return { solid: b.build() };
  },
};
