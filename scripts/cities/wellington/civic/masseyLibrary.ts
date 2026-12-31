import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { sheet as level } from "./axes";
import { Elevation, head, type Opening, type Span } from "./elevation";
import { railing, ribbon, spar } from "./masseyParts";
import { around, bar, patch, rim, sheet } from "./officeFronts";
import type { Place } from "./plan";
import type { Civic } from "./types";

// Massey University's library, with its row of pyramid roofs and the glass
// pyramid over the court behind it, and Block 5, the tall one down the middle
// of the campus. The council has them in one block with masseyWallace.ts's, so
// this one's set out from the same middle, and moved to its own at the end.
//
// The council surveyed Block 5 in 2022 with scaffolding and sheeting all round
// it, and that's what its block is the shape of. It's left out, and built here as
// it was finished in 2024: its plan is off the council's aerial photo of 2025,
// and its floors were fitted to two of Alixun's photos on Panoramax (April
// 2025) and one of 2018 in the university library's archive. The library's own
// walls are the council's, with the dark dormers, the white upper wall and the
// arcade off photos of 1996 and 2018 in the same archive.
//
// Guessed: Block 5's east side, which is like its west here, its lowest floors
// behind the trees, the lights in the court, and the steel in the pyramid,
// which is only its bars.

const WHITE = 0xb8b8b8;
const PALE = 0x9c9c9c;
const SPANDREL = 0x868686;
const ROOF = 0x7a7a7a;
const EDGE = 0x585858;
const DARK = 0x404040;
const FRAME = 0x4a4a4a;
const BRICK = 0x545454;
const RAIL = 0xacacac;

/** The library's middle, from that of the council's block. */
const MIDDLE: Place = [10.7, 4.3];

/** Block 5's walls, and the slab over them. */
const WEST = -0.25;
const EAST = 20.95;
const NORTH = 5.9;
const SOUTH = 71;
const SLAB: Span = [22.3, 22.62];

/** Its rows of windows, from the top. */
const FLOORS: readonly Span[] = [
  [20.3, 22.15],
  [16.65, 18.45],
  [13, 14.8],
  [9.35, 11.15],
  [5.7, 7.5],
];

/** Its columns down each long side: between two of them there's a blank strip. */
const COLUMNS = [
  6.4, 9.4, 13.95, 18.55, 23.15, 27.75, 32.35, 36.95, 41.4, 45.7, 49, 53.65,
  58.3, 62.95, 67.6, 70.85,
];

const BLANK: Span = [45.7, 49];

function longSide(b: ModelBuilder, east: boolean) {
  const wall = east
    ? new Elevation(b, [EAST, SOUTH], [EAST, NORTH])
    : new Elevation(b, [WEST, NORTH], [WEST, SOUTH]);

  const along = (z: number) => (east ? SOUTH - z : z - NORTH);

  const span = (p: number, q: number): Span =>
    east ? [along(q), along(p)] : [along(p), along(q)];

  b.use(SPANDREL);
  patch(wall, [0, wall.length], [-1.5, SLAB[0]], 0);

  FLOORS.forEach((y, floor) => {
    const low = floor === 4;

    for (const [p, q] of [
      [low ? 37.6 : 6, BLANK[0]],
      [BLANK[1], 70.9],
    ])
      if (!low || !east) {
        const bays = Math.round((q - p) / 4.6);
        ribbon(wall, span(p, q), y, {
          v: 0.07,
          rooms: bays,
          panes: bays * 4,
          bars: [y[1] - 0.5],
          frame: PALE,
          seed: floor * 17 + p + (east ? 400 : 0),
        });
      }

    b.use(PALE);
    bar(wall, [0, wall.length], [y[0] - 0.16, y[0]], 0.16);
  });

  b.use(DARK);
  patch(wall, span(BLANK[0] + 0.4, BLANK[1] - 0.3), [4, SLAB[0]], 0.05);
  b.use(0x5e5e5e);

  for (let y = 5; y < 22; y += 1.83)
    patch(wall, span(BLANK[0] + 0.4, BLANK[1] - 0.3), [y, y + 0.1], 0.07);

  b.use(WHITE);

  for (const z of COLUMNS)
    wall.block(around(along(z), 0.24), [-1.5, SLAB[0]], 0.42, 0, "upright");
}

