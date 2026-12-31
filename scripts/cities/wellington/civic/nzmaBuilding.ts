import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { course } from "./cubaParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { around, bar, patch, sheet } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder, straight } from "./shapes";
import { both, windows } from "./terraceParts";
import type { Civic } from "./types";

// The New Zealand Medical Association's old building at 26 The Terrace, by B F
// Kelly, 1938: a grey front of three floors with five pale piers, bronze
// plates between its steel windows and its name cut over them. Since about
// 2014 it's carried two floors of glass in a white frame, and one more set
// back behind a terrace. They're fronts on the council's block.
//
// The front is off a photo taken square on for Bayleys' lease of the top floor
// (2025), and its parts and both sides off older ones on realestate.co.nz.
// Heights and the south side's windows are off the council's photos of 2022.
//
// Guessed: the north side's lower windows, behind a tree, are left out. The
// café's name is too.

const GREY = 0x7c7c7c;
const EDGE = 0x868686;
const LINE = 0x5c5c5c;
const PALE = 0xc0c0c0;
const WHITE = 0xb8b8b8;
const BRONZE = 0x4c4c4c;
const CAPITAL = 0x4e4e4e;
const STEEL = 0x3c3c3c;
const CLADDING = 0x707070;
const SEAM = 0x606060;
const BAND = 0x565656;

const CORNERS: Place[] = [
  [11.42, 7.84],
  [12.92, -1.7],
];

/** The old front's face, out from the block's, and what's set back in it. */
const [FACE, DEEP] = [0.32, 0.06];

const PIERS = [1.64, 3.2, 4.79, 6.35, 7.94];

/** Upstairs, from the foot of the lower plates to the head of the windows. */
const [FOOT, HEAD] = [3.2, 10.18];

/** A square panel cut with a winged staff. */
function staff(e: Elevation, u: number) {
  const { b } = e;
  b.use(LINE);
  patch(e, around(u, 0.33), [10.5, 11.35], FACE + 0.01);
  b.use(GREY);
  patch(e, around(u, 0.3), [10.53, 11.32], FACE + 0.015);
  b.use(LINE);
  patch(e, around(u, 0.028), [10.6, 11.22], FACE + 0.025);

  for (const side of both)
    sheet(
      e,
      [
        [u, 11.04],
        [u + side * 0.24, 11.16],
        [u + side * 0.18, 11],
        [u, 10.94],
      ],
      FACE + 0.02
    );

  for (const y of [10.72, 10.84])
    patch(e, around(u, 0.07), [y, y + 0.04], FACE + 0.02);
}

/** The old front over the pavement. */
function old(e: Elevation, glass: PaneBuilder) {
  const { b } = e;
  b.use(GREY);
  e.skin(
    [0, e.length],
    [3.1, 12.25],
    FACE,
    [{ u: [1.43, 8.15], y: [FOOT, HEAD] }],
    DEEP
  );

  for (let i = 1; i < PIERS.length; i++) {
    const u: Span = [PIERS[i - 1] + 0.21, PIERS[i] - 0.21];

    windows(
      e,
      glass,
      [
        { u, y: [7.65, HEAD] },
        { u, y: [4.26, 6.17] },
      ],
      { v: 0.13, across: 3, rows: 5, lit: 0.8 }
    );
    b.use(BRONZE);

    for (const y of [
      [6.32, 7.5],
      [FOOT, 4.1],
    ] satisfies Span[]) {
      patch(e, u, y, 0.14);
      b.use(STEEL);

      for (const t of [0.24, 0.76])
        patch(e, around(u[0] + (u[1] - u[0]) * t, 0.012), y, 0.145);

      b.use(BRONZE);
    }

    b.use(EDGE);

    for (const y of [7.5, 6.17, 4.1]) bar(e, u, [y, y + 0.15], 0.24, DEEP);
  }

  for (const u of PIERS) {
    b.use(PALE);
    e.block(around(u, 0.21), [FOOT, 9.6], FACE - 0.02, DEEP, "upright");
    b.use(CAPITAL);
    e.block(around(u, 0.23), [9.55, HEAD], FACE + 0.05, DEEP);
    patch(e, around(u, 0.16), [9.66, 9.74], FACE + 0.06);
    patch(e, around(u, 0.16), [9.95, 10.05], FACE + 0.06);
  }

  // Its name in a sunk panel, a staff each side.
  b.use(LINE);

  for (const y of [10.5, 11.32])
    patch(e, [1.39, 8.18], [y, y + 0.03], FACE + 0.01);

  for (const u of [1.39, 8.15])
    patch(e, [u, u + 0.03], [10.5, 11.35], FACE + 0.01);

  b.use(0x464646);
  e.letters("THE NZ MEDICAL ASSOCIATION", [4.79, 10.76, FACE + 0.01], 0.33, {
    flat: true,
    depth: 0.02,
    weight: 0.13,
    font: "slab",
  });
  staff(e, 0.86);
  staff(e, 8.74);
}

