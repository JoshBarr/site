import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { shops, verandah } from "./cubaParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { hood, pierced, sashed } from "./lowerCubaParts";
import { around, bar, ends, patch } from "./officeFronts";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The T.G. Macarthy Trust Building, 58 to 60 Cuba Street (1898): two storeys
// of round-headed windows, a pair each side and one in the middle, between
// four pale green pilasters, with a bar under the verandah.
//
// The council's block is behind it, with its roof. The front was measured off
// Ballofstring's photo of October 2018 on Wikimedia Commons, taken square to
// the block. The colours, the carved keystones and the shopfront are off
// Mc Architecture Studio's own photos, after they mended it in 2019.
//
// Guessed: the parapet's colour now, and how the verandah's edge looks. Its
// painted name was gone from most of the parapet by 2018, so it's left off.
// The verandah runs on over the shop next door, which was done up with it.

const WHITE = 0xb8b8b8;
const TRIM = 0x949494;
const GREEN = 0x868686;
const SUNK = 0x767676;
const SASH = 0x4a4a4a;
const TIMBER = 0x5c5c5c;
const TILES = 0x3c3c3c;

const FACE = 0.32;
const GLASS = 0.1;
const LENGTH = 9.48;

/** The verandah goes on to the far side of the shop next door. */
const VERANDAH = 19.1;

const TOP = 11.88;
const foot = (u: number) => -0.25 - 0.05 * u;

const PILASTERS: Span[] = [
  [0, 0.38],
  [3.12, 3.62],
  [5.55, 6.05],
  [8.92, LENGTH],
];

const UPPER = [1.23, 2.25, 4.52, 6.75, 7.78].map((u): Opening => ({
  u: around(u, 0.31),
  y: [8.88, 10.42],
  rise: 0.31,
}));

const LOWER = [1.2, 2.16, 4.54, 6.93, 7.9].map((u): Opening => ({
  u: around(u, 0.3),
  y: [5.66, 7.62],
  rise: 0.3,
}));

/** The narrow piers each side of the lower windows: where, and how wide. */
const PIERS: Span[] = [
  [0.75, 0.13],
  [1.68, 0.16],
  [2.61, 0.13],
  [4.1, 0.13],
  [4.98, 0.13],
  [6.48, 0.13],
  [7.415, 0.16],
  [8.35, 0.13],
];

function upper(front: Elevation, glass: PaneBuilder) {
  const { b } = front;

  for (const hole of UPPER) {
    sashed(front, glass, hole, { v: GLASS, paint: SASH });
    b.use(TRIM);
    hood(front, hole, { wide: 0.17, v: FACE + 0.06, back: FACE, gap: 0.05 });
    front.block(
      [hole.u[0] - 0.06, hole.u[1] + 0.06],
      [8.8, 8.88],
      FACE + 0.1,
      GLASS
    );
  }

  // The string the arches spring from, between the windows.
  b.use(TRIM);

  for (const u of [
    [0.38, 0.72],
    [1.74, 1.76],
    [2.74, 3.12],
    [3.62, 4.01],
    [5.03, 5.55],
    [6.05, 6.24],
    [8.29, 8.92],
  ] satisfies Span[])
    front.block(u, [10.28, 10.38], FACE + 0.05, FACE);
}

function lower(front: Elevation, glass: PaneBuilder) {
  const { b } = front;

  for (const hole of LOWER) {
    const middle = (hole.u[0] + hole.u[1]) / 2;
    sashed(front, glass, hole, { v: GLASS, paint: SASH });
    b.use(TRIM);
    hood(front, hole, { wide: 0.16, v: FACE + 0.08, back: FACE });
    hood(front, hole, { wide: 0.09, v: FACE + 0.14, back: FACE, gap: 0.16 });

    // The keystone leans out, and is widest at its head.
    front.moulding(around(middle, 0.1), [
      [FACE, 7.6],
      [FACE + 0.16, 7.62],
      [FACE + 0.26, 8],
      [FACE, 8],
    ]);
    front.block(around(middle, 0.14), [8, 8.09], FACE + 0.3, FACE);
  }

  for (const [u, half] of PIERS) {
    b.use(TRIM);
    front.block(around(u, half), [5.66, 7.3], FACE + 0.08, FACE, "upright");
    front.moulding(around(u, half + 0.03), [
      [FACE, 7.24],
      [FACE + 0.1, 7.26],
      [FACE + 0.17, 7.36],
      [FACE + 0.17, 7.42],
      [FACE, 7.42],
    ]);
    b.use(SUNK);
    patch(front, around(u, half * 0.45), [5.86, 7.12], FACE + 0.086);
  }

  b.use(TRIM);

  for (const u of [
    [0.5, 2.86],
    [3.85, 5.23],
    [6.23, 8.6],
  ] satisfies Span[])
    front.block(u, [5.52, 5.66], FACE + 0.19, GLASS);
}

