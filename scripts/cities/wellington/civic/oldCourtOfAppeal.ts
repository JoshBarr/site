import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { strip } from "./chapelParts";
import { Elevation, type Opening, type Span } from "./elevation";
import type { Place } from "./plan";
import { around, front, glaze, grid, Panes, sweep, wallsOf } from "./quayParts";
import { rod } from "./shopParts";
import type { Civic } from "./types";

// The Wellington District Court, on Ballance Street and up Stout Street. All
// that's left of the Court of Appeal of 1907 is its front, three storeys round
// the corner, painted cream like the floors that were built over and behind
// it: bands of windows, a gable with the coat of arms, and a red tiled roof.
//
// The council surveyed it in 2022 in its scaffolding, which its model has as
// solid walls, so the whole building's here in its place. The plan and the
// heights are from that model and its aerial photos (2022, 2025). What it
// looks like is from Naylor Love's photos from the air, of the work under way,
// and an older one along Stout Street on Heritage New Zealand's list. That one
// has grey bands on the north end, taken to be cream now like the rest. The
// yard side was behind scaffolding: its windows are a guess, and so are the
// lobby's and what's under the canopy.

const WALL = 0x9e9e9e;
const TRIM = 0xaaaaaa;
const SHADOW = 0x7c7c7c;
const LINE = 0x505050;
const TILE = 0x5c5c5c;
const COURSE = 0x4e4e4e;
const DARK = 0x3c3c3c;
const METAL = 0x868686;
const PAVED = 0x727272;

const DOWN = -1.2;
const EAVES = 31.95;
const RIDGE = 37.2;

/** The ridge is this far back from Stout Street. */
const MIDDLE = 9.6;

/** How far the gutter stands out. */
const LIP = 0.75;

const DEPTH = 22.9;
const YARD = 18;
const LONG = 62.2;

/** Where the old front ends, and where the north end of the building starts. */
const OLD = 18.6;
const NORTH = 44.6;

/** From the corner of the two streets: up Stout Street, and back from it. */
const place = (s: number, t: number): Place => [
  24.85 - 0.561 * s - 0.8278 * t,
  23.01 - 0.8278 * s + 0.561 * t,
];

const spot = (s: number, y: number, t: number): Vec => {
  const [x, z] = place(s, t);

  return [x, y, z];
};

/** The floors over the old front, and the bands of windows level with them. */
const NEW: Span[] = [
  [17.5, 19.4],
  [21.1, 23.3],
  [24.9, 27.2],
];

const BANDS: Span[] = [
  [10.1, 11.9],
  [13.8, 15.6],
  [17.5, 19.3],
  [21.2, 23.1],
  [24.9, 26.9],
];

// ---- The old front

/** A window's moulded frame, with a sill, and a hood over some. */
function frame(e: Elevation, hole: Opening, hood: boolean) {
  const { b } = e;
  const [l, r] = hole.u;
  const [low, high] = hole.y;
  b.use(TRIM);
  e.surround(hole, 0.2, 0.09);
  e.block([l - 0.3, r + 0.3], [low - 0.2, low], 0.2);

  if (!hood) return;

  e.block([l - 0.4, r + 0.4], [high + 0.38, high + 0.52], 0.34);

  // A low curved head on top, and brackets at its ends.
  e.shape(
    [
      [l - 0.32, high + 0.52],
      [r + 0.32, high + 0.52],
      [r + 0.05, high + 0.75],
      [(l + r) / 2, high + 0.86],
      [l - 0.05, high + 0.75],
    ],
    0.26
  );

  for (const u of [l - 0.27, r + 0.27])
    e.block(around(u, 0.08), [high + 0.05, high + 0.38], 0.24);
}

