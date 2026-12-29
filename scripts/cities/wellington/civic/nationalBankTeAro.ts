import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import {
  apart,
  balustrade,
  column,
  course,
  moved,
  pediment,
  sashes,
} from "./cubaParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { around, patch, sheet } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";
import { roll } from "./weathered";

// The National Bank's Te Aro branch (Claude Plumer-Jones, 1917 to 1923), on the
// corner of Cuba and Vivian Streets, and Logan Brown's restaurant since 1996:
// pairs of giant Corinthian columns to each street, on rough dark stone, with
// the door across the corner.
//
// The council's block is behind it. Both fronts and the corner are set out
// from the council's aerial photos (2022) and Panamitsu's of January 2026,
// with the restaurant's shields on it, and the capitals and the windows
// between the columns from other photos on Wikimedia Commons (2009 and 2010).
//
// Guessed: how far things stand out, and where one stone at the bottom ends
// and the next begins. The shell over the door is only its outline.

const STONE = 0x929292;
const PALE = 0x9e9e9e;
const WORN = 0x808080;
const SHADE = 0x707070;
const ROCK = 0x484848;
const JOINT = 0x3c3c3c;
const SASH = 0x4a4a4a;
const DOOR = 0x565656;
const SHIELD = 0x5c5c5c;

/** Its corners as the council has them, from Cuba Street round to Vivian. */
const SOUTH: Place = [3.7, 11.2];
const LEFT: Place = [8.5, 0.55];
const RIGHT: Place = [7.25, -3.25];
const WEST: Place = [-8.9, -10.4];

/** Its walls stand out from the council's by this, and the columns' more. */
const FACE = 0.34;
const STEP = 0.5;
const OUT = FACE + STEP;

const DOWN = -1.6;
const BASE = 3.3;
const FLOOR = 3.62;
const ENTABLATURE = 10.8;
const CORNICE = 11.95;
const LEDGE = 12.68;
const TOP = 14.4;

/** Both fronts have the same four columns, this far from the corner's end. */
const PORTICO: Span = [1.9, 9.84];
const COLUMNS = [2.62, 4.02, 7.72, 9.12];
const MIDDLE = 5.87;

const UPPER: Span = [8.95, 10.35];
const LOWER: Span = [4.72, 6.62];

/** The rough stone at the bottom, no two blocks quite alike. */
function rock(
  wall: Elevation,
  spans: readonly Span[],
  v: number,
  seed: number
) {
  const { b } = wall;
  const every = 0.43;
  const rows = Math.round((BASE - DOWN) / every);

  for (const [l, r] of spans) {
    b.use(JOINT);
    patch(wall, [l, r], [DOWN, BASE], v);

    for (let i = 0; i < rows; i++) {
      const low = DOWN + i * every;

      for (let u = l, k = 0; u < r - 0.05; k++) {
        const chance = roll(seed + i * 71 + k * 13 + Math.round(l * 10) * 7);
        const wide = k || i % 2 ? 0.75 + chance * 0.5 : 0.45;
        // A sliver at the end goes in with the one before it.
        const to = r - u - wide < 0.35 ? r : u + wide;
        b.use(Math.round((ROCK & 255) + (chance - 0.5) * 14) * 0x010101);
        patch(
          wall,
          [u + 0.025, to - 0.025],
          [low + 0.025, low + every - 0.025],
          v + 0.03 + chance * 0.05
        );
        u = to;
      }
    }
  }
}

function architrave(wall: Elevation, hole: Opening, v: number) {
  wall.b.use(PALE);
  wall.surround(hole, 0.15, v + 0.05, v);
  wall.block(
    [hole.u[0] - 0.26, hole.u[1] + 0.26],
    [hole.y[0] - 0.18, hole.y[0]],
    v + 0.17,
    v
  );
}

