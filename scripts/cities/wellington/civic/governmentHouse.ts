import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, type Opening, type Span } from "./elevation";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// Government House in Newtown, of 1910: dark brick below, white plaster and
// dark timbers above, gables along both fronts, a balcony to the lawn, a
// columned porch to the drive, and a tower with a flagpole over the middle.
//
// The timbers, windows and gables are measured off the council's photos of
// 2025, and the walls' places are the council's model's. The porch and the
// tower's top are from a visitor's photo of the drive (2014) and one of the
// court with the pool, and the balcony and the walls along the lawn from one of
// the garden front in 2011, all on Wikimedia Commons.
//
// The drive's porch is a solid block in the council's model, so that's taken
// out for one that can be seen through. The west half of the balcony was under
// scaffolding in 2025, so its timbers are guessed from the east half's, as are
// the small gable there, how far roofs overhang, and the service end's back.

const TURN = (-21.37 * Math.PI) / 180;

const place = (u: number, v: number): Place => [
  u * Math.cos(TURN) - v * Math.sin(TURN),
  u * Math.sin(TURN) + v * Math.cos(TURN),
];

// Where the council's photos of each side start, so that what's along a wall
// here is what can be read off its photo.
const SOUTH = -47.78;
const NORTH = 55.47;
const EAST = 25.23;
const WEST = -23;

// Heights: where the brick stops, the rail under the windows, and the eaves.
const BRICK = 5.62;
const RAIL = 7.18;
const EAVES = 9.5;

// Greys.
const PLASTER = 0xc4c4c4;
const WHITE = 0xcccccc;
const TIMBER = 0x3e3e3e;
const BOARDS = 0x484848;
const TILE = 0x6a6a6a;
const LEAD = 0x5c5c5c;
const DARK = 0x464646;
const SHADE = 0x7c7c7c;
const STONE = 0xa4a4a4;
const IRON = 0x3a3a3a;

/** White paint by the porches' lamps. */
const LIT = 0x141414;

const holes = (y: Span, us: readonly Span[]): Opening[] =>
  us.map(([l, r]) => ({ u: [l - 0.05, r + 0.05], y }));

/** A flat upright piece on a wall. */
function plate(e: Elevation, [l, r]: Span, [low, high]: Span, v: number) {
  e.face(
    [
      [l, low, v],
      [r, low, v],
      [r, high, v],
      [l, high, v],
    ],
    [0, 0, 1]
  );
}

/** A wall's face with its windows left clear, and no sides to them. */
function clad(
  e: Elevation,
  wall: Span,
  [low, high]: Span,
  windows: readonly Opening[]
) {
  const levels = [
    ...new Set([low, high, ...windows.flatMap(({ y }) => [...y])]),
  ].toSorted((p, q) => p - q);

  for (let i = 1; i < levels.length; i++) {
    const [foot, top] = [levels[i - 1], levels[i]];

    const across = windows
      .filter(({ y }) => y[0] < top && y[1] > foot)
      .toSorted((p, q) => p.u[0] - q.u[0]);

    let from = wall[0];

    for (const [l, r] of [
      ...across.map(({ u }) => u),
      [wall[1], wall[1]] satisfies Span,
    ]) {
      if (l > from) plate(e, [from, l], [foot, top], 0.03);
      from = Math.max(from, r);
    }
  }
}

const post = (e: Elevation, u: number, y: Span, wide = 0.17) =>
  plate(e, [u - wide / 2, u + wide / 2], y, 0.05);

interface Timbered {
  wall: Span;
  y?: Span;
  rail?: number;
  posts: readonly number[];
  windows?: readonly Opening[];
}

/** White plaster between dark timbers, with its windows left clear. */
function timbered(
  e: Elevation,
  { wall, y = [BRICK, EAVES], rail = RAIL, posts, windows = [] }: Timbered
) {
  const { b } = e;
  b.use(PLASTER);
  clad(e, wall, y, windows);
  b.use(TIMBER);

  for (const u of posts) post(e, u, y);
  plate(e, wall, [y[0] - 0.12, y[0] + 0.1], 0.06);
  plate(e, wall, [y[1] - 0.16, y[1]], 0.06);

  // The rail stops for a window that comes down through it.
  let from = wall[0];

  for (const { u, y: up } of windows)
    if (up[0] < rail && up[1] > rail) {
      plate(e, [from, u[0]], [rail - 0.08, rail + 0.08], 0.055);
      from = u[1];
    }

  plate(e, [from, wall[1]], [rail - 0.08, rail + 0.08], 0.055);
}

interface Gable {
  /** Its foot, from one side to the other, and how high that is. */
  u: Span;
  foot: number;
  /** Its point. */
  at: Span;
  posts?: readonly number[];
  /** The rail its posts stop at, and what's over that. */
  tie?: number;
  over?: number;
  /** How far the roof stands out over it. */
  out?: number;
}