/** One side of it: arches at the foot, and two rows of windows over them. */
function old(
  e: Elevation,
  panes: Panes,
  middles: readonly number[],
  seed: number,
  door?: number
) {
  const { b, length } = e;

  const arches = middles.flatMap((u, i): Opening[] =>
    i === door ? [] : [{ u: around(u, 0.64), y: [1.35, 4.35], rise: 0.64 }]
  );

  const upper = grid(
    middles.map((u) => around(u, 0.52)),
    [
      [6.75, 8.65],
      [10.9, 12.75],
    ]
  );

  const way: Opening[] =
    door === undefined
      ? []
      : [{ u: around(middles[door], 0.8), y: [DOWN, 4.4], rise: 0.8 }];

  b.use(WALL);
  e.skin([0, length], [DOWN, 15], 0, [...arches, ...upper, ...way], -0.28);
  glaze(e, panes, [...arches, ...upper], {
    deep: 0.26,
    across: 2,
    up: 2,
    blinds: 0.25,
    lit: 0.5,
    seed,
  });

  for (const hole of arches) {
    b.use(TRIM);
    e.surround(hole, 0.22, 0.12);
    e.block(around((hole.u[0] + hole.u[1]) / 2, 0.14), [4.25, 4.8], 0.22);
    e.block([hole.u[0] - 0.12, hole.u[1] + 0.12], [1.15, 1.35], 0.2);
  }

  for (const hole of upper) frame(e, hole, hole.y[0] < 9);

  // Between the arches, piers of banded stones on a tall plinth.
  const edges = [-1.4, ...middles, length + 1.4];

  for (let i = 1; i < edges.length; i++) {
    const l = Math.max(edges[i - 1] + 1, 0.02);
    const r = Math.min(edges[i] - 1, length - 0.02);

    if (r - l < 0.2) continue;

    b.use(WALL);

    for (let k = 0; k < 5; k++)
      e.block([l, r], [1.2 + k * 0.76, 1.88 + k * 0.76], 0.12);

    e.block([l - 0.12, r + 0.12], [DOWN, 1.05], 0.2);
  }

  if (door === undefined) return;

  // The front door, under a pediment on brackets.
  const u = middles[door];
  b.use(DARK);
  strip(e, around(u, 0.8), [DOWN, 4.4], -0.26);
  b.use(0x4c4c4c);

  for (const k of [-0.36, 0.36])
    e.block(around(u + k, 0.3), [0.1, 2.9], -0.2, -0.26);

  b.use(TRIM);
  e.surround(way[0], 0.26, 0.16);

  for (const k of [-1.18, 1.18]) {
    e.block(around(u + k, 0.17), [DOWN, 4.7], 0.26);
    e.block(around(u + k, 0.15), [4.7, 5.2], 0.7);
  }

  e.block(around(u, 1.5), [5.2, 5.42], 0.95);
  e.shape(
    [
      [u - 1.5, 5.42],
      [u + 1.5, 5.42],
      [u, 6.25],
    ],
    0.85
  );
}

/** All the old front, with its bands and its cornice run round the corner. */
function heritage(b: ModelBuilder, panes: Panes) {
  const line = [
    place(-0.3, DEPTH),
    place(-0.3, 0.4),
    place(0.4, -0.3),
    place(OLD, -0.3),
  ];

  const [ballance, corner, stout] = wallsOf(b, line);

  old(ballance, panes, [2.2, 5.6, 9, 12.4, 15.8, 19.2], 10);
  old(stout, panes, [2.2, 5, 7.85, 10.7, 13.5, 16.4], 30, 3);
  b.use(WALL);
  strip(corner, [0, corner.length], [DOWN, 15], 0);

  // Cut stones up the corner, long and short in turn.
  b.use(TRIM);

  for (let i = 0; i < 17; i++) {
    const y: Span = [0.95 + i * 0.8, 1.6 + i * 0.8];
    const wide = i % 2 ? 0.75 : 0.45;
    corner.block([0, corner.length], y, 0.09);
    ballance.block([ballance.length - wide, ballance.length], y, 0.09);
    stout.block([0, wide], y, 0.09);
  }

  b.use(TRIM);

  for (const [y, out] of [
    [5.35, 0.22],
    [9.75, 0.2],
  ])
    sweep(b, line, [
      [0, y],
      [out * 0.5, y + 0.1],
      [out, y + 0.2],
      [out, y + 0.38],
      [0, y + 0.5],
    ]);

  sweep(b, line, [
    [0, 13.7],
    [0.1, 13.78],
    [0.1, 14.3],
    [0.3, 14.55],
    [0.7, 14.75],
    [0.7, 15.1],
    [0.82, 15.3],
    [0, 15.65],
    [-0.35, 15.65],
  ]);
  b.use(SHADOW);

  for (const e of [ballance, stout])
    e.row([0.2, e.length - 0.1], [14.3, 14.62], 0.42, 0.95, 0.24, 0.1);
}

