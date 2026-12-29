import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, type Opening, type Span } from "./elevation";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// Antrim House in Boulcott Street, Robert Hannah's of 1905: an Italianate house
// in timber, with verandahs on paired columns, a porch two storeys high, and a
// tower over that with a curved slate roof.
//
// Its plan, heights and roofs are the council's model's. The front is from
// photos on Wikimedia Commons: beedee eye's of 2005, Lanma726's of 2008,
// Kristina Hoeppner's of 2011, and S. C. Smith's of 1906, which has the side
// verandah too. Where the columns stand is from the council's photos of 2025.
//
// The verandahs and the porch are solid in the council's model, so they're
// taken out for ones that can be seen through. The windows deep under the side
// verandah, and the curve of the steps, are guessed.

const TURN = (-66.06 * Math.PI) / 180;

const place = (u: number, v: number): Place => [
  u * Math.cos(TURN) - v * Math.sin(TURN),
  u * Math.sin(TURN) + v * Math.cos(TURN),
];

/** Where the council's photo of the front starts: what's along it is off that. */
const LEFT = -12.7;

// Where the front walls are: the house's, and the tower's over the porch.
const FRONT = 11.24;
const TOWER = 11.52;

// Along the front: the middle of the porch, and of the bays either side.
const MIDDLE = 11.52;
const BAYS = [6.5, 16.5];

// Heights, floor by floor.
const GROUND = 1.1;
const BALCONY = 5.6;
const DECK = 8.7;
const EAVES = 9.36;
const TOP = 13;

// Greys.
const BOARDS = 0x8e8e8e;
const LAP = 0x7a7a7a;
const TRIM = 0x747474;
const CREAM = 0xb0b0b0;
const SHADE = 0x686868;
const PLINTH = 0x565656;
const FLOOR = 0x8a8a8a;
const SLATE = 0x505050;
const LEAD = 0x9c9c9c;
const DOOR = 0x3c3c3c;
const STONE = 0xbcbcbc;
const STEP = 0x6c6c6c;

/** How far the boards stand off the council's walls: room for the glass. */
const FACE = 0.12;

/** By the lamp over the front door. */
const NEAR = 0x1c1c1c;

function slab(b: ModelBuilder, [l, r]: Span, [n, s]: Span, [low, high]: Span) {
  const ring = (y: number) =>
    (
      [
        [l, n],
        [r, n],
        [r, s],
        [l, s],
      ] satisfies Place[]
    ).map(([u, v]): Vec => {
      const [x, z] = place(u, v);

      return [x, y, z];
    });

  b.loft([ring(low), ring(high)]);
}

/** A flat piece on a wall. */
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

/** A weatherboarded wall round its openings, with a few of the laps drawn. */
function boarded(
  e: Elevation,
  wall: Span,
  [low, high]: Span,
  openings: Opening[],
  glow = 0,
  every = 0.7
) {
  const { b } = e;
  b.use(BOARDS, glow);
  e.skin(wall, [low, high], FACE, openings, 0.02);
  b.use(LAP, glow);

  for (let y = low + every; y < high - 0.1; y += every) {
    let from = wall[0];

    for (const { u, y: up } of openings) {
      if (y < up[0] - 0.1 || y > up[1] + 0.1) continue;
      plate(e, [from, u[0] - 0.1], [y, y + 0.05], FACE + 0.006);
      from = u[1] + 0.1;
    }

    plate(e, [from, wall[1]], [y, y + 0.05], FACE + 0.006);
  }
}

/** Blocks up a corner, long and short, to the right of `u` or left of it. */
function quoins(
  e: Elevation,
  u: number,
  [low, high]: Span,
  way: 1 | -1,
  wall = FACE
) {
  e.b.use(TRIM);
  const n = Math.round((high - low) / 0.34);
  const every = (high - low) / n;

  for (let i = 0; i < n; i++) {
    const far = u + way * (i % 2 ? 0.34 : 0.5);
    const y = low + i * every;

    plate(
      e,
      [Math.min(u, far), Math.max(u, far)],
      [y + 0.03, y + every - 0.03],
      wall + 0.04
    );
  }
}

