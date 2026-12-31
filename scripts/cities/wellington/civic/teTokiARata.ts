import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, type Span } from "./elevation";
import { rod } from "./majesticCentre";
import { around, bar, patch } from "./officeFronts";
import { flat, type Place } from "./plan";
import { type Look, PaneBuilder } from "./shapes";
import type { Civic } from "./types";
import { roll } from "./weathered";

// Te Toki a Rata, the long dark biology building along Kelburn Parade, by
// Warren and Mahoney, 2018. One tall floor behind black fins runs the length of
// it, over glass at one end, a stone wall at the door, and a gap where the
// service road goes through underneath on white columns.
//
// The fronts, the stepped glass boxes, the louvres and the courtyard are off
// the photos with its award from the Institute of Architects, the shape from
// the west off RLB's photo from the air. Every wall's place and height, the
// roofs, flues and solar panels, and the sides towards Laby are measured off
// the council's textured model of 2022, which has the gap filled in.
//
// Guessed: how far back the ground floor stands beside the gap, where the fins
// fall, the lowest floors down the bank, and which rooms are lit.

const METAL = 0x424242;
const FIN = 0x3a3a3a;
const EDGE = 0x5a5a5a;
const SOFFIT = 0x5c5c5c;
const ROOF = 0x9c9c9c;
const DEEP = 0x909090;
const COLUMN = 0xc0c0c0;
const STONE = 0x505050;
const PANEL = 0x9a9a9a;
const JOINT = 0x6a6a6a;
const BASE = 0x5e5e5e;
const STEEL = 0xb8b8b8;

/** Clear, with a good deal of sky in it. */
const CLEAR: Look = { tone: 0.06, day: 0.66, night: 0.12, mesh: 0 };

const TOP = 13.7;

/** The underside of the long floor. */
const UNDER = 6.6;

interface Glazing {
  v?: number;
  /** How wide a pane is, and how tall. */
  pane?: number;
  rise?: number;
  room?: number;
  lit?: number;
  glow?: number;
  seed: number;
}

/** A long wall of glass, lit room by room. */
function glazed(
  wall: Elevation,
  glass: PaneBuilder,
  [l, r]: Span,
  y: Span,
  {
    v = 0,
    pane = 1.35,
    rise = 0,
    room = 5.4,
    lit = 0.62,
    glow = 0xa8,
    seed,
  }: Glazing
) {
  const rooms = Math.max(1, Math.round((r - l) / room));
  const wide = (r - l) / rooms;

  for (let i = 0; i < rooms; i++)
    wall.glaze(
      glass,
      { u: [l + wide * i, l + wide * (i + 1)], y },
      {
        v,
        across: Math.max(1, Math.round(wide / pane)),
        rise,
        seed: seed + i * 3,
        lit,
        glow,
        behind: 0x36 + Math.round(roll(seed + i) * 3) * 4,
        look: CLEAR,
      }
    );
}

/** Black blades down a front, as close or as far apart as chance has them. */
function fins(
  wall: Elevation,
  [l, r]: Span,
  [low, high]: Span,
  seed: number,
  every = 0.72
) {
  wall.b.use(FIN);

  for (let u = l, i = 0; u < r; i++) {
    const chance = roll(seed * 13 + i * 3);
    const drop = chance > 0.6 ? 0.35 : 0;

    wall.block([u, u + 0.07], [low - drop, high], 0.42, 0.08, "upright");
    u += every * (0.35 + 1.3 * roll(seed * 7 + i * 5));
  }
}

interface Floor {
  /** Where the windows' heads are at each end, for they slope. */
  heads: Span;
  sill?: number;
  under?: number;
  glass?: Span;
  seed: number;
  blades?: boolean;
  lit?: number;
}

