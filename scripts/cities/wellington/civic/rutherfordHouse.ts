import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, type Span } from "./elevation";
import { widthOf } from "./letters";
import { rod } from "./majesticCentre";
import { flat, type Place } from "./plan";
import { around } from "./reserveBank";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// Rutherford House, Victoria University's tower by the railway station. It was
// being strengthened when the council surveyed the city, so their block of the
// tower is its scaffold and white wrapping: that's left out, and here's the
// tower as it has stood since. Its floors and bays are measured where the
// council's pictures show it through the scaffold, and the rest is off photos
// on Wikimedia Commons: Wainuio's of 2025, and Panamitsu's of March 2026 for
// the green cap, its sign and the bus station's glass. The low glass building's blades and sign are off
// Alixun's of the street on Panoramax (2025).
//
// Guessed: that the cap is in two pieces on the two sides I found no photo of
// close to, how far each part stands out, and which windows are lit.

const PAINT = 0x9c9c9c;
const WHITE = 0xc0c0c0;
const SIGN = 0xd8d8d8;
const PIER = 0x828282;
const GREEN = 0x4e4e4e;
const SEAM = 0x434343;
const GREY = 0x646464;
const BLADE = 0xa8a8a8;
const ROOF = 0x5a5a5a;

const FOOT = 4.5;
const FLOORS = 12;
const HEAD = 45.4;
const PITCH = 3.35;
const TALL = 1.75;
const CAP: Span = [44.9, 49.9];
const PIERS = 48.2;

/** Its corners, each side left to right as it's seen from outside. */
const TOWER: Place[] = [
  [22.1, -10.2],
  [2.7, -25.6],
  [-18.1, 0.8],
  [1.4, 16],
];

/** Half a pier's width. */
const HALF = 0.45;

/**
 * The university's arms: a shield with its top cut off by a band, and the
 * hills and the sea in it. `size` is how tall.
 */
function arms(e: Elevation, [u, y, v]: Vec, size: number, dark: number) {
  const at = (points: Span[]) =>
    points.map(([x, h]): Span => [u + x * size, y + h * size]);

  e.b.use(SIGN, 0x6a6a6a);
  e.shape(
    at([
      [-0.46, 0.36],
      [-0.3, 0.14],
      [0, 0],
      [0.3, 0.14],
      [0.46, 0.36],
      [0.46, 1],
      [-0.46, 1],
    ]),
    v + 0.12,
    v
  );

  e.b.use(dark);
  const flush = v + 0.135;

  const mark = (points: Span[]) =>
    e.face(
      at(points).map(([x, h]) => [x, h, flush]),
      [0, 0, 1]
    );

  mark([
    [-0.36, 0.84],
    [0.36, 0.84],
    [0.36, 0.92],
    [-0.36, 0.92],
  ]);

  for (const [row, n] of [
    [0.38, 3],
    [0.5, 2],
    [0.62, 1],
  ])
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * 0.22;

      mark([
        [x - 0.1, row],
        [x + 0.1, row],
        [x, row + 0.1],
      ]);
    }

  mark([
    [-0.3, 0.32],
    [-0.15, 0.24],
    [0.15, 0.24],
    [0.3, 0.32],
    [0, 0.28],
  ]);
}

const WORDS: readonly (readonly [words: string, up: number, weight: number])[] =
  [
    ["VICTORIA UNIVERSITY OF", 0.78, 0.16],
    ["WELLINGTON", 0.32, 0.22],
    ["TE HERENGA WAKA", 0, 0.16],
  ];

/** The university's name in three lines of one width, from `u` rightwards. */
function name(e: Elevation, [u, y, v]: Vec, wide: number, tall: number) {
  e.b.use(SIGN, 0x6a6a6a);

  for (const [words, up, weight] of WORDS)
    e.letters(words, [u + wide / 2, y + up * tall, v], wide / widthOf(words), {
      weight,
      flat: true,
    });
}

/** One piece of the green cap, its sheet metal ribbed upright. */
function cap(e: Elevation, [l, r]: Span) {
  e.b.use(GREEN);
  e.block([l, r], CAP, 1.15, -0.7);
  e.b.use(SEAM);
  e.row([l + 0.1, r - 0.1], CAP, 1.17, 0.55, 0.06);
  e.b.use(GREEN);
  e.face(
    [
      [l, CAP[0], -0.7],
      [r, CAP[0], -0.7],
      [r, CAP[1], -0.7],
      [l, CAP[1], -0.7],
    ],
    [0, 0, -1]
  );
}

function side(glass: PaneBuilder, e: Elevation, bays: number, seed: number) {
  const step = (e.length - 2 * HALF) / bays;
  const pier = (i: number) => HALF + i * step;

  for (let i = 0; i < bays; i++) {
    const open: Span = [pier(i) + HALF, pier(i + 1) - HALF];

    for (let k = 0; k < FLOORS; k++) {
      const head = HEAD - PITCH * k;

      e.b.use(WHITE);

      // Its ends are up against the piers.
      e.moulding(
        open,
        [
          [0, head - PITCH],
          [0.36, head - PITCH],
          [0.36, head - TALL],
          [0, head - TALL],
        ],
        false
      );

      e.glaze(
        glass,
        { u: open, y: [head - TALL, head] },
        { v: 0.06, across: 8, seed: seed + i * 13 + k, lit: 0.3 }
      );
    }
  }

  e.b.use(PIER);

  for (let i = 0; i <= bays; i++) {
    const [l, r] = [pier(i) - HALF, pier(i) + HALF];

    // The corners' come out to meet each other.
    e.block(
      [i === 0 ? -0.6 : l, i === bays ? r + 0.6 : r],
      [FOOT, PIERS],
      0.6,
      -0.3
    );
  }

  const gap = pier(2);
  cap(e, [2 * HALF + 0.05, gap - HALF - 0.05]);
  cap(e, [gap + HALF + 0.05, e.length - 2 * HALF - 0.05]);
}

