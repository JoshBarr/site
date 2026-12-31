import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { course, sashes, shops, verandah } from "./cubaParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { around, patch } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import { ahead, ledge, stay } from "./taranakiParts";
import { wire } from "./teAroParts";
import type { Civic } from "./types";

// The Automobile Association's old building at 29 to 37 Taranaki Street, of
// 1924: two storeys of flats now, over shops, in cream paint.
//
// The front's off an agent's photos of the police station next door and of the
// shops, of 2026, and Alixun's street photos of 2025. Where each window is was
// read off the council's aerial photos of 2022, and so was the taller block at
// the back.
//
// Guessed: how deep the mouldings are, and what's in the shops.

const CREAM = 0x9c9c9c;
const PALE = 0xa8a8a8;
const INSET = 0x929292;
const KEY = 0x6c6c6c;
const SASH = 0x4c4c4c;
const IRON = 0x6e6e6e;
const EDGE = 0x747474;

const NORTH: Place = [-6.4, -18.2];
const CORNER: Place = [-19.4, 11.1];
const BACK: Place = [-9.7, 17.4];

const FIELD = 0.2;
const PIER = 0.4;

/** The middles of the five wide bays, and of the pilasters between them. */
const BAYS = [8.45, 12.45, 16.45, 20.45, 24.45];
const PILASTERS = [10.45, 14.45, 18.45, 22.45];

const UPPER: Span = [11.15, 13];
const LOWER: Span = [7.2, 9.1];

/** The two narrow windows in the bay at each end, and round the corner. */
const pair = (u: number): Span[] => [
  [u, u + 1],
  [u + 1.8, u + 2.8],
];

const ground = (u: number) => 0.42 + u * 0.018;

/** Two arched windows over two plain ones, set back between the piers. */
function endBay(wall: Elevation, glass: PaneBuilder, u: number) {
  const { b } = wall;

  for (const [l, r] of pair(u)) {
    const [arch, square]: Opening[] = [
      { u: [l, r], y: UPPER, rise: 0.5 },
      { u: [l, r], y: LOWER },
    ];

    sashes(wall, glass, arch, { v: 0.08, paint: SASH, meet: 0.58, across: 2 });
    sashes(wall, glass, square, {
      v: 0.08,
      paint: SASH,
      meet: 0.66,
      across: 2,
    });

    b.use(PALE);
    ledge(wall, [l, r], UPPER[0], { out: FIELD + 0.16, back: FIELD });
    ledge(wall, [l, r], LOWER[0], { out: FIELD + 0.16, back: FIELD });
    wall.block([l - 0.02, r + 0.02], [9.55, 10.75], FIELD + 0.05, FIELD);
    b.use(KEY);
    wall.block(around((l + r) / 2, 0.16), [12.92, 13.2], FIELD + 0.16, FIELD);
    wall.block(around((l + r) / 2, 0.14), [9.05, 9.5], FIELD + 0.12, FIELD);
  }
}

const endHoles = (u: number) =>
  pair(u).flatMap((span): Opening[] => [
    { u: span, y: UPPER, rise: 0.5 },
    { u: span, y: LOWER },
  ]);

/** A wide bay: an arched window and two slits over a row of three lights. */
function wideHoles(u: number): Opening[] {
  return [
    { u: around(u, 0.54), y: UPPER, rise: 0.54 },
    { u: around(u, 0.54), y: LOWER },
    ...[-1, 1].flatMap((side): Opening[] => [
      { u: around(u + side * 1.02, 0.22), y: [UPPER[0], 12.05] },
      { u: around(u + side * 1.02, 0.22), y: [LOWER[0], 9] },
    ]),
  ];
}

function wideBay(wall: Elevation, glass: PaneBuilder, u: number) {
  const { b } = wall;
  const [arch, square, ...slits] = wideHoles(u);

  sashes(wall, glass, arch, { v: 0.08, paint: SASH, meet: 0.55, across: 2 });
  sashes(wall, glass, square, { v: 0.08, paint: SASH, meet: 0.7, across: 2 });

  for (const hole of slits)
    sashes(wall, glass, hole, {
      v: 0.08,
      paint: SASH,
      meet: 0,
      frame: 0.05,
      seed: u,
    });

  const span = around(u, 1.3);
  b.use(PALE);
  ledge(wall, span, UPPER[0], { out: FIELD + 0.18, back: FIELD, tall: 0.22 });
  ledge(wall, span, LOWER[0], { out: FIELD + 0.18, back: FIELD, tall: 0.22 });
  wall.block(around(u, 1.3), [9.95, 10.55], FIELD + 0.05, FIELD);
  wall.block(around(u, 1.3), [6.1, 6.75], FIELD + 0.05, FIELD);
  b.use(KEY);
  wall.block(around(u, 0.13), [12.95, 13.2], FIELD + 0.14, FIELD);
  wall.block(around(u, 0.17), [9, 9.55], FIELD + 0.14, FIELD);
}

