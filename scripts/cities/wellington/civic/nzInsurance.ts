import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { course, moved } from "./cubaParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { around, patch, post } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The New Zealand Insurance Building of 1937 on the corner of Featherston and
// Johnston Streets, by Gummer and Ford, and Agriculture House after that: long
// bands of cream plaster round a cut-off corner, over a foot of polished brown
// granite. It's a front on the council's block, whose outline and heights it
// has. No photo from the street turned up, so the bands, the windows and the
// two storeys set back are all off the council's pictures from the air (2022),
// which also show the columns, flagpoles and canopy at the bar's door. What's
// under the canopy is guessed. The corner is cut off here; in life it's a
// little rounded.

const CREAM = 0x9c;
const PLASTER = 0x72;
const GRANITE = 0x58;
const STEEL = 0x48;

const grey = (tone: number) => tone * 0x010101;

/** How far out the walls between the bands are, and the bands. */
const WALL = 0.18;
const BAND = 0.36;

/** Clear of the block's own walls, which aren't quite flat. */
const CLEAR = 0.14;

/**
 * Round the lower storeys from the back of the building's north end, where
 * they're drawn out a little, past the foot of the block's upper ones.
 */
const ROUND = moved(
  [
    [-3.8, -13.8],
    [-12.2, -17.58],
    [-18.6, -3.9],
    [-17.85, -1.4],
    [7.9, 10.1],
  ],
  CLEAR
);

/** And round the two over them, which stand back at the ends. */
const OVER = moved(
  [
    [-4.2, -13.9],
    [-8.9, -16],
    [-14, -13.8],
    [-17.65, -5.4],
    [-16.1, -0.7],
    [7.9, 10.1],
  ],
  CLEAR
);

/** The storeys' windows, between one band and the next. */
const STOREYS: Span[] = [
  [6.5, 8.6],
  [10.1, 12.1],
  [13.7, 15.7],
  [17.3, 19.3],
  [20.9, 22.9],
];

const UPPER: Span[] = [
  [24.5, 26.2],
  [27.9, 29.7],
];

/** Along Featherston Street and along Johnston Street, from the left. */
const FEATHERSTON: Span[] = [
  [1.4, 3],
  [5.2, 11.7],
  [13.7, 14.9],
];

const JOHNSTON: Span[] = [
  [0.27, 1.47],
  [3.47, 6.27],
  [7.47, 10.27],
  [11.47, 14.27],
  [15.47, 18.27],
  [19.47, 22.27],
  [24.67, 25.97],
];

/** How far walls run on past their ends, to meet at the corners. */
const LAP: Span = [0.1, 0.1];
const SQUARE: Span = [WALL, 0.1];

const across = ([l, r]: Span) => Math.max(2, Math.round((r - l) / 0.68));

function band(b: ModelBuilder, line: Place[], [low, high]: Span) {
  b.use(grey(CREAM));
  course(b, line, [
    [WALL, low],
    [BAND + 0.08, low],
    [BAND + 0.08, low + 0.16],
    [BAND, low + 0.22],
    [BAND, high - 0.22],
    [BAND + 0.08, high - 0.16],
    [BAND + 0.08, high],
    [-0.1, high],
  ]);
}

function storey(
  wall: Elevation,
  glass: PaneBuilder,
  y: Span,
  windows: readonly Span[],
  lap: Span = LAP
) {
  const holes = windows.map((u): Opening => ({ u, y }));

  wall.b.use(grey(PLASTER));
  wall.skin([-lap[0], wall.length + lap[1]], y, WALL, holes);

  for (const hole of holes)
    wall.glaze(glass, hole, {
      v: 0.07,
      across: across(hole.u),
      rise: 1.35,
      lit: 0.35,
      glow: 0x78,
    });
}

/** The granite at the foot of a wall, its windows hooded in white. */
function foot(
  wall: Elevation,
  glass: PaneBuilder,
  windows: readonly Span[],
  y: Span
) {
  const holes = windows.map((u): Opening => ({ u, y }));

  for (const hole of holes) {
    wall.glaze(glass, hole, {
      v: 0.1,
      across: across(hole.u),
      rise: 1.7,
      lit: 0.7,
      glow: 0x90,
    });

    wall.b.use(grey(CREAM));
    wall.block(
      [hole.u[0] - 0.15, hole.u[1] + 0.15],
      [y[1], y[1] + 0.16],
      WALL + 0.22,
      WALL
    );
  }

  return holes;
}