function shortSides(b: ModelBuilder) {
  // The end over the library is bands from side to side, with no columns.
  const north = new Elevation(b, [EAST, NORTH], [WEST, NORTH]);
  const long = north.length;
  b.use(SPANDREL);
  patch(north, [0, long], [3, SLAB[0]], 0);

  FLOORS.forEach((y, floor) => {
    ribbon(north, [0.4, floor ? long - 0.4 : 16.4], y, {
      v: 0.07,
      panes: floor ? 20 : 15,
      rooms: 6,
      frame: PALE,
      bars: [y[1] - 0.5],
    });
    b.use(PALE);
    bar(north, [0, long], [y[0] - 0.3, y[0]], 0.42);
    bar(north, [0, long], [y[1], y[1] + 0.12], 0.2);
  });

  // The top corner's cut away for a balcony.
  b.use(DARK, 0x101010);
  patch(north, [16.7, long - 0.3], FLOORS[0], 0.06);
  b.use(PALE);
  north.block([16.4, 16.7], FLOORS[0], 0.42, 0, "upright");
  north.block([long - 0.4, long], [19, SLAB[0]], 0.42, 0, "upright");
  b.use(WHITE);
  north.block([16.7, long], [19.6, 21.1], 0.44);

  // The end up the hill has a dark slot all the way up between two halves.
  const south = new Elevation(b, [WEST, SOUTH], [EAST, SOUTH]);
  b.use(SPANDREL);
  patch(south, [0, long], [3, SLAB[0]], 0);
  b.use(0x444444);
  patch(south, [9.4, 12.2], [5, SLAB[0]], 0.03);
  b.use(DARK);
  patch(south, [10, 11.6], [5, SLAB[0]], 0.05);

  for (const y of FLOORS.slice(0, 3)) {
    ribbon(south, [0.5, 9.1], y, {
      v: 0.07,
      panes: 9,
      rooms: 3,
      frame: PALE,
      bars: [y[1] - 0.5],
    });
    ribbon(south, [12.5, long - 0.5], y, {
      v: 0.07,
      panes: 6,
      rooms: 2,
      frame: EDGE,
    });
    b.use(PALE);
    bar(south, [0.3, 9.3], [y[0] - 0.14, y[0]], 0.14);
  }

  ribbon(south, [13, 19.6], FLOORS[3], { v: 0.07, panes: 5, rooms: 2 });
  b.use(WHITE);

  for (const u of [0.24, 9.3, 12.3, long - 0.24])
    south.block(around(u, 0.2), [3, SLAB[0]], 0.3, 0, "upright");
}

/** The storey set back behind a terrace, and what's on its roof. */
function top(b: ModelBuilder) {
  const [w, e, n, s] = [1.75, 19.4, 12.1, 68.4];
  b.use(EDGE);
  b.box([WEST - 0.62, SLAB[0], NORTH - 0.65], [EAST + 0.62, 22.5, SOUTH + 0.6]);
  b.use(ROOF);
  level(b, [
    [WEST - 0.62, SLAB[1], NORTH - 0.65],
    [EAST + 0.62, SLAB[1], NORTH - 0.65],
    [EAST + 0.62, SLAB[1], SOUTH + 0.6],
    [WEST - 0.62, SLAB[1], SOUTH + 0.6],
  ]);

  const corners: Place[] = [
    [w, n],
    [w, s],
    [e, s],
    [e, n],
  ];

  corners.forEach((p, i) => {
    const wall = new Elevation(b, p, corners[(i + 1) % 4]);
    const long = wall.length;
    b.use(PALE);
    patch(wall, [0, long], [22.5, 26.4], 0);
    ribbon(wall, [0.4, long - 0.4], [23.75, 25.95], {
      v: 0.06,
      rooms: Math.round(long / 4.6),
      panes: Math.round(long / 1.5),
      frame: WHITE,
      bars: [25.3],
      seed: 900 + i * 71,
    });
  });

  b.use(WHITE);
  b.box([w - 0.4, 26.3, n - 0.4], [e + 0.4, 26.62, s + 0.4]);
  b.use(ROOF);
  level(b, [
    [w - 0.3, 26.64, n - 0.3],
    [e + 0.3, 26.64, n - 0.3],
    [e + 0.3, 26.64, s + 0.3],
    [w - 0.3, 26.64, s + 0.3],
  ]);

  b.use(RAIL);
  railing(
    b,
    [
      [WEST - 0.5, 22.6, NORTH - 0.5],
      [EAST + 0.5, 22.6, NORTH - 0.5],
      [EAST + 0.5, 22.6, SOUTH + 0.45],
      [WEST - 0.5, 22.6, SOUTH + 0.45],
      [WEST - 0.5, 22.6, NORTH - 0.5],
    ],
    { every: 2.3, radius: 0.035 }
  );

  // The lift tower, with a slot up the side that faces the harbour.
  b.use(PALE);
  b.box([5.3, 26.6, 18.3], [15.1, 31.2, 28.3]);
  b.use(0x747474);
  b.box([5.15, 31.2, 18.15], [15.25, 31.5, 28.45]);
  const tower = new Elevation(b, [15.1, 18.28], [5.3, 18.28]);
  b.use(DARK);
  patch(tower, [4.1, 5.5], [27, 30.6], 0.02);
  b.use(0x6a6a6a);

  for (let y = 27.5; y < 30.5; y += 0.55)
    patch(tower, [4.1, 5.5], [y, y + 0.08], 0.04);

  b.use(WHITE);
  b.cylinder([10.4, 31.5, 23.2], [10.4, 32.2, 23.2], 0.45);

  // A gabled white box behind it, and flat ones further along.
  b.loft(
    [28.3, 39.6].map((z): Vec[] => [
      [6.3, 26.6, z],
      [14.5, 26.6, z],
      [14.5, 28.4, z],
      [10.4, 28.8, z],
      [6.3, 28.4, z],
    ])
  );
  b.box([6.5, 26.6, 45.3], [14.4, 28.6, 52.5]);
  b.use(PALE);
  b.box([7.6, 26.6, 59.4], [14.6, 28.2, 67.6]);
  b.box([12.6, 26.6, 39.6], [14.5, 27.9, 44.4]);
  b.use(DARK);
  b.box([8.2, 26.6, 41.6], [11.4, 26.85, 44.9]);
  b.use(0x606060);

  for (const z of [47.8, 50.3])
    b.cylinder([13.4, 28.5, z], [13.4, 30.6, z], 0.26);

  for (const [x, z] of [
    [8.6, 32.4],
    [13, 32.4],
  ])
    b.box([x - 0.5, 28.5, z - 0.5], [x + 0.5, 28.95, z + 0.5]);
}