/** The ledge over the pavement, and the shop set back behind two posts. */
function ground(e: Elevation, glass: PaneBuilder) {
  const { b } = e;
  b.use(EDGE);
  e.moulding(
    [-0.14, e.length + 0.14],
    [
      [0, 2.8],
      [FACE + 0.06, 2.85],
      [FACE + 0.1, 2.98],
      [FACE + 0.2, 3.02],
      [FACE + 0.22, 3.14],
      [FACE, 3.2],
    ]
  );
  b.use(GREY);

  const mouth: Opening = { u: [0.55, 9.05], y: [-2.2, 2.62] };
  e.skin([0, e.length], [-2.2, 2.85], FACE, [mouth], DEEP);
  b.use(0x808080);
  patch(e, [0.55, 9.05], [2.5, 2.62], FACE - 0.04);

  for (const u of [3.2, 6.3])
    e.block(around(u, 0.27), [-2.2, 2.55], FACE - 0.02, DEEP, "upright");

  windows(
    e,
    glass,
    (
      [
        [0.95, 2.93],
        [3.47, 6.03],
        [6.57, 8.6],
      ] satisfies Span[]
    ).map((u) => ({ u, y: [-1.3, 2.5] })),
    { v: 0.14, across: 3, lit: 1, glow: 0x90, behind: 0x40 }
  );
  b.use(STEEL);
  patch(e, [0.55, 9.05], [-2.2, 2.5], 0.07);
  patch(e, [0.95, 8.6], [1.72, 1.82], 0.16);
}

/** Two floors of glass in a white frame. */
function above(e: Elevation, glass: PaneBuilder) {
  const { b } = e;
  const [l, r] = [0.55, 8.4];
  const [foot, top] = [12.3, 18.75];
  const face = 0.12;

  b.use(WHITE);
  e.skin(
    [0, e.length],
    [12.2, 20.15],
    face,
    [{ u: [l, r], y: [foot, top] }],
    0.02
  );
  bar(e, [-0.03, e.length + 0.03], [20.1, 20.25], face + 0.06, -0.2);

  const rows: Span[] = [
    [foot, 13.4],
    [13.4, 14.25],
    [14.25, 15.45],
    [15.45, 17.5],
    [17.5, top],
  ];

  const across = [l, 1.36, 2.88, 4.42, 5.95, 7.5, r];

  rows.forEach((y, i) => {
    if (i === 2) {
      b.use(BAND);
      patch(e, [l, r], y, 0.05);

      return;
    }

    for (const [p, q] of [
      [0, 2],
      [2, 4],
      [4, 6],
    ])
      e.glaze(
        glass,
        { u: [across[p], across[q]], y },
        {
          v: 0.08,
          across: 1,
          seed: (i > 2 ? 40 : 7) + p,
          lit: 0.65,
          glow: 0x90,
        }
      );
  });

  b.use(PALE);

  for (const u of across.slice(1, -1))
    e.block(around(u, 0.045), [foot, top], 0.15, 0.05, "upright");

  b.use(STEEL);

  for (const [, y] of rows.slice(0, -1))
    patch(e, [l, r], around(y, 0.035), 0.09);
}

/** The top floor: seamed metal over sliding doors onto the terrace. */
function top(e: Elevation, glass: PaneBuilder) {
  const { b } = e;
  b.use(CLADDING);
  patch(e, [0, e.length], [20, 24.65], 0.03);
  b.use(SEAM);

  for (let u = 0.5; u < e.length; u += 0.62)
    e.block(around(u, 0.02), [22.2, 24.6], 0.07, 0.03, "upright");

  windows(e, glass, [{ u: [0.35, e.length - 0.35], y: [20.1, 22.15] }], {
    v: 0.12,
    across: 5,
    lit: 1,
    glow: 0x70,
  });
}

