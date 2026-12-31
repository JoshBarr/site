import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { applied, edged, SUNK } from "./courtenayParts";
import { course, moved, sashes } from "./cubaParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { around, bar, patch } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import { barred } from "./taranakiParts";
import { wire } from "./teAroParts";
import type { Civic } from "./types";

// The old Clarendon Hotel on the corner of Taranaki Street and Courtenay
// Place (J M Pawson, 1908), later Molly Malone's and shut since 2015: two
// floors of sashes in pale surrounds over a dark street floor, tall leaded
// windows round its cut corner, and an iron rail round the verandah's top.
//
// It's off the New Zealand Herald's photo of 2022 and Alixun's street photos
// (Panoramax, 2025), with its heights off the council's textured survey of
// 2022. The council's block and its verandah's slab are behind it.
//
// Guessed: the ironwork's pattern, what's under the verandah's far end, and
// the back's windows, which are only smudges in the survey.

const WALL = 0x909090;
const PALE = 0xacacac;
const DARK = 0x444444;
const LEDGE = 0x4e4e4e;
const TRIM = 0x3c3c3c;
const SASH = 0x424242;
const LEAD = 0x505050;

const LINE: Place[] = [
  [1.4, -17.9],
  [-8.8, 5],
  [-8.3, 7.4],
  [-1.4, 12.7],
];

/** The verandah's edge as the council has it, from its Taranaki Street end. */
const EDGE: Place[] = [
  [-5.8, -1.7],
  [-8.3, -2.7],
  [-11.9, 4.9],
  [-10.8, 9.1],
  [-3.2, 15.1],
  [-1.6, 13],
];

const UPPER: Span = [8.65, 10.45];
const LOWER: Span = [5.35, 7.45];
const SPLIT = 5.2;
const DECK = 3.96;
const TOP = 11.3;

/** Sashes in a flat pale surround: no lamps are lit, as no one's there. */
function sashed(
  wall: Elevation,
  glass: PaneBuilder,
  holes: readonly Opening[]
) {
  for (const hole of holes) {
    sashes(wall, glass, hole, { v: SUNK, paint: SASH, lit: 0, seed: 1 });
    wall.b.use(PALE);
    wall.surround(hole, 0.24, 0.03);

    if (hole.y[0] > SPLIT + 0.3)
      wall.block(
        [hole.u[0] - 0.24, hole.u[1] + 0.24],
        [hole.y[0] - 0.2, hole.y[0]],
        0.05
      );
  }
}

/** A tall leaded window, its doors to the verandah under it. */
function tall(
  wall: Elevation,
  glass: PaneBuilder,
  [l, r]: Span,
  leaves: number
) {
  const { b } = wall;
  const wide = (r - l) / leaves;

  for (let i = 0; i < leaves; i++) {
    const u: Span = [l + wide * i, l + wide * (i + 1)];
    barred(
      wall,
      glass,
      { u, y: [6.45, 10.4] },
      {
        v: SUNK,
        paint: LEAD,
        posts: [0.13, 0.87],
        rails: [0.07, 0.36, 0.65, 0.93],
        half: 0.018,
        frame: 0.06,
        lit: 0,
      }
    );
    barred(
      wall,
      glass,
      { u, y: [DECK, 5.95] },
      { v: SUNK, paint: LEAD, rails: [0.4], half: 0.03, frame: 0.09, lit: 0 }
    );
  }

  b.use(TRIM);
  wall.block([l, r], [5.95, 6.45], SUNK + 0.08, SUNK, "hung");
  b.use(PALE);
  wall.surround({ u: [l, r], y: [DECK, 10.4] }, 0.2, 0.03);
}