/** The tall window between the columns, in a small temple of its own. */
function temple(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;

  const hole: Opening = {
    u: around(MIDDLE, 0.62),
    y: [FLOOR + 0.1, 6.65],
  };

  sashes(wall, glass, hole, {
    v: FACE - 0.26,
    paint: SASH,
    meet: 0.72,
    across: 3,
    lit: 1,
    glow: 0x90,
  });

  for (const side of [-1, 1]) {
    b.use(STONE);
    wall.block(
      around(MIDDLE + side * 0.92, 0.25),
      [FLOOR, 6.65],
      FACE + 0.08,
      FACE,
      "upright"
    );
    column(wall, MIDDLE + side * 0.95, [FLOOR, 6.65], {
      tone: PALE,
      radius: 0.17,
      v: FACE + 0.2,
      fluted: false,
      order: "scrolls",
    });
  }

  b.use(PALE);
  wall.moulding(around(MIDDLE, 1.24), [
    [FACE, 6.65],
    [FACE + 0.4, 6.66],
    [FACE + 0.4, 6.9],
    [FACE + 0.54, 7],
    [FACE + 0.54, 7.1],
    [FACE, 7.12],
  ]);
  pediment(wall, around(MIDDLE, 1.32), [7.1, 7.98], {
    v: FACE + 0.22,
    back: FACE,
    out: 0.36,
    thick: 0.2,
    tone: PALE,
    field: STONE,
  });

  // Its keystone, up through the gable.
  b.use(PALE);
  wall.shape(
    [
      [MIDDLE - 0.17, 6.45],
      [MIDDLE + 0.17, 6.45],
      [MIDDLE + 0.3, 7.5],
      [MIDDLE - 0.3, 7.5],
    ],
    FACE + 0.52,
    FACE
  );
}

/** Rows of blocks under a ledge, on each straight of a line of walls. */
function dentils(b: ModelBuilder, line: readonly Place[]) {
  for (let i = 1; i < line.length; i++) {
    const wall = new Elevation(b, line[i - 1], line[i]);

    if (wall.length > 1)
      wall.row(
        [0.05, wall.length - 0.05],
        [CORNICE + 0.12, CORNICE + 0.26],
        0.3,
        0.26,
        0.13,
        0.12
      );
  }
}

/**
 * A front, its columns at one end of it. Vivian Street's goes on, with three
 * more windows, and hoods to the lower ones.
 */
