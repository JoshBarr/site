import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { axes } from "./axes";
import type { Elevation, Opening, Span } from "./elevation";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import { deck, panes, patch, run, slope, stones } from "./southParts";
import type { Civic } from "./types";

// The Home of Compassion's crèche of 1914, by John Swan: brick with pale
// dressings, and a porch like a small castle's. It was moved along Buckle
// Street for the tunnel under Pukeahu, and is the park's education centre now.
//
// The front's off Tom Ackroyd's photo of 2023 on Wikimedia Commons and Heritage
// New Zealand's of 1984, the garden side off Studio Pacific's photos of 2017,
// and the long sides off the council's aerial photos of 2022.
//
// Guessed: how tall the chimney is, and what's behind the porch's parapet.

const BRICK = 0x606060;
const STONE = 0x989898;
const WORN = 0x7e7e7e;
const GREEN = 0x4a4a4a;
const GUTTER = 0x464646;
const IRON = 0xa6a6a6;
const RIB = 0x969696;
const DARK = 0x3e3e3e;

const { side, at, place } = axes(24.1);

/** Its walls: along from the street to the garden, and across from the west. */
const STREET = -7;
const GARDEN = 5.1;
const WESTERN = -5;
const EASTERN = 6.7;

const FOOT = -1;
const PLINTH = 0.22;
const SILL = 1.15;
const HEAD = 3.62;
const EAVES = 4.22;
const GUTTERS = 4.62;

const around = (middle: number, half: number): Span => [
  middle - half,
  middle + half,
];

/** A window in its stone frame, which goes up to the band under the eaves. */
function framed(
  e: Elevation,
  glass: PaneBuilder,
  hole: Opening,
  {
    across,
    up = [0.62, 0.32],
    seed,
  }: { across: number; up?: readonly number[]; seed: number }
) {
  const { b } = e;
  const [l, r] = hole.u;
  const [low, high] = hole.y;
  panes(e, glass, hole, {
    paint: GREEN,
    across,
    up,
    seed,
    lit: 0.35,
    frame: 0.07,
    thin: 0.035,
  });
  b.use(STONE);
  stones(e, [l - 0.2, l], [low, EAVES - 0.4], { more: 0.14, side: -1 });
  stones(e, [r, r + 0.2], [low, EAVES - 0.4], { more: 0.14, side: 1 });

  if (!hole.rise) patch(e, [l, r], [high, EAVES - 0.4], 0.03);
  e.moulding(
    [l - 0.34, r + 0.34],
    [
      [0, low - 0.24],
      [0.05, low - 0.24],
      [0.05, low - 0.1],
      [0.13, low - 0.02],
      [-0.1, low + 0.03],
    ]
  );
}

/** A brick wall on its plinth, with the band of stone under the eaves. */
function bricks(e: Elevation, holes: Opening[], span: Span, top = EAVES) {
  const { b } = e;
  b.use(BRICK);
  e.skin(span, [PLINTH, top], 0, holes, -0.2);
  b.use(STONE);
  e.block(span, [FOOT, PLINTH], 0.07);
  patch(e, span, [EAVES - 0.4, EAVES], 0.03);
}

const SASH: Span = [SILL, HEAD];