/** A gable over a wall: plaster and posts up to a rail, and boards on its edges. */
function gable(
  e: Elevation,
  {
    u: [l, r],
    foot,
    at: [middle, top],
    posts = [],
    tie = foot,
    over = BOARDS,
    out = 0.5,
  }: Gable
) {
  const { b } = e;

  const edge = (y: number, s: -1 | 1) =>
    middle +
    ((s < 0 ? l : r) - middle) *
      Math.min(1, Math.max(0, (top - y) / (top - foot)));

  if (tie > foot) {
    b.use(PLASTER);
    e.face(
      [
        [l, foot, 0.03],
        [r, foot, 0.03],
        [edge(tie, 1), tie, 0.03],
        [edge(tie, -1), tie, 0.03],
      ],
      [0, 0, 1]
    );
    b.use(TIMBER);

    for (const u of posts) {
      const under = top - ((top - foot) * Math.abs(u - middle)) / (r - middle);
      post(e, u, [foot, Math.min(tie, under)]);
    }

    plate(e, [edge(tie, -1), edge(tie, 1)], [tie - 0.09, tie + 0.09], 0.06);
  }

  b.use(over);
  e.face(
    [
      [edge(tie, -1), tie, 0.04],
      [edge(tie, 1), tie, 0.04],
      [middle, top, 0.04],
    ],
    [0, 0, 1]
  );

  // The boards run on past its feet, under the edge of the tiles.
  const slope = (top - foot) / (r - middle);

  const line = (drop: number): Span[] => [
    [l - 0.4, foot - 0.4 * slope - drop],
    [middle, top - drop],
    [r + 0.4, foot - 0.4 * slope - drop],
  ];

  b.use(TIMBER);
  e.band(line(0.27), 0.27, out);
  b.use(TILE);
  e.band(line(0.01), 0.1, out + 0.08);
}

/** The dark brick of the ground floor, with its windows left clear. */
function brick(
  e: Elevation,
  wall: Span,
  windows: readonly Opening[] = [],
  top = BRICK - 0.1
) {
  e.b.use(DARK);
  clad(e, wall, [-2.4, top], windows);
}

/** A bay's three walls, from its corners on the wall and how far out it comes. */
function bay(
  e: Elevation,
  middle: number,
  [wide, narrow, out]: readonly [number, number, number],
  windows: readonly Opening[]
) {
  const [a, c, d, f] = [
    e.place(middle - wide, 0),
    e.place(middle - narrow, out),
    e.place(middle + narrow, out),
    e.place(middle + wide, 0),
  ];

  const inFront = windows.map(({ u: [l, r], y }): Opening => ({
    u: [l - middle + narrow, r - middle + narrow],
    y,
  }));

  brick(new Elevation(e.b, a, c), [0, Math.hypot(wide - narrow, out)], [], 5.2);
  brick(new Elevation(e.b, c, d), [0, narrow * 2], inFront, 5.2);
  brick(new Elevation(e.b, d, f), [0, Math.hypot(wide - narrow, out)], [], 5.2);
}

/** The eaves' shadow and gutter along a wall. */
function eaves(e: Elevation, wall: Span, y = EAVES, out = 0.42) {
  e.b.use(TIMBER);
  e.block(wall, [y - 0.1, y + 0.08], out);
}

/** A white chimney with a stepped cap and a pot. */
function chimney(b: ModelBuilder, u: Span, v: Span, top: number, tall: number) {
  const slab = (out: number, low: number, high: number, caps = true) => {
    const corner = (s: number, t: number, y: number): Vec => {
      const [x, z] = place(u[s] + (s ? out : -out), v[t] + (t ? out : -out));

      return [x, y, z];
    };

    const ring = (y: number) => [
      corner(0, 0, y),
      corner(1, 0, y),
      corner(1, 1, y),
      corner(0, 1, y),
    ];

    b.loft([ring(low), ring(high)], { caps });
  };

  b.use(WHITE);
  slab(0.03, top - tall, top - 0.4, false);
  slab(0.18, top - 0.4, top + 0.04);
  b.use(BOARDS);
  slab(-0.18, top, top + 0.3);
}