// ---- The new floors

/** The mouldings and the long dark window under the eaves. */
function eaves(e: Elevation, panes: Panes, wall: Span, strips: Span) {
  const band: Opening = { u: strips, y: [29.35, 30.6] };

  front(e, panes, wall, [28.3, 31.1], [band], WALL, {
    deep: 0.35,
    across: Math.round((strips[1] - strips[0]) / 1.15),
    lit: 1,
    glow: 0x58,
    seed: 77,
  });
}

/** What runs round the top of the walls, under the gutter. */
function cornice(b: ModelBuilder, line: readonly Place[]) {
  b.use(TRIM);
  sweep(b, line, [
    [0, 28.3],
    [0.14, 28.4],
    [0.14, 28.62],
    [0.34, 28.8],
    [0.34, 29],
    [0, 29.1],
  ]);
  sweep(b, line, [
    [0, 30.85],
    [0.2, 30.95],
    [0.2, 31.2],
    [LIP - 0.15, 31.4],
    [LIP, 31.5],
    [LIP, EAVES + 0.05],
    [LIP - 0.14, EAVES + 0.05],
    [LIP - 0.14, EAVES - 0.12],
  ]);
}

/** Small square windows, joined by a dark line along each floor. */
function squares(
  e: Elevation,
  panes: Panes,
  wall: Span,
  y: Span,
  holes: Opening[],
  lines: readonly (readonly [y: number, u: Span])[],
  seed: number
) {
  const { b } = e;
  front(e, panes, wall, y, holes, WALL, {
    deep: 0.3,
    across: 2,
    up: 2,
    lit: 0.45,
    seed,
  });
  b.use(LINE);

  for (const [at, [l, r]] of lines) {
    // It stops at each window.
    const stops = holes
      .flatMap(({ u, y }) => (y[0] < at && y[1] > at ? [u] : []))
      .toSorted((p, q) => p[0] - q[0]);

    let from = l;

    for (const [p, q] of [...stops, [r, r] as const]) {
      if (p > from) strip(e, [from, p], [at - 0.07, at + 0.07], 0.02);
      from = Math.max(from, q);
    }
  }
}

