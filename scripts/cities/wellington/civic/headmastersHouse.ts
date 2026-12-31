import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { axes, sheet } from "./axes";
import {
  flat,
  type Grid,
  lid,
  skylight,
  stand,
  vent,
  walls,
  WHITE,
} from "./collegeRow";
import type { Elevation, Opening, Span } from "./elevation";
import { bar, patch } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The old headmaster's house by Wellington College's drive, where the school
// keeps its archives now: brick below and plaster above, under a tiled roof.
//
// The porch, its white columns on brick, the green front door and the bricks
// are off So technical restrictions' photo on Wikimedia Commons (2025). The
// rest was measured off the council's aerial photos and its 3D model (2022)
// and checked against its aerial photo of 2025: the roofs, the two bays with
// their metal hoods, and the upper windows on the north, east and south.
//
// Guessed: the lower windows on the east side and most of the west side,
// which are behind trees, and which windows are lit after dark.

const SITE = [1749084.7, 5426108.9, 21.2] as const;

const BRICK = 0x646464;
const PLASTER = 0xa0a0a0;
const TILES = 0x6a6a6a;
const RIDGES = 0x767676;
const HOOD = 0xa4a4a4;
const PAINT = 0x5c5c5c;
const DOOR = 0x505050;
const SOFFIT = 0x8a8a8a;

const DOWN = -3;
const UPPER = 2.92;
const TOP = 6.72;

/** The walls, and the roof's edges and ridge: west and east, north and south. */
const [WEST, EAST] = [-5.5, 5.95];
const [NORTH, SOUTH] = [-4.2, 7.75];
const EAVES = { west: -6.05, east: 6.5, north: -4.75, south: 8.4, y: 6.93 };

const RIDGE: readonly [Vec, Vec] = [
  [0.1, 1.15, 10.25],
  [0.1, 2.9, 10.25],
];

/** Where the back's let in, over the porch. */
const LET: Span = [-1, 0.9];
const PORCH: Span = [-0.95, 2.35];

/** A window of small panes in a white frame, with a sill. */
function casement(
  wall: Elevation,
  glass: PaneBuilder,
  hole: Opening,
  across: number,
  seed: number
) {
  const { b } = wall;
  const [l, r] = hole.u;
  const [low, high] = hole.y;

  b.use(WHITE);
  wall.surround(hole, 0.1, 0.07);
  wall.block([l - 0.14, r + 0.14], [low - 0.1, low], 0.14);
  wall.glaze(glass, hole, {
    v: 0.07,
    across,
    rise: (high - low) / Math.max(2, Math.round((high - low) / 0.36)),
    seed,
  });
}

function roof(b: ModelBuilder, grid: Grid) {
  const { west, east, north, south, y } = EAVES;
  const [near, far] = RIDGE;
  const over = y + ((far[2] - y) * (south - 7.4)) / (south - far[1]);

  const [nw, ne, se, sw]: Vec[] = [
    [west, north, y],
    [east, north, y],
    [east, south, y],
    [west, south, y],
  ];

  const [left, right]: Vec[][] = LET.map((u) => [
    [u, south, y],
    [u, 7.4, over],
  ]);

  b.use(TILES);

  for (const face of [
    [nw, ne, near],
    [ne, se, far, near],
    [sw, nw, near, far],
    [sw, left[0], left[1]],
    [sw, left[1], far],
    [left[1], right[1], far],
    [right[1], right[0], se],
    [right[1], se, far],
  ])
    sheet(
      b,
      face.map((p) => grid.at(...p))
    );

  // Its gutters, and boards under them.
  b.use(WHITE);

  for (const [p, q] of [
    [ne, nw],
    [nw, sw],
    [se, ne],
    [sw, left[0]],
    [right[0], se],
  ] as const) {
    const edge = grid.side(b, [p[0], p[1]], [q[0], q[1]]);
    bar(edge, [0, edge.length], [y - 0.16, y + 0.03], 0.02, -0.12);
  }

  // Under the eaves, all but where the back's let in.
  b.use(SOFFIT);
  grid.deck(b, [west, east], [north, 7.4], y - 0.14, false);
  grid.deck(b, [west, LET[0]], [7.4, south], y - 0.14, false);
  grid.deck(b, [LET[1], east], [7.4, south], y - 0.14, false);

  b.use(RIDGES);
  b.sides = 5;

  for (const [p, q] of [
    [near, far],
    [near, nw],
    [near, ne],
    [far, se],
    [far, sw],
  ] as const)
    b.cylinder(grid.at(...p), grid.at(...q), 0.09);

  skylight(
    b,
    grid,
    [-0.95, -0.4],
    [-1.75, -0.7],
    (_, v) => y + ((near[2] - y) * (v - north)) / (near[1] - north)
  );
  vent(b, grid, [-3.2, 3.3], 8.5, { radius: 0.13, tall: 0.9 });
  vent(b, grid, [1.9, 5.5], 8.7, { radius: 0.13, tall: 0.9 });
}