function taranaki(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;
  const middles = [1.85, 4.8, 7.65, 10.6, 13.45, 16.35, 19.35];

  const holes = middles.flatMap((u, i): Opening[] => [
    { u: around(u, 0.48), y: UPPER },
    { u: around(u, 0.48), y: i < 6 ? LOWER : [4.05, LOWER[1]] },
  ]);

  const corner: Span = [21.95, 24.35];
  b.use(WALL);
  wall.skin(
    [0, length],
    [DECK - 0.1, TOP],
    0,
    [...holes, { u: corner, y: [DECK, 10.4] }],
    -0.24
  );
  sashed(wall, glass, holes);
  tall(wall, glass, corner, 2);

  // The dark street floor, a ledge along its head as far as the verandah.
  const arches = middles.slice(1, 4).map((u): Opening => ({
    u: around(u, 0.52),
    y: [1.6, 3.6],
    rise: 0.52,
  }));

  const wide: Opening = { u: [16.05, 17.9], y: [1.1, 3.35], rise: 0.2 };
  const door: Opening = { u: [12.65, 14.35], y: [-0.75, 2.6] };
  const hatch: Opening = { u: [0.9, 1.75], y: [-0.95, 1.15] };
  const boarded: Opening = { u: [21.75, 24.45], y: [-0.5, 3.1], rise: 0.6 };
  b.use(DARK);
  wall.skin(
    [0, length],
    [-1.4, DECK - 0.1],
    0.02,
    [...arches, wide, door, hatch, boarded],
    -0.24
  );
  patch(wall, [0, 17.75], [DECK - 0.1, SPLIT], 0.02);
  b.use(LEDGE);
  wall.moulding(
    [0, 17.8],
    [
      [0, SPLIT - 0.4],
      [0.08, SPLIT - 0.34],
      [0.08, SPLIT - 0.14],
      [0.18, SPLIT - 0.06],
      [0.18, SPLIT + 0.03],
      [0, SPLIT + 0.08],
    ]
  );

  for (const hole of [...arches, wide]) {
    sashes(wall, glass, hole, {
      v: SUNK,
      paint: SASH,
      meet: hole === wide ? 0.62 : 0.5,
      lit: 0,
    });
    b.use(PALE);
    wall.surround(hole, 0.2, 0.07);
    wall.block(
      [hole.u[0] - 0.24, hole.u[1] + 0.24],
      [hole.y[0] - (hole === wide ? 0.2 : 0.5), hole.y[0]],
      0.1
    );
  }

  // Blinds down behind the lower sash of each.
  b.use(0x808080);

  for (const { u, y } of [...arches, wide])
    patch(
      wall,
      [u[0] + 0.09, u[1] - 0.09],
      [y[0] + 0.12, y[0] + 1.2],
      SUNK + 0.02
    );

  b.use(PALE);

  for (const span of [
    [0.2, 4.08],
    [5.52, 6.93],
    [8.37, 9.88],
    [11.32, 11.5],
    [15.2, 15.85],
    [18.1, 20.6],
  ] satisfies Span[])
    bar(wall, span, [2.93, 3.05], 0.07, 0.02);

  for (const span of [
    [2, 11.75],
    [15.1, 21.5],
  ] satisfies Span[])
    patch(wall, span, [-0.02, 0.22], 0.035);

  for (const span of [
    [11.75, 12.65],
    [14.35, 15.1],
  ] satisfies Span[])
    wall.block(span, [-1.2, 2.62], 0.1);

  b.use(0x3a3a3a);

  for (const { u, y } of [door, hatch]) patch(wall, u, y, -0.22);
  b.use(LEDGE);
  patch(wall, around(13.5, 0.015), door.y, -0.21);

  // The hood over the way in, its edge ribbed.
  b.use(LEDGE);
  wall.block([11.35, 15.35], [2.75, 3.45], 1, 0.02);
  b.use(TRIM);

  for (const y of [2.92, 3.08, 3.24])
    bar(wall, [11.33, 15.37], around(y, 0.035), 1.03, 0.98);
  wire(b, wall.at([12, 4.6, 0]), wall.at([12, 3.45, 0.9]), 0.02);
  wire(b, wall.at([14.7, 4.6, 0]), wall.at([14.7, 3.45, 0.9]), 0.02);
  shut(wall, boarded);

  // Floodlights on arms, and a pipe down from the gutter.
  b.use(TRIM);

  for (const u of [1.2, 3.4, 6.2, 9.1, 15.9]) {
    wall.block(around(u, 0.025), [4.42, 4.47], 0.75, 0.02, "hung");
    wall.block(around(u, 0.13), [4.36, 4.46], 0.98, 0.72);
  }

  b.use(WALL);
  wall.block(around(20.75, 0.06), [7.3, 10.6], 0.14, 0, "upright");
  wall.block(around(20.75, 0.14), [10.55, 10.85], 0.2);
  wall.block([18.6, 20.81], [7.2, 7.32], 0.14);

  bracket(wall, 11.95);
}

