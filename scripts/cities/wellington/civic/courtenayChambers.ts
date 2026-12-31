import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { applied, awning, clearOf, returned, SUNK } from "./courtenayParts";
import { sashes, shops, turned } from "./cubaParts";
import type { Elevation, Opening, Span } from "./elevation";
import { around, bar, patch, post } from "./officeFronts";
import { PaneBuilder } from "./shapes";
import { plainly } from "./teAroParts";
import type { Civic } from "./types";

// Courtenay Chambers (L. E. Williams, 1927): a narrow front of seven floors,
// with four tall round columns up five of them, an attic of five windows and
// a big cornice. Its long sides are plain, with fins and steel windows.
//
// It's off Alixun's street photos (Panoramax, 2025) and the council's
// textured survey of 2022, which its heights and all its sides' windows are
// from. The council's block is behind it, and its canopy's.
//
// Guessed: the street floor, behind trees and the canopy in every photo.

const WALL = 0x767676;
const WHITE = 0xa8a8a8;
const PALE = 0x929292;
const SPANDREL = 0x5e5e5e;
const FRAME = 0x424242;
const DARK = 0x505050;

const WIDE = 10.02;
const BAYS = [1.2, 3, 4.83, 6.68, 8.52];
const COLUMNS = [2.08, 3.9, 5.75, 7.6];
const HALF = 0.6;

const FLOORS: readonly Span[] = [
  [8.05, 10.45],
  [11.85, 13.95],
  [15.05, 17.25],
  [18.3, 19.62],
];

function shaft(front: Elevation, glass: PaneBuilder) {
  const { b } = front;
  const recess: Span = [7.72, 19.62];
  b.use(WALL);
  front.skin(
    [0, WIDE],
    [6.4, 20.2],
    0,
    BAYS.map((u): Opening => ({ u: around(u, HALF), y: recess })),
    -0.24
  );

  BAYS.forEach((u, bay) => {
    const span = around(u, HALF);

    FLOORS.forEach((y, floor) =>
      sashes(
        front,
        glass,
        { u: span, y },
        {
          v: SUNK,
          paint: FRAME,
          meet: 0.72,
          across: 2,
          lit: 0.35,
          seed: floor * 7 + bay,
        }
      )
    );

    // Panels between the floors, each with a pale sill over it.
    for (const [low, high] of [
      [7.72, 8.05],
      [10.45, 11.85],
      [13.95, 15.05],
      [17.25, 18.3],
    ]) {
      b.use(SPANDREL);
      patch(front, span, [low, high], -0.1);

      if (high - low < 0.5) continue;

      b.use(DARK);
      patch(
        front,
        [span[0] + 0.14, span[1] - 0.14],
        [low + 0.16, high - 0.46],
        -0.094
      );
      b.use(WHITE);
      front.block(span, [high - 0.26, high], -0.02, SUNK);
    }
  });

  for (const u of COLUMNS) {
    b.use(WHITE);
    front.block(around(u, 0.33), [7.6, 7.78], 0.33);
    turned(
      front,
      [u, 0],
      [
        [7.78, 0.33],
        [7.95, 0.32],
        [8.02, 0.27],
      ]
    );
    post(
      front,
      [u, 0],
      [8.02, 19.32],
      0.265,
      [-1, -0.75, -0.35, 0, 0.35, 0.75, 1]
    );
    front.block(around(u, 0.29), [19.32, 19.42], 0.3);
    front.block(around(u, 0.33), [19.42, 19.64], 0.34);
    b.use(DARK);
    front.disc(u, 19.95, 0.27, 0.12, { sides: 12, back: 0 });
    b.use(PALE);
    front.disc(u, 19.95, 0.14, 0.135, { sides: 8 });
  }

  // The ledge the columns stand on, and the windows under it.
  b.use(WHITE);
  front.moulding(
    [-0.04, WIDE],
    [
      [0, 6.5],
      [0.1, 6.54],
      [0.14, 6.72],
      [0.36, 6.78],
      [0.36, 7.6],
      [0, 7.62],
    ]
  );
  b.use(DARK);
  bar(front, [0, WIDE], [6.56, 6.68], 0.15, 0.1);
}

function attic(front: Elevation, glass: PaneBuilder) {
  const { b } = front;
  b.use(PALE);
  front.moulding(
    [-0.05, WIDE],
    [
      [0, 20.18],
      [0.08, 20.2],
      [0.1, 20.5],
      [0.16, 20.54],
      [0.2, 20.78],
      [0.36, 20.86],
      [0.36, 20.98],
      [0, 21.04],
    ]
  );

  const holes = BAYS.map((u): Opening => ({
    u: around(u, 0.58),
    y: [21.35, 22.85],
  }));

  b.use(WALL);
  front.skin([0, WIDE], [21, 24.95], 0, holes, -0.24);

  holes.forEach((hole, i) => {
    plainly(front, glass, hole, {
      v: SUNK,
      paint: FRAME,
      meet: 0.66,
      across: 2,
      lit: 0.35,
    });
    b.use(WHITE);
    front.block([hole.u[0] - 0.05, hole.u[1] + 0.05], [21.22, 21.35], 0.1);

    if (!i) return;

    b.use(PALE);
    front.block(
      around((BAYS[i - 1] + BAYS[i]) / 2, 0.22),
      [21.1, 22.95],
      0.06,
      0,
      "upright"
    );
  });

  b.use(WHITE);
  front.row([0.02, WIDE - 0.02], [23.12, 23.32], 0.3, 0.27, 0.15, 0);
  b.use(PALE);
  front.block([0, WIDE], [22.95, 23.12], 0.1);
  front.moulding(
    [-0.3, WIDE + 0.15],
    [
      [0, 23.3],
      [0.32, 23.32],
      [0.42, 23.46],
      [0.62, 23.52],
      [0.66, 23.72],
      [0.72, 23.82],
      [-0.02, 23.92],
    ]
  );
  front.block([-0.03, WIDE + 0.02], [24.84, 24.99], 0.08, -0.3);
}