/** The long floor: a deep dark fascia, a band of windows, and a dark sill. */
function floor(
  wall: Elevation,
  glass: PaneBuilder,
  {
    heads: [left, right],
    sill = 8.15,
    under = UNDER,
    glass: span = [0, wall.length],
    seed,
    blades = false,
    lit,
  }: Floor
) {
  const { b, length } = wall;
  const high = Math.max(left, right);

  glazed(wall, glass, span, [sill, high], { v: -0.12, seed, lit });

  b.use(METAL);

  wall.face(
    [
      [0, left, 0.08],
      [length, right, 0.08],
      [length, TOP, 0.08],
      [0, TOP, 0.08],
    ],
    [0, 0, 1]
  );

  bar(wall, [0, length], [under, sill], 0.08, -0.4);

  if (span[0] > 0.05) patch(wall, [0, span[0]], [sill, high], 0);

  if (span[1] < length - 0.05) patch(wall, [span[1], length], [sill, high], 0);

  b.use(EDGE);
  bar(wall, [0, length], [TOP - 0.06, TOP + 0.08], 0.13, -0.25);

  if (blades) {
    fins(wall, [0.1, length - 0.1], [under - 0.1, TOP - 0.25], seed);

    return;
  }

  // Seams in the plain ones.
  b.use(FIN);

  for (let u = 1.4; u < length - 0.5; u += 2.7) {
    patch(wall, [u, u + 0.06], [high, TOP - 0.1], 0.1);
    patch(wall, [u, u + 0.06], [under, sill], 0.1);
  }
}

/** A round white column. */
function column(
  b: ModelBuilder,
  [x, z]: Place,
  [low, high]: Span,
  radius = 0.34
) {
  b.use(COLUMN);
  b.sides = 10;
  b.cylinder([x, low, z], [x, high, z], radius);
  b.sides = 8;
}

/** A floor or roof whose edge can be seen whole from `middle`. */
function spread(
  b: ModelBuilder,
  middle: Place,
  edge: readonly Place[],
  y: number,
  up = true
) {
  edge.forEach((p, i) =>
    flat(b, [middle, p, edge[(i + 1) % edge.length]], y, up)
  );
}

const wallOf = (b: ModelBuilder, from: Place, to: Place) =>
  new Elevation(b, from, to);

/** The stepped front's line along the road, and where its boxes stand out. */
const STEPPED: [Place, Place] = [
  [-18.1, 12.6],
  [-33.9, 72],
];

const BOXES: readonly Span[] = [
  [-7.3, 0],
  [5.8, 9.5],
  [12.3, 16.1],
  [23.1, 26.8],
  [30.5, 36],
  [42.8, 52],
];

/** How far out they are. */
const OUT = 1.95;

