import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import {
  classrooms,
  DOWN,
  felt,
  flat,
  gableEnd,
  type Grid,
  lid,
  row,
  skylight,
  slots,
  stand,
  walls,
  WHITE,
} from "./collegeRow";
import { Elevation, type Span } from "./elevation";
import { around, bar, patch } from "./officeFronts";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The library at Wellington College: a tall white hall of 2003 with a low
// brick classroom wing along each side of it, at the east end of the row.
//
// The plan, the roofs' heights, the north wing's bays and the hall's windows
// were measured off the council's aerial photos and its 3D model (2022), and
// checked against its aerial photo of 2025. How the classrooms' walls are put
// together is off So technical restrictions' photo of the maths block on
// Wikimedia Commons (2025), which is built the same way.
//
// Guessed: the wall under the east verandah, which is in the dark in every
// photo I found, and the south wall, which is behind trees. So are which
// windows are lit after dark.

const SITE = [1749179.8, 5425958.4, 26.2] as const;

const HALL = 0xacacac;
const CLOTH = 0x909090;

/** The hall's roof: its edges, and its ridge. */
const EAVES = 6;
const RIDGE = 7.63;
const MIDDLE = -0.78;
const HALF = 9.27;

const roofAt = (v: number) =>
  RIDGE - ((RIDGE - EAVES) * Math.abs(v - MIDDLE)) / HALF;

/** A window of two lights by two, in a white frame. */
function lights(
  wall: Elevation,
  [u, y]: Span,
  [wide, tall]: Span,
  seed: number
) {
  wall.b.use(WHITE);
  patch(wall, around(u, wide / 2 + 0.09), [y - 0.09, y + tall + 0.09], 0.02);

  for (const up of [0, 0.53])
    slots(
      wall,
      around(u, wide / 2),
      [y + tall * up, y + tall * (up + 0.47)],
      wide / 2,
      wide * 0.44,
      seed
    );
}

function hall(b: ModelBuilder, grid: Grid) {
  const [west, east] = [21.35, 54.85];
  const [north, south] = [MIDDLE - HALF + 0.45, MIDDLE + HALF - 0.45];

  b.use(HALL);
  walls(b, grid, [
    [west, north, roofAt(north) - 0.1],
    [west, MIDDLE, RIDGE - 0.1],
    [west, south, roofAt(south) - 0.1],
    [east, south, roofAt(south) - 0.1],
    [east, MIDDLE, RIDGE - 0.1],
    [east, north, roofAt(north) - 0.1],
  ]);

  for (const side of [-1, 1])
    lid(
      b,
      grid,
      [
        [20.9, MIDDLE, RIDGE],
        [55.4, MIDDLE, RIDGE],
        [55.4, MIDDLE + side * HALF, EAVES],
        [20.9, MIDDLE + side * HALF, EAVES],
      ],
      0.26,
      {},
      [0]
    );

  for (const u of [29.25, 35.65, 42.05])
    for (const [near, far] of [
      [-2.85, -1.25],
      [0.1, 1.7],
    ] as const)
      skylight(b, grid, [u, u + 3.3], [near, far], (_, v) => roofAt(v), 5);

  // Along the two sides, small windows in pairs of pairs.
  const sides = [
    [
      grid.side(b, [east, north], [west, north]),
      east,
      [52.1, 51.3, 50.2, 49.4, 45, 44.2, 43.1, 42.3, 38.6, 37.8, 36.7, 35.9],
      [32.2, 31.4, 30.3, 29.5, 24, 23.2],
    ],
    [
      grid.side(b, [west, south], [east, south]),
      west,
      [22.2, 23, 29.3, 30.1, 31.1, 31.9, 35.6, 36.4, 37.4, 38.2],
      [41.9, 42.7, 43.7, 44.5, 48.1, 48.9, 49.9, 50.7],
    ],
  ] as const;

  for (const [wall, from, first, rest] of sides)
    for (const u of [...first, ...rest])
      lights(wall, [Math.abs(u - from), 4.62], [0.62, 0.62], Math.round(u / 3));

  const gables = [
    [
      grid.side(b, [west, north], [west, south]),
      north,
      [
        [-4.2, 4.5, 1.45],
        [-0.78, 4.5, 1.45],
        [2.65, 4.5, 1.45],
      ],
    ],
    [
      grid.side(b, [east, south], [east, north]),
      south,
      [
        [3.2, 4.65, 1.1],
        [-0.85, 4.65, 1.1],
        [-3.15, 4.65, 1.1],
        [-8.1, 3.7, 0.85],
      ],
    ],
  ] as const;

  for (const [wall, from, windows] of gables)
    for (const [v, y, size] of windows)
      lights(wall, [Math.abs(v - from), y], [size, size], Math.round(v * 3));
}

