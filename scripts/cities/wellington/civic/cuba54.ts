import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { scroll, shops } from "./cubaParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { pierced } from "./lowerCubaParts";
import { around, bar, ends, patch } from "./officeFronts";
import { type Look, PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// 54 to 56 Cuba Street, next to the T.G. Macarthy Trust Building and done up
// with it in 2019: two plain storeys with a pair of three-light windows in
// each, a cornice on little blocks between them, and a parapet with a low
// point in its middle.
//
// The council's block is behind it, with its roof. The front is off
// Ballofstring's photo of October 2018 on Wikimedia Commons, squared up to the
// block, and the windows put in since off the council's aerial photos (2022).
// macarthyTrust.ts draws the verandah, which goes over both.
//
// Guessed: today's colour, off a reader's photo of 2024 that shows its edge,
// and the shop's windows.

const CREAM = 0xaeaeae;
const TRIM = 0xbababa;
const SUNK = 0x9c9c9c;
const SASH = 0x505050;
const TIMBER = 0x565656;

const FACE = 0.32;
const GLASS = 0.17;
const LENGTH = 9.4;

const PANE: Look = { tone: 0.035, day: 0.62, night: 0.12, mesh: 0 };

const foot = (u: number) => -0.72 - 0.03 * u;

const FLOORS: Span[] = [
  [5.2, 6.75],
  [8.8, 10.25],
];

/** Each group's lights: a wide one between two narrow. */
const LIGHTS: Span[] = [
  [2.18, 2.7],
  [2.88, 3.98],
  [4.16, 4.68],
  [5.28, 5.8],
  [5.98, 7.08],
  [7.26, 7.74],
];

const HOLES = FLOORS.flatMap((y) => LIGHTS.map((u): Opening => ({ u, y })));

function windows(front: Elevation, glass: PaneBuilder) {
  const { b } = front;

  for (const [i, hole] of HOLES.entries()) {
    const { u, y } = hole;
    front.glaze(glass, hole, {
      v: GLASS,
      across: 1,
      lit: 0.45,
      glow: 0x80,
      seed: Math.floor(i / 3) + 41,
      look: PANE,
    });
    b.use(SASH);

    for (const side of [
      [u[0], u[0] + 0.06],
      [u[1] - 0.06, u[1]],
    ] satisfies Span[])
      patch(front, side, y, GLASS + 0.03);

    for (const line of [
      [y[0], y[0] + 0.07],
      [y[1] - 0.06, y[1]],
      around(y[1] - 0.45, 0.025),
    ] satisfies Span[])
      patch(front, u, line, GLASS + 0.03);
  }

  b.use(TRIM);

  for (const [low] of FLOORS)
    for (const u of [
      [2.05, 4.82],
      [5.15, 7.88],
    ] satisfies Span[])
      front.block(u, [low - 0.14, low], FACE + 0.1, GLASS);
}

/** The parapet's outline, from its left shoulder over the point. */
function parapet(front: Elevation) {
  const { b } = front;
  const low = 11.35;
  const back = -0.05;

  b.use(CREAM);

  for (const [l, r, left, right] of [
    [0, 2.1, 12.12, 12.12],
    [2.1, 4.8, 12.34, 12.6],
    [4.8, 7.55, 12.6, 12.34],
    [7.55, LENGTH, 12.12, 12.12],
  ])
    front.shape(
      [
        [l, low],
        [r, low],
        [r, right],
        [l, left],
      ],
      FACE + 0.02,
      back
    );

  b.use(TRIM);
  front.band(
    [
      [2.05, 12.3],
      [4.8, 12.56],
      [7.6, 12.3],
    ],
    0.08,
    FACE + 0.07,
    back
  );

  for (const u of [
    [0, 2.1],
    [7.55, LENGTH],
  ] satisfies Span[])
    front.block(u, [12.08, 12.17], FACE + 0.07, back);

  front.moulding(
    [0, LENGTH],
    [
      [FACE, 11.06],
      [FACE + 0.08, 11.1],
      [FACE + 0.08, 11.22],
      [FACE + 0.16, 11.32],
      [FACE + 0.16, 11.38],
      [FACE, 11.42],
    ]
  );
}

function ledges(front: Elevation) {
  const { b } = front;

  // The upper storey's sunk field, inside a plain border.
  b.use(TRIM);

  for (const u of [
    [0.05, 0.5],
    [8.9, LENGTH - 0.05],
  ] satisfies Span[])
    front.block(u, [8.25, 11.06], FACE + 0.06, FACE, "upright");

  bar(front, [0.5, 8.9], [10.48, 10.56], FACE + 0.06, FACE);

  for (const u of [
    [0.5, 2.1],
    [7.85, 8.9],
  ] satisfies Span[])
    bar(front, u, [10.12, 10.25], FACE + 0.05, FACE);

  // The cornice between the storeys, on a row of blocks, and its brackets.
  front.moulding(
    [0.05, LENGTH - 0.02],
    [
      [FACE, 7.5],
      [FACE + 0.1, 7.54],
      [FACE + 0.12, 7.72],
      [FACE + 0.4, 7.78],
      [FACE + 0.46, 7.98],
      [FACE + 0.46, 8.08],
      [FACE, 8.22],
    ]
  );
  front.row([0.75, 8.75], [7.58, 7.76], FACE + 0.34, 0.46, 0.2, FACE + 0.1);

  for (const u of [0.38, LENGTH - 0.38]) {
    for (const side of [-0.12, 0.12])
      scroll(front, u + side, [7.12, 7.72], 0.08, 0.34, FACE);

    b.use(SUNK);
    front.block(around(u, 0.26), [7.74, 8.16], FACE + 0.54, FACE + 0.3);
    b.use(TRIM);
  }

  bar(front, [0.5, 8.9], [7.16, 7.24], FACE + 0.05, FACE);

  // Pilasters at the ends of the lower storey, and the band at their heads.
  for (const u of [
    [0.05, 0.52],
    [LENGTH - 0.55, LENGTH - 0.05],
  ] satisfies Span[])
    front.block(u, [4.6, 7.12], FACE + 0.05, FACE, "upright");

  for (const u of [
    [0.03, 2.1],
    [7.85, LENGTH - 0.03],
  ] satisfies Span[]) {
    front.block(u, [6.42, 6.5], FACE + 0.09, FACE);
    front.block(u, [6.2, 6.27], FACE + 0.07, FACE);
  }

  front.moulding(
    [0, LENGTH],
    [
      [FACE, 4.22],
      [FACE + 0.08, 4.26],
      [FACE + 0.1, 4.38],
      [FACE + 0.24, 4.48],
      [FACE + 0.24, 4.56],
      [FACE, 4.62],
    ]
  );
}

function street(front: Elevation, glass: PaneBuilder) {
  const { b } = front;

  shops(
    front,
    glass,
    [
      { span: [0.5, 4.1], seed: 33 },
      { span: [4.35, 5.4], door: [4.35, 5.4], seed: 37 },
      { span: [5.65, 8.9], seed: 45 },
    ],
    { foot, top: 2.55, v: FACE, tone: TIMBER, frame: TIMBER, riser: 0.45 }
  );
  b.use(CREAM);
  patch(front, [0, LENGTH], [2.85, 4.25], FACE + 0.004);

  // Small old lights in rows over the verandah.
  for (const [l, r] of [
    [0.6, 4.3],
    [5, 8.8],
  ] satisfies Span[]) {
    b.use(0x464646, 0x161616);
    patch(front, [l, r], [3.86, 4.16], FACE + 0.012);
    b.use(TRIM);
    front.row([l, r], [3.86, 4.16], FACE + 0.02, 0.42, 0.05);
  }
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const front = new Elevation(b, [5.5, 12.4], [9.3, 3.8]);

  b.use(CREAM);
  pierced(front, [0, LENGTH], [4.25, 11.4], FACE, HOLES, GLASS - 0.05);
  ends(front, [0, LENGTH], [-1.4, 11.4], FACE);
  windows(front, glass);
  parapet(front);
  ledges(front);
  street(front, glass);

  return { solid: b.build(), glass: glass.build() };
}

export const cuba54: Civic = {
  id: "cuba-54",
  name: "54 Cuba Street",
  osm: 431335278,
  site: [1748784.9, 5427447.6, 4.2],
  // The council's verandah, whose place the one next door's takes.
  gone: [
    {
      outline: [
        [4.6, 12],
        [8.4, 3.4],
        [13, 5.4],
        [9.2, 14.2],
      ],
      high: 4.2,
    },
  ],
  create,
};