/** Two low slopes that meet, in thin moulding: they mark each end's parapet. */
function gable(wall: Elevation, [l, r]: Span) {
  const middle = (l + r) / 2;

  wall.band(
    [
      [l, 14.05],
      [middle, 14.95],
      [r, 14.05],
    ],
    0.09,
    PIER - 0.02,
    PIER - 0.08
  );
  wall.block([l, r], [13.98, 14.07], PIER - 0.02, PIER - 0.08);
}

function front(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;
  const [first, last] = [2.3, 27.55];

  b.use(CREAM);
  wall.skin([0.25, length], [5.6, 13.3], FIELD, [
    ...endHoles(first),
    ...BAYS.flatMap(wideHoles),
    ...endHoles(last),
  ]);

  for (const u of [
    [0.25, 2.1],
    [5.35, 6.4],
    [26.35, 27.35],
    [30.6, length + FIELD],
  ] satisfies Span[])
    wall.block(u, [5.9, 13.3], PIER, FIELD, "upright");

  for (const u of PILASTERS) {
    wall.block(around(u, 0.36), [5.9, 13.3], PIER - 0.04, FIELD, "upright");
    wall.block(around(u, 0.44), [12.85, 13.05], PIER + 0.02, FIELD);
  }

  for (const u of [first, last]) endBay(wall, glass, u);

  for (const u of BAYS) wideBay(wall, glass, u);

  // The parapet, with a panel over each bay and a stub over each pilaster.
  b.use(CREAM);
  patch(wall, [0.25, length + FIELD], [13.55, 15.5], PIER - 0.08);
  b.use(INSET);

  for (const u of BAYS)
    patch(wall, around(u, 1.55), [14.2, 15.25], PIER - 0.07);
  b.use(PALE);

  for (const u of [6.45, ...PILASTERS, 26.45])
    wall.block(around(u, 0.36), [13.95, 15.5], PIER, PIER - 0.08);

  gable(wall, [1, 5.4]);
  gable(wall, [27.4, 31.4]);
}

/** Round the corner: the same bay again, then a plain wall with small windows. */
function side(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;
  const u = 1.75;

  b.use(CREAM);
  wall.skin([0, 6], [5.6, 13.3], FIELD, endHoles(u));

  for (const span of [
    [-FIELD, 1.55],
    [4.75, 6],
  ] satisfies Span[])
    wall.block(span, [5.9, 13.3], PIER, FIELD, "upright");

  patch(wall, [-PIER, 6], [13.55, 15.5], PIER - 0.08);
  wall.block([5.9, 6], [5.6, 16.05], PIER - 0.08, 0, "upright");
  endBay(wall, glass, u);
  b.use(PALE);
  gable(wall, [0.9, 5.4]);

  for (const [low, high] of [
    [7, 8.6],
    [10.2, 11.9],
  ])
    for (const l of [6.95, 7.95]) {
      const hole: Opening = { u: [l, l + 0.62], y: [low, high] };

      sashes(wall, glass, hole, { v: 0.07, paint: SASH, meet: 0.5 });
      b.use(PALE);
      ledge(wall, hole.u, low, { out: 0.16, back: 0 });
    }

  b.use(CREAM);
  wall.skin([0, 6], [0, 5.6], 0.32, [{ u: [0.8, 5], y: [1.7, 3.6] }], 0.05);
  sashes(
    wall,
    glass,
    { u: [0.8, 5], y: [1.7, 3.6] },
    { v: 0.12, paint: SASH, meet: 0, across: 3, lit: 1, glow: 0x70 }
  );
}

/** The mouldings that go round the corner with the front. */
function ledges(b: ModelBuilder, line: readonly Place[]) {
  b.use(PALE);

  for (const outline of [
    [
      [0, 5.5],
      [0.34, 5.5],
      [0.5, 5.7],
      [0.5, 5.82],
      [FIELD, 5.92],
    ],
    [
      [FIELD, 13.12],
      [0.46, 13.2],
      [0.62, 13.42],
      [0.62, 13.52],
      [FIELD, 13.6],
    ],
    [
      [PIER - 0.08, 15.45],
      [PIER + 0.1, 15.58],
      [PIER + 0.14, 15.74],
      [PIER - 0.06, 15.8],
    ],
    [
      [PIER - 0.06, 15.78],
      [PIER - 0.06, 16.1],
      [PIER + 0.02, 16.1],
      [PIER + 0.02, 16.2],
      [-0.35, 16.2],
      [-0.35, 16.05],
    ],
  ] satisfies Span[][])
    course(b, line, outline);
}

