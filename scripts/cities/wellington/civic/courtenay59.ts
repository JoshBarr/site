import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import {
  applied,
  awning,
  clearOf,
  edged,
  returned,
  SUNK,
} from "./courtenayParts";
import { course, moved, shops } from "./cubaParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { around, bar, patch, post } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import { barred } from "./taranakiParts";
import type { Civic } from "./types";

// 57 to 61 Courtenay Place, on the corner of Tory Street: six floors of
// offices in a white frame over parking and shops, with blue-grey glass in its
// middle and in its two notched corners, and sloping glass on its verandah.
//
// It's off Bayleys' photos of the front and the back (2026), with its heights
// off the council's textured survey of 2022. The council's block, its
// verandah's slab and the slopes on that are behind it.
//
// Guessed: the shops' own fronts, in shade in every photo. Their boards are a
// chain's, so they're plain.

const WHITE = 0xa4a4a4;
const FRAME = 0xb0b0b0;
const JOINT = 0x8c8c8c;
const BEIGE = 0x848484;
const SPANDREL = 0x585858;
const MULLION = 0x7c7c7c;
const TRIM = 0x444444;
const BOARD = 0x9e9e9e;
const GLAZED = 0x3a3a3a;

const TOP = 25.05;
const FOOT = 3.6;

/** The four floors of plain windows, and the two that share taller ones. */
const ROWS: readonly Span[] = [
  [7.15, 8.9],
  [10.22, 11.97],
  [13.32, 15.07],
  [16.38, 18.13],
];

const TALL: Span = [18.75, 24.05];

/** What's clear on each floor where it's all glass: the rest is spandrels. */
const CLEAR: readonly Span[] = [
  [6.95, 8.95],
  [10, 12],
  [13.08, 15.1],
  [16.14, 18.16],
  [19.2, 21.22],
  [22.26, 24.3],
];

/** All glass, floor by floor: a third of the floors are lit at night. */
function curtain(
  wall: Elevation,
  glass: PaneBuilder,
  [l, r]: Span,
  {
    v,
    across,
    heights: [foot, top],
    clear = CLEAR,
    seed,
  }: {
    v: number;
    across: number;
    heights: Span;
    clear?: readonly Span[];
    seed: number;
  }
) {
  const { b } = wall;
  const shown = clear.filter((y) => y[1] > foot && y[0] < top);
  let from = foot;

  shown.forEach((y, i) => {
    const low = Math.max(y[0], foot);
    wall.glaze(
      glass,
      { u: [l, r], y: [low, y[1]] },
      { v, across, lit: 0.33, glow: 0x74, seed: seed + i * 13 }
    );
    b.use(SPANDREL);

    if (low > from) patch(wall, [l, r], [from, low], v + 0.005);

    from = y[1];
  });
  patch(wall, [l, r], [from, top], v + 0.005);
  b.use(MULLION);

  for (let i = 0; i <= across; i++)
    patch(
      wall,
      around(l + 0.03 + ((r - l - 0.06) * i) / across, 0.03),
      [foot, top],
      v + 0.035
    );

  for (const y of shown.flat()) patch(wall, [l, r], around(y, 0.02), v + 0.03);
}

