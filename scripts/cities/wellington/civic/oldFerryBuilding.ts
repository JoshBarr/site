import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, type Opening, type Span } from "./elevation";
import { sweep, walls } from "./interislander";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The old Eastbourne ferry building at Kumutoto, of 1912: two storeys of
// ochre weatherboard, squeezed onto the wharf's edge, under a tiled roof with
// a small gable at either end.
//
// This is all of it, as the council's model has nothing here. The roof's plan
// is off the council's aerial photo of 2025, with its north end's odd corner
// and the dark slats over that. The south end, the near half of the side on
// the promenade and the heights are from Panoramax (2025); the piles and the
// steps to the water are from photos of the police launch on Wikimedia Commons
// (Tony Hisgett, 2016). The far half of that side is by eye, from windows seen
// at a slant, and the sides on the pier and to the north are guessed.

const BOARDS = 0x8c8c8c;
const LINE = 0x747474;
const TRIM = 0x969696;
const WHITE = 0xc6c6c6;
const TILE = 0x565656;
const CAP = 0x6a6a6a;
const DARK = 0x3c3c3c;
const PILE = 0x4e4e4e;
const DECK = 0x747474;
const STEEL = 0x9c9c9c;

const BELT = 3.4;
const EAVES = 6.75;
const GABLE = 8;
const RIDGE = 8.85;
const SEA = -4.4;

/** The eaves, round from the promenade's corner at the south end. */
const EAVE: Place[] = [
  [-8.25, 5.1],
  [-2.55, 8.85],
  [6, -2.7],
  [5.34, -8.16],
  [3, -9.84],
  [0.54, -6.9],
];

/** The walls stand in from them. */
const OVER = 0.55;

const around = (u: number, half: number): Span => [u - half, u + half];

/** The corners of a shape drawn in by `by` all round. */
function drawnIn(points: Place[], by: number): Place[] {
  const n = points.length;

  return points.map((p, i): Place => {
    const [before, after] = [points[(i + n - 1) % n], points[(i + 1) % n]];

    const outward = (a: Place, c: Place): Place => {
      const long = Math.hypot(c[0] - a[0], c[1] - a[1]);

      return [-(c[1] - a[1]) / long, (c[0] - a[0]) / long];
    };

    const [f, g] = [outward(before, p), outward(p, after)];
    const sum = [f[0] + g[0], f[1] + g[1]];
    const k = (2 * by) / (sum[0] ** 2 + sum[1] ** 2);

    return [p[0] - sum[0] * k, p[1] - sum[1] * k];
  });
}

/** Weatherboards: the wall, and the thin shadows under its laps. */
function boards(wall: Elevation) {
  const { b, length } = wall;

  b.use(BOARDS);
  wall.block([0, length], [-0.35, BELT], 0, -0.3, "upright");
  wall.moulding(
    [0, length],
    [
      [0.16, BELT],
      [0.05, BELT + 0.95],
      [0.05, EAVES + 0.1],
    ],
    false
  );
  b.use(LINE);

  const strip = (y: number, v: number) =>
    wall.face(
      [
        [0, y, v],
        [length, y, v],
        [length, y + 0.045, v],
        [0, y + 0.045, v],
      ],
      [0, 0, 1]
    );

  for (let y = 0.1; y < BELT - 0.2; y += 0.24) strip(y, 0.006);

  for (let y = BELT + 1.05; y < EAVES; y += 0.24) strip(y, 0.056);

  // The skirt between the floors is shingled, and flares out over the belt.
  for (let y = BELT + 0.12; y < BELT + 0.9; y += 0.2) {
    const v = 0.165 - ((y - BELT) / 0.95) * 0.11;

    strip(y, v + 0.006);
  }

  b.use(TRIM);
  wall.moulding(
    [-0.12, length + 0.12],
    [
      [0, BELT - 0.24],
      [0.09, BELT - 0.24],
      [0.12, BELT - 0.06],
      [0.24, BELT],
      [0.16, BELT + 0.04],
    ],
    false
  );

  for (const u of [0, length - 0.16])
    wall.block([u, u + 0.16], [-0.3, BELT - 0.2], 0.05, 0, "upright");
}

