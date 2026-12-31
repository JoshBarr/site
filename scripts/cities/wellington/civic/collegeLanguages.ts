import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { axes } from "./axes";
import {
  BRICK,
  DARK,
  flat,
  type Grid,
  IRON,
  lid,
  PANEL,
  stand,
  STEEL,
  walls,
  WHITE,
} from "./collegeRow";
import type { Elevation, Span } from "./elevation";
import { around, bar, patch } from "./officeFronts";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The language block at Wellington College: two floors of classrooms between
// brick ends, with a steel balcony all along the side towards the school.
//
// The balcony, its posts on brick feet, its stair, the glass behind it and
// the slope of the roof are off So technical restrictions' photos on Wikimedia
// Commons (2025). Sizes, the posts' places, the brick north end and the
// windows down the west side were measured off the council's aerial photos
// and its 3D model (2022), and checked against its aerial photo of 2025.
//
// Guessed: the lower windows on the west side, which are behind trees, how
// the glass is split up, and which windows are lit after dark. The papers on
// the windows are left out.

const SITE = [1749076.7, 5426011.7, 26.2] as const;

const DOWN = -4.6;
const GROUND = -2.75;
const FLOOR = 0.55;

const CREAM = 0xa8a8a8;
const RAIL = 0x545454;
const DOOR = 0x5a5a5a;
const FOOT = 0x6c6c6c;
const CONCRETE = 0x909090;

/** Along the building, north to south. */
const NORTH = -20.3;
const SOUTH = 15.7;
const STEP = 7.4;

/** Across it: the wall behind the balcony, its posts, and the roofs' edges. */
const WALL = 2.95;
const POST = 5.55;
const EDGE = 6.6;

const POSTS = [15.4, 12.1, 8.85, 5.5, 2.15, -1.5, -5.15, -8.85, -12.55, -16.2];

const roofAt = (u: number) => 4.42 + (u + 9.2) * 0.102;

/** Upright bars and a rail between two places, along, south and up. */
function railing(b: ModelBuilder, grid: Grid, p: Vec, q: Vec, every = 0.2) {
  const wall = grid.side(b, [p[0], p[1]], [q[0], q[1]]);
  const { length } = wall;
  const at = (u: number) => p[2] + ((q[2] - p[2]) * u) / length;
  b.use(RAIL);

  for (const y of [0.08, 1])
    wall.face(
      [
        [0, at(0) + y, 0],
        [length, at(length) + y, 0],
        [length, at(length) + y + 0.06, 0],
        [0, at(0) + y + 0.06, 0],
      ],
      [0, 0, 1]
    );

  const n = Math.max(1, Math.round(length / every));

  for (let i = 0; i <= n; i++) {
    const u = (length * i) / n;
    patch(wall, around(u, 0.016), [at(u) + 0.1, at(u) + 1.02], 0);
  }
}

/** A flight of steps between two landings, its strings and rails with it. */
function flight(
  b: ModelBuilder,
  grid: Grid,
  top: readonly [Vec, Vec],
  foot: readonly [Vec, Vec]
) {
  const n = Math.round((top[0][2] - foot[0][2]) / 0.18);

  const between = (p: Vec, q: Vec, t: number): Vec => [
    p[0] + (q[0] - p[0]) * t,
    p[1] + (q[1] - p[1]) * t,
    p[2] + (q[2] - p[2]) * t,
  ];

  for (let i = 0; i < n; i++) {
    const [near, far] = [i / n, (i + 1) / n];
    const y = top[0][2] - ((i + 1) * (top[0][2] - foot[0][2])) / n;

    const tread = [
      between(top[0], foot[0], near),
      between(top[1], foot[1], near),
      between(top[1], foot[1], far),
      between(top[0], foot[0], far),
    ].map(([u, v]): Vec => [u, v, y]);

    lid(b, grid, tread, 0.09, { top: CONCRETE, edge: RAIL, under: RAIL });
  }

  for (const side of [0, 1] as const) {
    railing(b, grid, top[side], foot[side]);
    railing(b, grid, foot[side], top[side], 20);
  }
}