function front(
  wall: Elevation,
  glass: PaneBuilder,
  {
    at,
    ends: [left, right],
    sides,
    hoods,
    name,
    seed,
  }: {
    /** The portico along this wall. */
    at: Span;
    /** How far it goes on past the council's corners, to meet the next. */
    ends: Span;
    sides: number[];
    hoods: boolean;
    name: boolean;
    seed: number;
  }
) {
  const { b, length } = wall;

  const opening = (u: number, y: Span): Opening => ({ u: around(u, 0.47), y });

  const flanks: Span[] = [
    [-left, at[0]],
    [at[1], length + right],
  ];

  const holes = [
    opening(MIDDLE, UPPER),
    ...sides.flatMap((u) => [opening(u, UPPER), opening(u, LOWER)]),
  ];

  b.use(STONE);
  wall.skin(
    [-left, length + right],
    [BASE, ENTABLATURE],
    FACE,
    [...holes, { u: around(MIDDLE, 0.62), y: [FLOOR + 0.1, 6.65] }],
    FACE - 0.28
  );

  for (const hole of holes) {
    sashes(wall, glass, hole, {
      v: FACE - 0.2,
      paint: SASH,
      meet: 0,
      grid: [3, 4],
      lit: 0.5,
    });

    // Those beside the columns have only a sill.
    if (hole.u[0] === MIDDLE - 0.47 || hole.u[0] > at[1] + 0.5)
      architrave(wall, hole, FACE);
    else {
      b.use(PALE);
      wall.block(
        [hole.u[0] - 0.08, hole.u[1] + 0.08],
        [hole.y[0] - 0.14, hole.y[0]],
        FACE + 0.12,
        FACE
      );
    }
  }

  if (hoods)
    for (const u of sides.slice(1)) {
      b.use(PALE);
      wall.moulding(around(u, 0.8), [
        [FACE, 6.92],
        [FACE + 0.12, 6.96],
        [FACE + 0.34, 7.12],
        [FACE + 0.34, 7.24],
        [FACE, 7.28],
      ]);

      for (const off of [-0.66, 0.66])
        wall.block(
          around(u + off, 0.08),
          [6.55, 6.98],
          FACE + 0.22,
          FACE,
          "hung"
        );
      b.use(STONE);
      wall.block(around(u, 0.6), [4, 4.58], FACE + 0.06, FACE);
    }

  temple(wall, glass);

  for (const u of COLUMNS) {
    b.use(PALE);
    wall.block(around(u, 0.54), [BASE + 0.14, FLOOR], OUT + 0.46, FACE);
    column(wall, u, [FLOOR, ENTABLATURE], {
      tone: PALE,
      radius: 0.39,
      v: OUT - 0.02,
    });
  }

  // The stone at the bottom, with a wide opening under the middle.
  const middle = around(MIDDLE, 1.05);
  const near = OUT + 0.3;
  rock(wall, flanks, FACE + 0.1, seed);
  rock(
    wall,
    [
      [at[0], middle[0]],
      [middle[1], at[1]],
    ],
    near,
    seed + 5
  );
  wall.glaze(
    glass,
    { u: middle, y: [0.9, BASE] },
    { v: FACE + 0.12, across: 3, lit: 1, glow: 0x60 }
  );
  b.use(ROCK);
  patch(wall, middle, [DOWN, 0.9], FACE + 0.14);
  b.use(0x585858);
  wall.block(
    [middle[0] + 0.2, middle[1] - 0.2],
    [0.72, 0.95],
    near + 0.05,
    FACE
  );

  for (const [u, side, from] of [
    [at[0], -1, FACE],
    [middle[0], 1, FACE],
    [middle[1], -1, FACE],
    [at[1], 1, FACE],
  ]) {
    b.use(ROCK);
    wall.face(
      [
        [u, DOWN, from],
        [u, DOWN, near],
        [u, BASE, near],
        [u, BASE, from],
      ],
      [side, 0, 0]
    );
  }

  // Slots of windows under each pair of columns, and along Vivian Street.
  for (const [u, v] of [
    [(COLUMNS[0] + COLUMNS[1]) / 2, near],
    [(COLUMNS[2] + COLUMNS[3]) / 2, near],
    ...sides.flatMap((u) => (u > at[1] + 0.5 ? [[u, FACE + 0.1]] : [])),
  ]) {
    b.use(0x3c3c3c, 0x1c1c1c);
    patch(wall, around(u, 0.2), [1.35, 2.55], v + 0.09);
    b.use(0x585858);
    wall.block(around(u, 0.3), [1.2, 1.35], v + 0.16, v);
  }

  b.use(0x505050);
  wall.moulding(
    [at[0] - 0.06, at[1] + 0.06],
    [
      [FACE, BASE - 0.06],
      [near + 0.14, BASE - 0.04],
      [near + 0.2, BASE + 0.04],
      [near + 0.2, BASE + 0.14],
      [FACE, BASE + 0.18],
    ]
  );

  // The parapet: a pedestal over each column, and balusters in the middle.
  for (const u of COLUMNS) {
    b.use(STONE);
    wall.block(around(u, 0.44), [LEDGE, TOP + 0.06], OUT + 0.12, -0.4);
    b.use(PALE);
    wall.block(around(u, 0.52), [TOP + 0.06, TOP + 0.24], OUT + 0.2, -0.48);
  }

  b.use(STONE);
  wall.block([at[0], at[1]], [LEDGE, 12.98], OUT, 0, "upright");
  wall.block([COLUMNS[0], COLUMNS[1]], [12.98, TOP], OUT, 0);
  wall.block([COLUMNS[2], COLUMNS[3]], [12.98, TOP], OUT, 0);
  balustrade(wall, [COLUMNS[1] + 0.44, COLUMNS[2] - 0.44], [12.95, TOP], OUT, {
    tone: PALE,
    back: OUT - 0.3,
    behind: SHADE,
    every: 0.27,
  });

  for (const [l, r] of flanks) {
    b.use(STONE);
    wall.block([l, r], [LEDGE, TOP - 0.12], FACE, 0);
    b.use(PALE);
    wall.block([l, r], [TOP - 0.16, TOP + 0.06], FACE + 0.08, -0.4);
  }

  if (!name) return;

  b.use(SHADE);
  wall.letters(
    "THE NATIONAL BANK OF NEW ZEALAND LTD",
    [MIDDLE, 11.38, OUT + 0.21],
    0.29,
    { weight: 0.15, depth: 0.03, flat: true }
  );
}

