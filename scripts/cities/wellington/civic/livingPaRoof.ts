import type {
  ModelBuilder,
  Vec,
} from "../../../../src/components/scene/models/builder";
import { sheet } from "./axes";
import type { Span } from "./elevation";
import {
  at,
  block,
  CUT,
  DARK,
  EAST,
  NORTH,
  side,
  SOUTH,
  STEEL,
  TOP,
  WEST,
} from "./livingPaPlan";
import type { Place } from "./plan";

// The Living Pā's roof (livingPa.ts): three long lanterns that tilt to the
// north, folded rows of solar panels on top of each, and wings of more panels
// that hang out over both sides.
//
// Where everything is on plan is off the council's aerial photo of 2025, and
// how high it is off the lidar and the architects' elevations.

const CELLS = 0x3e3e3e;
const LINES = 0x7c7c7c;
const PALE = 0xa6a6a6;
const RIBBED = 0x464646;
const SKYLIGHT = 0x868686;

/** How far down a wing goes by its outer edge, and how far out that is. */
const DROP = 1.6;
const REACH = 2.65;

/** The folds in the rows: they go up at every other one. */
const FOLDS = [-1.5, 0.75, 2.7, 4.6, 6.5, 8.4, 10.3, 12.3, 14.3];
const FOLD = 0.5;

interface Lantern {
  /** The wings on the street's side, and on the marae's. */
  east: Span;
  west: Span;
  /** The heights of the wings' upper edge, at the ends of the street's. */
  edge: Span;
  /** Its walls. */
  body: Span;
  /** Each row's ends, from the marae to the street. */
  rows: readonly Span[];
}

const LANTERNS: readonly Lantern[] = [
  {
    east: [-21.3, -0.8],
    west: [-11, -0.8],
    edge: [16.7, 13.8],
    body: [-19.5, -1],
    rows: [
      [-10.8, -0.6],
      [-13.1, -0.6],
      [-14.7, -2],
      [-16.7, -2],
      [-19.2, -2],
      [-16.8, -2],
      [-16.8, -0.6],
      [-20.2, -0.6],
    ],
  },
  {
    east: [1.8, 16.9],
    west: [1.8, 16.9],
    edge: [16.6, 13.8],
    body: [3.2, 16.9],
    rows: [
      [3, 16.8],
      [3, 16.8],
      [3, 15.3],
      [3, 15.3],
      [3, 15.3],
      [3, 15.3],
      [3, 16.8],
      [3, 16.8],
    ],
  },
  {
    east: [20, 36.7],
    west: [20, 36.7],
    edge: [16.4, 13.5],
    body: [20.4, 36],
    rows: FOLDS.slice(1).map((): Span => [20.6, 35.6]),
  },
];

/** The part of a slope between `s` and `t` of the way along and across it. */
function patchOf([a, c, d, e]: Vec[], [s0, s1]: Span, [t0, t1]: Span): Vec[] {
  const point = (s: number, t: number): Vec => {
    const near = [0, 1, 2].map((k) => a[k] + (c[k] - a[k]) * s);
    const far = [0, 1, 2].map((k) => e[k] + (d[k] - e[k]) * s);
    const [x, y, z] = near.map((n, k) => n + (far[k] - n) * t);

    return [x, y + 0.025, z];
  };

  return [point(s0, t0), point(s1, t0), point(s1, t1), point(s0, t1)];
}

/**
 * Panels in a frame, `rows` deep: their upper edge from its left end, then
 * their lower one back again.
 */
function panels(b: ModelBuilder, corners: Vec[], rows: number) {
  const [p, q] = corners;
  const length = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
  const columns = Math.round(length / 1.7);
  const half = 0.035 / length;
  b.use(CELLS);
  b.slab(corners, [0, -0.08, 0]);
  b.use(LINES);

  for (let i = 0; i <= columns; i++) {
    const s = Math.min(Math.max(i / columns, half), 1 - half);
    sheet(b, patchOf(corners, [s - half, s + half], [0, 1]));
  }

  for (let i = 0; i <= rows; i++) {
    const t = Math.min(Math.max(i / rows, 0.012), 0.988);
    sheet(b, patchOf(corners, [0, 1], [t - 0.012, t + 0.012]));
  }
}