/** The drive's front: the long wall, its three gables and two bays. */
function driveFront(b: ModelBuilder) {
  const e = new Elevation(b, place(SOUTH, 2.38), place(60, 2.38));

  timbered(e, {
    wall: [22, 82.45],
    posts: [
      22.2, 23.83, 25.15, 27.7, 30.25, 31.15, 31.95, 34.35, 35.55, 36.55, 38.4,
      39.9, 41.4, 43.6, 45.15, 46.8, 48.75, 50.2, 51.35, 52.85, 54.2, 55.6,
      57.05, 58.5, 59.95, 61.5, 63.1, 64.6, 66, 67.25, 68.6, 69.8, 70.6, 71.9,
      73.5, 76.1, 78.1, 79.6, 80.9, 82.35,
    ],
    windows: [
      ...holes(
        [7.38, 8.98],
        [
          [22.6, 23.7],
          [23.95, 25.1],
          [26.7, 27.6],
          [30.4, 31.05],
          [31.25, 32],
          [34.6, 35.4],
          [35.7, 36.5],
          [38.6, 39.8],
          [44, 45],
          [49, 50.1],
          [53.2, 54.1],
          [56, 57],
          [60.3, 61.4],
          [64.9, 65.8],
          [66.1, 67.1],
          [69, 69.7],
          [70.9, 71.7],
          [72.5, 73.2],
          [78.4, 79.5],
          [79.7, 80.7],
        ]
      ),
      ...holes([5.88, 9.08], [[73.75, 75.95]]),
    ],
  });

  for (const wall of [
    [22, 42.2],
    [47.4, 50.8],
    [60.3, 63.7],
    [69, 82.45],
  ] satisfies Span[])
    eaves(e, wall);

  for (const [l, middle, r, top] of [
    [42.15, 44.8, 47.4, 11.6],
    [63.75, 66.35, 69, 11.6],
  ])
    gable(e, { u: [l, r], foot: 9.45, at: [middle, top] });

  gable(e, {
    u: [50.9, 60.2],
    foot: 9.45,
    at: [55.55, 13.85],
    posts: [51.35, 52.85, 54.2, 55.6, 57.05, 58.5],
    tie: 11.6,
    over: PLASTER,
    out: 0.7,
  });
  // The arms in the middle gable, no more than their outline.
  b.use(SHADE);
  e.shape(
    [
      [54.6, 11.95],
      [56.5, 11.95],
      [56.3, 12.6],
      [55.85, 12.75],
      [55.55, 13.05],
      [55.25, 12.75],
      [54.8, 12.6],
    ],
    0.1,
    0.04
  );

  brick(
    e,
    [22, 42.2],
    holes(
      [2.5, 5.38],
      [
        [22.6, 23.7],
        [23.95, 25.1],
        [34.6, 35.4],
        [35.7, 36.5],
        [38.6, 39.8],
      ]
    )
  );
  brick(
    e,
    [47.4, 63.75],
    holes(
      [2.5, 5.38],
      [
        [49, 50.1],
        [60.2, 61.4],
      ]
    )
  );
  brick(
    e,
    [69, 82.45],
    [
      ...holes(
        [2.5, 5.38],
        [
          [70.6, 71.9],
          [78.5, 79.6],
        ]
      ),
      ...holes(
        [2.48, 4.18],
        [
          [73.8, 74.8],
          [75, 76],
        ]
      ),
    ]
  );

  // The bays, their flat roofs, and the dark band over their windows.
  for (const middle of [44.83, 66.38]) {
    const windows = holes(
      [1.98, 4.98],
      middle < 50
        ? [
            [43.4, 44.5],
            [44.7, 45.9],
          ]
        : [
            [65, 66.1],
            [66.3, 67.5],
          ]
    );

    bay(e, middle, [2.6, 1.6, 0.9], windows);

    const ring = (out: number, y: number) =>
      [
        [-2.6 - out, 0],
        [-1.6 - out * 0.7, 0.9 + out],
        [1.6 + out * 0.7, 0.9 + out],
        [2.6 + out, 0],
      ].map(([u, v]) => e.at([middle + u, y, v]));

    b.use(TIMBER).loft([ring(0.12, 5.2), ring(0.2, 5.75)]);
    b.use(BOARDS).loft([ring(0.42, 5.75), ring(0.42, 5.95), ring(0, 6.3)]);
  }

  // What shows over the lower wing's roof, east of that.
  timbered(e, {
    wall: [82.45, 94.8],
    y: [6.5, 9.45],
    posts: [84.2, 86, 87.75, 88.95, 90.8, 92.15, 93.6],
    windows: holes(
      [7.38, 8.98],
      [
        [88.1, 89.2],
        [91.4, 92.6],
      ]
    ),
  });
}

/** One round column on a square block. */
function column(e: Elevation, u: number, v: number, y: Span) {
  const { b } = e;
  const [foot, top] = y;
  b.use(WHITE, LIT);
  e.block([u - 0.3, u + 0.3], [foot - 1, foot + 1.05], v + 0.3, v - 0.3);
  e.block([u - 0.26, u + 0.26], [top - 0.14, top], v + 0.26, v - 0.26);
  b.cylinder(e.at([u, foot + 1.05, v]), e.at([u, top - 0.14, v]), 0.19);
}

/** A flat porch roof: a frieze with a ledge over it, and lead on top. */
function porchRoof(e: Elevation, u: Span, v: Span, [low, high]: Span) {
  const { b } = e;

  const slab = (out: number, y: Span) =>
    e.block([u[0] - out, u[1] + out], y, v[1] + out, v[0]);

  b.use(WHITE, LIT);
  slab(0, [low, high - 0.3]);
  slab(0.16, [high - 0.3, high - 0.14]);
  slab(0.3, [high - 0.14, high]);
  b.use(LEAD);
  e.block(u, [high, high + 0.03], v[1], v[0]);
}

/** A white trellis: two tall crosses and a ring in a frame. */
function trellis(e: Elevation, [l, r]: Span, [low, high]: Span, v: number) {
  const { b } = e;
  const middle = (l + r) / 2;
  const waist = (low + high) / 2;
  b.use(WHITE, LIT);

  for (const u of [l, middle - 0.03, r - 0.06])
    e.block([u, u + 0.06], [low, high], v, v - 0.05, "upright");

  for (const y of [low, waist, high - 0.06])
    e.block([l, r], [y, y + 0.06], v, v - 0.05);

  for (const [p, q] of [
    [low, waist],
    [waist, high],
  ])
    for (const [from, to] of [
      [l, r],
      [r, l],
    ])
      e.band(
        from < to
          ? [
              [from, p],
              [to, q],
            ]
          : [
              [to, q],
              [from, p],
            ],
        0.06,
        v,
        v - 0.04
      );
}

