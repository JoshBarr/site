import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { Elevation, type Opening, type Span } from "./elevation";
import type { Place } from "./plan";
import {
  around,
  buttress,
  cross,
  ledge,
  pane,
  pointed,
  ring,
} from "./stMaryOfTheAngels";
import type { Civic } from "./types";

// The Congregational Church at Cambridge Terrace and Lorne Street, 1917: dark
// red brick with white cement bands and copings, buttresses with white tops, a
// great window over a low porch, a thin spirelet on a steep roof, and a hall
// across its back.
//
// It was under scaffolding when the council surveyed it in 2022, and its block
// is the scaffolding's, so all of that's taken out and the whole church is
// here. Its plan is OpenStreetMap's. Heights and the two sides to the streets
// are measured off Tom Ackroyd's photo of it on Commons (2020), with the roof
// and the spirelet as they are since, from street photos by Alixun on
// Panoramax (2025). The south-west side, the back and most of the hall are
// guesses, after the sides that can be seen, and plainer.

const BRICK = 0x646464;
const SHADED = 0x565656;
const WHITE = 0xc4c4c4;
const WORN = 0xb0b0b0;
const CARVED = 0x9c9c9c;
const SLATE = 0x4c4c4c;
const RIDGE = 0x5c5c5c;
const FRAME = 0x5a5a5a;
const GLASS = 0x424242;
const GLOW = 0x343434;
const DOOR = 0x8a8a8a;
const RAIL = 0x707070;
const DARK = 0x464646;
const STEP = 0x969696;

const LOW = -1.6;

/** The nave's middle, along its front. */
const MIDDLE = 7.3;

/** The front's own wall, which its buttresses stand out from. */
const FRONT: readonly [Place, Place] = [
  [9.25, 12.67],
  [14.85, -0.53],
];

const DEEP = 18.5;

/** A post with four sides and a top, as wide as each of `rows` says. */
function post(
  wall: Elevation,
  u: number,
  [back, front]: Span,
  rows: readonly (readonly [half: number, y: number])[]
) {
  wall.b.loft(
    rows.map(([half, y]) => [
      wall.at([u - half, y, back]),
      wall.at([u + half, y, back]),
      wall.at([u + half, y, front]),
      wall.at([u - half, y, front]),
    ])
  );
}

/** A buttress's white top, which curves in to a narrow flat ridge. */
function top(
  wall: Elevation,
  u: number,
  out: Span,
  [low, high]: Span,
  half: number
) {
  wall.b.use(WHITE);
  const eaves = high - half * 1.75;
  post(wall, u, out, [
    [half, low],
    [half, eaves],
  ]);
  post(
    wall,
    u,
    [out[0] - 0.04, out[1] + 0.05],
    [
      [half + 0.05, eaves],
      [half + 0.03, eaves + 0.08],
      [half * 0.62, eaves + half * 0.7],
      [half * 0.42, high],
    ]
  );
  // A sunk panel down its face.
  wall.b.use(WORN);
  pane(wall, pointed(u, half * 0.55, [low + 0.2, eaves - 0.1]), out[1] + 0.02);
}

/** Half the way round a low pointed arch: shares of its width and its rise. */
const ARCH: readonly Span[] = [
  [0, 0],
  [0.1, 0.36],
  [0.3, 0.64],
  [0.62, 0.86],
  [1, 1],
];

/** A low pointed arch, flatter than an Opening's can be. */
function arch({ u: [l, r], y: [, high], rise = 0 }: Opening): Span[] {
  const half = (r - l) / 2;
  const spring = high - rise;

  const left = ARCH.map(([along, up]): Span => [
    l + along * half,
    spring + up * rise,
  ]);

  return [
    ...left,
    ...left
      .slice(0, -1)
      .reverse()
      .map(([u, y]): Span => [l + r - u, y]),
  ];
}

/** What's left over an arch, up to the top of its opening, and its sides. */
function over(wall: Elevation, hole: Opening, v: number, back: number) {
  const line = arch(hole);
  const [l, r] = hole.u;
  const middle = (l + r) / 2;

  for (let i = 1; i < line.length; i++) {
    const [p, q] = [line[i - 1], line[i]];
    const side = (p[0] + q[0]) / 2 < middle ? l : r;
    wall.face(
      [
        [side, hole.y[1], v],
        [p[0], p[1], v],
        [q[0], q[1], v],
      ],
      [0, 0, 1]
    );
    wall.face(
      [
        [p[0], p[1], back],
        [q[0], q[1], back],
        [q[0], q[1], v],
        [p[0], p[1], v],
      ],
      [middle - (p[0] + q[0]) / 2, -0.5, 0]
    );
  }
}

