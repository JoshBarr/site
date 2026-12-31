import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import {
  awning,
  clearOf,
  flank,
  girdled,
  lidded,
  skyline,
  splayed,
  stretched,
  SUNK,
} from "./courtenayParts";
import { course, sashes, shops } from "./cubaParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { around, patch } from "./officeFronts";
import { PaneBuilder } from "./shapes";
import { bayed } from "./teAroParts";
import type { Civic } from "./types";

// Griffith's Building, 31 to 39 Courtenay Place (1917): a floor of offices
// over a row of shops. Its long west part has four gables with a crest on
// each, over lions' heads and shields; its east part has three bay windows
// and a stepped gable.
//
// It's off Heritage New Zealand's photos (2009), Tom Ackroyd's of 2023 and
// Alixun's street photos (Panoramax, 2025), with its heights off the
// council's textured survey of 2022. The council's block and its verandahs'
// slabs are behind it.
//
// Guessed: the insides of the shops. The heads, shields and crests are only
// their outlines, and the cafés are those there in 2023.

const WALL = 0x9c9c9c;
const RAISED = 0xa8a8a8;
const GRIMY = 0x868686;
const CREST = 0x747474;
const FRAME = 0x444444;

/** The council's own wall, from the east. */
const START = [17.89, -3.08] as const;
const END = [-11.15, -16.2] as const;

/** Where the two parts meet. */
const PARTY = 10.88;
const WIDE = 31.87;
const FOOT = 2.5;

const BAYS: readonly Span[] = [
  [1.1, 3.7],
  [4.25, 6.85],
  [7.4, 10],
];

/** The west part's windows, in threes. */
const THREES: readonly Span[] = [
  [11.85, 15],
  [16.3, 19.5],
  [22, 25.2],
  [26.6, 29.85],
];

const HEADS = [11.35, 15.62, 20.12, 21.32, 25.88, 30.55];
const PANES: Span = [4.4, 6];

/** The ground falls a little to the west. */
const ground = (u: number) => -0.5 - 0.008 * u;

/** A shield between scrolls, on a little ledge. */
function crest(e: Elevation, u: number, y: number, v: number, size: number) {
  const { b } = e;
  b.use(CREST);
  e.block(around(u, 0.5 * size), [y, y + 0.12 * size], v, v - 0.16);
  e.disc(u, y + 0.36 * size, 0.24 * size, v + 0.03, {
    sides: 8,
    back: v - 0.14,
  });
  e.disc(u, y + 0.66 * size, 0.09 * size, v, { sides: 6, back: v - 0.12 });
  b.use(RAISED);
  e.disc(u, y + 0.36 * size, 0.12 * size, v + 0.05, { sides: 6 });
  b.use(CREST);
  // Its back, for the ones that stand up off the roof.
  e.face(
    [
      [u - 0.48 * size, y, v - 0.13],
      [u + 0.48 * size, y, v - 0.13],
      [u + 0.44 * size, y + 0.26 * size, v - 0.13],
      [u + 0.1 * size, y + 0.72 * size, v - 0.13],
      [u - 0.1 * size, y + 0.72 * size, v - 0.13],
      [u - 0.44 * size, y + 0.26 * size, v - 0.13],
    ],
    [0, 0, -1]
  );

  for (const side of [-1, 1])
    e.shape(
      [
        [u + side * 0.2 * size, y + 0.12 * size],
        [u + side * 0.48 * size, y + 0.12 * size],
        [u + side * 0.44 * size, y + 0.26 * size],
        [u + side * 0.2 * size, y + 0.44 * size],
      ],
      v,
      v - 0.12
    );
}

