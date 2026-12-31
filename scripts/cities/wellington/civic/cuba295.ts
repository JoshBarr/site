import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { round } from "./abelSmithParts";
import { pediment, pilaster, sashes, scroll } from "./cubaParts";
import { type Elevation, type Opening, type Span } from "./elevation";
import { footway, fronts } from "./ghuzneeParts";
import { around, ends, patch, sheet } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import { slab } from "./southCubaParts";
import { lamps } from "./upperCubaParts";
import type { Civic } from "./types";
import {
  bow,
  climbing,
  level,
  porchLamp,
  step,
  turning,
} from "./webbCubaParts";

// 295 to 299 Cuba Street: a pair of shops from 1907, as its date says, in
// cream and white. Two pairs of windows are under curved gables, with a single
// one between them under a dark pointed gable, and over that a small attic with
// the date. The verandah's white, on cast-iron posts, and goes on to 303.
//
// The council's block is behind it, without its front wall and the verandah,
// here and at 301. It's off Charles Collins's photo for Heritage New Zealand
// (2014), and what can be seen of it along the street in a letting agent's
// photos (2022), which has it in the same colours.
//
// Guessed: the shopfronts' doors, which are in the dark, and the verandah's
// fall to the street.

const CREAM = 0xa4a4a4;
const WHITE = 0xb4b4b4;
const DARK = 0x464646;
const MUSTARD = 0x7a7a7a;

const LINE: Place[] = [
  [-8.49, -8.16],
  [-13.35, 2.46],
];

/** The far end of 301 to 303, which is under the same verandah. */
const END: Place = [-15.71, 7.78];

const MIDDLE = 5.85;
const SILL = 4.75;
const LINTEL = 6.68;
const CORNICE = 7.42;
const TOP = 8.7;

const both = (off: number) => [MIDDLE - off, MIDDLE + off];

const ground = (u: number) => -0.7 + u * 0.085;

const WINDOWS: Opening[] = [...both(3.86), MIDDLE, ...both(2.14)].map((u) => ({
  u: around(u, u === MIDDLE ? 0.47 : 0.53),
  y: [SILL, LINTEL],
}));

function upstairs(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;
  const all: Span = [0, length];
  b.use(CREAM);
  wall.skin(all, [3.7, CORNICE + 0.3], 0, WINDOWS, -0.22);
  ends(wall, all, [-1.6, TOP], 0, -0.6);

  for (const hole of WINDOWS)
    sashes(wall, glass, hole, { v: -0.15, paint: DARK, lit: 0.5, frame: 0.07 });

  // A white frame round each pair, with a dark line down it to a curl.
  for (const middle of both(3)) {
    b.use(WHITE);
    const [l, r] = around(middle, 1.75);

    for (const span of [
      [l, l + 0.36],
      [middle - 0.33, middle + 0.33],
      [r - 0.36, r],
    ] satisfies Span[])
      wall.block(span, [SILL - 0.05, LINTEL], 0.05, 0, "upright");

    wall.block([l, r], [LINTEL, LINTEL + 0.24], 0.05);

    for (const u of [l + 0.06, middle - 0.09, middle + 0.09, r - 0.06]) {
      b.use(DARK);
      patch(
        wall,
        around(u, 0.022),
        [SILL + 0.12, LINTEL + 0.14 + (Math.abs(u - middle) < 1 ? 0.08 : 0)],
        0.058
      );
    }

    for (const u of [l + 0.02, middle, r - 0.02]) {
      wall.disc(u, SILL + 0.06, 0.09, 0.058, { sides: 8 });
      b.use(WHITE);
      wall.disc(u, SILL + 0.06, 0.05, 0.064, { sides: 6 });
      b.use(DARK);
    }
  }

  b.use(WHITE);

  for (const span of [
    [0.45, MIDDLE - 0.9],
    [MIDDLE + 0.9, length - 0.45],
  ] satisfies Span[])
    wall.moulding(span, [
      [0, SILL - 0.24],
      [0.12, SILL - 0.18],
      [0.18, SILL - 0.08],
      [0.18, SILL - 0.03],
      [0, SILL],
    ]);

  for (const off of [4.55, 3.18, 2.82, 1.45])
    for (const u of both(off))
      scroll(wall, u, [SILL - 0.52, SILL - 0.2], 0.09, 0.16);

  // The middle one has its own frame and sill.
  b.use(MUSTARD);

  for (const side of [-1, 1])
    wall.block(
      around(MIDDLE + side * 0.68, 0.21),
      [SILL - 0.05, CORNICE],
      0.07,
      0,
      "upright"
    );

  patch(wall, around(MIDDLE, 0.47), [LINTEL, CORNICE], 0.07);
  patch(wall, around(MIDDLE, 0.89), [SILL - 0.6, SILL - 0.05], 0.03);
  b.use(DARK);
  wall.block(around(MIDDLE, 1), [SILL - 0.14, SILL - 0.02], 0.2);

  for (const side of [-1, 1]) {
    scroll(wall, MIDDLE + side * 0.62, [SILL - 0.44, SILL - 0.14], 0.09, 0.17);
    patch(
      wall,
      around(MIDDLE + side * 0.62, 0.022),
      [SILL + 0.1, LINTEL + 0.3],
      0.078
    );
  }

  // The dark band over the verandah.
  wall.moulding(
    [0.4, length - 0.4],
    [
      [0, 3.98],
      [0.1, 4.02],
      [0.22, 4.16],
      [0.22, 4.24],
      [0, 4.28],
    ]
  );
}