/** A low pointed window: its glass, frame and mullions, `v` m out. */
function window(wall: Elevation, hole: Opening, lights: number, v: number) {
  const { b } = wall;
  const [l, r] = hole.u;
  const [sill] = hole.y;
  const line = arch(hole);
  b.use(GLASS, GLOW);
  wall.face(
    [[l, sill, v], ...line.map(([u, y]) => [u, y, v] as const), [r, sill, v]],
    [0, 0, 1]
  );
  b.use(FRAME);

  const under = (u: number) => {
    const i = Math.max(
      1,
      line.findIndex(([along]) => along >= u - 1e-6)
    );

    const [p, q] = [line[i - 1], line[i]];

    return p[1] + ((u - p[0]) / (q[0] - p[0])) * (q[1] - p[1]);
  };

  for (let i = 1; i < lights; i++) {
    const u = l + ((r - l) * i) / lights;
    wall.block(around(u, 0.05), [sill, under(u)], v + 0.08, v, "upright");
  }

  wall.block([l, l + 0.07], [sill, line[0][1]], v + 0.06, v, "upright");
  wall.block([r - 0.07, r], [sill, line[0][1]], v + 0.06, v, "upright");
  wall.block([l, r], [sill, sill + 0.09], v + 0.07, v);
}

/** A square-headed window in a green frame, in small panes. */
function casement(
  wall: Elevation,
  [l, r]: Span,
  [sill, high]: Span,
  v: number,
  lights = 3
) {
  const { b } = wall;
  b.use(FRAME);
  wall.block([l, r], [sill, high], v + 0.02);
  b.use(GLASS, GLOW);
  const wide = (r - l - 0.06) / lights;

  for (let i = 0; i < lights; i++) {
    const u = l + 0.03 + wide * (i + 0.5);
    pane(
      wall,
      pointed(u, wide / 2 - 0.035, [sill + 0.07, high - 0.06], 0.16),
      v + 0.04
    );
  }
}

/** A white panel with a carved wheel of leaves, a band over and under it. */
function carving(wall: Elevation, [l, r]: Span, [low, high]: Span, v: number) {
  const { b } = wall;
  b.use(WHITE);
  wall.block([l, r], [low, high], v);
  const tall = high - low;
  const count = Math.max(1, Math.round((r - l) / tall));

  for (let i = 0; i < count; i++) {
    const u = l + ((r - l) * (i + 0.5)) / count;
    const y = (low + high) / 2;
    b.use(CARVED);
    wall.disc(u, y, tall * 0.36, v + 0.015, { sides: 12 });
    b.use(WHITE);

    for (const [du, dy] of [
      [0.15, 0.15],
      [-0.15, 0.15],
      [0.15, -0.15],
      [-0.15, -0.15],
    ])
      wall.disc(u + du * tall, y + dy * tall, tall * 0.12, v + 0.03, {
        sides: 8,
      });
  }
}

/** A thin slot in a gable, under a white hood. */
function slot(wall: Elevation, u: number, [low, high]: Span, v: number) {
  const { b } = wall;
  b.use(DARK);
  wall.skin(around(u, 0.13), [low, high], v + 0.02, []);
  b.use(WHITE);
  wall.block(around(u, 0.5), [high, high + 0.28], v + 0.1);

  for (const side of [-1, 1])
    wall.block(
      around(u + side * 0.43, 0.08),
      [high - 0.16, high],
      v + 0.1,
      0,
      "hung"
    );
}

/** The front's outline over the ground, from its left foot round. */
const GABLE: readonly Span[] = [
  [0, 8.4],
  [1.45, 8.4],
  [MIDDLE, 14.85],
  [14.34 - 1.2, 8.4],
  [14.34, 8.4],
];