/** A curly iron bracket, with the pub's round sign on it. */
function bracket(wall: Elevation, u: number) {
  const { b } = wall;
  b.use(TRIM);
  wall.block(around(u, 0.025), [6.15, 7.7], 0.06);
  wall.block(around(u, 0.025), [6.72, 6.78], 1.5);

  const arm = Array.from({ length: 7 }, (_, i) => {
    const t = i / 6;

    return wall.at([u, 7.6 - 0.8 * Math.sin((t * Math.PI) / 2), 0.05 + t]);
  });

  for (let i = 1; i < arm.length; i++) wire(b, arm[i - 1], arm[i], 0.018);
  wire(b, wall.at([u, 6.2, 0.05]), wall.at([u, 6.74, 1.1]), 0.018);

  for (const [low, high, half, wide, tone] of [
    [5.72, 6.62, 0.36, 0.04, 0x404040],
    [5.82, 6.52, 0.27, 0.05, 0xa0a0a0],
    [5.2, 5.68, 0.3, 0.04, 0x606060],
  ]) {
    b.use(tone);
    wall.block(around(u, wide), [low, high], 0.95 + half, 0.95 - half);
  }
}

/** Boards in an arched opening under the verandah, a line down between two. */
function shut(wall: Elevation, { u: [l, r], y: [low, high] }: Opening) {
  const { b } = wall;
  b.use(0x4c4c4c);
  patch(wall, [l, r], [low, 2.1], -0.1);
  b.use(0x3a3a3a);
  patch(wall, [l, r], [2.1, high], -0.18);
  b.use(0x3c3c3c);
  patch(wall, around((l + r) / 2, 0.015), [low, 2.1], -0.09);
  bar(wall, [l, r], [2.06, 2.16], -0.06, -0.2);
}

/** Bills pasted one over another on a pier. */
function bills(wall: Elevation, [l, r]: Span, seed: number) {
  const tones = [0x9c9c9c, 0x707070, 0x868686, 0x5e5e5e, 0xa8a8a8];

  for (let row = 0; row < 4; row++) {
    wall.b.use(tones[(seed + row * 2) % tones.length]);
    patch(wall, [l, r], [row * 0.55 - 0.2, row * 0.55 + 0.32], 0.05);
    wall.b.use(tones[(seed + row * 2 + 1) % tones.length]);
    patch(
      wall,
      [l + 0.06, r - 0.06],
      [row * 0.55 + 0.02, row * 0.55 + 0.2],
      0.058
    );
  }
}

