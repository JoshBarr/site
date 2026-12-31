import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { course, moved, sashes } from "./cubaParts";
import type { Elevation, Opening, Span } from "./elevation";
import { footway, fronts, strut } from "./ghuzneeParts";
import { around, patch } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import { deck, sides } from "./southCubaParts";
import { returns, shopRow } from "./upperCubaParts";
import type { Civic } from "./types";

// Morgan's Buildings on the corner of Cuba and Vivian Streets (Llewellyn Piper,
// 1922), three storeys of painted brick with a door across the corner, and the
// restaurant Ombra on the ground floor.
//
// The council's block is behind them, with the stair on its roof. The fronts
// are off Heritage New Zealand's photos of the corner by Chris Horwell (2021)
// and from before its new windows (2009): the piers, the panels, the round
// bosses, the rods and Ombra's boards. Their sizes are from the council's
// aerial photos (2022).
//
// Guessed: the ground floor's glass towards the east end of Vivian Street, and
// what's behind it.

const WALL = 0x828282;
const BRICK = 0x787878;
const PALE = 0xa6a6a6;
const DISC = 0x888888;
const STEEL = 0x3c3c3c;
const BOARD = 0x444444;
const RED = 0x5a5a5a;

/** The walls: along Vivian Street, across the corner, along Cuba Street. */
const LINE: Place[] = [
  [11.1, -1.1],
  [-4, -7.85],
  [-6.3, -7.05],
  [-9.4, -0.1],
];

const TOP = 13.82;
const REACH = 2.7;
const EDGE: Span = [3.62, 4.24];

/** Each floor's windows, sill and head. */
const LOWER: Span = [6.2, 8.25];
const UPPER: Span = [10.35, 11.95];

const vivian = (u: number) => -0.5 + u * 0.025;
const cuba = (u: number) => 0.02 + u * 0.04;

interface Bay {
  /** From pier to pier. */
  u: Span;
  windows: readonly Span[];
}

interface Street {
  /** Its brick piers. */
  piers: readonly Span[];
  bays: readonly Bay[];
  /** Where the canopy's rods meet the wall. */
  rods: readonly number[];
}

const VIVIAN: Street = {
  piers: [
    [0, 0.68],
    [5.68, 6.34],
    [10.32, 10.98],
    [15.96, 16.63],
  ],
  bays: [
    {
      u: [0.68, 5.68],
      windows: [
        [0.78, 3],
        [3.36, 5.58],
      ],
    },
    {
      u: [6.34, 10.32],
      windows: [
        [6.44, 8.16],
        [8.5, 10.22],
      ],
    },
    {
      u: [10.98, 15.96],
      windows: [
        [11.08, 13.28],
        [13.66, 15.86],
      ],
    },
  ],
  rods: [0.36, 3.2, 6, 8.33, 10.65, 13.47, 16.26],
};

const CUBA: Street = {
  piers: [
    [0, 0.78],
    [7.02, 7.73],
  ],
  bays: [
    {
      u: [0.78, 7.02],
      windows: [
        [0.88, 3.72],
        [4.08, 6.92],
      ],
    },
  ],
  rods: [0.4, 3.9, 7.36],
};

const SPLAY: Street = {
  piers: [
    [0, 0.66],
    [2.01, 2.67],
  ],
  bays: [{ u: [0.66, 2.01], windows: [[0.7, 1.97]] }],
  rods: [0.36, 2.31],
};

/** A panel in a frame of brick, and the paler field round it. */
function spandrel(wall: Elevation, [l, r]: Span) {
  const { b } = wall;
  const inset = Math.min(0.36, (r - l) * 0.16);
  b.use(PALE);
  wall.block([l + 0.02, r - 0.02], [8.5, 10.12], 0.03);
  b.use(BRICK);
  wall.block([l + inset, r - inset], [8.76, 9.86], 0.07);
  b.use(PALE);
  wall.block([l + inset * 1.9, r - inset * 1.9], [9.02, 9.6], 0.1);
}

/** The long panel in the parapet: its corners notched, three bosses on it. */
function name(wall: Elevation, [l, r]: Span) {
  const { b } = wall;
  b.use(PALE);
  wall.block([l + 0.38, r - 0.38], [12.56, 13.24], 0.05);
  wall.block([l + 0.24, r - 0.24], [12.7, 13.1], 0.054);
  b.use(DISC);

  for (const k of [-1, 0, 1])
    wall.disc((l + r) / 2 + k * (r - l) * 0.2, 12.9, 0.17, 0.1, {
      sides: 10,
      back: 0.05,
    });
}