function north(b: ModelBuilder, glass: PaneBuilder) {
  // From the corner by the Maclaurin Building, along the road.
  const first = wallOf(b, [4, -65.5], [-5.4, -44.8]);
  const second = wallOf(b, [-5.55, -44.8], [-5.7, -11.5]);

  floor(first, glass, { heads: [11.95, 11.2], seed: 10, blades: true });
  floor(second, glass, { heads: [11.2, 11], seed: 30, blades: true });

  // Its sharp corner is glass from top to bottom.
  glazed(first, glass, [0, 5.6], [UNDER + 0.05, 11.95], {
    v: 0.12,
    rise: 1.4,
    seed: 14,
    lit: 1,
    glow: 0x60,
  });

  // The way in, under it: glass set well back, steps, and a wall of dark stone.
  const door = wallOf(b, [6.6, -63.4], [2.6, -54.6]);

  glazed(door, glass, [0, door.length], [-0.9, UNDER], {
    rise: 2.5,
    lit: 1,
    glow: 0xb0,
    seed: 50,
  });

  b.use(FIN);
  bar(door, [0, door.length], [1.5, 2], 0.1);
  bar(door, [3.6, 6.4], [-0.9, 1.6], 0.25);

  for (let i = 0; i < 5; i++) {
    b.use(i % 2 ? 0x7c7c7c : 0x868686);

    first.moulding(
      [0.4, 9.4],
      [
        [0.5 - i * 0.36, -2.4],
        [0.5 - i * 0.36, -1.75 + i * 0.17],
        [-3.4, -1.75 + i * 0.17],
      ]
    );
  }

  b.use(STONE);
  first.block([9.5, 19.8], [-2.4, UNDER], -0.35, -3.8);

  // Its tiles are of several greys.
  for (let i = 0; i < 46; i++) {
    const u = 9.7 + 9.1 * roll(i * 7 + 1);
    const y = -1.6 + 7.6 * roll(i * 11 + 5);
    b.use([0x484848, 0x585858, 0x606060][i % 3]);

    patch(first, [u, Math.min(u + 0.5 + roll(i), 19.7)], [y, y + 0.3], -0.33);
  }

  b.use(0x464646);
  first.block([15.8, 17], [1.5, 2.5], -0.3, -0.35);
  b.use(0xd0d0d0);

  for (const [i, line] of ["Te Toki", "a Rata"].entries())
    first.letters(line, [16.4, 2.05 - i * 0.32, -0.29], 0.22, {
      depth: 0.01,
      flat: true,
    });

  // Two floors of glass from there to the gap.
  const after = wallOf(b, [-4.05, -46.9], [-5.3, -44.6]);
  const along = wallOf(b, [-5.3, -44.6], [-5.4, -31.6]);
  const gap = wallOf(b, [-5.4, -31.6], [6.9, -22.6]);
  const court = wallOf(b, [6.9, -22.6], [10.3, -35.2]);
  const nook = wallOf(b, [10.3, -35.2], [15.4, -36.2]);

  for (const [i, wall] of [after, along, gap].entries()) {
    const whole: Span = [0, wall.length];
    glazed(wall, glass, whole, [3.55, UNDER], { lit: 0.85, seed: 60 + i * 9 });
    glazed(wall, glass, whole, [-0.9, 2.4], { lit: 0.8, seed: 100 + i * 9 });
    b.use(METAL);
    bar(wall, whole, [2.4, 3.55], 0.06);
    b.use(BASE);
    bar(wall, whole, [-2.6, -0.9], 0.08);
  }

  // Round in the courtyard it's all glass, with a thin line at the floor.
  for (const [i, wall] of [court, nook].entries()) {
    const whole: Span = [0, wall.length];

    glazed(wall, glass, whole, [-0.8, UNDER], {
      rise: 2.6,
      lit: 0.9,
      glow: 0x98,
      seed: 120 + i * 9,
    });

    b.use(METAL);
    bar(wall, whole, [3, 3.35], 0.08);
  }

  // The end towards the Hub has long blades across it.
  const end = wallOf(b, [21.8, -58], [4, -65.5]);

  glazed(end, glass, [0, end.length], [UNDER, TOP], {
    v: -0.5,
    rise: 3.5,
    lit: 0.6,
    seed: 140,
  });

  b.use(METAL);
  bar(end, [0, end.length], [TOP - 1.2, TOP], -0.1, -0.5);
  bar(end, [0, end.length], [5.9, UNDER + 0.3], -0.1, -1.5);
  b.use(FIN);

  for (let i = 0; i < 13; i++) {
    const y = 6.6 + i * 0.8;
    const reach = y > 13.2 ? 12.4 : end.length;

    end.moulding(
      [0, reach],
      [
        [-0.35, y],
        [0.55, y],
        [0.55, y + 0.09],
        [-0.35, y + 0.16],
      ]
    );
  }

  for (const u of [0.2, 6.2, 12.2, end.length - 0.15])
    end.block(
      around(u, 0.08),
      [6.2, u > 12.4 ? TOP : 16.6],
      0.3,
      -0.4,
      "upright"
    );

  const under = wallOf(b, [21, -56.8], [5.6, -63.3]);

  glazed(under, glass, [0, under.length], [-1.4, 5.9], {
    rise: 2.4,
    lit: 0.9,
    seed: 150,
  });
}

