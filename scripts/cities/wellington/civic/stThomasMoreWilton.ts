import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { bar, cross, framed, oblong, ruled, strip } from "./chapelParts";
import { type Elevation, type Opening, type Span } from "./elevation";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// St Thomas More Catholic Church, Wilton, of 1969: one wide pale roof over the
// lot, folded into a star. Four ridges meet over the middle, and those to the
// north and the south run down to eaves that rise to a point over tall windows.
//
// There is no photo of it to be had, so this is all off the council's aerial
// photos of 2022 and 2025 and the heights in the government's lidar. The
// council's own block has upright gables where the two ridges run down, which
// is why this stands in for the whole of it.
//
// Guessed: the wall that trees hide on the south, which is as the rest of it,
// and that the thin thing whose shadow lies where the ridges meet is a cross.

const WALL = 0xaaaaaa;
const PLINTH = 0x8a8a8a;
const ROOF = 0xb4b4b4;
const RIB = 0x9c9c9c;
const EDGE = 0xc6c6c6;
const SOFFIT = 0x949494;
const FRAME = 0xc0c0c0;
const DOOR = 0x5c5c5c;
const IRON = 0x505050;

/** Along the church from west to east, across it to the south, and up. */
type Spot = readonly [along: number, across: number, up: number];

const LOW = -2.8;

/** The church's own two directions, turned a little from the map's. */
const place = (s: number, t: number): Place => [
  0.9885 * s - 0.151 * t,
  0.151 * s + 0.9885 * t,
];

const at = ([s, t, y]: Spot): Vec => {
  const [x, z] = place(s, t);

  return [x, y, z];
};

const wall = (b: ModelBuilder, p: Place, q: Place) =>
  ruled(b, place(...p), place(...q));

/** Where the ridges meet. */
const TOP: Spot = [-5.1, -0.25, 8.02];
const WEST: Spot = [-16.95, -0.25, 8.02];
const EAST: Spot = [7.3, -0.25, 8.02];
const NORTH: Spot = [-5.1, -9.9, 4.38];
const SOUTH: Spot = [-5.1, 8.8, 4.22];

/** Where the roof's valleys come down to its eaves. */
const VALLEYS: Record<"nw" | "ne" | "sw" | "se", [Spot, Spot]> = {
  nw: [
    [-12.3, -8.6, 3.32],
    [-12.3, -9.4, 3.2],
  ],
  ne: [
    [2.3, -9.1, 3.36],
    [2.3, -9.45, 3.22],
  ],
  sw: [
    [-12.3, 7.75, 3.5],
    [-12.3, 8.25, 3.34],
  ],
  se: [
    [2.3, 7.75, 3.5],
    [2.3, 8.25, 3.3],
  ],
};

/** The corners of the hip at the east, and of the small gable over it. */
const HIP: [Spot, Spot, Spot, Spot] = [
  [7.3, -2.9, 6.62],
  [7.3, 2.24, 6.62],
  [14.8, 7.75, 3.5],
  [14.8, -9.1, 3.36],
];

const PROW: Spot = [16.5, -0.6, 6.08];
const ROOT: Spot = [8.6, -0.6, 6.08];

const SHOULDERS: [Spot, Spot] = [
  [14.86, -4.75, 3.5],
  [14.86, 3.55, 3.52],
];

/** How deep the roof's edge is. */
const THICK = 0.34;

