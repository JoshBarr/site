import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { shops, turned, verandah } from "./cubaParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { pierced, sashed } from "./lowerCubaParts";
import { around, bar, ends, patch } from "./officeFronts";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The commercial building of 1903 at 41 to 43 Cuba Street, a shoemaker's shop
// now: cream plaster, white columns with square blocks on them between its
// upper windows, swags over the lower ones and a pediment with the date.
//
// The council's block is behind it, with its roof. The front was measured off
// Tony Hisgett's photo of 2016 on Wikimedia Commons, square on, and the
// verandah, the shop and today's paint off Paora's of May 2026.
//
// Guessed: how far things stand out, and the scrollwork round the date, which
// is only a few leaves here.

const CREAM = 0x9c9c9c;
const WHITE = 0xb6b6b6;
const GREEN = 0x7e7e7e;
const SHADED = 0x6a6a6a;
const SASH = 0xb0b0b0;
const TIMBER = 0x787878;
const BLACK = 0x404040;
const SIGN = 0x868686;

const FACE = 0.3;
const GLASS = 0.1;
const LENGTH = 9.5;
const MIDDLE = 4.75;

const STRING = 8.02;
const SILL = 8.84;
const ARCHITRAVE = 11.32;
const CORNICE = 12.3;
const LEDGE = 12.88;
const APEX = 14.28;

const foot = (u: number) => 0.012 * u - 0.05;

const WINDOWS = [-2, -1, 0, 1, 2].map((n) => MIDDLE + n * 1.725);
const COLUMNS = [0.4, 2.16, 3.89, 5.61, 7.34, 9.1];

const UPPER = WINDOWS.map((u): Opening => ({
  u: around(u, 0.49),
  y: [8.99, 11.12],
}));

const LOWER = WINDOWS.map((u): Opening => ({
  u: around(u, 0.47),
  y: [5.12, 7.2],
}));

/** A half column with three square blocks on it, on a pedestal of its own. */
function column(front: Elevation, u: number) {
  const { b } = front;
  const v = FACE + 0.08;
  b.use(WHITE);
  turned(
    front,
    [u, v],
    [
      [9.2, 0.18],
      [11.05, 0.155],
    ]
  );
  front.block(around(u, 0.27), [8.98, 9.2], v + 0.24, FACE);

  for (const y of [9.56, 10.13, 10.7])
    front.block(around(u, 0.2), [y, y + 0.3], v + 0.22, FACE);

  front.block(around(u, 0.24), [11.2, ARCHITRAVE], v + 0.24, FACE);
  b.use(GREEN);

  for (const side of [-1, 1])
    front.disc(u + side * 0.18, 11.14, 0.085, v + 0.24, {
      sides: 7,
      back: FACE,
    });

  b.use(WHITE);
  front.block(around(u, 0.28), [STRING + 0.16, SILL], FACE + 0.2, FACE);
  b.use(GREEN);
  front.block(around(u, 0.34), [SILL, SILL + 0.14], FACE + 0.32, FACE);

  // The leafy bracket under the pedestal.
  front.moulding(around(u, 0.25), [
    [FACE, STRING - 0.34],
    [FACE + 0.08, STRING - 0.3],
    [FACE + 0.22, STRING - 0.06],
    [FACE + 0.22, STRING],
  ]);
}

/** Strips either side of a lower window with blocks on them, and its swag. */
function lower(front: Elevation, hole: Opening) {
  const { b } = front;
  const u = (hole.u[0] + hole.u[1]) / 2;
  b.use(WHITE);

  for (const side of [-1, 1]) {
    const at = u + side * 0.66;
    front.block(around(at, 0.1), [4.6, 7.42], FACE + 0.08, FACE, "upright");

    for (const y of [5.42, 6.42])
      front.block(around(at, 0.17), [y, y + 0.32], FACE + 0.14, FACE);
  }

  front.block(around(u, 0.78), [7.42, 7.5], FACE + 0.1, FACE);
  front.block(around(u, 0.56), [hole.y[1], 7.42], FACE + 0.05, FACE);
  front.shape(
    [
      [u - 0.15, 7.3],
      [u + 0.15, 7.3],
      [u + 0.34, 7.98],
      [u - 0.34, 7.98],
    ],
    FACE + 0.2,
    FACE
  );
  b.use(SHADED);
  front.band(
    [-1, -0.5, 0, 0.5, 1].map((t): Span => [u + t * 0.22, 7.58 + 0.2 * t * t]),
    0.1,
    FACE + 0.23,
    FACE + 0.2
  );
}