/** The bar's door on Featherston Street, between two columns. */
function door(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;

  wall.glaze(
    glass,
    { u: [5.4, 11.3], y: [2.7, 5.3] },
    { v: 0.07, across: 6, lit: 1, glow: 0x70 }
  );
  wall.glaze(
    glass,
    { u: [5.4, 11.3], y: [-0.2, 2.6] },
    { v: 0.07, across: 6, lit: 1, glow: 0xa0 }
  );

  b.use(grey(CREAM));

  for (const u of [6.5, 10.1]) post(wall, [u, 0.28], [-0.6, 5.3], 0.27);

  // A canopy edged in white.
  b.use(grey(0x60));
  wall.block([4.2, 11.6], [2.42, 2.62], 1.7, WALL);
  b.use(grey(0xb4));
  wall.block([4.15, 11.65], [2.36, 2.7], 1.82, 1.7);

  // Flags hang from two poles over it.
  b.use(grey(0xa0));

  for (const u of [6.4, 10.2])
    b.cylinder(wall.at([u, 6.9, 0.1]), wall.at([u, 9.6, 2]), 0.045);
}

function build() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const [back, north, west, south, east] = ROUND;
  const featherston = new Elevation(b, north, west);
  const johnston = new Elevation(b, south, east);
  const corner = new Elevation(b, west, south);

  for (const y of STOREYS) {
    storey(featherston, glass, y, FEATHERSTON, SQUARE);
    storey(johnston, glass, y, JOHNSTON);
    storey(corner, glass, y, []);
  }

  // Only the top of its narrow north end clears the building next door.
  storey(
    new Elevation(b, back, north),
    glass,
    STOREYS[4],
    [[5, 6.2]],
    [0, WALL]
  );

  STOREYS.forEach(([, low], i) => {
    band(b, i > 2 ? ROUND : ROUND.slice(1), [
      low,
      STOREYS[i + 1]?.[0] ?? UPPER[0][0],
    ]);
  });

  const upper = OVER.slice(1).map((q, i) => new Elevation(b, OVER[i], q));

  const windows: Span[][] = [
    [[1.9, 3.1]],
    [[2.1, 3.3]],
    [[1.2, 7.7]],
    [],
    JOHNSTON.slice(1, 6).map(([l, r]): Span => [l - 1.89, r - 1.89]),
  ];

  for (const y of UPPER)
    upper.forEach((wall, i) => storey(wall, glass, y, windows[i]));

  band(b, OVER, [26.2, 27.9]);
  band(b, OVER, [29.7, 31.12]);

  // Small square grilles in the bands, one at each end of each.
  b.use(grey(STEEL));

  for (const y of [9.35, 12.9, 16.5, 20.1])
    for (const [wall, places] of [
      [featherston, [2.2, 14.3]],
      [johnston, [0.87, 25.3]],
    ] as const)
      for (const u of places)
        patch(wall, around(u, 0.33), around(y, 0.33), BAND + 0.02);

  // The granite, and the ledge over it.
  const granite = foot(
    featherston,
    glass,
    [
      [1.6, 2.8],
      [13.7, 14.8],
    ],
    [2.5, 4.4]
  );

  const windowsBelow = foot(johnston, glass, JOHNSTON, [2.1, 5]);

  b.use(grey(GRANITE));
  featherston.skin([-WALL, featherston.length + LAP[1]], [-2, 6.1], WALL, [
    ...granite,
    { u: [5.4, 11.3], y: [-0.4, 5.3] },
  ]);
  johnston.skin([-LAP[0], johnston.length], [-2, 6.1], WALL, windowsBelow);
  corner.skin([-LAP[0], corner.length + LAP[1]], [-2, 6.1], WALL, []);
  b.use(grey(CREAM));
  course(b, ROUND.slice(1), [
    [WALL, 6.08],
    [BAND, 6.14],
    [BAND, 6.5],
    [WALL, 6.5],
  ]);
  door(featherston, glass);

  return { solid: b.build(), glass: glass.build() };
}

export const nzInsurance: Civic = {
  id: "nz-insurance",
  name: "New Zealand Insurance Building",
  osm: 260393628,
  site: [1748860.3, 5428314.4, 1.7],
  create: build,
};
