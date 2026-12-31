import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import {
  applied,
  awning,
  clearOf,
  edged,
  returned,
  SUNK,
} from "./courtenayParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { around, bar, patch } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import { painted } from "./shopParts";
import { barred, parts } from "./taranakiParts";
import { wire } from "./teAroParts";
import type { Civic } from "./types";

// 75 Courtenay Place, across the lane from the St James Theatre: one floor of
// white weatherboards over a verandah, with three tall windows in a smooth
// panel between them, and a long plain building behind that.
//
// It's off Bayleys' photos of the block from the front and the back (2026),
// with its heights off the council's textured survey of 2022. The council's
// block and its verandah's slab are behind it.
//
// Guessed: all of the street floor, which trees hide in every photo, and the
// windows down the lane, which are only in smudges. Its boards are left plain.

const WHITE = 0xacacac;
const SMOOTH = 0xb0b0b0;
const JOINT = 0x8a8a8a;
const METAL = 0x767676;
const DARK = 0x404040;
const FRAME = 0xb8b8b8;
const HEDGE = 0x484848;

const DECK = 3.95;
const TOP = 11.5;
const PANEL: Span = [2.6, 9.05];
const PANES: Span = [5.5, 9.6];

const WINDOWS: readonly Span[] = [
  [2.92, 4.62],
  [5.02, 6.72],
  [7.12, 8.8],
];

function upstairs(front: Elevation, glass: PaneBuilder) {
  const { b, length } = front;

  for (const [i, span] of (
    [
      [0, PANEL[0]],
      [PANEL[1], length],
    ] satisfies Span[]
  ).entries())
    painted(front, [DECK - 0.1, TOP - 0.6], span, 0xac, {
      every: 0.2,
      seed: 17 + i,
    });

  b.use(SMOOTH);
  front.skin(
    PANEL,
    [DECK - 0.1, TOP - 0.55],
    0.05,
    WINDOWS.map((u): Opening => ({ u, y: PANES })),
    -0.24
  );

  for (const u of PANEL)
    front.block(
      around(u, 0.09),
      [DECK - 0.1, TOP - 0.55],
      0.09,
      -0.02,
      "upright"
    );

  for (const [i, u] of WINDOWS.entries()) {
    barred(
      front,
      glass,
      { u, y: PANES },
      {
        v: SUNK,
        paint: FRAME,
        frame: 0.07,
        lit: 1,
        glow: 0x50,
        seed: 23 + i,
      }
    );

    // Curtains across them, but for a gap at one side.
    b.use(0x4c4c4c);
    patch(front, [u[0] + 0.08, u[0] + 1.1], [PANES[0] + 0.1, 7], SUNK + 0.02);

    b.use(FRAME);
    bar(front, u, [7, 7.2], 0, SUNK);
    bar(front, u, [9.12, 9.26], -0.02, SUNK);
    front.block(
      [u[0] - 0.1, u[1] + 0.1],
      [PANES[0] - 0.12, PANES[0]],
      0.13,
      SUNK
    );
  }

  b.use(JOINT);

  for (const u of [4.82, 6.92])
    patch(front, around(u, 0.012), [DECK, PANES[0] - 0.12], 0.056);
  bar(front, [PANEL[0] - 0.05, PANEL[1] + 0.05], [9.72, 9.8], 0.12);

  // The metal along its head, and the dark line of its drip.
  b.use(DARK);
  bar(front, [0, length], [TOP - 0.62, TOP - 0.55], 0.1);
  b.use(METAL);
  front.block([-0.05, length + 0.05], [TOP - 0.55, TOP + 0.05], 0.12, -0.7);

  // Pipes at both ends, down to the verandah.
  for (const u of [0.12, length - 0.12])
    wire(b, front.at([u, TOP - 0.7, 0.1]), front.at([u, DECK, 0.1]), 0.05);
}

/** Its sign, square to the wall by the theatre: two plain dark rounds. */
function blade(b: ModelBuilder, front: Elevation) {
  const [near, far] = [front.place(11.5, 0.25), front.place(11.5, 2.35)];

  for (const [p, q] of [
    [near, far],
    [far, near],
  ] satisfies [Place, Place][]) {
    const side = new Elevation(b, p, q);

    for (const [off, y, half, tall] of [
      [0, 6.35, 1.05, 0.62],
      [p === near ? 0.3 : -0.3, 5.2, 0.7, 0.62],
    ]) {
      const ring = (more: number) =>
        Array.from({ length: 14 }, (_, i): Span => {
          const angle = ((i + 0.5) / 14) * Math.PI * 2;

          return [
            1.05 + off + Math.cos(angle) * (half + more),
            y + Math.sin(angle) * (tall + more),
          ];
        });

      b.use(DARK);
      side.shape(ring(0), 0.07);
      b.use(0x5c5c5c);
      side.face(
        ring(-0.1).map(([u, up]) => [u, up, 0.08] as const),
        [0, 0, 1]
      );
    }
  }

  b.use(DARK);
  front.block(around(11.5, 0.03), [7.05, 7.11], 2.3, 0);
  front.block(around(11.5, 0.03), [4.5, 4.56], 1.7, 0);
}