/** The wall across the corner, and the door under its rounded gable. */
function corner(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;
  const u = length / 2;
  const ground = -0.72;
  const upper: Opening = { u: around(u, 0.47), y: UPPER };
  const lower: Opening = { u: around(u, 0.56), y: [4.75, 6.72] };
  const door: Opening = { u: around(u, 0.82), y: [ground + 0.44, 2.4] };

  b.use(STONE);
  wall.skin([0, length], [BASE, ENTABLATURE], 0, [upper, lower], -0.26);

  for (const hole of [upper, lower]) {
    sashes(wall, glass, hole, { v: -0.2, paint: SASH, meet: 0, grid: [4, 4] });
    architrave(wall, hole, 0);
  }

  // The lower one's hood and scrolls, and the panel between the two.
  b.use(PALE);
  wall.moulding(around(u, 0.95), [
    [0, 7],
    [0.12, 7.04],
    [0.34, 7.2],
    [0.34, 7.32],
    [0, 7.36],
  ]);

  for (const side of [-1, 1]) {
    wall.shape(
      [
        [u + side * 0.64, 4.55],
        [u + side * 1.02, 4.55],
        [u + side * 0.94, 5.2],
        [u + side * 0.76, 5.7],
        [u + side * 0.76, 7],
        [u + side * 0.64, 7],
      ],
      0.1
    );
    wall.disc(u + side * 0.88, 4.82, 0.15, 0.17, { sides: 8, back: 0 });
  }

  wall.block(around(u, 0.72), [7.72, 8.5], 0.04);
  b.use(WORN);
  patch(wall, around(u, 0.42), [7.84, 8.34], 0.046);
  b.use(PALE);
  wall.block(around(u, 0.32), [7.92, 8.26], 0.09);

  rock(
    wall,
    [
      [0, u - 1.2],
      [u + 1.2, length],
    ],
    0.1,
    91
  );
  b.use(PALE);
  patch(wall, around(u, 1.2), [DOWN, BASE], 0.12);
  b.use(DOOR);
  patch(wall, door.u, door.y, 0.13);
  b.use(SASH);
  patch(wall, around(u, 0.015), door.y, 0.137);

  for (const off of [-0.4, 0.4])
    for (const [low, high] of [
      [ground + 0.66, 0.55],
      [0.75, 2.15],
    ])
      patch(wall, around(u + off, 0.27), [low, high], 0.136);

  for (const side of [-1, 1])
    column(wall, u + side * 1.08, [ground + 0.3, 2.62], {
      tone: PALE,
      radius: 0.2,
      v: 0.42,
      fluted: false,
      order: "scrolls",
    });

  b.use(PALE);
  wall.moulding(around(u, 1.36), [
    [0.1, 2.62],
    [0.66, 2.63],
    [0.68, 3.18],
    [0.92, 3.3],
    [0.92, 3.42],
    [0.1, 3.44],
  ]);
  b.use(DOOR);
  wall.letters("LOGAN - BROWN", [u, 2.8, 0.68], 0.2, {
    depth: 0.02,
    flat: true,
  });

  const arc = (half: number, low: number, rise: number) =>
    Array.from({ length: 13 }, (_, i): Span => {
      const t = i / 6 - 1;

      return [u + t * half, low + rise * Math.sqrt(1 - t * t * 0.98)];
    });

  b.use(WORN);
  sheet(wall, arc(1.42, 3.34, 0.86), 0.6);
  b.use(PALE);
  wall.band(arc(1.44, 3.36, 0.86), 0.17, 0.94, 0.1);

  // Its shell, as a fan, and what trails to either side.
  for (let i = -3; i <= 3; i++) {
    const [x, y] = [Math.sin(i * 0.42), Math.cos(i * 0.42)];
    wall.shape(
      [
        [u + x * 0.06 - y * 0.03, 3.62 + y * 0.06],
        [u + x * 0.06 + y * 0.03, 3.62 + y * 0.06],
        [u + x * 0.42 + y * 0.09, 3.62 + y * 0.42],
        [u + x * 0.42 - y * 0.09, 3.62 + y * 0.42],
      ],
      0.74,
      0.6
    );
  }

  for (const side of [-1, 1])
    wall.shape(
      [
        [u + side * 0.2, 3.52],
        [u + side * 0.95, 3.52],
        [u + side * 0.7, 3.7],
        [u + side * 0.3, 3.76],
      ],
      0.7,
      0.6
    );

  for (let i = 0; i < 3; i++)
    wall.block(
      around(u, 1.38 + i * 0.12),
      [DOWN, ground + 0.44 - i * 0.16],
      0.72 + i * 0.28
    );

  b.use(STONE);
  wall.block([0, length], [LEDGE, 12.98], 0.02, -0.34);

  for (const span of [
    [0, u - 0.95],
    [u + 0.95, length],
  ] satisfies Span[])
    wall.block(span, [12.98, TOP], 0.02, -0.34);
  balustrade(wall, around(u, 0.95), [12.95, TOP], 0.02, {
    tone: PALE,
    back: -0.28,
    behind: SHADE,
    every: 0.27,
  });
  b.use(PALE);
  wall.block([0, length], [TOP, TOP + 0.16], 0.1, -0.74);

  // The flagpole, and a lamp over the door.
  b.sides = 6;
  b.use(0x8a8a8a);
  b.cylinder(wall.at([u, 13.2, -1.2]), wall.at([u, 18.8, -1.2]), 0.055);
  b.sides = 8;
  b.use(0x808080, 0xffffff);
  wall.block(around(u, 0.2), [2.58, 2.62], 0.45, 0.25);
}

