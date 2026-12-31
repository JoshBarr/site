import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { boards } from "./chapelParts";
import { sashes, scroll } from "./cubaParts";
import { Elevation, head, type Opening, type Span } from "./elevation";
import { footway } from "./ghuzneeParts";
import { around, patch } from "./officeFronts";
import type { Place } from "./plan";
import {
  crown,
  sideDoors,
  sideWindows,
  signboard,
  strip,
} from "./riddifordMiddle";
import { lean } from "./riddifordRow";
import { PaneBuilder } from "./shapes";
import { lamps, posts, returns, shade, shopRow } from "./upperCubaParts";
import type { Civic } from "./types";

// 141 Riddiford Street, on the corner of Green Street: a timber shop with two
// round-headed windows under a parapet that curves up to its middle, now the
// record and clothes shop Recidivist.
//
// The council's block is behind it, less the verandah. The front's off Charles
// Fearnley's photo of 1977 at Wellington City Libraries, and its paint off
// Alixun's of April 2025 on Panoramax. The side on Green Street is off the
// council's aerial photos (2022).
//
// Guessed: the shop's own front, in the verandah's shade in every photo, and
// the sashes' panes on the side.

const BOARDS = 0xaeaeae;
const TRIM = 0x545454;
const PALE = 0xb8b8b8;

/** The front, a little out from the council's and in line with next door. */
const START: Place = [-13.49, -0.67];
const END: Place = [-12.08, 5.93];

const EAVES = 7.7;
const EDGE = 2.3;

const ground = (u: number) => -0.5 + u * 0.01;

/** Half of the parapet's line, from its middle out. */
const CURVE: Span[] = [
  [0, 9.42],
  [1.02, 9.42],
  [1.05, 9.2],
  [1.13, 9.06],
  [1.24, 8.98],
  [1.78, 8.95],
  [1.88, 8.72],
  [2.04, 8.54],
  [2.3, 8.42],
  [3.14, 8.4],
];

function top(wall: Elevation) {
  const { b, length } = wall;
  const middle = length / 2;

  crown(
    wall,
    [
      ...CURVE.slice(1)
        .reverse()
        .map(([u, y]): Span => [middle - u, y]),
      ...CURVE.slice(1).map(([u, y]): Span => [middle + u, y]),
    ],
    EAVES,
    [-0.02, -0.3],
    { tone: PALE, cap: TRIM }
  );

  for (const u of [0.17, length - 0.17]) {
    b.use(PALE);
    wall.block(around(u, 0.17), [EAVES, 8.52], 0.1, -0.36);
    b.use(TRIM);
    patch(wall, around(u, 0.07), [EAVES + 0.2, 8.36], 0.106);
    wall.block(around(u, 0.23), [8.52, 8.62], 0.17, -0.42);
  }

  // The cornice, with its gutter, on small brackets.
  b.use(TRIM);
  wall.moulding(
    [0, length],
    [
      [0, EAVES - 0.3],
      [0.05, EAVES - 0.3],
      [0.05, EAVES - 0.2],
      [0.34, EAVES - 0.1],
      [0.42, EAVES + 0.02],
      [0, EAVES + 0.06],
    ]
  );

  b.use(0x7c7c7c);
  wall.block([0, length], [EAVES - 0.04, EAVES + 0.06], 0.45, 0.36);
  b.use(TRIM);

  for (let i = 0; i < 6; i++)
    wall.block(
      around(0.95 + ((length - 1.9) * i) / 5, 0.05),
      [EAVES - 0.32, EAVES - 0.12],
      0.26,
      0.04,
      "hung"
    );

  for (const u of [0.17, length - 0.17]) {
    strip(wall, u, 0.15, [4.6, 6.72], {
      tone: PALE,
      panel: shade(PALE, 0.72),
    });
    b.use(TRIM);
    wall.block(around(u, 0.2), [6.72, 6.82], 0.14);

    for (const side of [-0.09, 0.09])
      scroll(wall, u + side, [6.82, EAVES - 0.08], 0.05, 0.38, 0.05);
  }
}

/** A round-headed sash between two strips, with a hood and a keystone. */
function lancet(
  wall: Elevation,
  glass: PaneBuilder,
  hole: Opening,
  seed: number
) {
  const { b } = wall;
  const [l, r] = hole.u;
  const line = head(hole);
  const spring = line[0][1];
  sashes(wall, glass, hole, {
    v: -0.12,
    paint: 0xb0b0b0,
    meet: 0.48,
    seed,
    lit: 0.55,
  });
  b.use(PALE);
  wall.band(line, 0.17, 0.1);
  b.use(TRIM);
  wall.band(
    line.map(([u, y]): Span => {
      const middle = (l + r) / 2;
      const k = 1 + 0.17 / ((r - l) / 2);

      return [middle + (u - middle) * k, spring + (y - spring) * k];
    }),
    0.05,
    0.15
  );
  wall.block(
    around((l + r) / 2, 0.08),
    [hole.y[1] - 0.02, hole.y[1] + 0.32],
    0.19
  );

  for (const u of [l - 0.1, r + 0.1]) {
    b.use(PALE);
    wall.block(around(u, 0.09), [hole.y[0] - 0.1, spring - 0.1], 0.09);
    wall.block(around(u, 0.12), [hole.y[0] - 0.1, hole.y[0] + 0.32], 0.12);
    b.use(TRIM);
    patch(wall, around(u, 0.035), [hole.y[0] + 0.45, spring - 0.2], 0.096);
    patch(wall, around(u, 0.05), [hole.y[0], hole.y[0] + 0.22], 0.126);
    wall.block(around(u, 0.13), [spring - 0.1, spring], 0.15);
  }

  wall.block([l - 0.3, r + 0.3], [hole.y[0] - 0.2, hole.y[0] - 0.1], 0.17);
}

