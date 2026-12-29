import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import type { Place } from "./plan";
import { from, type Look, PaneBuilder } from "./shapes";
import { block, corners, panel, Side } from "./sides";
import type { Civic } from "./types";

// Wellington Town Hall, by Joshua Charlesworth, 1904, as it is with its
// strengthening finished. The council's block is from when it was wrapped in
// scaffolding and is drawn in brick, so every side of the old building has a
// white wall here in front of the block's, with the order on it: pilasters
// on pedestals, windows under pediments, and the long cornice.
//
// From photos: the side to the square is off the council's own of the white
// front (2025) and a Wikimedia Commons one by Michael Coghlan (2016); the
// Wakefield Street end, its rounded corners and the columns off Heritage New
// Zealand's; and the corner by the Michael Fowler Centre off the council's
// of 2003. Bays are counted off them, and heights measured off them between
// the ground and the block's cornice.
//
// The new wing, the ribbed gold stair beside it and the way in from Wakefield
// Street are off the council's drawings, as no photo of them built was to be
// found. Where they stand is off the foundations in the aerial photo of 2025.
// Guessed: the wing's depth and its west side, the bays along the lane, how
// the windows are lit, and that the drawings are what was built.
//
// The block still has the survey's scaffold towers on the square's side and in
// the lane, which the tiles leave out: SCAFFOLDS.

const WALL = 0xc2c2c2;
const TRIM = 0xd2d2d2;
const RECESS = 0xaeaeae;
const GAP = 0x7a7a7a;
const DARK = 0x3a3a3a;
const STONE = 0x868686;
const ROOF = 0x626262;
const VEIL = 0xd6d6d6;
const GOLD = 0x9c9c9c;
const BRONZE = 0x4c4c4c;

const PANE: Look = { tone: 0.04, day: 0.5, night: 0.1, mesh: 0 };

/** How far out the front with six bays stands: just clear of the block's. */
const MAIN_OUT = 1.2;

/** Up the order: the pedestals, the pilasters and what they carry. */
const PEDESTAL = 2.7;
const BASE = 3.3;
const NECK = 11.5;
const CAPITAL = 12.1;

/** Out from the wall and up, round what's over the pilasters. */
const ENTABLATURE: Place[] = [
  [0.02, 12.08],
  [0.36, 12.08],
  [0.36, 12.68],
  [0.44, 13.45],
  [0.56, 13.5],
  [0.56, 13.9],
  [1.05, 14.1],
  [1.18, 14.7],
  [1.24, 15.1],
  [0.4, 15.18],
  [0.4, 15.78],
  [-0.7, 15.78],
];

/** A window's pediment. */
function pediment(
  b: ModelBuilder,
  side: Side,
  u: number,
  y: number,
  plain: boolean
) {
  const HALF = 1.12;
  const [low, high] = [y + 0.2, y + 0.82];
  b.use(TRIM);

  if (!plain)
    block(b, side, [u - HALF, u + HALF], [y, low], 0.34, { foot: true });
  const OFF = plain ? 0.2 : 0.3;
  const middle = side.at(u, 0, low);
  b.triangle(
    side.at(u, -5, low),
    side.at(u - HALF, OFF, low),
    side.at(u + HALF, OFF, low),
    side.at(u, OFF, high)
  );

  for (const end of [u - HALF, u + HALF])
    b.quad(
      middle,
      side.at(end, 0, low),
      side.at(end, OFF, low),
      side.at(u, OFF, high),
      side.at(u, 0, high)
    );
}

interface Order {
  /** How many bays, and which have small windows over the big ones. */
  bays: number;
  attic?: boolean;
  /** Bays with a door, a blank panel, or nothing but a window below. */
  doors?: number[];
  blank?: number[];
  foot?: number;
  /** Down a lane, it has less on it. */
  plain?: boolean;
  /** Whether it has a pilaster at each end. */
  ends?: [boolean, boolean];
  seed?: number;
}