/** The gap the road goes through, and the neck of the building over it. */
function neck(b: ModelBuilder, glass: PaneBuilder) {
  const west = wallOf(b, [-5.3, -11.4], [-7.7, -0.9]);
  const front = wallOf(b, [-7.7, -0.9], [-18, 5]);

  floor(west, glass, { heads: [11.1, 11.1], sill: 8.2, seed: 170, lit: 1 });
  floor(front, glass, { heads: [11.2, 11.2], seed: 180, blades: true, lit: 1 });

  for (const [from, to, seed] of [
    [[6.4, -8.7], [10.8, -11.6], 190],
    [[5.7, -6.5], [6.4, -8.7], 193],
    [[3.3, 2.5], [5.7, -6.5], 196],
    [[3.7, 12.3], [3.3, 2.5], 199],
  ] as const) {
    const wall = wallOf(b, from, to);
    floor(wall, glass, { heads: [11.6, 11.6], sill: 8.3, seed });
  }

  // Columns stand clear of the road, along each side of the gap.
  for (const at of [
    [-4.9, -27.6],
    [-4.9, -23],
    [-5.3, -9.2],
    [-6.9, -2.6],
    [-12.6, 3.2],
    [-3.6, -1],
    [0.8, -23.4],
    [8.6, -17.2],
    [9.4, -13],
    [1.6, 0.6],
  ] as const)
    column(b, at, [-1.4, UNDER]);

  // Lamps in the soffit.
  b.use(0xd0d0d0, 0xc0c0c0);

  for (const [x, z] of [
    [-3, -26],
    [-2.4, -20],
    [-3, -14],
    [-3.6, -7],
    [2.4, -17],
    [2.2, -9],
    [-1, -3],
    [6.6, -14],
    [-8.6, 2.6],
    [-13, 5],
  ])
    flat(
      b,
      [
        [x - 0.16, z - 0.16],
        [x + 0.16, z - 0.16],
        [x + 0.16, z + 0.16],
        [x - 0.16, z + 0.16],
      ],
      UNDER - 0.02,
      false
    );

  // The ground floor beyond it, set back behind glass.
  for (const [from, to, seed] of [
    [[-5.7, 2.6], [-15.4, 8.2], 210],
    [[0.2, 3], [-5.7, 2.6], 220],
    [[-15.4, 8.2], [-18, 12.2], 230],
  ] as const) {
    const wall = wallOf(b, from, to);

    glazed(wall, glass, [0, wall.length], [0.6, UNDER], {
      rise: 3,
      lit: 1,
      glow: 0xb0,
      seed,
    });

    b.use(BASE);
    bar(wall, [0, wall.length], [-2, 0.6], 0.06);
  }
}

/** The stepped boxes of glass up the road. */
function stepped(b: ModelBuilder, glass: PaneBuilder) {
  const wall = wallOf(b, ...STEPPED);
  const END = 57;

  // The floor behind them, and the shop-tall glass under it.
  BOXES.slice(1).forEach(([next], i) => {
    const span: Span = [BOXES[i][1], next];
    recess(wall, glass, span, 240 + i * 11);
  });

  recess(wall, glass, [BOXES[BOXES.length - 1][1], END], 310);

  glazed(wall, glass, [0, END], [3.75, 6.7], { v: -0.6, lit: 0.8, seed: 330 });
  b.use(BASE);
  bar(wall, [0, END], [0, 3.8], -0.5, -1);

  // Dark ribs between the lowest windows.
  b.use(FIN);

  for (let u = 0.6, i = 0; u < END - 0.4; i++) {
    wall.block([u, u + 0.12], [3.6, 6.7], -0.3, -0.6, "upright");
    u += 1.1 + 1.2 * roll(i * 9 + 2);
  }

  BOXES.forEach(([l, r], i) => {
    glazed(wall, glass, [l, r], [6.75, 13.6], {
      v: OUT,
      pane: 1.24,
      rise: 5.25,
      lit: 0.7,
      glow: 0x74,
      room: r - l,
      seed: 350 + i * 7,
    });

    for (const [u, side] of [
      [l, -1],
      [r, 1],
    ] as const) {
      b.use(METAL);

      wall.face(
        [
          [u, 6.75, -0.1],
          [u, 6.75, OUT],
          [u, 13.7, OUT],
          [u, 13.7, -0.1],
        ],
        [side, 0, 0]
      );

      // A tall slot of a window in each side.
      b.use(0x3a3a3a, i % 2 ? 0x5c5c5c : 0x404040);

      wall.face(
        [
          [u + side * 0.02, 8.1, 0.45],
          [u + side * 0.02, 8.1, 1.4],
          [u + side * 0.02, 11.6, 1.4],
          [u + side * 0.02, 11.6, 0.45],
        ],
        [side, 0, 0]
      );

      b.use(METAL);

      for (const [y, out] of [
        [
          [8.1, 11.6],
          [0.9, 0.96],
        ],
        [
          [9.1, 9.18],
          [0.45, 1.4],
        ],
      ])
        wall.face(
          [
            [u + side * 0.04, y[0], out[0]],
            [u + side * 0.04, y[0], out[1]],
            [u + side * 0.04, y[1], out[1]],
            [u + side * 0.04, y[1], out[0]],
          ],
          [side, 0, 0]
        );
    }

    b.use(EDGE);

    wall.moulding(
      [l - 0.05, r + 0.05],
      [
        [OUT, 13.55],
        [OUT + 0.06, 13.55],
        [OUT + 0.06, 13.78],
        [OUT - 0.25, 13.78],
      ]
    );

    b.use(ROOF);

    wall.face(
      [
        [l, 13.4, 0],
        [r, 13.4, 0],
        [r, 13.4, OUT],
        [l, 13.4, OUT],
      ],
      [0, 1, 0]
    );

    b.use(METAL);

    wall.face(
      [
        [l, 6.75, -0.6],
        [r, 6.75, -0.6],
        [r, 6.75, OUT],
        [l, 6.75, OUT],
      ],
      [0, -1, 0]
    );
  });

  // The south corner is pale panels, that go round to its end.
  const last = wall.length;
  b.use(PANEL);
  wall.block([END, last], [-7.5, 13.8], 0.05, -0.8, "upright");
  b.use(JOINT);

  for (const y of [4.25, 8.65]) patch(wall, [END, last], around(y, 0.04), 0.07);

  for (const u of [END + 1.5, END + 3])
    patch(wall, around(u, 0.03), [-1, 13.7], 0.07);
}