/** Pairs of windows, four floors of them, and what goes round the tall ones. */
function bays(
  wall: Elevation,
  glass: PaneBuilder,
  {
    pairs,
    tall,
    groups,
    parking,
    holes = [],
    seed,
  }: {
    pairs: readonly Span[];
    tall: readonly Span[];
    /** Which of the tall ones share a frame. */
    groups: readonly (readonly number[])[];
    parking: readonly Span[];
    holes?: readonly Opening[];
    seed: number;
  }
) {
  const { b, length } = wall;

  const windows = ROWS.flatMap((y) => pairs.map((u): Opening => ({ u, y })));

  b.use(WHITE);
  wall.skin(
    [0, length],
    [FOOT, TOP],
    0,
    [
      ...windows,
      ...tall.map((u): Opening => ({ u, y: TALL })),
      ...parking.map((u): Opening => ({ u, y: [FOOT, 5.8] })),
      ...holes,
    ],
    -0.24
  );

  windows.forEach((hole, i) =>
    barred(wall, glass, hole, {
      v: SUNK,
      paint: MULLION,
      posts: [0.5],
      half: 0.05,
      frame: 0.05,
      lit: 0.33,
      glow: 0x78,
      seed: seed + i * 7,
    })
  );

  tall.forEach((u, i) =>
    curtain(wall, glass, u, {
      v: SUNK,
      across: 2,
      heights: TALL,
      clear: [
        [18.95, 21.22],
        [22.2, 24],
      ],
      seed: seed + 300 + i * 11,
    })
  );

  // Parking behind two rails, too dark to see into.
  for (const u of parking) {
    b.use(0x3a3a3a);
    patch(wall, u, [FOOT, 5.8], -0.23);
    b.use(0x8c8c8c);

    for (const y of [4.1, 4.6]) bar(wall, u, around(y, 0.05), -0.02, -0.12);
  }

  for (const group of groups) {
    const [first, last] = [tall[group[0]], tall[group[group.length - 1]]];
    const span: Span = [first[0] - 0.5, last[1] + 0.5];

    const posts: Span[] = [
      [span[0], first[0]],
      ...group.slice(1).map((n): Span => [tall[n - 1][1], tall[n][0]]),
      [last[1], span[1]],
    ];

    b.use(FRAME);
    wall.moulding(span, [
      [0, TALL[1]],
      [0.34, TALL[1]],
      [0.46, TALL[1] + 0.12],
      [0.46, TALL[1] + 0.42],
      [0.32, TALL[1] + 0.58],
      [0, TALL[1] + 0.58],
    ]);

    for (const u of posts) {
      wall.block(u, [TALL[0] + 0.1, TALL[1]], 0.36, 0, "upright");
      wall.moulding(u, [
        [0, TALL[0] - 0.55],
        [0.46, TALL[0] - 0.2],
        [0.46, TALL[0] + 0.12],
        [0.36, TALL[0] + 0.2],
      ]);
    }

    b.use(TRIM);

    for (const n of group)
      wall.block(tall[n], [TALL[0] - 0.18, TALL[0]], 0.14, SUNK);
  }

  // The joints between its panels.
  b.use(JOINT);

  for (const y of [6.45, 9.55, 12.65, 15.72])
    patch(wall, [0, length], around(y, 0.012), 0.006);
}

/** The glass up the middle, a round column down it and a block on its head. */
function middle(front: Elevation, glass: PaneBuilder) {
  const { b } = front;

  for (const [i, u] of (
    [
      [8.15, 10.8],
      [11.5, 14.35],
    ] satisfies Span[]
  ).entries())
    curtain(front, glass, u, {
      v: SUNK,
      across: 2,
      heights: [FOOT, 24.4],
      clear: [[4.4, 5.85], ...CLEAR],
      seed: 71 + i * 3,
    });

  b.use(BEIGE);
  post(front, [11.15, -0.05], [FOOT, 24.1], 0.44);

  for (const u of [
    [8.1, 11.11],
    [11.19, 14.4],
  ] satisfies Span[])
    front.moulding(u, [
      [-0.2, 23.95],
      [0.2, 23.95],
      [0.75, 24.5],
      [0.75, 25.7],
      [-0.6, 25.7],
      [-0.6, 25],
    ]);
  b.use(0x5c5c5c);
  patch(front, [11.1, 11.2], [24.3, 25.6], 0.6);
}

/** The glass in a notched corner, which has a fold in it. */
function corner(
  b: ModelBuilder,
  glass: PaneBuilder,
  line: readonly Place[],
  across: readonly number[],
  seed: number
) {
  const out = moved(line, 0.14);

  across.forEach((count, i) => {
    const wall = new Elevation(b, out[i], out[i + 1]);
    curtain(wall, glass, [0, wall.length], {
      v: 0,
      across: count,
      heights: [6.3, TOP - 0.05],
      seed,
    });
  });
  b.use(TRIM);
  course(
    b,
    out,
    [
      [0.03, TOP - 0.08],
      [0.03, TOP + 0.02],
      [-0.2, TOP + 0.02],
    ],
    { caps: false }
  );
}