/** Sashes side by side in one white frame. */
function sashes(
  wall: Elevation,
  glass: PaneBuilder,
  u: Span,
  y: Span,
  n: number,
  back = 0
) {
  const { b } = wall;
  const hole: Opening = { u, y };
  const step = (u[1] - u[0]) / n;

  wall.glaze(glass, hole, { v: back + 0.07, across: n, lit: 0.55 });
  b.use(WHITE);
  wall.surround(hole, 0.16, back + 0.12, back);
  wall.block([u[0] - 0.24, u[1] + 0.24], [y[0] - 0.14, y[0]], back + 0.2, back);
  wall.block(u, around((y[0] + y[1]) / 2, 0.04), back + 0.1, back);

  for (let i = 0; i < n; i++) {
    const l = u[0] + step * i;

    wall.block([l, l + 0.06], y, back + 0.1, back, "upright");
    wall.block([l + step - 0.06, l + step], y, back + 0.1, back, "upright");

    if (i) wall.block(around(l, 0.08), y, back + 0.12, back, "upright");
  }
}

function southEnd(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;

  sashes(wall, glass, around(length * 0.48, 1.02), [4.45, 6.1], 2, 0.05);
  sashes(wall, glass, around(1.35, 0.26), [1.45, 2.45], 1);
  b.use(TRIM);
  wall.block(around(length * 0.52, 0.09), [-0.3, BELT - 0.2], 0.05);
}

/** The side on the promenade, from its north end to its south one. */
function promenade(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;
  const from = (u: number) => length - u;

  // The far part, round the bend, is what's left over from this one.
  sashes(wall, glass, [from(2.75), from(1.05)], [0.55, 2.75], 2);
  b.use(WHITE);
  wall.surround({ u: [from(4.3), from(3.5)], y: [-0.1, 2.15] }, 0.12, 0.1);
  b.use(0x9a9a9a);
  wall.block([from(4.3), from(3.5)], [-0.1, 2.15], 0.04);
  b.use(DARK);
  wall.block([from(5.6), from(4.95)], [1.15, 2.05], 0.06);

  // A gate of bars across the way through to the pier.
  b.use(DARK);
  wall.block([from(8.6), from(6.3)], [-0.1, 2.85], 0.03, 0);
  b.use(WHITE);
  wall.surround({ u: [from(8.6), from(6.3)], y: [-0.1, 2.85] }, 0.16, 0.13);
  b.use(0x5a5a5a);
  wall.row([from(8.6), from(6.3)], [-0.1, 2.85], 0.06, 0.19, 0.035);
  wall.block([from(8.6), from(6.3)], [1.35, 1.42], 0.07, 0.04);
  sashes(wall, glass, [from(10.7), from(9.7)], [0, 2.3], 1);
  sashes(wall, glass, [from(13.2), from(11.7)], [0.9, 2.5], 2);

  for (const [l, r] of [
    [3.3, 1],
    [7, 4.7],
    [10.3, 8],
    [13.3, 11.7],
  ])
    sashes(
      wall,
      glass,
      [from(l), from(r)],
      [4.45, 6.1],
      l - r > 2 ? 3 : 2,
      0.05
    );

  // Boards up the wall, the flagpole and a downpipe at the corner.
  b.use(TRIM);

  for (const u of [3.1, 5.9, 9.2])
    wall.block(around(from(u), 0.07), [-0.1, BELT - 0.2], 0.05);

  b.use(WHITE);
  b.cylinder(
    wall.at([from(3.9), BELT + 0.5, 0.1]),
    wall.at([from(3.9), BELT + 4.1, 2.1]),
    0.045
  );
  b.use(TRIM);
  b.cylinder(
    wall.at([from(0.12), 0, 0.12]),
    wall.at([from(0.12), EAVES - 0.1, 0.2]),
    0.05
  );
}