/** One storey on another between pilasters, along a wall. */
function order(
  b: ModelBuilder,
  side: Side,
  {
    bays,
    attic = false,
    doors = [],
    blank = [],
    foot = -0.3,
    plain = false,
    ends = [true, true],
    seed = 0,
  }: Order
) {
  const EDGE = 0.55;
  const each = (side.length - EDGE * 2) / bays;

  if (foot < -1) {
    b.use(STONE);
    block(b, side, [0, side.length], [foot, 0.1], 0.66, { top: true });
  }

  for (let i = 0; i <= bays; i++) {
    if ((i === 0 && !ends[0]) || (i === bays && !ends[1])) continue;
    const u = EDGE + each * i;
    b.use(TRIM);
    block(b, side, [u - 0.4, u + 0.4], [BASE, CAPITAL], 0.3);
    block(b, side, [u - 0.6, u + 0.6], [foot, PEDESTAL], 0.54, { top: true });

    if (plain) continue;
    block(b, side, [u - 0.5, u + 0.5], [PEDESTAL, BASE], 0.42, { top: true });
    block(b, side, [u - 0.5, u + 0.5], [NECK, CAPITAL], 0.4, { foot: true });
    b.use(RECESS);
    panel(b, side, [u - 0.33, u + 0.33], [0.9, 2.1], 0.56);
  }

  b.use(TRIM);
  block(b, side, [0, side.length], [4.7, 5.15], 0.2, { top: true, foot: true });

  for (let i = 0; i < bays; i++) {
    const u = EDGE + each * (i + 0.5);
    const isDoor = doors.includes(i);
    // A few rooms have somebody in.
    const isLit = (i * 5 + seed) % 7 < 2;

    // Below: a window, or a door to the ground.
    b.use(TRIM);

    if (!plain) {
      panel(b, side, [u - 1.05, u + 1.05], [isDoor ? foot : 0.45, 4.25], 0.05);
      block(b, side, [u - 1.2, u + 1.2], [4.05, 4.3], 0.22, { foot: true });
    }

    if (blank.includes(i)) b.use(RECESS);
    else b.use(DARK, isDoor ? 0x4a4a4a : isLit ? 0x707070 : 0x101010);
    panel(b, side, [u - 0.7, u + 0.7], [isDoor ? foot : 0.75, 3.95], 0.08);

    // The great one over it.
    b.use(TRIM);

    if (!plain) {
      panel(b, side, [u - 1, u + 1], [5.15, 9], 0.05);

      for (const end of [-0.82, 0.82])
        block(b, side, [u + end - 0.16, u + end + 0.16], [5.95, 9], 0.16);

      block(b, side, [u - 1.05, u + 1.05], [5.8, 5.98], 0.24, { top: true });
    }

    b.use(DARK, (i + seed) % 3 === 0 ? 0x787878 : 0x141414);
    panel(b, side, [u - 0.62, u + 0.62], [6, 8.75], 0.08);
    pediment(b, side, u, 9, plain);

    // Over that a small one, or a panel with a garland on it.
    b.use(TRIM);
    panel(b, side, [u - 0.98, u + 0.98], [10.15, 11.75], 0.05);

    if (attic) b.use(DARK, isLit ? 0x707070 : 0x101010);
    else b.use(RECESS);
    panel(b, side, [u - 0.66, u + 0.66], [10.42, 11.5], 0.08);
  }
}