function storeys(wall: Elevation, glass: PaneBuilder, street: Street) {
  const { b, length } = wall;
  const long = street !== SPLAY;

  const holes = street.bays.flatMap(({ windows }) =>
    [LOWER, UPPER].flatMap((y) => windows.map((u): Opening => ({ u, y })))
  );

  b.use(WALL);
  wall.skin([0, length], [3.72, TOP], 0, holes, -0.24);

  for (const [i, hole] of holes.entries()) {
    sashes(wall, glass, hole, {
      v: -0.17,
      paint: STEEL,
      meet: 0.68,
      across: long ? (hole.u[1] - hole.u[0] > 2.5 ? 4 : 3) : 1,
      lit: 0.4,
      glow: 0x7c,
      seed: i * 13 + Math.round(length * 3),
      frame: 0.08,
    });
    b.use(STEEL);
    wall.block([hole.u[0], hole.u[1]], [hole.y[0] - 0.07, hole.y[0]], 0.05);
  }

  for (const { u, windows } of street.bays) {
    spandrel(wall, u);
    b.use(PALE);

    // The pale pier between two windows.
    if (windows.length > 1)
      for (const y of [LOWER, UPPER])
        wall.block(
          [windows[0][1] + 0.05, windows[1][0] - 0.05],
          [y[0], y[1]],
          0.04,
          0,
          "upright"
        );

    // Over the top windows, a row of small blocks under a ledge.
    b.use(DISC);
    wall.row([u[0] + 0.06, u[1] - 0.06], [11.99, 12.12], 0.15, 0.3, 0.14, 0);
    b.use(PALE);
    wall.moulding(u, [
      [0, 12.12],
      [0.18, 12.14],
      [0.18, 12.22],
      [0.06, 12.26],
      [0.06, 12.46],
      [0, 12.48],
    ]);

    if (long) name(wall, u);

    // The sill's course under the lower ones.
    b.use(WALL);
    wall.block(u, [6.02, 6.12], 0.08);
  }

  for (const pier of street.piers) {
    const middle = (pier[0] + pier[1]) / 2;
    b.use(BRICK);
    wall.block(pier, [5.74, 12.2], 0.1, 0, "upright");
    // A cap that hangs down over its head, and a panelled block at its foot.
    b.use(PALE);
    wall.block(around(middle, 0.26), [11.86, 12.76], 0.19);
    wall.block(around(middle, 0.34), [12.32, 12.62], 0.24);
    wall.block(around(middle, 0.3), [4.6, 6.06], 0.16);
    b.use(WALL);
    wall.block(around(middle, 0.15), [5.72, 5.96], 0.18);
  }

  // Small blocks along under the coping.
  b.use(PALE);
  wall.row(
    [0.14, length - 0.14],
    [13.4, 13.58],
    0.1,
    long ? 1.28 : 1.6,
    0.3,
    0
  );

  for (const u of street.rods) {
    b.use(DISC);
    wall.disc(u, 5.36, 0.29, 0.25, { sides: 14, back: 0.05 });
    b.use(PALE);
    strut(wall, [u, 5.36, 0.24], [u, EDGE[1] - 0.04, REACH - 0.62], 0.03);
  }
}

/** The dark board round the canopy's edge, its roof and its bulbs. */
function canopy(b: ModelBuilder, walls: readonly Elevation[]) {
  const line = moved(LINE, 0.28);
  const edge = moved(LINE, REACH);
  b.use(0x5e5e5e);
  deck(b, line, edge, [EDGE[1] - 0.1, EDGE[1] - 0.2]);
  b.use(0x8a8a8a);
  deck(b, line, edge, [EDGE[0] + 0.12, EDGE[0] + 0.06], false);
  b.use(BOARD);
  course(
    b,
    [LINE[0], ...edge, LINE[3]],
    [
      [-0.06, EDGE[0]],
      [0, EDGE[0]],
      [0, EDGE[1] - 0.08],
      [0.06, EDGE[1] - 0.06],
      [0.06, EDGE[1]],
      [-0.06, EDGE[1]],
      [-0.06, EDGE[0]],
    ],
    { caps: false }
  );

  const out = REACH - 0.28;

  for (const [i, wall] of walls.entries()) {
    const from = i ? 0 : 0.2;
    const to = wall.length - (i === 2 ? 0.2 : 0);
    // Ribs between its panels.
    b.use(0x525252);
    wall.row(
      [from, to],
      [EDGE[0] + 0.02, EDGE[1] - 0.09],
      out + 0.024,
      1.3,
      0.06
    );
    b.use(0x808080, 0xffffff);
    const n = Math.max(1, Math.round((to - from) / 0.95));

    for (let k = 0; k <= n; k++) {
      const u = from + ((to - from) * k) / n;
      wall.block(
        around(u, 0.045),
        [EDGE[0] - 0.16, EDGE[0] - 0.06],
        out - 0.12,
        out - 0.21
      );
    }
  }
}

/** The tall sign on Cuba Street, a disc on top of it. */
function banner(wall: Elevation) {
  const { b } = wall;
  const u = 0.42;
  const [near, far]: Span = [0.5, 1.16];
  b.use(0x505050);
  wall.block(around(u, 0.11), [6.55, 11], far, near);

  for (const y of [7.4, 10.2])
    wall.block(around(u, 0.03), around(y, 0.03), near, 0.1);

  for (const face of sides(wall, u, 0.12, [near, far])) {
    const middle = face.length / 2;
    b.use(0x505050);
    face.disc(middle, 11.42, 0.66, 0.02, { sides: 20, back: -0.12 });
    b.use(0x686868);
    face.disc(middle, 11.42, 0.6, 0.028, { sides: 20 });
    patch(face, [0.04, face.length - 0.04], [6.6, 10.86], 0.01);
  }
}