/** One fold of the roof, with ribs that run along the church or across it. */
function fold(b: ModelBuilder, points: Spot[], ribs: 0 | 1) {
  const up = points.map(at);
  const under = up.map(([x, y, z]): Vec => [x, y - THICK, z]);
  const [x, , z] = up[0];

  b.use(ROOF);
  b.polygon([x, -50, z], up);
  b.use(SOFFIT);
  b.polygon([x, 50, z], under);
  b.use(RIB);

  const [low, high] = [Math.min, Math.max].map((pick) =>
    pick(...points.map((p) => p[ribs]))
  );

  for (let k = low + 0.3; k < high - 0.1; k += 0.6) {
    const ends = points.flatMap((p, i): Spot[] => {
      const q = points[(i + 1) % points.length];
      const [m, n] = [p[ribs], q[ribs]];

      if (m < k === n < k) return [];
      const f = (k - m) / (n - m);

      return [
        [
          p[0] + (q[0] - p[0]) * f,
          p[1] + (q[1] - p[1]) * f,
          p[2] + (q[2] - p[2]) * f + 0.015,
        ],
      ];
    });

    if (ends.length !== 2) continue;

    const side = ([s, t, y]: Spot, by: number) =>
      at(ribs ? [s, t + by, y] : [s + by, t, y]);

    b.polygon(
      [x, -50, z],
      [
        side(ends[0], -0.025),
        side(ends[1], -0.025),
        side(ends[1], 0.025),
        side(ends[0], 0.025),
      ]
    );
  }
}

function roof(b: ModelBuilder) {
  const { nw, ne, sw, se } = VALLEYS;
  const northWest: Spot = [-16.95, -8.6, 3.32];
  const southWest: Spot = [-16.95, 7.75, 3.5];

  fold(b, [WEST, TOP, nw[0], northWest], 0);
  fold(b, [WEST, TOP, sw[0], southWest], 0);
  fold(b, [TOP, EAST, HIP[0], HIP[3], ne[0]], 0);
  fold(b, [TOP, EAST, HIP[1], HIP[2], se[0]], 0);
  fold(b, [TOP, NORTH, nw[1], nw[0]], 0);
  fold(b, [TOP, NORTH, ne[1], ne[0]], 0);
  fold(b, [TOP, SOUTH, sw[1], sw[0]], 0);
  fold(b, [TOP, SOUTH, se[1], se[0]], 0);
  // The hip, but for what the small gable stands on.
  fold(b, [HIP[0], HIP[1], ROOT], 1);
  fold(b, [HIP[0], ROOT, SHOULDERS[0], HIP[3]], 1);
  fold(b, [HIP[1], ROOT, SHOULDERS[1], HIP[2]], 1);

  for (const shoulder of SHOULDERS) fold(b, [ROOT, PROW, shoulder], 0);

  // The white edge all the way round.
  const round: Spot[] = [
    WEST,
    southWest,
    ...sw,
    SOUTH,
    se[1],
    se[0],
    HIP[2],
    SHOULDERS[1],
    PROW,
    SHOULDERS[0],
    HIP[3],
    ...ne,
    NORTH,
    nw[1],
    nw[0],
    northWest,
  ];

  const middle = at([-2, 0, 0]);

  b.use(EDGE);

  for (const [i, p] of round.entries()) {
    const [v, w] = [at(p), at(round[(i + 1) % round.length])];

    b.quad(
      [middle[0], (v[1] + w[1]) / 2, middle[2]],
      [v[0], v[1] + 0.03, v[2]],
      [w[0], w[1] + 0.03, w[2]],
      [w[0], w[1] - THICK, w[2]],
      [v[0], v[1] - THICK, v[2]]
    );
  }

  // The caps on its ridges and hips, and the end of the main one.
  for (const [p, q] of [
    [WEST, EAST],
    [TOP, NORTH],
    [TOP, SOUTH],
    [HIP[0], HIP[3]],
    [HIP[1], HIP[2]],
    [ROOT, PROW],
  ])
    bar(b, at(p), at(q), 0.055, [1, 0]);

  b.use(WALL);
  b.triangle(middle, at(EAST), at(HIP[0]), at(HIP[1]));
}

/** A flat wall from its foot up to a line of [along, up]s under the roof. */
function side(e: Elevation, [l, r]: Span, top: readonly Span[]) {
  const { b } = e;

  b.use(WALL);
  e.face(
    [[r, LOW], [l, LOW], ...top].map(([u, y]) => [u, y, 0] as const),
    [0, 0, 1]
  );
  b.use(PLINTH);
  strip(e, [l, r], [LOW, 0.42], 0.02);
}