/** A line with some of its corners rounded off, `cut` metres either side. */
const rounded = (line: Place[], cuts: Record<number, number>) =>
  line.flatMap((corner, i): Place[] => {
    const cut = cuts[i];

    if (!cut) return [corner];

    const toward = (q: Place): Place => {
      const share = cut / Math.hypot(q[0] - corner[0], q[1] - corner[1]);

      return [
        corner[0] + (q[0] - corner[0]) * share,
        corner[1] + (q[1] - corner[1]) * share,
      ];
    };

    const [p, q] = [toward(line[i - 1]), toward(line[i + 1])];

    return [0, 0.25, 0.5, 0.75, 1].map((t): Place => {
      const [k, m, n] = [(1 - t) ** 2, 2 * t * (1 - t), t ** 2];

      return [
        p[0] * k + corner[0] * m + q[0] * n,
        p[1] * k + corner[1] * m + q[1] * n,
      ];
    });
  });

/** The white wall along a line, and the cornice over it. */
function dressed(b: ModelBuilder, line: Place[], foot: number, carried = 0) {
  const stations = corners(line);

  for (let i = 1; i < stations.length; i++) {
    const [p, q] = [stations[i - 1], stations[i]];
    const middle = from(p, -6, 8);
    b.use(WALL, 0x101010);
    b.quad(
      middle,
      from(p, 0, foot),
      from(q, 0, foot),
      from(q, 0, 12.1),
      from(p, 0, 12.1)
    );

    for (let k = 1; k < ENTABLATURE.length; k++) {
      const [near, low] = ENTABLATURE[k - 1];
      const [far, high] = ENTABLATURE[k];
      b.use(k === 3 ? WALL : TRIM, k < 7 ? 0x1c1c1c : 0x0c0c0c);

      // Each looks out and up from the way it runs.
      const inside = from(
        p,
        carried + near - (high - low) * 9,
        low + (far - near) * 9
      );

      b.quad(
        inside,
        from(p, carried + near, low),
        from(q, carried + near, low),
        from(q, carried + far, high),
        from(p, carried + far, high)
      );
    }
  }
}

/** The gaps in the row of small blocks under the cornice. */
function dentils(b: ModelBuilder, side: Side, carried = 0) {
  const count = Math.floor(side.length / 0.52);
  b.use(GAP);

  for (let i = 0; i < count; i++) {
    const u = (side.length * (i + 0.5)) / count;
    panel(b, side, [u - 0.11, u + 0.11], [13.54, 13.86], 0.57 + carried);
  }
}

/** The old building's corners, left to right round it from Wakefield Street. */
const SOUTH_WEST: Place = [-15.9, 26.32];
const SOUTH_EAST: Place = [-1.49, 32.76];
const EAST: Place = [25.08, -25.31];
const STEP: Place = [7.87, -33.05];

/** Along the square's front and out from it. */
const front = (along: number, out: number): Place => [
  8.3 - 0.9097 * along + 0.4153 * out,
  -34 - 0.4153 * along - 0.9097 * out,
];

/** The survey's scaffolding, and what stood by it: outlines and heights. */
const SCAFFOLDS: Civic["gone"] = [
  {
    outline: [front(4, 0.3), front(4, 3.4), front(10, 3.4), front(10, 0.3)],
    high: 16.9,
  },
  {
    outline: [
      [9.68, -37.75],
      [12.13, -36.65],
      [9.95, -31.9],
      [7.3, -33],
    ],
    high: 8.2,
  },
  {
    outline: [
      [11.8, -36.35],
      [14.62, -35.1],
      [13, -31.2],
      [10.3, -32.4],
    ],
    high: 7.1,
  },
  {
    outline: [
      [17.82, -33.15],
      [19.38, -32.4],
      [17.6, -28.3],
      [16, -29],
    ],
    high: 3.4,
  },
  {
    outline: [
      [18.6, -11.75],
      [23.45, -9.45],
      [22.2, -6.95],
      [17, -9.2],
    ],
    high: 17.75,
  },
  {
    outline: [
      [18.6, -11.7],
      [23.42, -9.4],
      [21.25, -4.4],
      [16.45, -6.55],
    ],
    high: 10.6,
  },
];

