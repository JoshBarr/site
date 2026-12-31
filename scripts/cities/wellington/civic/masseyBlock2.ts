import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { Elevation, type Span } from "./elevation";
import { railing, ribbon } from "./masseyParts";
import { around, bar, patch } from "./officeFronts";
import type { Civic } from "./types";

// Massey University's Block 2, across from Block 1: a long thin one of three
// storeys with a low pitched roof, white bands and posts between its windows,
// two blind stair towers on its north side and white steel braces against
// earthquakes. The council's block has its shape. The rest is off
// their aerial photos of 2022, which show both long sides.
//
// Guessed: the panes, what's behind the trees at its foot, and the ends, which
// look to be plain.

const WHITE = 0xb0b0b0;
const PALE = 0x9a9a9a;
const SHADE = 0x6a6a6a;
const NAVY = 0x505050;
const STEEL = 0xc0c0c0;
const FRAME = 0x6c6c6c;

/** Steel legs that lean together over a bay, a storey to each pair. */
function brace(wall: Elevation, [l, r]: Span, storeys: readonly Span[]) {
  const { b } = wall;
  const middle = (l + r) / 2;
  b.use(STEEL);

  for (const [low, high] of storeys) {
    wall.block([l - 0.1, r + 0.1], [high, high + 0.24], 0.42, 0.14);

    for (const [foot, side] of [
      [l + 0.2, -1],
      [r - 0.2, 1],
    ]) {
      const line: Span[] = [
        [foot, low],
        [middle + side * 0.35, high],
      ];

      wall.band(side < 0 ? line : line.toReversed(), 0.24, 0.4, 0.16);
      wall.block(
        around(side < 0 ? l : r, 0.12),
        [low, high],
        0.38,
        0.14,
        "upright"
      );
    }
  }
}

function north(b: ModelBuilder) {
  const wall = new Elevation(b, [21.07, 14.02], [-31.07, -9.19]);

  const runs: Span[] = [
    [0.15, 9],
    [16.3, 40.95],
    [48.3, 56.95],
  ];

  for (const [l, r] of runs) {
    for (const y of [
      [9.3, 10.8],
      [5.5, 7.2],
    ] satisfies Span[])
      ribbon(wall, [l, r], y, {
        rooms: Math.round((r - l) / 3.23),
        panes: Math.round((r - l) / 0.8),
        frame: FRAME,
        wide: 0.05,
        bars: [y[0] + 0.55, y[0] + 1.1],
      });

    b.use(WHITE);
    bar(wall, [l, r], [7.2, 9.3], 0.1);
    bar(wall, [l, r], [4.1, 5.5], 0.1);
    bar(wall, [l, r], [10.8, 11], 0.16);
  }

  b.use(WHITE);

  for (const u of [
    2.98, 6.25, 19.1, 22.35, 25.55, 28.8, 32, 35.25, 38.45, 51.2, 54.4,
  ])
    for (const y of [
      [9.3, 10.8],
      [5.5, 7.2],
    ] satisfies Span[])
      patch(wall, around(u, 0.27), y, 0.1);

  // The ground floor either side of the towers.
  b.use(PALE);
  patch(wall, [0, 9], [-0.6, 4.1], 0.03);
  patch(wall, [48.3, 57], [-0.6, 4.1], 0.03);
  b.use(NAVY);
  patch(wall, [0.25, 2.7], [0.9, 3.6], 0.05);
  patch(wall, [51.6, 53.95], [0.7, 3.4], 0.05);
  ribbon(wall, [48.5, 50.9], [2, 3.7], { rooms: 1, panes: 3, frame: FRAME });

  for (const bay of [
    [2.98, 6.25],
    [54.3, 56.9],
  ] satisfies Span[])
    brace(wall, bay, [
      [0.1, 3.7],
      [4.2, 7.2],
    ]);

  towers(b);
  lowFront(b);
}

function towers(b: ModelBuilder) {
  const east = new Elevation(b, [15.66, 3.87], [9.15, 1.02]);
  b.use(PALE);
  patch(east, [1.4, 5.4], [0, 2.3], 0.04);
  b.use(SHADE);
  patch(east, [1.5, 5.3], [0.1, 2.2], 0.05);

  for (const [from, to] of [
    [
      [14.36, 7.01],
      [15.6, 4.16],
    ],
    [
      [-14.8, -5.85],
      [-13.59, -8.6],
    ],
  ] as const) {
    const side = new Elevation(b, [from[0], from[1]], [to[0], to[1]]);

    for (const y of [8.6, 5.2])
      ribbon(side, [1, 2.1], [y, y + 1.2], { rooms: 1, panes: 2 });
  }
}

