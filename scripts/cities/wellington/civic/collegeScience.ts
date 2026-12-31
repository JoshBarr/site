import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import {
  BRICK,
  DOWN,
  flat,
  type Grid,
  lid,
  row,
  skylight,
  slots,
  stand,
  STEEL,
  vent,
  walls,
  WHITE,
} from "./collegeRow";
import type { Span } from "./elevation";
import { around, bar, patch } from "./officeFronts";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The Rees-Thomas science block at Wellington College, of 2001: laboratories
// under low white roofs dotted with vents, at the west end of the row, and a
// box of coloured glass on two posts over the steps up to its door.
//
// The glass box, the posts, the steps, the doors, the sign and the bridge to
// the language block are off So technical restrictions' photo on Wikimedia
// Commons (2025). The plan, the heights of the roofs and what's on them were
// measured off the council's aerial photos and its 3D model (2022), and
// checked against its aerial photo of 2025.
//
// Guessed: the west and south walls, which are behind trees, how tall the
// flues are, and which windows are lit after dark.

const SITE = [1749084.9, 5425974.7, 26.2] as const;

const TINT = 0x4e4e4e;
const FIN = 0x8e8e8e;
const RIM = 0x484848;
const STONE = 0x969696;
const STEP = 0x8a8a8a;
const RISER = 0x707070;
const CLAD = 0x848484;

/** The two big roofs' eaves and ridges, and how far along they are. */
const WEST = -61.4;
const RIDGE = -51.5;
const EAST = -41.5;

const over = (u: number, far: number) =>
  u < RIDGE
    ? 3.9 + ((u - WEST) / (RIDGE - WEST)) * 0.84
    : 4.74 + ((u - RIDGE) / (EAST - RIDGE)) * (far - 4.74);

function laboratories(b: ModelBuilder, grid: Grid, glass: PaneBuilder) {
  // The ways through between them first.
  lid(b, grid, flat([WEST, EAST], [-10, -6.7], 2.85, 3.08), 0.2);
  lid(b, grid, flat([WEST, EAST], [5.3, 8.8], 3.1, 3), 0.2);

  // The second runs on into the technology block's roof.
  for (const [north, south, far, open] of [
    [-22.3, -9.8, 4.3, [3]],
    [-6.9, 5.5, 3.9, [1, 3]],
  ] as const) {
    lid(b, grid, flat([WEST, RIDGE], [north, south], 3.9, 4.74), 0.26, {}, [1]);
    lid(
      b,
      grid,
      flat([RIDGE, EAST], [north, south], 4.74, far),
      0.26,
      {},
      open
    );
    b.use(CLAD);
    walls(b, grid, [
      [WEST + 0.35, north + 0.3, 3.8],
      [RIDGE, north + 0.3, 4.6],
      [EAST - 0.02, north + 0.3, far - 0.1],
      [EAST - 0.02, south - 0.3, far - 0.1],
      [RIDGE, south - 0.3, 4.6],
      [WEST + 0.35, south - 0.3, 3.8],
    ]);

    // Flues in a steel frame, and round vents in rows.
    const v = north + 3;
    b.use(STEEL);
    b.sides = 6;

    for (const dv of [-0.4, 0.9])
      b.cylinder(
        grid.at(-55.2, v + dv, 4.2),
        grid.at(-55.2, v + dv, 6.6),
        0.17
      );

    for (const u of [-56.9, -53.6])
      for (const dv of [-1.2, 1.7])
        stand(b, grid, [u, v + dv], [4.1, 5.6], 0.03);

    for (const dv of [-1.2, 1.7])
      grid.block(b, [-56.9, -53.6], around(v + dv, 0.03), [5.55, 5.62]);
  }

  // The part by the door goes further out.
  lid(b, grid, flat([-49.7, -39.7], [-26.4, -19.8], 4.62, 4.18), 0.3);
  b.use(BRICK);
  grid.block(b, [-49.6, -40.05], [-26.1, -20], [DOWN, 4]);

  // The southern one, its corner cut off by the drive.
  for (const [west, east, north, south, open] of [
    [-60.7, -57.9, 8.6, 13.75, [1]],
    [-57.9, EAST, 8.6, 13.75, [2, 3]],
    [-57.9, EAST, 13.75, 20.1, [0]],
  ] as const) {
    const y = (v: number) => 4.77 - (v - 8.6) * 0.027;

    const corners: Vec[] = [
      [west, north, y(north)],
      [east, north, y(north)],
      [east, south, y(south)],
      [west, south, y(south)],
    ];

    lid(b, grid, corners, 0.3, {}, open);
  }

  b.use(CLAD);
  grid.block(b, [-60.4, EAST - 0.02], [8.8, 13.6], [DOWN, 4.4]);
  grid.block(b, [-57.6, EAST - 0.02], [13.6, 19.75], [DOWN, 4.25]);

  const clear = grid.side(b, [EAST - 0.1, 8.75], [-60.4, 8.75]);
  b.use(WHITE);
  patch(clear, [0, clear.length], [3, 4.5], 0.02);
  slots(clear, [1.6, 16.5], [3.9, 4.2], 1.25, 0.95, 500);

  // What shows of the walls that face the trees and the drive.
  for (const [from, to, u, seed] of [
    [[-61.05, -22], [-61.05, -10.1], [1, 4.2, 7.6], 520],
    [[-61.05, -6.6], [-61.05, 5.2], [1, 4.2, 7.6], 530],
    [[-57.6, 19.75], [EAST, 19.75], [1.5, 5.5, 9.5], 540],
  ] as const) {
    const wall = grid.side(b, [...from], [...to]);

    for (const [i, l] of u.entries()) {
      b.use(WHITE);
      patch(wall, [l - 0.08, l + 2.68], [0.92, 2.58], 0.03);
      wall.glaze(
        glass,
        { u: [l, l + 2.6], y: [1, 2.5] },
        { v: 0.1, across: 3, seed: seed + i }
      );
    }
  }
}