/** The gable that stands up from the hips at each end of the ridge. */
function gablet(b: ModelBuilder, left: Vec, right: Vec, top: Vec, out: Place) {
  const inside: Vec = [top[0] - out[0], top[1] - 0.3, top[2] - out[1]];

  const push = ([x, y, z]: Vec, k: number, up = 0): Vec => [
    x + out[0] * k,
    y + up,
    z + out[1] * k,
  ];

  b.use(BOARDS);
  b.triangle(inside, push(left, 0.02), push(right, 0.02), push(top, 0.02));
  b.use(WHITE);

  for (const side of [left, right])
    b.slab(
      [
        push(side, 0, -0.06),
        push(top, 0, -0.06),
        push(top, 0, 0.16),
        push(side, 0, 0.16),
      ],
      [out[0] * 0.24, 0, out[1] * 0.24]
    );

  b.cylinder(push(top, 0.1), push(top, 0.1, 0.55), 0.03);
}

function roof(b: ModelBuilder) {
  const [a, c, e, n2, n1, w] = EAVE.map(([x, z]): Vec => [x, EAVES, z]);
  const inside: Vec = [-1, 4, 0];

  const [south, north]: [Vec, Vec] = [
    [-4, RIDGE, 5.4],
    [2.16, RIDGE, -2.95],
  ];

  const [sl, sr]: [Vec, Vec] = [
    [-5.12, GABLE, 4.62],
    [-2.9, GABLE, 6.2],
  ];

  const [nl, nr]: [Vec, Vec] = [
    [3.3, GABLE, -2.18],
    [1.03, GABLE, -3.72],
  ];

  const [p1, p2, p3]: Vec[] = [
    [1.4, GABLE - 0.1, -4.7],
    [3.36, GABLE - 0.25, -7.3],
    [4.1, GABLE - 0.1, -3.05],
  ];

  b.use(TILE);

  // The hip at the south end, and the two long slopes.
  b.quad(inside, a, c, sr, sl);
  b.quad(inside, c, e, nl, sr);
  b.quad(inside, sr, nl, north, south);
  b.quad(inside, w, a, sl, nr);
  b.quad(inside, nr, sl, south, north);

  // The lower roof over the odd corner to the north.
  b.quad(inside, n1, w, p1, p2);
  b.triangle(inside, n2, n1, p2);
  b.quad(inside, e, n2, p2, p3);
  b.triangle(inside, w, nr, p1);
  b.triangle(inside, e, p3, nl);
  b.quad(inside, nr, nl, p3, p1);
  b.triangle(inside, p1, p3, p2);

  gablet(b, sl, sr, south, [-0.57, 0.82]);
  gablet(b, nl, nr, north, [0.57, -0.82]);

  b.use(CAP);
  b.cylinder(south, north, 0.1);

  for (const [from, to] of [
    [a, sl],
    [c, sr],
    [e, p3],
    [w, p1],
    [n1, p2],
    [n2, p2],
  ])
    b.cylinder(from, to, 0.07);

  // Dark slats that follow the shape of the lower roof's top.
  b.use(DARK);

  const middle: Vec = [2.95, GABLE + 0.02, -5];

  for (const k of [0.95, 0.76, 0.57, 0.38, 0.2]) {
    const ring = [p1, p2, p3].map(([x, y, z]): Vec => [
      middle[0] + (x - middle[0]) * k,
      y + 0.12,
      middle[2] + (z - middle[2]) * k,
    ]);

    b.cylinder(ring[0], ring[1], 0.07);
    b.cylinder(ring[0], ring[2], 0.07);
  }

  // Under the eaves: boards, the rafters' white ends, and a gutter.
  b.use(TRIM);
  sweep(b, EAVE, [
    [-OVER - 0.06, EAVES - 0.02],
    [-0.02, EAVES - 0.14],
    [0.06, EAVES - 0.14],
    [0.08, EAVES + 0.04],
    [-0.04, EAVES + 0.04],
  ]);
  b.use(WHITE);

  for (const wall of walls(b, EAVE)) {
    const count = Math.round(wall.length / 0.62);

    for (let i = 0; i < count; i++)
      wall.block(
        around((wall.length * (i + 0.5)) / count, 0.04),
        [EAVES - 0.26, EAVES - 0.12],
        -0.02,
        -0.42
      );
  }
}

