import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { sashes } from "./cubaParts";
import { Elevation, head, type Opening, type Span } from "./elevation";
import { around, bar, ends, patch, sheet } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import { rod } from "./shopParts";
import type { Civic } from "./types";

// Dr Ewart's house and surgery at 279 Willis Street (Hoggard and Prouse,
// 1909): an Arts and Crafts house in rough stucco, with tiled gables on deep
// bracketed eaves, a shaped gable over its porch, a balcony, and a carriage
// arch through its east end. The house and that end are modelled; the wing on
// Victoria Street (Athfield Architects, 1985) is the council's block with its
// windows and balcony added.
//
// From Heritage New Zealand's two photos and its description, with the roof
// off the council's survey of 2022 and its aerial photo of 2025. The signboard
// at the gate is left out.
//
// Guessed: what's under the arch, the walls round the glass-roofed yard, and
// the porch behind its trees.

const STUCCO = 0x868686;
const TRIM = 0x424242;
const RED = 0x4c4c4c;
const SILL = 0x505050;
const TILE = 0x5e5e5e;
const COURSE = 0x4e4e4e;
const SOFFIT = 0x4a4a4a;
const IRON = 0x3e3e3e;
const POT = 0x545454;
const WHITE = 0x909090;
const DARK = 0x3a3a3a;

const FOOT = -0.9;
const GROUND = 0.15;
const [C, S] = [0.9135, 0.4068];

/** The house's own plan: `u` back from Willis Street, and `v` across it. */
const place = (u: number, v: number): Place => [C * u - S * v, S * u + C * v];

const at = (u: number, y: number, v: number): Vec => {
  const [x, z] = place(u, v);

  return [x, y, z];
};

/** Its walls: west, north and south, and where the roof's edges are. */
const WALLS = { west: -36.4, north: -3.95, south: 6.1 };
const EAVES = { west: -37.3, north: -4.8, south: 7 };
const EDGE = 7.3;
const TOP = 10.62;
const RIDGE = 1.4;

const north = (_: number, v: number) => EDGE + 0.535 * (v - EAVES.north);
const south = (_: number, v: number) => EDGE + 0.593 * (EAVES.south - v);
const west = (u: number) => EDGE + 0.603 * (u - EAVES.west);
const east = (u: number) => EDGE + 0.593 * (-9 - u);

/** The two gables on the north side, and how far each side their eaves are. */
const GABLES = [
  { u: -33.65, half: 3.65 },
  { u: -21.35, half: 3.55 },
];

const GABLE_TOP = 9.4;

const gable = (middle: number, half: number) => (u: number) =>
  GABLE_TOP - ((GABLE_TOP - EDGE) / half) * Math.abs(u - middle);

const link = (u: number) => 8.62 - 0.56 * Math.abs(u + 12);
const room = (u: number) => 9.3 - 0.45 * Math.abs(u + 9.2);

interface Slope {
  /** Its corners on plan, convex. */
  edge: readonly Place[];
  y: (u: number, v: number) => number;
  /** The way its tiles' courses go: along `u` or `v`. */
  along: "u" | "v";
}

const SLOPES: readonly Slope[] = [
  {
    edge: [
      [EAVES.west, EAVES.north],
      [-33.65, EAVES.north],
      [-33.65, -0.7],
      [-31.8, RIDGE],
      [EAVES.west, EAVES.south],
    ],
    y: west,
    along: "v",
  },
  {
    edge: [
      [-33.65, EAVES.north],
      [-30, EAVES.north],
      [-33.65, -0.7],
    ],
    y: gable(-33.65, 3.65),
    along: "v",
  },
  {
    edge: [
      [-30, EAVES.north],
      [-24.9, EAVES.north],
      [-21.35, -0.88],
      [-21.35, RIDGE],
      [-31.8, RIDGE],
      [-33.65, -0.7],
    ],
    y: north,
    along: "u",
  },
  {
    edge: [
      [-24.9, EAVES.north],
      [-21.35, EAVES.north],
      [-21.35, -0.88],
    ],
    y: gable(-21.35, 3.55),
    along: "v",
  },
  {
    edge: [
      [-21.35, EAVES.north],
      [-17.8, EAVES.north],
      [-21.35, -0.88],
    ],
    y: gable(-21.35, 3.55),
    along: "v",
  },
  {
    edge: [
      [-17.8, EAVES.north],
      [-14.4, EAVES.north],
      [-12, -2.3],
      [-12, -1.4],
      [-14.6, RIDGE],
      [-21.35, RIDGE],
      [-21.35, -0.88],
    ],
    y: north,
    along: "u",
  },
  {
    edge: [
      [EAVES.west, EAVES.south],
      [-31.8, RIDGE],
      [-14.6, RIDGE],
      [-9, EAVES.south],
    ],
    y: south,
    along: "u",
  },
  {
    edge: [
      [-14.6, RIDGE],
      [-12, -1.4],
      [-9, -1.4],
      [-9, EAVES.south],
    ],
    y: east,
    along: "v",
  },
  {
    edge: [
      [-15.4, -6.86],
      [-12, -6.86],
      [-12, -1.4],
      [-15.4, -1.4],
    ],
    y: link,
    along: "v",
  },
  {
    edge: [
      [-12, -6.86],
      [-9.1, -6.86],
      [-9.1, -1.2],
      [-12, -1.2],
    ],
    y: link,
    along: "v",
  },
  {
    edge: [
      [-13, 0.7],
      [-9.2, 4.3],
      [-9.2, 7.7],
      [-13, 7.7],
    ],
    y: room,
    along: "v",
  },
  {
    edge: [
      [-9.2, 4.3],
      [-5, 0.7],
      [-5, 7.7],
      [-9.2, 7.7],
    ],
    y: room,
    along: "v",
  },
  {
    edge: [
      [-13, 0.7],
      [-5, 0.7],
      [-9.2, 4.3],
    ],
    y: (_, v) => 7.4 + 0.528 * (v - 0.7),
    along: "u",
  },
];