/** Steel arms from a lantern's wall out to the edge of its wing. */
function arms(
  b: ModelBuilder,
  [from, to]: Span,
  count: number,
  arm: (u: number) => readonly [Vec, Vec]
) {
  b.use(0x8c8c8c);

  for (let i = 0; i < count; i++) {
    const [near, far] = arm(from + ((to - from) * (i + 0.5)) / count);
    b.cylinder(near, far, 0.07);
  }
}

/** One lantern's walls, whose tops slope as its panels do. */
function body(
  b: ModelBuilder,
  corners: readonly Place[],
  deck: (u: number) => number
) {
  const foot = TOP - 0.4;

  const middle = corners.reduce(
    ([x, z], [u, v]) => [x + u / corners.length, z + v / corners.length],
    [0, 0]
  );

  b.use(RIBBED);

  corners.forEach(([u, v], i) => {
    const [s, w] = corners[(i + 1) % corners.length];

    b.quad(
      at(middle[0], middle[1], foot),
      at(u, v, foot),
      at(s, w, foot),
      at(s, w, Math.max(deck(s), foot)),
      at(u, v, Math.max(deck(u), foot))
    );
  });
  b.use(PALE);
  sheet(
    b,
    corners.map(([u, v]) => at(u, v, deck(u)))
  );
}

function lantern(b: ModelBuilder, one: Lantern, south: boolean) {
  const { east, west, edge, rows } = one;

  const top = (u: number) =>
    edge[0] + ((edge[1] - edge[0]) * (u - east[0])) / (east[1] - east[0]);

  const deck = (u: number) => top(u) - 1.5;
  const [from, to] = one.body;

  body(
    b,
    south
      ? [
          [from, 14.6],
          [to, 14.6],
          [to, -1.2],
          [-10.9, -1.2],
          [from, 7.2],
        ]
      : [
          [from, 14.6],
          [to, 14.6],
          [to, -1.2],
          [from, -1.2],
        ],
    deck
  );

  rows.forEach(([l, r], i) => {
    const [v0, v1] = [FOLDS[i], FOLDS[i + 1]];
    const [h0, h1] = i % 2 ? [0, FOLD] : [FOLD, 0];
    // They stop short of the bottom of each fold.
    const [w0, w1] = i % 2 ? [v0 + 0.1, v1] : [v0, v1 - 0.1];
    const y = (u: number) => top(u) - 1.2;
    b.use(i % 2 ? 0x424242 : 0x4a4a4a);
    b.slab(
      [
        at(l, w0, y(l) + h0),
        at(r, w0, y(r) + h0),
        at(r, w1, y(r) + h1),
        at(l, w1, y(l) + h1),
      ],
      [0, -0.06, 0]
    );
  });

  for (const [span, wall, out] of [
    [east, 14.9, 1],
    [west, WEST - 0.1, -1],
  ] as const) {
    const [l, r] = span;

    panels(
      b,
      [
        at(l, wall, top(l)),
        at(r, wall, top(r)),
        at(r, wall + REACH * out, top(r) - DROP),
        at(l, wall + REACH * out, top(l) - DROP),
      ],
      3
    );

    arms(b, span, Math.round((r - l) / 3), (u) => [
      at(u, wall - 0.35 * out, Math.max(top(u) - 2, TOP)),
      at(u, wall + (REACH - 0.25) * out, top(u) - DROP - 0.1),
    ]);
  }
}