/** The cut corner: one tall window, and the pub's round sign over it. */
function splay(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;
  const middle = length / 2;
  const hole: Opening = { u: around(middle, 0.78), y: [DECK, 10.4] };
  b.use(PALE);
  wall.skin([0, length], [DECK - 0.1, 10.6], 0.01, [hole], -0.24);
  b.use(WALL);
  patch(wall, [0, length], [10.6, TOP], 0);
  tall(wall, glass, hole.u, 1);
  b.use(0x9c9c9c);
  patch(
    wall,
    [hole.u[0] + 0.1, hole.u[1] - 0.1],
    [DECK + 0.1, 5.85],
    SUNK + 0.05
  );

  const way: Opening = { u: around(middle, 0.9), y: [-0.5, 3.1], rise: 0.45 };
  b.use(DARK);
  wall.skin([0, length], [-1.4, DECK - 0.1], 0.02, [way], -0.24);
  shut(wall, way);
  bills(wall, [0.03, 0.36], 1);
  bills(wall, [length - 0.36, length - 0.03], 4);

  const y = 11.28;
  b.use(0x484848);
  wall.disc(middle, y, 0.98, 0.3, { sides: 20, back: 0.02 });
  b.use(0xb4b4b4);
  wall.disc(middle, y, 0.78, 0.31, { sides: 20 });
}

function courtenay(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;
  const corner: Span = [0.62, 2.86];

  const holes = [4.45, 6.35].flatMap((u): Opening[] => [
    { u: around(u, 0.46), y: [8.8, 10.6] },
    { u: around(u, 0.46), y: [5.4, 7.6] },
  ]);

  b.use(WALL);
  wall.skin(
    [0, length],
    [DECK - 0.1, TOP],
    0,
    [...holes, { u: corner, y: [DECK, 10.4] }],
    -0.24
  );
  sashed(wall, glass, holes);
  tall(wall, glass, corner, 2);

  const arch: Opening = { u: [0.55, 2.6], y: [-0.5, 3.1], rise: 0.5 };
  const shop: Opening = { u: [3.7, 6.9], y: [-0.1, 2.9] };
  b.use(DARK);
  wall.skin([0, length], [-1.4, DECK - 0.1], 0.02, [arch, shop], -0.24);
  shut(wall, arch);
  bills(wall, [2.72, 3.4], 3);
  barred(wall, glass, shop, {
    v: SUNK,
    paint: LEDGE,
    posts: [0.25, 0.5, 0.75],
    rails: [0.74],
    lit: 0,
  });
  b.use(0x848484);

  for (const share of [0, 0.25, 0.75])
    patch(
      wall,
      [3.7 + 3.2 * share + 0.1, 3.7 + 3.2 * (share + 0.25) - 0.1],
      [0.1, 2],
      SUNK + 0.02
    );
}

/** The iron rail round the verandah's top, dark mesh behind it. */
function rail(b: ModelBuilder) {
  const line = moved(EDGE, -0.16);
  b.use(TRIM);

  for (const [low, high] of [
    [DECK + 0.1, DECK + 0.15],
    [DECK + 0.78, DECK + 0.83],
    [DECK + 1, DECK + 1.06],
  ])
    course(
      b,
      line,
      [
        [-0.03, low],
        [0.03, low],
        [0.03, high],
        [-0.03, high],
        [-0.03, low],
      ],
      { caps: false }
    );

  for (let i = 1; i < line.length; i++) {
    const run = new Elevation(b, line[i - 1], line[i]);
    const count = Math.round(run.length / 0.15);

    for (let k = 0; k < count; k++) {
      const u = (run.length * (k + 0.5)) / count;
      // One face each way: they're too thin to show an edge.
      b.use(TRIM);

      for (const way of [1, -1])
        run.face(
          [
            [u - 0.016, DECK, 0],
            [u + 0.016, DECK, 0],
            [u + 0.016, DECK + 0.8, 0],
            [u - 0.016, DECK + 0.8, 0],
          ],
          [0, 0, way]
        );
    }

    const bays = Math.max(1, Math.round(run.length / 1.5));

    for (let k = 0; k <= bays; k++)
      run.block(
        around((run.length * k) / bays, 0.03),
        [DECK, DECK + 1.95],
        -0.2,
        -0.26
      );
    b.use(0x8c8c8c);
    run.block([0, run.length], [DECK + 1.92, DECK + 1.98], -0.2, -0.26);
  }

  b.use(0x4a4a4a);

  // The mesh is only ever up at the ends: the corner's left open.
  for (const i of [1, 2, 4, 5]) {
    const run = new Elevation(b, line[i - 1], line[i]);
    const span: Span = [0, run.length];
    patch(run, span, [DECK + 0.1, DECK + 1.92], -0.21);
    run.face(
      [
        [0, DECK + 0.1, -0.25],
        [run.length, DECK + 0.1, -0.25],
        [run.length, DECK + 1.92, -0.25],
        [0, DECK + 1.92, -0.25],
      ],
      [0, 0, -1]
    );
  }
}