function west(front: Elevation, glass: PaneBuilder) {
  const { b } = front;
  const span: Span = [PARTY, WIDE];

  const holes = THREES.flatMap(([l, r]) => {
    const wide = (r - l) * 0.27;

    return [l, (l + r) / 2 - wide / 2, r - wide].map((u): Opening => ({
      u: [u, u + wide],
      y: PANES,
    }));
  });

  b.use(WALL);
  front.skin(span, [FOOT, 6.32], 0, holes, -0.24);

  holes.forEach((hole, i) => {
    sashes(front, glass, hole, {
      v: SUNK,
      paint: FRAME,
      meet: 0.66,
      lit: 0.35,
      seed: Math.floor(i / 3) * 9 + 4,
    });
    b.use(RAISED);
    front.block(
      [hole.u[0] - 0.05, hole.u[1] + 0.05],
      [hole.y[0] - 0.08, hole.y[0]],
      0.06
    );
  });

  // The band of soot under its cornice.
  b.use(GRIMY);
  patch(front, span, [6.08, 6.32], 0.006);
  b.use(RAISED);
  front.moulding(span, [
    [0, 6.3],
    [0.1, 6.34],
    [0.16, 6.46],
    [0.34, 6.5],
    [0.34, 6.6],
    [0, 6.66],
  ]);

  for (const u of HEADS) {
    b.use(RAISED);
    front.block(around(u, 0.3), [6.12, 6.34], 0.3);
    front.block(around(u, 0.24), [5.98, 6.12], 0.22);
    front.block(around(u, 0.52), [6.44, 6.62], 0.44);
    // The lion's head under it, wide at the top and down to a chin.
    b.use(CREST);
    front.shape(
      [
        [u - 0.2, 5.98],
        [u - 0.22, 5.72],
        [u - 0.09, 5.42],
        [u + 0.09, 5.42],
        [u + 0.22, 5.72],
        [u + 0.2, 5.98],
      ],
      0.14
    );
    front.disc(u, 5.74, 0.13, 0.22, { sides: 7, back: 0.1 });
    crest(front, u, 6.62, 0.36, 0.85);
  }

  // Shoulders over the heads, and a gable over each three windows.
  const line: Span[] = [[PARTY, 8.35]];

  for (const [l, r] of THREES) {
    const middle = (l + r) / 2;
    const [from, to] = [middle - 1.72, middle + 1.72];
    line.push(
      [from, 8.35],
      [from, 8.05],
      [middle - 0.62, 8.52],
      [middle - 0.62, 9.12],
      [middle + 0.62, 9.12],
      [middle + 0.62, 8.52],
      [to, 8.05],
      [to, 8.35]
    );
  }

  line.push([WIDE, 8.35]);
  b.use(WALL);
  skyline(front, line, 6.6, 0, -0.32);
  b.use(RAISED);

  // Its coping, a length at a time as it steps up and down.
  for (let i = 1; i < line.length; i++) {
    const [p, q] = [line[i - 1], line[i]];

    if (q[0] - p[0] > 0.01)
      front.band(
        [
          [p[0] - 0.04, p[1] - 0.02],
          [q[0] + 0.04, q[1] - 0.02],
        ],
        0.09,
        0.08,
        -0.38
      );
  }

  for (const [l, r] of THREES) crest(front, (l + r) / 2, 9.18, -0.04, 1.05);
}

function east(front: Elevation, glass: PaneBuilder) {
  const { b } = front;
  const span: Span = [0, PARTY];
  b.use(WALL);
  front.skin(span, [FOOT, 7], 0, []);

  BAYS.forEach((root, i) => {
    const line = splayed(front, {
      root,
      face: [root[0] + 0.62, root[1] - 0.62],
      out: 0.5,
    });

    for (const [y, panes] of [
      [[4.32, 5.46], undefined],
      [
        [5.46, 6.02],
        [2, 1],
      ],
    ] satisfies [Span, Span | undefined][])
      bayed(b, glass, line, y, {
        paint: FRAME,
        across: [1, 2, 1],
        half: 0.04,
        panes,
        lit: 0.5,
        seed: 61 + i * 3,
      });

    // Out from the wall on a curve, and a moulded head.
    b.use(RAISED);
    course(
      b,
      line,
      [
        [-0.45, 3.5],
        [-0.22, 3.66],
        [-0.04, 3.95],
        [0.02, 4.16],
        [0.08, 4.2],
        [0.08, 4.3],
        [0, 4.32],
      ],
      { caps: false }
    );
    girdled(b, line, [6.02, 6.2], WALL);
    b.use(RAISED);
    course(
      b,
      line,
      [
        [0, 6.2],
        [0.09, 6.24],
        [0.09, 6.33],
        [-0.02, 6.36],
      ],
      { caps: false }
    );
    lidded(b, line, 6.35);
    front.block([root[0] - 0.12, root[0]], [4.2, 6.3], 0.05, 0, "upright");
    front.block([root[1], root[1] + 0.12], [4.2, 6.3], 0.05, 0, "upright");
  });

  b.use(RAISED);
  front.moulding(span, [
    [0, 6.7],
    [0.08, 6.74],
    [0.2, 6.86],
    [0.2, 6.96],
    [0, 7],
  ]);
  const middle = 5.44;

  const line: Span[] = [
    [0, 8.62],
    [0.55, 8.62],
    [0.55, 8.3],
    [middle - 1.85, 8.3],
    [middle - 1.85, 8.68],
    [middle - 1.25, 8.68],
    [middle - 1.25, 8.95],
    [middle - 0.65, 8.95],
    [middle - 0.65, 9.22],
    [middle + 0.65, 9.22],
    [middle + 0.65, 8.95],
    [middle + 1.25, 8.95],
    [middle + 1.25, 8.68],
    [middle + 1.85, 8.68],
    [middle + 1.85, 8.3],
    [PARTY, 8.3],
  ];

  b.use(WALL);
  skyline(front, line, 6.98, 0, -0.32);
  b.use(RAISED);

  for (let i = 1; i < line.length; i++) {
    const [p, q] = [line[i - 1], line[i]];

    if (q[0] - p[0] > 0.01)
      front.block(
        [p[0] - 0.03, q[0] + 0.03],
        [p[1] - 0.02, p[1] + 0.08],
        0.07,
        -0.36
      );
  }

  for (const u of [0.28, middle - 1.85, middle + 1.85])
    front.block(around(u, 0.27), [7, 8.32], 0.06, 0, "upright");
}