/** The middle of Stout Street: bands of windows between piers, five high. */
function middle(e: Elevation, panes: Panes) {
  const { b } = e;

  const bays: Span[] = [
    [OLD + 0.7, 30.6],
    [31.5, 41.1],
    [42, NORTH - 0.1],
  ];

  const [l, r] = [OLD, NORTH];
  const back = -0.45;

  const holes = bays.flatMap((u) => BANDS.map((y): Opening => ({ u, y })));
  b.use(WALL);
  e.skin([l, r], [8, 28.4], back, holes, back - 0.5);
  holes.forEach((hole, i) =>
    glaze(e, panes, [hole], {
      deep: 0.5 - back,
      across: Math.round((hole.u[1] - hole.u[0]) / 1.25),
      lit: 0.5,
      glow: 0x70,
      seed: 50 + i,
    })
  );

  // The piers between, down to the pavement past an open ground floor.
  b.use(WALL);

  for (const u of [
    [l, l + 0.7],
    [30.6, 31.5],
    [41.1, 42],
  ] as const)
    e.block(u, [DOWN, 28.4], -0.1, back - 0.5);

  const inside = -3.6;
  b.use(SHADOW, 0x181818);
  strip(e, [l, r], [DOWN, 8], inside);
  b.use(WALL);
  e.face(
    [
      [l, 8, back],
      [r, 8, back],
      [r, 8, inside],
      [l, 8, inside],
    ],
    [0, -1, 0]
  );

  for (const [u, way] of [
    [l + 0.02, 1],
    [r - 0.02, -1],
  ])
    e.face(
      [
        [u, DOWN, 0],
        [u, DOWN, inside],
        [u, 8, inside],
        [u, 8, 0],
      ],
      [way, 0, 0]
    );

  b.use(PAVED);
  e.face(
    [
      [l, -0.1, 0.3],
      [r, -0.1, 0.3],
      [r, -0.1, inside],
      [l, -0.1, inside],
    ],
    [0, 1, 0]
  );
  glaze(
    e,
    panes,
    [
      { u: [22, 28], y: [0, 3] },
      { u: [33, 40], y: [0, 3] },
    ],
    { deep: -inside - 0.1, across: 5, lit: 1, glow: 0xa0, seed: 60 }
  );

  // The terrace's wall, which is a gable over the middle bay.
  b.use(TRIM);

  for (const u of [
    [l, 30.9],
    [41.7, r],
  ] as const)
    e.block(u, [27.7, 29.3], -0.05, -0.55);

  const peak = 36.3;
  b.use(WALL);
  e.shape(
    [
      [30.9, 27.7],
      [41.7, 27.7],
      [41.7, 29.3],
      [peak, 31.7],
      [30.9, 29.3],
    ],
    -0.05,
    -0.5
  );
  b.use(TRIM);

  for (const way of [-1, 1])
    e.shape(
      [
        [peak + way * 5.6, 29.12],
        [peak + way * 5.6, 29.42],
        [peak, 31.95],
        [peak, 31.6],
      ],
      0.1,
      -0.6
    );

  arms(e, peak, 29.5, -0.04);
  b.use(TRIM);
  rod(e, [peak, 31.6, -0.8], [peak, 37.5, -0.8], 0.06);

  // The top floor, set back behind it: a long window and a deep fascia.
  const set = -2.5;
  b.use(SHADOW);
  e.face(
    [
      [l, 28.45, -0.4],
      [r, 28.45, -0.4],
      [r, 28.45, set],
      [l, 28.45, set],
    ],
    [0, 1, 0]
  );
  front(
    e,
    panes,
    [l, r],
    [28.4, 32.4],
    [{ u: [l + 0.6, r - 0.6], y: [29, 32.1] }],
    WALL,
    { v: set, deep: 0.2, across: 20, lit: 1, glow: 0x60, seed: 64 }
  );
  b.use(TRIM);
  e.block([l, r], [32.3, 33.5], set + 0.35, set - 0.4);

  // The ends of the roofs either side of it.
  b.use(WALL);

  for (const [u, way] of [
    [l, 1],
    [r, -1],
  ])
    e.face(
      [
        [u, 28.4, 0],
        [u, 28.4, set - 0.2],
        [u, 33.45, set - 0.2],
        [u, EAVES, LIP - 0.1],
        [u, 31.4, LIP - 0.1],
        [u, 31, 0],
      ],
      [way, 0, 0]
    );
}

/** The coat of arms, small and dark: a shield held up from both sides. */
function arms(e: Elevation, u: number, y: number, v: number) {
  const { b } = e;
  b.use(LINE);
  e.shape(
    [
      [u - 0.24, y + 0.72],
      [u - 0.24, y + 0.3],
      [u, y + 0.08],
      [u + 0.24, y + 0.3],
      [u + 0.24, y + 0.72],
    ],
    v + 0.12,
    v
  );
  e.disc(u, y + 0.86, 0.15, v + 0.12, { sides: 6, back: v });
  e.block(around(u, 0.72), [y - 0.06, y + 0.06], v + 0.08, v);

  for (const way of [-1, 1]) {
    e.shape(
      [
        [u + way * 0.28, y + 0.06],
        [u + way * 0.58, y + 0.06],
        [u + way * 0.56, y + 0.5],
        [u + way * 0.42, y + 0.68],
        [u + way * 0.28, y + 0.6],
      ],
      v + 0.1,
      v
    );
    e.disc(u + way * 0.46, y + 0.74, 0.11, v + 0.1, { sides: 6, back: v });
  }
}

/** The canopy over the way in, with a small gable of its own. */
function canopy(e: Elevation) {
  const { b } = e;
  const [l, r] = [37, 60.8];
  b.use(TRIM);
  e.block([l, r], [3.55, 4.15], 2.7, -0.3);
  b.use(LINE);
  strip(e, [l + 0.1, r - 0.1], [3.72, 3.95], 2.72);

  const u = 47.4;
  b.use(TRIM);
  e.shape(
    [
      [u - 2.5, 3.5],
      [u + 2.5, 3.5],
      [u + 2.5, 4.2],
      [u, 6.1],
      [u - 2.5, 4.2],
    ],
    2.8,
    0
  );
  arms(e, u, 4.35, 2.81);
  b.use(0x808080, 0xffffff);

  for (const at of [40, 44, 50.6, 54, 57.4])
    e.block(around(at, 0.12), [3.5, 3.56], 1.4, 1.16);
}