/** Round vents, ducts and skylights, where the aerial photos have them. */
function roofs(b: ModelBuilder, grid: Grid) {
  const round: readonly Span[] = [
    [-59.2, -18.9],
    [-59.2, -16.2],
    [-54.9, -18.9],
    [-54.9, -16.2],
    [-49.9, -18.6],
    [-49.9, -13.1],
    [-58.4, -1.1],
    [-58.4, 1.9],
    [-54.6, -1.1],
    [-54.6, 1.9],
    [-50, -3],
    [-50, 2.4],
    [-47.4, -2.4],
    [-47.4, 1.6],
    [-45.8, -2.4],
    [-45.8, 1.6],
    [-44.2, -2.4],
    [-44.2, 1.6],
  ];

  for (const [u, v] of round)
    vent(b, grid, [u, v], over(u, v < -7 ? 4.3 : 3.9));

  for (const u of [-55.9, -51.7, -47.5, -43.9])
    for (const v of [11.7, 16.9])
      vent(b, grid, [u, v], 4.77 - (v - 8.6) * 0.027);

  for (const u of [-56.5, -53.35])
    for (const [v, y] of [
      [-28.8, 4.3],
      [-25.15, 4.72],
    ])
      vent(b, grid, [u, v], y);

  for (const [u, v, wide] of [
    [-47.9, -15.2, 1.15],
    [-43.9, -15.2, 1.15],
    [-46.5, -11.8, 1.15],
    [-43.9, -11.8, 1.15],
    [-47.8, -11.8, 0.55],
  ])
    skylight(b, grid, [u, u + wide], [v, v + 1.15], (at) => over(at, 4.3));
}