/** Sloping glass over the verandah: its head, its foot, and bars down it. */
function slope(
  b: ModelBuilder,
  [p, q]: readonly [Vec, Vec],
  [r, s]: readonly [Vec, Vec],
  bars: number
) {
  const between = (a: Vec, c: Vec, t: number, up: number): Vec => [
    a[0] + (c[0] - a[0]) * t,
    a[1] + (c[1] - a[1]) * t + up,
    a[2] + (c[2] - a[2]) * t,
  ];

  const under: Vec = [
    (p[0] + q[0] + r[0] + s[0]) / 4,
    -9,
    (p[2] + q[2] + r[2] + s[2]) / 4,
  ];

  b.use(GLAZED);
  b.polygon(
    under,
    [p, q, s, r].map((at) => between(at, at, 0, 0.06))
  );
  b.use(0xa4a4a4);
  const half = 0.045 / Math.hypot(q[0] - p[0], q[2] - p[2]);

  for (let i = 0; i <= bars; i++) {
    const t = half + ((1 - half * 2) * i) / bars;
    b.polygon(under, [
      between(p, q, t - half, 0.12),
      between(p, q, t + half, 0.12),
      between(r, s, t + half, 0.12),
      between(r, s, t - half, 0.12),
    ]);
  }
}

function verandah(b: ModelBuilder) {
  slope(
    b,
    [
      [18.5, 5.3, 0],
      [12.7, 5.12, -2.9],
    ],
    [
      [19.7, 3.6, -2.9],
      [13.7, 3.6, -5.6],
    ],
    8
  );
  slope(
    b,
    [
      [17.4, 5.03, 4],
      [18.8, 5.03, 0.8],
    ],
    [
      [19.5, 3.6, 4.8],
      [20.9, 3.6, 1.7],
    ],
    4
  );
  slope(
    b,
    [
      [11.9, 5.03, 15.2],
      [13.5, 5.03, 11.7],
    ],
    [
      [14.3, 3.6, 15.7],
      [15.7, 3.6, 12.6],
    ],
    4
  );
  slope(
    b,
    [
      [-7.9, 5.03, -12.2],
      [-13.7, 5.12, -14.8],
    ],
    [
      [-6.8, 3.6, -14.3],
      [-12.6, 3.6, -16.9],
    ],
    7
  );
  slope(
    b,
    [
      [3.9, 5.33, -10.5],
      [2.7, 5.4, -7.6],
    ],
    [
      [7.1, 3.8, -9.2],
      [5.7, 3.8, -6.1],
    ],
    4
  );
  slope(
    b,
    [
      [1.9, 5.4, -7.8],
      [3.1, 5.33, -10.5],
    ],
    [
      [-0.8, 3.8, -9.1],
      [0.5, 3.8, -12.1],
    ],
    4
  );

  edged(
    b,
    [
      [22.2, 0.2],
      [21.1, -2.5],
      [6.9, -8.85],
    ],
    [2.66, 3.72],
    BOARD
  );
  edged(
    b,
    [
      [0.4, -11.6],
      [-12.8, -17.5],
    ],
    [2.66, 3.72],
    0x5c5c5c
  );
  edged(
    b,
    [
      [15.2, 16],
      [22.2, 0.2],
    ],
    [2.66, 3.72],
    BOARD
  );
}