/** The north end of Stout Street, and the blank wall round its corner. */
function north(b: ModelBuilder, e: Elevation, panes: Panes) {
  const pair = [54.9, 57.6];

  const lower = grid(
    pair.map((u) => around(u, 0.72)),
    BANDS
  );

  const upper = grid(
    [47.4, 49.8, 52.2].map((u) => around(u, 0.72)),
    BANDS.slice(3)
  );

  const door: Opening = { u: [46.2, 60], y: [0, 3.3] };

  squares(
    e,
    panes,
    [NORTH, LONG],
    [3.55, 28.3],
    [...lower, ...upper],
    BANDS.map(
      ([y, top], i) => [(y + top) / 2, [i > 2 ? 47.4 : 54.9, 57.6]] as const
    ),
    80
  );
  front(e, panes, [NORTH, LONG], [DOWN, 3.55], [door], WALL, {
    deep: 0.6,
    across: 10,
    lit: 1,
    glow: 0x90,
    seed: 90,
  });
  eaves(e, panes, [NORTH, LONG], [NORTH + 1.4, LONG - 1.6]);

  // The floors show as shallow grooves, round onto the end wall too.
  const [end] = wallsOf(b, [place(LONG, 0), place(LONG, DEPTH + 0.4)]);
  b.use(WALL);
  strip(end, [0, YARD], [DOWN, EAVES], 0);
  strip(end, [YARD, end.length], [DOWN, 30.6], 0);
  end.face(
    [
      [-LIP, EAVES, 0],
      [MIDDLE, RIDGE, 0],
      [YARD + 0.6, EAVES, 0],
    ],
    [0, 0, 1]
  );
  b.use(SHADOW);

  for (const y of [8.4, 12.7, 16.4, 20.1, 23.9, 27.9]) {
    strip(end, [0, YARD], [y, y + 0.08], 0.015);
    strip(e, [NORTH, LONG], [y, y + 0.08], 0.015);
  }

  // A pale edge up the end of the roof.
  b.use(TRIM);

  for (const [p, q] of [
    [
      [-LIP, EAVES],
      [MIDDLE, RIDGE],
    ],
    [
      [MIDDLE, RIDGE],
      [YARD + 0.6, EAVES],
    ],
  ])
    end.shape(
      [
        [p[0], p[1] - 0.35],
        [q[0], q[1] - 0.35],
        [q[0], q[1] + 0.22],
        [p[0], p[1] + 0.22],
      ],
      0.12,
      -0.3
    );
}

// ---- The back, and the roof

/** A flat piece of roof, seen from above. */
function slope(b: ModelBuilder, points: Vec[]) {
  const [x, , z] = points[0];
  b.polygon([x, 0, z], points);
}

