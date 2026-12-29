import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, type Span } from "./elevation";
import { type Place, sub, unit } from "./plan";
import { board, PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The Reserve Bank, 2 The Terrace. The council's block is a plain tower on a
// plain podium. What gives it away is the white sunshades round every floor,
// with a dark half-round fin in the middle of each bay, and the slanted fins
// of the podium. All off two photos on Wikimedia Commons from 2026
// (RBNZ_Building_Wellington.jpg from the north, RBNZ_building_Wellington.jpg
// from The Terrace); the floors and bays are measured off the council's own
// pictures of the sides, and the lights, the podium's and the tower's, off
// Clilly4's photo of 2013 at night.
//
// Guessed: how far the sunshades stand out (from their shadows), the podium's
// west side, which isn't seen, which of its windows are lit, and the tower's
// lit windows on the two sides that photo doesn't show.

const CONCRETE = 0x868686;
const WHITE = 0xc8c8c8;
const FIN = 0x565656;
const SLATE = 0x828282;
/** The podium is floodlit after dark. */

const FLOOD = 0x1c1c1c;
const RED = 0x5c5c5c;
const DARK = 0x3c3c3c;

const FLOORS = 12;
const PITCH = 3.82;
const HEAD = 53;
const TALL = 2.2;
const BAY = 8.3;

/** The tower's corners, each side left to right as it's seen from outside. */
const TOWER: Place[] = [
  [23.25, -11.1],
  [-19.8, -18.5],
  [-24.6, 8.2],
  [18.5, 15.9],
];

const EAVES: Place[] = [
  [23.9, -11.5],
  [-20.2, -19.2],
  [-25.2, 8.6],
  [19, 16.5],
];

/** The podium from The Terrace round the corner to Bowen Street. */
const TERRACE: [Place, Place] = [
  [22.1, 26.1],
  [28.2, -8.6],
];

const CORNER: Place[] = [
  TERRACE[1],
  [28.3, -10.1],
  [28.2, -11.4],
  [27.7, -12.7],
  [26.9, -14.1],
  [24.9, -15.7],
  [23.2, -16.2],
];

const BOWEN: [Place, Place] = [
  [23.2, -16.2],
  [-29, -25.5],
];

const ROOF = 8.3;
const UPPER: Span = [4.2, 6.85];
const LINTEL = 2.3;

/**
 * An outline of [out, up]s from its foot round to its top, run all the way
 * round a building and mitred at its corners. They're in the order its sides
 * are seen in from outside, left to right.
 */
export function around(
  b: ModelBuilder,
  corners: readonly Place[],
  outline: readonly Span[]
) {
  const n = corners.length;
  const ways = corners.map((p, i) => unit(sub(corners[(i + 1) % n], p)));

  const spot = (i: number, [v, y]: Span): Vec => {
    const [d, e] = [ways[(i + n - 1) % n], ways[i]];
    const k = v / (1 + d[0] * e[0] + d[1] * e[1]);

    return [
      corners[i][0] - (d[1] + e[1]) * k,
      y,
      corners[i][1] + (d[0] + e[0]) * k,
    ];
  };

  for (let i = 0; i < n; i++) {
    const next = (i + 1) % n;
    const [dx, dz] = ways[i];

    for (let j = 1; j < outline.length; j++) {
      const [from, to] = [outline[j - 1], outline[j]];

      const quad = [
        spot(i, from),
        spot(next, from),
        spot(next, to),
        spot(i, to),
      ];

      const [up, out] = [from[0] - to[0], to[1] - from[1]];

      const middle = [0, 1, 2].map(
        (k) => quad.reduce((sum, p) => sum + p[k], 0) / 4
      );

      b.polygon(
        [middle[0] + dz * out, middle[1] - up, middle[2] - dx * out],
        quad
      );
    }
  }
}

/** An upright fin that stands out from a wall, from its plan of [along, out]s. */
export function fin(e: Elevation, plan: readonly Span[], [low, high]: Span) {
  for (let i = 1; i < plan.length; i++) {
    const [[a, v], [c, w]] = [plan[i - 1], plan[i]];

    e.face(
      [
        [a, low, v],
        [c, low, w],
        [c, high, w],
        [a, high, v],
      ],
      [v - w, 0, c - a]
    );
  }
}

/** Windows lit at night: [floor from the top, first, last, how bright]. */
type Lit = readonly [number, number, number, number];

/**
 * The windows lit on each of the tower's sides, left to right. The first and last sides are
 * the two in the photo, and the middle two are guessed to match.
 */
const LIT: readonly Lit[][] = [
  [
    [2, 0, 9, 0xe0],
    [3, 0, 7, 0xf0],
    [7, 0, 1, 0xf0],
    [8, 0, 9, 0x70],
  ],
  [
    [2, 0, 5, 0xe0],
    [3, 0, 3, 0xf0],
  ],
  [
    [2, 0, 9, 0xe0],
    [3, 2, 9, 0xf0],
  ],
  [
    [2, 0, 5, 0xe0],
    [3, 2, 5, 0xf0],
    [7, 4, 5, 0xf0],
    [7, 3, 3, 0x70],
    [8, 4, 5, 0x70],
  ],
];

/** One side of the tower: its columns, and the fin in each bay's middle. */
function side(
  b: ModelBuilder,
  glass: PaneBuilder,
  p: Place,
  q: Place,
  lit: readonly Lit[]
) {
  const e = new Elevation(b, p, q);
  const bays = Math.round((e.length - 2) / BAY);
  const start = (e.length - bays * BAY) / 2;

  b.use(CONCRETE);

  for (let i = 0; i <= bays; i++) {
    const u = start + i * BAY;

    const wide: Span =
      i === 0
        ? [0, u + 0.42]
        : i === bays
          ? [u - 0.42, e.length]
          : [u - 0.42, u + 0.42];

    e.block(wide, [ROOF, 53.9], 0.28, 0, "upright");
  }

  b.use(FIN);

  for (let i = 0; i < bays; i++) {
    const u = start + (i + 0.5) * BAY;

    for (let k = 0; k < FLOORS; k++) {
      const top = HEAD - PITCH * k;

      fin(
        e,
        [
          [u - 0.25, 0.02],
          [u - 0.17, 0.74],
          [u + 0.17, 0.74],
          [u + 0.25, 0.02],
        ],
        [top - TALL, top + 0.35]
      );
    }
  }

  // There are two windows to a bay, either side of its fin.
  for (const [k, first, last, glow] of lit)
    for (let i = first; i <= last; i++) {
      const u = start + (i >> 1) * BAY + (i % 2 ? 4.38 : 0.48);
      const top = HEAD - PITCH * k;

      e.glaze(
        glass,
        { u: [u, u + 3.5], y: [top - TALL, top] },
        { v: 0.12, across: 3, seed: k * 20 + i, lit: 1, glow }
      );
    }
}

/** A window of the podium's upper floor, with the slanted fins before it. */
function finned(
  glass: PaneBuilder,
  e: Elevation,
  [l, r]: Span,
  fins: readonly number[],
  seed: number
) {
  e.b.use(SLATE);
  e.block([l, r], [UPPER[0], UPPER[0] + 0.75], 0.12, 0.02);

  e.glaze(
    glass,
    { u: [l, r], y: [UPPER[0] + 0.75, UPPER[1]] },
    { v: 0.1, across: Math.max(1, Math.round((r - l) / 1.3)), seed, lit: 0.45 }
  );

  e.b.use(SLATE);

  for (const u of fins)
    board(e.b, e.place(u, 0.32), e.place(u + 0.24, 0.92), [3.1, 7.25], 0.11);
}

const evenly = ([l, r]: Span, n: number) =>
  Array.from({ length: n }, (_, i) => l + ((r - l) * (i + 0.5)) / n - 0.12);

/** The podium's side on The Terrace: the way in, and the drive under it. */
function terrace(b: ModelBuilder, glass: PaneBuilder) {
  const e = new Elevation(b, ...TERRACE);
  const columns = [0.45, 5.2, 13.5, 21.8, 30.1];

  const bays = columns.map((u, i): Span => [
    u + 0.45,
    (columns[i + 1] ?? e.length + 0.45) - 0.45,
  ]);

  const upper = bays.map((u) => ({ u, y: UPPER }));
  const lower = bays.map((u) => ({ u, y: [-2.4, LINTEL] as const }));

  b.use(CONCRETE, FLOOD);
  e.skin([0, e.length], [-3.6, ROOF], 0.3, [...upper, ...lower], 0.02);

  bays.forEach((u, i) =>
    finned(glass, e, u, evenly(u, i === 0 || i === 4 ? 3 : 6), i + 1)
  );

  // The drive goes in under the first three, lit inside.
  b.use(0x4a4a4a, 0x343434);

  for (const u of bays.slice(0, 3))
    e.face(
      [
        [u[0], -2.4, 0.04],
        [u[1], -2.4, 0.04],
        [u[1], LINTEL, 0.04],
        [u[0], LINTEL, 0.04],
      ],
      [0, 0, 1]
    );

  for (const [i, u] of bays.slice(3).entries())
    e.glaze(
      glass,
      { u, y: [-2.6, LINTEL] },
      { across: 5, seed: 40 + i, lit: 1, glow: 0x60 }
    );

  b.use(WHITE);
  e.letters(
    "RESERVE BANK OF NEW ZEALAND",
    [bays[3][0] + 3.4, 0.6, 0.13],
    0.26,
    {
      depth: 0.02,
      flat: true,
    }
  );

  // The flagpoles on two of its columns.
  b.use(WHITE);

  for (const u of [13.5, 21.8]) {
    const [x, z] = e.place(u, 0.5);
    b.cylinder([x, 1.8, z], [x, 13.6, z], 0.06);
  }
}

/** The rounded corner, its windows in one sweep. */
function corner(b: ModelBuilder, glass: PaneBuilder) {
  for (let i = 1; i < CORNER.length; i++) {
    const e = new Elevation(b, CORNER[i - 1], CORNER[i]);
    const all: Span = [0, e.length];

    b.use(CONCRETE, FLOOD);

    for (const [low, high] of [
      [LINTEL, UPPER[0]],
      [UPPER[1], ROOF],
    ] as const)
      e.face(
        [
          [-0.07, low, 0.3],
          [e.length + 0.07, low, 0.3],
          [e.length + 0.07, high, 0.3],
          [-0.07, high, 0.3],
        ],
        [0, 0, 1]
      );

    finned(glass, e, all, evenly(all, e.length > 2 ? 2 : 1), 9);
    e.glaze(
      glass,
      { u: all, y: [-3.8, LINTEL] },
      { across: 1, seed: 12, lit: 1, glow: 0x60 }
    );
  }
}

/** The side on Bowen Street, where the ground comes up to the west. */
function bowen(b: ModelBuilder, glass: PaneBuilder) {
  const e = new Elevation(b, ...BOWEN);
  const ground = (u: number) => -3 + (3.8 * u) / 50;
  const columns = Array.from({ length: 7 }, (_, i) => 0.45 + BAY * i);

  const bays = columns.map((u, i): Span => [
    u + 0.45,
    (columns[i + 1] ?? e.length + 0.45) - 0.45,
  ]);

  const shops = bays.slice(0, 5).map((u) => ({
    u,
    y: [ground(u[1]) + 0.5, LINTEL - 0.25] as const,
  }));

  b.use(CONCRETE, FLOOD);
  e.skin(
    [0, e.length],
    [-4, ROOF],
    0.3,
    [...bays.map((u) => ({ u, y: UPPER })), ...shops],
    0.02
  );

  for (const u of columns) e.block([u - 0.42, u + 0.42], [-4, 7.4], 0.5, 0.3);

  bays.forEach((u, i) =>
    finned(glass, e, u, evenly(u, i === 6 ? 2 : 6), i + 20)
  );

  shops.forEach((hole, i) =>
    e.glaze(glass, hole, { across: 4, seed: i + 60, lit: 0.7 })
  );

  // The banknotes in the first of the windows by the corner.
  const [l, r] = shops[0].u;
  const pane = (r - l) / 4;
  b.use(0x9a9a9a, 0x484848);
  e.block([l + pane * 0.1, l + pane * 2.9], [-1.9, 1.75], 0.13, 0.1);
  b.use(0x4a4a4a);

  ["RESERVE BANK OF", "NEW ZEALAND", "TE PUTEA MATUA"].forEach((line, i) =>
    e.letters(
      line,
      [l + pane * 1.95, 1.05 - i * 0.42, 0.15],
      i === 1 ? 0.3 : 0.2,
      { depth: 0.02, flat: true }
    )
  );

  e.letters("10", [l + pane * 0.6, -0.5, 0.15], 1.1, {
    depth: 0.02,
    flat: true,
  });
}

/** The red band that stands back along the edge of the podium's roof. */
function railing(b: ModelBuilder) {
  b.use(RED);
  const line = [TERRACE[0], ...CORNER, BOWEN[1]];

  for (let i = 1; i < line.length; i++) {
    const e = new Elevation(b, line[i - 1], line[i]);
    e.moulding(
      [0, e.length],
      [
        [-0.35, 8.55],
        [-0.25, 8.55],
        [-0.25, 9.25],
        [-0.45, 9.25],
        [-0.45, 8.55],
      ],
      false
    );
  }
}

/** The stair tower's louvres at the south end. */
function louvres(b: ModelBuilder) {
  const e = new Elevation(b, [29.55, 27.75], [29.75, 26.8]);
  b.use(DARK);
  e.block([0, e.length], [-1.6, 8], 0.03, 0);
  b.use(0x7a7a7a);

  for (let y = -1.4; y < 7.9; y += 0.5)
    e.block([0, e.length], [y, y + 0.16], 0.12, 0.03);
}

function build() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();

  TOWER.forEach((p, i) => side(b, glass, p, TOWER[(i + 1) % 4], LIT[i]));

  for (let k = 0; k < FLOORS; k++) {
    const sill = HEAD - TALL - PITCH * k;

    b.use(CONCRETE);
    around(b, TOWER, [
      [0.2, sill - 0.42],
      [0.82, sill - 0.42],
      [0.82, sill - 0.1],
      [0, sill - 0.03],
    ]);

    if (k === FLOORS - 1) continue;

    // The sunshade leans out from its foot, and is hollowed a little.
    b.use(WHITE);
    around(b, TOWER, [
      [0.7, sill - 1.45],
      [0.88, sill - 1.12],
      [1.2, sill - 0.62],
      [1.1, sill - 0.58],
      [0.6, sill - 1.42],
    ]);
  }

  // The eaves, with their row of raised squares.
  b.use(WHITE);
  around(b, EAVES, [
    [-0.9, 53.88],
    [0.03, 53.88],
    [0.12, 53.96],
    [0.12, 54.3],
    [0.03, 54.32],
  ]);

  EAVES.forEach((p, i) => {
    const e = new Elevation(b, p, EAVES[(i + 1) % 4]);
    e.row([0.35, e.length - 0.35], [54.55, 55.3], 0.15, 1.28, 0.8, 0);
  });

  terrace(b, glass);
  corner(b, glass);
  bowen(b, glass);
  railing(b);
  louvres(b);

  return { solid: b.build(), glass: glass.build() };
}

export const reserveBank: Civic = {
  id: "reserveBank",
  name: "Reserve Bank of New Zealand",
  osm: 596352910,
  site: [1748656.4, 5428749.5, 13.1],
  create: build,
};