function street(front: Elevation, glass: PaneBuilder) {
  const { b } = front;

  const holes = BAYS.map((u): Opening => ({
    u: around(u, 0.58),
    y: [4.78, 6.12],
  }));

  b.use(WALL);
  front.skin([0, WIDE], [2.55, 6.45], 0, holes, -0.24);

  for (const hole of holes)
    plainly(front, glass, hole, {
      v: SUNK,
      paint: FRAME,
      meet: 0,
      across: 2,
      lit: 0.6,
    });

  shops(
    front,
    glass,
    [
      { span: [0.5, 4.2], door: [2.9, 4.1], over: 3, seed: 6 },
      { span: [4.7, 6], door: [4.8, 5.9], seed: 8 },
      { span: [6.5, 9.5], door: [6.6, 7.7], over: 3, seed: 11 },
    ],
    {
      foot: () => -0.25,
      top: 1.95,
      tone: DARK,
      frame: FRAME,
      riser: 0.35,
      transom: 0.45,
      back: SUNK - 0.05,
    }
  );
  awning(front, [0, 10.3], {
    slab: [2.2, 2.62],
    out: 3.45,
    tone: 0x585858,
    lamps: [2, 5, 8],
  });
}

function sides(b: ModelBuilder, glass: PaneBuilder) {
  const steel = { paint: FRAME, sill: PALE, across: 2, rails: [0.36, 0.68] };

  // West: two wide columns of windows by the street and one past the lift,
  // with fins between them.
  const west = clearOf(b, [0.41, -13.75], [-8, 5.35], 0.04);
  const off = 1.64;

  for (const y of [
    [22, 24.12],
    [18.65, 20.75],
    [15.32, 17.4],
    [11.97, 14.02],
  ] satisfies Span[]) {
    for (const u of [
      [1.0, 3.08],
      [4.98, 7.08],
      [14.12, 16.18],
    ] satisfies Span[])
      applied(west, glass, { u, y }, { ...steel, seed: y[0] + u[0] });

    for (const u of [17.75, 18.85, 19.9])
      applied(
        west,
        glass,
        { u: around(u, 0.19), y: [y[0] + 0.55, y[0] + 1.6] },
        { paint: FRAME, sill: PALE, seed: y[0] }
      );
    applied(
      west,
      glass,
      { u: around(10.02 + off, 0.53), y: [y[0] + 0.35, y[0] + 1.05] },
      { paint: FRAME, sill: PALE, seed: y[0] + 5 }
    );
  }

  for (const [u, y] of [
    [
      [1, 3.08],
      [9.55, 10.72],
    ],
    [
      [4.98, 7.08],
      [9.55, 10.72],
    ],
    [
      [14.12, 16.18],
      [8.68, 10.72],
    ],
    [
      [18.25, 19.7],
      [8.68, 10.72],
    ],
    [
      [11.1, 12.2],
      [25.6, 26.25],
    ],
  ] satisfies [Span, Span][])
    applied(west, glass, { u, y }, { ...steel, seed: u[0] });

  b.use(PALE);

  for (const u of [4, 8.5, 13.25, 17.35]) {
    west.block(around(u, 0.24), [7.4, 24.1], 0.2, 0, "upright");
    west.moulding(around(u, 0.24), [
      [0.2, 24.1],
      [0.14, 24.26],
      [0, 24.34],
    ]);
  }

  // East: five columns of square ones, over the roofs next door.
  const east = clearOf(b, [1.35, 9.6], [9.93, -9.75], 0.02);

  for (const [k, u] of (
    [
      [1.05, 3.05],
      [4.87, 6.9],
      [9.3, 11.35],
      [13.92, 15.97],
      [17.95, 19.75],
    ] satisfies Span[]
  ).entries())
    for (const y of [
      [21.35, 23.32],
      [18, 19.95],
      [14.67, 16.62],
      [11.42, 13.35],
      [8.1, 10],
    ] satisfies Span[])
      if (y[0] > 9 || !k)
        applied(east, glass, { u, y }, { ...steel, seed: y[0] + k });

  // The back: pairs of small ones by the stair, and four wide columns.
  const south = clearOf(b, [-8, 5.4], [1.38, 9.62], 0.02);

  for (const y of [
    [21.65, 24],
    [18.3, 20.6],
    [15, 17.25],
    [11.65, 13.9],
  ] satisfies Span[]) {
    for (const u of [
      [2.6, 4.05],
      [4.42, 5.92],
      [6.28, 7.75],
      [8.18, 9.62],
    ] satisfies Span[])
      applied(south, glass, { u, y }, { ...steel, seed: y[0] + u[0] });

    for (const low of [y[0] + 0.2, y[0] + 1.6])
      applied(
        south,
        glass,
        { u: [1.3, 2], y: [low, low + 0.75] },
        { paint: FRAME, seed: y[0] }
      );
  }
}

export const courtenayChambers: Civic = {
  id: "courtenay-chambers",
  name: "Courtenay Chambers",
  osm: 293943245,
  site: [1749256.6, 5427054.9, 4],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    const front = clearOf(b, [9.74, -9.5], [0.6, -13.61]);
    shaft(front, glass);
    attic(front, glass);
    street(front, glass);
    sides(b, glass);
    b.use(WALL);
    returned(front, [-0.7, 24.95]);

    return { solid: b.build(), glass: glass.build() };
  },
};