/** The sides towards the yard, and what stands on them. */
function yard(b: ModelBuilder, panes: Panes) {
  const [rear, step, side] = wallsOf(b, [
    place(LONG, YARD),
    place(21, YARD),
    place(21, DEPTH),
    place(0, DEPTH),
  ]);

  const bays: Span[] = [
    [18.8, 25.6],
    [26.4, 33.2],
    [34, 40.4],
  ];

  front(
    rear,
    panes,
    [0, rear.length],
    [DOWN, EAVES],
    bays.flatMap((u) => BANDS.map((y): Opening => ({ u, y }))),
    WALL,
    { deep: 0.25, across: 5, lit: 0.4, seed: 100 }
  );
  b.use(WALL);

  for (const e of [step, side]) strip(e, [0, e.length], [DOWN, EAVES], 0);

  // Two wings at the back whose roofs run into the big one.
  for (const [from, to, deep, foot, top] of [
    [8.5, 16.5, 22.2, 32, 34.8],
    [44, 54, DEPTH + 0.4, DOWN, 33.6],
  ]) {
    const line = [
      place(to, MIDDLE + 1),
      place(to, deep),
      place(from, deep),
      place(from, MIDDLE + 1),
    ];

    b.use(WALL);

    for (const e of wallsOf(b, line)) strip(e, [0, e.length], [foot, top], 0);

    b.use(TRIM);
    sweep(b, line, [
      [0, top - 0.3],
      [0.25, top - 0.2],
      [0.25, top + 0.05],
      [0, top + 0.05],
    ]);

    const ridge = (from + to) / 2;
    const high = RIDGE - 0.1;
    const end = deep - (to - from) / 2;
    b.use(TILE);

    slope(b, [
      spot(from, top, MIDDLE),
      spot(from, top, deep),
      spot(ridge, high, end),
      spot(ridge, high, MIDDLE),
    ]);
    slope(b, [
      spot(to, top, MIDDLE),
      spot(to, top, deep),
      spot(ridge, high, end),
      spot(ridge, high, MIDDLE),
    ]);
    slope(b, [
      spot(from, top, deep),
      spot(to, top, deep),
      spot(ridge, high, end),
    ]);
  }

  // What's left of the tower next door starts above here, so this is its foot.
  const [tower] = wallsOf(b, [
    place(LONG + 0.35, DEPTH + 0.4),
    place(LONG + 0.35, MIDDLE - 0.2),
  ]);

  b.use(WALL);
  strip(tower, [0, tower.length], [29.5, 38.2], 0);

  // A deck of machines between the end wall and the second of them.
  b.use(SHADOW);
  slope(b, [
    spot(54, 30, YARD),
    spot(LONG, 30, YARD),
    spot(LONG, 30, DEPTH + 0.4),
    spot(54, 30, DEPTH + 0.4),
  ]);

  const [parapet] = wallsOf(b, [
    place(LONG, DEPTH + 0.4),
    place(54, DEPTH + 0.4),
  ]);

  b.use(WALL);
  parapet.block([0, parapet.length], [DOWN, 30.6], 0, -0.25);
  b.use(METAL);

  for (const u of [1, 3.2, 5.4])
    parapet.block([u, u + 1.7], [30, 31.3], -1, -3.4);
}

/** The height of the long front slope, `t` m back. */
const rise = (t: number) =>
  EAVES + ((RIDGE - EAVES) * (t + LIP)) / (MIDDLE + LIP);

function roof(b: ModelBuilder) {
  const from = -LIP;
  const set = 2.15;

  // Where the hip at Ballance Street stops, under a small gable.
  const hip = 6.2;
  const at = rise(hip);
  const behind = DEPTH + LIP;
  const fall = (RIDGE - EAVES) / (behind - MIDDLE);
  const back = MIDDLE + (RIDGE - at) / fall;

  b.use(TILE);
  slope(b, [
    spot(from, EAVES, from),
    spot(OLD, EAVES, from),
    spot(OLD, RIDGE, MIDDLE),
    spot(hip, RIDGE, MIDDLE),
    spot(hip, at, hip),
  ]);
  slope(b, [
    spot(OLD, rise(set), set),
    spot(NORTH, rise(set), set),
    spot(NORTH, RIDGE, MIDDLE),
    spot(OLD, RIDGE, MIDDLE),
  ]);
  slope(b, [
    spot(NORTH, EAVES, from),
    spot(LONG, EAVES, from),
    spot(LONG, RIDGE, MIDDLE),
    spot(NORTH, RIDGE, MIDDLE),
  ]);
  slope(b, [
    spot(from, EAVES, from),
    spot(hip, at, hip),
    spot(hip, at, back),
    spot(from, EAVES, behind),
  ]);
  slope(b, [
    spot(from, EAVES, behind),
    spot(hip, at, back),
    spot(hip, RIDGE, MIDDLE),
    spot(21, RIDGE, MIDDLE),
    spot(21, EAVES, behind),
  ]);
  slope(b, [
    spot(21, EAVES, YARD + 0.6),
    spot(21, RIDGE, MIDDLE),
    spot(LONG, RIDGE, MIDDLE),
    spot(LONG, EAVES, YARD + 0.6),
  ]);

  // The courses of tiles, as lines, and white rails that hold back the snow.
  b.use(COURSE);

  for (let t = 0.2; t < MIDDLE; t += 0.95) {
    const lines: Span[] =
      t > set
        ? [[Math.min(t, hip), LONG]]
        : [
            [t, OLD],
            [NORTH, LONG],
          ];

    for (const [p, q] of lines)
      slope(b, [
        spot(p, rise(t) + 0.03, t),
        spot(q, rise(t) + 0.03, t),
        spot(q, rise(t + 0.12) + 0.03, t + 0.12),
        spot(p, rise(t + 0.12) + 0.03, t + 0.12),
      ]);

    if (t < hip)
      slope(b, [
        spot(t, rise(t) + 0.03, t),
        spot(t, rise(t) + 0.03, behind - (t + LIP) * 1.32),
        spot(t + 0.12, rise(t + 0.12) + 0.03, behind - (t + LIP) * 1.32),
        spot(t + 0.12, rise(t + 0.12) + 0.03, t),
      ]);
  }

  b.use(TRIM);
  b.sides = 4;

  for (const [p, q] of [
    [spot(3.4, rise(2.6) + 0.12, 2.6), spot(17, rise(2.6) + 0.12, 2.6)],
    [spot(46, rise(2.6) + 0.12, 2.6), spot(60.6, rise(2.6) + 0.12, 2.6)],
    [spot(2.6, rise(2.6) + 0.12, 3.4), spot(2.6, rise(2.6) + 0.12, 17.6)],
    [spot(hip, RIDGE + 0.04, MIDDLE), spot(LONG, RIDGE + 0.04, MIDDLE)],
  ])
    b.cylinder(p, q, 0.08);

  b.sides = 8;

  // The little gable, with its louvres.
  const inside = spot(hip + 5, at, MIDDLE);
  b.polygon(inside, [
    spot(hip, at, hip),
    spot(hip, RIDGE, MIDDLE),
    spot(hip, at, back),
  ]);
  b.use(METAL);
  b.polygon(inside, [
    spot(hip - 0.03, at + 0.25, hip + 1.3),
    spot(hip - 0.03, RIDGE - 0.35, MIDDLE),
    spot(hip - 0.03, at + 0.25, back - 1.7),
  ]);

  // Two skylights.
  for (const s of [27.5, 36]) {
    const [t, half] = [6, 0.5];
    b.use(TRIM);
    b.loft(
      [-0.2, 0.28].map((up) =>
        [
          [-half, -half],
          [half, -half],
          [half, half],
          [-half, half],
        ].map(([p, q]) => spot(s + p, rise(t + q) + up, t + q))
      )
    );
  }
}

