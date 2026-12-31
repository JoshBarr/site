import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { applied, awning, clearOf, edged, returned } from "./courtenayParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { around, bar, patch } from "./officeFronts";
import { PaneBuilder } from "./shapes";
import { barred, parts } from "./taranakiParts";
import { wire } from "./teAroParts";
import type { Civic } from "./types";

// The Grand, 69 Courtenay Place: a bar behind a plain white front of three
// tall bays, with a terrace on its verandah and a glass bar on its roof.
//
// It's off Bayleys' photos of the block from the front and the back (2026) and
// Alixun's street photos (Panoramax, 2025), with its heights off the council's
// textured survey of 2022. The council's block, with its lift and its jumble
// of roofs, and its verandah's slab are behind it.
//
// Guessed: how the street floor is set out, of which only the doors and the
// piers beside them show, and the bars in the terrace's doors.

const WHITE = 0xb0b0b0;
const PANEL = 0xaaaaaa;
const METAL = 0x848484;
const JOINT = 0x8e8e8e;
const DARK = 0x3e3e3e;
const TILE = 0x787878;
const HEDGE = 0x484848;
const STONE = 0x808080;
const STRING = 0x8c8c8c;

const TOP = 15.05;
const DECK = 5.25;

/** The top of the verandah's edge, which stands up over its deck. */
const EDGE = 5.86;
const SET = -0.18;
const DEEP = -0.36;

const BAYS: readonly Span[] = [
  [0.9, 4.6],
  [5.5, 9.2],
  [10.1, 13.75],
];

const PIERS = [0.45, 5.05, 9.65, 13.97];

function upstairs(front: Elevation, glass: PaneBuilder) {
  const { b, length } = front;
  b.use(WHITE);
  front.skin(
    [0, length],
    [DECK - 0.4, TOP - 0.55],
    0,
    BAYS.map((u): Opening => ({ u, y: [DECK - 0.35, 13.55] })),
    SET
  );

  for (const [i, [l, r]] of BAYS.entries()) {
    const u: Span = [l + 0.44, r - 0.4];
    const high: Opening = { u, y: [10.25, 12.25] };
    const door: Opening = { u, y: [DECK, 8.5] };
    b.use(PANEL);
    front.skin([l, r], [DECK - 0.35, 13.55], SET, [high, door], DEEP - 0.04);

    // The upper windows are half filled in, over a sill that slopes.
    barred(
      front,
      glass,
      { u, y: [11.35, 12.25] },
      {
        v: DEEP,
        paint: DARK,
        posts: parts(3),
        frame: 0.05,
        half: 0.025,
        lit: 0.7,
        seed: 5 + i,
      }
    );
    b.use(METAL + 0x101010);
    front.moulding(
      u,
      [
        [SET, 10.25],
        [SET + 0.02, 10.3],
        [DEEP + 0.06, 10.62],
        [DEEP + 0.06, 11.35],
        [DEEP, 11.35],
      ],
      false
    );

    barred(front, glass, door, {
      v: DEEP,
      paint: DARK,
      posts: parts(4),
      rails: [0.74],
      half: 0.045,
      frame: 0.09,
      lit: 1,
      glow: 0x80,
      seed: 11 + i,
    });

    // Lamps on brackets: one over each door.
    const middle = (l + r) / 2;
    b.use(DARK);
    front.block(around(middle, 0.03), [8.85, 8.91], 0.5, SET);
    front.block(around(middle, 0.14), [8.78, 8.95], 0.66, 0.46);
  }

  // Shadows under the heads of the bays, and the joint over them.
  b.use(JOINT);
  bar(front, [0, length], [TOP - 0.6, TOP - 0.54], 0.04);

  for (const u of PIERS) patch(front, around(u, 0.3), [13.3, 13.36], 0.006);
  b.use(METAL);
  front.block([-0.04, length + 0.04], [TOP - 0.52, TOP + 0.03], 0.07, -0.72);

  // Iron posts up the piers, that the verandah hangs from.
  b.use(DARK);

  for (const u of PIERS) {
    const at = Math.min(u, length - 0.2);
    front.block(around(at, 0.05), [DECK, 9.05], 0.12);
    wire(b, front.at([at, 8.9, 0.1]), front.at([at, DECK, 2.5]), 0.035);
  }
}

