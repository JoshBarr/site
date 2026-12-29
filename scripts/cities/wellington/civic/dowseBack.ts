import type { ModelBuilder } from "../../../../src/components/scene/models/builder";
import {
  around,
  block,
  COPING,
  CREAM,
  DARK,
  DECK,
  facing,
  LINE,
  ROOFING,
  SEAL,
  stand,
  STEEL,
  WHITE,
} from "./dowsePlan";
import type { Span } from "./elevation";
import type { PaneBuilder } from "./shapes";

// What's behind the front of the Dowse (dowse.ts): the courtyard, the square
// galleries set cornerwise under one low pyramid, the long one beside them,
// and the offices on the side road. The roofs are as the lidar and the aerial
// photo of 2025 have them, and the south side as the architects drew it. The
// side on the road is a guess but for its plan.

type Top = number | ((u: number, d: number) => number);

const DOWN = -0.6;

/** A part with upright walls round a convex plan of [u, d], and a flat top. */
function mass(
  b: ModelBuilder,
  corners: Span[],
  top: Top,
  tones: readonly [wall: number, roof: number] = [WHITE, ROOFING]
) {
  const high = ([u, d]: Span) => (top instanceof Function ? top(u, d) : top);

  const middle = [0, 1].map(
    (k) => corners.reduce((sum, p) => sum + p[k], 0) / corners.length
  );

  b.use(tones[0]);

  corners.forEach((p, i) => {
    const q = corners[(i + 1) % corners.length];

    b.quad(
      stand(middle[0], (high(p) + DOWN) / 2, middle[1]),
      stand(p[0], DOWN, p[1]),
      stand(q[0], DOWN, q[1]),
      stand(q[0], high(q), q[1]),
      stand(p[0], high(p), p[1])
    );
  });

  b.use(tones[1]);
  b.polygon(
    stand(middle[0], DOWN, middle[1]),
    corners.map((p) => stand(p[0], high(p), p[1]))
  );
}

const square = ([l, r]: Span, [near, far]: Span): Span[] => [
  [l, near],
  [r, near],
  [r, far],
  [l, far],
];

/** The galleries' roofs, highest over the middle of the two squares. */
function galleries(b: ModelBuilder) {
  const peak = (u: number, d: number) =>
    7.55 - 0.165 * (Math.abs(u - 55.2) + Math.abs(d - 20));

  for (const corners of [
    [
      [55.2, 20],
      [41.5, 20],
      [49.6, 12.1],
      [55.2, 12.1],
    ],
    [
      [55.2, 20],
      [55.2, 27.9],
      [46.8, 27.9],
      [46.8, 25.3],
      [41.5, 20],
    ],
    [
      [55.2, 20],
      [55.2, 12.1],
      [59.3, 12.1],
      [67.5, 20],
    ],
    [
      [55.2, 20],
      [67.5, 20],
      [61.8, 25.3],
      [61.8, 27.9],
      [55.2, 27.9],
    ],
  ] satisfies Span[][])
    mass(b, corners, peak);

  // The long one falls away to the road.
  mass(b, square([42, 67.2], [27.9, 36.8]), (_, d) => 6.3 - (d - 27.9) * 0.1);
  mass(
    b,
    [
      [61.8, 25.3],
      [64.9, 22.6],
      [66.3, 24.1],
      [66.3, 27.9],
      [61.8, 27.9],
    ],
    5.6
  );
}