/** The side on Green Street: the windows and doors the city's own lacks. */
function side(b: ModelBuilder, glass: PaneBuilder) {
  const wall = new Elevation(b, [-12.06, 6], [4.41, 2.55]);
  sideWindows(
    wall,
    glass,
    [
      { u: [6.3, 7], y: [5.2, 7] },
      { u: [7.2, 7.9], y: [5.2, 7] },
      { u: [13.4, 14.05], y: [1.4, 3.4] },
      { u: [14.3, 14.95], y: [1.4, 3.4] },
    ],
    { paint: 0xc0c0c0, sill: 0xb0b0b0, lit: 0.6 }
  );
  sideDoors(
    wall,
    [
      { u: [12.1, 12.75], y: [0.45, 2.65] },
      { u: [15.7, 16.35], y: [0.45, 2.65] },
    ],
    [TRIM, 0x747474]
  );
  b.use(0xb0b0b0);
  wall.block([-0.02, 0.14], [-0.6, 7.3], 0.05);
  b.use(0x4c4c4c);
  wall.block([0.3, 11.6], [-0.6, 0.45], 0.04, 0, "all");
  // The downpipe at the corner.
  b.use(0x8c8c8c);
  wall.block([0.36, 0.45], [0.45, 7.35], 0.11, 0, "upright");
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const wall = new Elevation(b, START, END);
  const { length } = wall;

  const holes = [1.95, 4.8].map((u): Opening => ({
    u: around(u, 0.37),
    y: [4.95, 7],
    rise: 0.37,
  }));

  b.use(BOARDS);
  wall.skin([0, length], [4.2, EAVES], 0, holes, -0.17);
  boards(wall, [4.2, EAVES - 0.3], () => [0.3, length - 0.3], {
    paint: shade(BOARDS, 0.72),
    every: 0.2,
    skip: holes.map(({ u, y }) => ({
      u: [u[0] - 0.2, u[1] + 0.2],
      y: [y[0] - 0.2, y[1] + 0.3],
    })),
  });

  for (const [i, hole] of holes.entries())
    lancet(wall, glass, hole, 61 + i * 7);
  top(wall);
  returns(wall, BOARDS, [-0.8, EAVES + 0.05]);

  shopRow(
    wall,
    glass,
    [
      { u: [0.4, 2.55], across: 2, over: 3 },
      { u: [2.8, 3.8], door: true, across: 1, over: 1 },
      { u: [4.05, length - 0.3], across: 2, over: 3 },
    ],
    {
      foot: ground,
      top: 3.1,
      up: 4.2,
      line: 2.4,
      tone: 0x5c5c5c,
      frame: 0x484848,
      riser: 0.55,
      glow: 0x98,
      seed: 141,
    }
  );

  lean(wall, [0, length], {
    high: 4.3,
    low: 3.72,
    reach: EDGE,
    paint: 0x6c6c6c,
    gutter: 0x4c4c4c,
    beam: 0x4c4c4c,
    deep: 0.1,
  });
  signboard(wall, [0, length], [3, 3.66], EDGE + 0.06, 0x464646);

  // The board goes on round the corner to the wall.
  const turn = new Elevation(
    b,
    wall.place(length, EDGE),
    wall.place(length, 0)
  );

  signboard(turn, [0, turn.length], [3, 3.66], 0.03, 0x464646);

  b.use(0x8a8a8a);
  posts(wall, [0.15, 2.3, 4.5, length - 0.1], EDGE - 0.08, ground, 3.55);
  lamps(wall, [0.4, length - 0.4], 3.6, 1.1, 2.4);
  side(b, glass);

  return { solid: b.build(), glass: glass.build() };
}

export const recidivist: Civic = {
  id: "recidivist",
  name: "141 Riddiford Street",
  osm: 561924283,
  site: [1748965.5, 5425052.7, 20.8],
  // Its verandah.
  gone: [
    {
      outline: footway(
        [
          [-13.3, -1],
          [-11.7, 6.5],
        ],
        3.4
      ),
      high: 4.1,
    },
  ],
  create,
};