/** What's between two boxes. */
function recess(wall: Elevation, glass: PaneBuilder, span: Span, seed: number) {
  const { b } = wall;
  glazed(wall, glass, span, [8.1, 11.5], { v: -0.1, lit: 0.8, seed });
  b.use(METAL);
  patch(wall, span, [11.5, TOP], 0.02);
  bar(wall, span, [6.7, 8.1], 0.02, -0.7);
  b.use(EDGE);
  bar(wall, span, [TOP - 0.06, TOP + 0.08], 0.08, -0.25);
}

function south(b: ModelBuilder, glass: PaneBuilder) {
  const end = wallOf(b, [-33.9, 72.1], [-21.8, 75.3]);
  const { length } = end;
  b.use(PANEL);
  patch(end, [0, length], [-0.35, 13.8], 0);
  b.use(BASE);
  patch(end, [0, length], [-13, -0.35], 0.02);
  b.use(JOINT);

  for (const y of [4.25, 8.65]) patch(end, [0, length], around(y, 0.05), 0.02);

  for (let u = 1.65; u < length - 1; u += 1.65)
    patch(end, around(u, 0.03), [-0.3, 13.7], 0.02);

  // Tall slots cut in it at random.
  for (const [u, y, glow] of [
    [[2.95, 3.8], [4.3, 13.7], 0x70],
    [[6.25, 7.1], [4.3, 13.7], 0x0c],
    [[9.55, 10.35], [8.7, 13.7], 0x88],
    [[5.4, 6.25], [-0.3, 4.2], 0x0c],
    [[11.2, 12.3], [-0.3, 8.6], 0x60],
  ] as const) {
    b.use(0x3a3a3a, glow * 0x010101);
    patch(end, u, y, 0.04);
  }

  b.use(EDGE);
  bar(end, [0, length], [13.7, 13.9], 0.08, -0.3);

  // Glass set back beside it, under the long floor's end.
  const corner = wallOf(b, [-21.8, 75.2], [-22.4, 77.2]);
  const over = wallOf(b, [-22.4, 77.2], [-17.6, 78.4]);
  b.use(METAL);
  patch(corner, [0, corner.length], [UNDER, TOP], 0);
  floor(over, glass, { heads: [11.55, 11.55], sill: 8.4, under: 7, seed: 400 });
  const below = wallOf(b, [-22, 75.3], [-19.9, 76]);
  glazed(below, glass, [0, below.length], [-0.6, 7], { rise: 3, seed: 405 });
  b.use(BASE);
  patch(below, [0, below.length], [-13, -0.6], 0);

  // The long side over the service road, leaning out past the floors below.
  const long = wallOf(b, [-17.6, 78.4], [3.7, 12.3]);
  floor(long, glass, { heads: [11.6, 11.6], sill: 8.3, under: 7, seed: 420 });

  const base = wallOf(b, [-19.9, 76], [0.2, 3]);
  const whole: Span = [0, base.length];
  glazed(base, glass, whole, [-0.6, 3.6], { rise: 2.1, lit: 0.5, seed: 460 });
  b.use(METAL);
  patch(base, whole, [3.6, 7], 0.04);
  bar(base, whole, [-1.3, -0.6], 0.08, -0.4);

  // The lowest floors come out of the bank, open in the middle.
  b.use(BASE);
  patch(base, [0, 12], [-14, -1.2], 0);
  patch(base, [29, base.length], [-11, -1.2], 0);
  b.use(DEEP);

  base.face(
    [
      [12, -1.25, 0],
      [29, -1.25, 0],
      [29, -1.25, -5],
      [12, -1.25, -5],
    ],
    [0, -1, 0]
  );

  b.use(0x4a4a4a);
  patch(base, [12, 29], [-12, -1.2], -5);
  glazed(base, glass, [13, 28], [-8.4, -2.4], {
    v: -4.8,
    rise: 3,
    lit: 0.6,
    seed: 500,
  });

  b.use(BASE);

  for (const [u, side] of [
    [12, 1],
    [29, -1],
  ])
    base.face(
      [
        [u, -12, 0],
        [u, -12, -5],
        [u, -1.2, -5],
        [u, -1.2, 0],
      ],
      [side, 0, 0]
    );

  for (const u of [21, 27.4]) column(b, base.place(u, -0.6), [-12, -1.2]);
}