function walls(b: ModelBuilder, glass: PaneBuilder) {
  const front = side(b, [STREET, WESTERN], [STREET, EASTERN]);
  const west = side(b, [GARDEN, WESTERN], [STREET, WESTERN]);
  const east = side(b, [STREET, EASTERN], [GARDEN, EASTERN]);
  const back = side(b, [GARDEN, EASTERN], [GARDEN, WESTERN]);

  const pair = [1.6, 9.2].map((u): Opening => ({
    u: around(u, 0.65),
    y: SASH,
  }));

  bricks(front, pair, [0, front.length]);
  pair.forEach((hole, i) =>
    framed(front, glass, hole, { across: 2, seed: i + 3 })
  );

  const five = [2.13, 4.83, 6.43, 8.18, 10.38].map((u, i): Opening => ({
    u: around(u, i === 2 ? 0.36 : 0.45),
    y: i === 2 ? [2.1, HEAD] : SASH,
  }));

  bricks(west, five, [0, west.length]);
  five.forEach((hole, i) =>
    framed(west, glass, hole, { across: 1, up: [0.5], seed: i * 5 + 1 })
  );

  // The other long side goes up past the roof.
  const three = [2.15, 6.2, 10.2].map((u): Opening => ({
    u: around(u, 0.46),
    y: SASH,
  }));

  bricks(east, three, [0, east.length], 5.12);
  three.forEach((hole, i) =>
    framed(east, glass, hole, { across: 1, up: [0.62, 0.32], seed: i * 3 + 2 })
  );
  b.use(BRICK);
  patch(east, [0.4, east.length - 0.4], [EAVES - 0.4, EAVES], 0.032);
  b.use(STONE);
  east.block([-0.02, east.length + 0.02], [5.12, 5.42], 0.06, -0.42);
  b.use(WORN);
  east.face(
    [
      [0, 4.3, -0.42],
      [east.length, 4.3, -0.42],
      [east.length, 5.42, -0.42],
      [0, 5.42, -0.42],
    ],
    [0, 0, -1]
  );

  for (const e of [front, back]) {
    // Its ends, by the street and by the garden.
    const u: Span = e === front ? [e.length - 0.42, e.length] : [0, 0.42];
    b.use(STONE);
    e.block(u, [EAVES - 0.4, 5.42], 0.04);
  }

  for (const e of [front, west, east]) {
    b.use(STONE);
    stones(e, [0, 0.38], [PLINTH, EAVES - 0.4], { more: 0.2, side: 1 });
    stones(e, [e.length - 0.38, e.length], [PLINTH, EAVES - 0.4], {
      more: 0.2,
      side: -1,
    });
  }

  garden(back, glass);
}

/** The garden side: the bay, and the door and window under the verandah. */
function garden(e: Elevation, glass: PaneBuilder) {
  const { b } = e;
  const door: Opening = { u: [5.6, 7.7], y: [0.12, HEAD] };
  const window: Opening = { u: [8.72, 9.9], y: SASH };
  bricks(e, [door, window], [0, e.length]);
  framed(e, glass, window, { across: 2, seed: 31 });
  panes(e, glass, door, {
    paint: GREEN,
    across: 6,
    up: [0.65],
    frame: 0.09,
    thin: 0.03,
    lit: 1,
    seed: 4,
  });
  b.use(GREEN);

  // The door between its side lights, with panels under the glass.
  for (const u of [6.26, 7.04])
    e.block(around(u, 0.05), door.y, -0.03, -0.1, "upright");
  patch(e, door.u, [0.12, 0.95], -0.082);
  b.use(0x565656);

  for (const u of [
    [5.72, 6.16],
    [6.36, 6.62],
    [6.68, 6.94],
    [7.14, 7.58],
  ] satisfies Span[])
    patch(e, u, [0.25, 0.82], -0.078);

  b.use(STONE);
  stones(e, [5.3, 5.6], [PLINTH, EAVES - 0.4], { more: 0.1, side: -1 });
  stones(e, [7.7, 7.98], [PLINTH, EAVES - 0.4], { more: 0.14, side: 1 });
  stones(e, [0, 0.42], [PLINTH, EAVES - 0.4], { more: 0.12, side: 1 });
  stones(e, [e.length - 0.42, e.length], [PLINTH, EAVES - 0.4], {
    more: 0.2,
    side: -1,
  });
  b.use(DARK);
  patch(e, [8.12, 8.4], [1.7, 2.02], 0.02);
}

const BAY: Place[] = [
  [GARDEN, 6.2],
  [6.5, 5.27],
  [6.5, 2.55],
  [GARDEN, 1.55],
];

