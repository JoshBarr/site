import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { filling, folded, ribs } from "./abelSmithParts";
import { sheet as level } from "./axes";
import { course, moved, sashes } from "./cubaParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { fronts, PROUD, shopWindow } from "./ghuzneeParts";
import { around, patch } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import { wire } from "./teAroParts";
import type { Civic } from "./types";

// The old dry cleaner's at 240 Cuba Street, on the corner of Abel Smith
// Street: one low storey under a folded iron board as tall as its walls, with
// 55 MIN DRY CLEANING & PRESSERS painted all the way round. From about 2010 a
// bar called Laundry kept the board, and it's been empty since.
//
// The whole building's here, as the council's block has a flat roof on it. The
// street sides and the yard are off two letting agents' photos (2025), and the
// widths off the council's aerial photos (2022).
//
// Guessed: how the roof falls behind the board, and the yard's far corner.

const GREEN = 0x7a7a7a;
const IRON = 0x686868;
const RIB = 0x575757;
const BLUE = 0x565656;
const WHITE = 0xacacac;
const BACK = 0x909090;
const YARD = 0x606060;

/** The street walls, from the yard's end round to next door. */
const LINE: Place[] = [
  [-6.75, 1.72],
  [3.42, 6.28],
  [5.45, 5.6],
  [8.27, -0.75],
];

const FAR: Place = [-3.3, -6.15];

/** What the council has in the yard: the fence, as solid as a shed. */
const YARD_BLOCK: Place[] = [
  [-7.2, -7.9],
  [-10.8, -0.3],
  [-6.5, 1.8],
  [-3.1, -5.9],
];

const FOOT = 2.8;
const FOLD = 4.33;
const TOP = 5.36;

/** How far out the board is: most at its fold. */
const out = (y: number) =>
  y < FOLD
    ? 0.1 + ((y - FOOT) / (FOLD - FOOT)) * 0.32
    : 0.42 - ((y - FOLD) / (TOP - FOLD)) * 0.34;

const rect = ([l, r]: Span, [low, high]: Span): Span[] => [
  [l, low],
  [r, low],
  [r, high],
  [l, high],
];

const circle = (u: number, y: number, radius: number, sides = 18): Span[] =>
  Array.from({ length: sides }, (_, i): Span => {
    const angle = ((i + 0.5) / sides) * Math.PI * 2;

    return [u + Math.cos(angle) * radius, y + Math.sin(angle) * radius];
  });

/** The board round all three sides, its ribs, and what's painted on it. */
function board(b: ModelBuilder, walls: readonly Elevation[]) {
  b.use(IRON);
  course(b, moved(LINE, PROUD), [
    [0, FOOT],
    [0.1, FOOT],
    [0.42, FOLD],
    [0.08, TOP],
  ]);
  b.use(WHITE);
  course(
    b,
    moved(LINE, PROUD),
    [
      [0.1, TOP - 0.02],
      [0.1, TOP + 0.06],
      [-0.02, TOP + 0.06],
    ],
    { caps: false }
  );
  b.use(BACK);
  course(
    b,
    moved(LINE, PROUD),
    [
      [-0.02, TOP + 0.06],
      [-0.02, 3],
    ],
    { caps: false }
  );

  for (const wall of walls) {
    const n = Math.round(wall.length / 0.24);
    b.use(RIB);

    for (let i = 0; i < n; i++)
      folded(
        wall,
        [rect(around((wall.length * (i + 0.5)) / n, 0.035), [FOOT, TOP])],
        FOLD,
        out,
        0.01
      );
  }

  const [side, corner, front] = walls;
  roundel(side, 1.65, 0.74);
  roundel(corner, corner.length / 2, 0.84);
  b.use(WHITE);

  for (const [wall, first, second] of [
    [side, [3.4, 9.55], [3.5, 8.95]],
    [front, [0.35, 6.3], [0.45, 5.8]],
  ] satisfies [Elevation, Span, Span][])
    folded(
      wall,
      [
        ...filling("DRY CLEANING", first, 4.46, 0.72, 0.23),
        ...filling("& PRESSERS", second, 3.42, 0.72, 0.23),
      ],
      FOLD,
      out,
      0.022
    );
}

/** How long it took them, in a ring. */
function roundel(wall: Elevation, u: number, radius: number) {
  const y = FOLD - 0.2;
  const { b } = wall;

  const paint = (tone: number, shapes: Span[][], lift: number) => {
    b.use(tone);
    folded(wall, shapes, FOLD, out, lift);
  };

  paint(0x3c3c3c, [circle(u, y, radius)], 0.022);
  paint(0x9c9c9c, [circle(u, y, radius * 0.82)], 0.032);
  paint(
    0x4e4e4e,
    [
      ...filling(
        "55",
        [u - radius * 0.6, u + radius * 0.6],
        y - radius * 0.1,
        radius * 0.72,
        0.24
      ),
      ...filling(
        "MIN",
        [u - radius * 0.5, u + radius * 0.5],
        y - radius * 0.56,
        radius * 0.34,
        0.26
      ),
    ],
    0.042
  );
}