function front(b: ModelBuilder) {
  const wall = new Elevation(b, ...FRONT);
  const big: Opening = { u: around(MIDDLE, 1.62), y: [5.15, 9.4], rise: 1.35 };
  b.use(BRICK);
  // The arch is cut by hand, out of an opening with a flat head.
  wall.skin([3.97, 10.63], [LOW, big.y[1]], 0, [{ u: big.u, y: big.y }], -0.32);
  over(wall, big, 0, -0.32);
  wall.face(
    [
      [3.97, 9.4, 0],
      [10.63, 9.4, 0],
      [10.63, 11.17, 0],
      [MIDDLE, 14.85, 0],
      [3.97, 11.17, 0],
    ],
    [0, 0, 1]
  );
  wall.face(
    [
      [0, LOW, 0],
      [3.97, LOW, 0],
      [3.97, 11.17, 0],
      [1.45, 8.4, 0],
      [0, 8.4, 0],
    ],
    [0, 0, 1]
  );
  wall.face(
    [
      [10.63, LOW, 0],
      [14.34, LOW, 0],
      [14.34, 8.4, 0],
      [13.14, 8.4, 0],
      [10.63, 11.17, 0],
    ],
    [0, 0, 1]
  );
  // Its back, over the roof.
  wall.face(
    GABLE.map(([u, y]) => [u, y, -0.45] as const),
    [0, 0, -1]
  );

  for (const [u, side] of [
    [0, -1],
    [14.34, 1],
  ])
    wall.face(
      [
        [u, LOW, 0],
        [u, LOW, -0.62],
        [u, 8.4, -0.62],
        [u, 8.4, 0],
      ],
      [side, 0, 0]
    );

  window(wall, big, 5, -0.24);

  // The crossed bars in its head.
  b.use(FRAME);

  for (const side of [-1, 1])
    for (const [from, to] of [
      [0.98, 0.1],
      [0.34, 0.75],
    ] as const) {
      const line: Span[] = [
        [MIDDLE + side * from, 7.95],
        [MIDDLE + side * (from * 0.6 + to * 0.4), 8.5],
        [MIDDLE + side * to, 8.95],
      ];

      wall.band(side > 0 ? line.reverse() : line, 0.05, -0.17, -0.24, false);
    }

  b.use(SHADED);
  wall.band(arch(big), 0.3, 0.02, 0, false);
  b.use(WHITE);
  // Keystone.
  wall.shape(
    [
      [MIDDLE - 0.11, 9.44],
      [MIDDLE + 0.11, 9.44],
      [MIDDLE + 0.19, 10.02],
      [MIDDLE - 0.19, 10.02],
    ],
    0.08
  );

  // White copings, bands, and the panel in the gable's top.
  const slope = GABLE.slice(1, 4);
  wall.band(slope, 0.27, 0.13, -0.5);
  wall.block([-0.08, 1.55], [8.36, 8.6], 0.13, -0.5);
  wall.block([13.04, 14.42], [8.36, 8.6], 0.13, -0.5);

  for (const [span, low, high, out] of [
    [[4.0, 10.6], 10.85, 11.15, 0.05],
    [[4.17, 5.55], 8.25, 8.54, 0.05],
    [[9.05, 10.43], 8.25, 8.54, 0.05],
    [[1.4, 3.13], 8.3, 8.56, 0.05],
    [[11.47, 13.1], 8.3, 8.56, 0.05],
    [[4.17, 10.43], 4.92, 5.2, 0.1],
    [[11.47, 12.95], 4.85, 5.12, 0.05],
    [[1.6, 3.13], 4.85, 5.12, 0.05],
    [[9.4, 10.43], 1.5, 1.76, 0.06],
  ] as const) {
    b.use(WHITE);
    wall.block(span, [low, high], out);
  }

  b.use(0xbcbcbc);
  wall.shape(
    [
      [MIDDLE - 1.42, 13.05],
      [MIDDLE + 1.42, 13.05],
      [MIDDLE, 14.62],
    ],
    0.04
  );
  b.use(CARVED);

  for (const [u, high] of [
    [-0.62, 13.75],
    [0, 14.3],
    [0.62, 13.75],
  ])
    pane(wall, pointed(MIDDLE + u, 0.17, [13.15, high]), 0.055);

  slot(wall, MIDDLE, [11.15, 12.3], 0);
  carving(wall, [11.47, 12.95], [3.3, 4.1], 0.06);
  carving(wall, [1.6, 3.13], [3.3, 4.1], 0.06);
  carving(wall, [9.6, 10.43], [3.3, 4.1], 0.06);
  casement(wall, [9.75, 10.4], [1.76, 3.2], 0.01, 1);
  b.use(WHITE);
  wall.block([11.9, 12.75], [2.25, 2.62], 0.04);

  for (const side of [-1, 1]) {
    const u = MIDDLE + side * 3.75;
    b.use(BRICK);
    buttress(wall, around(u, 0.5), LOW, [
      [4.4, 0.95],
      [8.6, 0.72],
      [9.3, 0.42],
    ]);
    post(
      wall,
      u,
      [-0.45, 0.4],
      [
        [0.42, 8],
        [0.42, 9.2],
      ]
    );
    top(wall, u, [-0.45, 0.42], [9.15, 11.55], 0.42);

    const corner = MIDDLE + side * 6.2;
    b.use(BRICK);
    buttress(wall, around(corner, 0.4), LOW, [
      [3.7, 0.85],
      [5.6, 0.6],
    ]);
    top(wall, corner, [0, 0.6], [5.4, 7.75], 0.37);
  }
}

