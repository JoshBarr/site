import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, type Opening, type Span } from "./elevation";
import type { Place } from "./plan";
import type { Civic } from "./types";

// The Cambridge Hotel on Cambridge Terrace and Alpha Street, of 1930: three
// floors, with two balconies that run right round its splayed corner. From two
// photos on Wikimedia Commons, of 2020 and of September 2023, by when its brown
// had turned to pale blue with white trim over a dark ground floor, set out with
// the council's aerial photos of 2022. Its sash windows were read off those. No
// photo shows Alpha Street's far end close to, so its pilasters are laid out
// like the other street's, and how far each part stands out is a guess.

const WHITE = 0xb4b4b4;
const LEDGE = 0x9a9a9a;
const DARK = 0x484848;
const BRICK = 0x3e3e3e;
const IRON = 0x3c3c3c;
const BLACK = 0x3e3e3e;

/** How much further out a corner goes for each metre out from its walls. */
const MITRE = 0.41;

const FLOORS: Span[] = [
  [5.25, 6.95],
  [8.95, 10.6],
];

/** One side: its sashes' middles, and where pilasters and pediments are. */
interface Side {
  e: Elevation;
  sashes: number[];
  half: number;
  framed: number[];
  pilasters: number[];
  pediments: [middle: number, half: number][];
  /** Openings on the ground floor. */
  windows: Span[];
  doors: Span[];
  bricks: Span[];
  /** Whether its left and right ends turn a corner. */
  turns: readonly [left: boolean, right: boolean];
}

const panel = (e: Elevation, [l, r]: Span, [low, high]: Span, v: number) =>
  e.face(
    [
      [l, low, v],
      [r, low, v],
      [r, high, v],
      [l, high, v],
    ],
    [0, 0, 1]
  );

/** A side's whole length, run on past the corners for what's `v` m out. */
const run = ({ e, turns }: Side, v: number): Span => [
  turns[0] ? -v * MITRE : 0,
  e.length + (turns[1] ? v * MITRE : 0),
];

/** A moulding along a side, cut on the slant where it meets the next one's. */
function round(side: Side, outline: Span[]) {
  const { e, turns } = side;
  const middle = outline.reduce((sum, p) => sum + p[1], 0) / outline.length;

  for (let i = 1; i < outline.length; i++) {
    const [[v, y], [w, z]] = [outline[i - 1], outline[i]];
    const [near, far] = [run(side, v), run(side, w)];

    e.face(
      [
        [near[0], y, v],
        [near[1], y, v],
        [far[1], z, w],
        [far[0], z, w],
      ],
      y === z ? [0, y - middle, 1] : [0, v - w, z - y]
    );
  }

  for (const [end, u] of [0, e.length].entries())
    if (!turns[end])
      e.face(
        outline.map(([v, y]) => [u, y, v] as const),
        [end ? 1 : -1, 0, 0]
      );
}

function groundFloor(side: Side) {
  const { e, windows, doors, bricks } = side;

  const holes = [
    ...windows.map((u): Opening => ({ u, y: [0.5, 3.0] })),
    ...doors.map((u): Opening => ({ u, y: [-0.4, 2.9] })),
  ];

  e.b.use(DARK);
  e.skin(run(side, 0.1), [-1.7, 3.8], 0.1, holes);

  e.b.use(BRICK);

  for (const u of bricks) panel(e, u, [-1.7, 2.15], 0.13);

  // White sashes, with small panes over them.
  e.b.use(WHITE);

  for (const [l, r] of windows) {
    const lights = r - l > 1.5 ? 4 : 2;

    for (let i = 0; i <= lights; i++) {
      const u = l + ((r - l - 0.09) * i) / lights;

      panel(e, [u, u + 0.09], [0.5, 3.0], 0.08);
    }

    for (const y of [0.5, 2.05, 2.91]) panel(e, [l, r], [y, y + 0.09], 0.085);
  }
}

function upperFloors(side: Side) {
  const { e, sashes, half, framed, pilasters } = side;

  for (const [low, high] of FLOORS) {
    for (const u of sashes) {
      // A keystone, wider at its head.
      e.b.use(WHITE);
      e.shape(
        [
          [u - 0.15, high - 0.02],
          [u + 0.15, high - 0.02],
          [u + 0.25, high + 0.4],
          [u - 0.25, high + 0.4],
        ],
        0.14
      );

      // An iron box for flowers under the sill.
      e.b.use(IRON);
      e.moulding(
        [u - half - 0.12, u + half + 0.12],
        [
          [0, low - 0.24],
          [0.24, low - 0.22],
          [0.24, low - 0.04],
          [0, low - 0.04],
        ],
        false
      );
    }

    e.b.use(WHITE);

    for (const u of framed)
      e.surround({ u: [u - half, u + half], y: [low, high] }, 0.16, 0.08);

    const foot = low - 1.2;
    const cap = high + 0.42;

    for (const u of pilasters) {
      e.block([u - 0.19, u + 0.19], [foot, cap - 0.18], 0.13);
      e.block([u - 0.26, u + 0.26], [cap - 0.2, cap], 0.2);
    }
  }
}