export const oldCourtOfAppeal: Civic = {
  id: "old-court-of-appeal",
  name: "Old Court of Appeal and Stout Street Courts",
  osm: 1184137131,
  site: [1748779.5, 5428570.5, 2],
  // The council has it in one block with the tower next door, which stays.
  instead: "building",
  joined: true,
  gone: [
    {
      outline: [
        place(-8, 20),
        place(-8, -6),
        place(LONG + 1.2, -6),
        place(LONG + 1.2, -0.3),
        place(LONG + 0.7, -0.3),
        place(LONG + 0.7, 24.7),
        place(-1.6, 24.7),
      ],
      high: 42,
      dark: true,
    },
  ],
  create: () => {
    const b = new ModelBuilder();
    const panes = new Panes();

    heritage(b, panes);

    const line = [place(0, DEPTH), place(0, 0), place(OLD, 0)];
    const [ballance, stout] = wallsOf(b, line);

    const lines = (l: number, r: number, wall: number, far: boolean) =>
      NEW.map(([y, top], i): [number, Span] => [
        (y + top) / 2,
        // Only the top one carries on round the corner.
        i === 2 ? (far ? [0, r] : [l, wall]) : [l, r],
      ]);

    squares(
      ballance,
      panes,
      [0, DEPTH],
      [15.3, 28.3],
      grid(
        [5.8, 9.3, 12.8, 16.3].map((u) => around(u, 0.76)),
        NEW
      ),
      lines(5.8, 16.3, DEPTH, false),
      120
    );
    squares(
      stout,
      panes,
      [0, OLD],
      [15.3, 28.3],
      grid(
        [5.6, 8.35, 11.1, 13.85].map((u) => around(u, 0.76)),
        NEW
      ),
      lines(5.6, 13.85, OLD, true),
      140
    );
    eaves(ballance, panes, [0, DEPTH], [2, DEPTH - 1.4]);
    eaves(stout, panes, [0, OLD], [1.4, OLD - 1.8]);
    cornice(b, line);
    cornice(b, [place(NORTH, 0), place(LONG, 0)]);

    const street = new Elevation(b, place(0, 0), place(LONG, 0));

    middle(street, panes);
    north(b, street, panes);
    canopy(street);
    yard(b, panes);
    roof(b);

    return { solid: b.build(), glass: panes.build() };
  },
};