/** The laboratory over the drive, its roof tipped up to the south. */
function pavilion(b: ModelBuilder, grid: Grid, glass: PaneBuilder) {
  const [west, east] = [-60.8, -49.7];
  const [north, south] = [-32.35, -22.8];

  lid(
    b,
    grid,
    [
      [west, north, 3.9],
      [east, north, 4.02],
      [east, south, 5.05],
      [west, south, 4.9],
    ],
    0.3
  );
  b.use(BRICK);
  walls(b, grid, [
    [west + 0.2, north + 0.2, 3.75],
    [east - 0.1, north + 0.2, 3.85],
    [east - 0.1, south, 4.9],
    [west + 0.2, south, 4.75],
  ]);

  // Dark flashings stand up round three of its edges.
  b.use(RIM);

  for (const [p, q] of [
    [
      [west, north, 3.9],
      [west, south, 4.9],
    ],
    [
      [west, south, 4.9],
      [east, south, 5.05],
    ],
    [
      [east, south, 5.05],
      [east, north, 4.02],
    ],
  ] as const) {
    const wide = p[0] === q[0] ? [0.13, 0] : [0, 0.13];
    b.loft(
      [p, q].map(([u, v, y]): Vec[] => [
        grid.at(u - wide[0], v - wide[1], y - 0.2),
        grid.at(u + wide[0], v + wide[1], y - 0.2),
        grid.at(u + wide[0], v + wide[1], y + 0.32),
        grid.at(u - wide[0], v - wide[1], y + 0.32),
      ])
    );
  }

  const front = grid.side(
    b,
    [east - 0.1, north + 0.2],
    [west + 0.2, north + 0.2]
  );

  const side = grid.side(b, [west + 0.2, north + 0.2], [west + 0.2, south]);

  for (const [wall, spots, seed] of [
    [front, [1.2, 6.2], 560],
    [side, [0.8, 5.2], 570],
  ] as const) {
    b.use(WHITE);
    patch(wall, [0, wall.length], [3.05, 3.7], 0.03);

    for (const [i, l] of spots.entries()) {
      patch(wall, [l - 0.08, l + 3.28], [0.92, 2.58], 0.03);
      wall.glaze(
        glass,
        { u: [l, l + 3.2], y: [1, 2.5] },
        { v: 0.1, across: 4, seed: seed + i }
      );
      b.use(WHITE);
    }
  }
}

/** The glass box over the way in, its posts, the doors and the steps. */
function entrance(b: ModelBuilder, grid: Grid, glass: PaneBuilder) {
  const [west, east] = [-44.4, -38.3];
  const [north, south] = [-28.9, -22.8];
  const [low, high] = [3.12, 4.45];

  lid(b, grid, flat([west + 0.1, east - 0.1], [north + 0.1, south], 4.12), 0.2);
  b.use(WHITE);
  grid.deck(b, [west, east], [north, south], low + 0.02, false);

  const faces = [
    grid.side(b, [east, north], [west, north]),
    grid.side(b, [east, south], [east, north]),
    grid.side(b, [west, north], [west, -26.4]),
  ];

  for (const wall of faces) {
    const { length } = wall;
    const parts = Math.round(length / 0.51);

    b.use(TINT, 0x141414);
    wall.block([0, length], [low, high], 0, -0.12);
    b.use(FIN);

    for (let i = 0; i <= parts; i++)
      bar(wall, around((length * i) / parts, 0.025), [low, high], 0.07, 0);

    bar(wall, [-0.07, length + 0.07], [low - 0.06, low + 0.03], 0.09, -0.02);
    b.use(RIM);
    bar(wall, [-0.12, length + 0.12], [high, high + 0.14], 0.12, -0.25);
  }

  b.use(STONE);

  for (const [u, v] of [
    [west + 0.35, north + 0.35],
    [east - 0.35, north + 0.35],
  ])
    grid.block(b, around(u, 0.24), around(v, 0.24), [DOWN, low]);

  // Down to the north, and round the corner to the east where it's higher.
  for (let i = 0; i <= 14; i++) {
    const [out, over] = [i * 0.32, Math.min(i, 8) * 0.32];
    const [near, far] = [north + 0.3 - out, east + 0.1 + over];

    const corners: Vec[] = [
      [west + 0.6, near, -0.2 * i],
      [far - 1.3 - over * 0.5, near, -0.2 * i],
      [far, near + 1.3 + (out - over) + over * 0.5, -0.2 * i],
      [far, south + 0.4, -0.2 * i],
      [west + 0.6, south + 0.4, -0.2 * i],
    ];

    lid(b, grid, corners, i < 14 ? 0.6 : 1, {
      top: STEP,
      edge: RISER,
      under: RISER,
    });
  }

  // A block wall and its rail beside the steps.
  b.use(STONE);

  const rail = [
    [west + 0.5, north, 0.45],
    [west + 0.5, north - 4.3, -2.3],
  ] as const;

  b.loft(
    rail.map(([u, v, y]): Vec[] => [
      grid.at(u - 0.1, v, DOWN),
      grid.at(u + 0.1, v, DOWN),
      grid.at(u + 0.1, v, y),
      grid.at(u - 0.1, v, y),
    ])
  );
  b.use(STEEL);
  b.sides = 5;
  const [top, foot] = rail.map(([u, v, y]) => grid.at(u, v, y + 0.5));
  b.cylinder(top, foot, 0.03);

  for (const t of [0, 0.5, 1]) {
    const at = (up: number): Vec => [
      top[0] + (foot[0] - top[0]) * t,
      top[1] + (foot[1] - top[1]) * t - up,
      top[2] + (foot[2] - top[2]) * t,
    ];

    b.cylinder(at(0), at(0.55), 0.025);
  }

  // The doors are tall panes in pale frames; the block's name is beside them.
  const back = grid.side(b, [-40.05, -26.13], [-49.6, -26.13]);
  b.use(BRICK);
  patch(back, [0, 9.55], [DOWN, 3.2], 0.01);
  back.glaze(
    glass,
    { u: [0.25, 3.05], y: [0, 3] },
    { v: 0.08, across: 4, rise: 1.02, seed: 580, lit: 1, glow: 0xa8 }
  );
  b.use(FIN);

  for (const u of [0.25, 0.95, 2.35, 3.05])
    bar(back, around(u, 0.04), [0, 3], 0.13, 0);

  bar(back, [0.2, 3.1], [2.2, 2.3], 0.13, 0);
  b.use(RIM);
  back.block([3.55, 5.5], [1.75, 2.3], 0.07);
  b.use(0xb8b8b8);
  back.letters("REES-THOMAS", [4.4, 2.11, 0.08], 0.1, {
    flat: true,
    depth: 0.01,
  });
  back.letters("Science Block", [4.5, 1.86, 0.08], 0.15, {
    flat: true,
    depth: 0.01,
  });

  b.use(0x808080, 0xffffff);
  grid.deck(b, [-42.2, -41.4], [-27.3, -27.1], low, false);
}