function street(front: Elevation, tory: Elevation, glass: PaneBuilder) {
  const { b } = front;

  const style = {
    top: 2.2,
    tone: 0x6e6e6e,
    frame: 0x4a4a4a,
    riser: 0.5,
    transom: 0.5,
    back: SUNK,
  };

  shops(
    front,
    glass,
    [
      { span: [0.9, 4], door: [2.6, 3.9], over: 3, seed: 3 },
      { span: [4.7, 8.9], over: 4, seed: 9 },
      { span: [9.6, 13.4], door: [10.1, 11.7], over: 4, seed: 15 },
      { span: [15.1, 20.6], door: [16.9, 18.7], seed: 31 },
      { span: [21.6, 25.4], over: 4, seed: 43 },
      { span: [26, 30], door: [28.4, 29.8], over: 4, seed: 57 },
      { span: [30.6, 34.9], over: 4, seed: 63 },
    ],
    { ...style, foot: (u) => -0.95 + u * 0.014 }
  );

  // Bands of frost across the glass, and tiles on the piers.
  b.use(0x747474);

  for (const u of [
    [4.8, 8.8],
    [21.7, 25.3],
    [30.7, 34.8],
  ] satisfies Span[])
    patch(front, u, [0.15, 0.75], -0.02);
  b.use(0x808080);

  for (const u of [4.35, 9.25, 14.25, 21.1, 25.7, 30.3])
    front.block(around(u, 0.27), [-1.3, 2.7], 0.08, 0, "upright");

  shops(
    tory,
    glass,
    [
      { span: [0.8, 4.6], seed: 71 },
      { span: [5.4, 9.8], door: [6, 7.4], over: 4, seed: 77 },
      { span: [10.5, 14], over: 4, seed: 83 },
      { span: [14.6, 16.3], door: [14.7, 16.2], seed: 91 },
    ],
    { ...style, foot: () => -1.05 }
  );
}

/** The back: a glass strip, plain windows, and the stairs between them. */
function back(b: ModelBuilder, glass: PaneBuilder) {
  const wall = new Elevation(b, [-22.6, 2.4], [4.5, 14.3]);
  curtain(wall, glass, [3.9, 6.75], {
    v: 0.07,
    across: 2,
    heights: [6.2, 24.8],
    seed: 131,
  });

  const rows: readonly Span[] = [
    [6.6, 8.55],
    [9.6, 11.65],
    [12.65, 14.65],
    [15.65, 17.7],
    [18.7, 20.7],
    [21.8, 23.75],
  ];

  rows.forEach((y, i) => {
    for (const [k, u] of (
      [
        [8.75, 11.35],
        [24.8, 27.4],
      ] satisfies Span[]
    ).entries())
      applied(
        wall,
        glass,
        { u, y },
        { paint: MULLION, across: 2, lit: 0.33, seed: 151 + i * 9 + k }
      );
  });

  // Braces under the right half, where the cars go in.
  b.use(0x404040);
  patch(wall, [23.3, 29.2], [0.4, 5.2], 0.04);
  b.use(WHITE);

  for (const [p, q] of [
    [23.6, 25.9],
    [28.9, 26.6],
  ])
    wall.face(
      [
        [p - 0.16, 1.9, 0.08],
        [p + 0.16, 1.9, 0.08],
        [q + 0.16, 5.1, 0.08],
        [q - 0.16, 5.1, 0.08],
      ],
      [0, 0, 1]
    );

  const stairs = new Elevation(b, [-10.2, 8.1], [-2.5, 11.5]);
  b.use(BEIGE);
  patch(stairs, [0.02, stairs.length - 0.02], [-1.2, TOP - 0.02], 0.03);
  b.use(FRAME);

  for (const y of [12.2, 18.35])
    bar(stairs, [0, stairs.length], around(y, 0.06), 0.07);

  for (const [u, levels] of [
    [0.7, [4.75, 7.6, 10.7, 13.8, 16.75, 19.85]],
    [7.75, [7.6, 10.7, 13.8, 16.75, 19.85, 22.9]],
  ] as const)
    for (const y of levels) {
      const hole: Opening = { u: around(u, 0.26), y: around(y, 0.38) };
      b.use(FRAME);
      stairs.surround(hole, 0.1, 0.09, 0.03);
      patch(stairs, [u - 0.36, u + 0.36], [y - 0.52, y - 0.38], 0.09);
      stairs.glaze(glass, hole, { v: 0.085, across: 1, lit: 0.2, seed: y });
    }

  const recess = new Elevation(b, [5.3, 12.6], [11.8, 15.5]);
  curtain(recess, glass, [0.1, recess.length - 0.15], {
    v: 0.07,
    across: 5,
    heights: [6.3, 24.9],
    seed: 211,
  });
}