/** A flat face from places on plan and heights, seen from the way of `facing`. */
function face(b: ModelBuilder, points: readonly Vec[], facing: Vec) {
  const middle = [0, 1, 2].map(
    (k) => points.reduce((sum, p) => sum + p[k], 0) / points.length
  );

  b.polygon(
    at(middle[0] - facing[0], middle[1] - facing[1], middle[2] - facing[2]),
    points.map(([u, y, v]) => at(u, y, v))
  );
}

/** Where a line across a convex shape goes in and out of it. */
function across(edge: readonly Place[], k: 0 | 1, level: number): Span | null {
  const hits = edge.flatMap((p, i) => {
    const q = edge[(i + 1) % edge.length];

    if (p[k] > level === q[k] > level) return [];
    const t = (level - p[k]) / (q[k] - p[k]);

    return [p[1 - k] + (q[1 - k] - p[1 - k]) * t];
  });

  return hits.length < 2 ? null : [Math.min(...hits), Math.max(...hits)];
}

/** The roof's slopes, with the courses of their tiles. */
function roof(b: ModelBuilder) {
  for (const { edge, y, along } of SLOPES) {
    b.use(TILE);
    face(
      b,
      edge.map(([u, v]) => [u, y(u, v), v] as const),
      [0, 1, 0]
    );
    b.use(COURSE);
    const k = along === "u" ? 1 : 0;
    const levels = edge.map((p) => p[k]);
    const [from, to] = [Math.min(...levels), Math.max(...levels)];

    for (let level = from + 0.34; level < to - 0.1; level += 0.34) {
      const span = across(edge, k, level);

      if (!span || span[1] - span[0] < 0.2) continue;

      const corner = (t: number, up: number): Vec => {
        const [u, v] = k ? [t, up] : [up, t];

        return [u, y(u, v) + 0.012, v];
      };

      face(
        b,
        [
          corner(span[0], level),
          corner(span[1], level),
          corner(span[1], level + 0.05),
          corner(span[0], level + 0.05),
        ],
        [0, 1, 0]
      );
    }
  }

  // Ridges and hips.
  b.use(0x646464);
  b.sides = 6;

  for (const [p, q] of [
    [
      [-31.8, TOP, RIDGE],
      [-14.6, TOP, RIDGE],
    ],
    [
      [-31.8, TOP, RIDGE],
      [EAVES.west, EDGE, EAVES.south],
    ],
    [
      [-31.8, TOP, RIDGE],
      [-33.65, 9.49, -0.7],
    ],
    [
      [-33.65, 9.46, -0.7],
      [-33.65, 9.44, EAVES.north],
    ],
    [
      [-21.35, GABLE_TOP, -0.9],
      [-21.35, GABLE_TOP, EAVES.north],
    ],
    [
      [-14.6, TOP, RIDGE],
      [-9, EDGE, EAVES.south],
    ],
    [
      [-14.6, TOP, RIDGE],
      [-12, 9.06, -1.4],
    ],
    [
      [-12, 8.62, -6.8],
      [-12, 8.62, -2.3],
    ],
    [
      [-9.2, 9.3, 4.3],
      [-9.2, 9.3, 7.7],
    ],
  ] satisfies [Vec, Vec][])
    b.cylinder(at(...p), at(...q), 0.09);

  b.sides = 8;
}

/** A curved bracket under the eaves, `out` m deep. */
function bracket(wall: Elevation, u: number, top: number, out: number) {
  wall.moulding(around(u, 0.055), [
    [0, top],
    [0, top - out * 1.15],
    [0.13, top - out * 1.15],
    [out * 0.36, top - out * 0.5],
    [out * 0.98, top - 0.13],
    [out * 0.98, top],
  ]);
}