/** The roof, with the spirelet on its ridge, and the gable at its far end. */
function roof(b: ModelBuilder) {
  const wall = new Elevation(b, ...FRONT);
  const ridge = 14.5;
  const eaves = 6.15;
  b.use(SLATE);

  for (const u of [-0.42, 14.76])
    b.quad(
      wall.at([MIDDLE, 0, -DEEP / 2]),
      wall.at([MIDDLE, ridge, -0.3]),
      wall.at([MIDDLE, ridge, -DEEP]),
      wall.at([u, eaves, -DEEP]),
      wall.at([u, eaves, -0.3])
    );
  b.use(RIDGE);
  post(
    wall,
    MIDDLE,
    [-DEEP + 0.2, -0.4],
    [
      [0.16, ridge - 0.16],
      [0.05, ridge + 0.06],
    ]
  );

  // The far gable.
  const back = new Elevation(b, [-2.2, -7.7], [-7.8, 5.3]);
  const middle = back.length / 2;

  const outline: Span[] = [
    [0, 6.5],
    [middle, 14.75],
    [back.length, 6.5],
  ];

  b.use(BRICK);

  for (const [v, facing] of [
    [0, 1],
    [-0.45, -1],
  ])
    back.face(
      [
        [0, LOW, v],
        [back.length, LOW, v],
        ...outline.toReversed().map(([u, y]) => [u, y, v] as const),
      ],
      [0, 0, facing]
    );
  b.use(WHITE);
  back.band(outline, 0.3, 0.1, -0.55);

  for (const u of [0.1, back.length - 0.1]) {
    b.use(BRICK);
    post(
      back,
      u,
      [-0.75, 0.08],
      [
        [0.5, LOW],
        [0.5, 5.6],
      ]
    );
    b.use(WHITE);
    post(
      back,
      u,
      [-0.72, 0.06],
      [
        [0.47, 5.6],
        [0.47, 7.75],
        [0.55, 7.8],
        [0.55, 7.95],
        [0.36, 8.4],
      ]
    );
  }

  spirelet(b);
}

function spirelet(b: ModelBuilder) {
  const middle: Place = [6.8, 3.6];
  const turn = Math.atan2(FRONT[0][1] - FRONT[1][1], FRONT[0][0] - FRONT[1][0]);

  const square = (half: number, y: number) =>
    ring(middle, half * Math.SQRT2, y, 4, turn);

  // Lead round its foot, then its slated skirt.
  b.use(0xa4a4a4);
  b.loft([square(1.22, 13), square(1, 13.5)], { caps: false });
  b.use(0x6e6e6e);
  b.loft([square(1.1, 13.32), square(0.7, 14.75)], { caps: false });
  b.use(0x484848);
  b.loft([square(0.8, 14.72), square(0.8, 14.98), square(0.66, 15.04)]);
  b.loft([square(0.62, 15), square(0.62, 16)]);

  for (let i = 0; i < 4; i++) {
    const corners = square(0.62, 0);
    const [p, q] = [corners[(i + 1) % 4], corners[i]];
    const wall = new Elevation(b, [p[0], p[2]], [q[0], q[2]]);
    const u = wall.length / 2;
    b.use(0x484848);
    // The small gable over its louvres.
    wall.shape(
      [
        [-0.04, 15.95],
        [wall.length + 0.04, 15.95],
        [u, 16.75],
      ],
      0.06,
      -0.6
    );
    b.use(0x3e3e3e);
    pane(wall, pointed(u, 0.36, [15.1, 16.4], 0.5), 0.075);
    b.use(0x929292);

    for (let y = 15.16; y < 16.1; y += 0.17) {
      const half = y > 15.95 ? 0.24 : 0.31;
      wall.face(
        [
          [u - half, y, 0.14],
          [u + half, y, 0.14],
          [u + half, y + 0.1, 0.08],
          [u - half, y + 0.1, 0.08],
        ],
        [0, 0.5, 1]
      );
    }
  }

  b.use(0x4a4a4a);
  b.loft([
    ring(middle, 0.62, 16.1, 8, turn),
    ring(middle, 0.42, 16.75, 8, turn),
    ring(middle, 0.05, 18.72, 8, turn),
  ]);
  b.use(WHITE);
  b.loft([
    ring(middle, 0.05, 18.66, 6),
    ring(middle, 0.13, 18.78, 6),
    ring(middle, 0.05, 18.92, 6),
  ]);
  b.use(RAIL);
  b.loft([ring(middle, 0.02, 18.9, 4), ring(middle, 0.012, 19.5, 4)]);
}