/** A bay on the lawn's side, under a hood of seamed metal. */
function bay(
  b: ModelBuilder,
  grid: Grid,
  glass: PaneBuilder,
  [right, left]: Span,
  out: number,
  seed: number
) {
  const line: Place[] = [
    [left, NORTH],
    [left - 0.8, out],
    [right + 0.8, out],
    [right, NORTH],
  ];

  for (let i = 1; i < line.length; i++) {
    const wall = grid.side(b, line[i - 1], line[i]);
    const { length } = wall;
    b.use(BRICK);
    patch(wall, [0, length], [DOWN, 1.42], 0);
    b.use(WHITE);
    patch(wall, [0, length], [1.42, 2.95], -0.02);
    bar(wall, [0, length], [1.36, 1.5], 0.08, -0.02);
    wall.glaze(
      glass,
      { u: [0.1, length - 0.1], y: [1.55, 2.8] },
      { v: 0.05, across: i === 2 ? 4 : 3, rise: 0.42, seed }
    );
  }

  const middle = (left + right) / 2;

  const edge = line.map(([u, v]): Vec => [
    middle + (u - middle) * 1.07,
    v === NORTH ? v : v - 0.14,
    2.93,
  ]);

  const top = line.map(([u], i): Vec => [
    middle + (u - middle) * (i % 3 ? 0.7 : 0.62),
    NORTH - 0.04,
    i % 3 ? 3.9 : 3.82,
  ]);

  for (let i = 1; i < line.length; i++) {
    const [p, q, s, t] = [edge[i - 1], edge[i], top[i], top[i - 1]];
    b.use(HOOD);
    sheet(
      b,
      [p, q, s, t].map((k) => grid.at(...k))
    );
    b.use(RIDGES);
    b.sides = 4;
    b.cylinder(grid.at(...p), grid.at(...t), 0.03);

    if (i === 2)
      for (const k of [0.33, 0.67]) {
        const between = (m: Vec, n: Vec): [number, number, number] => [
          m[0] + (n[0] - m[0]) * k,
          m[1] + (n[1] - m[1]) * k,
          m[2] + (n[2] - m[2]) * k,
        ];

        b.cylinder(grid.at(...between(p, q)), grid.at(...between(t, s)), 0.022);
      }

    const lip = grid.side(b, [p[0], p[1]], [q[0], q[1]]);
    b.use(WHITE);
    bar(lip, [0, lip.length], [2.84, 2.95], 0.02, -0.14);
  }
}