/** Gutters, and the dark undersides behind them. */
function eaves(b: ModelBuilder, front: Elevation, side: Elevation) {
  const low = EDGE - 0.16;
  b.use(SOFFIT);
  face(
    b,
    [
      [EAVES.west, low, EAVES.north],
      [EAVES.west, low, EAVES.south],
      [WALLS.west, low + 0.02, EAVES.south],
      [WALLS.west, low + 0.02, EAVES.north],
    ],
    [0, -1, 0]
  );
  face(
    b,
    [
      [WALLS.west, low, WALLS.south],
      [-13, low, WALLS.south],
      [-13, low, EAVES.south],
      [WALLS.west, low, EAVES.south],
    ],
    [0, -1, 0]
  );

  const level: Span[] = [
    [-30, -24.9],
    [-17.8, -14.6],
  ];

  for (const [l, r] of level) {
    b.use(SOFFIT);
    face(
      b,
      [
        [l, low, WALLS.north],
        [r, low, WALLS.north],
        [r, low, EAVES.north],
        [l, low, EAVES.north],
      ],
      [0, -1, 0]
    );
    b.use(TRIM);
    side.block([-15.5 - r, -15.5 - l], [low, EDGE + 0.02], 0.88, 0.8);
  }

  // The street's gutter goes along the whole of that end, and on down the south.
  b.use(TRIM);
  front.block([-0.85, 10.95], [low, EDGE + 0.02], 0.93, 0.84);

  const back = new Elevation(
    b,
    place(EAVES.west, EAVES.south),
    place(-13, EAVES.south)
  );

  back.block([0, back.length], [low, EDGE + 0.02], 0.03, -0.05);

  for (const { u, half } of GABLES) {
    const middle = -15.5 - u;
    const y = gable(u, half);
    const feet: Span = [middle - half, middle + half];

    // Under its two slopes, with rafters, and the boards along its edge.
    for (const way of [-1, 1]) {
      const foot = way < 0 ? feet[0] : feet[1];
      b.use(SOFFIT);
      side.face(
        [
          [middle, GABLE_TOP - 0.12, 0],
          [foot, EDGE - 0.12, 0],
          [foot, EDGE - 0.12, 0.84],
          [middle, GABLE_TOP - 0.12, 0.84],
        ],
        [way * 0.4, -1, 0]
      );
      b.use(TRIM);
      side.shape(
        [
          [middle, GABLE_TOP + 0.03],
          [middle, GABLE_TOP - 0.24],
          [foot, EDGE - 0.24],
          [foot, EDGE + 0.03],
        ],
        0.89,
        0.8
      );

      for (const share of [0.42, 0.9]) {
        const along = middle + way * half * share;
        bracket(side, along, y(-15.5 - along) - 0.2, 0.74);
      }
    }
  }

  b.use(TRIM);

  for (const n of [1, 2.4, 8.9, 11, 13.9]) bracket(side, n, low, 0.74);

  for (const w of [0.08, 1.75, 3.85, 6, 8.15, 9.95])
    bracket(front, w, low, 0.82);
}

const narrow = (middle: number, wide: number, y: Span): Opening => ({
  u: around(middle, wide / 2),
  y,
});

const FRAME = { v: -0.17, paint: RED, frame: 0.06 };