/** A side of the nave, from `from` to its far end: low windows between piers. */
function side(
  wall: Elevation,
  from: number,
  windows: readonly number[],
  piers: readonly number[]
) {
  const { b } = wall;
  const far = wall.length - 0.6;

  const holes = windows.map((u): Opening => ({
    u: around(u, 0.88),
    y: [1.82, 4.9],
    rise: 0.72,
  }));

  b.use(BRICK);
  wall.skin(
    [0, wall.length],
    [LOW, 6],
    0,
    holes.map(({ u, y }) => ({ u, y })),
    -0.22
  );

  for (const hole of holes) over(wall, hole, 0, -0.22);

  for (const hole of holes) window(wall, hole, 3, -0.17);

  for (const u of windows) {
    b.use(WHITE);
    wall.shape(
      [
        [u - 0.1, 4.94],
        [u + 0.1, 4.94],
        [u + 0.17, 5.5],
        [u - 0.17, 5.5],
      ],
      0.06
    );
    wall.block(around(u, 1.05), [1.56, 1.82], 0.08);
  }

  b.use(BRICK);

  for (const u of piers)
    buttress(wall, around(u, 0.3), LOW, [
      [2.4, 0.75],
      [5.75, 0.5],
    ]);

  // The cove under the eaves, its brackets, and the gutter.
  b.use(WHITE);
  wall.moulding(
    [from, far],
    [
      [0, 5.62],
      [0.07, 5.62],
      [0.12, 5.8],
      [0.34, 5.98],
      [0.34, 6.08],
    ],
    false
  );
  wall.row([from, far], [5.72, 5.98], 0.3, 0.62, 0.16, 0.05);
  b.use(DARK);
  ledge(wall, [from, far], [6.06, 6.18], 0.46, 0.2);
}

/** The gabled bay at the corner of the street, which stands out a little. */
function bay(wall: Elevation) {
  const { b } = wall;
  const out = 0.3;
  const middle = 2.5;
  b.use(BRICK);
  wall.block([0, 4.35], [LOW, 7.1], out);
  wall.face(
    [
      [0.95, 7.1, out],
      [4.05, 7.1, out],
      [middle, 8.55, out],
    ],
    [0, 0, 1]
  );
  wall.face(
    [
      [0.95, 7.1, -0.1],
      [4.05, 7.1, -0.1],
      [middle, 8.55, -0.1],
    ],
    [0, 0, -1]
  );
  b.use(WHITE);
  wall.band(
    [
      [0.95, 7.1],
      [middle, 8.55],
      [4.05, 7.1],
    ],
    0.22,
    out + 0.12,
    -0.15
  );
  wall.block([0.02, 1.02], [7.06, 7.28], out + 0.12, -0.15);
  wall.block([3.98, 4.5], [7.06, 7.28], out + 0.12, -0.15);

  // Its own small roof, back to where it meets the great one.
  b.use(SLATE);

  for (const u of [0.95, 4.05])
    b.quad(
      wall.at([middle, 5, -1]),
      wall.at([middle, 8.5, -0.1]),
      wall.at([middle, 8.5, -2.1]),
      wall.at([u, 7.08, -0.85]),
      wall.at([u, 7.08, -0.1])
    );

  slot(wall, middle, [6.8, 7.5], out);
  b.use(WHITE);
  wall.block(around(middle, 0.17), [6.58, 6.82], out + 0.08);
  wall.block([1.35, 3.65], [6.08, 6.4], out + 0.08);
  casement(wall, around(middle, 0.72), [4.6, 6.02], out, 3);
  carving(wall, [1.4, 3.6], [3.4, 4.25], out + 0.06);
  casement(wall, around(middle, 0.72), [1.8, 3.34], out, 3);
  b.use(WHITE);
  wall.block([1.35, 3.65], [1.54, 1.8], out + 0.1);
  b.use(BRICK);

  for (const u of [0.55, 4.2])
    buttress(
      wall,
      around(u, 0.27),
      LOW,
      [
        [2.8, 0.75],
        [6.3, 0.55],
      ],
      out
    );
}

/** A parapet that steps up in the middle, with a white coping. */
function stepped(
  wall: Elevation,
  steps: readonly (readonly [from: number, to: number, high: number])[]
) {
  steps.forEach(([from, , high], i) => {
    if (!i) return;
    const before = steps[i - 1][2];
    // The coping turns up or down at each step.
    wall.b.use(WHITE);
    post(
      wall,
      from,
      [-0.38, 0.09],
      [
        [0.07, Math.min(before, high) - 0.1],
        [0.07, Math.max(before, high) - 0.01],
      ]
    );
  });

  for (const [from, to, high] of steps) {
    wall.b.use(BRICK);
    wall.block([from, to], [3.4, high - 0.16], 0, -0.3);
    wall.face(
      [
        [from, 3.4, -0.3],
        [to, 3.4, -0.3],
        [to, high - 0.16, -0.3],
        [from, high - 0.16, -0.3],
      ],
      [0, 0, -1]
    );
    wall.b.use(WHITE);
    post(
      wall,
      (from + to) / 2,
      [-0.38, 0.09],
      [
        [(to - from) / 2 + 0.06, high - 0.17],
        [(to - from) / 2 + 0.06, high],
      ]
    );
  }
}