/** The porch over the drive's end, and the smaller one on the court. */
function porches(b: ModelBuilder, glass: PaneBuilder) {
  const e = new Elevation(b, place(SOUTH, 2.38), place(60, 2.38));
  const top = 5;
  porchRoof(e, [51.2, 60.3], [3.4, 9], [top, 5.62]);
  porchRoof(e, [53.4, 57.9], [0, 3.4], [top, 5.62]);

  for (const u of [51.55, 54.05, 54.55, 56.95, 57.45, 59.95])
    column(e, u, 8.65, [-0.2, top]);

  for (const u of [54.3, 57.2, 51.55, 59.95]) column(e, u, 8.1, [-0.2, top]);

  for (const u of [51.55, 52.1, 59.4, 59.95]) column(e, u, 3.8, [-0.2, top]);

  for (const [l, r] of [
    [51.85, 53.75],
    [54.85, 56.65],
    [57.75, 59.65],
  ] satisfies Span[])
    trellis(e, [l, r], [0, top], 8.7);

  // The front door behind it, in a white frame.
  b.use(WHITE, 0x2c2c2c);
  e.surround({ u: [54.2, 57.1], y: [0, 3.6] }, 0.2, 0.14, 0.05);
  e.glaze(
    glass,
    { u: [54.2, 57.1], y: [0, 3.6] },
    { v: 0.09, across: 4, rise: 2.4, lit: 1, glow: 0x80 }
  );
  b.use(TILE);
  e.block([51.2, 60.3], [-1, 0], 8.9, 0);

  // On the court: a pair of columns either side of glazed doors.
  const court = new Elevation(b, place(SOUTH, 24.55), place(60, 24.55));
  porchRoof(court, [87, 92.05], [0, 3.1], [4.2, 4.85]);

  for (const u of [87.35, 88.05, 91, 91.7]) column(court, u, 2.75, [0.1, 4.2]);
  b.use(STONE);
  court.block([86.9, 92.1], [-1, 0.12], 3.2, 0);
  b.use(WHITE, 0x2c2c2c);
  court.surround({ u: [88.5, 90.5], y: [0.15, 3.3] }, 0.16, 0.12);
  court.glaze(
    glass,
    { u: [88.5, 90.5], y: [0.15, 3.3] },
    { v: 0.07, across: 4, rise: 0.75, lit: 1, glow: 0x80 }
  );
  b.use(0x808080, 0xe0e0e0);
  court.block([89.35, 89.65], [3.8, 4.1], 1.7, 1.4);
}

/** The east wing round the court with the pool. */
function eastWing(b: ModelBuilder) {
  const south = new Elevation(b, place(SOUTH, 25.13), place(60, 25.13));

  brick(
    south,
    [94.9, 103.45],
    holes(
      [2.48, 4.88],
      [
        [97.9, 98.95],
        [99.1, 100.1],
      ]
    )
  );
  timbered(south, {
    wall: [94.9, 103.45],
    y: [5.6, 8.9],
    rail: 6.55,
    posts: [95.1, 96, 97.7, 100.3, 101.5, 103.3],
    windows: holes([6.88, 8.88], [[97.95, 100.05]]),
  });
  gable(south, {
    u: [94.9, 103.45],
    foot: 8.9,
    at: [99.2, 11.55],
    posts: [96, 97.5, 99, 100.7, 101.8],
    tie: 10.5,
  });

  const court = new Elevation(b, place(SOUTH, 24.52), place(60, 24.52));

  brick(
    court,
    [81.9, 94.95],
    holes(
      [2.38, 4.18],
      [
        [83.4, 84.4],
        [84.6, 85.6],
        [92.4, 93.3],
        [93.5, 94.5],
      ]
    )
  );
  timbered(court, {
    wall: [81.9, 94.95],
    y: [5.6, 7.3],
    rail: 5.62,
    posts: [82, 83.1, 84.45, 85.8, 86.8, 87.9, 89, 90.4, 91.9, 93.4, 94.75],
    windows: holes(
      [5.78, 7.1],
      [
        [83.5, 84.3],
        [84.6, 85.5],
        [88.2, 88.9],
        [89.1, 89.8],
        [92.4, 93.3],
        [93.5, 94.4],
      ]
    ),
  });
  gable(court, {
    u: [81.6, 87.7],
    foot: 7.3,
    at: [84.55, 9.4],
    posts: [83.1, 84.1, 85.3, 86.2],
    tie: 8.4,
  });

  const west = new Elevation(b, place(34.12, WEST), place(34.12, 30));

  brick(west, [42.2, 47.55], holes([2.53, 4.33], [[44.2, 45.2]]), 5.25);
  timbered(west, {
    wall: [42.2, 47.55],
    y: [5.3, 7.25],
    rail: 5.4,
    posts: [42.4, 44.1, 45.35, 47.4],
    windows: holes([5.73, 6.88], [[44.3, 45.15]]),
  });

  const link = new Elevation(b, place(31.9, WEST), place(31.9, 30));

  brick(
    link,
    [38.45, 41.8],
    holes(
      [2.53, 4.33],
      [
        [38.9, 39.7],
        [40.4, 41.2],
      ]
    ),
    5.35
  );
  timbered(link, {
    wall: [38.45, 41.8],
    y: [5.4, 7.25],
    rail: 5.5,
    posts: [38.6, 39.3, 40.3, 41.65],
    windows: holes(
      [5.73, 6.88],
      [
        [39.5, 40.15],
        [40.4, 41.2],
      ]
    ),
  });
  gable(link, {
    u: [38.35, 41.95],
    foot: 7.25,
    at: [40.15, 8.5],
    out: 0.35,
  });

  // The wing's long wall over the court's roofs.
  const over = new Elevation(b, place(47, WEST), place(47, 30));

  timbered(over, {
    wall: [25.45, 38.3],
    y: [6.9, 8.85],
    rail: 7,
    posts: [25.6, 27, 28.6, 30.4, 32, 33.2, 34.7, 35.8, 37.4],
    windows: holes(
      [7.33, 8.7],
      [
        [30.6, 31.7],
        [33.4, 34.4],
        [36, 37.1],
      ]
    ),
  });

  // Its far side, to the trees.
  const east = new Elevation(b, place(55.62, EAST), place(55.62, -30));

  brick(east, [0.1, 24.2], [], 5.25);
  timbered(east, {
    wall: [0.1, 24.2],
    y: [5.3, 8.75],
    rail: 6.3,
    posts: [
      0.2, 1.4, 2.7, 4, 5.3, 6.9, 8.5, 9.9, 11.2, 12.4, 13.6, 14.4, 15.5, 17.15,
      18.5, 19.6, 21.4, 22.6, 24.1,
    ],
    windows: holes(
      [6.7, 8.6],
      [
        [1.6, 2.5],
        [4.2, 5.1],
        [7.3, 8.1],
        [11.4, 12.2],
        [14.6, 15.3],
        [17.4, 18.3],
        [18.6, 19.4],
        [21.6, 22.4],
      ]
    ),
  });
  gable(east, { u: [0.1, 6.9], foot: 8.75, at: [3.4, 10.85] });

  const north = new Elevation(b, place(NORTH, 1.02), place(-50, 1.02));

  brick(
    north,
    [0, 6.85],
    holes(
      [2.1, 4.8],
      [
        [3, 4.1],
        [4.2, 5.3],
      ]
    ),
    5.4
  );
  timbered(north, {
    wall: [0, 6.85],
    y: [5.5, 9],
    rail: 6.4,
    posts: [0.2, 1.7, 3.1, 4.25, 5.3, 6.7],
    windows: holes(
      [6.55, 8.55],
      [
        [3, 4.1],
        [4.2, 5.3],
      ]
    ),
  });
}

