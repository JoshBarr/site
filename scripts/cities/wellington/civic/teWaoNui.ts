import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { Elevation, type Span } from "./elevation";
import { widthOf } from "./letters";
import { flat, type Place, wall as upright } from "./plan";
import { type Look, PaneBuilder, straight } from "./shapes";
import type { Civic } from "./types";

// Te Wao Nui, the children's hospital that opened in 2022: a long glass box in
// a coat of folded metal fins, over a floor of coloured glass ones.
//
// The council's 2022 model has the box, the room at the back and the plant on
// the roof. The panes, bands and ledge were measured off the council's aerial
// photos (2022), and the clear glass is the city's own, read off them. The
// fins, the canopy, the steps and the signs are off photos by Heidi Meudt
// (2024) and Gertrude206 (2023) on Wikimedia Commons, and the Institute of
// Architects' own of its award, some of them after dark. Where the steps and
// the terrace go is off the aerial photo of 2025.
//
// Guessed: how far the fins stand out, the order of the ground floor's colours,
// which are greys here, and just where the long sign stands. The back's room
// is as the council has it, as I only saw a corner of it.

const FIN = 0xb0b0b0;
const FIN_SHADE = 0x9c9c9c;
const FRAME = 0x3c3c3c;
const CONCRETE = 0xa4a4a4;
const LEDGE = 0xaeaeae;
const DARK = 0x404040;
const FASCIA = 0x4e4e4e;
const TIMBER = 0x7a7a7a;
const LETTER = 0xc8c8c8;
const SIGN = 0xa0a0a0;
const RAIL = 0x8c8c8c;
const LAMP_OFF = 0x808080;

/** Where the bands of clear and painted glass meet, from the top. */
const LINES = [16.55, 14.45, 12.25, 10.25, 8.1, 5.9];

/** The painted ones. */
const PAINTED: Span[] = [
  [14.45, 16.5],
  [10.25, 12.25],
  [5.9, 8.1],
];

/** The ledge under the coloured glass. */
const FLOOR = 3.35;
const DOWN = -1.6;

/** Glass that's painted on its back: it hides nearly all that's behind it. */
const OPAQUE: Look = { tone: 0.34, day: 0.93, night: 0.9, mesh: 0 };

/** The greys of the reds, oranges and yellows, and how they glow after dark. */
const COLOURS = [
  [0x4a4a4a, 0x141414],
  [0x767676, 0x383838],
  [0x444444, 0x101010],
  [0x9a9a9a, 0x585858],
  [0x545454, 0x1c1c1c],
  [0x6a6a6a, 0x2c2c2c],
  [0x484848, 0x141414],
] as const;

/** The same each time, and different for each: 0 to 1. */
const roll = (seed: number) => {
  let n = Math.imul(seed ^ (seed >>> 15), 0x2c1b3c6d) >>> 0;
  n = Math.imul(n ^ (n >>> 12), 0x297a2d39) >>> 0;

  return ((n ^ (n >>> 15)) >>> 0) / 4294967296;
};

/**
 * A fin with a sharp edge, folded in and out from one band's line to the next.
 * `odd` ones go in where the others go out.
 */
function fin(side: Elevation, u: number, odd: boolean, foot: number) {
  const { b } = side;
  const lines = LINES.filter((y) => y >= foot - 0.01);

  const out = (i: number) => ((i % 2 === 0) !== odd ? 0.5 : 0.13);

  for (let i = 1; i < lines.length; i++) {
    const [top, low] = [
      i === 1 ? LINES[0] + (odd ? 0.02 : 0.2) : lines[i - 1],
      lines[i],
    ];

    for (const way of [-1, 1]) {
      b.use(way < 0 ? FIN : FIN_SHADE);
      side.face(
        [
          [u + way * 0.05, top, 0.02],
          [u, top, out(i - 1)],
          [u, low, out(i)],
          [u + way * 0.05, low, 0.02],
        ],
        [way, 0, 0]
      );
    }
  }
}

/** A line of words on a wall, from `left` and `wide` m long. */
const words = (
  side: Elevation,
  text: string,
  [left, y, v]: readonly [number, number, number],
  wide: number,
  weight = 0.17
) =>
  side.letters(text, [left + wide / 2, y, v], wide / widthOf(text), {
    flat: true,
    weight,
  });

interface Front {
  from: Place;
  to: Place;
  /** How many panes long it is. */
  bays: number;
  /** The stretches of it, in panes, and how low each one's glass goes. */
  parts: readonly { panes: Span; foot: number; coloured?: Span }[];
  seed: number;
}