/** One of the restaurant's shields, which hang square to the wall. */
function shield(b: ModelBuilder, wall: Elevation, u: number) {
  const [near, far] = [FACE + 0.35, FACE + 1.35];

  for (const [from, to] of [
    [near, far],
    [far, near],
  ]) {
    const face = new Elevation(b, wall.place(u, from), wall.place(u, to));
    const half = face.length / 2;
    b.use(SHIELD);
    sheet(
      face,
      [
        [0, 8.72],
        [0.06, 7.35],
        [half * 0.55, 6.95],
        [half, 6.78],
        [half * 1.45, 6.95],
        [face.length - 0.06, 7.35],
        [face.length, 8.72],
      ],
      0.04
    );
    b.use(0x3e3e3e);
    face.letters("LOGAN", [half, 8.02, 0.045], 0.17, {
      depth: 0.01,
      flat: true,
    });
    face.letters("BROWN", [half, 7.72, 0.045], 0.17, {
      depth: 0.01,
      flat: true,
    });
  }

  b.use(SASH);

  for (const y of [6.72, 8.78])
    wall.block(around(u, 0.025), [y - 0.025, y + 0.025], far, FACE);
}

function bands(b: ModelBuilder, line: readonly Place[]) {
  b.use(STONE);
  course(b, line, [
    [-0.2, ENTABLATURE - 0.01],
    [0.1, ENTABLATURE - 0.01],
    [0.1, 11.02],
    [0.16, 11.04],
    [0.16, 11.2],
    [0.2, 11.24],
    [0.2, CORNICE],
  ]);
  b.use(PALE);
  course(b, line, [
    [0.2, CORNICE - 0.02],
    [0.26, CORNICE + 0.1],
    [0.26, CORNICE + 0.28],
    [0.72, CORNICE + 0.32],
    [0.84, CORNICE + 0.56],
    [0.84, LEDGE - 0.04],
    [0, LEDGE + 0.08],
  ]);
  b.use(WORN);
  dentils(b, moved(line, 0.1));

  // Behind the rough stone, for its joints to go right round the corners.
  b.use(JOINT);
  course(
    b,
    moved([SOUTH, LEFT, RIGHT, WEST], FACE),
    [
      [0.095, DOWN],
      [0.095, BASE],
    ],
    { caps: false }
  );

  // The step at the top of the rough stone.
  b.use(0x505050);
  course(b, line, [
    [0, BASE - 0.04],
    [0.2, BASE],
    [0.2, BASE + 0.14],
    [0, BASE + 0.18],
  ]);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const cuba = new Elevation(b, SOUTH, LEFT);
  const vivian = new Elevation(b, RIGHT, WEST);
  const [, from, to] = moved([SOUTH, LEFT, RIGHT, WEST], FACE);

  front(cuba, glass, {
    at: PORTICO,
    ends: [0, apart(from, cuba.place(cuba.length, FACE))],
    sides: [1.12, 10.6],
    hoods: false,
    name: true,
    seed: 11,
  });
  front(vivian, glass, {
    at: PORTICO,
    ends: [apart(to, vivian.place(0, FACE)), 0],
    sides: [1.05, 10.75, 13.3, 15.85],
    hoods: true,
    name: true,
    seed: 47,
  });

  const steps = (wall: Elevation) => [
    wall.place(PORTICO[0], 0),
    wall.place(PORTICO[0], STEP),
    wall.place(PORTICO[1], STEP),
    wall.place(PORTICO[1], 0),
  ];

  bands(
    b,
    moved([SOUTH, ...steps(cuba), LEFT, RIGHT, ...steps(vivian), WEST], FACE)
  );
  shield(b, cuba, cuba.length - 1.95);
  shield(b, vivian, 1.95);

  corner(new Elevation(b, from, to), glass);

  return { solid: b.build(), glass: glass.build() };
}

export const nationalBankTeAro: Civic = {
  id: "national-bank-te-aro",
  name: "National Bank, Te Aro",
  osm: 254945192,
  site: [1748586.3, 5426993.6, 14.1],
  create,
};