/** An arched window in a moulded frame, with a key block over it. */
function arched(e: Elevation, glass: PaneBuilder, hole: Opening, lit = 0.6) {
  const { b } = e;
  const [l, r] = hole.u;
  const middle = (l + r) / 2;
  b.use(TRIM);
  e.surround(hole, 0.13, FACE + 0.09, FACE);
  b.use(CREAM);
  e.block(
    [middle - 0.09, middle + 0.09],
    [hole.y[1] - 0.02, hole.y[1] + 0.24],
    FACE + 0.13,
    FACE,
    "hung"
  );
  e.glaze(glass, hole, {
    v: 0.075,
    across: 1,
    rise: (hole.y[1] - hole.y[0]) / 2,
    lit,
  });
}

/** One round column, on a block and under one. */
function column(b: ModelBuilder, u: number, v: number, [foot, top]: Span) {
  const round = (y: number, radius: number) =>
    Array.from({ length: 8 }, (_, i): Vec => {
      const angle = ((i + 0.5) / 8) * Math.PI * 2;

      const [x, z] = place(
        u + Math.cos(angle) * radius,
        v + Math.sin(angle) * radius
      );

      return [x, y, z];
    });

  b.use(CREAM, foot > 5 ? 0 : 0x080808);
  slab(b, [u - 0.24, u + 0.24], [v - 0.24, v + 0.24], [foot, foot + 0.2]);
  slab(b, [u - 0.23, u + 0.23], [v - 0.23, v + 0.23], [top - 0.12, top]);
  b.loft([round(foot + 0.2, 0.18), round(top - 0.12, 0.14)], { caps: false });
}

/** A run of turned balusters between two rails, seen from outside. */
function balustrade(b: ModelBuilder, from: Place, to: Place, foot: number) {
  const e = new Elevation(b, place(...from), place(...to));
  const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
  b.use(CREAM);
  e.block([0, long], [foot + 0.1, foot + 0.18], 0.07, -0.07);
  e.block([0, long], [foot + 0.82, foot + 0.92], 0.09, -0.09);
  e.row([0.06, long - 0.06], [foot + 0.18, foot + 0.82], 0.02, 0.29, 0.13);
}

/** A post in a balustrade, with a spike on it. */
function newel(b: ModelBuilder, u: number, v: number, foot: number) {
  b.use(CREAM);
  slab(b, [u - 0.12, u + 0.12], [v - 0.12, v + 0.12], [foot, foot + 1.08]);
  const [x, z] = place(u, v);

  const corners = [-1, 1].flatMap((s) =>
    [s, -s].map((t): Vec => {
      const [p, q] = place(u + s * 0.13, v + t * 0.13);

      return [p, foot + 1.08, q];
    })
  );

  corners.forEach((corner, i) =>
    b.triangle([x, foot + 1, z], corner, corners[(i + 1) % 4], [
      x,
      foot + 1.55,
      z,
    ])
  );
}

/** A flat roof on columns: a frieze, a cornice over it, and a floor. */
function storey(b: ModelBuilder, u: Span, v: Span, low: number, high: number) {
  const wide = (out: number): [Span, Span] => [
    [u[0] - out, u[1] + out],
    [v[0], v[1] + out],
  ];

  b.use(CREAM, low < 5 ? 0x080808 : 0);
  slab(b, ...wide(0), [low, high - 0.26]);
  slab(b, ...wide(0.1), [high - 0.26, high - 0.14]);
  slab(b, ...wide(0.26), [high - 0.14, high - 0.02]);
  b.use(FLOOR);
  new Elevation(b, place(0, 0), place(1, 0)).face(
    [
      [u[0], high, v[0]],
      [u[1], high, v[0]],
      [u[1], high, v[1]],
      [u[0], high, v[1]],
    ],
    [0, 1, 0]
  );
}