/** The ground floor: brick and leaded glass, and the door on the corner. */
function ground(
  [east, corner, west]: readonly Elevation[],
  glass: PaneBuilder
) {
  const { b } = east;

  const options = {
    top: 3.42,
    line: 2.7,
    up: 3.72,
    tone: RED,
    frame: 0x6c6c6c,
    riser: 0.95,
  };

  shopRow(
    east,
    glass,
    [
      { u: [0.8, 1.9], door: true, over: 1 },
      { u: [2.1, 5.6], across: 4, over: 6, show: "tables" },
      { u: [6.4, 10.25], across: 4, over: 6, show: "tables" },
      { u: [11.05, 15.9], across: 5, over: 8, show: "tables" },
    ],
    { ...options, foot: vivian, seed: 3 }
  );
  shopRow(
    west,
    glass,
    [
      { u: [0.85, 3], across: 2, over: 3, show: "tables" },
      { u: [3.2, 6.95], across: 4, over: 5, show: "tables" },
    ],
    { ...options, foot: cuba, riser: 0.8, seed: 11 }
  );
  shopRow(corner, glass, [{ u: [0.62, 2.05], door: true, over: 2 }], {
    ...options,
    foot: () => 0,
    frame: STEEL,
    seed: 17,
  });

  // The joinery under each window, in panels.
  for (const [wall, bays, foot, riser] of [
    [
      east,
      [
        [2.1, 5.6],
        [6.4, 10.25],
        [11.05, 15.9],
      ],
      vivian,
      0.95,
    ],
    [
      west,
      [
        [0.85, 3],
        [3.2, 6.95],
      ],
      cuba,
      0.8,
    ],
  ] as const)
    for (const [l, r] of bays) {
      const low = Math.max(foot(l), foot(r)) + 0.32;
      const high = low - 0.32 + riser;
      b.use(0x868686);
      wall.block([l, r], [low, high], 0.04);
      b.use(0x6c6c6c);
      const n = Math.round((r - l) / 0.62);

      for (let i = 0; i < n; i++)
        patch(
          wall,
          around(l + ((r - l) * (i + 0.5)) / n, 0.22),
          [low + 0.1, high - 0.1],
          0.045
        );
      b.use(0x7c7c7c);
      wall.block([l - 0.03, r + 0.03], [high - 0.03, high + 0.05], 0.09);
    }

  // Pale at the corner over the brick, with a dark board each side of the door.
  for (const [wall, spans] of [
    [
      corner,
      [
        [0, 0.56],
        [2.11, 2.67],
      ],
    ],
    [east, [[15.98, 16.63]]],
    [west, [[0, 0.76]]],
  ] as const)
    for (const span of spans) {
      b.use(PALE);
      wall.block(span, [1.5, 3.62], 0.03, 0, "upright");
    }

  for (const u of [0.3, 2.37]) {
    b.use(0x505050);
    corner.block(around(u, 0.18), [1.52, 3.5], 0.07);
  }

  // The stone step.
  b.use(0x808080);
  corner.block([0.5, 2.17], [-0.3, 0.03], 0.1);
}

export const morganBuildings: Civic = {
  id: "morgan-buildings",
  name: "Morgan’s Buildings",
  osm: 254945190,
  site: [1748616.5, 5426981.6, 13.4],
  joined: true,
  // The council's own verandah over both footpaths.
  gone: [{ outline: footway(LINE, 3.5), high: 4.6 }],
  create() {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    const walls = fronts(b, LINE);
    const [east, corner, west] = walls;
    storeys(east, glass, VIVIAN);
    storeys(corner, glass, SPLAY);
    storeys(west, glass, CUBA);
    returns(east, WALL, [-1, TOP]);
    returns(west, WALL, [-1, TOP]);

    const face = moved(LINE, 0.28);
    b.use(PALE);
    // The band the rods are fixed to, then the coping.
    course(b, face, [
      [0, 5],
      [0.07, 5.02],
      [0.07, 5.14],
      [0.04, 5.16],
      [0.04, 5.56],
      [0.1, 5.6],
      [0.1, 5.72],
      [0, 5.76],
    ]);
    course(
      b,
      face,
      [
        [0, 13.56],
        [0.12, 13.62],
        [0.14, TOP],
        [-0.5, TOP + 0.02],
      ],
      { back: -0.3 }
    );
    b.use(WALL);
    corner.block([0.95, 1.72], [TOP, 14.14], 0.05, -0.4);

    b.use(PALE);

    for (const [text, y] of [
      ["MORGAN'S", 13.17],
      ["BUILDINGS", 12.82],
    ] as const)
      corner.letters(text, [corner.length / 2, y, 0.005], 0.28, {
        depth: 0.05,
        weight: 0.18,
      });

    canopy(b, walls);
    banner(west);
    ground(walls, glass);

    return { solid: b.build(), glass: glass.build() };
  },
};