function bay(b: ModelBuilder, glass: PaneBuilder) {
  for (let i = 1; i < BAY.length; i++) {
    const e = side(b, BAY[i - 1], BAY[i]);
    const { length } = e;
    const middle = i === 2;
    const edge = middle ? 0.36 : 0.32;
    const hole: Opening = { u: [edge, length - edge], y: [1.12, 3.72] };
    b.use(STONE);
    e.skin([0, length], [FOOT, EAVES], 0, [hole], -0.22);
    e.block([0, length], [FOOT, PLINTH], 0.08);
    panes(e, glass, hole, {
      paint: GREEN,
      across: middle ? 6 : 2,
      up: [0.62],
      v: -0.14,
      frame: 0.08,
      thin: 0.03,
      lit: 1,
      glow: 0x80,
      seed: 40 + i,
    });
    b.use(GREEN);

    if (middle)
      for (const share of [1 / 3, 2 / 3]) {
        const u = edge + (length - edge * 2) * share;
        patch(e, around(u, 0.055), hole.y, -0.12);
      }

    patch(e, hole.u, [1.95, 1.99], -0.122);
    b.use(BRICK);
    patch(e, [edge - 0.03, length - edge + 0.03], [0.3, 0.86], 0.012);
  }

  b.use(STONE);
  run(
    b,
    BAY.map(([u, v]) => place(u, v)),
    [
      [0, 0.92],
      [0.06, 0.94],
      [0.16, 1.04],
      [0.16, 1.1],
      [-0.12, 1.14],
    ],
    { ends: false }
  );

  // The slatted bench under its window.
  const e = side(b, BAY[1], BAY[2]);
  b.use(0x808080);
  e.block([0.05, 2.65], [-0.6, 0.17], 0.62, 0.12);
  b.use(0x5c5c5c);

  for (const y of [-0.02, 0.05, 0.12])
    patch(e, [0.05, 2.65], [y - 0.008, y + 0.008], 0.625);
}

const PORCH = [-1.4, 2.3] as const;
const NOSE = -9.15;

/** Battlements along a side of the porch: lower between their three merlons. */
function battlements(e: Elevation, [a, c]: Span) {
  const { b, length } = e;
  const middle = length / 2;
  const [low, high] = [4.86, 5.3];
  b.use(STONE);

  const caps: [Span, number][] = [
    [[-0.04, a], high],
    [[a, middle - c], low],
    [around(middle, c), high],
    [[middle + c, length - a], low],
    [[length - a, length + 0.04], high],
  ];

  for (const [[l, r], top] of caps) {
    e.moulding(
      [l, r],
      [
        [0.02, top - 0.22],
        [0.12, top - 0.18],
        [0.12, top - 0.12],
        [-0.05, top],
        [-0.27, top - 0.06],
        [-0.27, 4.2],
      ]
    );
    patch(e, [l, r], [4.72, top - 0.2], 0.015);
  }

  // A shield hangs from the middle one.
  e.shape(
    [
      [middle - 0.17, 5.1],
      [middle - 0.17, 4.8],
      [middle, 4.6],
      [middle + 0.17, 4.8],
      [middle + 0.17, 5.1],
    ],
    0.08
  );
  b.use(WORN);
  patch(e, around(middle, 0.025), [4.72, 5.02], 0.085);
  patch(e, around(middle, 0.09), [4.9, 4.95], 0.085);
}

function porch(b: ModelBuilder, glass: PaneBuilder) {
  const [w, e] = PORCH;
  const front = side(b, [NOSE, w], [NOSE, e]);
  const left = side(b, [STREET, w], [NOSE, w]);
  const right = side(b, [NOSE, e], [STREET, e]);
  const middle = front.length / 2;

  const big: Opening = { u: around(middle, 0.92), y: [SILL, 4], rise: 0.52 };
  const small: Opening = { u: around(1.02, 0.36), y: [SILL, 3.9], rise: 0.36 };

  for (const [wall, hole] of [
    [front, big],
    [left, small],
    [right, small],
  ] as const) {
    b.use(BRICK);
    wall.skin([0, wall.length], [PLINTH, 4.72], 0, [hole], -0.24);
    const wide = hole === big;
    panes(wall, glass, hole, {
      paint: GREEN,
      across: wide ? 6 : 2,
      up: [0.6],
      v: -0.15,
      lit: 1,
      seed: wall.length * 7,
      thin: 0.03,
      frame: 0.07,
    });
    b.use(GREEN);

    if (wide)
      for (const off of [-0.31, 0.31])
        patch(wall, around(middle + off, 0.05), hole.y, -0.13);
    b.use(STONE);
    wall.surround(hole, wide ? 0.2 : 0.17, 0.05);
    wall.moulding(
      [hole.u[0] - 0.32, hole.u[1] + 0.32],
      [
        [0, SILL - 0.26],
        [0.06, SILL - 0.26],
        [0.06, SILL - 0.12],
        [0.18, SILL - 0.02],
        [-0.12, SILL + 0.04],
      ]
    );

    // Corner piers of long and short stones, and the plinth.
    stones(wall, [0, 0.4], [PLINTH, 4.26], { more: 0.14, side: 1 });
    stones(wall, [wall.length - 0.4, wall.length], [PLINTH, 4.26], {
      more: 0.14,
      side: -1,
    });
    wall.moulding(
      [-0.12, wall.length + 0.12],
      [
        [0.14, FOOT],
        [0.14, PLINTH - 0.12],
        [0, PLINTH + 0.04],
      ],
      false
    );
    battlements(wall, wide ? [0.72, 0.5] : [0.62, 0.34]);
  }

  // The string course steps up over the big window.
  b.use(STONE);
  run(
    b,
    [
      [STREET, w],
      [NOSE, w],
      [NOSE, e],
      [STREET, e],
    ].map(([u, v]) => place(u, v)),
    [
      [0, 4.24],
      [0.1, 4.28],
      [0.1, 4.34],
      [0, 4.42],
    ],
    { ends: false }
  );
  front.block(around(middle, 1.2), [4.12, 4.62], 0.045);

  // The stone laid by the founders.
  b.use(0xc4c4c4);
  front.block(around(middle, 0.36), [0.36, 0.84], 0.05);
}