/** Seams up a side of the top floor, from its left end to its right. */
function seams(e: Elevation, foot: number) {
  const { b } = e;
  b.use(CLADDING);
  patch(e, [0, e.length], [foot, 24.55], 0.03);
  b.use(SEAM);

  for (let u = 0.4; u < e.length; u += 0.9)
    patch(e, around(u, 0.03), [foot, 24.55], 0.04);
}

/** The south side: old steel windows, and squares in dark bands behind them. */
function south(b: ModelBuilder, glass: PaneBuilder) {
  const front = new Elevation(b, [-0.2, 5.92], CORNERS[0]);

  const holes = (
    [
      [1.95, 2.95],
      [5.4, 6.4],
      [8.8, 9.8],
    ] satisfies Span[]
  ).flatMap((u) =>
    (
      [
        [7.8, 9.8],
        [4.45, 6.45],
        [0.9, 2.9],
      ] satisfies Span[]
    ).map((y): Opening => ({ u, y }))
  );

  b.use(GREY);
  front.skin([0, front.length + FACE], [-2.8, 12.25], 0.12, holes, 0.02);
  windows(front, glass, holes, {
    v: 0.06,
    across: 2,
    rows: 4,
    sill: EDGE,
    face: 0.12,
  });

  const back = new Elevation(b, [-12.32, 3.5], [10.85, 7.35]);

  for (const [y, count] of [
    [[16, 17.2], 5],
    [[11.8, 13], 3],
    [[7.6, 8.8], 3],
  ] satisfies [Span, number][]) {
    b.use(BAND);
    patch(back, [0.4, count > 3 ? 18.4 : 11.9], y, 0.035);

    windows(
      back,
      glass,
      [2.6, 6.2, 9.8, 13.6, 17.2]
        .slice(0, count)
        .map((u) => ({ u: [u, u + 1.2], y })),
      { v: 0.1, across: 1, lit: 0.6 }
    );
  }

  seams(new Elevation(b, [-12.3, 3.45], [4.25, 6.2]), 19.2);
}

function north(b: ModelBuilder, glass: PaneBuilder) {
  const front = new Elevation(b, CORNERS[1], [1.5, -3.52]);
  b.use(GREY);
  patch(front, [-FACE, front.length], [-2.8, 12.25], 0.05);

  const over = new Elevation(b, [12.4, -1.5], [-10.55, -5.45]);
  b.use(BAND);
  patch(over, [1.4, 6.6], [16, 17.2], 0.035);
  windows(
    over,
    glass,
    [
      { u: [1.5, 2.7], y: [16, 17.2] },
      { u: [5.2, 6.4], y: [16, 17.2] },
    ],
    { v: 0.1, across: 1, lit: 0.6 }
  );
  seams(new Elevation(b, [5.7, -2.65], [-10.55, -5.4]), 20.2);
}

export const nzmaBuilding: Civic = {
  id: "nzma-building",
  name: "New Zealand Medical Association Building",
  osm: 624607124,
  site: [1748662.8, 5428661.6, 14.7],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    const front = new Elevation(b, CORNERS[0], CORNERS[1]);

    old(front, glass);
    ground(front, glass);
    above(new Elevation(b, [10.95, 7.5], [12.38, -1.48]), glass);
    top(new Elevation(b, [4.25, 6.18], [5.62, -2.6]), glass);
    south(b, glass);
    north(b, glass);

    // The cap round the old parapet.
    const line: Place[] = [[5, 6.78], ...CORNERS, [6, -2.8]];
    b.use(EDGE);
    course(b, line, [
      [FACE, 12],
      [FACE + 0.07, 12.05],
      [FACE + 0.07, 12.3],
      [-0.5, 12.32],
    ]);

    // Glass along the sides of the terrace.
    for (const [p, q] of [
      [
        [4.3, 6.3],
        [10.8, 7.4],
      ],
      [
        [12.2, -1.4],
        [5.7, -2.5],
      ],
    ] satisfies [Place, Place][]) {
      const run = straight(p, q, 4);

      for (let i = 1; i < run.length; i++)
        glass.bay(run[i - 1], run[i], {
          bay: i,
          off: 0,
          foot: [20.2, 20.2],
          head: [21.1, 21.1],
          lookAt: { tone: 0.1, day: 0.2, night: 0.2, mesh: 0 },
        });
    }

    return { solid: b.build(), glass: glass.build() };
  },
};