/** The north side, which faces the car park: west is to its right. */
function northSide(side: Elevation, glass: PaneBuilder) {
  const { b } = side;
  const upper: Span = [4.95, 6.7];
  const threes = [1.15, 2.05, 2.95].map((n) => narrow(n, 0.5, upper));
  const fours = [4.75, 5.65, 6.55, 7.45].map((n) => narrow(n, 0.46, upper));
  const pair = [14.4, 15.25].map((n) => narrow(n, 0.52, upper));
  const small = [17.2, 19.55].map((n) => narrow(n, 0.5, [5.25, 6.85]));

  const doors = [9.95, 12.2].map((n): Opening => ({
    u: around(n, 0.5),
    y: [4.12, 6.6],
    rise: 0.5,
  }));

  const low: Opening[] = [
    narrow(1.8, 1.7, [1.2, 3.1]),
    narrow(4.25, 0.6, [0.85, 3.1]),
    narrow(8.05, 0.6, [0.85, 3.1]),
    narrow(14.8, 1.05, [1.15, 3.45]),
    narrow(16.85, 1, [1.15, 3]),
    narrow(20, 1, [1.15, 3]),
  ];

  const holes = [...threes, ...fours, ...pair, ...small, ...doors, ...low];
  b.use(STUCCO);
  side.skin([-0.9, side.length], [FOOT, EDGE - 0.14], 0, holes, -0.22);

  for (const { u, half } of GABLES) {
    const middle = -15.5 - u;
    sheet(
      side,
      [
        [middle - half, EDGE - 0.14],
        [middle + half, EDGE - 0.14],
        [middle, GABLE_TOP - 0.14],
      ],
      0
    );
  }

  for (const hole of [...threes, ...fours, ...pair, ...small])
    sashes(side, glass, hole, { ...FRAME, glow: 0x70 });

  for (const [i, hole] of low.entries())
    sashes(side, glass, hole, {
      ...FRAME,
      meet: i === 3 ? 0.72 : 0,
      across: [3, 1, 1, 2, 2, 2][i],
      glow: 0x78,
    });

  // French doors under round heads.
  for (const hole of doors)
    sashes(side, glass, hole, {
      v: -0.17,
      paint: TRIM,
      meet: 0.28,
      grid: [4, 6],
      glow: 0x78,
    });

  // One sill to each lot of windows.
  b.use(SILL);

  for (const [l, r, y] of [
    [0.75, 3.35, 4.95],
    [4.4, 7.8, 4.95],
    [14, 15.65, 4.95],
    [16.85, 17.55, 5.25],
    [19.2, 19.9, 5.25],
    [0.8, 2.8, 1.2],
    [3.85, 4.65, 0.85],
    [7.65, 8.45, 0.85],
    [14.15, 15.45, 1.15],
    [16.2, 17.5, 1.15],
    [19.35, 20.65, 1.15],
  ])
    side.block([l, r], [y - 0.13, y], 0.08, -0.1);

  // A chimney breast that starts half way up, on three small corbels.
  b.use(STUCCO);
  side.block(around(18.3, 0.44), [3.85, 9.05], 0.24, 0);

  for (const n of [-0.32, 0, 0.32])
    side.block(around(18.3 + n, 0.11), [3.7, 3.85], 0.2, 0);

  porch(side);
  bay(side, glass, [9.4, 12.7], { y: [0.95, 2.95], out: 0.55, lights: 4 });
  b.use(TILE);
  side.moulding(
    [9.15, 12.95],
    [
      [0, 3.12],
      [0.8, 3.12],
      [0.8, 3.22],
      [0, 3.52],
    ]
  );
  b.use(TRIM);
  side.row([9.3, 12.8], [3, 3.12], 0.72, 0.5, 0.1, 0.5);
  balcony(side);

  b.use(TRIM);

  for (const n of [0.35, 13.5])
    side.block(around(n, 0.05), [GROUND, EDGE - 0.5], 0.13, 0.02, "upright");
}

/** The arched porch, and the shaped gable over it. */
function porch(side: Elevation) {
  const { b } = side;
  const middle = 6.15;
  const out = 0.5;

  const door: Opening = {
    u: around(middle, 0.72),
    y: [FOOT, 2.85],
    rise: 0.72,
  };

  b.use(STUCCO);
  side.skin(around(middle, 1.35), [FOOT, 3.12], out, [door], 0.02);
  ends(side, around(middle, 1.35), [FOOT, 3.12], out);
  b.use(DARK, 0x242424);
  patch(side, door.u, [FOOT, 2.85], 0.03);
  b.use(RED);
  patch(side, around(middle, 0.5), [0.7, 2.55], 0.04);
  b.use(0x707070);

  for (const [i, v] of [out + 0.85, out + 0.5, out + 0.1].entries())
    side.block(
      around(middle, 0.9 - i * 0.06),
      [FOOT, 0.32 + i * 0.17],
      v,
      0.02
    );

  // Shoulders that curve up to a round head.
  const half: Span[] = [
    [1.4, 3.12],
    [1.3, 3.2],
    [0.9, 3.26],
    [0.62, 3.44],
    [0.5, 3.68],
    [0.3, 3.84],
    [0, 3.92],
  ];

  b.use(STUCCO);

  for (let i = 1; i < half.length; i++) {
    const [[p, low], [q, high]] = [half[i - 1], half[i]];
    sheet(
      side,
      [
        [middle - p, low],
        [middle + p, low],
        [middle + q, high],
        [middle - q, high],
      ],
      out
    );
  }

  b.use(TRIM);
  side.band(
    [
      ...half.map(([n, y]): Span => [middle - n, y]),
      ...half
        .slice(0, -1)
        .reverse()
        .map(([n, y]): Span => [middle + n, y]),
    ],
    0.09,
    out + 0.08,
    0
  );
}