/** A curved gable over a pair of windows, its hollow dark. */
function curved(wall: Elevation, u: number, half: number, foot: number) {
  const { b } = wall;
  b.use(CREAM);
  sheet(wall, bow(u, half - 0.1, foot, 0.5), 0.14);
  b.use(0x5a5a5a);
  sheet(wall, bow(u, half * 0.64, foot, 0.28), 0.15);
  b.use(WHITE);
  wall.row(around(u, half * 0.6), [foot, foot + 0.06], 0.17, 0.12);
  wall.band(bow(u, half - 0.24, foot, 0.38), 0.17, 0.27, -0.1);
  wall.band(bow(u, half - 0.02, foot, 0.55), 0.1, 0.34, -0.1);
}

function crown(wall: Elevation) {
  const { b, length } = wall;
  b.use(WHITE);

  for (const span of [
    [0.42, MIDDLE - 1.25],
    [MIDDLE + 1.25, length - 0.42],
  ] satisfies Span[])
    wall.moulding(span, [
      [0, CORNICE - 0.14],
      [0.1, CORNICE - 0.12],
      [0.1, CORNICE - 0.02],
      [0.26, CORNICE],
      [0.26, CORNICE + 0.16],
      [0.33, CORNICE + 0.18],
      [0.33, CORNICE + 0.24],
      [0, CORNICE + 0.26],
    ]);

  for (const u of both(3)) curved(wall, u, 1.52, CORNICE + 0.22);

  pediment(wall, around(MIDDLE, 1.24), [CORNICE + 0.16, CORNICE + 1.02], {
    v: 0.2,
    back: 0,
    out: 0.24,
    thick: 0.26,
    tone: DARK,
    field: MUSTARD,
  });
  b.use(DARK);
  wall.moulding(around(MIDDLE, 1.22), [
    [0, CORNICE - 0.08],
    [0.2, CORNICE - 0.02],
    [0.42, CORNICE + 0.08],
    [0.42, CORNICE + 0.18],
    [0, CORNICE + 0.18],
  ]);

  parapet(wall);

  // Fluted pilasters at the ends, one on another, with an urn on each.
  for (const [u, side] of [
    [0.22, -1],
    [length - 0.22, 1],
  ]) {
    pilaster(wall, u, 0.2, [4.4, CORNICE - 0.3], 0.1, {
      tone: WHITE,
      grooves: 4,
    });
    scroll(wall, u, [CORNICE - 0.32, CORNICE + 0.2], 0.22, 0.4);
    wall.shape(
      [
        [u - 0.24, CORNICE + 0.2],
        [u + 0.24, CORNICE + 0.2],
        [u, CORNICE + 0.42],
      ],
      0.4
    );
    b.use(WHITE);
    slab(wall, around(u, 0.2), [CORNICE + 0.2, TOP + 0.24], [-0.34, 0.08]);
    b.use(0x828282);
    wall.row(around(u, 0.15), [CORNICE + 0.5, TOP + 0.1], 0.09, 0.085, 0.035);
    b.use(WHITE);
    slab(wall, around(u, 0.27), [TOP + 0.24, TOP + 0.34], [-0.4, 0.16]);
    slab(wall, around(u, 0.22), [TOP + 0.34, TOP + 0.4], [-0.35, 0.1]);
    round(
      wall,
      [u - side * 0.01, -0.13],
      [
        [TOP + 0.4, 0.1],
        [TOP + 0.48, 0.05],
        [TOP + 0.55, 0.13],
        [TOP + 0.66, 0.19],
        [TOP + 0.76, 0.18],
        [TOP + 0.84, 0.08],
        [TOP + 0.88, 0.02],
      ],
      9
    );
  }
}