/** The glass bar on the roof, set just back from the front. */
function rooftop(b: ModelBuilder, glass: PaneBuilder) {
  const face = clearOf(b, [13, -14.2], [0, -20.3], 0.06);

  const sides = [
    clearOf(b, [10.2, -8.2], [13, -14.2], 0.06),
    clearOf(b, [0, -20.3], [-2.5, -14.4], 0.06),
  ];

  for (const [i, wall] of [face, ...sides].entries()) {
    const across = Math.round(wall.length / 1.6);
    wall.glaze(
      glass,
      { u: [0, wall.length], y: [14.7, 15.72] },
      { v: 0.06, across, lit: 1, glow: 0x60, seed: 41 + i }
    );
    b.use(DARK);

    for (let k = 0; k <= across; k++)
      wall.block(
        around(0.04 + ((wall.length - 0.08) * k) / across, 0.04),
        [14.6, 15.75],
        0.1,
        0,
        "upright"
      );
  }

  // Its roof sails out over the terrace, thin at the edge.
  b.use(DARK);
  face.moulding(
    [-0.3, face.length + 0.3],
    [
      [-0.05, 15.7],
      [0.7, 15.92],
      [0.7, 16.06],
      [-0.05, 16.12],
    ]
  );
  sides[0].moulding(
    [0, sides[0].length + 0.3],
    [
      [-0.05, 15.72],
      [0.3, 15.86],
      [0.3, 16.06],
      [-0.05, 16.12],
    ]
  );
}

/** Black boards along the verandah's edge, a rail on them, and two hedges. */
function verandah(b: ModelBuilder, front: Elevation) {
  edged(
    b,
    [
      [13.4, -14.6],
      [14.8, -17.5],
      [1.3, -23.5],
      [0.2, -21],
    ],
    [4.5, EDGE],
    DARK
  );
  const edge = new Elevation(b, [14.8, -17.5], [1.3, -23.5]);
  b.use(0x9c9c9c);
  bar(edge, [-0.05, edge.length + 0.05], [4.47, 4.54], 0.1);

  b.use(DARK);

  for (const y of [EDGE + 0.4, EDGE + 0.78])
    bar(edge, [0, edge.length], around(y, 0.03), -0.05, -0.11);
  edge.row([0, edge.length], [EDGE, EDGE + 0.78], -0.08, 0.16, 0.025);

  // Hedges of plastic leaves along the first two bays, on posts.
  for (const span of [
    [0.1, 4.2],
    [4.7, 6.9],
  ] satisfies Span[]) {
    b.use(HEDGE);
    edge.block(span, [DECK + 1.3, DECK + 2.55], -0.16, -0.3);
    b.use(0x3a3a3a);

    for (let i = 0; i < 9; i++) {
      const u = span[0] + ((span[1] - span[0]) * (i + 0.5)) / 9;
      patch(
        edge,
        around(u, 0.09 + (i % 3) * 0.02),
        [DECK + 1.36 + (i % 4) * 0.2, DECK + 1.62 + (i % 4) * 0.22],
        -0.15
      );
    }

    b.use(DARK);

    for (const u of [span[0] + 0.05, span[1] - 0.05])
      edge.block(around(u, 0.03), [DECK, DECK + 2.6], -0.2, -0.26);
  }

  awning(front, [0, 14], {
    slab: [4.9, DECK],
    out: 2.75,
    lamps: [2.6, 7.2, 11.8],
  });
}

