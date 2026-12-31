import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { backed, between, leaves, ribs, walls } from "./courtenayEast";
import { awning, clearOf, edged, flank, SUNK } from "./courtenayParts";
import { sashes, turned } from "./cubaParts";
import { type Elevation, head, type Opening, type Span } from "./elevation";
import { around, patch } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// 24-26 Courtenay Place, 1894: a dark crimson front with thin cream lines on
// it, four round-headed sashes under hoods that run into one another, two
// small gables on its cornice and three finials on its parapet.
//
// The upper front is off an agent's photo from the air (CBRE), its widths and
// heights off the council's textured survey. The posts, doors and brackets at
// the street are off the same agent's photo along the footpath, from when
// both shops were to let, so the boards are plain.
//
// Guessed: the right-hand shop past its first post, which is cut off there.

const WALL = 0x5e5e5e;
const RAISED = 0x666666;
const CREAM = 0xb8b8b8;
const POST = 0x4a4a4a;
const TIMBER = 0x565656;

const START: Place = [-8.91, 9.36];
const END: Place = [-0.31, 11.78];

const EDGE: readonly Place[] = [
  [-9.8, 12.58],
  [-1.2, 14.74],
];

const DECK = 4.32;
const HEAD = 9;

const WINDOWS = [1.9, 3.4, 5.5, 7].map((u): Opening => ({
  u: around(u, 0.38),
  y: [5.4, 7.1],
  rise: 0.38,
}));

/** The hoods' own line, a little out from each window. */
const hood = (u: number): Opening => ({
  u: around(u, 0.54),
  y: [5.4, 7.27],
  rise: 0.55,
});

const SPRING = 6.72;

function upper(front: Elevation, glass: PaneBuilder) {
  const { b, length } = front;
  b.use(WALL);
  front.skin([0, length], [3.4, 8.7], 0, WINDOWS, SUNK - 0.06);
  let from = 0.62;

  for (const [i, hole] of WINDOWS.entries()) {
    const u = (hole.u[0] + hole.u[1]) / 2;
    sashes(front, glass, hole, {
      v: SUNK,
      paint: CREAM,
      lit: 0.5,
      seed: 24 + i,
      frame: 0.05,
    });

    // Curtains, half drawn.
    b.use(0x8a8a8a, 0x1c1c1c);
    patch(
      front,
      [u - 0.32, u - 0.32 + 0.22 + (i % 2) * 0.12],
      [5.5, 6.72],
      SUNK - 0.03
    );

    b.use(RAISED);
    front.band(
      head(hood(u)).map(([p, y]) => [p, y - 0.09]),
      0.09,
      0.07
    );
    b.use(CREAM);
    front.band(head(hood(u)), 0.07, 0.12);
    front.block([from, u - 0.54], [SPRING - 0.06, SPRING], 0.08);
    from = u + 0.54;
    front.shape(
      [
        [u - 0.07, 7.12],
        [u + 0.07, 7.12],
        [u + 0.12, 7.42],
        [u, 7.5],
        [u - 0.12, 7.42],
      ],
      0.18
    );

    for (const side of [-1, 1])
      front.shape(
        [
          [u + side * 0.1, 7.34],
          [u + side * 0.24, 7.42],
          [u + side * 0.1, 7.44],
        ],
        0.15
      );
    front.block([hole.u[0] - 0.06, hole.u[1] + 0.06], [5.28, 5.4], 0.08);
    b.use(RAISED);
    front.block([hole.u[0] - 0.02, hole.u[1] + 0.02], [4.6, 5.28], 0.03);
  }

  b.use(CREAM);
  front.block([from, length - 0.62], [SPRING - 0.06, SPRING], 0.08);

  // Its two end piers, and what stands on them.
  for (const u of [0.31, length - 0.31]) {
    b.use(RAISED);
    front.block(around(u, 0.3), [3.4, 7.62], 0.1, 0, "upright");
    front.block(around(u, 0.34), [6.62, 6.78], 0.18);
    b.use(CREAM);
    front.block(around(u, 0.35), [6.78, 6.83], 0.2);
    front.disc(u, 6.5, 0.07, 0.15, { sides: 7, back: 0.1 });
  }
}

/** Its cornice, with a gable over each pair of windows, and its parapet. */
function crown(front: Elevation) {
  const { b, length } = front;
  const all: Span = [-0.02, length + 0.02];
  b.use(CREAM);
  front.block([0, length], [7.66, 7.73], 0.13);
  b.use(RAISED);
  front.block([0, length], [7.56, 7.66], 0.09);
  front.moulding(all, [
    [0, 8.12],
    [0.12, 8.16],
    [0.2, 8.26],
    [0.34, 8.3],
    [0.34, 8.38],
    [0, 8.42],
  ]);
  b.use(CREAM);
  front.block(all, [8.34, 8.4], 0.37);

  for (const u of [2.62, 6.12]) {
    const line: Span[] = [
      [u - 1.1, 8.4],
      [u, 8.78],
      [u + 1.1, 8.4],
    ];

    b.use(WALL);
    front.shape(line, 0.2);
    b.use(CREAM);
    front.shape(
      [
        [u - 0.3, 8.46],
        [u + 0.3, 8.46],
        [u, 8.58],
      ],
      0.23,
      0.2
    );
    front.band(line, 0.09, 0.4);
    b.use(RAISED);
    front.band(
      line.map(([p, y]) => [p, y + 0.09]),
      0.06,
      0.44
    );
  }

  b.use(CREAM);

  for (const span of [
    [0.62, 1.4],
    [3.85, 4.9],
    [7.35, length - 0.62],
  ] satisfies Span[])
    front.block(span, [8.6, 8.66], 0.05);

  // The parapet's top is over the council's block, so it has a back too.
  b.use(WALL);
  front.block([0, length], [8.7, HEAD - 0.1], 0, -0.36, "upright");
  backed(front, [0, length], [8.6, HEAD], -0.36);
  b.use(0x8c8c8c);
  front.block(all, [HEAD - 0.1, HEAD], 0.08, -0.4);

  const behind = walls(b, [
    front.place(length, -0.14),
    front.place(0, -0.14),
  ])[0];

  for (const u of [1, 4.55, length - 0.85]) {
    b.use(RAISED);
    front.block(around(u, 0.16), [HEAD, HEAD + 0.14], 0.02, -0.3);
    backed(front, around(u, 0.16), [HEAD, HEAD + 0.14], -0.3);
    b.use(0x626262);

    for (const [wall, at, v] of [
      [front, u, -0.14],
      [behind, length - u, 0],
    ] as const)
      turned(
        wall,
        [at, v],
        [
          [HEAD + 0.14, 0.09],
          [HEAD + 0.24, 0.05],
          [HEAD + 0.32, 0.12],
          [HEAD + 0.42, 0.14],
          [HEAD + 0.52, 0.08],
          [HEAD + 0.6, 0.02],
        ]
      );
  }
}