/** What joined the scaffolding, and now has to reach Block 5 itself. */
function joints(b: ModelBuilder) {
  b.use(SPANDREL);
  b.box([-2.35, -1, 35], [WEST, 12, 37.3]);
  b.box([EAST, -1, 33.8], [24.8, 12.4, 37.3]);
  b.box([EAST, -1, 37], [22.3, 11.9, 56.2]);
  b.use(DARK);
  b.box([-1.1, -1, 5.7], [WEST, 5.6, 35]);
  b.use(SPANDREL);
  b.box([EAST, -1, 5.6], [21.6, 8.6, 28.4]);
}

/** Dark windows that stand up through the edge of a pyramid's roof, lower at the sides. */
function dormer(wall: Elevation, u: number) {
  const { b } = wall;
  b.use(FRAME);
  wall.block([u - 1.72, u + 1.72], [3.75, 6.68], 0.56, 0.3);
  ribbon(wall, [u - 1.55, u + 1.55], [3.9, 6.45], {
    v: 0.58,
    rooms: 1,
    panes: 3,
    frame: FRAME,
    wide: 0.09,
    bars: [5.5],
  });

  for (const side of [-1, 1]) {
    const [l, r] = [u + side * 1.72, u + side * 4.1].toSorted((p, q) => p - q);
    b.use(FRAME);
    wall.block([l, r], [3.75, 5.45], 0.42, 0.2);
    ribbon(wall, [l + 0.1, r - 0.1], [3.9, 5.3], {
      v: 0.44,
      rooms: 1,
      panes: 3,
      frame: FRAME,
      wide: 0.09,
    });
  }
}