/** One floor of the front: dark glass from floor to ceiling, and doors. */
function storey(
  front: Elevation,
  glass: PaneBuilder,
  [low, high]: Span,
  seed: number
) {
  const { b, length } = front;
  const rooms = 5;
  const wide = length / rooms;

  for (let i = 0; i < rooms; i++) {
    const from = i * wide;

    front.glaze(
      glass,
      { u: [from + 0.7, from + 5.1], y: [low + 0.06, high] },
      { v: 0.06, across: 5, rise: 1.05, seed: seed + i, lit: 0.55 }
    );
    b.use(DOOR);
    front.block([from + 5.25, from + 5.6], [low, high], 0.12);
    front.glaze(
      glass,
      { u: [from + 5.75, from + 6.7], y: [low + 0.06, high - 0.45] },
      { v: 0.06, across: 1, rise: 1.05, seed: seed + i }
    );
  }
}

function balcony(b: ModelBuilder, grid: Grid, glass: PaneBuilder) {
  const [north, south] = [NORTH + 0.15, SOUTH + 0.35];

  lid(
    b,
    grid,
    [
      [3.6, north, 4.22],
      [EDGE, north, 3.98],
      [EDGE, south, 3.98],
      [3.6, south, 4.22],
    ],
    0.16
  );
  lid(b, grid, flat([WALL, POST + 0.05], [north, south], FLOOR), 0.3, {
    top: CONCRETE,
    edge: STEEL,
  });

  for (const v of [...POSTS, NORTH + 0.4]) {
    b.use(STEEL);
    stand(b, grid, [POST, v], [GROUND, 4.02], 0.075);
    b.use(FOOT);
    grid.block(b, around(POST, 0.22), around(v, 0.22), [DOWN, GROUND + 0.75]);
    // Over the lower roof the posts go on up to the higher one's edge.
    b.use(STEEL);
    stand(b, grid, [3.95, v], [4.1, 5.5], 0.05);
    grid.block(b, [2.9, 3.95], around(v, 0.04), [5.36, 5.5]);
  }

  // Rails along the front, but for the way onto the stair.
  railing(b, grid, [POST, south, FLOOR], [POST, -16.2, FLOOR], 0.24);

  const front = grid.side(b, [WALL, SOUTH], [WALL, NORTH]);
  b.use(PANEL);
  patch(front, [0, front.length], [DOWN, 4.2], 0);
  storey(front, glass, [GROUND, -0.1], 600);
  storey(front, glass, [FLOOR, 3.15], 620);

  // Top lights over the lower roof.
  b.use(CREAM);
  patch(front, [0, front.length], [4.15, 5.35], 0.02);

  for (let i = 0; i < 10; i++) {
    const u = ((i + 0.5) * front.length) / 10;

    if (i % 3 === 2) {
      b.use(PANEL);
      patch(front, around(u, 1.35), [4.3, 5.25], 0.04);
    } else
      front.glaze(
        glass,
        { u: around(u, 1.35), y: [4.55, 5.2] },
        { v: 0.1, across: 3, seed: 640 + Math.floor(i / 2) }
      );
  }

  // The stair at the north end: down to a landing, then on at an angle.
  const [near, far] = [5.75, 7.75];
  lid(b, grid, flat([POST, far], [north, -16.25], FLOOR), 0.25, {
    top: CONCRETE,
    edge: STEEL,
  });
  railing(b, grid, [far, -16.25, FLOOR], [far, north, FLOOR]);
  railing(b, grid, [far, north, FLOOR], [WALL, north, FLOOR]);
  flight(
    b,
    grid,
    [
      [near, -16.25, FLOOR],
      [far, -16.25, FLOOR],
    ],
    [
      [near, -13, -1.2],
      [far, -13, -1.2],
    ]
  );
  lid(
    b,
    grid,
    [
      [near, -13, -1.2],
      [far, -13, -1.2],
      [8.9, -11.6, -1.2],
      [7.3, -10.8, -1.2],
      [near, -10.9, -1.2],
    ],
    0.2,
    { top: CONCRETE, edge: STEEL }
  );
  railing(b, grid, [near, -10.9, -1.2], [near, -13, -1.2]);
  flight(
    b,
    grid,
    [
      [7.3, -10.8, -1.2],
      [8.9, -11.6, -1.2],
    ],
    [
      [8.7, -8.1, -3],
      [10.3, -8.9, -3],
    ]
  );

  for (const [u, v] of [
    [far, north + 0.2],
    [far, -16.3],
    [far, -13],
    [near, -10.95],
  ] as const) {
    b.use(STEEL);
    stand(b, grid, [u, v], [DOWN, v < -16 ? FLOOR : -1.25], 0.06);
  }
}