/** The courtyard's two sides, and the wing across the top of it. */
function courtyard(b: ModelBuilder, glass: PaneBuilder) {
  const edge: Place[] = [
    [10.8, -11.6],
    [13.2, -19.3],
    [11.1, -19.8],
    [12.8, -26.8],
    [15, -26.1],
    [17, -33.7],
    [15, -34.1],
    [17.6, -44.6],
  ];

  edge.slice(1).forEach((to, i) => {
    const wall = wallOf(b, edge[i], to);

    if (wall.length < 3) {
      b.use(METAL);
      patch(wall, [0, wall.length], [UNDER, TOP], 0);

      return;
    }

    const head = i % 4 ? 11.5 : 12.3;

    floor(wall, glass, {
      heads: [head, head],
      sill: 8.3,
      glass: [0.3, wall.length - 0.3],
      seed: 520 + i * 9,
      lit: 0.8,
    });
  });

  // Two floors of glass across the top, in four rows, and a lower wedge of it.
  const front = wallOf(b, [15.6, -45.6], [47.9, -31.1]);

  glazed(front, glass, [0, front.length], [7.4, 17.5], {
    pane: 1.33,
    rise: 2.52,
    room: 7,
    lit: 0.75,
    glow: 0x90,
    seed: 600,
  });

  b.use(METAL);
  bar(front, [0, front.length], [17.5, 17.85], 0.1, -0.4);

  const wedge: Place[] = [
    [15.3, -36.1],
    [46.2, -27.8],
    [47.2, -31.6],
  ];

  wedge.slice(1).forEach((to, i) => {
    const wall = wallOf(b, wedge[i], to);

    glazed(wall, glass, [0, wall.length], [-0.5, 7.2], {
      pane: 1.33,
      rise: 2.57,
      room: 7,
      lit: 0.75,
      glow: 0x90,
      seed: 620 + i * 9,
    });

    b.use(METAL);
    bar(wall, [0, wall.length], [7.1, 7.75], 0.12, -0.4);
  });

  b.use(DEEP);
  flat(b, [...wedge, [17.6, -44.6], [15.6, -45.6]], 7.5);

  // Its far end and back, over the roofs next door.
  const close = wallOf(b, [47.9, -31.1], [49.9, -36.1]);
  const side = wallOf(b, [49.9, -36.1], [51.4, -42.2]);
  b.use(METAL);
  patch(close, [0, close.length], [-1, 17.8], 0);
  patch(side, [0, side.length], [-1, 11.8], 0);

  const back = wallOf(b, [46.5, -45.4], [21.8, -56.8]);
  const step = wallOf(b, [48.9, -36.1], [46.5, -45.4]);
  patch(step, [0, step.length], [-1, 17.8], 0);

  glazed(back, glass, [0, back.length], [12.5, 17.5], {
    pane: 1.15,
    rise: 2.5,
    room: 6,
    seed: 640,
  });

  b.use(METAL);
  bar(back, [0, back.length], [17.5, 17.85], 0.1, -0.4);
  bar(back, [0, back.length], [-2, 12.5], 0.05);

  // A strip of roof light leans on it.
  for (let i = 0; i < 9; i++) {
    const [p, q] = [i, i + 1].map((k) => 3 + k * 2.1);
    b.use(i % 2 ? 0x505050 : 0x5a5a5a, 0x282828);

    back.face(
      [
        [p, 9.4, 1.7],
        [q - 0.12, 9.4, 1.7],
        [q - 0.12, 11, 0.1],
        [p, 11, 0.1],
      ],
      [0, 1, 1]
    );
  }

  b.use(DEEP);
  flat(
    b,
    [
      [49.9, -36.1],
      [51.4, -42.2],
      [46.5, -45.4],
      [48.9, -36.1],
    ],
    11.7
  );

  // Low concrete walls round the planting.
  for (const [from, to, wide] of [
    [[19.5, -31.6], [38.5, -26.4], 1.6],
    [[24, -26.6], [34.5, -23.8], 2.2],
  ] as const) {
    const wall = wallOf(b, from, to);
    b.use(0x8c8c8c);
    wall.block([0, wall.length], [-1.2, 0.45], 0, -wide);
    b.use(0x4c4c4c);
    wall.block([0.25, wall.length - 0.25], [0.4, 0.47], -0.25, 0.25 - wide);
  }
}