/** A balcony: a ledge on a moulding, and its iron rail. */
function balcony(side: Side, floor: number) {
  const { e } = side;
  const out = 0.95;

  e.b.use(LEDGE);
  round(side, [
    [0.08, floor - 0.62],
    [0.4, floor - 0.42],
    [0.75, floor - 0.3],
    [out, floor - 0.28],
    [out, floor],
    [0, floor + 0.02],
  ]);

  const rail = run(side, 0.88);

  e.b.use(IRON);

  for (const y of [floor + 0.12, floor + 0.92])
    e.block(rail, [y, y + 0.05], 0.9, 0.85);

  e.row(rail, [floor + 0.15, floor + 0.94], 0.88, 0.3, 0.03);
  e.row(rail, [floor, floor + 1.02], 0.885, 2.4, 0.07);
}

/** The frieze, its dark dentils, the coping, and the pediments over it. */
function cornice(side: Side) {
  const { e, pediments } = side;

  e.b.use(WHITE);
  round(side, [
    [0, 11.02],
    [0.12, 11.04],
    [0.12, 11.6],
  ]);

  e.b.use(BLACK);
  round(side, [
    [0.1, 11.52],
    [0.22, 11.56],
    [0.34, 11.95],
  ]);
  e.row(run(side, 0.3), [11.44, 11.6], 0.3, 0.6, 0.3);

  e.b.use(WHITE);
  round(side, [
    [0.2, 11.92],
    [0.46, 11.96],
    [0.55, 12.2],
    [0.4, 12.3],
    [-0.3, 12.32],
  ]);

  for (const [middle, half] of pediments) {
    const gable = (grown: number): Span[] => [
      [middle - half - grown, 12.25],
      [middle + half + grown, 12.25],
      [middle + half + grown, 12.72 + grown],
      [middle, 13.5 + grown * 1.4],
      [middle - half - grown, 12.72 + grown],
    ];

    e.b.use(WHITE);
    e.shape(gable(0.16), 0.2, -0.45);
    e.b.use(0x7c7c7c);
    e.face(
      gable(-0.12).map(([u, y]) => [u, y, 0.215] as const),
      [0, 0, 1]
    );

    // A shell, or a shield, with a spray at each side.
    e.b.use(WHITE);
    e.disc(middle, 12.86, 0.24, 0.24, { sides: 8 });
    panel(e, [middle - 0.6, middle + 0.6], [12.5, 12.64], 0.24);
  }
}

/** Letters down a board that stands out from the wall, seen from the corner. */
function sign(e: Elevation, u: number, text: string, near: -1 | 1) {
  const high = 11.0;
  const size = Math.min(0.24, 2.1 / text.length);
  const low = high - text.length * size - 0.14;
  const board = [e.place(u, 0.3), e.place(u, 0.86)] as const;
  const [start, end] = near > 0 ? [board[1], board[0]] : board;
  const face = new Elevation(e.b, start, end);

  e.b.use(WHITE);
  face.block([0, face.length], [low, high], 0.05, -0.05);
  e.b.use(BLACK);

  [...text].forEach((letter, i) => {
    face.letters(
      letter,
      [face.length / 2, high - 0.1 - (i + 0.85) * size, 0.05],
      size * 0.82,
      { depth: 0.012, flat: true }
    );
  });
}

/** A rod from the wall to a canopy, three-sided. */
function rod(b: ModelBuilder, from: Vec, to: Vec) {
  b.loft(
    [from, to].map(([x, y, z]): Vec[] => [
      [x - 0.025, y, z],
      [x + 0.025, y, z],
      [x, y + 0.045, z],
    ]),
    { caps: false }
  );
}

/** A canopy over the street, a white board along its edge. */
function canopy(e: Elevation, [l, r]: Span, board: Span) {
  const out = 2.96;

  e.b.use(0x5c5c5c);
  e.block([l, r], [3.6, 4.02], out - 0.06, 0.05);
  e.b.use(WHITE);
  e.block([l - 0.04, r + 0.04], [3.52, 4.12], out, out - 0.1);
  e.block(board, [3.5, 4.4], out + 0.06, out - 0.12);

  for (const side of [l - 0.04, r])
    e.block([side, side + 0.05], [3.52, 4.12], out, 0.1);

  e.b.use(DARK);

  const middle = (board[0] + board[1]) / 2;

  e.letters("CAMBRIDGE", [middle, 3.99, out + 0.06], 0.3, {
    depth: 0.02,
    flat: true,
    weight: 0.12,
  });
  e.letters("HOTEL", [middle, 3.62, out + 0.06], 0.24, {
    depth: 0.02,
    flat: true,
    weight: 0.12,
  });

  const rods = Math.round((r - l) / 2.8);

  e.b.use(IRON);

  for (let i = 0; i <= rods; i++) {
    const u = l + 0.4 + ((r - l - 0.8) * i) / rods;

    rod(e.b, e.at([u, 6.7, 0.1]), e.at([u, 4.1, out - 0.15]));
  }
}