/** What joins them to the front, round the courtyard. */
function between(b: ModelBuilder) {
  for (const [corners, top, roof] of [
    [square([28.4, 39.5], [9.6, 13.1]), 7.3, ROOFING],
    [
      [
        [39.5, 9.6],
        [49.6, 9.6],
        [49.6, 12.1],
        [41.5, 20],
        [39.5, 20],
      ],
      7.3,
      SEAL,
    ],
    [square([45.25, 49.6], [5.4, 9.6]), 7.35, ROOFING],
    [square([39.5, 41.5], [20, 22.8]), 7.2, SEAL],
    [square([28.4, 41.5], [22.8, 27.9]), 7.2, ROOFING],
    [
      [
        [41.5, 20],
        [46.8, 25.3],
        [46.8, 27.9],
        [41.5, 27.9],
      ],
      6.3,
      ROOFING,
    ],
    [square([49.6, 60.5], [5.4, 12.1]), 7.35, ROOFING],
    [
      [
        [60.5, 5.4],
        [66.3, 5.4],
        [66.3, 16],
        [64.9, 17.4],
        [60.5, 13.2],
      ],
      6.2,
      ROOFING,
    ],
    [square([28.4, 37.2], [27.9, 36.3]), 4.9, ROOFING],
    [square([37.2, 42], [27.9, 37]), 6.05, ROOFING],
  ] satisfies [Span[], number, number][])
    mass(b, corners, top, [CREAM, roof]);

  // The courtyard's boards.
  b.use(0x5e5e5e);
  b.quad(
    stand(34, 0, 18),
    stand(28.4, DECK + 0.1, 13.1),
    stand(39.5, DECK + 0.1, 13.1),
    stand(39.5, DECK + 0.1, 22.8),
    stand(28.4, DECK + 0.1, 22.8)
  );
}

/** The side on the car park. */
function south(b: ModelBuilder, glass: PaneBuilder) {
  const near = facing(b, "south", [5.4, 16], 66.3);
  const far = facing(b, "south", [27.9, 36.8], 67.2);
  const light = { across: 1, lit: 0.3, behind: 0x3c };

  b.use(CREAM);
  far.block([0, far.length], [5, 6.2], 0.04, -0.2);
  b.use(COPING);
  far.block([-0.04, far.length + 0.04], [6.1, 6.24], 0.08, -0.24);
  near.block([-0.04, near.length + 0.04], [6.1, 6.24], 0.05, -0.2);

  for (const [l, r, low, high] of [
    [8, 9.3, 3.15, 5.4],
    [14.25, 15, 3.5, 5.2],
  ]) {
    const hole = {
      u: [l - 5.4, r - 5.4] as const,
      y: [low, high] as const,
    };

    near.glaze(glass, hole, { ...light, v: 0.06 });
    b.use(STEEL);
    near.surround(hole, 0.07, 0.09);
  }

  // A grating, and the doors that art goes in by.
  b.use(0x5a5a5a);
  near.block([8.3, 9.9], [0.46, 2.6], 0.04);
  b.use(DARK);
  near.row([8.3, 9.9], [0.5, 2.56], 0.045, 0.16, 0.05);
  b.use(LINE);
  near.block([2.5, 2.54], [0.3, 6.1], 0.006);

  b.use(0x868686);
  far.block([3.5, 5.55], [0.2, 2.75], 0.05);
  b.use(DARK);
  far.block(around(4.52, 0.012), [0.2, 2.75], 0.055, 0.05);
  b.use(LINE);
  b.cylinder(near.at([0.3, 0, 0.1]), near.at([0.3, 6.1, 0.1]), 0.06);
}