function verandah(b: ModelBuilder, walls: readonly Elevation[]) {
  edged(b, EDGE, [3.36, DECK + 0.04], DARK);
  b.use(TRIM);
  course(
    b,
    EDGE,
    [
      [0.07, DECK - 0.06],
      [0.13, DECK],
      [0.13, DECK + 0.08],
      [-0.06, DECK + 0.08],
    ],
    { back: -0.06 }
  );
  rail(b);

  const [left, middle, right] = walls;
  b.use(PALE);

  for (const [wall, u, far] of [
    [left, 24.8, 2.4],
    [middle, middle.length - 0.12, 2.6],
    [right, 7.9, 2.4],
  ] as const)
    wire(b, wall.at([u, 7.3, 0]), wall.at([u, DECK, far]), 0.035);
}

/** What shows of the back, over the yards behind it. */
function behind(b: ModelBuilder, glass: PaneBuilder) {
  const yard = new Elevation(b, [-1.4, 12.7], [4.1, 4]);
  applied(
    yard,
    glass,
    { u: [0.75, 3.2], y: [8.2, 9.3] },
    { paint: SASH, sill: PALE, across: 3, lit: 0 }
  );

  const wing = new Elevation(b, [3.1, 3.1], [10.3, -12.3]);

  for (const [u, half, y] of [
    [1.7, 0.25, [9.4, 10.3]],
    [3, 0.3, [9.2, 10.1]],
    [4.3, 0.33, [8.8, 9.5]],
    [5.5, 0.38, [8.8, 9.5]],
    [7.7, 0.45, [8.7, 10.4]],
    [10.9, 0.45, [8.7, 10.4]],
    [13, 0.35, [8.9, 10.4]],
    [15.2, 0.35, [8.9, 10.4]],
    [10.9, 0.45, [5.5, 7.2]],
    [15.2, 0.35, [5.5, 7.2]],
  ] as const)
    applied(
      wing,
      glass,
      { u: around(u, half), y },
      { paint: SASH, sill: PALE, rails: [0.5], lit: 0 }
    );
}

export const clarendonHotel: Civic = {
  id: "clarendon-hotel",
  name: "Clarendon Hotel",
  osm: 914034534,
  site: [1748972.3, 5427261.7, 4],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    const line = moved(LINE, 0.25);

    const walls = [0, 1, 2].map((i) => new Elevation(b, line[i], line[i + 1]));
    const [left, middle, right] = walls;
    taranaki(left, glass);
    splay(middle, glass);
    courtenay(right, glass);

    // The parapet's dark capping, and the wall's two ends.
    b.use(LEDGE);
    course(
      b,
      line,
      [
        [0, TOP - 0.16],
        [0.07, TOP - 0.12],
        [0.07, TOP + 0.05],
        [-0.6, TOP + 0.05],
        [-0.6, TOP - 0.1],
      ],
      { back: -0.3 }
    );
    b.use(WALL);

    for (const [wall, u, side] of [
      [left, 0, -1],
      [right, right.length, 1],
    ] as const)
      wall.face(
        [
          [u, -1.4, -0.27],
          [u, -1.4, 0],
          [u, TOP, 0],
          [u, TOP, -0.27],
        ],
        [side, 0, 0]
      );

    verandah(b, walls);
    behind(b, glass);

    return { solid: b.build(), glass: glass.build() };
  },
};