/** What stands in front, one storey high. */
function lowFront(b: ModelBuilder) {
  const wall = new Elevation(b, [-1.1, -5.74], [-12.89, -10.92]);
  b.use(SHADE);
  bar(wall, [0, wall.length], [3.75, 4.12], 0.16);
  b.use(NAVY);
  patch(wall, [2.7, 6.7], [0.4, 3.1], 0.05);
  b.use(SHADE);
  patch(wall, [0.2, 2.6], [0.4, 0.55], 0.05);
  patch(wall, [6.9, 12.6], [0.4, 0.55], 0.05);

  const porch = new Elevation(b, [6.71, -2.34], [1.43, -4.56]);
  b.use(NAVY);
  patch(porch, [0.4, 5.4], [-0.2, 2.8], 0.05);
  ribbon(porch, [0.5, 5.3], [1.2, 2.7], { v: 0.07, rooms: 1, panes: 5 });
  b.use(WHITE);
  bar(porch, [-0.1, 5.8], [3, 3.34], 0.4);

  const side = new Elevation(b, [8.81, 1.86], [6.47, 0.72]);
  b.use(NAVY);
  patch(side, [0.3, 2.3], [-0.2, 2.3], 0.05);
}

function south(b: ModelBuilder) {
  const wall = new Elevation(b, [-34.68, -1.09], [17.47, 22.12]);
  const long = wall.length;

  const rows: Span[] = [
    [9.55, 10.85],
    [5.85, 7.65],
  ];

  for (const y of rows)
    ribbon(wall, [0.2, long - 0.2], y, {
      rooms: 18,
      panes: 72,
      frame: FRAME,
      wide: 0.05,
      bars: [y[0] + 0.6, y[0] + 1.15],
    });

  // Paler and further out over the middle than at the ends.
  b.use(SHADE);
  bar(wall, [0, 9.4], [7.65, 9.55], 0.08);
  bar(wall, [47.5, long], [7.65, 9.55], 0.08);
  b.use(WHITE);
  wall.block([9.4, 47.5], [7.65, 9.55], 0.3);
  wall.block([9.4, 47.5], [5.5, 5.75], 0.4);
  bar(wall, [0, long], [10.85, 11], 0.16);

  for (let i = 0; i < 17; i++) {
    const u = 3.2 + i * 3.17;
    b.use(u > 9 && u < 48 ? WHITE : SHADE);

    for (const y of rows) patch(wall, around(u, 0.25), y, 0.1);
  }

  // The storey under them is dark, down to where the ground falls away.
  b.use(SHADE);
  patch(wall, [0, long], [-6.2, 5.5], 0.03);

  for (const [l, r] of [
    [3.6, 6],
    [7.4, 9],
    [19.4, 24],
    [47.8, 50.4],
  ])
    ribbon(wall, [l, r], [2.4, 3.9], { rooms: 1, panes: 3, frame: FRAME });

  brace(wall, [28.5, 31.7], [[5.5, 8]]);
  brace(
    wall,
    [50.7, 53.9],
    [
      [0.2, 3.9],
      [4.4, 7.8],
    ]
  );

  // Its way in, up a stair from the lawn to a porch.
  b.use(PALE);
  wall.block([39.6, 40.9], [-1.5, 6.9], 0.9);
  b.use(WHITE);
  wall.block([39.8, 46.9], [6.9, 7.2], 2);
  wall.block([45.3, 45.55], [-2, 6.9], 1.9, 1.65, "upright");
  b.use(NAVY);
  patch(wall, [41.2, 45], [3.3, 6.3], 0.06);
  b.use(PALE);
  wall.block([36.6, 45.6], [2.9, 3.2], 1.9);

  for (let i = 0; i < 12; i++) {
    const u = 27.4 + i * 0.77;
    b.use(PALE);
    wall.block([u, u + 0.8], [-1.4 + i * 0.36, -1.1 + i * 0.36], 1.7, 0.3);
  }

  b.use(STEEL);

  for (const v of [0.35, 1.65])
    railing(b, [
      wall.at([27.4, -1.1, v]),
      wall.at([36.6, 3.15, v]),
      ...(v > 1 ? [wall.at([39.5, 3.2, v])] : []),
    ]);
}

export const masseyBlock2: Civic = {
  id: "massey-block-2",
  name: "Massey University, Block 2",
  osm: 25374040,
  site: [1748608.2, 5426194.9, 38.8],
  create: () => {
    const b = new ModelBuilder();
    north(b);
    south(b);

    return { solid: b.build() };
  },
};