/** The two raised parts, in dark metal, and all that stands on the roof. */
function roofs(b: ModelBuilder) {
  b.use(ROOF);

  spread(
    b,
    [4, -38],
    [
      [4, -65.5],
      [-5.5, -44.8],
      [-5.7, -11.5],
      [6.4, -8.7],
      [10.8, -11.6],
      [13.2, -19.3],
      [11.1, -19.8],
      [12.8, -26.8],
      [15, -26.1],
      [17, -33.7],
      [15, -34.1],
      [17.6, -44.6],
      [10.3, -62.5],
    ],
    13.4
  );

  const neckEdge: Place[] = [
    [-5.7, -11.5],
    [-7.7, -0.9],
    [3.3, 2.5],
    [5.7, -6.5],
    [6.4, -8.7],
  ];

  const southEdge: Place[] = [
    [-7.7, -0.9],
    [-16.2, 4.2],
    [-16.2, 5.6],
    [-33.8, 71.9],
    [-21.8, 75.3],
    [-17.6, 78.4],
    [3.7, 12.3],
    [3.3, 2.5],
  ];

  spread(b, [-1, -4], neckEdge, 13.4);
  spread(b, [-14, 36], southEdge, 13.4);

  // The undersides, where there's no floor beneath.
  b.use(SOFFIT);
  spread(b, [-1, -4], neckEdge, UNDER, false);
  spread(
    b,
    [-10, 20],
    southEdge.slice(0, 3).concat([
      [-17.6, 78.4],
      [3.7, 12.3],
      [3.3, 2.5],
    ]),
    6.95,
    false
  );

  flat(
    b,
    [
      [-22.4, 77.2],
      [-17.6, 78.4],
      [-16, 72],
      [-22, 74],
    ],
    6.95,
    false
  );

  // One's a little higher than the next.
  patch(wallOf(b, [-7.7, -0.9], [3.3, 2.5]), [0, 11.5], [UNDER, 7], 0);

  spread(
    b,
    [4, -30],
    [
      [4, -65.5],
      [-5.5, -44.8],
      [-5.7, -11.5],
      [6.4, -8.7],
      [10.8, -11.6],
      [13.2, -19.3],
      [17, -33.7],
      [17.6, -44.6],
      [21.8, -57],
    ],
    UNDER + 0.02,
    false
  );

  const raised: readonly (readonly [Place, readonly Place[]])[] = [
    [
      [6, -34],
      [
        [10.3, -62.5],
        [-2.5, -14.5],
        [-2.5, -6.1],
        [6.6, -11.7],
        [10.9, -27.8],
        [15.6, -45.6],
      ],
    ],
    [
      [-4, 18],
      [
        [3, -6.2],
        [-6.3, -0.8],
        [-14.6, 30.6],
        [-7.8, 42.6],
        [3, 12],
      ],
    ],
    [
      [24, -50],
      [
        [10.3, -62.5],
        [15.6, -45.6],
        [47.9, -31.1],
        [48.9, -36.1],
        [46.5, -45.4],
        [21.6, -56.8],
        [21.8, -58],
      ],
    ],
  ];

  for (const [i, [middle, edge]] of raised.entries()) {
    b.use(ROOF);
    spread(b, middle, edge, 16.9);

    edge.forEach((from, k) => {
      const wall = wallOf(b, from, edge[(k + 1) % edge.length]);
      const whole: Span = [0, wall.length];

      // The one that joins the wing to the rest has no wall, and the wing's
      // own are glass.
      const inner = (i === 0 && k === 5) || (i === 2 && k === 0);

      if (inner) return;
      b.use(METAL);

      if (i < 2) {
        patch(wall, whole, [13.3, 17.75], 0);
        b.use(FIN);

        for (let u = 1.5; u < wall.length - 0.6; u += 1.9)
          patch(wall, [u, u + 0.06], [13.4, 17.7], 0.02);
      } else if (k > 3) patch(wall, whole, [TOP - 0.2, 17.75], 0);

      b.use(EDGE);
      bar(wall, whole, [17.7, 17.88], 0.06, -0.25);

      // The rim's inner side, over the roof.
      b.use(METAL);

      wall.face(
        [
          [0, 16.9, -0.25],
          [wall.length, 16.9, -0.25],
          [wall.length, 17.75, -0.25],
          [0, 17.75, -0.25],
        ],
        [0, 0, -1]
      );
    });
  }

  // Flues, in two white clusters.
  b.use(STEEL);
  b.sides = 6;

  for (let i = 0; i < 12; i++) {
    const [row, k] = [Math.floor(i / 4), i % 4];
    const [x, z] = [-24.2 - row * 1.05 - k * 0.12, 64.6 + k * 0.85 - row * 0.2];
    b.cylinder([x, 13.4, z], [x, 17 + (i % 3) * 0.3, z], 0.24);
  }

  for (let i = 0; i < 12; i++) {
    const [row, k] = [Math.floor(i / 4), i % 4];
    const [x, z] = [-5.9 + k * 1.75 - row * 0.3, 1 + row * 1.5 - k * 0.35];
    b.cylinder([x, 16.9, z], [x, 19.3 + (i % 3) * 0.3, z], 0.3);
  }

  b.sides = 8;

  // Racks of solar panels lean to the north on the other part.
  for (const [x, z] of [
    [6.9, -44.4],
    [5.9, -40.3],
    [4.9, -36.5],
    [3.9, -32.6],
    [2.9, -28.8],
  ]) {
    b.use(0x3c3c3c);
    const [dx, dz] = [5.8, 1.6];

    const panel: Vec[] = [
      [x, 17.05, z],
      [x + dx, 17.05, z + dz],
      [x + dx - 0.45, 17.85, z + dz + 1.6],
      [x - 0.45, 17.85, z + 1.6],
    ];

    b.polygon([x + 2, 0, z], panel);
    b.use(0x808080);
    b.polygon(
      [x + 2, 17.4, z - 3],
      [
        panel[3],
        panel[2],
        [panel[2][0], 16.9, panel[2][2]],
        [panel[3][0], 16.9, panel[3][2]],
      ]
    );
  }

  // A cage of white steel over the courtyard side.
  b.use(STEEL);

  const cage: Place[] = [
    [14.4, -26.9],
    [16.2, -33.5],
    [13.8, -34.2],
    [12.2, -27.6],
  ];

  cage.forEach(([x, z], i) => {
    const [p, q] = cage[(i + 1) % cage.length];

    for (const y of [14.7, 15.8]) rod(b, [x, y, z], [p, y, q], 0.05);

    rod(b, [x, 13.4, z], [x, 15.85, z], 0.06);

    if (i % 2) return;

    for (const k of [0.33, 0.67]) {
      const [s, t] = [x + (p - x) * k, z + (q - z) * k];
      rod(b, [s, 13.4, t], [s, 15.8, t], 0.04);
    }
  });
}

export const teTokiARata: Civic = {
  id: "te-toki-arata",
  name: "Te Toki a Rata",
  osm: 580012397,
  site: [1748001.1, 5427520.8, 105.6],
  instead: "building",
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();

    north(b, glass);
    neck(b, glass);
    stepped(b, glass);
    south(b, glass);
    courtyard(b, glass);
    roofs(b);

    return { solid: b.build(), glass: glass.build() };
  },
};