function verandah(b: ModelBuilder, front: Elevation) {
  edged(
    b,
    [
      [13.9, -20.2],
      [15, -22.6],
      [5.9, -26.7],
      [4.9, -24.3],
    ],
    [3.12, DECK + 0.05],
    0x5c5c5c
  );

  const edge = new Elevation(b, [15, -22.6], [5.9, -26.7]);
  b.use(0x9c9c9c);
  bar(edge, [0, edge.length], [3.1, 3.18], 0.1);

  // A hedge of plastic leaves along most of it.
  b.use(HEDGE);
  edge.block([0.1, 7.6], [DECK + 0.55, DECK + 1.85], -0.15, -0.3);
  b.use(0x3a3a3a);

  for (let i = 0; i < 22; i++)
    patch(
      edge,
      around(0.35 + i * 0.33, 0.1 + (i % 3) * 0.02),
      [DECK + 0.62 + (i % 4) * 0.22, DECK + 0.9 + (i % 5) * 0.2],
      -0.14
    );
  b.use(DARK);

  for (const u of [0.15, 2.6, 5.1, 7.55])
    edge.block(around(u, 0.03), [DECK, DECK + 1.9], -0.2, -0.26);

  awning(front, [0, 11.7], {
    slab: [3.15, DECK],
    out: 2.4,
    lamps: [2.4, 6, 9.4],
    stays: [
      [0.5, 7.2],
      [5.9, 7.2],
      [11.1, 7.2],
    ],
    stay: 0x6c6c6c,
  });
}

/** Frosted windows and a plain door: nothing shows of what's inside. */
function street(front: Elevation, glass: PaneBuilder) {
  const { b, length } = front;

  const windows: readonly Span[] = [
    [0.7, 4],
    [7.6, 11],
  ];

  const door: Span = [4.7, 6.9];
  b.use(0x626262);
  front.skin(
    [0, length],
    [-1.2, DECK - 0.1],
    0.02,
    [
      ...windows.map((u): Opening => ({ u, y: [0.35, 2.7] })),
      { u: door, y: [-0.6, 2.7] },
    ],
    -0.24
  );

  for (const [i, u] of windows.entries()) {
    barred(
      front,
      glass,
      { u, y: [0.35, 2.7] },
      {
        v: SUNK,
        paint: DARK,
        posts: parts(3),
        rails: [0.76],
        lit: 1,
        glow: 0x48,
        seed: 41 + i,
      }
    );
    b.use(0x707070, 0x1c1c1c);

    for (const share of [0, 1, 2]) {
      const wide = (u[1] - u[0]) / 3;
      const l = u[0] + wide * share;
      patch(front, [l + 0.09, l + wide - 0.05], [0.45, 2.08], SUNK + 0.02);
    }

    b.use(0x747474);
    patch(front, [u[0] - 0.05, u[1] + 0.05], [-0.6, 0.25], 0.03);
  }

  b.use(0x4a4a4a);
  patch(front, door, [-0.6, 2.7], SUNK - 0.04);
  b.use(DARK);

  for (const u of [4.72, 5.8, 6.88])
    patch(front, around(u, 0.03), [-0.6, 2.7], SUNK - 0.03);
  patch(front, door, [2.05, 2.12], SUNK - 0.03);
}

/** Rows of windows down the lane, and at the back. */
function behind(b: ModelBuilder, glass: PaneBuilder) {
  const lane = new Elevation(b, [4.9, -24.3], [-12, 12.2]);
  const back = new Elevation(b, [-12, 12.2], [-1.4, 17.1]);
  const yard = new Elevation(b, [-1.4, 17.1], [9.2, -6.4]);

  const add = (wall: Elevation, u: number, y: Span, seed: number) =>
    applied(
      wall,
      glass,
      { u: around(u, 0.42), y },
      { paint: FRAME, sill: 0x8c8c8c, rails: [0.5], lit: 0.3, seed }
    );

  for (let i = 0; i < 19; i++)
    for (const [k, y] of (
      [
        [8.7, 10],
        [5.2, 6.5],
      ] satisfies Span[]
    ).entries())
      add(lane, 7.3 + i * 1.51, y, 101 + i * 3 + k);

  for (let i = 0; i < 5; i++) {
    add(back, 0.68 + i * 1.09, [8.85, 10.3], 211 + i);
    add(yard, [0.95, 2.05, 3.95, 5.15, 7.05][i], [9.1, 10.5], 223 + i);
  }
}

export const courtenay75: Civic = {
  id: "courtenay-75",
  name: "75 Courtenay Place",
  osm: 916181714,
  site: [1749049.5, 5427136.6, 3.4],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    const front = clearOf(b, [15.6, -19.5], [4.9, -24.3]);
    upstairs(front, glass);
    street(front, glass);
    verandah(b, front);
    blade(b, front);
    b.use(WHITE);
    returned(front, [-1.2, TOP - 0.5]);
    behind(b, glass);

    return { solid: b.build(), glass: glass.build() };
  },
};