function tower(b: ModelBuilder, glass: PaneBuilder) {
  TOWER.forEach((p, i) =>
    side(glass, new Elevation(b, p, TOWER[(i + 1) % 4]), 3 + (i % 2), i * 101)
  );

  b.use(ROOF);
  flat(b, TOWER, 48.72);
  around(b, TOWER, [
    [0.02, HEAD],
    [0.02, 48.72],
  ]);

  const north = new Elevation(b, TOWER[0], TOWER[1]);
  arms(north, [4.1, 45.9, 1.16], 3.3, GREEN);
  name(north, [6.1, 46.1, 1.16], 9.4, 3.1);
}

/** The low glass building in front: its white blades, and the name on it. */
function front(b: ModelBuilder) {
  const south = new Elevation(b, [-42.9, 5.3], [-18.1, 42.7]);
  const west = new Elevation(b, [-28.7, -4.2], [-42.8, 5.2]);
  b.use(BLADE);

  for (const y of [7.35, 6.55, 5.75, 5.05, 3.95])
    for (const [e, r] of [
      [south, south.length],
      [west, 6.2],
    ] as const)
      e.block([0, r], [y, y + 0.09], 0.5, 0.32);

  for (const [e, r] of [
    [south, south.length],
    [west, west.length],
  ] as const) {
    b.use(PAINT);
    e.block([-0.1, r + 0.1], [7.7, 8.05], 0.6);
    e.block([-0.1, r + 0.1], [3.1, 3.4], 0.6);
    b.use(GREY);

    for (let u = 0.1; u < r; u += 2.95)
      e.block([u, u + 0.08], [3.4, 7.7], 0.32, 0.04, "upright");
  }

  b.use(PAINT);

  for (let u = 5.8; u < south.length; u += 8.75) {
    const [x, z] = south.place(u, 0.42);
    b.cylinder([x, -1.6, z], [x, 3.1, z], 0.13);
  }

  b.use(GREEN);
  west.block([6.4, west.length - 0.05], [3.4, 7.7], 0.45);
  arms(west, [8, 3.9, 0.46], 3.2, GREEN);
  name(west, [9.7, 4.2, 0.46], 6.7, 2.6);

  // The dark metal box beside it, round one big window.
  const box = new Elevation(b, [-21.1, -12.7], [-25.8, -7]);
  b.use(GREY);

  for (const u of [
    [0, 0.6],
    [box.length - 0.6, box.length],
  ] as const)
    box.block(u, [4.3, 8.75], 0.4);

  box.block([0.6, box.length - 0.6], [8.05, 8.75], 0.4);
}

/** The newer glass building on Featherston Street: its edge and its legs. */
function wing(b: ModelBuilder) {
  const e = new Elevation(b, [13.1, 33.1], [39, -14.2]);
  b.use(WHITE);

  for (const u of [2.95, 11.95, 20.95, 29.95, 38.85, 45.9]) {
    const [x, z] = e.place(u, 0.45);
    b.cylinder([x, -1.6, z], [x, 4.8, z], 0.32);
  }

  b.use(PAINT);
  new Elevation(b, [13.5, 32.5], [28.1, 5.85]).block(
    [0, 30.4],
    [20.5, 20.95],
    0.12
  );
}

/**
 * The bus station's side of the low building: a white grid over the glass, a
 * metal eave that leans out, and a glass verandah under it on dark brackets.
 */
function buses(b: ModelBuilder) {
  const e = new Elevation(b, [48.65, -32.95], [17.7, -35.35]);
  const [left, right] = [0.1, e.length - 0.1];
  b.use(WHITE);

  e.moulding(
    [left - 0.5, right + 0.5],
    [
      [0.04, 6.75],
      [0.75, 7.75],
      [0.75, 7.85],
      [0.04, 7.95],
    ]
  );

  b.use(WHITE);

  e.row([left, right], [3.4, 6.8], 0.13, (right - left) / 12, 0.1);

  for (const y of [3.4, 4.25, 5.1, 5.95])
    e.face(
      [
        [left, y, 0.12],
        [right, y, 0.12],
        [right, y + 0.08, 0.12],
        [left, y + 0.08, 0.12],
      ],
      [0, 0, 1]
    );

  b.use(BLADE);
  e.block([left, right], [3.02, 3.08], 2.3, 0.05);
  b.use(GREY);
  e.block([left, right], [2.9, 3.02], 2.36, 2.26);

  for (let i = 0; i < 12; i++) {
    const u = left + 1.3 + ((right - left - 1.3) * i) / 12;
    rod(b, e.at([u, 2.35, 0.05]), e.at([u, 2.95, 2.2]), 0.05);
  }
}

function build() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  tower(b, glass);
  front(b);
  wing(b);
  buses(b);

  return { solid: b.build(), glass: glass.build() };
}

export const rutherfordHouse: Civic = {
  id: "rutherfordHouse",
  name: "Rutherford House",
  osm: 1159101734,
  site: [1748999.7, 5428769.6, 3],
  gone: [
    {
      outline: [
        [2.2, -28.6],
        [24.9, -10.8],
        [1.4, 18.8],
        [-21.1, 0.9],
      ],
      high: 52.45,
    },
  ],
  create: build,
};