/** The verandahs and the porch, from their floors to the tower's balcony. */
function verandahs(b: ModelBuilder) {
  const front: [Span, Span] = [
    [-12.55, 10.05],
    [11.2, 13.55],
  ];

  const porch: [Span, Span] = [
    [-4.18, 1.82],
    [13.4, 14.1],
  ];

  const side: [Span, Span] = [
    [7.4, 10.05],
    [0.8, 11.3],
  ];

  const west: [Span, Span] = [
    [-12.55, -10.1],
    [7.8, 11.3],
  ];

  for (const [u, v] of [front, porch, side, west]) {
    b.use(PLINTH);
    slab(b, u, v, [-3, GROUND - 0.08]);
    b.use(FLOOR);
    slab(
      b,
      [u[0] - 0.05, u[1] + 0.05],
      [v[0], v[1] + 0.05],
      [GROUND - 0.08, GROUND]
    );
    storey(b, u, v, 4.95, BALCONY);
  }

  storey(b, [-4.18, 1.82], [11.5, 14.1], 8.28, DECK);

  const line = 13.3;
  const lower: Span = [GROUND, 4.95];
  const upper: Span = [BALCONY, 8.28];

  // Pairs of columns along the front, and round both corners.
  for (const at of [0.42, 1.2, 5.1, 5.88, 17.15, 17.95, 21.85, 22.5])
    column(b, LEFT + at, line, lower);

  for (const at of [8.82, 9.65, 13.4, 14.22]) {
    column(b, LEFT + at, 13.85, lower);
    column(b, LEFT + at, 13.85, upper);
  }

  for (const at of [8.82, 14.22]) {
    column(b, LEFT + at, 13.05, lower);
    column(b, LEFT + at, 13.05, upper);
  }

  for (const v of [12.45, 8.65, 5.35, 2.05, 1.25]) column(b, 9.8, v, lower);

  for (const v of [12.45, 8.1]) column(b, -12.3, v, lower);

  // Balustrades: under the columns, but for the way in, then round each floor.
  const [w, e] = [-4.05, 1.7];

  for (const [from, to] of [
    [
      [-12.3, line],
      [w - 0.1, line],
    ],
    [
      [e + 0.1, line],
      [9.8, line],
    ],
    [
      [9.8, line],
      [9.8, 0.9],
    ],
    [
      [-12.3, 7.9],
      [-12.3, line],
    ],
  ] satisfies [Place, Place][]) {
    balustrade(b, from, to, GROUND);
    balustrade(b, from, to, BALCONY);
  }

  // Short lengths either side of the way in, then right across above it.
  for (const u of [w + 0.05, 0.75])
    balustrade(b, [u, 13.85], [u + 0.85, 13.85], GROUND);

  for (const foot of [BALCONY, DECK]) {
    balustrade(b, [w, 13.85], [e, 13.85], foot);
    balustrade(b, [e, 13.85], [e, 11.6], foot);
    balustrade(b, [w, 11.6], [w, 13.85], foot);
  }

  for (const [u, v] of [
    [-12.3, line],
    [-11.5, line],
    [-7.6, line],
    [-6.8, line],
    [4.45, line],
    [5.25, line],
    [9.05, line],
    [9.8, line],
    [9.8, 12.45],
    [9.8, 8.65],
    [9.8, 5.35],
    [9.8, 1],
    [-12.3, 12.45],
  ])
    newel(b, u, v, BALCONY);

  b.use(CREAM);

  for (const u of [w, w + 0.8, e - 0.8, e])
    slab(b, [u - 0.13, u + 0.13], [13.72, 13.98], [DECK, DECK + 1.08]);
}