/** A window that stands out from the wall, on a wall of its own. */
function bay(
  wall: Elevation,
  glass: PaneBuilder,
  [l, r]: Span,
  { y: [low, high], out, lights }: { y: Span; out: number; lights: number }
) {
  const { b } = wall;
  b.use(STUCCO);
  wall.block([l, r], [FOOT, low - 0.12], out, 0);
  b.use(SILL);
  wall.block([l - 0.08, r + 0.08], [low - 0.14, low], out + 0.08, 0);
  b.use(RED);
  bar(wall, [l, r], [high - 0.08, high + 0.16], out, 0);
  ends(wall, [l, r], [low, high + 0.16], out - 0.02);
  const step = (r - l - 0.16) / lights;

  for (let i = 0; i < lights; i++) {
    const from = l + 0.08 + i * step;
    wall.glaze(
      glass,
      { u: [from, from + step], y: [low, high] },
      { v: out - 0.06, across: 1, lit: 1, glow: 0x70 }
    );
  }

  b.use(RED);

  for (let i = 0; i <= lights; i++)
    wall.block(
      around(l + 0.08 + i * step, i % lights ? 0.06 : 0.09),
      [low, high],
      out,
      out - 0.1,
      "upright"
    );
  bar(wall, [l, r], [high - 0.5, high - 0.44], out - 0.02, out - 0.07);

  // A light in each end.
  for (const [p, q] of [
    [wall.place(l - 0.01, 0.1), wall.place(l - 0.01, out - 0.1)],
    [wall.place(r + 0.01, out - 0.1), wall.place(r + 0.01, 0.1)],
  ] satisfies [Place, Place][]) {
    const end = new Elevation(b, p, q);
    end.glaze(
      glass,
      { u: [0, end.length], y: [low, high - 0.08] },
      { v: 0.03, across: 1, lit: 1, glow: 0x58 }
    );
  }
}

/** The iron balcony across the two arched doors. */
function balcony(side: Elevation) {
  const { b } = side;
  const [l, r] = [8.75, 13.35];
  const [floor, top, out] = [4.08, 5.05, 1];
  b.use(TRIM);
  side.block([l, r], [floor - 0.12, floor], out, 0);
  b.use(IRON);
  side.block([l, r], [top - 0.04, top], out, out - 0.04);

  for (const n of [l, r - 0.04])
    side.block([n, n + 0.04], [top - 0.04, top], out - 0.04, 0);

  for (let n = l; n < r + 0.01; n += 0.14)
    patch(side, around(n, 0.012), [floor, top], out - 0.01);

  for (const [n, way] of [
    [l + 0.01, -1],
    [r - 0.01, 1],
  ])
    for (let v = 0.12; v < out; v += 0.14)
      for (const facing of [way, -way])
        side.face(
          [
            [n, floor, v - 0.012],
            [n, floor, v + 0.012],
            [n, top, v + 0.012],
            [n, top, v - 0.012],
          ],
          [facing, 0, 0]
        );

  for (const n of [l + 0.3, 11.05, r - 0.3]) {
    rod(side, [n, 3.3, 0.02], [n, 4, out - 0.1], 0.025);
    rod(side, [n, 3.3, 0.03], [n, 3.98, 0.03], 0.025);
  }
}

/** The end on Willis Street. */
function street(front: Elevation, glass: PaneBuilder) {
  const { b } = front;

  const upper = [2.6, 4.75, 6.9].map((w) => narrow(w, 1.1, [4.88, 6.55]));
  const low = narrow(6.5, 1.35, [1.25, 2.98]);

  const arch: Opening = {
    u: around(8.8, 0.7),
    y: [FOOT, 2.95],
    rise: 0.7,
  };

  b.use(STUCCO);
  front.skin(
    [0, front.length],
    [FOOT, EDGE - 0.14],
    0,
    [...upper, low, arch],
    -0.24
  );

  for (const hole of upper)
    sashes(front, glass, hole, { ...FRAME, meet: 0.55, across: 2, glow: 0x78 });
  sashes(front, glass, low, { ...FRAME, meet: 0, across: 2, glow: 0x78 });
  b.use(0x444444);
  patch(front, arch.u, [FOOT, 2.95], -0.22);
  b.use(SILL);
  front.block([5.7, 7.4], [1.1, 1.25], 0.12, -0.1);

  // A shelf for flowers under the three windows, on small brackets.
  b.use(TRIM);
  front.block([1.75, 7.8], [4.48, 4.84], 0.42, 0.34);
  front.block([1.75, 7.8], [4.48, 4.54], 0.42, 0);

  for (const w of [1.75, 7.72]) front.block([w, w + 0.08], [4.48, 4.84], 0.36);
  front.row([1.95, 7.65], [4.28, 4.48], 0.36, 0.8, 0.12, 0);

  // The wide window, under a tiled hood on rafters.
  bay(front, glass, [1.05, 4.4], { y: [1.27, 3.02], out: 0.6, lights: 4 });

  const [hood, edge]: [Span, Span] = [
    [0.02, 4.05],
    [1.12, 3.2],
  ];

  b.use(TILE);
  front.face(
    [
      [0.3, hood[1], hood[0]],
      [5.1, hood[1], hood[0]],
      [5.1, edge[1], edge[0]],
      [0.3, edge[1], edge[0]],
    ],
    [0, 1, 0.8]
  );
  b.use(COURSE);

  for (let i = 1; i < 5; i++) {
    const [v, y] = [0, 1].map((k) => hood[k] + ((edge[k] - hood[k]) * i) / 5);

    front.face(
      [
        [0.3, y + 0.016, v],
        [5.1, y + 0.016, v],
        [5.1, y - 0.025, v + 0.055],
        [0.3, y - 0.025, v + 0.055],
      ],
      [0, 1, 0.8]
    );
  }

  b.use(TRIM);
  front.face(
    [
      [0.3, hood[1] - 0.09, hood[0]],
      [5.1, hood[1] - 0.09, hood[0]],
      [5.1, edge[1] - 0.09, edge[0]],
      [0.3, edge[1] - 0.09, edge[0]],
    ],
    [0, -1, -0.8]
  );
  front.block(
    [0.3, 5.1],
    [edge[1] - 0.1, edge[1] + 0.01],
    edge[0] + 0.03,
    edge[0] - 0.02
  );

  for (const [w, way] of [
    [0.3, -1],
    [5.1, 1],
  ])
    front.face(
      [
        [w, hood[1], hood[0]],
        [w, hood[1] - 0.1, hood[0]],
        [w, edge[1] - 0.1, edge[0]],
        [w, edge[1], edge[0]],
      ],
      [way, 0, 0]
    );
  front.row(
    [0.5, 4.9],
    [edge[1] - 0.16, edge[1] - 0.06],
    1.06,
    0.62,
    0.09,
    0.62
  );

  for (const w of [0.14, 9.85]) {
    front.block(around(w, 0.05), [GROUND, EDGE - 0.6], 0.13, 0.02, "upright");
    front.block(around(w, 0.1), [EDGE - 0.75, EDGE - 0.5], 0.2, 0.02);
  }

  // The plaque by the window.
  b.use(0x686868);
  front.disc(0.62, 2.05, 0.16, 0.03, { sides: 10, back: 0 });
}