/** One side of the box: painted glass, the lines across it and the fins. */
function front(
  b: ModelBuilder,
  glass: PaneBuilder,
  { from, to, bays, parts, seed }: Front
) {
  const side = new Elevation(b, from, to);
  const wide = side.length / bays;

  for (const { panes, foot, coloured } of parts) {
    const [l, r] = [panes[0] * wide, panes[1] * wide];
    const count = panes[1] - panes[0];
    const stations = straight(side.place(l, 0.05), side.place(r, 0.05), count);

    for (const [low, high] of PAINTED) {
      if (high <= foot) continue;

      for (let i = 0; i < count; i++)
        glass.bay(stations[i], stations[i + 1], {
          bay: i,
          off: 0,
          foot: [Math.max(low, foot), Math.max(low, foot)],
          head: [high, high],
          lookAt: OPAQUE,
        });
    }

    b.use(FRAME);

    for (const y of LINES)
      if (y >= foot - 0.01) side.block([l, r], [y - 0.05, y + 0.05], 0.08);

    for (let i = panes[0]; i <= panes[1]; i++)
      fin(
        side,
        Math.min(Math.max(i * wide, 0.06), side.length - 0.06),
        i % 2 === 1,
        foot
      );

    if (!coloured) continue;

    // Two thin fins of coloured glass to a pane, at uneven steps.
    for (let i = coloured[0] * 2; i <= coloured[1] * 2; i++) {
      const [hex, glow] =
        COLOURS[Math.floor(roll(seed + i * 17) * COLOURS.length)];

      const u = (i / 2) * wide + (roll(seed + i * 31) - 0.5) * 0.24;
      b.use(hex, glow);

      for (const way of [-1, 1])
        side.face(
          [
            [u + way * 0.03, FLOOR + 0.05, 0.02],
            [u, FLOOR + 0.05, 0.3],
            [u, 5.84, 0.3],
            [u + way * 0.03, 5.84, 0.02],
          ],
          [way, 0, 0]
        );
    }

    b.use(FRAME);
    side.block(
      [coloured[0] * wide, coloured[1] * wide],
      [FLOOR, FLOOR + 0.12],
      0.1
    );
  }

  return side;
}

/** A thin rail on posts, along a line on plan. */
function rail(b: ModelBuilder, line: readonly Place[], y: number) {
  b.use(RAIL);
  b.sides = 3;

  for (let i = 1; i < line.length; i++) {
    const [p, q] = [line[i - 1], line[i]];

    const posts = Math.max(
      1,
      Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / 2.8)
    );

    b.cylinder([p[0], y + 1.05, p[1]], [q[0], y + 1.05, q[1]], 0.03);
    b.cylinder([p[0], y + 0.55, p[1]], [q[0], y + 0.55, q[1]], 0.02);

    for (let k = 0; k <= posts; k++) {
      const [x, z] = [0, 1].map((n) => p[n] + ((q[n] - p[n]) * k) / posts);
      b.cylinder([x, y, z], [x, y + 1.05, z], 0.025);
    }
  }

  b.sides = 8;
}

/** The three-cornered roof over the way in, and what's under it. */
function entrance(b: ModelBuilder, glass: PaneBuilder, south: Elevation) {
  const [near, tip, far]: Place[] = [
    [-1.4, 25],
    [0, 29.9],
    [8.7, 25.2],
  ];

  const [low, high] = [5.05, 6.5];
  const middle: Place = [2.4, 26.5];

  b.use(FASCIA);
  upright(b, near, tip, low, high, middle);
  upright(b, tip, far, low, high, middle);
  flat(b, [near, tip, far], high);
  b.use(TIMBER, 0x141414);
  flat(b, [near, tip, far], low, false);
  b.use(LAMP_OFF, 0xffffff);

  for (const [p, q] of [
    [
      [0.5, 28.6],
      [0.2, 25.7],
    ],
    [
      [2.1, 27.9],
      [1.8, 25.7],
    ],
  ] as const)
    flat(
      b,
      [p, [p[0] + 0.12, p[1]], [q[0] + 0.12, q[1]], q],
      low - 0.02,
      false
    );

  const sign = new Elevation(b, near, tip);
  b.use(LETTER, 0x505050);
  words(sign, "TE WAO NUI", [0.2, 5.86, 0.02], 2.3);
  words(sign, "CHILD HEALTH SERVICE", [0.2, 5.3, 0.02], 4.1);

  // The wall behind, and the glass doors in it.
  b.use(DARK);
  south.block([39.6, 50.3], [DOWN, LINES[5]], 0.03);

  for (const [l, r] of [
    [40, 43.2],
    [43.3, 46.5],
    [46.6, 49.8],
  ])
    south.glaze(
      glass,
      { u: [l, r], y: [FLOOR, 5.7] },
      { v: 0.12, across: 2, lit: 1, glow: 0xc0, behind: 0x40 }
    );

  // The terrace, and the steps up to its west end.
  const terrace: Place[] = [
    [-1.4, 25],
    [-1.6, 29.6],
    [2.4, 30.3],
    [9.5, 28.6],
    [27, 28.4],
    [27, 25.6],
  ];

  b.use(CONCRETE);
  flat(b, terrace, FLOOR - 0.02);

  for (let i = 1; i < terrace.length - 1; i++)
    upright(b, terrace[i], terrace[i + 1], DOWN, FLOOR + 0.12, [10, 26.5]);

  rail(b, terrace.slice(2, 6), FLOOR);

  const STEPS = 15;
  const foot = 0.45;

  for (let i = 0; i < STEPS; i++) {
    const x = -1.5 - (STEPS - i) * 0.33;
    const y = foot + ((FLOOR - foot) * (i + 1)) / STEPS;
    b.use(CONCRETE);
    b.box([x, DOWN, 26.3], [x + 0.34, y - 0.02, 29.6]);
    b.use(FASCIA);
    b.box([x, y - 0.02, 26.35], [x + 0.06, y, 29.55]);
  }

  b.use(CONCRETE);
  // The walls each side of them.
  b.box([-9.6, DOWN, 26], [-1.4, FLOOR, 26.3]);
  b.box([-3.6, DOWN, 29.6], [-1.4, FLOOR + 0.05, 29.9]);

  rail(
    b,
    [
      [-6.5, 26.15],
      [-1.4, 26.15],
    ],
    FLOOR
  );
}