function street(front: Elevation, glass: PaneBuilder) {
  const { b, length } = front;

  const windows: readonly Span[] = [
    [0.8, 3.5],
    [7.95, 8.5],
    [9.55, 13.2],
  ];

  const door: Span = [4.4, 6.6];
  const tall: Span = [-0.05, 3.7];
  b.use(TILE);
  front.skin(
    [0, length],
    [-1.3, 4.95],
    0.02,
    [...windows, door].map((u) => ({
      u,
      y: u === door ? ([-0.62, tall[1]] as const) : tall,
    })),
    DEEP - 0.04
  );

  for (const [i, u] of windows.entries()) {
    const wide = u[1] - u[0];
    barred(
      front,
      glass,
      { u, y: tall },
      {
        v: DEEP,
        paint: DARK,
        posts: parts(Math.max(1, Math.round(wide / 0.95))),
        rails: [0.18, 0.76],
        half: 0.04,
        lit: 1,
        glow: 0x8c,
        seed: 61 + i,
      }
    );
  }

  // Two panelled doors, and lights over them.
  barred(
    front,
    glass,
    { u: door, y: [2.75, tall[1]] },
    { v: DEEP, paint: DARK, posts: [0.5], lit: 1, glow: 0x70, seed: 71 }
  );
  b.use(0x4c4c4c);
  patch(front, door, [-0.62, 2.75], DEEP);
  b.use(0x5c5c5c);

  for (let i = 0; i < 4; i++) {
    const [l, r] = [door[0] + i * 0.55 + 0.09, door[0] + i * 0.55 + 0.47];

    for (const y of [
      [-0.45, 0.25],
      [0.4, 1.2],
      [1.35, 2.55],
    ] satisfies Span[])
      patch(front, [l, r], y, DEEP + 0.02);
  }

  b.use(DARK);
  patch(front, around(5.5, 0.02), [-0.62, 2.75], DEEP + 0.025);

  // The joints of the piers' tiles.
  b.use(0x666666);

  for (const u of [
    [0, 0.8],
    [3.5, 4.4],
    [6.6, 7.95],
    [8.5, 9.55],
    [13.2, length],
  ] satisfies Span[])
    for (let y = 0; y < 4.6; y += 0.62) patch(front, u, around(y, 0.01), 0.026);
}

/** The back's upper floor, over next door's roof. */
function back(b: ModelBuilder, glass: PaneBuilder) {
  const wall = new Elevation(b, [-10, 1.5], [3.3, 7.7]);
  b.use(STRING);
  wall.moulding(
    [0, 11.6],
    [
      [0, 12.4],
      [0.3, 12.55],
      [0.3, 12.95],
      [0, 13.05],
    ]
  );

  for (const [i, u] of (
    [
      [0.7, 1.72],
      [2, 3.02],
      [3.3, 4.32],
      [4.6, 5.62],
      [6.75, 7.2],
      [9.1, 9.55],
      [10.35, 11.2],
    ] satisfies Span[]
  ).entries())
    applied(
      wall,
      glass,
      { u, y: [i < 4 ? 9.45 : 9.85, 11.7] },
      { paint: DARK, sill: STRING, rails: [0.5], lit: 0.5, seed: 81 + i }
    );
  b.use(STONE);

  for (const u of [0.2, 6.15, 10])
    wall.block(around(u, 0.24), [8.2, 12.45], 0.16, 0, "upright");
}

export const theGrand: Civic = {
  id: "the-grand",
  name: "The Grand",
  osm: 916181715,
  site: [1749064.8, 5427135.6, 3.4],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    const front = clearOf(b, [13.4, -14.8], [0.4, -20.8], 0.42);
    upstairs(front, glass);
    street(front, glass);
    b.use(WHITE);
    returned(front, [-1.3, TOP - 0.5], 0, -0.44);
    verandah(b, front);
    rooftop(b, glass);
    back(b, glass);

    return { solid: b.build(), glass: glass.build() };
  },
};