function oldBuilding(b: ModelBuilder) {
  const [mainLeft, mainRight] = [front(0, MAIN_OUT), front(26.6, MAIN_OUT)];

  const lane: Place[] = [
    [7.68, 12.15],
    [8.84, 12.67],
    [15.79, -3.36],
    [15.09, -3.66],
    [19.49, -14.16],
    [20.05, -13.92],
  ];

  dressed(
    b,
    rounded(
      [
        [-13.9, 21.6],
        SOUTH_WEST,
        SOUTH_EAST,
        ...lane,
        EAST,
        STEP,
        mainLeft,
        mainRight,
        front(26.6, -2.4),
      ],
      { 1: 1.5, 2: 1.5, 9: 2 }
    ),
    -1.6
  );

  // Six bays and four to the square, and three to Wakefield Street.
  const main = new Side(mainLeft, mainRight);
  order(b, main, { bays: 6, doors: [2, 3], seed: 1 });
  dentils(b, main);
  const set = new Side([23.25, -26.13], STEP);
  order(b, set, { bays: 4, attic: true, doors: [0, 1, 2], seed: 4 });
  dentils(b, set);
  const end = new Side([-14.53, 26.93], [-2.86, 32.15]);
  order(b, end, { bays: 3, blank: [0, 1, 2], foot: -1.6, seed: 2 });
  dentils(b, end);

  // Down the lane to the Michael Fowler Centre.
  for (const [p, q, bays] of [
    [[-0.88, 31.39], lane[0], 5],
    [lane[1], lane[2], 4],
    [lane[3], lane[4], 3],
    [lane[5], [24.27, -23.48], 2],
  ] as const)
    order(b, new Side(p, q), { bays, plain: true, foot: -1, seed: bays });

  // The roofs behind the parapet: steep, as the block's go straight up.
  b.use(ROOF);

  const roof = corners([
    [8.84, 12.67],
    [15.79, -3.36],
    [15.09, -3.66],
    [19.49, -14.16],
    [20.05, -13.92],
    [24.6, -24.2],
    [23.6, -26],
    STEP,
  ]);

  for (let i = 1; i < roof.length; i++) {
    const [p, q] = [roof[i - 1], roof[i]];
    b.quad(
      from(p, -6, 16),
      from(p, -0.15, 15.7),
      from(q, -0.15, 15.7),
      from(q, -0.2, 17.95),
      from(p, -0.2, 17.95)
    );
    b.quad(
      from(p, -1, 0),
      from(p, -0.2, 17.95),
      from(q, -0.2, 17.95),
      from(q, -1, 18.1),
      from(p, -1, 18.1)
    );
  }

  const eaves = [
    front(0.6, -1.4),
    front(0.6, MAIN_OUT - 0.6),
    front(26, MAIN_OUT - 0.6),
    front(26, -2),
  ];

  const ridge = [
    front(1.7, -1.4),
    front(1.7, 0.4),
    front(25.4, 0.4),
    front(25.4, -2),
  ];

  for (let i = 1; i < eaves.length; i++) {
    const at = ([x, z]: Place, y: number): Vec => [x, y, z];
    b.quad(
      at(front(13, -2), 16),
      at(eaves[i - 1], 15.7),
      at(eaves[i], 15.7),
      at(ridge[i], 19.95),
      at(ridge[i - 1], 19.95)
    );
  }

  const [w, x] = [ridge[1], ridge[2]];
  const [y, z] = [front(25.4, -0.7), front(1.7, -0.7)];
  b.quad(
    [w[0], 0, w[1]],
    [w[0], 19.95, w[1]],
    [x[0], 19.95, x[1]],
    [y[0], 20.1, y[1]],
    [z[0], 20.1, z[1]]
  );

  // Flagpoles along the front.
  b.use(TRIM);
  b.sides = 4;

  for (const u of [3, 9.6, 16.4, 23]) {
    const [px, pz] = front(u, MAIN_OUT - 0.2);
    b.cylinder([px, 15.7, pz], [px, 19.4, pz], 0.06);
  }

  b.sides = 8;
}