/** Under the verandahs: bays of three arched windows, and the front door. */
function groundFloor(b: ModelBuilder, glass: PaneBuilder) {
  const e = new Elevation(b, place(LEFT, FRONT), place(12, FRONT));

  const way: Opening = { u: [10, 13.04], y: [GROUND, 4.5], rise: 0.45 };
  boarded(e, [2.6, 20.15], [GROUND, 5], [way], 0x0c0c0c);
  quoins(e, 2.6, [GROUND, 4.9], 1);
  quoins(e, 20.15, [GROUND, 4.9], -1);
  quoins(e, 10 - 0.55, [GROUND, 4.4], 1);
  quoins(e, 13.04 + 0.55, [GROUND, 4.4], -1);

  // The door, dark and panelled, with glass round it.
  b.use(CREAM, NEAR);
  e.surround(way, 0.14, FACE + 0.09, FACE);
  e.block([10.72, 10.84], [GROUND, 4.4], FACE, 0.02);
  e.block([12.2, 12.32], [GROUND, 4.4], FACE, 0.02);
  e.block([10, 13.04], [3.45, 3.6], FACE + 0.01, 0.02);
  e.glaze(glass, way, { v: 0.06, across: 4, rise: 2.4, lit: 1, glow: 0x90 });
  b.use(DOOR, 0x101010);
  e.block([10.84, 12.2], [GROUND, 3.45], 0.09, 0.02);
  b.use(PLINTH, 0x101010);

  for (const u of [10.95, 11.58])
    for (const y of [1.3, 2.35]) plate(e, [u, u + 0.5], [y, y + 0.85], 0.1);

  for (const middle of BAYS) {
    // The bay stands forward, with slanting ends.
    const [l, r] = [middle - 1.95, middle + 1.95];
    const out = 0.5;
    const bay = new Elevation(b, e.place(l, out), e.place(r, out));

    const windows: Opening[] = [
      { u: [0.25, 0.97], y: [1.85, 4.45], rise: 0.2 },
      { u: [1.35, 2.55], y: [1.85, 4.45], rise: 0.28 },
      { u: [2.93, 3.65], y: [1.85, 4.45], rise: 0.2 },
    ];

    b.use(BOARDS, 0x0c0c0c);
    bay.skin([0, 3.9], [GROUND, 4.95], FACE, windows, 0.02);

    for (const s of [-1, 1]) {
      const near = middle + s * 1.95;
      const far = middle + s * 2.4;
      e.face(
        [
          [near, GROUND, out + FACE],
          [far, GROUND, FACE],
          [far, 4.95, FACE],
          [near, 4.95, out + FACE],
        ],
        [s, 0, 1]
      );
    }

    for (const window of windows) arched(bay, glass, window);
    b.use(TRIM);

    for (const u of [0.08, 1.16, 2.74, 3.82])
      bay.block([u - 0.08, u + 0.08], [GROUND, 4.7], FACE + 0.08);
    bay.block([0, 3.9], [4.68, 4.8], FACE + 0.12);
    bay.block([0, 3.9], [1.62, 1.74], FACE + 0.1);
  }

  // Round the corner, two tall windows under the side verandah.
  const side = new Elevation(b, place(7.48, 13.59), place(7.48, 0));

  const windows: Opening[] = [5, 9].map((u) => ({
    u: [u, u + 1.1],
    y: [1.7, 4.3],
    rise: 0.25,
  }));

  boarded(side, [2.37, 12.84], [GROUND, 5], windows, 0x080808);
  quoins(side, 2.37, [GROUND, 4.9], 1);

  for (const window of windows) arched(side, glass, window);

  const end = new Elevation(b, place(7.45, 0.78), place(10.1, 0.78));
  boarded(end, [0, 1.3], [GROUND, 5], []);

  const west = new Elevation(b, place(-10.12, 7.7), place(-10.12, 12));
  boarded(west, [0, 3.54], [GROUND, 5], []);
  quoins(west, 3.54, [GROUND, 4.9], -1);

  // The lamp in the porch.
  b.use(0x808080, 0xffffff);
  slab(b, [-1.3, -1.06], [12.8, 13.04], [4.62, 4.84]);
}

/** Pairs of brackets under the eaves. */
function brackets(e: Elevation, us: readonly number[], y: number, out: number) {
  e.b.use(CREAM);

  for (const u of us)
    e.moulding(
      [u - 0.06, u + 0.06],
      [
        [0, y - 0.42],
        [out * 0.45, y - 0.3],
        [out, y - 0.02],
        [out, y],
        [0, y],
      ]
    );
}

