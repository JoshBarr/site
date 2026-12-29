import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { Elevation, type Span } from "./elevation";
import { casement, patch } from "./orientalParts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// Wharenui Apartments, 274 Oriental Parade: a tower of flats of the 1950s,
// ten floors of plain pale concrete over garages, folded into wings so that
// every flat looks at the harbour, with the same steel windows in rows up
// each of its walls.
//
// Where its windows are is off the council's side photos of 2022, a wall at a
// time, and how they're divided off those and a street photo of 2025 on
// Panoramax. Its walls, its roofs and the canopy at its way in are the
// council's blocks.
//
// Guessed: the windows on the two walls that face each other over the way in,
// that every photo has in shade, and the glass doors under the canopy.

const PAINT = 0xb8b8b8;
const SILL = 0xb0b0b0;
const WALL = 0x949494;

/** The heads of its ten rows of windows. */
const HEADS = Array.from({ length: 10 }, (_, i) => 3.87 + 2.78 * i);
const TALL = 1.42;

/** A column of windows: where along its wall, and how it's divided. */
type Column = readonly [l: number, r: number, kind: "wide" | "pair" | "slit"];

/** Its walls, left to right from outside, and the columns up each one. */
const WALLS: readonly {
  from: Place;
  to: Place;
  columns: readonly Column[];
  /** Rows it hasn't got, from the ground up. */
  skip?: number;
}[] = [
  // The long side to the west, and the end of the wing behind it.
  {
    from: [-12.63, -5.18],
    to: [-14.39, 9.09],
    columns: [
      [1.8, 4.2, "wide"],
      [6.65, 7.9, "pair"],
      [9.85, 11, "pair"],
      [12.35, 14.1, "wide"],
    ],
  },
  {
    from: [-18.18, 10.21],
    to: [-16.25, 16.77],
    columns: [
      [0.55, 2.25, "wide"],
      [4.5, 5.65, "pair"],
    ],
  },
  // What looks out over the harbour, from the east round to the west.
  {
    from: [18.08, -3.96],
    to: [15.12, -5.54],
    columns: [[0.35, 2.6, "wide"]],
  },
  {
    from: [15.08, -5.52],
    to: [10.26, -1.04],
    columns: [
      [1.05, 3.55, "wide"],
      [4.3, 6.35, "wide"],
    ],
  },
  {
    from: [10.28, -1.07],
    to: [2.72, -10.0],
    columns: [
      [1.3, 2.1, "slit"],
      [4.05, 5.25, "pair"],
      [7.6, 10.1, "wide"],
    ],
  },
  {
    from: [2.62, -10.06],
    to: [-1.0, -8.09],
    columns: [[1.2, 3.55, "wide"]],
  },
  {
    from: [1.41, 3.42],
    to: [-4.01, 5.09],
    columns: [
      [0.6, 2.6, "wide"],
      [3.2, 5.2, "wide"],
    ],
  },
  {
    from: [-8.2, -5.99],
    to: [-12.61, -5.37],
    columns: [[1.15, 3.55, "wide"]],
  },
  {
    from: [-14.4, 9.1],
    to: [-18.21, 10.25],
    columns: [[0.6, 3.1, "wide"]],
  },
  // The two that face each other over the way in.
  {
    from: [-1.06, -8.12],
    to: [1.34, 3.41],
    columns: [
      [2.2, 3.4, "pair"],
      [5.4, 6.2, "slit"],
      [8.4, 9.6, "pair"],
    ],
  },
  {
    from: [-3.85, 5.06],
    to: [-8.23, -5.97],
    columns: [
      [1.8, 3, "pair"],
      [5.4, 6.2, "slit"],
      [8.2, 9.4, "pair"],
    ],
  },
  // The east end, and the long back to the hill.
  {
    from: [15.61, 6.88],
    to: [18.06, -3.99],
    columns: [
      [0.7, 1.95, "pair"],
      [3.4, 4.65, "pair"],
      [6.15, 7.4, "pair"],
    ],
    skip: 1,
  },
  {
    from: [-16.22, 16.76],
    to: [-7.73, 14.47],
    columns: [
      [4.9, 6.1, "pair"],
      [7.05, 7.7, "slit"],
    ],
    skip: 1,
  },
  {
    from: [-7.73, 14.67],
    to: [11.02, 8.67],
    columns: [
      [0.9, 2.05, "pair"],
      [3.1, 4.3, "pair"],
      [11.9, 12.55, "slit"],
      [15.1, 16.3, "pair"],
      [17, 18.2, "pair"],
    ],
    skip: 1,
  },
  {
    from: [11.06, 8.65],
    to: [15.67, 6.92],
    columns: [[0.45, 1.1, "slit"]],
    skip: 1,
  },
];