/** The columns by Wakefield Street, and the bay between them and its end. */
function portico(b: ModelBuilder) {
  const OUT = 0.95;

  const corner = (along: number, out: number): Place => [
    -34.3 + 0.7041 * along - 0.7101 * out,
    7.9 + 0.7101 * along + 0.7041 * out,
  ];

  const line: Place[] = [
    corner(0, -0.9),
    corner(0, OUT),
    corner(17.45, OUT),
    [-21.05, 19.35],
    [-14.3, 22.36],
  ];

  // What the columns carry is as far out as they are; the bay is not.
  const side = new Side(corner(0, 0.12), corner(17.45, 0.12));
  dressed(b, line, 12.09);
  dentils(b, new Side(line[1], line[2]));
  b.use(WALL);

  const under: Vec[] = [
    corner(0, 0),
    corner(0, OUT),
    corner(17.45, OUT),
    corner(17.45, 0),
  ].map(([x, z]): Vec => [x, 12.09, z]);

  b.polygon([under[0][0], 20, under[0][2]], under);

  // The wall behind them, always in shade.
  b.use(0x8c8c8c, 0x2c2c2c);
  panel(b, side, [0, side.length], [-1.6, 12.1], 0);
  const PIER = 1.35;
  const each = (side.length - PIER * 2) / 5;

  for (let i = 0; i < 5; i++) {
    const u = PIER + each * (i + 0.5);
    b.use(DARK, 0x606060);
    panel(b, side, [u - 0.6, u + 0.6], [6, 8.7], 0.04);
    b.use(DARK, i === 2 ? 0x8a8a8a : 0x1c1c1c);
    panel(b, side, [u - 0.7, u + 0.7], [0.1, 3.7], 0.04);
  }

  // A pier at each end, and four columns between, on pedestals.
  b.use(TRIM);

  for (const [l, r] of [
    [0, PIER],
    [side.length - PIER, side.length],
  ] as const)
    block(b, side, [l, r], [-1.6, 12.1], OUT - 0.12);

  b.sides = 10;

  for (let i = 1; i < 5; i++) {
    const u = PIER + each * i;
    b.use(TRIM);
    block(b, side, [u - 0.6, u + 0.6], [-1.6, PEDESTAL], 0.88, { top: true });
    const [x, , z] = side.at(u, 0.42, 0);

    // The shaft tapers, and leaves spread out at its top.
    const ring = (radius: number, y: number) =>
      Array.from({ length: 10 }, (_, k): Vec => {
        const turn = (k / 10) * 2 * Math.PI;

        return [x + Math.cos(turn) * radius, y, z + Math.sin(turn) * radius];
      });

    b.loft(
      [
        ring(0.52, PEDESTAL),
        ring(0.4, 3.05),
        ring(0.35, 10.75),
        ring(0.36, 10.85),
        ring(0.55, 11.9),
        ring(0.55, CAPITAL),
      ],
      { caps: false }
    );
  }

  b.sides = 8;

  // The bay on their right.
  const bay = new Side(line[3], line[4]);
  b.use(WALL);
  panel(b, bay, [0, bay.length], [-1.6, 12.1], 0);
  order(b, bay, {
    bays: 2,
    attic: true,
    doors: [0],
    foot: -1.6,
    ends: [false, true],
    seed: 5,
  });

  // The gable over them, and the wall round to the new wing: plain.
  const [left, right]: Place[] = [
    [-35.5, 6.4],
    [-12.8, 17.3],
  ];

  const gable = new Side(left, right);
  b.use(WALL);
  panel(b, gable, [0, gable.length], [14.9, 20], 0.15);
  b.triangle(
    gable.at(12, -5, 20),
    gable.at(0, 0.15, 20),
    gable.at(gable.length, 0.15, 20),
    gable.at(gable.length * 0.47, 0.15, 23.4)
  );

  const west: Place[] = [
    [-18.36, -43.52],
    [-29.42, -18.5],
    [-28.42, -15.2],
    [-36.85, 3.75],
    [-35.2, 6.25],
    [-34.3, 7.9],
  ];

  for (let i = 1; i < west.length; i++) {
    const wall = new Side(west[i - 1], west[i]);
    panel(b, wall, [0, wall.length], [-1.6, 19.9], 0.04);
  }
}