const level = ([l, r]: Span, y: number): Span[] => [
  [l, y],
  [r, y],
];

/** A window in a plain frame, with a bar across it. */
function pane(
  e: Elevation,
  glass: PaneBuilder,
  hole: Opening,
  bar = 0.42,
  glow = 0x78
) {
  const [sill, top] = hole.y;

  framed(e, glass, hole, {
    paint: FRAME,
    wide: 0.05,
    out: 0.09,
    across: 1,
    glow,
    sill: 0.1,
  });

  if (!bar) return;
  const y = sill + (top - sill) * bar;

  e.b.use(FRAME);
  strip(e, hole.u, [y - 0.03, y + 0.03], 0.082);
}

/** The two sides of the star: five tall windows each, between fins. */
function star(b: ModelBuilder, glass: PaneBuilder) {
  for (const [e, l, r, middle, peak] of [
    [wall(b, [2.16, -9.25], [-12.2, -9.25]), -2.16, 12.2, 5.1, 4.4],
    [wall(b, [-12.2, 8.06], [2.16, 8.06]), -12.2, 2.16, -5.1, 4.3],
  ] as const) {
    const under = (u: number) =>
      peak - 0.1 - (Math.abs(u - middle) / 7.18) * (peak - 3.3);

    side(
      e,
      [l, r],
      [
        [l, under(l)],
        [middle, under(middle)],
        [r, under(r)],
      ]
    );

    for (const i of [-2, -1, 0, 1, 2]) {
      const u = middle + i * 2.44;
      const top = Math.min(under(u - 0.5), under(u + 0.5)) - 0.3;

      pane(e, glass, oblong([u - 0.46, u + 0.46], [1.34, top]));
      b.use(FRAME);
      e.block([u - 0.52, u + 0.52], [1.02, 1.28], 0.1);
      b.use(WALL);

      for (const k of [-0.6, 0.6])
        e.block([u + k - 0.06, u + k + 0.06], [0.42, top + 0.2], 0.26);
    }

    // A white box high up between each outer pair.
    b.use(EDGE);

    for (const i of [-1.5, 1.5]) {
      const u = middle + i * 2.44;

      e.block([u - 0.38, u + 0.38], [2.28, 2.84], 0.24);
    }
  }

  // Where the star's sides come back to the rest.
  for (const [p, q, foot, end] of [
    [[2.16, -8.77], [2.16, -9.25], 8.77, 9.25],
    [[-12.2, -9.25], [-12.2, -8.1], -9.25, -8.1],
    [[-12.2, 7.41], [-12.2, 8.06], 7.41, 8.06],
    [[2.16, 8.06], [2.16, 7.41], -8.06, -7.41],
  ] satisfies [Place, Place, number, number][])
    side(wall(b, p, q), [foot, end], level([foot, end], 3.1));
}