/** The eaves: a frieze, then a deep ledge that the brackets hold up. */
function eaves(e: Elevation, wall: Span, y: number, out: number) {
  const { b } = e;
  b.use(TRIM);
  e.block(wall, [y - 0.5, y - 0.42], FACE + 0.06);
  b.use(CREAM);
  e.moulding(wall, [
    [0, y - 0.04],
    [out, y - 0.04],
    [out + 0.1, y + 0.12],
    [out + 0.1, y + 0.17],
    [0, y + 0.3],
  ]);
}

/** A pediment: a ledge, a shaded triangle, and two sloping ledges. */
function pediment(e: Elevation, [l, r]: Span) {
  const { b } = e;
  const middle = (l + r) / 2;
  b.use(CREAM);
  e.block([l, r], [EAVES - 0.12, EAVES + 0.08], 0.72);
  b.use(SHADE);
  e.face(
    [
      [l + 0.2, EAVES + 0.08, 0.35],
      [r - 0.2, EAVES + 0.08, 0.35],
      [middle, 10.02, 0.35],
    ],
    [0, 0, 1]
  );
  b.use(CREAM);
  e.band(
    [
      [l, EAVES + 0.08],
      [middle, 10],
      [r, EAVES + 0.08],
    ],
    0.16,
    0.78
  );
}

/** The upstairs front: arched pairs under small pediments, and the middle. */
function upperFloor(b: ModelBuilder, glass: PaneBuilder) {
  const e = new Elevation(b, place(LEFT, FRONT), place(12, FRONT));

  for (const middle of BAYS) {
    const windows = [-0.6, 0.6].map((off): Opening => ({
      u: [middle + off - 0.43, middle + off + 0.43],
      y: [6.25, 8.55],
      rise: 0.43,
    }));

    const wall: Span = middle < MIDDLE ? [2.6, 9] : [14.05, 20.15];
    boarded(e, wall, [BALCONY, EAVES], windows);

    for (const window of windows) arched(e, glass, window);
    b.use(CREAM);
    e.block([middle - 1.2, middle + 1.2], [6.05, 6.2], FACE + 0.14);
    b.use(TRIM);

    for (const s of [-1, 1])
      e.block(
        [middle + s * 1.34 - 0.12, middle + s * 1.34 + 0.12],
        [BALCONY, 8.95],
        FACE + 0.07
      );

    const [l, r] = [middle - 1.85, middle + 1.85];

    for (const part of [
      [wall[0] - (middle < MIDDLE ? 0.5 : 0), l],
      [r, wall[1] + (middle > MIDDLE ? 0.5 : 0)],
    ] satisfies Span[])
      eaves(e, part, EAVES, 0.5);

    pediment(e, [l, r]);
    brackets(e, [middle - 1.34, middle + 1.34], EAVES - 0.1, 0.62);
  }

  brackets(e, [3, 4, 9 - 0.3, 14.4, 19, 19.8], EAVES, 0.45);
  quoins(e, 2.6, [BALCONY, 8.8], 1);
  quoins(e, 20.15, [BALCONY, 8.8], -1);
  b.use(BOARDS);

  // Where the front's boards end, at the corners.
  for (const [u, way] of [
    [2.6, -1],
    [20.15, 1],
  ])
    e.face(
      [
        [u, BALCONY, 0],
        [u, BALCONY, FACE],
        [u, EAVES, FACE],
        [u, EAVES, 0],
      ],
      [way, 0, 0]
    );

  // The long sides' eaves, and their corners.
  const side = new Elevation(b, place(7.48, 13.59), place(7.48, -30));
  quoins(side, 2.37, [BALCONY, 8.8], 1, 0);
  eaves(side, [1.9, 9.8], EAVES, 0.42);
  eaves(side, [13.75, 17.9], EAVES, 0.42);
  pediment(side, [9.8, 13.75]);
  brackets(side, [3, 5.2, 8.6, 10.4, 13, 15.8, 17.5], EAVES, 0.4);

  const west = new Elevation(b, place(-10.12, -11.45), place(-10.12, 12));
  eaves(west, [1, 23.1], EAVES, 0.42);
  quoins(west, 22.69, [BALCONY, 8.8], -1, 0);

  // Behind the porch's upper floor: a glazed door between two windows.
  const porch = new Elevation(b, place(LEFT, TOWER), place(12, TOWER));

  const openings: Opening[] = [
    { u: [9.95, 10.6], y: [6.2, 7.85], rise: 0.32 },
    { u: [10.95, 12.09], y: [BALCONY, 7.98], rise: 0.5 },
    { u: [12.44, 13.09], y: [6.2, 7.85], rise: 0.32 },
  ];

  boarded(porch, [8.55, 14.5], [BALCONY, DECK], openings);

  for (const opening of openings) arched(porch, glass, opening, 0.8);
  quoins(porch, 8.95, [BALCONY, 8], 1);
  quoins(porch, 14.1, [BALCONY, 8], -1);
}