/** The lean-to along the hall's east end, on posts. */
function verandah(b: ModelBuilder, grid: Grid, glass: PaneBuilder) {
  const [north, south] = [-10.1, 11.35];

  lid(b, grid, flat([54.9, 57.75], [north, south], 3.5, 3.36), 0.2);

  for (const [from, to] of [
    [-3.5, -1.05],
    [2.4, 5.1],
  ] as const)
    lid(b, grid, flat([55.5, 57.7], [from, to], 3.5, 3.39), 0.01, {
      top: CLOTH,
    });

  b.use(WHITE);

  for (let i = 0; i < 7; i++)
    stand(b, grid, [57.55, -9.75 + i * 3.03], [-1, 3.2], 0.055);

  const wall = grid.side(b, [54.87, 8.4], [54.87, -9.9]);

  for (let i = 0; i < 6; i++) {
    const u = 0.35 + i * 3.03;
    const door = i === 1 || i === 4;

    wall.glaze(
      glass,
      { u: [u, u + 2.4], y: [door ? 0 : 0.85, 2.5] },
      { v: 0.06, across: 2, seed: 40 + i }
    );
    b.use(WHITE);
    bar(wall, [u - 0.06, u + 2.46], [2.5, 2.6], 0.08, 0);
  }
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const grid = row([...SITE]);

  // The north wing, under one flat roof.
  lid(b, grid, flat([21.2, 54.9], [-18.45, -9.8], 4.3), 0.3);
  classrooms(grid.side(b, [54.45, -17.6], [21.2, -17.6]), glass, {
    from: 54.45,
    bays: [
      { at: [51.6, 48.6] },
      { at: [43.85, 42.75], kind: "door" },
      { at: [39.4, 36.4] },
      { at: [30.3, 27.3] },
    ],
    benches: [
      [54.2, 52],
      [48.2, 45.7],
      [35.4, 31.5],
    ],
    eaves: 4,
    seed: 100,
  });
  gableEnd(grid.side(b, [54.45, -9.8], [54.45, -17.6]), [4.1, 4.1]);
  b.use(WHITE);
  patch(grid.side(b, [54.47, -9.8], [54.47, -17.7]), [0, 7.9], [3.5, 4.1], 0);
  b.use(WHITE);
  patch(grid.side(b, [21.22, -18.4], [21.22, -9.8]), [0, 8.6], [DOWN, 4.1], 0);

  hall(b, grid);
  verandah(b, grid, glass);

  // Between the hall and the south wing, a low dark roof.
  felt(b, grid, [20.5, 56], [8.3, 11.5], 3.47);

  lid(
    b,
    grid,
    [
      [21, 11.4, 4.58],
      [55.1, 11.4, 4.58],
      [55.1, 19.95, 4.3],
      [21, 19.95, 4.3],
    ],
    0.32
  );
  b.use(WHITE);

  const clear = grid.side(b, [54.7, 11.55], [21.3, 11.55]);
  patch(clear, [0, 33.4], [3.4, 4.3], 0);
  slots(clear, [0.2, 33.2], [3.8, 4.15], 1.52, 1.15, 160);

  gableEnd(grid.side(b, [54.7, 19.2], [54.7, 11.55]), [4.1, 4.3]);
  b.use(WHITE);
  patch(grid.side(b, [54.72, 19.2], [54.72, 11.55]), [0, 7.65], [3.45, 4.1], 0);
  patch(grid.side(b, [21.3, 11.55], [21.3, 19.2]), [0, 7.65], [DOWN, 4.2], 0);

  // Behind the trees: taken to be as the maths block's is.
  classrooms(grid.side(b, [21.3, 19.2], [54.7, 19.2]), glass, {
    from: 21.3,
    bays: [{ at: [24, 27] }, { at: [33, 36] }, { at: [42, 45] }],
    eaves: 4,
    seed: 130,
  });

  return { solid: b.build(), glass: glass.build() };
}

export const collegeLibrary: Civic = {
  id: "college-library",
  name: "Wellington College, Library Block",
  osm: 640750726,
  site: [...SITE],
  instead: "building",
  create,
};