/** The balcony along the lawn: a white balustrade, its posts, and lamps. */
function balcony(b: ModelBuilder, v: number, wall: Span, posts: number[]) {
  const e = new Elevation(b, place(NORTH, v), place(-50, v));
  const [l, r] = wall;
  b.use(WHITE);
  e.block(wall, [4.95, 5.62], 0.1, 0);
  e.block(wall, [6.66, 6.86], 0.1, -0.35);
  b.use(SHADE);
  plate(e, wall, [5.62, 6.66], 0.03);
  b.use(WHITE);
  e.row(wall, [5.62, 6.66], 0.06, 0.26, 0.13);

  const n = Math.round((r - l) / 1.82);

  for (let i = 0; i <= n; i++) {
    const u = l + 0.1 + ((r - l - 0.2) * i) / n;
    e.block([u - 0.09, u + 0.09], [5.6, 6.7], 0.09, 0, "upright");
  }

  for (const u of posts) {
    e.block([u - 0.14, u + 0.14], [-0.5, 4.95], 0.08, -0.2, "upright");
    e.block([u - 0.22, u + 0.22], [4.6, 4.95], 0.16, -0.28);
    e.block([u - 0.2, u + 0.2], [-0.5, 0.9], 0.14, -0.26);
  }
}

/** The lawn's front: three big gables with the balcony between them. */
function lawnFront(b: ModelBuilder) {
  const back = new Elevation(b, place(NORTH, -14), place(-50, -14));

  // Behind the balcony, east and west of the middle.
  brick(
    back,
    [25.2, 43.05],
    holes(
      [1.3, 3.5],
      [
        [34, 35.1],
        [37.9, 39.1],
        [41.2, 42.4],
      ]
    ),
    4.95
  );
  brick(
    back,
    [52.3, 70.1],
    holes(
      [1.3, 3.5],
      [
        [53.4, 54.1],
        [60.4, 61.2],
        [61.35, 62.2],
        [65.1, 66.3],
      ]
    ),
    4.95
  );
  timbered(back, {
    wall: [25.2, 43.05],
    y: [6.2, 9.4],
    rail: 6.55,
    posts: [
      26.3, 27.8, 28.65, 29.9, 31.6, 32.8, 35.2, 36.3, 37.7, 39.1, 40, 41.05,
      42.35,
    ],
    windows: holes(
      [6.85, 9.05],
      [
        [28.8, 29.6],
        [33, 34],
        [34.15, 35.05],
        [37.9, 39],
        [41.2, 42.2],
      ]
    ),
  });
  timbered(back, {
    wall: [52.3, 70.1],
    y: [6.2, 9.4],
    rail: 6.55,
    posts: [
      52.6, 54, 55.4, 56.8, 58.2, 59.6, 60.8, 62, 63.4, 64.8, 66.1, 67.4, 68.7,
    ],
  });

  for (const wall of [
    [25.2, 31.1],
    [36.9, 43.05],
    [52.3, 58.3],
    [64.1, 70.1],
  ] satisfies Span[])
    eaves(back, wall, 9.4);

  gable(back, { u: [31.15, 36.85], foot: 9.35, at: [34, 11.2] });
  gable(back, { u: [58.35, 64.05], foot: 9.35, at: [61.2, 11.2] });
  // The west one's roof, back to the main one's.
  b.use(TILE);

  for (const s of [-1, 1])
    back.face(
      [
        [61.2 + s * 2.95, 9.3, 0],
        [61.2, 11.25, 0],
        [61.2, 11.25, -2.9],
      ],
      [s, 1, 0]
    );

  // The middle gable, with its tall stair window.
  const middle = new Elevation(b, place(NORTH, -17.22), place(-50, -17.22));

  brick(
    middle,
    [43.05, 52.3],
    holes(
      [2.3, 3.9],
      [
        [44.4, 45.1],
        [46.2, 49.12],
        [50.1, 50.9],
      ]
    )
  );
  timbered(middle, {
    wall: [43.05, 52.3],
    y: [5.6, 9.75],
    rail: 7.15,
    posts: [43.15, 44.65, 45.85, 47.6, 49.35, 50.35, 51.5, 52.2],
    windows: holes(
      [5.8, 9.5],
      [
        [46.2, 47.3],
        [47.9, 49.1],
      ]
    ),
  });
  gable(middle, {
    u: [43.05, 52.3],
    foot: 9.75,
    at: [47.7, 13.6],
    posts: [44.65, 45.85, 47.7, 49.35, 50.35, 51.5],
    tie: 11.35,
    over: PLASTER,
    out: 0.7,
  });

  // The east gable, over a bay, and the wall that steps back beside it.
  const east = new Elevation(b, place(NORTH, -18.32), place(-50, -18.32));

  brick(east, [16.55, 25.2]);
  bay(
    east,
    20.88,
    [2.85, 1.3, 1.4],
    holes(
      [1.8, 4.7],
      [
        [19.7, 20.8],
        [20.95, 22],
      ]
    )
  );
  timbered(east, {
    wall: [16.55, 25.2],
    y: [5.7, 9.75],
    posts: [16.7, 18.55, 19.95, 21.35, 22.75, 25.05],
    windows: holes([7.3, 9.4], [[18.8, 22.6]]),
  });
  gable(east, {
    u: [16.2, 25.55],
    foot: 9.75,
    at: [20.88, 12.55],
    posts: [18.55, 19.95, 21.35, 22.75],
    tie: 10.7,
  });

  const ring = (out: number, y: number) =>
    [
      [-2.85 - out, 0],
      [-1.25 - out * 0.7, 1.4 + out],
      [1.25 + out * 0.7, 1.4 + out],
      [2.85 + out, 0],
    ].map(([u, v]) => east.at([20.88 + u, y, v]));

  b.use(TIMBER).loft([ring(0.12, 5.15), ring(0.2, 5.7)]);
  b.use(BOARDS).loft([ring(0.42, 5.7), ring(0.42, 5.9), ring(0, 6.25)]);

  timbered(back, {
    wall: [7.4, 16.25],
    y: [6, 9.5],
    rail: 6.85,
    posts: [7.5, 8.85, 10, 11.1, 12.4, 14.25, 15.4],
    windows: holes(
      [7.05, 9.15],
      [
        [9, 9.9],
        [10.1, 11],
        [13.3, 14.2],
        [14.4, 15.3],
      ]
    ),
  });

  // The west gable, plain brick below.
  const west = new Elevation(b, place(NORTH, -23.02), place(-50, -23.02));

  brick(
    west,
    [70.05, 79.5],
    holes(
      [2.2, 5.1],
      [
        [72.1, 73.3],
        [75.8, 76.9],
      ]
    ),
    5.35
  );
  timbered(west, {
    wall: [70.05, 79.5],
    y: [5.45, 9.4],
    rail: 7.08,
    posts: [70.2, 71.85, 73.4, 74.55, 75.6, 77.1, 79.35],
    windows: holes(
      [7.3, 9.2],
      [
        [72.1, 73.2],
        [75.8, 76.9],
      ]
    ),
  });
  gable(west, {
    u: [69.85, 79.7],
    foot: 9.4,
    at: [74.78, 12.55],
    posts: [71.85, 73.4, 74.7, 76, 77.4],
    tie: 10.9,
  });

  // The gables' own sides, over the balcony and beyond it.
  for (const [u, wall, posts] of [
    [30.28, [4.7, 9], [4.9, 6.3, 7.7]],
    [3.17, [5.8, 9], [6, 7.4]],
    [-25.02, [3.2, 11.1], [3.4, 5.1, 6.6, 8, 9.5, 10.9]],
    [-24.02, [0, 3.2], [0.15, 1.5]],
  ] satisfies [number, Span, number[]][]) {
    const side = new Elevation(b, place(u, WEST), place(u, 30));
    timbered(side, {
      wall,
      y: [5.45, u < -25 ? 8.85 : 9.4],
      rail: 7.1,
      posts,
    });
    brick(
      side,
      wall,
      u < -25
        ? holes(
            [3.33, 5.33],
            [
              [5.5, 6.5],
              [6.75, 7.6],
            ]
          )
        : [],
      5.35
    );
  }

  for (const [u, wall, posts] of [
    [12.43, [39.2, 42.45], [40.8, 42.3]],
    [-14.55, [39.2, 48.25], [40.6, 42, 43.5, 45, 46.6, 48.1]],
  ] satisfies [number, Span, number[]][]) {
    const side = new Elevation(b, place(u, EAST), place(u, -30));
    timbered(side, { wall, y: [5.45, 9.4], rail: 7.1, posts });
    brick(side, wall, [], 5.35);
  }

  balcony(b, -16.72, [25.25, 43.05], [25.5, 28.5, 32.4, 36.05, 39.7, 42.8]);
  balcony(b, -16.58, [52.35, 70], [52.6, 55.4, 59.3, 62.95, 66.6, 69.75]);
}