const PEAK = 6.5;

/** Its iron roof: hipped, with a small gable at each end of its ridge. */
function roof(b: ModelBuilder) {
  const [s, n, w, e] = [
    STREET - 0.5,
    GARDEN + 0.5,
    WESTERN - 0.52,
    EASTERN - 0.4,
  ];

  const [from, to] = [-2.9, 1.35];
  const [l, r, ridge] = [-1.4, 2.4, 0.5];
  const break_ = 5.72;
  const g = GUTTERS;
  b.use(IRON);

  for (const face of [
    [at(s, w, g), at(s, e, g), at(from, r, break_), at(from, l, break_)],
    [at(n, w, g), at(n, e, g), at(to, r, break_), at(to, l, break_)],
    [at(s, w, g), at(n, w, g), at(to, l, break_), at(from, l, break_)],
    [at(s, e, g), at(n, e, g), at(to, r, break_), at(from, r, break_)],
    [
      at(from - 0.25, l, break_ - 0.04),
      at(to + 0.25, l, break_ - 0.04),
      at(to + 0.25, ridge, PEAK),
      at(from - 0.25, ridge, PEAK),
    ],
    [
      at(from - 0.25, r, break_ - 0.04),
      at(to + 0.25, r, break_ - 0.04),
      at(to + 0.25, ridge, PEAK),
      at(from - 0.25, ridge, PEAK),
    ],
  ])
    slope(b, face);

  // Ribs, from the ridge to the eaves on the long sides.
  b.use(RIB);

  for (let u = s + 0.4; u < n; u += 0.42) {
    const share = Math.min(
      1,
      (u - s) / (from - s),
      Math.max((n - u) / (n - to), 0)
    );

    for (const [edge, top] of [
      [w, l],
      [e, r],
    ]) {
      const v = edge + (top - edge) * share;
      const y = g + (break_ - g) * share + 0.012;
      slope(b, [
        at(u - 0.02, edge, g + 0.012),
        at(u + 0.02, edge, g + 0.012),
        at(u + 0.02, v, y),
        at(u - 0.02, v, y),
      ]);
    }
  }

  // The little gables, in shingles under white edges.
  for (const [u, way] of [
    [from, -1],
    [to, 1],
  ]) {
    const wall = way < 0 ? side(b, [u, l], [u, r]) : side(b, [u, r], [u, l]);

    const middle = way < 0 ? ridge - l : r - ridge;
    b.use(0x545454);
    wall.face(
      [
        [0.1, break_ - 0.05, 0],
        [wall.length - 0.1, break_ - 0.05, 0],
        [middle, PEAK - 0.05, 0],
      ],
      [0, 0, 1]
    );
    b.use(0xc4c4c4);
    wall.band(
      [
        [-0.02, break_ - 0.08],
        [middle, PEAK - 0.09],
        [wall.length + 0.02, break_ - 0.08],
      ],
      0.1,
      0.27,
      0.1
    );
    b.use(GREEN);
    wall.band(
      [
        [0.05, break_ - 0.12],
        [middle, PEAK - 0.2],
        [wall.length - 0.05, break_ - 0.12],
      ],
      0.12,
      0.2,
      0
    );
  }

  // Its gutters, over a dark soffit.
  const eaves = (corners: Place[], y = EAVES) => {
    const line = corners.map(([u, v]) => place(u, v));
    b.use(GUTTER);
    run(b, line, [
      [-0.5, y],
      [-0.1, y],
      [-0.02, y + 0.2],
      [0.06, y + 0.24],
      [0.08, y + 0.41],
      [-0.04, y + 0.41],
    ]);
  };

  eaves([
    [n, 1.2],
    [n, w],
    [s, w],
    [s, PORCH[0]],
  ]);
  eaves([
    [s, PORCH[1]],
    [s, EASTERN - 0.02],
  ]);

  // The bay's, in facets up to the slope behind it.
  const edge: Place[] = [
    [GARDEN + 0.35, 6.66],
    [7, 5.48],
    [7, 2.34],
    [GARDEN + 0.35, 1.13],
  ];

  eaves(edge);
  b.use(IRON);

  const top = at(3.1, 3.9, g + ((n - 3.1) / (n - to)) * (break_ - g) + 0.03);

  for (let i = 1; i < edge.length; i++)
    slope(b, [at(...edge[i - 1], g), at(...edge[i], g), top]);

  // The porch's, behind its battlements.
  const [p, q] = PORCH;
  const mid = (p + q) / 2;

  for (const v of [p + 0.2, q - 0.2])
    slope(b, [
      at(NOSE + 0.3, v, 4.75),
      at(-6.2, v, 4.98),
      at(-4.4, mid, 5.48),
      at(NOSE + 1.2, mid, 5.4),
    ]);
  slope(b, [
    at(NOSE + 0.3, p + 0.2, 4.75),
    at(NOSE + 0.3, q - 0.2, 4.75),
    at(NOSE + 1.2, mid, 5.4),
  ]);

  chimney(b);
}