/** Along the new wing's front from its left end, and back from the square. */
const wing = (along: number, back: number): Place => [
  -21.9 - 0.9135 * along - 0.4055 * back,
  -47.8 - 0.4069 * along + 0.9141 * back,
];

/** A white veil hung in flutes. */
function veil(b: ModelBuilder, side: Side, low: number, high: number) {
  const flutes = Math.round(side.length / 1.38);
  const each = side.length / flutes;

  for (let i = 0; i < flutes; i++)
    for (const [l, r, near, far, glow] of [
      [0, 0.3, 0.3, 0.05, 0x343434],
      [0.3, 0.7, 0.05, 0.05, 0x3e3e3e],
      [0.7, 1, 0.05, 0.3, 0x303030],
    ]) {
      b.use(VEIL, glow);
      const [u, v] = [(i + l) * each, (i + r) * each];
      b.quad(
        side.at(u, -5, (low + high) / 2),
        side.at(u, near, low),
        side.at(v, far, low),
        side.at(v, far, high),
        side.at(u, near, high)
      );
    }
}

/** The new wing, west of the old building. */
function newWing(b: ModelBuilder, glass: PaneBuilder) {
  const WIDE = 23.4;
  const DEEP = 36;
  const [LOW, HIGH, HALL] = [4.7, 14.5, 4.9];
  const square = new Side(wing(0, 0), wing(WIDE, 0));
  const west = new Side(wing(WIDE, 0), wing(WIDE, DEEP));
  const street = new Side(wing(WIDE, DEEP), wing(HALL + 2.2, DEEP));
  const lane = new Side(wing(0, DEEP - 5), wing(0, 0));

  veil(b, square, LOW, HIGH);
  veil(b, west, LOW, HIGH);
  veil(b, street, -1.4, HIGH);

  // The folds that turn its corners.
  b.use(VEIL, 0x343434);
  panel(b, square, [square.length, square.length + 0.3], [LOW, HIGH], 0.3);
  panel(b, west, [-0.3, 0], [LOW, HIGH], 0.3);
  panel(b, west, [west.length, west.length + 0.3], [LOW, HIGH], 0.3);
  panel(b, street, [-0.3, 0], [LOW, HIGH], 0.3);
  b.use(RECESS, 0x202020);
  panel(b, lane, [0, lane.length], [-1.4, HIGH], 0);

  // Its roof, and its underside where the ground floor is set in.
  const outline = [wing(0, 0), wing(WIDE, 0), wing(WIDE, DEEP), wing(0, DEEP)];
  const at = (y: number) => outline.map(([x, z]): Vec => [x, y, z]);

  b.use(0x8a8a8a);
  b.polygon([-40, 0, -35], at(HIGH - 0.35));
  b.use(TRIM, 0x808080);
  b.polygon([-40, 20, -35], at(LOW));

  // Glass all round the ground floor by the square, and a hall behind it.
  const inner = new Side(wing(0.3, 0.9), wing(WIDE - 0.9, 0.9));
  const turned = new Side(wing(WIDE - 0.9, 0.9), wing(WIDE - 0.9, 17));

  for (const side of [inner, turned]) {
    const bays = Math.round(side.length / 1.9);

    for (let i = 0; i < bays; i++) {
      const [u, v] = [(side.length * i) / bays, (side.length * (i + 1)) / bays];
      glass.bay(side.station(u), side.station(v), {
        bay: i,
        off: 0,
        foot: [-0.7, -0.7],
        head: [LOW, LOW],
        sill: -0.7,
        rise: 3.6,
        lookAt: PANE,
      });
      const shade = (i * 5) % 7;
      b.use(0x5c5c5c + shade * 0x050505, 0x7c7c7c + shade * 0x070707);
      panel(b, side, [u, v], [-0.7, LOW], -4.5);
    }

    b.use(0x6e6e6e, 0x383838);
    b.quad(
      side.at(1, -2, -9),
      side.at(0, 0.3, -0.62),
      side.at(side.length, 0.3, -0.62),
      side.at(side.length, -4.5, -0.62),
      side.at(0, -4.5, -0.62)
    );
  }

  b.use(RECESS, 0x303030);
  const beyond = new Side(wing(WIDE - 0.9, 17), wing(WIDE - 0.9, DEEP));
  panel(b, beyond, [0, beyond.length], [-1.4, LOW], 0);

  // The foot of the building under the glass.
  b.use(STONE);

  for (const side of [inner, turned])
    block(b, side, [0, side.length], [-1.6, -0.62], 0.3, { top: true });

  // The holes in the veil that let light through, low on the left.
  b.use(0xb8b8b8, 0xd0d0d0);

  for (let i = 1; i < 90; i++) {
    // Spread evenly, but in no pattern, and thinning out to the right.
    const u = 0.5 + ((i * 0.7549) % 1) * 9.5;
    const y = LOW + 0.3 + ((i * 0.5698) % 1) * (6.4 - u * 0.25);

    if (u > 5 && i % 2) continue;
    const lean = i % 3 ? 0.14 : -0.1;
    b.quad(
      square.at(u, -5, y),
      square.at(u, 0.32, y),
      square.at(u + 0.07, 0.32, y),
      square.at(u + 0.07 + lean, 0.32, y + 0.34),
      square.at(u + lean, 0.32, y + 0.34)
    );
  }

  wayIn(b, glass, HIGH);
}