/** The side on the road: ribs, offices of two floors, and a porch. */
function east(b: ModelBuilder, glass: PaneBuilder) {
  const long = facing(b, "east", [42, 67.2], 36.8);

  // Three ribs that come to an edge.
  b.use(WHITE);

  for (const u of [51.9, 56.9, 61.9]) {
    const at = 67.2 - u;

    b.loft([
      [
        long.at([at - 0.45, DOWN, 0]),
        long.at([at, DOWN, 0.36]),
        long.at([at + 0.45, DOWN, 0]),
      ],
      [
        long.at([at - 0.45, 5.35, 0]),
        long.at([at, 5.35, 0.36]),
        long.at([at + 0.45, 5.35, 0]),
      ],
    ]);
  }

  b.use(COPING);
  long.block([-0.04, long.length + 0.04], [5.3, 5.46], 0.1, -0.05);

  // The offices, under a hipped roof with a lantern on it.
  const [u, d]: [Span, Span] = [
    [19.9, 28.4],
    [38.1, 46.75],
  ];

  b.use(CREAM);
  block(b, u, [DOWN, 6.5], d);

  const eave = [
    stand(u[0] - 0.35, 6.55, d[0]),
    stand(u[1] + 0.35, 6.55, d[0]),
    stand(u[1] + 0.35, 6.55, d[1] + 0.35),
    stand(u[0] - 0.35, 6.55, d[1] + 0.35),
  ];

  b.use(COPING);
  b.loft([eave.map(([x, y, z]) => [x, y - 0.18, z]), eave]);
  b.use(ROOFING);

  const top = stand(24.15, 7.25, 42.5);

  eave.forEach((p, i) =>
    b.triangle(stand(24.15, 5, 42.5), p, eave[(i + 1) % 4], top)
  );
  b.use(0x5a5a5a);
  block(b, around(24.15, 0.45), [7, 7.55], around(42.5, 0.45));

  for (const [wall, upper, lower] of [
    [facing(b, "south", d, u[1]), [1.8, 4.6, 7.3], [4.6, 7.3]],
    [facing(b, "north", d, u[0]), [1.4, 4.1, 6.9], [1.4, 4.1]],
    [facing(b, "east", u, d[1]), [2.3, 6.35], [2.3, 6.35]],
  ] satisfies [ReturnType<typeof facing>, number[], number[]][]) {
    // Upstairs they're in boxes that stand out.
    for (const at of upper) {
      b.use(WHITE);
      wall.block(around(at, 0.62), [4.2, 6], 0.42);
      wall.glaze(
        glass,
        { u: around(at, 0.5), y: [4.33, 5.86] },
        { v: 0.49, across: 1, lit: 0.3 }
      );
    }

    for (const at of lower) {
      const hole = { u: around(at, 0.48), y: [2, 3.1] as const };

      wall.glaze(glass, hole, { v: 0.05, across: 1, lit: 0.3 });
      b.use(STEEL);
      wall.surround(hole, 0.06, 0.08);
    }
  }

  // The porch, on four round posts, and the glass doors under it.
  b.use(STEEL);

  for (const at of [30.4, 35.5])
    for (const back of [37.5, 40.9])
      b.cylinder(stand(at, DOWN, back), stand(at, 4.15, back), 0.21);

  const lid = [
    stand(29.4, 4.12, 36.3),
    stand(36.5, 4.12, 36.3),
    stand(36.5, 4.12, 42.4),
    stand(29.4, 4.12, 42.4),
  ];

  b.use(COPING);
  b.loft([lid, lid.map(([x, y, z]) => [x, y + 0.2, z])]);
  b.use(ROOFING);

  const cap = stand(32.95, 4.85, 39.3);

  lid.forEach(([x, y, z], i) => {
    const [ex, ey, ez] = lid[(i + 1) % 4];

    b.triangle(stand(32.95, 3, 39.3), [x, y + 0.2, z], [ex, ey + 0.2, ez], cap);
  });

  const porch = facing(b, "east", [28.5, 37.2], 36.3);

  porch.glaze(
    glass,
    { u: [2.4, 6.6], y: [0.15, 3] },
    { v: 0.06, across: 4, lit: 1, glow: 0x70 }
  );

  // Machines in a yard of their own.
  b.use(0x7a7a7a);

  for (const [l, near] of [
    [
      [43, 49.7],
      [41.6, 41.75],
    ],
    [
      [43, 43.15],
      [36.8, 41.7],
    ],
    [
      [49.55, 49.7],
      [36.8, 41.7],
    ],
  ] satisfies [Span, Span][])
    block(b, l, [DOWN, 1.9], near);
  b.use(0xb0b0b0);

  for (const at of [44.9, 47.1])
    block(b, around(at, 0.85), [DOWN, 1.7], [37.6, 40.6]);
}

export function back(b: ModelBuilder, glass: PaneBuilder) {
  galleries(b);
  between(b);
  south(b, glass);
  east(b, glass);
}