function chimney(b: ModelBuilder) {
  const [u, v] = [-3.3, 4.2];

  const ring = (half: number, y: number) =>
    [
      [-half, -half * 1.3],
      [half, -half * 1.3],
      [half, half * 1.3],
      [-half, half * 1.3],
    ].map(([a, c]) => at(u + a, v + c, y));

  b.use(BRICK);
  b.loft([ring(0.3, 4.9), ring(0.3, 6.55)], { caps: false });
  b.use(STONE);
  b.loft([
    ring(0.34, 6.5),
    ring(0.34, 6.85),
    ring(0.45, 6.95),
    ring(0.45, 7.08),
    ring(0.3, 7.2),
  ]);
  b.use(0x747474);
  b.sides = 7;

  for (const off of [-0.18, 0.18])
    b.cylinder(at(u, v + off, 7.18), at(u, v + off, 7.72), 0.11);
  b.sides = 8;
}

/** The verandah on the garden, its braced posts and its rail. */
function verandah(b: ModelBuilder) {
  const [near, far] = [GARDEN, 7.2];
  const [l, r] = [-5.25, 0.85];
  const [high, low] = [GUTTERS + 0.02, 3.42];
  const floor = 0.12;
  b.use(IRON);
  slope(b, [
    at(near + 0.4, l, high),
    at(near + 0.4, r, high),
    at(far + 0.35, r, low),
    at(far + 0.35, l, low),
  ]);
  b.use(RIB);

  for (let v = l + 0.2; v < r; v += 0.38)
    slope(b, [
      at(near + 0.4, v - 0.02, high + 0.012),
      at(near + 0.4, v + 0.02, high + 0.012),
      at(far + 0.35, v + 0.02, low + 0.012),
      at(far + 0.35, v - 0.02, low + 0.012),
    ]);
  b.use(0x5a5a5a);
  b.polygon(at(near + 1.4, -2, 40), [
    at(near, l, high - 0.1),
    at(near, r, high - 0.1),
    at(far + 0.33, r, low - 0.06),
    at(far + 0.33, l, low - 0.06),
  ]);

  // Its floor, on a concrete edge, with steps up to the door.
  b.use(STONE);

  const plan: Place[] = [
    [near, r - 0.3],
    [far + 0.08, r - 0.3],
    [far + 0.08, l + 0.15],
    [near, l + 0.15],
  ];

  run(
    b,
    plan.map(([u, v]) => place(u, v)),
    [
      [0, FOOT],
      [0, floor],
      [-0.2, floor],
    ],
    { ends: false }
  );
  b.use(0x6c6c6c);
  deck(
    b,
    plan.map(([u, v]) => place(u, v)),
    floor - 0.005
  );

  const front = side(b, [far, r], [far, l]);
  b.use(0xa2a2a2);
  front.block([0.4, 1.95], [FOOT, floor - 0.12], 0.42, 0);
  front.block([0.35, 2], [FOOT, floor - 0.26], 0.78, 0);

  // Posts, with a plate over them and braces each way.
  const posts = [0.25, 1.95, 4.25, 5.85];
  b.use(GREEN);
  front.block([0.1, 6], [low - 0.26, low - 0.1], 0.06, -0.06);
  front.block([0, 6.1], [low - 0.1, low + 0.02], 0.44, 0.32);

  for (const u of posts) {
    front.block(
      around(u, 0.055),
      [floor, low - 0.26],
      0.055,
      -0.055,
      "upright"
    );
    front.face(
      [
        [u - 0.055, floor, -0.055],
        [u + 0.055, floor, -0.055],
        [u + 0.055, low - 0.26, -0.055],
        [u - 0.055, low - 0.26, -0.055],
      ],
      [0, 0, -1]
    );

    for (const way of [-1, 1]) {
      const reach = u + way * 0.48;

      if (reach < 0.1 || reach > 6) continue;

      front.shape(
        [
          [u + way * 0.04, low - 0.86],
          [reach + way * 0.05, low - 0.3],
          [reach - way * 0.06, low - 0.26],
          [u + way * 0.04, low - 0.74],
        ],
        0.035,
        -0.035
      );
    }
  }

  const rail = (e: Elevation, [p, q]: Span) => {
    e.block([p, q], [1.02, 1.1], 0.045, -0.045);
    e.block([p, q], [floor + 0.1, floor + 0.16], 0.03, -0.03);
    const n = Math.round((q - p) / 0.125);

    for (let i = 1; i < n; i++) {
      const u = p + ((q - p) * i) / n;

      for (const way of [-1, 1])
        e.face(
          [
            [u - 0.02, floor + 0.16, way * 0.012],
            [u + 0.02, floor + 0.16, way * 0.012],
            [u + 0.02, 1.02, way * 0.012],
            [u - 0.02, 1.02, way * 0.012],
          ],
          [0, 0, way]
        );
    }
  };

  rail(front, [2, 4.2]);
  rail(front, [4.3, 5.8]);
  rail(side(b, [near + 0.2, r - 0.25], [far, r - 0.25]), [0.1, 1.85]);

  // Boards close its end by the bay.
  const end: Vec[] = [
    at(near + 0.1, r - 0.05, high - 0.1),
    at(far + 0.3, r - 0.05, low - 0.06),
    at(far, r - 0.05, low - 0.26),
    at(near + 0.1, r - 0.05, low - 0.26),
  ];

  b.polygon(at(6, -3, 3.5), end);
  b.polygon(at(6, 4, 3.5), end);
}