/** The east end, over the glasshouse and the drive round it. */
function eastEnd(b: ModelBuilder) {
  const near = new Elevation(b, place(48.62, EAST), place(48.62, -30));

  brick(
    near,
    [24.2, 31.45],
    holes(
      [2.35, 5.15],
      [
        [25, 26.1],
        [26.4, 27.7],
        [30, 31.2],
      ]
    ),
    5.2
  );
  timbered(near, {
    wall: [24.2, 31.45],
    y: [5.3, 9.35],
    rail: 6.85,
    posts: [24.35, 26.3, 27.85, 28.8, 29.85, 31.3],
    windows: holes(
      [7.25, 8.55],
      [
        [26.5, 27.7],
        [30, 31.1],
      ]
    ),
  });

  const far = new Elevation(b, place(48.12, EAST), place(48.12, -30));

  brick(
    far,
    [31.5, 39.2],
    holes(
      [2.35, 5.15],
      [
        [31.7, 32.9],
        [35, 36.3],
        [36.5, 37.8],
      ]
    ),
    5.2
  );
  timbered(far, {
    wall: [31.5, 39.2],
    y: [5.3, 9.5],
    rail: 6.85,
    posts: [31.6, 32.95, 34.95, 36.4, 37.9, 39.05],
    windows: holes(
      [7.25, 8.55],
      [
        [31.7, 32.8],
        [35.1, 36.2],
      ]
    ),
  });
}