/** Each shop's own front, and its board on the verandah over it. */
const SHOPS: readonly {
  span: Span;
  tone: number;
  frame: number;
  board: number;
  parts: readonly { span: Span; door?: Span; over?: number }[];
}[] = [
  {
    span: [0, PARTY],
    tone: 0x4c4c4c,
    frame: 0x3e3e3e,
    board: 0x8a8a8a,
    parts: [
      { span: [0.5, 5], door: [3.6, 4.8] },
      { span: [5.4, 10.4], door: [5.6, 6.8] },
    ],
  },
  {
    span: [PARTY, 15.6],
    tone: 0x484848,
    frame: 0x3c3c3c,
    board: 0x4a4a4a,
    parts: [{ span: [0.4, 4.3], door: [2.9, 4.1] }],
  },
  {
    span: [15.6, 21],
    tone: 0x727272,
    frame: 0x626262,
    board: 0xa2a2a2,
    parts: [
      { span: [0.35, 3.5], door: [1.1, 2.6], over: 4 },
      { span: [4, 5.1], door: [4.1, 5] },
    ],
  },
  {
    span: [21, 26.15],
    tone: 0x6c6c6c,
    frame: 0x5c5c5c,
    board: 0x3e3e3e,
    parts: [
      { span: [0.3, 2.4], door: [0.5, 1.9], over: 2 },
      { span: [2.7, 4.9], over: 3 },
    ],
  },
  {
    span: [26.15, WIDE],
    tone: 0x969696,
    frame: 0x6a6a6a,
    board: 0x606060,
    parts: [
      { span: [0.3, 1.4], door: [0.4, 1.3] },
      { span: [1.9, 5.2], door: [3.4, 4.8] },
    ],
  },
];

function street(front: Elevation, glass: PaneBuilder) {
  SHOPS.forEach(({ span, tone, frame, board, parts }, i) => {
    const shop = stretched(front, span);
    const low = i ? 2.4 : 2.8;
    const high = i ? 3.6 : 3.1;
    const out = i ? 3.45 : 3.75;
    shops(
      shop,
      glass,
      parts.map((part, k) => ({ ...part, seed: 80 + i * 11 + k * 4 })),
      {
        foot: (u) => ground(span[0] + u),
        top: 2.15,
        tone,
        frame,
        riser: 0.4,
        transom: 0.5,
        back: SUNK - 0.05,
      }
    );
    const wide = span[1] - span[0];
    awning(shop, [0.01, wide - 0.01], {
      slab: [low, high],
      board: i ? [low, high] : [low - 0.1, high + 0.12],
      out,
      tone: board,
      lamps: [wide * 0.27, wide * 0.73],
    });
  });

  // Two stays from each head, and the east part's own.
  awning(front, [0, WIDE], {
    slab: [2.4, 3.6],
    out: 3.45,
    stays: HEADS.flatMap((u) => [
      [u - 0.42, 6.05] as const,
      [u + 0.42, 6.05] as const,
    ]),
    stay: 0x9a9a9a,
  });
  awning(front, [0, PARTY], {
    slab: [2.8, 3.15],
    out: 3.7,
    stays: [
      [0.5, 5.2],
      [3.98, 5.2],
      [7.12, 5.2],
      [10.4, 5.2],
    ],
    stay: 0x9a9a9a,
  });
}

export const griffiths: Civic = {
  id: "griffiths",
  name: "Griffith's Building",
  osm: 468171475,
  site: [1749192.2, 5427087, 3.7],
  // The west part's front wall, whose level top would show behind the gables.
  gone: [
    {
      outline: [
        [8.15, -7.7],
        [-11.46, -16.56],
        [-11.77, -15.88],
        [7.84, -7.02],
      ],
      high: 9.6,
    },
  ],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    const front = clearOf(b, START, END);
    east(front, glass);
    west(front, glass);
    street(front, glass);
    b.use(WALL);
    flank(front, 0, -1, [-0.9, 8.6]);
    flank(front, WIDE, 1, [-0.9, 8.35], 0, -0.4);

    return { solid: b.build(), glass: glass.build() };
  },
};