/** A rail round the roof: two pipes on posts. */
function rail(b: ModelBuilder) {
  const line = moved(
    [
      [11.8, 15.5],
      [17.2, 3.6],
      [13.7, 2],
      [12.2, -2],
      [12.7, -3],
      [-7.9, -12.2],
      [-8.4, -11.3],
      [-12.4, -9.8],
      [-16.1, -11.4],
      [-22.6, 2.4],
      [4.5, 14.3],
    ],
    -0.18
  );

  b.use(0x8c8c8c);

  for (const y of [TOP + 0.5, TOP + 1])
    course(
      b,
      line,
      [
        [0.02, y - 0.02],
        [0.02, y + 0.02],
        [-0.02, y + 0.02],
        [-0.02, y - 0.02],
      ],
      { caps: false }
    );

  for (let i = 1; i < line.length; i++) {
    const run = new Elevation(b, line[i - 1], line[i]);
    const count = Math.max(1, Math.round(run.length / 2.6));

    for (let k = 0; k < count; k++)
      run.block(
        around((run.length * k) / count, 0.02),
        [TOP, TOP + 1],
        0.02,
        -0.02,
        "upright"
      );
  }
}

export const courtenay59: Civic = {
  id: "courtenay-59",
  name: "Offices, 57 to 61 Courtenay Place",
  osm: 916181719,
  site: [1749102.3, 5427130.7, 3.4],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    const front = clearOf(b, [12.7, -3], [-7.9, -12.2]);
    const tory = clearOf(b, [11.8, 15.5], [17.1, 3.5]);
    bays(front, glass, {
      pairs: [
        [1.05, 3.6],
        [4.6, 7.15],
        [15.3, 17.85],
        [18.9, 21.45],
      ],
      tall: [
        [0.95, 3.6],
        [4.45, 7.15],
        [15.2, 18],
        [18.8, 21.55],
      ],
      groups: [
        [0, 1],
        [2, 3],
      ],
      parking: [
        [1.05, 7.15],
        [15.3, 21.45],
      ],
      holes: [{ u: [8.15, 14.35], y: [FOOT, 24.4] }],
      seed: 11,
    });
    middle(front, glass);
    bays(tory, glass, {
      pairs: [
        [1.2, 4.1],
        [5.1, 8.15],
        [9.15, 12.25],
      ],
      tall: [
        [1.15, 4.25],
        [5, 8.3],
        [9, 12.35],
      ],
      groups: [[0, 1, 2]],
      parking: [
        [1.2, 4.1],
        [5.1, 8.15],
        [9.15, 12.25],
      ],
      seed: 503,
    });
    b.use(WHITE);

    for (const wall of [front, tory]) returned(wall, [FOOT, TOP]);

    corner(
      b,
      glass,
      [
        [17.2, 3.6],
        [13.7, 2],
        [12.2, -2],
      ],
      [2, 3],
      91
    );
    corner(
      b,
      glass,
      [
        [-8.4, -11.3],
        [-12.4, -9.8],
        [-15.6, -11.2],
      ],
      [3, 2],
      97
    );
    street(
      clearOf(b, [19.2, -0.1], [-13.8, -14.85]),
      clearOf(b, [11.8, 15.6], [19.2, 0.1]),
      glass
    );
    verandah(b);

    // The gable over the way in to the offices.
    b.use(FRAME);
    front.shape(
      [
        [7.75, 2.66],
        [14.85, 2.66],
        [14.85, 3.75],
        [11.85, 5.5],
        [10.85, 5.5],
        [7.75, 3.75],
      ],
      3.24,
      3.12
    );
    awning(front, [0, 22.5], {
      slab: [2.7, 3.6],
      out: 2.9,
      lamps: [-3, 1.5, 6, 11.3, 17, 22, 26],
    });
    back(b, glass);
    rail(b);

    return { solid: b.build(), glass: glass.build() };
  },
};