function street(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;

  shops(
    wall,
    glass,
    [
      { span: [1.4, 5.3], door: [1.6, 2.6], over: 3, seed: 3 },
      { span: [6.5, 10.1], door: [9, 10], seed: 5 },
      { span: [10.9, 14.1], door: [11, 12], seed: 9 },
      { span: [15.4, 17.5], door: [15.6, 17.3], seed: 11 },
      { span: [18.9, 22.1], door: [20.9, 21.9], seed: 14 },
      { span: [22.9, 26.1], door: [23, 24], seed: 17 },
      { span: [27.4, 31.2], door: [28.6, 29.7], seed: 21 },
    ],
    { foot: ground, top: 3.5, v: 0.32, tone: 0x8c8c8c, frame: 0x4a4a4a }
  );
  b.use(CREAM);
  patch(wall, [0.25, length + 0.32], [3.85, 5.5], 0.32);

  // The way in to the flats, between two piers.
  b.use(PALE);

  for (const u of [14.75, 18.2])
    wall.block(around(u, 0.5), [0.3, 3.5], 0.5, 0.3);
  wall.block([14.25, 18.7], [3.05, 3.5], 0.5, 0.3);
  b.use(KEY);
  wall.letters("Apartments", [16.5, 3.17, 0.5], 0.24, {
    flat: true,
    depth: 0.02,
  });

  verandah(wall, [0.6, length + 0.3], {
    out: 3.15,
    edge: [3.85, 4.4],
    soffit: 3.9,
    from: 0.3,
    board: EDGE,
    under: 0x7a7a7a,
    lamps: [3.4, 8.4, 13, 20.4, 25, 29.4],
  });
  b.use(IRON);

  for (const u of [0.95, 5.9, ...PILASTERS, 26.8, 31.3])
    stay(wall, u, [5.75, 4.35], [0.42, 3]);
}

/** The block behind stands over it, with three floors of plain windows. */
function behind(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;

  for (const u of [
    [1.25, 2.85],
    [3.95, 5.85],
    [6.95, 8.9],
    [10.05, 11.95],
    [13.05, 14.65],
  ] satisfies Span[])
    for (const y of [
      [7.5, 9.95],
      [11.95, 13.45],
      [14.05, 15.9],
    ] satisfies Span[]) {
      wall.glaze(glass, { u, y }, { v: 0.07, across: 2, lit: 0.4 });
      b.use(PALE);
      ledge(wall, u, y[0], { out: 0.14, back: 0, past: 0.05 });
      wall.surround({ u, y }, 0.06, 0.11);
    }
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const main = new Elevation(b, NORTH, CORNER);
  const corner = new Elevation(b, CORNER, BACK);

  front(main, glass);
  street(main, glass);
  side(corner, glass);
  behind(new Elevation(b, [20.06, 3.76], [7.58, -5.61]), glass);
  ledges(b, [main.place(0.25, 0), CORNER, corner.place(6, 0)]);

  // An old vent stands behind the parapet, with a cap like a pyramid.
  b.use(CREAM);
  main.block(around(3.3, 0.7), [15.9, 16.75], -0.7, -2);
  b.use(PALE);
  b.loft(
    [
      [0.8, 16.75],
      [0.12, 17.25],
    ].map(([half, y]) =>
      [
        [-half, -half],
        [half, -half],
        [half, half],
        [-half, half],
      ].map(([u, v]) => main.at([3.3 + u, y, v - 1.35]))
    )
  );
  b.use(IRON);
  wire(b, main.at([3.3, 17.2, -1.35]), main.at([3.3, 17.7, -1.35]), 0.03);

  return { solid: b.build(), glass: glass.build() };
}

export const automobileAssociation: Civic = {
  id: "automobile-association",
  name: "New Zealand Automobile Association Building",
  osm: 914034530,
  site: [1749003.5, 5427311.6, 2],
  // The council's verandah's a slab, and too high.
  gone: [{ outline: ahead(NORTH, CORNER, [0.3, 32.6], 4), high: 5.65 }],
  create,
};