/** The part with the carriage arch, and what's round the yard behind it. */
function eastEnd(b: ModelBuilder, glass: PaneBuilder) {
  const gate = new Elevation(b, place(-14.6, -7), place(-14.6, WALLS.north));
  const high = 6.8;

  const arch: Opening = {
    u: [0.42, 2.76],
    y: [FOOT, 3.05],
    rise: 1.12,
  };

  const window = narrow(1.5, 1, [5.05, 6.45]);
  b.use(STUCCO);
  gate.skin([0, gate.length], [FOOT, high], 0, [arch, window], -0.45);
  sashes(gate, glass, window, { ...FRAME, grid: [3, 4], glow: 0x70 });
  b.use(TRIM);
  gate.block([0.9, 2.1], [4.7, 4.98], 0.34, 0);
  gate.row([1, 2], [4.55, 4.7], 0.26, 0.4, 0.12, 0);

  // Glazed doors at the back of the arch, with a light over them.
  b.use(0x464646, 0x2c2c2c);
  patch(gate, arch.u, [FOOT, 3.05], -0.42);
  b.use(TRIM);

  for (const u of [0.95, 1.6, 2.25])
    patch(gate, around(u, 0.05), [FOOT, 2.9], -0.4);
  patch(gate, arch.u, [2.05, 2.15], -0.395);

  gate.block([-0.5, gate.length], [high + 0.02, high + 0.2], 0.86, 0.76);
  b.use(SOFFIT);
  gate.face(
    [
      [-0.5, high, 0],
      [gate.length, high, 0],
      [gate.length, high, 0.8],
      [-0.5, high, 0.8],
    ],
    [0, -1, 0]
  );
  b.use(TRIM);
  bracket(gate, 0.1, high, 0.7);
  bracket(gate, 2.95, high, 0.7);

  // A plain gable to the car park, its edge going up in curves.
  const end = new Elevation(b, place(-9.7, -7.1), place(-15.3, -7.1));
  const middle = 2.3;

  const line: Span[] = [
    [0, 7.2],
    [0.35, 7.5],
    [0.6, 7.56],
    [1.6, 8.35],
    [1.9, 8.85],
    [middle, 9],
  ];

  b.use(STUCCO);
  patch(end, [0, end.length], [FOOT, 7.2], 0);

  for (const [way, foot] of [
    [1, 0],
    [-1, end.length],
  ]) {
    const turn = ([u, y]: Span): Span => [
      way > 0 ? u : foot - (u * (foot - middle)) / middle,
      y,
    ];

    for (let i = 1; i < line.length; i++) {
      const [p, q] = [turn(line[i - 1]), turn(line[i])];
      const strip: Span[] = [p, q, [middle, q[1]], [middle, p[1]]];
      sheet(end, strip, 0);
      end.face(
        strip.map(([u, y]) => [u, y, -0.3] as const),
        [0, 0, -1]
      );
      b.use(WHITE);
      end.face(
        [
          [p[0], p[1], 0.03],
          [q[0], q[1], 0.03],
          [q[0], q[1], -0.33],
          [p[0], p[1], -0.33],
        ],
        [-way * 0.4, 1, 0]
      );
      b.use(STUCCO);
    }
  }

  // The south wall, past the house, and the room behind the yard.
  for (const [p, q, top] of [
    [place(-13.3, 7.9), place(-5, 7.9), 7.75],
    [place(-13.3, 6.1), place(-13.3, 7.9), 7.75],
    [place(-5, 7.9), place(-5, 0.7), 7.4],
    [place(-5, 0.7), place(-9.1, 0.7), 7.4],
    [place(-9.2, 0.7), place(-9.2, -7.1), 7],
    [place(-15.3, -7.1), place(-15.3, -6.8), 7.2],
  ] satisfies [Place, Place, number][]) {
    const wall = new Elevation(b, p, q);
    b.use(STUCCO);
    patch(wall, [0, wall.length], [FOOT, top], 0);
  }

  // Its white parapet, and the corner that stands up from the house's roof.
  b.use(WHITE);
  const parapet = new Elevation(b, place(-13.3, 7.95), place(-5, 7.95));
  parapet.block([0, parapet.length], [7.5, 7.8], 0.04, -0.3);
  parapet.block([0, 0.8], [7.4, 8.3], 0.04, -2.4);
  const rear = narrow(1.6, 1, [5.1, 6.6]);
  parapet.glaze(glass, rear, { v: 0.05, across: 1, glow: 0x60 });
  b.use(RED);
  parapet.surround(rear, 0.07, 0.03, -0.05);

  // The yard's glass roof, on white bars.
  const lean = (u: number) => 5.3 + ((u + 9.1) / 4.6) * 1.55;
  b.use(0x5a5a5a, 0x181818);
  face(
    b,
    [
      [-9.1, lean(-9.1), -6.7],
      [-4.5, lean(-4.5), -6.7],
      [-4.5, lean(-4.5), 0.7],
      [-9.1, lean(-9.1), 0.7],
    ],
    [-0.3, 1, 0]
  );
  b.use(WHITE);

  for (let v = -6.6; v < 0.8; v += 0.72)
    face(
      b,
      [
        [-9.1, lean(-9.1) + 0.05, v],
        [-4.5, lean(-4.5) + 0.05, v],
        [-4.5, lean(-4.5) + 0.05, v + 0.08],
        [-9.1, lean(-9.1) + 0.05, v + 0.08],
      ],
      [-0.3, 1, 0]
    );
}

