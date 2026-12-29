import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { scroll } from "./cubaParts";
import { Elevation, head, type Opening, type Span } from "./elevation";
import { around, bar, patch, post, rim, sheet } from "./officeFronts";
import { type Look, PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The Evening Post's old building at 82 Willis Street, by William Fielding,
// 1928: a tall pale front in the way of Chicago's, its three middle bays drawn
// up between grey bands to a row of balconies, over a dark bronze window like
// a temple's. It's a front on the council's block, with the windows of the
// other sides on its walls.
//
// The front is off photos on Heritage New Zealand's list by Michal Klajban
// (2014) and Anika Klee (2009), and for the shops, the verandah and the floor
// over it by Andykatib (23 December 2026, on Wikimedia Commons). Heights,
// widths and the other sides are off the council's photos of 2022. Its first
// great cornice came down long ago, and the plain parapet is as it is now.
//
// Guessed: how far each part stands out, the pattern of the iron, and the shop
// at the left, which a pole hides.

const WALL = 0x949494;
const TRIM = 0xa4a4a4;
const LINE = 0x7a7a7a;
const GREY = 0x6a6a6a;
const BRONZE = 0x4a4a4a;
const EDGE = 0x5a5a5a;
const LEDGE = 0x727272;
const STEEL = 0x3a3a3a;
const LACE = 0xb0b0b0;
const TIMBER = 0x626262;
const STONE = 0x3e3e3e;

const PANES: Look = { tone: 0.04, day: 0.6, night: 0.14, mesh: 0 };

const LONG = 16.1;
const MIDDLE = LONG / 2;
const STREET = -1.6;

/** The wall's face, out from the block's, and the bays' set back in it. */
const [FACE, BAY] = [0.3, 0.12];

/** From the front's middle to its bays'. */
const [NEXT, END] = [3.05, 6.05];

const both = [-1, 1];

/** The foot of the windows on each floor, from under the balconies down. */
const FLOORS = [22.25, 18.67, 15.1, 11.4];

const TALL = 2.08;

/** A steel window: three lights across, with small ones along the top. */
function steel(
  e: Elevation,
  glass: PaneBuilder,
  u: Span,
  y: Span,
  v: number,
  lit = 0.5
) {
  const { b } = e;
  e.glaze(glass, { u, y }, { v, across: 1, lit, glow: 0x88, look: PANES });
  b.use(STEEL);

  for (let i = 0; i <= 3; i++)
    patch(
      e,
      around(u[0] + ((u[1] - u[0]) * i) / 3, i % 3 ? 0.03 : 0.05),
      y,
      v + 0.02
    );

  for (const [t, half] of [
    [0, 0.05],
    [0.76, 0.035],
    [1, 0.05],
  ])
    patch(e, u, around(y[0] + (y[1] - y[0]) * t, half), v + 0.022);
}

/** The tall middle of the front. */
function tower(e: Elevation, glass: PaneBuilder) {
  const { b } = e;
  const bays = [-NEXT, 0, NEXT].map((d) => MIDDLE + d);
  const ends = both.map((side) => MIDDLE + side * END);

  // The wall at the front, with slots where the middle bays go up.
  const slots = bays.map((u): Opening => ({
    u: around(u, 1.2),
    y: [10.9, 25.1],
  }));

  const outer = ends.flatMap((u) =>
    [...FLOORS, 7.5].map((y): Opening => ({
      u: around(u, 0.84),
      y: [y, y + TALL],
    }))
  );

  b.use(WALL);
  const bronze: Opening = { u: around(MIDDLE, 4.6), y: [6.4, 10.4] };
  e.skin([0, LONG], [6.4, 25.2], FACE, [...slots, ...outer, bronze], 0.04);

  for (const { u, y } of outer) {
    steel(e, glass, u, y, 0.12);
    const wide: Span = [u[0] - 0.14, u[1] + 0.14];

    // Three plain panels under each.
    b.use(LINE);
    const low = y[0] - 1.28;

    for (const at of [u[0] - 0.04, u[0] + 0.56, u[0] + 1.12, u[1] + 0.04])
      patch(e, around(at, 0.016), [low, y[0] - 0.24], FACE + 0.005);

    for (const at of [low, y[0] - 0.24])
      patch(e, [u[0], u[1]], around(at, 0.016), FACE + 0.005);

    b.use(TRIM);
    e.block(wide, [y[0] - 0.1, y[0]], FACE + 0.07, FACE);
    e.block(wide, [y[1], y[1] + 0.12], FACE + 0.05, FACE);

    for (const at of [wide[0], u[1]])
      e.block([at, at + 0.14], y, FACE + 0.05, FACE, "upright");
  }

  for (const u of bays) {
    b.use(WALL);
    patch(e, around(u, 1.2), [10.9, 25.1], 0.04);
    b.use(GREY);

    // The grey band round each of them, and its edge.
    for (const side of both) {
      e.block(
        around(u + side * 1.13, 0.09),
        [10.9, 24.95],
        BAY + 0.06,
        0.04,
        "upright"
      );
      e.block(
        around(u + side * 1.28, 0.08),
        [10.9, 25.1],
        FACE + 0.03,
        FACE,
        "upright"
      );
    }

    e.block(around(u, 1.2), [24.72, 24.95], BAY + 0.06, 0.04);

    FLOORS.forEach((y, i) => {
      steel(e, glass, around(u, 0.84), [y, y + TALL], 0.1);
      b.use(TRIM);

      for (const side of both)
        e.block(
          around(u + side * 0.92, 0.08),
          [y, y + TALL],
          BAY + 0.04,
          0.04,
          "upright"
        );

      e.block(around(u, 1), [y - 0.1, y], BAY + 0.08, 0.04);
      e.block(around(u, 1), [y + TALL, y + TALL + 0.1], BAY + 0.05, 0.04);

      if (i === FLOORS.length - 1) return;

      b.use(GREY);

      for (const at of [-0.62, 0, 0.62])
        patch(e, around(u + at, 0.23), [y - 1.13, y - 0.34], 0.06);
    });

    shell(e, u, 24.62, 0.2, BAY + 0.1);
  }

  for (const u of ends) shell(e, u, 24.72, 0.18, FACE + 0.08);

  // Small stars down the piers, in pairs with the floors.
  b.use(TRIM);

  for (const d of [1.52, 4.62, 7.45])
    for (const side of both)
      for (const y of FLOORS) {
        const at = MIDDLE + side * d;
        sheet(
          e,
          [
            [at - 0.11, y + 2.8],
            [at, y + 2.69],
            [at + 0.11, y + 2.8],
            [at, y + 2.91],
          ],
          FACE + 0.02
        );
      }
}

/** A shell with its fan open, as a flat shape. */
function shell(e: Elevation, u: number, y: number, size: number, v: number) {
  e.b.use(TRIM);
  e.shape(
    [
      [u - size * 0.5, y - size * 0.6],
      [u + size * 0.5, y - size * 0.6],
      [u + size, y + size * 0.4],
      [u + size * 0.5, y + size],
      [u - size * 0.5, y + size],
      [u - size, y + size * 0.4],
    ],
    v,
    v - 0.1
  );
}

/** The top floor: three balconies between two windows, under a dark band. */
function loggia(e: Elevation, glass: PaneBuilder) {
  const { b } = e;
  const [foot, top] = [25.45, 28.25];
  const bays = [-NEXT, 0, NEXT].map((d) => MIDDLE + d);
  const ends = both.map((side) => MIDDLE + side * END);

  b.use(WALL);
  e.skin(
    [0, LONG],
    [25.2, 29.7],
    FACE,
    [...bays, ...ends].map((u): Opening => ({
      u: around(u, 1.06),
      y: [foot, top],
    })),
    0.04
  );

  for (const [u, open] of [
    ...bays.map((u) => [u, true] as const),
    ...ends.map((u) => [u, false] as const),
  ]) {
    if (open) {
      // Deep shade, and a door in it that's lit some nights.
      b.use(0x4a4a4a, 0x0c0c0c);
      patch(e, around(u, 1.06), [foot, top], 0.06);
      steel(e, glass, around(u, 0.6), [foot, 27.6], 0.1, 0.4);
    } else {
      b.use(GREY);
      patch(e, around(u, 1.06), [foot, top], 0.06);
      steel(e, glass, around(u, 0.72), [26, 28.1], 0.12);
    }

    b.use(BRONZE);

    for (const side of both)
      post(
        e,
        [u + side * 0.9, FACE - 0.06],
        [foot, top],
        0.13,
        [-1, -0.4, 0.4, 1]
      );

    e.block(around(u, 1.06), [28.05, top], FACE + 0.02, 0.06);

    if (!open) continue;

    // The balcony stands on two dark brackets, its rail of white iron.
    const out = FACE + 0.62;
    b.use(EDGE);
    e.moulding(around(u, 1.18), [
      [FACE, 25.12],
      [out - 0.14, 25.18],
      [out, 25.3],
      [out, 25.48],
      [FACE, 25.5],
    ]);
    b.use(BRONZE);

    for (const side of both)
      scroll(e, u + side * 1, [24.4, 25.14], 0.1, 0.5, FACE);

    lace(e, around(u, 1.06), [25.48, 26.34], out - 0.06);
  }

  // Sunk panels up the piers between.
  b.use(LINE);

  for (const d of [NEXT / 2, (NEXT + END) / 2, 7.55])
    for (const side of both) {
      const u = MIDDLE + side * d;

      for (const at of [-0.24, 0.24])
        patch(e, around(u + at, 0.02), [25.75, 28], FACE + 0.006);

      for (const y of [25.75, 28])
        patch(e, around(u, 0.24), around(y, 0.02), FACE + 0.006);
    }
}

/** Curling ironwork between two rails, white, with a wheel in its middle. */
function lace(e: Elevation, [l, r]: Span, [low, high]: Span, v: number) {
  const { b } = e;
  b.use(LACE);
  patch(e, [l, r], [low, low + 0.06], v);
  bar(e, [l, r], [high - 0.07, high], v + 0.03, v - 0.03);
  const n = Math.max(2, Math.round((r - l) / 0.42));
  const wide = (r - l) / n;
  const middle = (low + high) / 2;
  const tall = high - low;

  for (let i = 0; i < n; i++) {
    const u = l + wide * (i + 0.5);

    for (const [w, y] of [
      [0.46, 0.4],
      [0.24, 0.2],
    ])
      rim(
        e,
        [
          [u + wide * w, middle],
          [u, middle + tall * y],
          [u - wide * w, middle],
          [u, middle - tall * y],
          [u + wide * w, middle],
        ],
        0.045,
        v
      );

    for (const y of [low + 0.12, high - 0.16])
      patch(e, around(l + wide * i + wide * 0.05, 0.07), around(y, 0.05), v);
  }

  for (const u of [l + 0.03, r - 0.03])
    patch(e, around(u, 0.03), [low, high], v);
}

/** The bands that go round the top, on the front and a bay back on each side. */
function bands(e: Elevation, span: Span, v: number) {
  const { b } = e;
  b.use(EDGE);
  e.moulding(span, [
    [v, 24.98],
    [v + 0.12, 25],
    [v + 0.2, 25.2],
    [v + 0.2, 25.4],
    [v, 25.46],
  ]);
  b.use(BRONZE);
  e.moulding(span, [
    [v, 28.32],
    [v + 0.14, 28.38],
    [v + 0.18, 28.58],
    [v + 0.36, 28.66],
    [v + 0.36, 28.84],
    [v, 28.9],
  ]);
  b.use(TRIM);
  e.block(span, [29.6, 29.74], v + 0.05, 0);
}

/** The bronze window on the second floor: columns, a deep head and iron rails. */
function temple(e: Elevation, glass: PaneBuilder) {
  const { b } = e;
  const v = FACE + 0.12;
  const half = 4.62;
  b.use(BRONZE);
  e.skin(
    around(MIDDLE, half),
    [6.4, 10.3],
    v,
    [-NEXT, 0, NEXT].map((d): Opening => ({
      u: around(MIDDLE + d, 0.86),
      y: [7.2, 9.45],
    })),
    0.06
  );

  for (const d of [-NEXT, 0, NEXT]) {
    const u = MIDDLE + d;
    steel(e, glass, around(u, 0.86), [7.2, 9.45], 0.16, 0.7);
    b.use(0x5c5c5c);

    for (const side of both)
      e.block(
        around(u + side * 0.94, 0.05),
        [7.2, 9.5],
        v + 0.06,
        v,
        "upright"
      );

    // A carved strip over each.
    e.block(around(u, 0.99), [9.5, 9.58], v + 0.08, v);
    e.row(around(u, 0.95), [9.68, 9.86], v + 0.01, 0.17, 0.09);
  }

  // Leafy columns: one at each end, two between each pair of windows.
  const columns = both.flatMap((side) =>
    [1.22, 1.9, 4.32].map((d) => MIDDLE + side * d)
  );

  for (const u of columns) {
    b.use(0x525252);
    post(e, [u, v + 0.2], [7.6, 9.72], 0.15, [-1, -0.45, 0.45, 1]);
    e.block(around(u, 0.2), [7.46, 7.6], v + 0.42, v);
    e.block(around(u, 0.17), [9.7, 9.86], v + 0.38, v);
    e.block(around(u, 0.23), [9.86, 9.98], v + 0.44, v);
    b.use(0x646464);
    e.row(around(u, 0.16), [9.74, 9.86], v + 0.39, 0.11, 0.06);
  }

  // Leaves up the panels between the pairs.
  for (const side of both) {
    const u = MIDDLE + side * 1.56;
    b.use(0x646464);

    for (let y = 7.7; y < 9.6; y += 0.24)
      sheet(
        e,
        [
          [u - 0.1, y + 0.1],
          [u, y],
          [u + 0.1, y + 0.1],
          [u, y + 0.2],
        ],
        v + 0.02
      );
  }

  // Its head: a flat band, blocks, a deep shelf and teeth along the top.
  b.use(BRONZE);
  e.moulding(around(MIDDLE, half + 0.1), [
    [FACE, 9.98],
    [v + 0.36, 9.98],
    [v + 0.38, 10.34],
    [v + 0.44, 10.42],
    [v + 0.46, 10.56],
    [v + 0.82, 10.64],
    [v + 0.9, 10.86],
    [v + 0.9, 10.96],
    [FACE, 11.02],
  ]);
  b.use(0x5e5e5e);
  e.row(around(MIDDLE, half), [10.42, 10.58], v + 0.62, 0.26, 0.13, v + 0.4);
  b.use(BRONZE);
  e.row(around(MIDDLE, half), [10.98, 11.12], v + 0.84, 0.3, 0.17);
  b.use(0x6e6e6e);
  e.shape(
    [
      [MIDDLE - 0.36, 10.9],
      [MIDDLE + 0.36, 10.9],
      [MIDDLE + 0.3, 11.24],
      [MIDDLE, 11.56],
      [MIDDLE - 0.3, 11.24],
    ],
    v + 0.96,
    v + 0.8
  );

  // Pedestals under the columns, with the rails between.
  const near = v + 0.5;
  b.use(LEDGE);
  e.block(around(MIDDLE, half + 0.16), [6.48, 6.64], near + 0.1, FACE);
  b.use(EDGE);

  for (const u of columns) {
    e.block(around(u, 0.24), [6.64, 7.38], near, v);
    e.block(around(u, 0.28), [7.38, 7.48], near + 0.05, v);
  }

  for (const [p, q] of [
    [-4.06, -2.16],
    [-1.64, -1.48],
    [-0.96, 0.96],
    [1.48, 1.64],
    [2.16, 4.06],
  ])
    if (q - p > 0.5)
      lace(e, [MIDDLE + p, MIDDLE + q], [6.68, 7.36], near - 0.12);

  // Red iron torches on the end ones.
  for (const side of both) {
    const u = MIDDLE + side * 4.5;
    b.use(0x5c5c5c);
    e.block(around(u, 0.07), [7.48, 8.5], near - 0.12, near - 0.26);
    e.block(around(u, 0.12), [8.3, 8.56], near - 0.07, near - 0.31);
  }
}

/** The floor over the verandah: an arch, square windows and big brackets. */
function mezzanine(e: Elevation, glass: PaneBuilder) {
  const { b } = e;
  const [low, high] = [3.85, 5.3];
  const v = 0.26;

  const arch: Opening = { u: around(MIDDLE, 1.3), y: [3.4, 5.2], rise: 1.3 };

  const squares = [-END, -NEXT, NEXT, END].map((d): Opening => ({
    u: around(MIDDLE + d, d === -END || d === END ? 1.05 : 0.82),
    y: [low, high],
  }));

  b.use(0x6e6e6e);
  e.skin([0, LONG], [3, 6.5], v, [arch, ...squares], 0.04);

  for (const hole of [arch, ...squares]) {
    const { u, y } = hole;
    e.glaze(glass, hole, {
      v: 0.1,
      across: 1,
      lit: 0.8,
      glow: 0x80,
      look: PANES,
    });
    b.use(STEEL);

    // An iron grille: a border of squares, with a round in the middle.
    for (const t of hole.rise ? [0.25, 0.5, 0.75] : [0.12, 0.5, 0.88])
      patch(e, around(u[0] + (u[1] - u[0]) * t, 0.02), y, 0.12);

    if (hole.rise) {
      rim(e, head(hole), -0.09, 0.122);
      rim(
        e,
        head({ u: around(MIDDLE, 0.72), y: [3.4, 4.62], rise: 0.72 }),
        0.04,
        0.122
      );
      continue;
    }

    for (const t of [0.16, 0.84])
      patch(e, u, around(y[0] + (y[1] - y[0]) * t, 0.02), 0.122);

    const at = (u[0] + u[1]) / 2;
    const middle = (y[0] + y[1]) / 2;
    rim(
      e,
      Array.from({ length: 11 }, (_, i): Span => {
        const turn = -(i / 10) * Math.PI * 2;

        return [at + Math.cos(turn) * 0.44, middle + Math.sin(turn) * 0.44];
      }),
      0.04,
      0.124
    );
  }

  b.use(LEDGE);
  e.band(head(arch).toReversed(), -0.24, v + 0.07, v);

  // The ledge that carries the bronze window comes forward under it.
  for (const [span, out] of [
    [[0, LONG], 0.34],
    [around(MIDDLE, 5), 0.86],
  ] as const) {
    b.use(LEDGE);
    e.moulding(span, [
      [v, 5.68],
      [v + out * 0.5, 5.74],
      [v + out * 0.6, 6],
      [v + out, 6.1],
      [v + out, 6.46],
      [v, 6.52],
    ]);
  }

  b.use(EDGE);

  for (const side of both) {
    for (const d of [1.82, 4.5]) {
      const u = MIDDLE + side * d;
      scroll(e, u, [3.7, 5.7], 0.22, 0.66, v);
      e.disc(u, 5.36, 0.16, v + 0.68, { sides: 8 });
    }

    scroll(e, MIDDLE + side * END, [5.36, 5.7], 0.24, 0.28, v);
  }

  scroll(e, MIDDLE, [5.14, 5.72], 0.26, 0.6, v);
}

/** The verandah and the shops, as they were at Christmas 2026. */
function street(e: Elevation, glass: PaneBuilder) {
  const { b } = e;
  const [soffit, top, out] = [2.84, 3.46, 3.3];

  // The clothes shop's glass, and the dark way in to the offices.
  const holes: Opening[] = [
    { u: [4.15, 6.7], y: [-0.6, 2.15] },
    { u: [6.85, 9.3], y: [-1, 2.15] },
    { u: [9.45, 11.9], y: [-0.6, 2.15] },
  ];

  b.use(STONE);
  e.skin([0, 3.3], [STREET, 3], 0.24, []);
  e.skin([12.7, LONG], [STREET, 3], 0.24, [{ u: [13.7, 15.5], y: [-1, 1.95] }]);
  b.use(TIMBER);
  e.skin([3.3, 12.7], [STREET, 3], 0.26, holes);

  // Its boards.
  b.use(0x545454);

  for (let u = 3.5; u < 12.6; u += 0.3)
    patch(e, around(u, 0.012), [2.16, 2.9], 0.265);

  for (const [i, hole] of [
    ...holes,
    { u: [13.7, 15.5], y: [-1, 1.95] } satisfies Opening,
  ].entries()) {
    e.glaze(glass, hole, {
      v: 0.13,
      across: 2,
      lit: 1,
      glow: i > 2 ? 0x68 : 0xb0,
      seed: i + 5,
      look: PANES,
      behind: 0x46,
    });

    if (i !== 0 && i !== 2) continue;

    // Dressed figures in the window, plain shapes against the light.
    b.use(0x7a7a7a, 0x4a4a4a);

    for (const u of [hole.u[0] + 0.6, hole.u[0] + 1.25]) {
      patch(e, around(u, 0.16), [0.05, 0.75], 0.095);
      patch(e, around(u, 0.09), [-0.6, 0.05], 0.095);
      e.disc(u, 0.92, 0.1, 0.095, { sides: 6 });
    }
  }

  // The offices' sliding doors, and a way in at the other end.
  b.use(0x5a5a5a);
  patch(e, around(14.6, 0.03), [-1, 1.95], 0.15);
  b.use(0x505050);
  patch(e, [0.9, 2.3], [-1.2, 1.9], 0.25);

  // The flat verandah, its edge a deep pale board, hung on four stays.
  b.use(0x5e5e5e);
  e.face(
    [
      [0, top - 0.1, 0.2],
      [LONG, top - 0.1, 0.2],
      [LONG, top - 0.1, out],
      [0, top - 0.1, out],
    ],
    [0, 1, 0]
  );
  b.use(0x949494);
  e.face(
    [
      [0, soffit, 0.2],
      [LONG, soffit, 0.2],
      [LONG, soffit, out],
      [0, soffit, out],
    ],
    [0, -1, 0]
  );
  b.use(0x9a9a9a);
  e.block([0, LONG], [soffit - 0.04, top], out + 0.06, out - 0.06);

  for (const u of [0, LONG - 0.06])
    e.block([u, u + 0.06], [soffit, top], out, 0.2);

  b.use(0x808080, 0xffffff);

  for (const u of [1.8, 5.4, 8.05, 10.8, 14.4])
    e.block(around(u, 0.14), [soffit - 0.03, soffit], 1.9, 1.62);

  b.use(0x6e6e6e);
  b.sides = 5;

  for (const side of both)
    for (const d of [1.82, 4.5])
      b.cylinder(
        e.at([MIDDLE + side * d, 5.5, 0.9]),
        e.at([MIDDLE + side * d, top, out - 0.7]),
        0.04
      );

  b.sides = 8;

  // Signs under it.
  b.use(0x3a3a3a);
  e.block([6.5, 9.4], [2.2, 2.7], 0.9, 0.8);
  e.block([3.5, 5.8], [2.24, 2.66], 0.9, 0.8);
  b.use(0xb4b4b4, 0xf0f0f0);
  e.letters("General Pants Co.", [7.95, 2.34, 0.91], 0.31, {
    flat: true,
    depth: 0,
    weight: 0.22,
  });
  e.letters("General Pants Co.", [4.65, 2.35, 0.91], 0.25, {
    flat: true,
    depth: 0,
    weight: 0.22,
  });

  for (const [u, near] of [
    [11.4, 1.5],
    [14.6, 0.36],
  ]) {
    b.use(0x3e3e3e);
    e.block(around(u, 1.25), [1.98, 2.76], near, near - 0.1);
    b.use(0x8c8c8c);
    e.block(around(u, 1.25), [1.94, 2], near + 0.01, near - 0.1);
    b.use(0xb0b0b0, 0x484848);
    e.letters("ZEPHYR HOUSE", [u, 2.14, near + 0.01], 0.2, {
      flat: true,
      depth: 0,
    });
    patch(e, around(u, 0.1), [2.46, 2.5], near + 0.01);
    patch(e, around(u, 0.1), [2.64, 2.68], near + 0.01);
    sheet(
      e,
      [
        [u - 0.1, 2.5],
        [u - 0.03, 2.5],
        [u + 0.1, 2.64],
        [u + 0.03, 2.64],
      ],
      near + 0.01
    );
  }
}

/** Plain windows on the walls to the sides and the back, floor by floor. */
function others(b: ModelBuilder, glass: PaneBuilder) {
  const plain = (
    e: Elevation,
    spans: readonly Span[],
    floors: readonly number[],
    tall = 2.05
  ) => {
    for (const y of floors)
      for (const u of spans) {
        e.glaze(
          glass,
          { u, y: [y, y + tall] },
          { v: 0.08, across: 1, lit: 0.45, look: PANES }
        );
        b.use(STEEL);
        patch(e, around((u[0] + u[1]) / 2, 0.03), [y, y + tall], 0.1);
        patch(e, u, around(y + tall * 0.7, 0.03), 0.1);
        b.use(TRIM);
        bar(e, [u[0] - 0.06, u[1] + 0.06], [y - 0.12, y], 0.13);
      }
  };

  // The top floor goes a bay back round each corner, bands and all.
  for (const [from, to, flip] of [
    [[18.57, -4.41], [12.05, -7.3], false],
    [[5.54, 7.43], [12.05, 10.32], true],
  ] as const) {
    const e = new Elevation(b, from, to);
    const { length } = e;
    bands(e, [flip ? 0 : -0.3, length + (flip ? 0.3 : 0)], 0.02);

    for (const d of [1.75, 4.75]) {
      const u = flip ? length - d : d;
      steel(e, glass, around(u, 0.75), [25.95, 28.1], 0.1);
      b.use(BRONZE);

      for (const side of both)
        post(e, [u + side * 0.95, 0.02], [25.5, 28.25], 0.13, [-1, 0, 1]);
    }

    if (flip) continue;

    // A long sunk panel, blank, below.
    b.use(LINE);

    for (const u of [1.4, 5.5]) patch(e, around(u, 0.03), [11.6, 24.2], 0.02);

    for (const y of [11.6, 24.2]) patch(e, [1.4, 5.5], around(y, 0.03), 0.02);
  }

  const north = new Elevation(b, [11.97, -7.13], [-6.52, -15.3]);
  plain(north, [[0, 1.6]], [22.3, 18.7, 15.1, 11.4], 1.9);
  plain(
    north,
    [
      [10.7, 12.1],
      [13.3, 14.7],
    ],
    [26.2, 22.3, 18.7, 15.1, 11.4],
    1.9
  );

  const back = new Elevation(b, [-6.52, -15.3], [-12.93, -0.79]);
  plain(
    back,
    [
      [7, 8.7],
      [8.95, 11.1],
      [11.35, 13.4],
      [13.65, 15.4],
    ],
    [25.9, 22.1, 18.6, 14.8, 10.9, 7.2]
  );
  plain(
    back,
    [
      [1.3, 2.4],
      [2.7, 4.4],
    ],
    [25.9, 22.1, 18.6, 14.8]
  );

  const south = new Elevation(b, [-12.93, -0.79], [-3.52, 3.37]);
  plain(
    south,
    [
      [5.4, 7.35],
      [7.6, 9.5],
    ],
    [26.1, 22.4]
  );

  const middle = new Elevation(b, [0.79, 5.08], [5.63, 7.23]);
  plain(middle, [[3.4, 5.1]], [26, 22.25, 18.7, 15.1]);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const e = new Elevation(b, [12.05, 10.32], [18.57, -4.41]);

  tower(e, glass);
  loggia(e, glass);
  bands(e, [-0.05, LONG + 0.05], FACE);
  temple(e, glass);
  mezzanine(e, glass);
  street(e, glass);
  others(b, glass);

  // The ends of the new face, over the neighbours' roofs.
  b.use(WALL);

  for (const [u, side] of [
    [0, -1],
    [LONG, 1],
  ])
    e.face(
      [
        [u, 3, 0],
        [u, 3, FACE],
        [u, 29.7, FACE],
        [u, 29.7, 0],
      ],
      [side, 0, 0]
    );

  return { solid: b.build(), glass: glass.build() };
}

export const eveningPost: Civic = {
  id: "evening-post",
  name: "Evening Post Building",
  osm: 256790065,
  site: [1748624.4, 5427725.1, 3.2],
  // The block's own slab for a verandah, which is a floor too high.
  gone: [
    {
      outline: [
        [12.1, 10.5],
        [14.9, 11.7],
        [21.4, -3.1],
        [18.6, -4.6],
      ],
      high: 5.7,
    },
  ],
  create,
};