/** The covered bridge over to the language block. */
function bridge(b: ModelBuilder, grid: Grid) {
  const roof: Vec[] = [
    [-49.6, -26.4, 3.62],
    [-45.4, -26.4, 3.62],
    [-45.4, -32.9, 3.62],
    [-48, -34.9, 3.55],
    [-49.6, -34.6, 3.55],
  ];

  lid(b, grid, roof, 0.18, { top: 0x7e7e7e, edge: STEEL });
  lid(b, grid, flat([-53.4, -49.6], [-34.2, -32.4], 3.55), 0.18, {
    top: 0x7e7e7e,
    edge: STEEL,
  });

  const deck = roof.map(([u, v]): Vec => [
    u,
    v,
    v > -27 ? 0 : v > -33 ? 0.4 : 0.55,
  ]);

  lid(b, grid, deck, 0.28, { top: STONE, edge: STEEL });

  for (const [u, v] of [
    [-45.5, -27],
    [-45.5, -32.8],
    [-47.9, -34.7],
  ] as const) {
    b.use(STEEL);
    stand(b, grid, [u, v], [DOWN, 3.5], 0.07);
  }

  for (const [p, q] of [
    [deck[1], deck[2]],
    [deck[2], deck[3]],
  ]) {
    const wall = grid.side(b, [p[0], p[1]], [q[0], q[1]]);
    const { length } = wall;
    const at = (u: number) => p[2] + ((q[2] - p[2]) * u) / length;
    b.use(STEEL);

    for (const y of [0.1, 1.05])
      wall.face(
        [
          [0, at(0) + y, 0.02],
          [length, at(length) + y, 0.02],
          [length, at(length) + y + 0.06, 0.02],
          [0, at(0) + y + 0.06, 0.02],
        ],
        [0, 0, 1]
      );

    const n = Math.round(length / 0.22);

    for (let i = 1; i < n; i++) {
      const u = (length * i) / n;
      patch(wall, around(u, 0.018), [at(u) + 0.1, at(u) + 1.05], 0.02);
    }
  }
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const grid = row([...SITE]);

  laboratories(b, grid, glass);
  roofs(b, grid);
  pavilion(b, grid, glass);
  entrance(b, grid, glass);
  bridge(b, grid);

  return { solid: b.build(), glass: glass.build() };
}

export const collegeScience: Civic = {
  id: "college-science",
  name: "Rees-Thomas Science Block, Wellington College",
  osm: 640751212,
  site: [...SITE],
  instead: "building",
  create,
};