/** The picket fence along the street, either side of the porch. */
function pickets(b: ModelBuilder) {
  const line = NOSE + 0.12;

  for (const [from, to, gate] of [
    [WESTERN - 1.2, PORCH[0] - 0.02, 2.62],
    [PORCH[1] + 0.02, EASTERN + 0.3, 9],
  ]) {
    const e = side(b, [line, from], [line, to]);
    const n = Math.round(e.length / 0.15);
    b.use(GREEN);

    for (const y of [0.05, 0.58])
      e.block([0, e.length], [y, y + 0.08], -0.03, -0.09);

    for (let i = 0; i < n; i++) {
      const u = 0.06 + ((e.length - 0.12) * i) / (n - 1);

      const points: Vec[] = [
        [u - 0.04, -0.45, 0],
        [u + 0.04, -0.45, 0],
        [u + 0.04, 0.78, 0],
        [u, 0.84, 0],
        [u - 0.04, 0.78, 0],
      ];

      e.face(points, [0, 0, 1]);
      e.face(points, [0, 0, -1]);
    }

    for (const u of [0, gate, gate + 1]) {
      if (u > e.length) continue;

      e.block(around(u, 0.07), [-0.6, 0.92], 0.05, -0.12);
      e.block(around(u, 0.1), [0.92, 0.98], 0.08, -0.15);
    }
  }
}

export const compassionCreche: Civic = {
  id: "compassion-creche",
  name: "Home of Compassion Crèche",
  osm: 640746462,
  site: [1749001.7, 5426534.8, 14.3],
  instead: "building",

  create() {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    walls(b, glass);
    bay(b, glass);
    porch(b, glass);
    roof(b);
    verandah(b);
    pickets(b);

    return { solid: b.build(), glass: glass.build() };
  },
};