function ends(b: ModelBuilder, glass: PaneBuilder) {
  const north = wall(b, [14.3, -8.77], [2.16, -8.77]);
  const south = wall(b, [2.16, 7.41], [14.3, 7.41]);

  side(north, [-14.3, -2.16], level([-14.3, -2.16], 3.3));
  side(south, [2.16, 14.3], level([2.16, 14.3], 3.4));

  for (const [l, r] of [
    [8.86, 9.86],
    [10.58, 11.1],
    [11.74, 12.76],
  ])
    pane(south, glass, oblong([l, r], [1.92, 3.12]), 0);

  // The street end, with a slot of glass up the middle of its gable.
  const east = wall(b, [14.3, 7.41], [14.3, -8.77]);

  side(
    east,
    [-7.41, 8.77],
    [
      [-7.41, 3.3],
      [-3.8, 3.5],
      [0.6, 5.8],
      [4.6, 3.5],
      [8.77, 3.3],
    ]
  );
  pane(east, glass, oblong([-5.2, -4.2], [1.26, 3.12]));
  pane(east, glass, oblong([5.32, 6.32], [1.42, 3.12]));
  pane(east, glass, oblong([-7.3, -6.7], [0.24, 3.1]));
  pane(east, glass, oblong([0.44, 0.76], [0.1, 5.42]), 0.6, 0xa0);
  b.use(FRAME);

  for (const [p, q] of [
    [0.24, 0.39],
    [0.81, 0.96],
  ])
    east.block([p, q], [-0.6, 5.5], 0.13);

  // The blank west end, with small windows in threes under a dark eave.
  const west = wall(b, [-16.47, -8.1], [-16.47, 7.41]);

  side(
    west,
    [-8.1, 7.41],
    [
      [-8.1, 3.4],
      [-0.25, 7.84],
      [7.41, 3.5],
    ]
  );

  for (const u of [-6.33, -5.2, -4.06, 2.98, 4.12, 5.26])
    pane(west, glass, oblong([u - 0.27, u + 0.27], [3.1, 3.64]), 0, 0x58);

  for (const u of [-1.27, 0.24])
    for (const y of [4.86, 6.68])
      pane(west, glass, oblong([u - 0.17, u + 0.17], [y, y + 0.34]), 0, 0x90);

  pane(west, glass, oblong([6.52, 7.3], [1.52, 3.3]));

  const back = wall(b, [-12.2, -8.1], [-16.47, -8.1]);

  side(back, [12.2, 16.47], level([12.2, 16.47], 3.3));
  side(
    wall(b, [-16.47, 7.41], [-12.2, 7.41]),
    [-16.47, -12.2],
    level([-16.47, -12.2], 3.4)
  );
}

/** The little gabled porch at the west, its door in its north side. */
function porch(b: ModelBuilder) {
  const [l, r, out] = [-1.6, 0.66, -18.2];
  const front = wall(b, [out, l], [out, r]);
  const left = wall(b, [-16.47, l], [out, l]);
  const right = wall(b, [out, r], [-16.47, r]);

  const middle = (l + r) / 2;

  side(
    front,
    [l, r],
    [
      [l, 2.6],
      [middle, 3.2],
      [r, 2.6],
    ]
  );
  side(left, [16.47, 18.2], level([16.47, 18.2], 2.6));
  side(right, [-18.2, -16.47], level([-18.2, -16.47], 2.6));
  b.use(DOOR);
  strip(left, [16.86, 17.72], [0.24, 2.36], 0.04);
  b.use(FRAME);
  left.surround(oblong([16.86, 17.72], [0.24, 2.36]), 0.07, 0.07);

  for (const way of [-1, 1]) {
    const eave = middle + way * 1.32;

    fold(
      b,
      [
        [out - 0.2, middle, 3.62],
        [-16.4, middle, 3.62],
        [-16.4, eave, 2.96],
        [out - 0.2, eave, 2.96],
      ],
      0
    );
    b.use(EDGE);
    front.face(
      [
        [middle, 3.66, 0.21],
        [eave, 3, 0.21],
        [eave, 2.6, 0.21],
        [middle, 3.26, 0.21],
      ],
      [0, 0, 1]
    );
    (way < 0 ? left : right).block(
      way < 0 ? [16.4, 18.41] : [-18.41, -16.4],
      [2.6, 3],
      0.21,
      0.1
    );
  }
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();

  roof(b);
  star(b, glass);
  ends(b, glass);
  porch(b);

  // The cross, over the place where the ridges meet.
  b.use(IRON);
  cross(wall(b, [-9, TOP[1]], [0, TOP[1]]), [TOP[0], TOP[2] - 0.1, 0], {
    high: 2.2,
    wide: 0.95,
    half: 0.04,
    arm: 0.7,
  });

  return { solid: b.build(), glass: glass.build() };
}

export const stThomasMoreWilton: Civic = {
  id: "stThomasMoreWilton",
  name: "St Thomas More Catholic Church, Wilton",
  osm: 406327314,
  site: [1747088.8, 5429531.1, 139.6],
  instead: "building",
  create,
};