/** A shop window over a boarded sill, small panes along its head. */
function display(
  wall: Elevation,
  glass: PaneBuilder,
  u: Span,
  across: number,
  foot: number,
  seed: number
) {
  const { b } = wall;
  const sill = foot + 0.72;
  shopWindow(
    wall,
    glass,
    { u, y: [sill, 2.08] },
    {
      v: -0.12,
      frame: BLUE,
      across,
      show: "nothing",
      glow: 0x24,
      seed,
    }
  );
  sashes(
    wall,
    glass,
    { u, y: [2.16, FOOT] },
    {
      v: -0.12,
      paint: BLUE,
      meet: 0,
      across,
      lit: 0,
      frame: 0.05,
    }
  );
  b.use(BLUE);
  wall.block([u[0] - 0.02, u[1] + 0.02], [2.06, 2.18], -0.04, -0.24);
  patch(wall, u, [foot - 0.7, sill + 0.03], 0.015);
  ribs(wall, u, () => [foot - 0.2, sill], 0x4a4a4a, {
    every: 0.14,
    wide: 0.02,
    v: 0.024,
  });
  b.use(0x6c6c6c);
  wall.block([u[0] - 0.03, u[1] + 0.03], [sill, sill + 0.05], 0.06, -0.12);
}

function streetWalls(walls: readonly Elevation[], glass: PaneBuilder) {
  const [side, corner, front] = walls;
  const { b } = side;

  const [small, big]: [Span[], Span] = [
    [
      [1.6, 2.42],
      [3.72, 4.55],
    ],
    [7, 10.6],
  ];

  const upright = (u: Span): Opening => ({ u, y: [0.86, FOOT] });
  const tall = (u: Span): Opening => ({ u, y: [0.2, FOOT] });
  const splay: Span = [corner.length * 0.24, corner.length * 0.76];

  const [left, door, right]: Span[] = [
    [0.62, 2.4],
    [2.5, 3.72],
    [4.42, 6.1],
  ];

  b.use(GREEN);
  side.skin(
    [0, side.length],
    [-1.4, 3],
    0,
    [...small.map(upright), tall(big)],
    -0.24
  );
  corner.skin([0, corner.length], [-1.4, 3], 0, [tall(splay)], -0.24);
  front.skin(
    [0, front.length],
    [-1.4, 3],
    0,
    [tall(left), { u: door, y: [-0.4, FOOT] }, tall(right)],
    -0.24
  );

  for (const u of small) {
    sashes(side, glass, upright(u), {
      v: -0.14,
      paint: BLUE,
      meet: 0.62,
      lit: 0,
      frame: 0.09,
    });
    b.use(BLUE);
    side.surround({ u, y: [0.86, FOOT - 0.06] }, 0.09, 0.03);
    side.block([u[0] - 0.12, u[1] + 0.12], [0.76, 0.86], 0.08);
  }

  display(side, glass, big, 3, -0.3, 1);
  display(corner, glass, splay, 1, -0.38, 2);
  display(front, glass, left, 2, -0.42, 3);
  display(front, glass, right, 2, -0.46, 4);

  // The way in, and the panel past the last window.
  sashes(
    front,
    glass,
    { u: door, y: [-0.42, 2] },
    {
      v: -0.2,
      paint: 0x747474,
      meet: 0.3,
      across: 2,
      lit: 0,
      frame: 0.12,
    }
  );
  sashes(
    front,
    glass,
    { u: door, y: [2.1, FOOT] },
    {
      v: -0.2,
      paint: BLUE,
      meet: 0,
      lit: 0,
    }
  );
  b.use(BLUE);
  front.block(door, [1.98, 2.12], -0.08, -0.24);
  patch(front, [6.16, front.length - 0.1], [-0.9, FOOT], 0.016);
}