/** The wing over the corner that's cut off, and the grille by it. */
function corner(b: ModelBuilder) {
  const [[u0, v0], [u1, v1]] = CUT;
  const length = Math.hypot(u1 - u0, v1 - v0);
  // Out from the wall, which faces away from the street.
  const [du, dv] = [-(v1 - v0) / length, (u1 - u0) / length];
  const { edge, east } = LANTERNS[0];

  const top = (u: number) =>
    edge[0] + ((edge[1] - edge[0]) * (u - east[0])) / (east[1] - east[0]);

  const [p, q] = [
    [u0 - 0.9, v0 + 0.86],
    [u1, v1],
  ];

  panels(
    b,
    [
      at(p[0], p[1], top(p[0])),
      at(q[0], q[1], top(q[0])),
      at(q[0] + du * REACH, q[1] + dv * REACH, top(q[0]) - DROP),
      at(p[0] + du * REACH, p[1] + dv * REACH, top(p[0]) - DROP),
    ],
    3
  );

  // Plant behind a grille at the south end, and its fans.
  const grille = side(b, [-19.55, 7.2], [-19.55, 14.6]);
  b.use(DARK);
  grille.block([0.4, 7], [TOP, 14.7], 0.06);
  b.use(0x585858);

  for (let y = TOP + 0.15; y < 14.6; y += 0.3)
    grille.block([0.5, 6.9], [y, y + 0.1], 0.1, 0.06);

  const fans = top(-18.4) - 1.3;
  b.use(PALE);
  block(b, [-19.5, -17], [8.6, 12.5], [fans - 0.6, fans + 0.35]);
  b.use(DARK);

  for (const u of [-18.85, -17.7])
    for (const v of [9.15, 10.1, 11, 11.95])
      b.cylinder(at(u, v, fans + 0.3), at(u, v, fans + 0.4), 0.4);
}

/** The low roof between two lanterns, with a long skylight and a rail. */
function link(b: ModelBuilder, [from, to]: Span) {
  b.use(PALE);
  sheet(b, [
    at(from - 0.3, WEST, TOP - 0.3),
    at(to + 0.3, WEST, TOP - 0.3),
    at(to + 0.3, EAST, TOP - 0.3),
    at(from - 0.3, EAST, TOP - 0.3),
  ]);

  // It looks north, and is lit from the stairs under it.
  const [low, high] = [TOP - 0.1, TOP + 0.95];
  b.use(0x9c9c9c);
  b.loft(
    [3.4, 9.7].map((v): Vec[] => [
      at(from - 0.9, v, TOP - 0.3),
      at(to - 0.5, v, TOP - 0.3),
      at(to - 0.5, v, low),
      at(from - 0.9, v, high),
    ])
  );
  b.use(SKYLIGHT, 0x7c7c7c);

  for (let i = 0; i < 4; i++) {
    const [v, w] = [3.55 + i * 1.525, 3.55 + i * 1.525 + 1.4];

    const y = (u: number) =>
      high + 0.03 + ((low - high) * (u - from + 0.9)) / (to - from + 0.4);

    sheet(b, [
      at(from - 0.7, v, y(from - 0.7)),
      at(to - 0.7, v, y(to - 0.7)),
      at(to - 0.7, w, y(to - 0.7)),
      at(from - 0.7, w, y(from - 0.7)),
    ]);
  }

  b.use(STEEL);

  for (const v of [WEST + 0.15, EAST - 0.15]) {
    for (const y of [TOP + 0.55, TOP + 1.05])
      b.cylinder(at(from, v, y), at(to, v, y), 0.03);

    for (const u of [from + 0.1, (from + to) / 2, to - 0.1])
      b.cylinder(at(u, v, TOP - 0.3), at(u, v, TOP + 1.05), 0.03);
  }
}

export function roof(b: ModelBuilder) {
  b.sides = 4;
  // Behind the parapet, wherever the lanterns aren't.
  b.use(PALE);
  sheet(
    b,
    [
      [SOUTH + 0.1, EAST - 0.1] as const,
      [NORTH[0][0] - 0.1, EAST - 0.1] as const,
      [NORTH[1][0] - 0.1, NORTH[1][1]] as const,
      [NORTH[2][0] - 0.1, WEST + 0.1] as const,
      [CUT[0][0], WEST + 0.1] as const,
      [SOUTH + 0.1, CUT[1][1]] as const,
    ].map(([u, v]) => at(u, v, TOP - 0.35))
  );
  LANTERNS.forEach((one, i) => lantern(b, one, i === 0));
  corner(b);
  link(b, [-1, 3.2]);
  link(b, [16.9, 20.4]);
  b.sides = 8;
}