function library(b: ModelBuilder) {
  const north = new Elevation(b, [27.05, -11.63], [-4.1, -11.63]);
  const east = new Elevation(b, [26.98, -0.6], [26.98, -11.7]);

  for (const wall of [north, east]) {
    const long = wall.length;
    b.use(BRICK);
    patch(wall, [0, long], [-0.4, 3], 0.03);
    b.use(WHITE);
    bar(wall, [-0.3, long + 0.3], [2.9, 5.15], 0.36);
    b.use(DARK);
    bar(wall, [-0.4, long + 0.4], [5.15, 5.32], 0.5);
  }

  // The bays under the dormers go down to the ground in the council's block.
  b.use(BRICK);

  for (const x of [0.75, 11.05, 21.25])
    patch(north, around(27.05 - x, 1.75), [-0.4, 2.9], 0.5);

  b.use(WHITE);

  for (const x of [0.75, 11.05, 21.25])
    patch(north, around(27.05 - x, 1.75), [2.9, 3.8], 0.52);

  for (const x of [0.75, 11.05, 21.25]) dormer(north, 27.05 - x);

  dormer(east, 5.4);

  // Windows in the brick, back in the shade.
  for (const u of [1.2, 8.4, 12.4, 18.6, 22.8, 28.4])
    ribbon(north, [u, u + 2], [0.8, 2.5], { rooms: 1, panes: 2, frame: DARK });

  ribbon(east, [1, 3], [0.2, 2.6], { rooms: 1, panes: 2, lit: 1 });

  // A pier at each valley, with a rainwater head on it.
  for (const u of [0.2, 10.85, 21.2, 30.9]) {
    b.use(WHITE);
    north.block(around(u, 0.32), [-0.4, 5.2], 0.44, 0, "upright");
    north.block(around(u, 0.72), [5.05, 5.5], 0.72);
  }

  b.use(WHITE);
  east.block(around(0.3, 0.3), [-0.4, 5.2], 0.42, 0, "upright");

  // Long lights in the flat roof behind.
  for (const x of [-0.9, 1.4, 3.8]) {
    b.use(PALE);
    b.box([x - 0.75, 4, 0.5], [x + 0.75, 4.35, 4.5]);
    b.use(0x3c3c3c, 0x282828);
    level(b, [
      [x - 0.6, 4.37, 0.65],
      [x + 0.6, 4.37, 0.65],
      [x + 0.6, 4.37, 4.35],
      [x - 0.6, 4.37, 4.35],
    ]);
  }

  // And the four by Block 4.
  for (const z of [8.9, 10.9, 13.2, 15.1]) {
    b.use(PALE);
    b.box([-16.9, 3.6, z - 0.7], [-15.7, 3.95, z + 0.7]);
    b.use(0x3c3c3c, 0x282828);
    level(b, [
      [-16.8, 3.97, z - 0.6],
      [-15.8, 3.97, z - 0.6],
      [-15.8, 3.97, z + 0.6],
      [-16.8, 3.97, z + 0.6],
    ]);
  }
}

/** The library's end on the road through the campus, and its offices beyond. */
function eastWing(b: ModelBuilder) {
  const front = new Elevation(b, [32.05, 4.62], [28.05, 4.62]);
  b.use(WHITE);
  sheet(
    front,
    [
      [0, -0.4],
      [4, -0.4],
      [4, 9.35],
      [2, 10.1],
      [0, 9.35],
    ],
    0.03
  );
  ribbon(front, [1.35, 2.65], [6.8, 7.95], {
    rooms: 1,
    panes: 2,
    frame: WHITE,
    bars: [7.4],
  });

  const arch: Opening = { u: [0.45, 3.55], y: [0.9, 4.1], rise: 1.5 };
  const line = head(arch);
  b.use(0x343434, 0x3a3a3a);
  sheet(front, [[0.45, 0.9], ...line, [3.55, 0.9]], 0.05);
  b.use(FRAME);
  rim(front, line, 0.1, 0.08);
  patch(front, [0.45, 3.55], [2.5, 2.62], 0.07);

  for (const u of [1.23, 2, 2.77])
    patch(front, around(u, 0.045), [0.9, u === 2 ? 4.05 : 3.8], 0.07);

  b.use(BRICK);
  front.block([0.1, 3.9], [-0.4, 0.75], 0.2);

  const slot = new Elevation(b, [32.97, 9.6], [32.97, 5.6]);
  ribbon(slot, [1.8, 2.4], [3.4, 5.5], { rooms: 1, panes: 1 });

  const wall = new Elevation(b, [32.74, 28.3], [32.74, 9.6]);
  const long = wall.length;
  const piers = [0.25, 4.6, 9.3, 14.05, 18.45];

  for (let i = 1; i < piers.length; i++) {
    const bay: Span = [piers[i - 1] + 0.24, piers[i] - 0.24];
    ribbon(wall, bay, [6.85, 8.05], { rooms: 1, panes: 4 });
    ribbon(wall, bay, [0.9, 3.9], {
      rooms: 1,
      panes: 3,
      bars: [2.9],
      frame: FRAME,
    });
  }

  b.use(PALE);
  bar(wall, [0, long], [3.95, 4.65], 0.18);
  bar(wall, [0, long], [6.7, 6.85], 0.12);
  bar(wall, [0, long], [8.05, 8.45], 0.2);
  b.use(WHITE);

  for (const u of piers)
    wall.block(around(u, 0.24), [-0.4, 8.2], 0.3, 0, "upright");
}