/** The west end's gable, and the band round the lower rooms past it. */
function service(b: ModelBuilder) {
  const end = new Elevation(b, place(-26.42, WEST), place(-26.42, 30));

  timbered(end, {
    wall: [18, 25.4],
    y: [6.95, 9.5],
    rail: 7.05,
    posts: [18.2, 19.4, 20.6, 21.7, 22.8, 24, 25.2],
  });
  gable(end, {
    u: [18, 25.4],
    foot: 9.5,
    at: [21.7, 12.1],
    posts: [19.4, 20.6, 21.7, 22.8, 24],
    tie: 10.9,
  });

  const strip = (
    e: Elevation,
    wall: Span,
    windows: Opening[],
    below: readonly Opening[] = []
  ) => {
    brick(e, wall, below, 5.5);
    b.use(PLASTER);
    clad(e, wall, [5.55, 6.9], windows);
    b.use(TIMBER);
    plate(e, wall, [5.47, 5.62], 0.05);
    eaves(e, wall, 6.9, 0.3);
  };

  const inner = new Elevation(b, place(NORTH, -11.85), place(-50, -11.85));

  strip(
    inner,
    [79.5, 91.7],
    holes(
      [5.9, 6.8],
      [
        [83, 83.8],
        [85.95, 86.85],
        [89.5, 90.4],
      ]
    ),
    holes(
      [2.2, 3.8],
      [
        [82.8, 83.8],
        [85.9, 87],
        [88.2, 89.3],
        [90.7, 91.65],
      ]
    )
  );

  const outer = new Elevation(b, place(NORTH, -14.92), place(-50, -14.92));
  strip(
    outer,
    [91.75, 98],
    holes([5.9, 6.8], [[94.2, 95.1]]),
    holes(
      [2.2, 3.8],
      [
        [93.7, 94.65],
        [94.8, 95.8],
      ]
    )
  );

  for (const [v, wall, windows] of [
    [-2.58, [5.3, 10.15], holes([5.58, 6.68], [[9.2, 9.9]])],
    [3.38, [17.8, 21.9], []],
    [
      9.08,
      [10, 17.2],
      holes(
        [5.58, 6.68],
        [
          [12.3, 13.1],
          [15.1, 16.3],
        ]
      ),
    ],
  ] satisfies [number, Span, Opening[]][])
    strip(new Elevation(b, place(SOUTH, v), place(60, v)), wall, windows);

  strip(
    new Elevation(b, place(-42.52, WEST), place(-42.52, 30)),
    [8.1, 16.2],
    []
  );
}

/** The tower over the front door, its iron rail and the flagpole. */
function tower(b: ModelBuilder, glass: PaneBuilder) {
  const [w, e, n, s] = [5.68, 9.74, -8.9, -3.8];
  const y: Span = [13.6, 18.55];
  const row: Span = [16.9, 18];

  for (const [from, to, windows, drawn] of [
    [
      [e, n],
      [w, n],
      [
        [1.07, 1.97],
        [2.12, 3.07],
      ],
      false,
    ],
    [
      [w, s],
      [e, s],
      [
        [1.05, 1.95],
        [2.1, 3],
      ],
      true,
    ],
    [
      [e, s],
      [e, n],
      [
        [1.67, 2.42],
        [2.77, 3.57],
      ],
      false,
    ],
    [
      [w, n],
      [w, s],
      [
        [1.4, 2.25],
        [2.5, 3.3],
      ],
      false,
    ],
  ] satisfies [Place, Place, Span[], boolean][]) {
    const face = new Elevation(b, place(...from), place(...to));
    const wide = Math.hypot(to[0] - from[0], to[1] - from[1]);

    // The council's photos have the windows on all but the drive's side.
    const openings = holes(drawn ? row : [16.6, 18.4], windows);
    const [first, second] = windows;
    b.use(PLASTER);
    face.skin([0, wide], y, 0.03, openings, -0.1);

    if (drawn)
      for (const opening of openings) {
        b.use(WHITE);
        face.surround(opening, 0.07, 0.12);
        face.glaze(glass, opening, { v: 0.09, across: 2, rise: 0.55 });
      }

    b.use(TIMBER);

    for (const u of [
      0.1,
      first[0] - 0.2,
      (first[1] + second[0]) / 2,
      second[1] + 0.2,
      wide - 0.1,
    ])
      post(face, u, y, 0.15);
    plate(face, [0, wide], [16.35, 16.6], 0.06);
    face.block([-0.35, wide + 0.35], [18.42, 18.72], 0.4);

    // A little gable in the foot of the roof.
    const middle = wide / 2;
    const foot = 18.72;
    b.use(BOARDS);
    face.face(
      [
        [middle - 1.35, foot, 0.36],
        [middle + 1.35, foot, 0.36],
        [middle, foot + 1.15, 0.36],
      ],
      [0, 0, 1]
    );
    b.use(TIMBER);
    face.band(
      [
        [middle - 1.6, foot - 0.12],
        [middle, foot + 1.2],
        [middle + 1.6, foot - 0.12],
      ],
      0.13,
      0.5,
      0.34
    );
    b.use(TILE);

    for (const side of [-1, 1])
      face.face(
        [
          [middle + side * 1.6, foot, 0.48],
          [middle, foot + 1.33, 0.48],
          [middle, foot + 1.33, -0.3],
          [middle + side * 1.6, foot, 0.1],
        ],
        [side, 1, 0]
      );
  }

  const at = (u: number, v: number, high: number): Vec => {
    const [x, z] = place(u, v);

    return [x, high, z];
  };

  // An iron rail round its flat top, wider than the top is.
  const corners: Span[] = [
    [6.6, -7.6],
    [9.1, -7.6],
    [9.1, -5.15],
    [6.6, -5.15],
  ];

  b.use(IRON);
  b.sides = 3;

  corners.forEach(([u, v], i) => {
    const [p, q] = corners[(i + 1) % 4];
    b.cylinder(at(u, v, 22.4), at(u, v, 23.75), 0.05);

    for (const high of [22.65, 23.1, 23.6])
      b.cylinder(at(u, v, high), at(p, q, high), 0.035);

    for (const k of [1 / 3, 2 / 3]) {
      const [m, o] = [u + (p - u) * k, v + (q - v) * k];
      b.cylinder(at(m, o, 22.65), at(m, o, 23.6), 0.03);
    }
  });

  b.sides = 6;
  b.use(WHITE);
  b.cylinder(at(7.85, -6.4, 22.4), at(7.85, -6.4, 27), 0.1);
  b.cylinder(at(7.85, -6.4, 27), at(7.85, -6.4, 30), 0.065);
  b.cylinder(at(7.85, -6.4, 30), at(7.85, -6.4, 30.15), 0.14);
  b.sides = 8;
}