/** The tower over the porch, and its curved roof of slate. */
function tower(b: ModelBuilder, glass: PaneBuilder) {
  const [w, e, n, s] = [-3.8, 1.42, 6.4, TOWER];

  for (const [from, to, front] of [
    [[w, s], [e, s], true],
    [[e, s], [e, n], false],
    [[w, n], [w, s], false],
  ] satisfies [Place, Place, boolean][]) {
    const face = new Elevation(b, place(...from), place(...to));
    const wide = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const middle = wide / 2;
    const foot = front ? DECK : 9.9;

    const windows: Opening[] = front
      ? [-0.62, 0.62].map((off) => ({
          u: [middle + off - 0.42, middle + off + 0.42],
          y: [9.75, 11.95],
          rise: 0.42,
        }))
      : [];

    boarded(face, [0, wide], [foot, TOP - 0.1], windows);

    for (const window of windows) arched(face, glass, window, 0.4);
    b.use(TRIM);

    for (const u of [0.2, wide - 0.2])
      face.block([u - 0.17, u + 0.17], [foot, TOP - 0.45], FACE + 0.07);

    if (front)
      face.block([middle - 1.25, middle + 1.25], [9.5, 9.64], FACE + 0.12);
    eaves(face, [-0.55, wide + 0.55], TOP - 0.06, 0.55);
    brackets(face, [0.2, wide * 0.3, wide * 0.7, wide - 0.2], TOP - 0.06, 0.5);
  }

  // The council's roof, a little proud of it, in slate and then lead.
  const ring = ([y, l, r, back, near]: readonly number[]) =>
    (
      [
        [l, back],
        [r, back],
        [r, near],
        [l, near],
      ] satisfies Place[]
    ).map(([u, v]): Vec => {
      const [x, z] = place(u, v);

      return [x, y, z];
    });

  b.use(SLATE).loft(
    [
      [12.98, -4.42, 1.92, 5.8, 12.12],
      [13.28, -3.82, 1.44, 6.36, 11.55],
      [13.78, -3.12, 0.76, 7.04, 10.9],
      [14.65, -2.56, 0.16, 7.6, 10.35],
      [15.55, -2.24, -0.16, 7.72, 10.02],
    ].map(ring)
  );
  b.use(DOOR).loft(
    [
      [15.55, -2.3, -0.1, 7.66, 10.08],
      [15.95, -2.22, -0.18, 7.72, 9.98],
    ].map(ring)
  );
  b.use(LEAD).loft(
    [
      [15.95, -2.38, -0.02, 7.58, 10.14],
      [16.25, -2.34, -0.06, 7.62, 10.1],
      [16.48, -2.1, -0.3, 7.84, 9.88],
      [16.6, -1.6, -0.8, 8.3, 9.4],
    ].map(ring)
  );
}