/** The iron wall on the yard, with its door under a lean-to. */
function yardWall(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;

  const [door, sash]: Opening[] = [
    { u: [3.7, 4.55], y: [0.3, 2.35] },
    { u: [5.75, 6.75], y: [1.1, 2.85] },
  ];

  b.use(YARD);
  wall.skin([0, length], [-0.8, 3.25], 0, [door, sash], -0.2);

  for (const [span, y] of [
    [
      [0, 3.6],
      [0, 3.2],
    ],
    [
      [4.65, 5.6],
      [0, 3.2],
    ],
    [
      [5.6, 6.9],
      [0, 0.95],
    ],
    [
      [6.9, length],
      [0, 3.2],
    ],
  ] satisfies [Span, Span][])
    ribs(wall, span, () => y, 0x4e4e4e, { every: 0.2, wide: 0.05 });

  sashes(wall, glass, door, {
    v: -0.08,
    paint: 0x9c9c9c,
    meet: 0.42,
    across: 2,
    lit: 0,
    frame: 0.12,
  });
  sashes(wall, glass, sash, {
    v: -0.06,
    paint: 0x9c9c9c,
    grid: [3, 4],
    lit: 0,
    frame: 0.07,
  });
  b.use(0x4c4c4c);
  wall.surround(sash, 0.14, 0.06);
  wall.block([5.55, 6.95], [0.96, 1.1], 0.08);
  wall.surround(door, 0.08, 0.04);

  b.use(0x4c4c4c);
  wall.block([-0.1, length + 0.1], [3.12, 3.24], 0.14);

  // The lean-to, and its three brackets.
  b.use(0x747474);
  wall.moulding(
    [1.3, 5.45],
    [
      [0, 2.55],
      [0.95, 2.4],
      [0.95, 2.52],
      [0, 2.75],
    ]
  );

  for (const u of [1.6, 3.4, 5.2])
    wire(b, wall.at([u, 2.05, 0]), wall.at([u, 2.42, 0.8]), 0.025);
}

/** From the yard's wall straight towards Cuba Street. */
const WAY: Place = [0.916, 0.4015];

/** Iron falling from the board to the yard. */
function roof(b: ModelBuilder) {
  const near = LINE[0];

  const raised = ([x, z]: Place, over = 0): Vec => [
    x,
    3.24 + 0.122 * ((x - near[0]) * WAY[0] + (z - near[1]) * WAY[1]) + over,
    z,
  ];

  const edge = moved(LINE, PROUD - 0.04);
  b.use(0x8c8c8c);
  level(
    b,
    [...edge, FAR].map((p) => raised(p))
  );

  // Its ribs, each from the yard to where the board stops it.
  b.use(0x7a7a7a);
  const n = 20;

  for (let i = 1; i < n; i++) {
    const t = i / n;
    const reach = 11 + 1.6 * Math.min(t / 0.156, 1);

    const spot = (across: number, down: number): Vec =>
      raised(
        [
          near[0] + (FAR[0] - near[0]) * (t + across) + WAY[0] * down,
          near[1] + (FAR[1] - near[1]) * (t + across) + WAY[1] * down,
        ],
        0.014
      );

    level(b, [
      spot(-0.005, 0),
      spot(0.005, 0),
      spot(0.005, reach),
      spot(-0.005, reach),
    ]);
  }

  // Struts that hold the board up, and a flue.
  b.use(0x9a9a9a);

  for (const [i, at] of [
    [0, 2.2],
    [0, 5.6],
    [0, 9],
    [2, 2.4],
    [2, 5],
  ]) {
    const wall = new Elevation(b, edge[i], edge[i + 1]);
    const foot = wall.place(at, -1.5);
    wire(b, wall.at([at, TOP - 0.15, -0.04]), raised(foot, 0.02), 0.045);
  }

  b.sides = 6;
  b.cylinder([-2.3, 3.5, 2.6], [-2.3, 6, 2.6], 0.13);
  b.sides = 8;
}

/** The boarded fence round the yard. */
function fence(b: ModelBuilder) {
  const line: Place[] = [
    [-7.2, -7.6],
    [-10.35, -0.3],
    [-6.85, 1.66],
  ];

  for (const [i, end] of line.slice(1).entries()) {
    const wall = new Elevation(b, line[i], end);
    const high = i ? 2 : 1.95;
    b.use(GREEN);
    wall.block([0, wall.length], [-0.8, high], 0.04, -0.04);
    wall.face(
      [
        [0, -0.8, -0.04],
        [wall.length, -0.8, -0.04],
        [wall.length, high, -0.04],
        [0, high, -0.04],
      ],
      [0, 0, -1]
    );
    ribs(wall, [0, wall.length], () => [0.1, high - 0.08], 0x626262, {
      every: 0.2,
      wide: 0.02,
      v: 0.052,
    });
    b.use(GREEN);

    for (const y of [0.45, 1.6])
      wall.block([0, wall.length], [y, y + 0.09], 0.09, 0.04);
  }
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const walls = fronts(b, LINE);

  streetWalls(walls, glass);
  board(b, walls);
  yardWall(new Elevation(b, FAR, LINE[0]), glass);
  roof(b);
  fence(b);

  return { solid: b.build(), glass: glass.build() };
}

export const dryCleaners: Civic = {
  id: "dry-cleaners",
  name: "Dry Cleaning & Pressers, 240 Cuba Street",
  osm: 252076932,
  site: [1748526.5, 5426855.6, 16.3],
  instead: "building",
  joined: true,
  gone: [
    {
      outline: [[-7.1, 1.9], [3.4, 6.7], [5.8, 6], [8.7, -0.8], FAR],
      high: 5.5,
    },
    { outline: YARD_BLOCK, high: 3 },
  ],
  create,
};