/** Round a stair, in upright gold ribs. */
function ribbed(
  b: ModelBuilder,
  [x, z]: Place,
  radius: number,
  [start, end]: [number, number],
  [low, high]: [number, number],
  glow: number
) {
  const ribs = Math.round((Math.abs(end - start) * radius) / 0.42);

  const at = (share: number, out: number, y: number): Vec => {
    const turn = start + (end - start) * share;

    return [
      x + Math.cos(turn) * (radius + out),
      y,
      z + Math.sin(turn) * (radius + out),
    ];
  };

  for (let i = 0; i < ribs; i++) {
    const [l, m, r] = [i / ribs, (i + 0.45) / ribs, (i + 1) / ribs];

    for (const [p, q, out, tone, light] of [
      [l, m, 0.12, GOLD, glow >> 2],
      [m, r, 0, 0x6a6a6a, glow],
    ]) {
      b.use(tone, light & 0xff ? (light & 0xff) * 0x010101 : 0);
      b.quad(
        [x, (low + high) / 2, z],
        at(p, out, low),
        at(q, out, low),
        at(q, out, high),
        at(p, out, high)
      );
    }
  }
}

/** The way in from Wakefield Street, between the wing and the columns. */
function wayIn(b: ModelBuilder, glass: PaneBuilder, high: number) {
  // The stair by the square, and its plain foot.
  ribbed(b, [-20, -40.3], 3.5, [-1.85, -4.4], [4.7, 11.9], 0x50);
  b.use(GOLD, 0x484848);

  for (let i = 0; i < 6; i++) {
    const at = (k: number, y: number): Vec => {
      const turn = -1.85 - (2.55 * k) / 6;

      return [-20 + Math.cos(turn) * 3.4, y, -40.3 + Math.sin(turn) * 3.4];
    };

    b.quad(
      [-20, 2, -40.3],
      at(i, -0.8),
      at(i + 1, -0.8),
      at(i + 1, 4.7),
      at(i, 4.7)
    );
  }

  b.use(GOLD);
  b.polygon(
    [-20, 0, -40.3],
    Array.from({ length: 9 }, (_, i): Vec => {
      const turn = -1.85 - (2.55 * i) / 8;

      return [-20 + Math.cos(turn) * 3.6, 11.9, -40.3 + Math.sin(turn) * 3.6];
    })
  );

  // The one by the street, behind the same ribs, with its landings lit.
  const stair: Place = [-37.6, 1.2];
  const [from0, to] = [1.5, 4.1];
  ribbed(b, stair, 4.3, [to, from0], [0.3, 11.6], 0x90);

  const round = (radius: number, y: number) =>
    Array.from({ length: 9 }, (_, i): Vec => {
      const turn = from0 + ((to - from0) * i) / 8;

      return [
        stair[0] + Math.cos(turn) * radius,
        y,
        stair[1] + Math.sin(turn) * radius,
      ];
    });

  for (const [low, top, tone] of [
    [-1.6, 0.3, DARK],
    [3.9, 4.1, BRONZE],
    [7.7, 7.9, BRONZE],
    [11.6, 12.3, GOLD],
  ]) {
    b.use(tone);
    b.loft([round(4.46, low), round(4.46, top)], { caps: false, ring: false });
  }

  b.use(GOLD);
  b.polygon(
    [stair[0], 0, stair[1]],
    [[stair[0], 12.3, stair[1]], ...round(4.46, 12.3)]
  );

  // A dark wall runs out to the street between that and the doors.
  const [near, far] = [wing(1.6, 31), wing(1.6, 43.5)];
  b.use(BRONZE);
  b.slab(
    [
      [near[0], -1.6, near[1]],
      [far[0], -1.6, far[1]],
      [far[0], 13.8, far[1]],
      [near[0], 12.2, near[1]],
    ],
    [-0.9135 * 0.5, 0, -0.4069 * 0.5]
  );

  // The woven banner down it, in its darks and lights.
  const banner = new Side(near, far);

  for (const [low, top, tone] of [
    [3.4, 6.4, 0x5e5e5e],
    [6.4, 9.6, 0x7e7e7e],
    [9.6, 12.9, 0x9a9a9a],
  ]) {
    b.use(tone, 0x1a1a1a);
    panel(b, banner, [9.6, 12], [low, top], 0.54);
  }

  // The doors, set back from the veil, under a canopy.
  const doors = new Side(wing(7.1, 33), wing(1.9, 33));

  for (let i = 0; i < 3; i++) {
    const [u, v] = [(doors.length * i) / 3, (doors.length * (i + 1)) / 3];
    glass.bay(doors.station(u), doors.station(v), {
      bay: i,
      off: 0.2,
      foot: [-0.6, -0.6],
      head: [8.4, 8.4],
      sill: -0.6,
      rise: 3,
      lookAt: PANE,
    });
  }

  b.use(0x666666, 0x969696);
  panel(b, doors, [0, doors.length], [-0.6, 8.4], 0.05);
  b.use(VEIL, 0x4a4a4a);
  panel(b, doors, [0, doors.length], [8.4, high - 1.4], 0.2);
  b.use(TRIM, 0x606060);
  block(b, doors, [0, doors.length], [3.5, 3.75], 2.6, {
    top: true,
    foot: true,
  });
  b.use(STONE);
  block(b, doors, [-0.2, doors.length], [-1.6, -0.6], 1.6, { top: true });
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();

  oldBuilding(b);
  portico(b);
  newWing(b, glass);

  return { solid: b.build(), glass: glass.build() };
}

export const townHall: Civic = {
  id: "town-hall",
  name: "Wellington Town Hall",
  osm: 190555301,
  site: [1748838.1, 5427590.5, 2.4],
  gone: SCAFFOLDS,
  create,
};