/** The low porch, its doors round the side from the terrace. */
function porch(b: ModelBuilder) {
  const street = new Elevation(b, [14.8, 9.9], [16.8, 5.6]);
  const doors = new Elevation(b, [16.8, 5.6], [13.6, 4.2]);
  const south = new Elevation(b, [11.8, 8.6], [14.8, 9.9]);
  const wide = street.length;
  const window: Opening = { u: [1.6, 3.2], y: [1.74, 2.98] };
  const door: Opening = { u: [0.78, 3.1], y: [0.7, 3.3], rise: 0.5 };
  b.use(BRICK);
  street.skin([0, wide], [LOW, 3.4], 0, [window], -0.15);
  doors.skin([0, 4.25], [LOW, 3.4], 0, [door], -0.6);
  south.skin([-0.8, south.length], [LOW, 3.4], 0, []);
  b.use(DARK);
  b.quad(
    [14, 0, 7],
    south.at([-0.8, 3.95, 0]),
    south.at([south.length, 3.95, 0]),
    street.at([wide, 3.95, 0]),
    doors.at([4.25, 3.95, 0])
  );

  stepped(street, [
    [0, 0.75, 4.3],
    [0.75, 1.45, 4.46],
    [1.45, 3.3, 4.64],
    [3.3, 4, 4.46],
    [4, wide, 4.3],
  ]);
  stepped(doors, [
    [0, 1, 4.3],
    [1, 2.85, 4.6],
    [2.85, 4.2, 4.3],
  ]);
  stepped(south, [[-0.8, south.length, 4.3]]);

  // Bands, which stop at the doors' white surround.
  for (const [wall, spans] of [
    [street, [[0, wide]]],
    [
      doors,
      [
        [0, 0.5],
        [3.38, 4.25],
      ],
    ],
    [south, [[-0.8, south.length]]],
  ] as const)
    for (const [from, to] of spans) {
      b.use(WHITE);
      wall.moulding(
        [from - 0.05, to + 0.05],
        [
          [0, 2.94],
          [0.05, 2.94],
          [0.05, 3.24],
          [0.13, 3.32],
          [0.13, 3.42],
          [0, 3.46],
        ]
      );
      wall.block([from - 0.05, to + 0.05], [1.48, 1.74], 0.05);
      b.use(SHADED);
      wall.moulding(
        [from - 0.08, to + 0.08],
        [
          [0.08, LOW],
          [0.08, 0.52],
          [0, 0.62],
        ]
      );
    }

  // A sun's rays, etched in the window.
  b.use(0x585858, GLOW);
  street.skin(window.u, window.y, -0.14, []);
  b.use(0x848484, 0x444444);

  for (const [u, y, half] of [
    [1.72, 2.4, 0.05],
    [1.85, 2.88, 0.07],
    [2.4, 2.92, 0.09],
    [2.95, 2.88, 0.07],
    [3.08, 2.4, 0.05],
  ])
    street.face(
      [
        [2.4, 1.86, -0.12],
        [u + half, y - half * 0.6, -0.12],
        [u - half, y + half * 0.6, -0.12],
      ],
      [0, 0, 1]
    );
  b.use(FRAME);
  street.block([1.6, 3.2], [1.74, 1.82], -0.08, -0.14);

  for (const u of [1.63, 3.17])
    street.block(around(u, 0.035), window.y, -0.08, -0.14, "upright");

  // The doors, deep in a white arch.
  b.use(WHITE);

  for (const span of [
    [0.48, 0.78],
    [3.1, 3.4],
  ] as const)
    doors.block(span, [LOW, 2.82], 0.06);
  // Its sides and head inside, over the brick ones.
  doors.surround(
    { u: [0.8, 3.08], y: [0.7, 3.28], rise: 0.49 },
    0.03,
    0.02,
    -0.58
  );

  const line: Span[] = [
    [0.48, 2.82],
    [0.78, 2.98],
    [1.3, 3.22],
    [1.94, 3.32],
    [2.58, 3.22],
    [3.1, 2.98],
    [3.4, 2.82],
  ];

  doors.band(line, 0.46, 0.08);
  doors.band(
    line.map(([u, y]): Span => [u, y + 0.4]),
    0.14,
    0.16
  );
  b.use(DOOR);
  pane(doors, { u: [0.78, 3.1], y: [0.7, 3.3], rise: 0.5 }, -0.55);
  b.use(0x6a6a6a);
  doors.skin(around(1.94, 0.02), [0.7, 3.25], -0.53, []);

  for (const u of [1.06, 1.35, 1.62, 2.26, 2.53, 2.82])
    doors.skin(around(u, 0.012), [0.85, 2.3], -0.53, []);
  b.use(GLASS, 0x6c6c6c);

  for (const span of [
    [1, 1.78],
    [2.1, 2.88],
  ] as const)
    doors.skin(span, [2.5, 2.9], -0.53, []);
  b.use(DARK);

  for (const y of [0.98, 2.36])
    for (const span of [
      [0.84, 1.5],
      [2.38, 3.04],
    ] as const)
      doors.skin(span, [y, y + 0.05], -0.52, []);
  doors.letters("45", [3.25, 2.32, 0.065], 0.12, { flat: true });

  // Steps down to the gate, and their rail.
  b.use(STEP);

  for (let i = 0; i < 7; i++)
    doors.block([0.55, 3.35], [LOW, 0.68 - i * 0.2], 0.8 + i * 0.32);
  b.use(RAIL);
  const [foot, head] = [doors.at([3.25, 0.15, 2.9]), doors.at([3.25, 1.6, 0])];
  b.cylinder(foot, head, 0.03);
  b.cylinder(doors.at([3.25, -0.8, 2.9]), foot, 0.03);
}