/** The long sign on its concrete wall, out in front. */
function sign(b: ModelBuilder) {
  const board = new Elevation(b, [-25.2, 28.4], [-15.4, 29.2]);
  const { length } = board;

  b.use(CONCRETE);
  board.block([0, length], [DOWN, 2.3], 0, -0.35);
  b.use(FRAME);
  board.block([-0.04, length + 0.04], [2.28, 3.32], 0.06, -0.41);
  b.use(SIGN, 0x181818);
  board.block([0.06, length - 0.06], [2.36, 3.24], 0.08, 0);
  b.use(0x3a3a3a);
  words(board, "TE WAO NUI", [0.35, 2.58, 0.1], 3.4, 0.21);
  words(board, "CHILD HEALTH SERVICE", [4.15, 2.6, 0.1], 5.3);
  words(
    board,
    "Mark Dunajtschik and Dorothy Spotswood Building",
    [4.1, 1.75, 0.02],
    5.3
  );
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();

  const south = front(b, glass, {
    from: [-41.35, 24.07],
    to: [28.05, 25.68],
    bays: 48,
    parts: [
      { panes: [0, 28], foot: 5.9, coloured: [0, 28] },
      { panes: [28, 35], foot: 6.6 },
      { panes: [35, 48], foot: 5.9, coloured: [35, 48] },
    ],
    seed: 11,
  });

  front(b, glass, {
    from: [28.65, -10.12],
    to: [-40.55, -11.45],
    bays: 48,
    parts: [
      { panes: [0, 18], foot: 5.9, coloured: [0, 18] },
      { panes: [30, 48], foot: 5.9, coloured: [30, 48] },
    ],
    seed: 5011,
  });

  const west = front(b, glass, {
    from: [-40.62, -11.4],
    to: [-41.38, 24.05],
    bays: 25,
    parts: [{ panes: [0, 25], foot: 5.9, coloured: [0, 25] }],
    seed: 9011,
  });

  front(b, glass, {
    from: [28.1, 25.65],
    to: [28.72, -10.1],
    bays: 25,
    parts: [
      { panes: [0, 7], foot: 12.25 },
      { panes: [7, 11], foot: 8.1 },
      { panes: [11, 25], foot: 5.9, coloured: [11, 25] },
    ],
    seed: 13011,
  });

  // It stands on a ledge, over a dark wall that's further in.
  b.use(DARK);
  south.block([0, 39.7], [DOWN, FLOOR - 0.35], 0.04);
  west.block([0, west.length], [DOWN, FLOOR - 0.35], 0.04);
  b.use(LEDGE);
  south.block([-0.7, 39.7], [FLOOR - 0.35, FLOOR], 0.9);
  west.block([-0.2, west.length + 0.2], [FLOOR - 0.35, FLOOR], 0.7);

  const north = new Elevation(b, [28.65, -10.12], [-40.55, -11.45]);
  north.block([-0.6, 25.9], [FLOOR - 0.35, FLOOR], 0.9);
  north.block([43.6, north.length + 0.6], [FLOOR - 0.35, FLOOR], 0.9);

  entrance(b, glass, south);
  sign(b);

  return { solid: b.build(), glass: glass.build() };
}

export const teWaoNui: Civic = {
  id: "teWaoNui",
  name: "Te Wao Nui, Wellington Children’s Hospital",
  osm: 789776843,
  site: [1748931.8, 5425563.5, 17.3],
  gone: [
    // The canopy's surveyed as if it went right down to the ground.
    {
      outline: [
        [-1.8, 24.6],
        [-0.1, 30.2],
        [0.4, 30.2],
        [9.2, 24.9],
      ],
      high: 6.8,
    },
  ],
  create,
};