/** The way in: a dark door behind white columns that stand on brick. */
function porch(b: ModelBuilder, grid: Grid, glass: PaneBuilder) {
  const [west, east] = PORCH;
  const [inner, outer] = [6.6, 8.75];

  lid(b, grid, flat([west - 0.12, east + 0.12], [inner, outer], 3.14), 0.26, {
    top: 0x7c7c7c,
    under: WHITE,
  });

  const back = grid.side(b, [west, inner], [east, inner]);
  b.use(BRICK);
  patch(back, [0, back.length], [DOWN, 2.9], 0);

  for (const u of [west, east])
    grid.block(b, [u - 0.12, u + 0.12], [inner, 8.45], [DOWN, 2.9]);

  b.use(0x7c7c7c);
  grid.block(b, [west, east], [inner, 8.4], [DOWN, 0.02]);

  // The door has a narrow window beside it and a board over them both.
  b.use(WHITE);
  patch(back, [0.72, 2.28], [0.05, 2.25], 0.03);
  b.use(DOOR);
  back.block([1.28, 2.2], [0.1, 2.18], 0.07);
  b.use(PAINT);
  back.block([0.6, 2.6], [2.25, 2.55], 0.1);
  back.glaze(
    glass,
    { u: [0.78, 1.18], y: [0.7, 2.18] },
    { v: 0.1, across: 1, rise: 0.74, seed: 5, lit: 1 }
  );
  back.glaze(
    glass,
    { u: [1.42, 2.06], y: [1.3, 2.05] },
    { v: 0.13, across: 2, rise: 0.38, seed: 5, lit: 1 }
  );

  const front = grid.side(b, [west, 8.35], [east, 8.35]);
  const { length } = front;

  for (const [l, r] of [
    [0.02, 0.98],
    [length - 0.98, length - 0.02],
  ] as const) {
    b.use(BRICK);
    front.block([l, r], [DOWN, 0.82], 0.17, -0.17);
    b.use(PAINT);
    front.block([l - 0.03, r + 0.03], [0.82, 1], 0.22, -0.22);

    for (const u of [l + 0.2, r - 0.2]) {
      const ring = (y: number, radius: number) =>
        Array.from({ length: 8 }, (_, i): Vec => {
          const angle = (i * Math.PI) / 4;

          return front.at([
            u + Math.cos(angle) * radius,
            y,
            Math.sin(angle) * radius,
          ]);
        });

      b.use(0xc0c0c0);
      front.block([u - 0.15, u + 0.15], [1, 1.09], 0.15, -0.15);
      b.loft([ring(1.09, 0.12), ring(2.72, 0.095)], { caps: false });
      b.loft([ring(2.72, 0.13), ring(2.8, 0.15)], { caps: false });
      front.block([u - 0.16, u + 0.16], [2.8, 2.9], 0.16, -0.16);
    }
  }

  b.use(0x808080, 0xe0e0e0);
  grid.deck(b, [0.55, 0.85], [7.4, 7.7], 2.87, false);
}