/** The white walls along the lawn's edge, and the steps down between them. */
function terrace(b: ModelBuilder) {
  const e = new Elevation(b, place(NORTH, -29.9), place(-50, -29.9));

  const wall = (u: Span, v: number, top: number) => {
    b.use(PLASTER);
    e.block(u, [-2.4, top], v + 0.15, v - 0.15);
    b.use(WHITE);
    e.block([u[0] - 0.1, u[1] + 0.1], [top, top + 0.12], v + 0.25, v - 0.25);
    const n = Math.max(1, Math.round((u[1] - u[0]) / 3.9));

    for (let i = 0; i <= n; i++) {
      const p = u[0] + ((u[1] - u[0]) * i) / n;
      e.block([p - 0.25, p + 0.25], [-2.4, top + 0.3], v + 0.27, v - 0.27);
    }
  };

  for (const u of [
    [10.9, 25.8],
    [29.2, 44.55],
    [51.4, 67.7],
  ] satisfies Span[])
    wall(u, 0, 0.1);

  for (const u of [
    [25, 33.4],
    [63, 70.3],
  ] satisfies Span[])
    wall(u, 2.1, -0.4);

  b.use(STONE);

  for (let i = 0; i < 6; i++)
    e.block(
      [44.8, 51.1],
      [-2.4, -0.75 - i * 0.16],
      0.4 + i * 0.34,
      i ? i * 0.34 : -1.2
    );
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();

  driveFront(b);
  porches(b, glass);
  eastWing(b);
  lawnFront(b);
  eastEnd(b);
  service(b);
  tower(b, glass);
  terrace(b);

  for (const [l, r, near, far, top, tall] of [
    [3.4, 4.45, -2.53, -0.35, 15.8, 4],
    [14.45, 15.5, -2.55, -0.35, 15.8, 4],
    [-10.5, -9.45, -2.43, -0.89, 15.92, 4],
    [34.46, 35.51, -4.35, -2.7, 14.83, 3],
    [29.65, 30.66, -13.44, -11.22, 15.56, 5],
    [17.74, 18.73, -12.07, -9.99, 15.72, 5],
    [-8.48, -7.42, -12.08, -9.94, 15.8, 5],
    [-23.87, -22.78, -10.41, -8.64, 13.2, 3],
    [-20.15, -18, -18.74, -17.72, 14.04, 3],
    [-26.12, -24.97, -2.41, -0.7, 13.2, 2],
    [42.49, 43.73, -15.1, -13.5, 12.52, 6],
    [46.85, 47.9, -4.5, -3.4, 12.64, 3],
    [49.38, 50.38, 6.59, 8.81, 12.64, 2.5],
    [49.38, 50.38, 15.31, 17.53, 12.65, 2.5],
    [34.25, 35.32, 18.94, 20.05, 10.24, 2],
    [-35.02, -33.64, -6.96, -5.95, 10.76, 2],
    [-35.14, -34.11, 1.46, 2.48, 10.72, 2],
    [-37.2, -36.2, -11.88, -10.98, 10.8, 2],
  ])
    chimney(b, [l, r], [near, far], top, tall);

  return { solid: b.build(), glass: glass.build() };
}

/** The drive's porch, which the council's model has as a solid block. */
const porch = (
  [
    [3.2, 2.65],
    [12.75, 2.65],
    [12.75, 11.75],
    [3.2, 11.75],
  ] satisfies Place[]
).map(([u, v]) => place(u, v));

export const governmentHouse: Civic = {
  id: "governmentHouse",
  name: "Government House",
  osm: 26640887,
  site: [1749093.7, 5425708.6, 39.3],
  gone: [{ outline: porch, high: 6.6 }],
  create,
};