/** Beams and piles under the end over the water, and steps down to it. */
function piles(b: ModelBuilder, corners: Place[]) {
  const [a, c, e] = corners;
  const south = new Elevation(b, a, c);
  const east = new Elevation(b, c, e);

  b.use(PILE);
  south.block([-0.3, south.length + 0.3], [-0.75, -0.3], 0.14, -0.3);
  south.block([-0.3, south.length + 0.3], [-1.05, -0.75], -0.2, -0.6);

  for (const v of [-0.4, -3.2, -6])
    for (const u of [0.4, 2.1, 3.8, south.length - 0.3])
      b.cylinder(south.at([u, SEA, v]), south.at([u, -0.7, v]), 0.19);

  // Braces cross between the front ones.
  for (const [from, to] of [
    [0.4, 2.1],
    [3.8, 2.1],
  ])
    b.cylinder(south.at([from, -1, -0.3]), south.at([to, -2.9, -0.3]), 0.09);

  // The wharf the building stands on.
  b.use(DECK);
  b.loft([
    corners.map(([x, z]): Vec => [x, -0.6, z]),
    corners.map(([x, z]): Vec => [x, -0.02, z]),
  ]);

  b.use(STEEL);

  const [top, foot] = [east.at([0.5, 0, 0.3]), east.at([-3.2, -2.3, 0.3])];

  for (const v of [0.3, 1.2]) {
    b.cylinder(east.at([0.5, 0, v]), east.at([-3.2, -2.3, v]), 0.06);
    b.cylinder(east.at([0.5, 1, v]), east.at([-3.2, -1.3, v]), 0.03);

    for (const t of [0, 0.5, 1]) {
      const [x, y] = [0.5 - 3.7 * t, -2.3 * t];

      b.cylinder(east.at([x, y, v]), east.at([x, y + 1, v]), 0.03);
    }
  }

  const steps = 9;

  for (let i = 0; i < steps; i++) {
    const t = (i + 0.5) / steps;
    const u = 0.5 - 3.7 * t;
    const y = top[1] + (foot[1] - top[1]) * t;

    east.block([u - 0.13, u + 0.13], [y - 0.03, y + 0.02], 1.2, 0.3);
  }
}

export const oldFerryBuilding: Civic = {
  id: "oldFerryBuilding",
  name: "Old Ferry Building",
  osm: 625699157,
  site: [1749035.7, 5428425.2, 2.1],
  instead: "building",
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    const corners = drawnIn(EAVE, OVER);
    const [south, east, northEast, north, bend, west] = walls(b, corners);

    for (const wall of [south, east, northEast, north, bend, west])
      boards(wall);

    southEnd(south, glass);
    promenade(west, glass);

    // Towards the pier, and round the north end.
    for (const u of [2.4, 6.2, 10.2])
      sashes(east, glass, around(u, 0.95), [4.45, 6.1], 2, 0.05);

    for (const u of [4.2, 8.6])
      sashes(east, glass, around(u, 0.45), [1.1, 2.5], 1);

    b.use(WHITE);
    east.block([11.2, 12.2], [0, 2.2], 0.1);
    sashes(
      northEast,
      glass,
      around(northEast.length / 2, 1.1),
      [4.45, 6.1],
      3,
      0.05
    );
    sashes(bend, glass, around(bend.length / 2, 1.1), [4.45, 6.1], 3, 0.05);
    sashes(bend, glass, around(bend.length / 2, 0.8), [0.9, 2.6], 2);
    sashes(north, glass, around(north.length / 2, 0.65), [4.45, 6.1], 2, 0.05);
    b.use(WHITE);
    north.surround(
      { u: around(north.length / 2, 0.55), y: [0, 2.3] },
      0.14,
      0.1
    );
    b.use(0x5a5a5a);
    north.block(around(north.length / 2, 0.55), [0, 2.3], 0.04);

    roof(b);
    piles(b, corners);

    return { solid: b.build(), glass: glass.build() };
  },
};