function crown(front: Elevation) {
  const { b } = front;
  b.use(GREEN);
  front.moulding(
    [0, LENGTH],
    [
      [FACE, ARCHITRAVE],
      [FACE + 0.14, ARCHITRAVE],
      [FACE + 0.14, ARCHITRAVE + 0.12],
      [FACE + 0.2, ARCHITRAVE + 0.2],
      [FACE + 0.2, ARCHITRAVE + 0.28],
      [FACE, ARCHITRAVE + 0.3],
    ]
  );
  b.use(CREAM);
  front.block([2, 7.5], [11.62, CORNICE], FACE + 0.12, FACE);

  for (const [u, letter] of [
    [0.4, "M"],
    [9.1, "K"],
  ] as const) {
    b.use(CREAM);
    front.block(around(u, 0.24), [11.62, CORNICE], FACE + 0.2, FACE);
    b.use(BLACK);
    front.letters(letter, [u, 11.76, FACE + 0.2], 0.28, {
      weight: 0.2,
      depth: 0.01,
      flat: true,
    });
  }

  // Dentils, then the cornice, which steps out over the columns at its ends.
  b.use(GREEN);
  bar(front, [0, LENGTH], [CORNICE - 0.06, CORNICE + 0.14], FACE + 0.14, FACE);
  b.use(WHITE);
  front.row(
    [0.05, LENGTH - 0.05],
    [CORNICE - 0.04, CORNICE + 0.1],
    FACE + 0.15,
    0.15,
    0.08
  );

  for (const [l, r, out] of [
    [-0.06, 0.95, 0.12],
    [0.95, 8.55, 0],
    [8.55, 9.56, 0.12],
  ]) {
    b.use(GREEN);
    front.moulding(
      [l, r],
      [
        [FACE, CORNICE + 0.12],
        [FACE + 0.42 + out, CORNICE + 0.16],
        [FACE + 0.42 + out, CORNICE + 0.32],
        [FACE + 0.56 + out, LEDGE - 0.08],
        [FACE + 0.56 + out, LEDGE],
        [-0.02, LEDGE + 0.03],
      ]
    );
  }

  pediment(front);
}

/** Its gable, dentils up under the slopes, and the date among leaves. */
function pediment(front: Elevation) {
  const { b } = front;
  const [l, r] = [1.42, 8.08];
  const v = FACE + 0.3;

  const slope: Span[] = [
    [l, LEDGE],
    [MIDDLE, APEX - 0.36],
    [r, LEDGE],
  ];

  b.use(CREAM);
  front.shape(slope, v, -0.36);
  b.use(GREEN);
  front.band(slope, 0.2, v + 0.18, v);
  front.band(
    slope.map(([u, y]) => [u, y + 0.19]),
    0.17,
    v + 0.32,
    -0.36
  );
  b.use(WHITE);

  for (const side of [-1, 1])
    for (let i = 1; i < 20; i++) {
      const u = MIDDLE + side * (0.12 + i * 0.145);

      const y =
        APEX -
        0.36 -
        (Math.abs(u - MIDDLE) / (MIDDLE - l)) * (APEX - 0.36 - LEDGE);

      if (y - LEDGE > 0.2)
        patch(front, around(u, 0.04), [y - 0.13, y - 0.02], v + 0.05);
    }

  b.use(WHITE);
  front.shape(
    [
      [4.24, 13.06],
      [4.5, 12.95],
      [5, 12.95],
      [5.26, 13.06],
      [5.2, 13.42],
      [4.3, 13.42],
    ],
    v + 0.08,
    v
  );
  b.use(BLACK);
  front.letters("1903", [MIDDLE, 13.03, v + 0.08], 0.32, {
    weight: 0.16,
    depth: 0.01,
    flat: true,
  });
  b.use(SHADED);

  // Leaves trailing off into the corners.
  for (const side of [-1, 1])
    for (const [off, y, long, tall] of [
      [0.82, 13.16, 0.3, 0.17],
      [1.24, 13.06, 0.28, 0.12],
      [1.66, 12.98, 0.26, 0.07],
    ])
      front.shape(
        [
          [MIDDLE + side * (off - long), y - tall * 0.3],
          [MIDDLE + side * off, y - tall * 0.8],
          [MIDDLE + side * (off + long), y],
          [MIDDLE + side * (off - long * 0.2), y + tall],
        ],
        v + 0.06,
        v
      );
}