/** The green pilasters, a storey at a time, with a sunk panel in the lower. */
function pilasters(front: Elevation) {
  const { b } = front;

  for (const u of PILASTERS) {
    const [l, r] = u;
    b.use(GREEN);
    front.block(u, [5.12, 7.94], FACE + 0.09, FACE, "upright");
    front.block(u, [8.72, TOP - 0.08], FACE + 0.09, FACE, "upright");
    front.moulding(
      [l - 0.04, r + 0.04],
      [
        [FACE, 7.88],
        [FACE + 0.12, 7.9],
        [FACE + 0.2, 8.04],
        [FACE + 0.2, 8.12],
        [FACE + 0.12, 8.14],
        [FACE + 0.12, 8.3],
        [FACE, 8.3],
      ]
    );
    front.block([l - 0.03, r + 0.03], [TOP - 0.1, TOP + 0.03], FACE + 0.17, 0);
    b.use(SUNK);
    patch(front, [l + 0.12, r - 0.12], [5.5, 7.7], FACE + 0.096);
    b.use(GREEN);
    patch(front, [l + 0.16, r - 0.12], [5.5, 7.65], FACE + 0.1);
  }
}

function ledges(front: Elevation) {
  const { b } = front;
  const right: Span = [-0.04, LENGTH + 0.04];
  b.use(TRIM);
  front.block(right, [8.36, 8.72], FACE + 0.13, FACE);
  bar(front, right, [8.27, 8.36], FACE + 0.19, FACE);
  bar(front, right, [8.68, 8.75], FACE + 0.17, FACE);

  // The parapet, plain, between a string and a thin coping.
  patch(front, [0, LENGTH], [11.18, TOP], FACE + 0.02);
  bar(front, [0, LENGTH], [11.12, 11.22], FACE + 0.1, FACE);
  front.block([0, LENGTH], [TOP - 0.08, TOP], FACE + 0.08, 0);

  front.moulding(right, [
    [FACE, 4.92],
    [FACE + 0.1, 4.94],
    [FACE + 0.16, 5.04],
    [FACE + 0.26, 5.08],
    [FACE + 0.26, 5.16],
    [FACE, 5.2],
  ]);

  // A little gable on the ledge at each end.
  for (const u of [0.18, LENGTH - 0.26]) {
    front.block(around(u, 0.29), [5, 5.18], FACE + 0.36, FACE);
    front.shape(
      [
        [u - 0.33, 5.18],
        [u + 0.33, 5.18],
        [u, 5.42],
      ],
      FACE + 0.36,
      FACE
    );
  }
}

function street(front: Elevation, glass: PaneBuilder) {
  const { b } = front;

  shops(
    front,
    glass,
    [
      { span: [0.55, 1.85], seed: 3 },
      { span: [2.05, 2.95], door: [2.05, 2.95], seed: 6 },
      { span: [3.25, 7.45], seed: 11 },
      { span: [7.7, 8.75], door: [7.7, 8.75], seed: 15 },
    ],
    { foot, top: 2.55, v: FACE, tone: TIMBER, frame: TIMBER, riser: 0.5 }
  );

  // Black glazed tiles on the piers and under the windows.
  b.use(TILES);

  for (const u of [
    [0, 0.42],
    [8.95, LENGTH],
  ] satisfies Span[])
    front.block(u, [-1.2, 2.9], FACE + 0.06, FACE, "upright");

  for (const u of [
    [0.42, 1.95],
    [3.15, 7.55],
  ] satisfies Span[])
    patch(front, u, [-1, foot(u[1]) + 0.36], FACE + 0.02);

  // Between the verandah and the ledge, and the shop's old high lights.
  b.use(TRIM);
  patch(front, [0, LENGTH], [2.85, 4.95], FACE);
  b.use(0x464646, 0x161616);

  for (const u of [
    [0.55, 2.95],
    [3.65, 5.5],
    [6.45, 8.8],
  ] satisfies Span[])
    patch(front, u, [4.12, 4.45], FACE + 0.012);

  verandah(front, [-0.02, VERANDAH], {
    out: 3.42,
    edge: [3.2, 3.86],
    soffit: 3.22,
    from: FACE,
    board: 0x9a9a9a,
    under: 0xb0b0b0,
    rods: [0.5, 3.4, 6.2, 8.9, 11.6, 14.4, 17.2].map((u) => [u, 4.85] as const),
    lamps: [1.6, 4.7, 7.8, 11.2, 14.4, 17.4],
  });

  // The bar's lantern, by its door.
  b.use(0x808080, 0xffffff);
  front.block([8.78, 9.08], [2.42, 2.78], FACE + 0.42, FACE + 0.1);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const front = new Elevation(b, [5.4, 11.99], [9.3, 3.35]);

  b.use(WHITE);
  pierced(front, [0, LENGTH], [4.95, TOP], FACE, [...LOWER, ...UPPER], GLASS);
  ends(front, [0, LENGTH], [-1.2, TOP], FACE);
  upper(front, glass);
  lower(front, glass);
  pilasters(front);
  ledges(front);
  street(front, glass);

  return { solid: b.build(), glass: glass.build() };
}

export const macarthyTrust: Civic = {
  id: "macarthy-trust",
  name: "T.G. Macarthy Trust Building",
  osm: 431335280,
  site: [1748781, 5427438.5, 4.2],
  create,
};