/** Glass on steel over the court, turned a little to the walls round it. */
function pyramid(b: ModelBuilder) {
  const peak: Vec = [-9.1, 10.98, 28.6];

  const base: Vec[] = [
    [-16.6, 6.06, 25.4],
    [-6, 6.06, 21],
    [-2.1, 6.06, 31.5],
    [-11.9, 6.06, 35.05],
  ];

  const edge: Vec[] = [
    [-17.75, 5.44, 19.1],
    [-0.8, 5.44, 19.1],
    [-0.8, 5.44, 35.05],
    [-17.75, 5.44, 35.05],
  ];

  const inside: Vec = [-9.1, 0, 28.6];

  const mix = (p: Vec, q: Vec, t: number): Vec => [
    p[0] + (q[0] - p[0]) * t,
    p[1] + (q[1] - p[1]) * t,
    p[2] + (q[2] - p[2]) * t,
  ];

  // Which sides of the low roof meet which of the pyramid's.
  const low: [Vec, Vec, Vec, Vec][] = [
    [edge[0], edge[1], base[1], base[0]],
    [edge[1], edge[2], base[2], base[1]],
    [edge[2], edge[3], base[3], base[2]],
    [edge[3], edge[0], base[0], base[3]],
  ];

  b.use(SPANDREL);
  b.box([-18.1, 3, 18.9], [-0.7, 5.42, 19.12]);

  for (const [p, q, r, s] of low) {
    b.use(0x4c4c4c, 0x343434);
    b.quad(inside, p, q, r, s);
    b.use(0x8e8e8e);

    for (let i = 0; i <= 14; i++) {
      const [out, near] = [mix(p, q, i / 14), mix(s, r, i / 14)];

      if (Math.hypot(out[0] - near[0], out[2] - near[2]) > 0.4)
        spar(b, out, near, 0.05);
    }
  }

  base.forEach((p, i) => {
    const q = base[(i + 1) % 4];
    b.use(0x3a3a3a, 0x4a4a4a);
    b.triangle(inside, p, q, peak);

    // Bars up the slope to where they meet the hips, and three across it.
    const run: Vec = [q[0] - p[0], 0, q[2] - p[2]];

    const share =
      ((peak[0] - p[0]) * run[0] + (peak[2] - p[2]) * run[2]) /
      (run[0] ** 2 + run[2] ** 2);

    const foot = mix(p, q, share);
    b.use(0x9a9a9a);

    for (let k = 1; k < 8; k++) {
      const t = k / 8;
      const up = t < share ? t / share : (1 - t) / (1 - share);
      const from = mix(p, q, t);
      spar(
        b,
        from,
        [
          from[0] + (peak[0] - foot[0]) * up,
          from[1] + (peak[1] - foot[1]) * up,
          from[2] + (peak[2] - foot[2]) * up,
        ],
        0.045
      );
    }

    for (const t of [0.25, 0.5, 0.75])
      spar(b, mix(p, peak, t), mix(q, peak, t), 0.045);

    b.use(WHITE);
    spar(b, p, peak, 0.1, 4);
    spar(b, p, q, 0.12, 4);
  });
}

const own = ([x, z]: Place): Place => [x - MIDDLE[0], z - MIDDLE[1]];

/** The two halves of the council's Block 5, in its sheeting. */
const SHROUD: Place[][] = [
  [
    [-2.8, 28],
    [23, 28],
    [23, 73.5],
    [-2.8, 73.5],
  ],
  [
    [-1.3, 5.1],
    [21.9, 5.1],
    [21.9, 28.8],
    [-1.3, 28.8],
  ],
];

/** The glass roofs over the court, which are made here too. */
const COURT: Place[] = [
  [-18, 18.75],
  [-0.5, 18.75],
  [-0.5, 35.2],
  [-18, 35.2],
];

export const masseyLibrary: Civic = {
  id: "massey-library",
  name: "Massey University Library and Block 5",
  osm: 1042089286,
  site: [1748646.8, 5426113, 30.5],
  // The panes that were read off its photos were behind the sheeting.
  instead: "glass",
  gone: [
    ...SHROUD.map((outline) => ({ outline: outline.map(own), high: 33 })),
    { outline: COURT.map(own), high: 11.3 },
  ],
  create: () => {
    const b = new ModelBuilder();
    longSide(b, false);
    longSide(b, true);
    shortSides(b);
    top(b);
    joints(b);
    library(b);
    eastWing(b);
    pyramid(b);
    const solid = b.build();
    solid.translate(-MIDDLE[0], 0, -MIDDLE[1]);

    return { solid };
  },
};