/** The hall across the back, which only shows over other roofs. */
function hall(b: ModelBuilder) {
  const north = new Elevation(b, [-2.2, -10.2], [-17.4, -16.9]);
  const west = new Elevation(b, [-17.4, -16.9], [-24.6, -2.8]);
  const south = new Elevation(b, [-24.6, -2.8], [-7.6, 4.8]);
  const east = new Elevation(b, [-7.6, 4.8], [-2.2, -10.2]);
  const eaves = 3.6;
  const ridge = 9.2;
  b.use(BRICK);
  west.skin([0, west.length], [LOW, eaves], 0, []);
  east.skin([0, east.length], [LOW, eaves], 0, []);
  b.use(SLATE);
  const [near, far]: Span = [8.6, 9.3];

  for (const [p, q] of [
    [north.at([-0.3, eaves - 0.15, -0.2]), south.length + 0.3],
    [north.at([north.length + 0.3, eaves - 0.15, -0.2]), -0.3],
  ] as const) {
    const down = south.at([q, eaves - 0.15, -0.2]);
    b.quad(
      [-13, eaves, -6],
      north.at([near, ridge, -0.2]),
      south.at([far, ridge, -0.2]),
      down,
      p
    );
  }

  for (const [wall, middle] of [
    [north, near],
    [south, far],
  ] as const) {
    const outline: Span[] = [
      [0, eaves + 0.1],
      [middle, ridge + 0.2],
      [wall.length, eaves + 0.1],
    ];

    for (const [v, facing] of [
      [0, 1],
      [-0.35, -1],
    ]) {
      b.use(BRICK);
      wall.face(
        [
          [0, LOW, v],
          [wall.length, LOW, v],
          ...outline.toReversed().map(([u, y]) => [u, y, v] as const),
        ],
        [0, 0, facing]
      );
    }

    b.use(WHITE);
    wall.band(outline, 0.24, 0.1, -0.42);
    slot(wall, middle, [6.9, 7.8], 0);
    b.use(WHITE);
    wall.block(around(middle, 3.6), [6.25, 6.5], 0.05);
    const hole: Opening = { u: around(middle, 1.15), y: [1.6, 4.5], rise: 0.9 };
    b.use(SHADED);
    wall.band(arch(hole), 0.25, 0.06, 0);
    window(wall, hole, 4, 0.02);
    b.use(WHITE);
    wall.block(around(middle, 1.35), [1.36, 1.6], 0.1);
  }
}

/** Uprights in a rail, seen from both sides. */
function railing(wall: Elevation, [l, r]: Span, [low, high]: Span) {
  const { b } = wall;
  b.use(RAIL);
  const count = Math.max(1, Math.round((r - l) / 0.17));

  for (let i = 0; i <= count; i++) {
    const u = l + ((r - l) * i) / count;

    for (const facing of [-1, 1])
      wall.face(
        [
          [u - 0.014, low, facing * 0.014],
          [u + 0.014, low, facing * 0.014],
          [u + 0.014, high, facing * 0.014],
          [u - 0.014, high, facing * 0.014],
        ],
        [0, 0, facing]
      );
  }

  for (const y of [low + 0.05, high - 0.16])
    post(
      wall,
      (l + r) / 2,
      [-0.025, 0.025],
      [
        [(r - l) / 2, y],
        [(r - l) / 2, y + 0.04],
      ]
    );
}

/** Far off along the side street: a pier that faces it is square to the wall. */
const FAR_OFF: Place = [-922, -388];

/** A square brick pier with a white cap, and a white foot if it's a gate's. */
function pier(b: ModelBuilder, [x, z]: Place, high: number, foot = LOW) {
  const wall = new Elevation(b, [x, z], FAR_OFF);

  if (foot > LOW) {
    b.use(WHITE);
    post(
      wall,
      0,
      [-0.23, 0.23],
      [
        [0.23, LOW],
        [0.23, foot],
      ]
    );
  }

  b.use(BRICK);
  post(
    wall,
    0,
    [-0.21, 0.21],
    [
      [0.21, foot],
      [0.21, high - 0.32],
    ]
  );
  b.use(WHITE);
  post(
    wall,
    0,
    [-0.24, 0.24],
    [
      [0.24, high - 0.32],
      [0.24, high - 0.07],
      [0.17, high],
    ]
  );
}