/** The corners on plan, along Cambridge Terrace to Alpha Street. */
const SOUTH: Place = [8.55, 17.49];
const SPLAY: Place = [21.57, -11.35];
const TURN: Place = [20.52, -14.18];

function create() {
  const b = new ModelBuilder();
  const terrace = new Elevation(b, SOUTH, SPLAY);
  const splay = new Elevation(b, SPLAY, TURN);
  const alpha = new Elevation(b, TURN, [-9.12, -27.71]);

  const sides: Side[] = [
    {
      e: terrace,
      sashes: [
        1.4, 3.9, 6.25, 8.7, 11, 13.4, 15.85, 18.4, 20.8, 23.1, 25.3, 27.6,
        30.1,
      ],
      half: 0.44,
      framed: [1.4, 15.85, 30.1],
      pilasters: [0.25, 2.55, 14.6, 17.1, 28.85, 31.35],
      pediments: [
        [1.4, 1.35],
        [15.85, 1.45],
      ],
      windows: [
        [29.45, 30.55],
        [26.65, 27.75],
        [24.05, 25.15],
        [17.95, 19.05],
        [14.6, 15.8],
        [1.2, 2.4],
      ],
      doors: [
        [22.25, 23.35],
        [19.95, 21.05],
        [5.75, 6.85],
        [3.65, 4.75],
      ],
      bricks: [
        [30.75, 31.68],
        [21.2, 22.1],
      ],
      turns: [false, true],
    },
    {
      e: splay,
      sashes: [1.75],
      half: 0.5,
      framed: [1.75],
      pilasters: [0.28, 3.08],
      pediments: [[1.68, 1.6]],
      windows: [[0.98, 2.75]],
      doors: [],
      bricks: [
        [-0.04, 0.94],
        [2.8, 3.4],
      ],
      turns: [true, true],
    },
    {
      e: alpha,
      sashes: [
        1.99, 4.44, 6.89, 8.84, 10.74, 12.59, 14.84, 16.74, 18.59, 20.49, 22.44,
        24.59, 27.24, 30.54,
      ],
      half: 0.44,
      framed: [1.99, 27.24, 30.54],
      pilasters: [0.5, 3.22, 13.72, 17.82, 26.02, 28.92, 32.22],
      pediments: [
        [15.79, 1.45],
        [30.62, 1.35],
      ],
      windows: [
        [1.49, 2.59],
        [5.49, 6.59],
        [8.99, 10.09],
        [18.39, 19.49],
        [21.79, 22.89],
        [24.29, 25.39],
        [26.64, 27.84],
        [29.84, 31.04],
      ],
      doors: [
        [15.09, 16.19],
        [16.89, 17.99],
      ],
      bricks: [],
      turns: [true, false],
    },
  ];

  for (const side of sides) {
    groundFloor(side);
    upperFloors(side);
    balcony(side, 4.12);
    balcony(side, 7.72);
    cornice(side);
  }

  // The council's wall stands forward where the splay meets Alpha Street.
  b.use(WHITE);

  for (const [low, high] of FLOORS)
    alpha.block([0.1, 0.72], [low - 1.2, high + 0.42], 0.36);

  b.use(BLACK);

  for (const [e, u] of [
    [terrace, 8.7],
    [terrace, 23],
    [alpha, 8.2],
    [alpha, 23],
  ] as const)
    e.letters("CAMBRIDGE  HOTEL.", [u, 11.1, 0.12], 0.36, {
      depth: 0.02,
      flat: true,
    });

  sign(terrace, 9.9, "GASTRO PUB", 1);
  sign(terrace, 26.5, "ACCOMMODATION", 1);
  sign(alpha, 3.72, "RECEPTION", -1);

  canopy(terrace, [1.67, 14.31], [6.3, 9.7]);
  canopy(terrace, [20.05, 28.5], [22.6, 26.0]);
  canopy(alpha, [15.2, 26.5], [19.2, 22.6]);

  // The chimney near the corner, with its two pots.
  b.use(0x747474);
  b.box([12.1, 11.5, -15.1], [13.1, 14.6, -14.1]);
  b.box([11.95, 14.35, -15.25], [13.25, 14.65, -13.95]);
  b.box([12.2, 14.6, -14.9], [12.55, 15.2, -14.3]);
  b.box([12.65, 14.6, -14.9], [13.0, 15.2, -14.3]);

  return { solid: b.build() };
}

export const cambridgeHotel: Civic = {
  id: "cambridgeHotel",
  name: "Cambridge Hotel",
  osm: 251575882,
  site: [1749264.4, 5426947.3, 4.9],
  create,
};