function parapet(wall: Elevation) {
  const { b, length } = wall;
  const back = -0.32;
  b.use(CREAM);
  slab(wall, [0.3, length - 0.3], [CORNICE, TOP - 0.06], [back, 0.01]);
  b.use(0xaeaeae);
  slab(wall, [0.4, length - 0.4], [TOP - 0.1, TOP], [back - 0.04, 0.09]);
  b.use(0x8e8e8e);

  for (const span of [
    [0.55, 2.72],
    [2.98, MIDDLE - 1],
    [MIDDLE + 1, length - 2.98],
    [length - 2.72, length - 0.55],
  ] satisfies Span[])
    for (const [low, high] of [
      [TOP - 0.24, TOP - 0.21],
      [CORNICE + 0.5, CORNICE + 0.53],
    ])
      patch(wall, span, [low, high], 0.02);

  // The attic: the date between two fluted posts, and a curve on top.
  const [low, high]: Span = [CORNICE + 0.6, 9.02];
  b.use(MUSTARD);
  slab(wall, around(MIDDLE, 0.86), [low, high], [back, 0.05]);

  for (const side of [-1, 1])
    pilaster(wall, MIDDLE + side * 0.66, 0.19, [low, high], 0.12, {
      tone: WHITE,
      grooves: 4,
    });

  b.use(WHITE);
  wall.block(around(MIDDLE, 0.36), [8.36, 8.96], 0.09);
  b.use(DARK);

  for (const [text, y, size] of [
    ["A.D", 8.74, 0.17],
    ["1907", 8.48, 0.2],
  ] as const)
    wall.letters(text, [MIDDLE, y, 0.1], size, {
      flat: true,
      depth: 0.01,
      weight: 0.2,
    });

  b.use(WHITE);
  slab(wall, around(MIDDLE, 1), [high, high + 0.14], [back - 0.05, 0.24]);

  const curve = bow(MIDDLE, 0.86, high + 0.14, 0.42);

  for (const [v, way] of [
    [0.05, 1],
    [back, -1],
  ])
    wall.face(
      curve.map(([u, y]) => [u, y, v] as const),
      [0, 0, way]
    );
  wall.band(bow(MIDDLE, 0.86, high + 0.14, 0.42), 0.17, 0.22, back - 0.04);
  b.use(0x5a5a5a);
  sheet(wall, bow(MIDDLE, 0.56, high + 0.14, 0.23), 0.06);
}

function shops(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;
  const deep = -0.9;
  const up = 3.75;

  const kind = {
    foot: ground,
    top: 2.35,
    over: [2.45, 3.15],
    up,
    stall: 0.6,
    tone: DARK,
    frame: 0x505050,
    tiles: { paint: 0x8c8c8c, joint: 0x626262, size: [0.15, 0.15] },
  } as const;

  turning(wall, glass, [1.05, deep], [2.1, deep], kind, {
    door: true,
    seed: 295,
  });
  turning(wall, glass, [2.1, deep], [2.4, 0], kind, { panes: 1, seed: 297 });
  turning(wall, glass, [2.4, 0], [5.25, 0], kind, {
    sheets: 2,
    panes: 4,
    seed: 299,
  });

  const right = { ...kind, frame: 0x6a6a6a, stall: 0.4 } as const;
  turning(wall, glass, [6.95, 0], [9.65, 0], right, {
    sheets: 2,
    seed: 301,
  });
  turning(wall, glass, [9.65, 0], [9.95, deep], right, { panes: 1, seed: 303 });
  turning(wall, glass, [9.95, deep], [11, deep], right, {
    door: true,
    seed: 305,
  });
  b.use(DARK);

  for (const span of [
    [0, 1.05],
    [5.25, 5.55],
    [6.6, 6.95],
    [11, length],
  ] satisfies Span[])
    patch(wall, span, [-1.8, up], 0);

  for (const [u, way] of [
    [1.05, 1],
    [5.55, 1],
    [6.6, -1],
    [11, -1],
  ])
    wall.face(
      [
        [u, -1.8, deep],
        [u, -1.8, 0],
        [u, up, 0],
        [u, up, deep],
      ],
      [way, 0, 0]
    );

  // The door to upstairs, between the shops.
  patch(wall, [5.55, 6.6], [-1.6, up], deep / 2);
  b.use(0x5a5a5a);
  patch(wall, [5.66, 6.5], [-0.2, 2.1], deep / 2 + 0.02);
  b.use(0x3c3c3c, 0x909090);
  patch(wall, [5.66, 6.5], [2.25, 2.85], deep / 2 + 0.02);

  for (const [l, r] of [
    [1.05, 2.4],
    [5.55, 6.6],
    [9.65, 11],
  ]) {
    const middle = (l + r) / 2;
    b.use(0x707070);
    level(wall, [l, r], 3.3, [deep, 0], -1);
    b.use(0x5e5e5e);
    step(wall, [l, r], ground(middle) + 0.08, [deep, 0]);
    porchLamp(wall, middle, 3.3, deep / 2);
    b.use(DARK);
    patch(wall, [l, r], [3.3, up], 0);
  }

  climbing(wall, [0.1, length + 0.02], {
    stands: [0.68, 3.35, 6.25, 8.9],
    foot: ground,
    tone: WHITE,
  });
  lamps(wall, [0.6, length - 0.6], 3.2, 1, 3);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const [wall] = fronts(b, LINE, 0.05);

  upstairs(wall, glass);
  crown(wall);
  shops(wall, glass);

  return { solid: b.build(), glass: glass.build() };
}

export const cuba295: Civic = {
  id: "cuba-295",
  name: "295 to 299 Cuba Street",
  osm: 254945409,
  site: [1748495.8, 5426705.5, 19.4],
  // The front, and what's under the verandah as far as 303.
  gone: [
    { outline: footway(LINE, 2.8), high: 8.65 },
    { outline: footway([...LINE, END], 2.9), high: 4.2 },
  ],
  create,
};