/** The steps to the lawn, wider as they go down, between curving balustrades. */
function steps(b: ModelBuilder) {
  const count = 13;
  const drop = 0.2;
  const middle = LEFT + MIDDLE;

  /** Half their width and how far out they are, `t` of the way down. */
  const curve = (t: number): Place => [
    1.75 + 1.5 * (1 - Math.cos((t * Math.PI) / 2)),
    14.15 + 3.6 * Math.sin((t * Math.PI) / 2) * 0.55 + 3.6 * t * 0.45,
  ];

  const lawn = new Elevation(b, place(0, 0), place(1, 0));

  for (let i = 1; i <= count; i++) {
    const [, near] = curve((i - 1) / count);
    const [half, far] = curve(i / count);
    const y = GROUND - i * drop;
    b.use(i % 2 ? STEP : FLOOR);
    const [l, r] = [middle - half, middle + half];
    // Only a tread and its front: walls stand on both ends.
    lawn.face(
      [
        [l, y, near],
        [r, y, near],
        [r, y, far],
        [l, y, far],
      ],
      [0, 1, 0]
    );
    plate(lawn, [l, r], [y - 0.5, y], far);
  }

  const n = 5;

  for (const s of [-1, 1]) {
    const line = Array.from({ length: n + 1 }, (_, i) => {
      const t = i / n;
      const [half, v] = curve(t);

      return {
        at: [middle + s * half, v] satisfies Place,
        y: GROUND - t * count * drop,
      };
    });

    for (let i = 1; i <= n; i++) {
      const [p, q] = [line[i - 1], line[i]];

      const [from, to] = s > 0 ? [q, p] : [p, q];
      const e = new Elevation(b, place(...from.at), place(...to.at));

      const long = Math.hypot(to.at[0] - from.at[0], to.at[1] - from.at[1]);

      for (const [low, high, half] of [
        [-0.9, 0.2, 0.15],
        [0.82, 0.96, 0.17],
      ]) {
        const end = (u: number, y: number): Vec[] => [
          e.at([u, y + low, half]),
          e.at([u, y + high, half]),
          e.at([u, y + high, -half]),
          e.at([u, y + low, -half]),
        ];

        b.use(STONE).loft([end(-0.02, from.y), end(long + 0.02, to.y)]);
      }

      // Balusters, thick enough to be seen from both sides.
      for (const k of [0.17, 0.5, 0.83]) {
        const y = from.y + (to.y - from.y) * k;
        e.block(
          [k * long - 0.07, k * long + 0.07],
          [y + 0.2, y + 0.82],
          0.07,
          -0.07,
          "upright"
        );
      }
    }

    // A post with an urn at each end.
    for (const {
      at: [u, v],
      y,
    } of [line[0], line[n]]) {
      b.use(STONE);
      slab(b, [u - 0.27, u + 0.27], [v - 0.27, v + 0.27], [y - 1, y + 1.05]);
      slab(b, [u - 0.33, u + 0.33], [v - 0.33, v + 0.33], [y + 1.05, y + 1.15]);

      const round = ([up, radius]: readonly number[]) =>
        Array.from({ length: 6 }, (_, i): Vec => {
          const angle = (i / 6) * Math.PI * 2;

          const [x, z] = place(
            u + Math.cos(angle) * radius,
            v + Math.sin(angle) * radius
          );

          return [x, y + up, z];
        });

      b.loft(
        [
          [1.15, 0.13],
          [1.27, 0.08],
          [1.52, 0.22],
          [1.78, 0.24],
        ].map(round)
      );
    }
  }
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();

  verandahs(b);
  groundFloor(b, glass);
  upperFloor(b, glass);
  tower(b, glass);
  steps(b);

  return { solid: b.build(), glass: glass.build() };
}

const outline = ([l, r]: Span, [n, s]: Span) =>
  (
    [
      [l, n],
      [r, n],
      [r, s],
      [l, s],
    ] satisfies Place[]
  ).map(([u, v]) => place(u, v));

export const antrimHouse: Civic = {
  id: "antrimHouse",
  name: "Antrim House",
  osm: 1152640610,
  site: [1748534.1, 5427884, 28.6],
  // The front verandah, the side one, and the porch up to the tower's balcony.
  gone: [
    { outline: outline([-13, 10.6], [8, 14.7]), high: 5.4 },
    { outline: outline([5, 10.6], [0.4, 14.7]), high: 5.4 },
    { outline: outline([-4.6, 2.2], [10.6, 14.7]), high: 9.5 },
    // The bays upstairs, which stand in front of the boards drawn there.
    { outline: outline([-7.9, -4.4], [11.25, 11.5]), high: 9.2 },
    { outline: outline([2.05, 5.6], [11.25, 11.4]), high: 9.2 },
  ],
  create,
};