/** The low wing behind, and the flat roof that's joined to it. */
function wing(b: ModelBuilder, grid: Grid, glass: PaneBuilder) {
  const [west, east] = [-6.1, -1.25];
  const [north, south] = [SOUTH, 11.95];
  const [middle, turn, y, top] = [-3.68, 9.6, 3.25, 4.75];

  b.use(BRICK);
  grid.block(b, [west + 0.4, east - 0.35], [north, south - 0.4], [DOWN, y]);
  b.use(TILES);

  for (const face of [
    [
      [west, north, y],
      [west, south, y],
      [middle, turn, top],
      [middle, north, top],
    ],
    [
      [east, north, y],
      [east, south, y],
      [middle, turn, top],
      [middle, north, top],
    ],
    [
      [west, south, y],
      [east, south, y],
      [middle, turn, top],
    ],
  ] as const)
    sheet(
      b,
      face.map(([u, v, h]) => grid.at(u, v, h))
    );

  b.use(SOFFIT);
  grid.deck(b, [west, east], [north, south], y - 0.05, false);
  b.use(WHITE);

  for (const [p, q] of [
    [
      [west, north],
      [west, south],
    ],
    [
      [west, south],
      [east, south],
    ],
    [
      [east, south],
      [east, north],
    ],
  ] as const) {
    const edge = grid.side(b, [...p], [...q]);
    bar(edge, [0, edge.length], [y - 0.14, y + 0.02], 0.02, -0.1);
  }

  const side = grid.side(b, [east - 0.35, south - 0.4], [east - 0.35, north]);
  casement(side, glass, { u: [0.5, 1.9], y: [1.15, 2.4] }, 3, 31);

  lid(b, grid, flat([-6, -1.5], [11.6, 13.85], 2.78), 0.2, { top: 0x969696 });
  b.use(PLASTER);
  grid.block(b, [-5.8, -1.7], [11.5, 13.7], [DOWN, 2.6]);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const grid = axes(90 + 15.2);

  roof(b, grid);

  // Round the outside, but for the back.
  const front = grid.side(b, [EAST, NORTH], [WEST, NORTH]);
  const drive = grid.side(b, [EAST, SOUTH], [EAST, NORTH]);
  const trees = grid.side(b, [WEST, NORTH], [WEST, SOUTH]);
  const back = grid.side(b, [WEST, SOUTH], [EAST, SOUTH]);
  const inset = grid.side(b, [LET[0], 6.9], [LET[1], 6.9]);

  for (const wall of [front, drive, trees]) {
    const { length } = wall;
    b.use(BRICK);
    patch(wall, [0, length], [DOWN, UPPER], 0);
    b.use(PLASTER);
    patch(wall, [0, length], [UPPER, TOP + 0.1], 0.03);
    bar(wall, [-0.03, length + 0.03], [UPPER - 0.06, UPPER + 0.08], 0.09, 0);
  }

  const along = (u: number) => u - WEST;

  for (const span of [
    [0, along(PORCH[0])],
    [along(PORCH[1]), back.length],
  ] as const) {
    b.use(BRICK);
    patch(back, span, [DOWN, UPPER], 0);
  }

  b.use(PLASTER);
  patch(back, [0, along(LET[0])], [UPPER, TOP + 0.1], 0.03);
  patch(back, [along(LET[1]), back.length], [UPPER, TOP + 0.1], 0.03);
  patch(inset, [0, inset.length], [UPPER, 7.4], 0);

  for (const [u, way] of [
    [LET[0], 1],
    [LET[1], -1],
  ] as const)
    walls(
      b,
      grid,
      [
        [u, 6.85, 7.2],
        [u, SOUTH + 0.03, TOP + 0.1],
        [u - way * 0.05, SOUTH, TOP + 0.1],
        [u - way * 0.05, 6.85, 7.2],
      ],
      UPPER
    );

  const upper: Span = [4.68, 6.2];

  for (const [i, u] of [4.05, 0.15, -2.95].entries()) {
    const half = i === 1 ? 0.82 : 0.5;
    casement(
      front,
      glass,
      { u: [EAST - u - half, EAST - u + half], y: upper },
      i === 1 ? 5 : 3,
      50 + i
    );
  }

  for (const [i, v] of [5.8, 2.25, -1.4].entries()) {
    const u = SOUTH - v;
    casement(drive, glass, { u: [u - 0.72, u + 0.72], y: upper }, 4, 60 + i);
    casement(
      drive,
      glass,
      { u: [u - 0.72, u + 0.72], y: [0.95, 2.4] },
      4,
      66 + i
    );
  }

  for (const [i, u] of [2.6, 7.4].entries()) {
    casement(trees, glass, { u: [u - 0.6, u + 0.6], y: upper }, 3, 70 + i);
    casement(
      trees,
      glass,
      { u: [u - 0.6, u + 0.6], y: [0.95, 2.4] },
      3,
      76 + i
    );
  }

  casement(inset, glass, { u: [0.25, 1.6], y: [4.35, 6.4] }, 3, 80);

  bay(b, grid, glass, [1.95, 5.55], -5.4, 90);
  bay(b, grid, glass, [-4.6, -0.95], -5.6, 95);
  porch(b, grid, glass);
  wing(b, grid, glass);

  // Downpipes at the corners.
  b.use(WHITE);

  for (const [u, v] of [
    [EAST + 0.08, NORTH - 0.08],
    [WEST - 0.08, NORTH - 0.08],
    [3.3, SOUTH + 0.1],
  ] as const)
    stand(b, grid, [u, v], [DOWN, TOP + 0.1], 0.045);

  return { solid: b.build(), glass: glass.build() };
}

export const headmastersHouse: Civic = {
  id: "headmasters-house",
  name: "Headmaster's House, Wellington College",
  osm: 640753907,
  site: [...SITE],
  instead: "building",
  create,
};