/** The wall and railings round the garden, the gate, and the notice board. */
function garden(b: ModelBuilder) {
  const lorne = new Elevation(b, [15.4, -0.3], [-2.2, -7.7]);

  const gate: readonly [Place, Place] = [
    [17.8, 3.3],
    [19.25, 0.85],
  ];

  const bend: Place = [19.95, -0.35];
  const out = 2.75;

  const stretch = (
    from: Place,
    to: Place,
    [low, high]: Span,
    [start, end]: Span = [0, 0]
  ) => {
    const wall = new Elevation(b, from, to);
    b.use(BRICK);
    post(
      wall,
      wall.length / 2,
      [-0.17, 0.17],
      [
        [wall.length / 2 + 0.05, LOW],
        [wall.length / 2 + 0.05, low],
      ]
    );
    b.use(SHADED);
    post(
      wall,
      wall.length / 2,
      [-0.2, 0.2],
      [
        [wall.length / 2 + 0.07, low - 0.02],
        [wall.length / 2 + 0.07, low + 0.07],
      ]
    );
    railing(wall, [start, wall.length - end], [low + 0.05, high]);
  };

  // From the porch to the gate, then round the corner.
  stretch([16.95, 5.4], gate[0], [0, 0.7], [0.1, 0.25]);
  stretch(gate[1], bend, [0, 0.72], [0.25, 0]);
  stretch(bend, lorne.place(-2.9, out), [0, 0.72]);

  // Along the side street, higher at each pier as the ground is.
  const piers = [-2.9, 2.05, 5.9, 9.4, 12.6, 15.8, 18.4];

  for (let i = 1; i < piers.length; i++) {
    const up = 0.02 + i * 0.06;
    stretch(
      lorne.place(piers[i - 1], out),
      lorne.place(piers[i], out),
      [up, up + 0.72],
      [i > 1 ? 0.25 : 0, 0.25]
    );
    pier(b, lorne.place(piers[i], out), up + 0.82);
  }

  for (const at of gate) pier(b, at, 0.74, -0.42);
  const leaves = new Elevation(b, ...gate);
  railing(leaves, [0.26, leaves.length - 0.26], [-0.6, 0.62]);

  board(b);
}

/** The church's notice board, on two posts behind the railings. */
function board(b: ModelBuilder) {
  const wall = new Elevation(b, [18.46, -0.62], [18.14, -1.42]);
  const wide = wall.length;
  const middle = wide / 2;
  b.use(DARK);

  for (const u of [0.12, wide - 0.12])
    post(
      wall,
      u,
      [-0.09, -0.02],
      [
        [0.035, LOW],
        [0.035, 1.3],
      ]
    );
  b.use(0xd0d0d0);
  post(
    wall,
    middle,
    [-0.02, 0.02],
    [
      [middle, 1.14],
      [middle, 2.12],
      [0.04, 2.52],
    ]
  );
  b.use(CARVED);
  wall.skin([0.02, wide - 0.02], [1.76, 1.78], 0.025, []);
  b.use(DARK);
  cross(wall, [middle, 0.02], 2.2, 0.2, 0.009);
  const flat = { flat: true, depth: 0.006, weight: 0.15 };
  wall.letters("Congregational", [middle, 1.99, 0.024], 0.085, flat);
  wall.letters("Church", [middle, 1.85, 0.024], 0.085, flat);
  wall.letters("Sunday Worship", [middle, 1.61, 0.024], 0.065, flat);
  wall.letters("10.30 am", [middle, 1.5, 0.024], 0.065, flat);
  wall.letters("ALL WELCOME", [middle, 1.29, 0.024], 0.07, flat);
}

export const congregationalChurch: Civic = {
  id: "congregationalChurch",
  name: "Cambridge Terrace Congregational Church",
  osm: 252406215,
  site: [1749218.7, 5426851.6, 5.4],
  gone: [
    {
      outline: [
        [-26, -3.4],
        [-19.6, -18.4],
        [-15.4, -18.7],
        [19.9, -2.9],
        [22, 0.9],
        [14, 18.2],
        [-16.8, 4.1],
      ],
      high: 17,
    },
  ],
  create: () => {
    const b = new ModelBuilder();

    front(b);
    roof(b);

    const lorne = new Elevation(b, [15.4, -0.3], [-2.2, -7.7]);
    side(lorne, 4.4, [5.95, 9.6, 13.25], [7.75, 11.4, 15.05]);
    bay(lorne);
    side(
      new Elevation(b, [-7.8, 5.3], [9.8, 12.9]),
      0.6,
      [2.3, 5.9, 9.5, 13.1],
      [4.1, 7.7, 11.3, 14.9]
    );

    porch(b);
    hall(b);
    garden(b);

    return { solid: b.build() };
  },
};