/** A steel window: panes let into one pale frame, over a deep sill. */
function steel(
  e: Elevation,
  glass: PaneBuilder,
  [l, r, kind]: Column,
  [low, high]: Span
) {
  const { b } = e;
  const seed = l * 7 + low * 31 + e.length;
  const rim = 0.06;
  b.use(PAINT);
  patch(e, [l, r], [low, high], 0.035);

  const side = kind === "wide" ? 0.52 : (r - l) / 2;

  const lights: readonly Span[] =
    kind === "slit"
      ? [[l, r]]
      : kind === "pair"
        ? [
            [l, l + side],
            [r - side, r],
          ]
        : [
            [l, l + side],
            [l + side, r - side],
            [r - side, r],
          ];

  for (const [i, [p, q]] of lights.entries()) {
    e.glaze(
      glass,
      { u: [p + rim, q - rim], y: [low + rim, high - rim] },
      { v: 0.095, across: 1, seed, lit: 0.45, glow: 0x84 }
    );

    // Only its narrow lights have bars.
    if (kind === "wide" && i === 1) continue;

    b.use(PAINT);

    for (const t of kind === "wide" ? [0.27, 0.5, 0.73] : [0.68]) {
      const y = low + (high - low) * t;
      patch(e, [p, q], [y - 0.022, y + 0.022], 0.105);
    }
  }

  b.use(SILL);
  e.moulding(
    [l - 0.08, r + 0.08],
    [
      [0.01, low - 0.16],
      [0.13, low - 0.12],
      [0.13, low],
      [0.02, low + 0.02],
    ],
    false
  );
}

/** Garage doors along a wall of the ground floor. */
function garages(e: Elevation, doors: readonly Span[], [low, high]: Span) {
  const { b } = e;

  for (const u of doors) {
    b.use(0x646464);
    patch(e, u, [low, high], 0.02);
    b.use(0x565656);

    for (let y = high - 0.45; y > low + 0.2; y -= 0.45)
      patch(e, u, [y - 0.015, y + 0.015], 0.026);

    b.use(PAINT);
    e.surround({ u, y: [low, high] }, 0.08, 0.06);
  }
}

/** The low walls round its foot that have garages, and their doors. */
const GARAGES: readonly (readonly [Place, Place, readonly Span[]])[] = [
  [
    [-14.6, -5],
    [-14, 0.1],
    [
      [0.2, 2.5],
      [2.7, 5],
    ],
  ],
  [
    [-16.4, 0.4],
    [-15.4, 9.4],
    [
      [0.35, 3.2],
      [3.6, 5.95],
      [6.2, 8.6],
    ],
  ],
  [
    [6.9, -6],
    [4, -11.1],
    [
      [0.3, 2.75],
      [3.05, 5.5],
    ],
  ],
  [
    [13.1, -3.6],
    [9.3, -7.6],
    [
      [0.3, 2.6],
      [2.9, 5.2],
    ],
  ],
];

export const wharenuiApartments: Civic = {
  id: "wharenui-apartments",
  name: "Wharenui Apartments",
  osm: 256922697,
  site: [1750445.2, 5427366.7, 5.3],

  create() {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();

    for (const { from, to, columns, skip = 0 } of WALLS) {
      const e = new Elevation(b, from, to);
      b.use(WALL);
      patch(e, [0, e.length], [2.3, 30.5], 0.02);

      for (const column of columns)
        for (const head of HEADS.slice(skip))
          steel(e, glass, column, [head - TALL, head]);

      // The pale cap along the top of its walls.
      b.use(SILL);
      e.moulding(
        [-0.04, e.length + 0.04],
        [
          [0, 30.4],
          [0.06, 30.42],
          [0.06, 30.68],
          [0, 30.7],
        ]
      );
    }

    // The top floor, set back under its own low gable.
    const attic = new Elevation(b, [8.2, 1.17], [-10.1, 7.05]);

    for (const column of [
      [2.3, 3, "slit"],
      [4.4, 6.2, "wide"],
      [9.4, 11.6, "wide"],
      [15, 16.7, "wide"],
    ] satisfies Column[])
      steel(attic, glass, column, [31.35, 32.5]);

    for (const [from, to, doors] of GARAGES)
      garages(new Elevation(b, from, to), doors, [-2.9, 1.45]);

    // The glass doors, under the canopy the council has between the wings.
    casement(
      new Elevation(b, [-3.4, -7.42], [-6.4, -6.52]),
      glass,
      { u: [0.3, 2.8], y: [-1.3, 1.75] },
      {
        paint: PAINT,
        bars: [0.25, 0.5, 0.75],
        rails: [0.76],
        wide: 0.08,
        sill: 0,
        lit: 1,
        glow: 0xa0,
      }
    );

    return { solid: b.build(), glass: glass.build() };
  },
};