/** The west side: long windows on both floors, over the bank. */
function back(b: ModelBuilder, grid: Grid, glass: PaneBuilder) {
  const long = grid.side(b, [-7.15, NORTH], [-7.15, STEP]);
  const end = grid.side(b, [-8.75, STEP], [-8.75, SOUTH]);

  for (const [wall, bays, seed] of [
    [
      long,
      [
        [0.9, 7],
        [7.9, 14],
        [15.2, 21.2],
      ],
      700,
    ],
    [end, [[1.3, 6.9]], 720],
  ] as const) {
    for (const [i, [l, r]] of bays.entries())
      for (const [k, sill] of [1.4, -1.8].entries()) {
        b.use(WHITE);
        patch(wall, [l - 0.07, r + 0.07], [sill - 0.07, sill + 1.32], 0.03);
        wall.glaze(
          glass,
          { u: [l, r], y: [sill, sill + 1.25] },
          { v: 0.1, across: 5, seed: seed + i * 2 + k }
        );
      }

    // The floor's edge, and the posts between the bays.
    b.use(CONCRETE);
    bar(wall, [0, wall.length], [-0.15, 0.2], 0.05, 0);

    for (const [l] of bays) {
      b.use(CREAM);
      wall.block([l - 0.62, l - 0.3], [DOWN, 4.3], 0.06, 0, "upright");
    }
  }

  // Pale cladding where the stairs are.
  b.use(CREAM);
  patch(long, [22.3, 26.5], [1.8, 4.3], 0.03);
  b.use(DARK, 0x1c1c1c);
  patch(long, [22.3, 26.5], [0.95, 1.75], 0.03);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const grid = axes(90 - 6.3);
  const [north, south] = [NORTH - 0.5, SOUTH + 0.45];

  // One slope, up to the east; its south end is wider.
  const roof = (u: number, v: number): Vec => [u, v, roofAt(u)];
  const paint = { top: IRON, edge: WHITE, under: CREAM };

  for (const [west, east, near, far, open] of [
    [-7.6, 3.95, north, STEP, [2]],
    [-7.6, 3.95, STEP, south, [0, 3]],
    [-9.2, -7.6, STEP, south, [1]],
  ] as const)
    lid(
      b,
      grid,
      [roof(west, near), roof(east, near), roof(east, far), roof(west, far)],
      0.24,
      paint,
      open
    );

  // Walls: brick at the two ends, panels down the back.
  const top = (u: number) => roofAt(u) - 0.2;
  b.use(BRICK);
  walls(
    b,
    grid,
    [
      [-7.15, NORTH, top(-7.15)],
      [WALL, NORTH, top(WALL)],
      [WALL, STEP, top(WALL)],
      [-7.15, STEP, top(-7.15)],
    ],
    DOWN
  );
  walls(
    b,
    grid,
    [
      [-8.75, STEP - 0.05, top(-8.75)],
      [WALL, STEP - 0.05, top(WALL)],
      [WALL, SOUTH, top(WALL)],
      [-8.75, SOUTH, top(-8.75)],
    ],
    DOWN
  );

  for (const [from, to] of [
    [
      [-7.15, NORTH + 0.35],
      [-7.15, STEP],
    ],
    [
      [-8.75, STEP],
      [-8.75, SOUTH - 0.35],
    ],
  ] as const) {
    const wall = grid.side(b, [...from], [...to]);
    b.use(PANEL);
    patch(wall, [0, wall.length], [DOWN, roofAt(from[0]) - 0.22], 0.015);
  }

  balcony(b, grid, glass);
  back(b, grid, glass);

  return { solid: b.build(), glass: glass.build() };
}

export const collegeLanguages: Civic = {
  id: "college-languages",
  name: "Wellington College, Language Block",
  osm: 640752943,
  site: [...SITE],
  instead: "building",
  create,
};