function street(front: Elevation, glass: PaneBuilder) {
  const { b } = front;

  shops(
    front,
    glass,
    [
      { span: [0.5, 2.05], over: 1, seed: 3 },
      { span: [2.35, 5.05], door: [2.95, 4.45], over: 2, seed: 7 },
      { span: [5.35, 7.05], over: 1, seed: 11 },
    ],
    {
      foot,
      top: 3.3,
      v: FACE,
      tone: TIMBER,
      riser: 0.4,
      transom: 0.8,
      frame: BLACK,
    }
  );

  // The way upstairs: a panelled door in a black wall.
  const ground = foot(8.6);
  b.use(BLACK);
  patch(front, [7.55, LENGTH - 0.05], [ground - 0.3, 3.62], FACE + 0.03);
  b.use(0x5c5c5c);
  front.block([8.15, 9.05], [ground, 2.42], FACE + 0.07, FACE + 0.03);
  b.use(BLACK);

  for (const u of [8.39, 8.81])
    for (const y of [
      [1.3, 2.2],
      [0.35, 0.95],
    ] satisfies Span[])
      patch(front, around(u, 0.13), y, FACE + 0.075);

  b.use(CREAM);
  patch(front, [0, LENGTH], [3.62, 5], FACE);

  verandah(front, [0.04, LENGTH - 0.04], {
    out: 2.5,
    edge: [3.95, 4.42],
    soffit: 3.96,
    from: FACE,
    board: SIGN,
    under: 0x6c6c6c,
    lamps: [1.6, MIDDLE, 7.9],
  });

  // The board on the edge, whose middle stands up over the rest.
  b.use(SIGN);
  front.block(around(MIDDLE, 1.18), [3.72, 4.74], 2.62, 2.44);
  b.use(BLACK);

  for (const y of [3.72, 4.69])
    patch(front, around(MIDDLE, 1.18), [y, y + 0.05], 2.625);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const front = new Elevation(b, [-7.54, -9.07], [-11.4, -0.39]);

  b.use(CREAM);
  pierced(front, [0, LENGTH], [5, LEDGE], FACE, [...LOWER, ...UPPER], GLASS);
  ends(front, [0, LENGTH], [-1, LEDGE], FACE);

  for (const hole of [...LOWER, ...UPPER])
    sashed(front, glass, hole, {
      v: GLASS,
      paint: SASH,
      meet: 0.5,
      small: [3, 2],
    });

  for (const hole of LOWER) lower(front, hole);

  b.use(WHITE);

  for (const hole of UPPER) front.surround(hole, 0.07, FACE + 0.05, FACE);

  b.use(GREEN);
  bar(front, [0, LENGTH], [STRING, STRING + 0.16], FACE + 0.14, FACE);
  bar(front, [0, LENGTH], [SILL, SILL + 0.12], FACE + 0.12, FACE);

  for (const u of COLUMNS) column(front, u);

  crown(front);
  street(front, glass);

  return { solid: b.build(), glass: glass.build() };
}

export const cuba41: Civic = {
  id: "cuba-41",
  name: "41 to 43 Cuba Street",
  osm: 1152668272,
  site: [1748836.3, 5427463, 2.5],
  // The council's verandah, a slab.
  gone: [
    {
      outline: [
        [-7.35, -9.15],
        [-11.35, -0.2],
        [-14, -1.4],
        [-10, -10.35],
      ],
      high: 5.1,
    },
  ],
  create,
};