/** The side next to the van park. */
function southSide(b: ModelBuilder, glass: PaneBuilder) {
  const wall = new Elevation(
    b,
    place(WALLS.west, WALLS.south),
    place(-13.3, WALLS.south)
  );

  const holes = [
    [1.35, 0.9],
    [6.45, 0.9],
    [8.85, 1],
    [11.4, 1],
    [15.55, 0.9],
    [18, 0.6],
    [20.25, 0.5],
  ].map(([u, wide]) => narrow(u, wide, [4.9, 6.45]));

  b.use(STUCCO);
  wall.skin([0, wall.length], [FOOT, EDGE - 0.14], 0, holes, -0.2);

  for (const hole of holes) {
    sashes(wall, glass, hole, { ...FRAME, v: -0.15, glow: 0x60 });
    b.use(SILL);
    wall.block(
      [hole.u[0] - 0.08, hole.u[1] + 0.08],
      [hole.y[0] - 0.1, hole.y[0]],
      0.07,
      -0.1
    );
  }
}

function chimneys(b: ModelBuilder) {
  for (const [u, v, wide, deep, low, high, pots] of [
    [-33.8, -3.3, 0.8, 0.7, 8.4, 11.6, 1],
    [-28.5, 0.15, 0.62, 0.9, 9.5, 12.05, 2],
    [-31.5, 6, 0.62, 0.62, 7.3, 11.15, 1],
    [-13.3, -3, 1.9, 0.65, 7.6, 10.75, 4],
  ]) {
    const wall = new Elevation(
      b,
      place(u + wide / 2, v - deep / 2),
      place(u - wide / 2, v - deep / 2)
    );

    const all = (over: number, y: Span) => {
      wall.block([-over, wide + over], y, over, -deep - over);
      wall.face(
        [
          [-over, y[0], -deep - over],
          [wide + over, y[0], -deep - over],
          [wide + over, y[1], -deep - over],
          [-over, y[1], -deep - over],
        ],
        [0, 0, -1]
      );
    };

    b.use(STUCCO);
    all(0, [low, high]);
    b.use(TRIM);
    all(0.1, [high, high + 0.14]);
    b.use(POT);
    b.sides = 7;
    const row = Math.max(wide, deep);

    for (let i = 0; i < pots; i++) {
      const t = ((i + 0.5) / pots - 0.5) * (row - 0.1);
      const [p, q] = wide > deep ? [u + t, v] : [u, v + t];
      b.cylinder(at(p, high + 0.14, q), at(p, high + 0.68, q), 0.12);
    }

    b.sides = 8;
  }
}