/** A square post, its head a fluted block with a bracket over it. */
function propped(front: Elevation, u: number, tone: number) {
  const { b } = front;
  b.use(tone);
  front.block(around(u, 0.25), [-0.9, 2.35], 0.16, 0, "upright");
  front.block(around(u, 0.31), [-0.9, 0.3], 0.22);
  front.block(around(u, 0.31), [2.35, 2.47], 0.24);
  front.moulding(around(u, 0.24), [
    [0, 2.47],
    [0.18, 2.47],
    [0.22, 2.95],
    [0.44, 3.3],
    [0.44, 3.45],
    [0, 3.45],
  ]);
  b.use(0x3a3a3a);
  front.row(around(u, 0.19), [2.55, 2.9], 0.235, 0.09, 0.03);
}

function street(front: Elevation, glass: PaneBuilder) {
  const { b, length } = front;

  const holes: readonly Opening[] = [
    { u: [0.65, 1.4], y: [-0.08, 2.2] },
    { u: [1.6, 2.35], y: [-0.08, 2.75] },
    { u: [2.5, 3.95], y: [-0.08, 2.75] },
    { u: [4.75, 8.25], y: [-0.08, 2.85] },
  ];

  b.use(POST);
  front.skin([0, length], [-0.9, 3.4], 0, [...holes], SUNK - 0.06);

  b.use(0xa6a6a6);
  front.block(holes[0].u, holes[0].y, SUNK + 0.06, SUNK - 0.05);
  b.use(0x8e8e8e);

  for (const [low, high] of [
    [0.1, 0.75],
    [0.9, 1.35],
    [1.5, 2.05],
  ])
    front.block([0.77, 1.28], [low, high], SUNK + 0.08, SUNK + 0.06);

  leaves(front, glass, holes[1], {
    count: 1,
    paint: TIMBER,
    v: SUNK,
    seed: 241,
    lit: 0.5,
  });
  leaves(front, glass, holes[2], {
    count: 2,
    paint: TIMBER,
    v: SUNK,
    seed: 241,
    lit: 0.5,
  });
  leaves(front, glass, holes[3], {
    count: 5,
    paint: 0x464646,
    v: SUNK,
    panel: 0.28,
    over: 0.55,
    seed: 243,
  });
  b.use(TIMBER);
  front.surround(holes[2], 0.09, 0.04);

  for (const [u, tone] of [
    [0.3, POST],
    [4.35, 0x3e3e3e],
    [length - 0.3, 0x3e3e3e],
  ])
    propped(front, u, tone);
}

export const courtenay24: Civic = {
  id: "courtenay-24",
  name: "24 to 26 Courtenay Place",
  osm: 293131772,
  site: [1749263, 5427121.4, 3],
  // The council has two bus shelters as solid blocks, joined to the front.
  gone: [
    {
      outline: [
        [-9.5, 8.8],
        [-11.7, 16],
        [-7.4, 17.4],
        [-5.1, 9.9],
      ],
      high: 3.3,
    },
    {
      outline: [
        [-3.7, 10.3],
        [-6, 18.1],
        [-1.9, 19.4],
        [0.5, 11.7],
      ],
      high: 3.3,
    },
  ],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    const front = clearOf(b, START, END);
    const { length } = front;

    upper(front, glass);
    crown(front);
    street(front, glass);
    b.use(WALL);
    flank(front, 0, -1, [-0.9, HEAD], 0, -0.36);
    flank(front, length, 1, [-0.9, HEAD], 0, -0.36);

    // The verandah: dark iron, and a crimson board along its edge.
    const near = [front.place(0, 0), front.place(length, 0)];
    b.use(0x545454);
    between(b, near, EDGE, DECK);
    b.use(0x4a4a4a);
    ribs(front, [0, length], DECK + 0.016, [0.05, 3.1], 0.42);
    b.use(0x4a4a4a);
    between(b, near, EDGE, 4, false);
    edged(b, EDGE, [3.72, 4.34], 0x5a5a5a);
    awning(front, [0, length], {
      slab: [4, DECK],
      out: 3.3,
      lamps: [2.6, 6.4],
      stays: [
        [0.35, 7.45],
        [4.45, 7.45],
        [length - 0.35, 6.9],
      ],
      stay: 0x9c9c9c,
    });

    return { solid: b.build(), glass: glass.build() };
  },
};