/** The wing of 1985: windows in its white walls, and its round balcony. */
function wing(b: ModelBuilder, glass: PaneBuilder) {
  const walls: [Elevation, Opening[]][] = [
    [
      new Elevation(b, place(9.72, -6.56), place(-1.4, -6.56)),
      [
        ...[2.1, 4.8, 6.85].flatMap((u) => [
          narrow(u, 1.05, [5.35, 6.75]),
          narrow(u, 1.05, [1.75, 3.3]),
        ]),
        narrow(5.8, 0.8, [8.35, 9.6]),
      ],
    ],
    [
      new Elevation(b, place(-13.5, 8), place(9.7, 8)),
      [
        ...[16.65, 18.6, 21.35].flatMap((u) => [
          narrow(u, 1.1, [5.35, 6.75]),
          narrow(u, 1.1, [1.75, 3.3]),
        ]),
        narrow(17.7, 0.85, [8.3, 9.7]),
      ],
    ],
  ];

  for (const [wall, holes] of walls)
    for (const hole of holes) set(wall, glass, hole);

  // The end on Victoria Street, over three wide ways in.
  const end = new Elevation(b, place(10.8, 7.7), place(10.8, -6.5));

  for (const u of [2.05, 3.85, 11.05, 12.7])
    set(end, glass, narrow(u, 1.05, [1.6, 3.35]));

  for (const [l, r] of [
    [0.7, 4.55],
    [5.2, 9.4],
    [9.95, 14],
  ]) {
    b.use(0x3a3a3a, 0x101010);
    patch(end, [l, r], [-3.7, 0.05], 0.03);
    b.use(WHITE);
    end.surround({ u: [l, r], y: [-3.7, 0.05] }, 0.12, 0.07, 0.01);
    b.use(0x505050);

    for (let y = -3.1; y < 0; y += 0.45)
      patch(end, [l, r], around(y, 0.02), 0.04);
  }

  // The dormer's tall door, a narrow window each side, and the rail in front.
  const dormer = new Elevation(b, place(9.82, 3.3), place(9.82, -1.6));

  const door: Opening = {
    u: around(2.45, 0.66),
    y: [4.25, 6.95],
    rise: 0.66,
  };

  b.use(DARK, 0x505050);
  sheet(
    dormer,
    [
      [door.u[0], door.y[0]],
      [door.u[1], door.y[0]],
      ...head(door).toReversed(),
    ],
    0.04
  );
  b.use(RED);
  patch(dormer, around(2.45, 0.03), [4.25, 6.9], 0.05);

  for (const y of [4.8, 5.35, 5.9, 6.35])
    patch(dormer, door.u, around(y, 0.02), 0.05);
  b.use(WHITE);
  dormer.surround(door, 0.1, 0.07, 0.01);

  for (const u of [1, 3.9]) set(dormer, glass, narrow(u, 0.42, [4.7, 6.2]));
}

/** A window set on the council's wall, with a pale sill. */
function set(wall: Elevation, glass: PaneBuilder, hole: Opening) {
  const { b } = wall;
  sashes(wall, glass, hole, {
    v: 0.05,
    paint: 0x5a5a5a,
    frame: 0.06,
    glow: 0x78,
  });
  b.use(WHITE);
  wall.surround(hole, 0.06, 0.1, 0.01);
  wall.block(
    [hole.u[0] - 0.1, hole.u[1] + 0.1],
    [hole.y[0] - 0.14, hole.y[0]],
    0.14,
    0.01
  );
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();

  const front = new Elevation(
    b,
    place(WALLS.west, WALLS.north),
    place(WALLS.west, WALLS.south)
  );

  const side = new Elevation(
    b,
    place(-15.5, WALLS.north),
    place(WALLS.west, WALLS.north)
  );

  northSide(side, glass);
  street(front, glass);
  southSide(b, glass);
  eastEnd(b, glass);
  roof(b);
  eaves(b, front, side);
  chimneys(b);
  wing(b, glass);

  return { solid: b.build(), glass: glass.build() };
}

export const drEwarts: Civic = {
  id: "dr-ewarts",
  name: "Dr Ewart's House and Surgery",
  osm: 252076923,
  site: [1748396.8, 5427045.8, 21.2],
  gone: [
    {
      outline: [
        place(-38.6, -5.6),
        place(-15.9, -5.6),
        place(-15.9, -8.6),
        place(-4.8, -8.6),
        place(-4.8, 8.8),
        place(-38.6, 8.8),
      ],
      high: 13,
    },
  ],
  create,
};
