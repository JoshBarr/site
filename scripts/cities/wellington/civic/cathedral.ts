import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, head, type Opening, type Span } from "./elevation";
import type { Place } from "./plan";
import { type Look, PaneBuilder, straight } from "./shapes";
import type { Civic } from "./types";

// Wellington Cathedral of St Paul on Molesworth Street: Cecil Wood's design,
// built in concrete from 1954, with its bell tower of 1984 and Miles Warren's
// front of 1998. Its front faces south, down the steps to Hill Street.
//
// The council's 2022 model has all its walls and roofs, down to the tower's
// tapered bays. What it lacks is here: the front's tall window with the ringed
// cross before it, the balcony over that and the glass hood under it, the
// fluted bastions, the lancets, the pipes and stubs between them, the tower's
// openings and its open spire. Sizes on the sides are measured off the
// council's own aerial photos of 2022, and the front's between those and Bruce
// Tuten's photo of it (2011) on Wikimedia Commons. The tower's bays are off
// that and a photo of the Lady Chapel's roof being craned in (1990 or 1991),
// from the cathedral's own site. Pear285's of its north end (2015), also on
// Commons, has the dark plaster round the windows there, and Michal Klajban's
// of the tower (2015) the dark metal on its cap.
//
// The survey has the scaffolding that was on the tower's south side in 2022,
// which the tiles leave out, along with a cone where its spire is: GONE. The
// tower's wall behind the scaffolding is a guess, plain but for its bays, and
// so is how much shows through the windows at night.

/** As the block's own walls come out, which this carries on from. */
const WALL = 0x787878;
const TRIM = 0xa8a8a8;

/** The warm dark plaster round its windows. */
const RUST = 0x646464;
const COPING = 0x707070;
const SHADE = 0x6e6e6e;
const WORN = 0x666666;
const STONE = 0x8a8a8a;
const PIPE = 0x6c6c6c;
const HOPPER = 0xc6c6c6;
const GLASS = 0x3c3c3c;
const LEAD = 0x5a5a5a;
const LOUVRE = 0x424242;
const BRONZE = 0x505050;
const STEEL = 0x8e8e8e;
const BRICK = 0x747474;
const METAL = 0x484848;
const RIB = 0x5a5a5a;

const PANE: Look = { tone: 0.05, day: 0.7, night: 0.2, mesh: 0 };

/** Each side as its photo has it: from its left end, and out from the middle. */
const SIDES = {
  east: [
    [-2.36, 48.21],
    [0.0488, -0.9988],
  ],
  west: [
    [2.01, -39.52],
    [-0.0509, 0.9987],
  ],
  north: [
    [16.57, 0.87],
    [-0.9986, -0.0522],
  ],
  south: [
    [-16.33, -0.79],
    [0.9988, 0.0484],
  ],
} satisfies Record<string, [Place, Place]>;

const facing = (b: ModelBuilder, side: keyof typeof SIDES) => {
  const [[x, z], [dx, dz]] = SIDES[side];

  return new Elevation(b, [x, z], [x + dx * 10, z + dz * 10]);
};

const around = (u: number, half: number): Span => [u - half, u + half];

/** A pointed window's glass, flat on a wall, and what shows through at night. */
export function lancet(
  wall: Elevation,
  hole: Opening,
  v: number,
  glow = 0x343434,
  tone = GLASS
) {
  const [l, r] = hole.u;
  wall.b.use(tone, glow);
  wall.face(
    [[l, hole.y[0]], ...head(hole), [r, hole.y[0]]].map(([u, y]) => [u, y, v]),
    [0, 0, 1]
  );
}

/** One of the long windows: a moulded frame that comes to a finial. */
function light(
  wall: Elevation,
  u: number,
  [sill, top]: Span,
  v: number,
  seed: number
) {
  const { b } = wall;

  const hole: Opening = {
    u: around(u, 0.46),
    y: [sill, top],
    rise: 0.6,
    pointed: true,
  };

  lancet(wall, hole, v + 0.05, seed % 3 ? 0x484848 : 0x303030);

  // The tracery that fills its head, and the bars down it.
  b.use(RUST);
  wall.block(around(u, 0.46), [top - 1.62, top - 1.52], v + 0.12, v, "hung");
  wall.block(around(u, 0.045), [top - 1.52, top - 0.95], v + 0.12, v);

  for (const side of [-1, 1]) {
    const fork: Span[] = [
      [u, top - 1],
      [u + side * 0.2, top - 0.62],
      [u + side * 0.36, top - 0.4],
    ];

    wall.band(side < 0 ? fork.toReversed() : fork, 0.08, v + 0.12, v, false);
  }

  b.use(LEAD, 0x101010);

  for (let y = sill + 1.1; y < top - 1.7; y += 1.1)
    wall.face(
      [
        [u - 0.46, y, v + 0.07],
        [u + 0.46, y, v + 0.07],
        [u + 0.46, y + 0.05, v + 0.07],
        [u - 0.46, y + 0.05, v + 0.07],
      ],
      [0, 0, 1]
    );

  b.use(WALL);
  wall.surround(hole, 0.17, v + 0.18, v);
  b.use(RUST);
  wall.shape(
    [
      [u - 0.12, top + 0.1],
      [u + 0.12, top + 0.1],
      [u, top + 0.75],
    ],
    v + 0.2,
    v
  );
  wall.moulding(around(u, 0.62), [
    [v, sill - 0.24],
    [v + 0.12, sill - 0.2],
    [v + 0.28, sill - 0.04],
    [v, sill + 0.02],
  ]);
}

/** A pierced stone plaque, where a window would be. */
function plaque(wall: Elevation, u: number, [low, high]: Span, v: number) {
  const { b } = wall;
  const half = (high - low) * 0.24;

  const shape = (k: number): Span[] => [
    [u - half * 0.7 * k, low + (1 - k) * 0.3],
    [u + half * 0.7 * k, low + (1 - k) * 0.3],
    [u + half * k, low + half * 0.7],
    [u + half * k, high - half * 1.1],
    [u, high - (1 - k) * 0.4],
    [u - half * k, high - half * 1.1],
    [u - half * k, low + half * 0.7],
  ];

  b.use(RUST);
  wall.shape(shape(1), v + 0.12, v);
  b.use(WORN);
  wall.face(
    shape(0.68).map(([x, y]) => [x, y, v + 0.13]),
    [0, 0, 1]
  );
}

/** A rainwater pipe down from its hopper, and the stub it stands on. */
function pipe(wall: Elevation, u: number, [low, high]: Span, v: number) {
  const { b } = wall;
  b.use(PIPE);
  wall.block(around(u, 0.09), [low, high], v + 0.2, v, "upright");
  b.use(HOPPER);
  wall.moulding(around(u, 0.17), [
    [v + 0.2, high],
    [v + 0.34, high + 0.35],
    [v + 0.34, high + 0.75],
    [v, high + 0.8],
  ]);
}

/** The aisle's wall: its plinth, its windows, and what's between them. */
function aisle(
  wall: Elevation,
  [l, r]: Span,
  v: number,
  lights: number[],
  blind: number,
  pipes: number[],
  foot: number
) {
  const { b } = wall;

  b.use(WORN);
  wall.moulding(
    [l, r],
    [
      [v, foot],
      [v + 0.3, foot],
      [v + 0.3, foot + 3.9],
      [v, foot + 4.15],
    ]
  );
  b.use(SHADE);
  wall.row([l + 0.2, r - 0.2], [foot + 1.4, foot + 3.8], v + 0.32, 1.1, 0.16);

  lights.forEach((u, i) => light(wall, u, [3.35, 11.3], v, i));
  plaque(wall, blind, [8.7, 11.2], v);

  for (const u of pipes) {
    pipe(wall, u, [3.9, 10], v);
    b.use(SHADE);
    wall.block(around(u, 0.78), [foot, 3.45], v + 0.75, v);
    b.use(COPING);
    wall.block(around(u, 0.95), [3.45, 3.9], v + 0.9, v);
  }
}

/** A coping along the top of a wall. */
const coping = (wall: Elevation, [l, r]: Span, y: number, v: number) => {
  wall.b.use(COPING);
  wall.block([l, r], [y - 0.16, y + 0.1], v + 0.16, v - 0.45);
};

function nave(b: ModelBuilder) {
  const [east, west] = [facing(b, "east"), facing(b, "west")];

  aisle(
    west,
    [44.9, 77.5],
    12,
    [46.75, 52.2, 57.7, 63.2, 68.7],
    74.3,
    [49.55, 55.05, 60.6, 66.1, 71.6, 77.1],
    -0.6
  );
  aisle(
    east,
    [11.8, 37.6],
    11.87,
    [19.1, 24.6, 30.1, 35.6],
    13.6,
    [16.35, 21.85, 27.35, 32.9],
    -0.8
  );
  pipe(east, 10.95, [6.3, 11.2], 11.79);

  // Over the aisles, a plaque in each bay between the buttresses.
  for (const u of [41.4, 46.9, 52.3, 57.8, 68.8, 74.3])
    plaque(west, u, [15.3, 17.3], 7.85);

  for (const u of [13.6, 19.1, 30.1, 35.6]) plaque(east, u, [15.2, 17.2], 7.95);

  coping(west, [32.8, 77.5], 13.91, 12);
  coping(west, [32.8, 80.6], 19.14, 7.82);
  coping(east, [10.3, 43], 13.91, 11.75);
  coping(east, [7.2, 43.4], 19.14, 7.92);
}

/** The three stone lights side by side in the chancel's windows' frames. */
function mullions(wall: Elevation, [l, r]: Span, [sill, top]: Span, v: number) {
  const { b } = wall;
  b.use(RUST);
  wall.block([l - 0.22, l], [sill - 0.3, top + 0.1], v + 0.32, v, "upright");
  wall.block([r, r + 0.22], [sill - 0.3, top + 0.1], v + 0.32, v, "upright");
  wall.block([l - 0.36, r + 0.36], [top, top + 0.24], v + 0.42, v);
  wall.block([l - 0.22, r + 0.22], [sill - 0.36, sill], v + 0.3, v);

  for (const k of [1, 2]) {
    const u = l + ((r - l) * k) / 3;
    wall.block(around(u, 0.09), [sill, top], v + 0.26, v, "upright");
  }

  for (const k of [0.5, 1.5, 2.5])
    wall.band(
      head({
        u: around(l + ((r - l) * k) / 3, 0.38),
        y: [sill, top - 0.12],
        rise: 0.5,
        pointed: true,
      }),
      0.1,
      v + 0.2,
      v,
      false
    );

  wall.block([l, r], [top - 4.6, top - 4.4], v + 0.2, v, "hung");
}

function chancel(b: ModelBuilder) {
  const [east, west, north] = [
    facing(b, "east"),
    facing(b, "west"),
    facing(b, "north"),
  ];

  mullions(west, [7.25, 9.95], [7.3, 16.1], 5.66);
  mullions(east, [78.05, 80.75], [6.2, 16], 6.21);

  for (const u of [15.4, 19]) {
    light(west, u, [8.9, 16.1], 6.43, u);
    plaque(west, u, [6.4, 7.9], 6.43);
  }

  for (const u of [56.1, 60.5, 68.5, 72.9])
    light(east, u, [9.7, 16.1], 6.79, u);

  for (const u of [58.3, 64.55, 70.8]) pipe(east, u, [9.5, 13.9], 6.79);

  pipe(east, 82.9, [6.1, 15.4], 6.7);
  pipe(west, 5.15, [6.2, 16.2], 5.21);

  coping(west, [2.8, 12.4], 19, 5.23);
  coping(west, [12.4, 21.9], 19, 6.43);
  coping(east, [53.2, 75.4], 19, 6.79);
  coping(east, [76.4, 85], 19, 5.7);
  coping(north, [11, 21.8], 18.95, 36.93);

  // The transept: three tall niches, the light caught on their shelves.
  const V = 12.71;
  const NICHES = [25.6, 27.5, 29.35];
  b.use(WALL);
  west.skin(
    [21.92, 32.72],
    [6.8, 18.9],
    V + 0.3,
    NICHES.map((u): Opening => ({
      u: around(u, 0.52),
      y: [7.6, 16.4],
      rise: 0.4,
    })),
    V
  );
  west.block([21.92, 32.72], [6.5, 6.8], V + 0.3, V, "hung");

  for (const u of NICHES) {
    b.use(SHADE);
    west.face(
      [
        [u - 0.52, 7.6, V + 0.03],
        [u + 0.52, 7.6, V + 0.03],
        [u + 0.52, 16.4, V + 0.03],
        [u - 0.52, 16.4, V + 0.03],
      ],
      [0, 0, 1]
    );
    b.use(RUST);
    west.moulding(around(u, 0.62), [
      [V, 7.05],
      [V + 0.5, 7.4],
      [V + 0.62, 7.75],
      [V, 7.8],
    ]);
    west.disc(u, 15.35, 0.36, V + 0.36, { sides: 8, back: V });
  }

  pipe(west, 23.35, [6.8, 16.6], V + 0.3);
  pipe(west, 31.55, [6.8, 16.6], V + 0.3);
  coping(west, [21.75, 32.9], 18.97, V + 0.3);

  // The chapel south of it: a window under a gabled hood, and three roundels.
  const W = 11.99;

  for (const u of [38.1, 39.7, 41.35]) {
    b.use(RUST);
    west.band(
      Array.from({ length: 9 }, (_, i): Span => {
        const turn = -(i / 8) * Math.PI * 2;

        return [u + Math.cos(turn) * 0.4, 10.98 + Math.sin(turn) * 0.4];
      }),
      0.2,
      W + 0.2,
      W
    );
    b.use(GLASS, 0x343434);
    west.disc(u, 10.98, 0.4, W + 0.05, { sides: 8 });
  }

  b.use(WALL);
  west.band(
    [
      [35.55, 8],
      [39.6, 9.35],
      [43.55, 8],
    ],
    0.42,
    W + 0.85,
    W
  );
  b.use(RUST);

  for (const u of [37.9, 39.15, 40.25, 41.45])
    west.block(around(u, 0.13), [4, 8.8], W + 0.26, W, "upright");

  west.block([37.6, 41.75], [3.7, 4], W + 0.4, W);
  b.use(SHADE);
  west.block([33, 35.5], [3.9, 7.9], W + 0.75, W);
  b.use(COPING);
  west.moulding(
    [32.9, 35.6],
    [
      [W, 7.9],
      [W + 0.95, 7.9],
      [W + 0.95, 8.15],
      [W, 9],
    ]
  );

  // The back: three stepped arches in one tall frame, all of it blind.
  const BACK = 37.17;
  b.use(RUST);

  for (const [u, top] of [
    [15.05, 14.1],
    [16.42, 14.9],
    [17.75, 14.1],
  ]) {
    const arch: Opening = {
      u: around(u, 0.42),
      y: [8.3, top],
      rise: 0.9,
      pointed: true,
    };

    lancet(north, arch, BACK + 0.04, 0, SHADE);
    b.use(RUST);
    north.surround(arch, 0.16, BACK + 0.3, BACK);
  }

  north.moulding(
    [14.4, 18.4],
    [
      [BACK, 7.7],
      [BACK + 0.3, 7.95],
      [BACK + 0.42, 8.25],
      [BACK, 8.3],
    ]
  );
  north.block([13.75, 19.15], [16.3, 16.55], BACK + 0.2, 36.9);

  for (const u of [14.2, 18.7])
    north.shape(
      [
        [u - 0.16, 16.55],
        [u + 0.16, 16.55],
        [u, 17.3],
      ],
      BACK + 0.1,
      36.9
    );

  // Hoods over the pairs of small windows round the foot of it.
  const FOOT = 39.55;

  for (const u of [6.78, 9.7, 12.85, 19.97, 23.17, 26.08]) {
    b.use(RUST);
    north.block(around(u, 0.86), [4.5, 4.66], FOOT + 0.16, FOOT - 0.1);
    north.block(around(u, 0.75), [2.86, 3], FOOT + 0.14, FOOT - 0.1);
  }

  // The bay in the middle stands out a little further.
  b.use(RUST);
  north.band(
    [
      [15.35, 4.4],
      [16.38, 4.75],
      [17.4, 4.4],
    ],
    0.16,
    FOOT + 0.5,
    FOOT
  );

  for (const u of [5.6, 8.3, 14.2, 18.7, 24.6])
    pipe(north, u, [1.6, 4.4], FOOT + 0.02);

  coping(north, [5.2, 27.4], 6.09, FOOT);
  coping(east, [74.1, 87.4], 6.09, 11.6);
}

/** A bay of the tower's top: tall louvres behind a mullion that forks. */
function louvres(wall: Elevation, u: number, v: number, foot: number) {
  const { b } = wall;

  const outline = (half: number, top: number, low: number): Span[] => [
    [u - half, low],
    [u + half, low],
    [u + half, 33.5],
    [u + half * 0.45, top],
    [u - half * 0.45, top],
    [u - half, 33.5],
  ];

  b.use(LOUVRE, 0x080808);
  wall.face(
    outline(0.68, 35.35, foot).map(([x, y]) => [x, y, v + 0.03]),
    [0, 0, 1]
  );

  // Its frame, which leans in with the bay's own shoulders.
  b.use(RUST);

  for (const side of [-1, 1]) {
    const line: Span[] = [
      [u + side * 0.68, foot],
      [u + side * 0.68, 33.5],
      [u + side * 0.31, 35.35],
    ];

    wall.band(side < 0 ? line : line.toReversed(), 0.2, v + 0.22, v, false);
  }

  wall.block(around(u, 0.4), [35.35, 35.6], v + 0.22, v);

  // A mullion as far as the shoulders, where it parts in two.
  wall.block(around(u, 0.075), [foot, 32.6], v + 0.18, v, "upright");

  for (const side of [-1, 1]) {
    const line: Span[] = [
      [u, 32.5],
      [u + side * 0.3, 33.3],
      [u + side * 0.66, 33.55],
    ];

    wall.band(side < 0 ? line.toReversed() : line, 0.13, v + 0.18, v, false);
  }

  // The sloping sill under the louvres.
  b.use(SHADE);
  wall.moulding(around(u, 0.68), [
    [v + 0.02, foot - 0.1],
    [v + 0.3, foot + 0.05],
    [v + 0.06, foot + 1.9],
  ]);
}

function tower(b: ModelBuilder) {
  const [east, west, north, south] = [
    facing(b, "east"),
    facing(b, "west"),
    facing(b, "north"),
    facing(b, "south"),
  ];

  for (const [wall, middles, v, foot] of [
    [east, [45.93, 48.28, 50.63], 17.37, 27.3],
    [west, [37.2, 39.55, 41.88], -6.95, 27.3],
    [north, [2.1, 4.45, 6.8], 5.28, 27.3],
    [south, [26.17, 28.52, 30.87], 5.18, 27.3],
  ] as const)
    for (const u of middles) louvres(wall, u, v, foot);

  // The wall the scaffolding hid, the aisle that runs up to it, and its roof.
  b.use(WALL);
  south.block([25, 33.3], [-4, 25.8], 4.86, 3.9, "upright");
  south.block([24.98, 32.05], [25.8, 33.8], 5.14, 3.9, "hung");
  b.loft(
    [25.8, 33.84].map((y): Vec[] => [
      [15.3, y, 5.8],
      [16.73, y, 5.88],
      [16.8, y, 4.3],
    ]),
    { ring: false }
  );
  b.use(SHADE);
  east.block([37.3, 43.4], [-4, 13.9], 11.76, 11.3);
  coping(east, [37.3, 43.4], 13.91, 11.75);
  b.use(SHADE);
  south.face(
    [
      [23.6, 12.8, 5],
      [28.4, 12.8, 5],
      [28.2, 12.8, 11.4],
      [23.5, 12.8, 11.4],
    ],
    [0, 1, 0]
  );

  // Over Molesworth Street: a window with a shelf, under a stone spire.
  const V = 16.97;
  const U = 48.32;
  b.use(LOUVRE, 0x202020);
  east.face(
    [
      [U - 0.7, 13.3, V + 0.05],
      [U + 0.7, 13.3, V + 0.05],
      [U + 0.7, 17.4, V + 0.05],
      [U - 0.7, 17.4, V + 0.05],
    ],
    [0, 0, 1]
  );
  b.use(SHADE);
  east.block(around(U, 0.12), [15.7, 17.3], V + 0.2, V, "upright");
  east.block(around(U, 0.7), [15.5, 15.75], V + 0.24, V);
  b.use(RUST);
  east.moulding(around(U, 1), [
    [V, 12.2],
    [V + 0.35, 12.7],
    [V + 0.7, 13],
    [V + 0.7, 13.35],
    [V, 13.4],
  ]);

  for (const side of [-1, 1])
    east.block(
      around(U + side * 0.8, 0.13),
      [13.3, 17.3],
      V + 0.36,
      V,
      "upright"
    );

  b.use(WORN);
  east.block(around(U, 1), [17.3, 18.5], V + 0.6, V);

  for (const u of [U - 0.86, U, U + 0.86])
    east.shape(
      [
        [u - 0.16, 18.5],
        [u + 0.16, 18.5],
        [u, 19.3],
      ],
      V + 0.6,
      V + 0.3
    );

  const tip = east.at([U, 23.7, V]);

  const base = [
    [U - 0.62, 18.5, V],
    [U - 0.42, 18.5, V + 0.5],
    [U + 0.42, 18.5, V + 0.5],
    [U + 0.62, 18.5, V],
  ] as const;

  for (let i = 1; i < base.length; i++)
    b.triangle(
      east.at([U, 19, V - 1]),
      east.at(base[i - 1]),
      east.at(base[i]),
      tip
    );

  // Two doors at the foot of it, side by side under curling gables.
  for (const u of [46.88, 49.72]) {
    b.use(BRONZE, 0x181818);
    east.face(
      [
        [u - 0.95, -0.6, V + 0.06],
        [u + 0.95, -0.6, V + 0.06],
        [u + 0.95, 3.2, V + 0.06],
        [u - 0.95, 3.2, V + 0.06],
      ],
      [0, 0, 1]
    );
    b.use(WALL);
    east.block([u - 1.3, u - 0.95], [-0.6, 3.2], V + 0.34, V, "upright");
    east.block([u + 0.95, u + 1.3], [-0.6, 3.2], V + 0.34, V, "upright");
    east.block(around(u, 1.38), [3.2, 3.5], V + 0.42, V);
    east.shape(
      [
        [u - 1.2, 3.5],
        [u + 1.2, 3.5],
        [u + 1.1, 4.1],
        [u + 0.6, 4.9],
        [u - 0.6, 4.9],
        [u - 1.1, 4.1],
      ],
      V + 0.3,
      V
    );
    east.disc(u, 5.05, 0.42, V + 0.32, { sides: 8, back: V });
    east.shape(
      [
        [u - 0.14, 5.4],
        [u + 0.14, 5.4],
        [u, 6.2],
      ],
      V + 0.26,
      V
    );
  }

  // Small lights up the north side, for the stair.
  for (const [u, y] of [
    [4.62, 20.2],
    [3.85, 14],
    [4.65, 14.1],
    [5.45, 14],
    [2.55, 10.7],
    [6.75, 10.7],
  ]) {
    const slit: Opening = {
      u: around(u, 0.2),
      y: [y, y + 1.1],
      rise: 0.24,
      pointed: true,
    };

    lancet(north, slit, 4.88, 0x202020);
    b.use(RUST);
    north.surround(slit, 0.1, 4.95, 4.84);
  }

  cap(b);
  spire(b);
}

/** The tower's steep cap: dark metal sheets, with a rib at each joint. */
function cap(b: ModelBuilder) {
  // Its corners at the foot and the top of the slope, a little proud of the
  // block's, from the north-east round to the north-west.
  const foot: Vec[] = [
    [17.29, 33.84, -4.05],
    [16.81, 33.84, 5.97],
    [6.99, 33.84, 5.52],
    [7.45, 33.84, -4.53],
  ];

  const top: Vec[] = [
    [15.55, 38.95, -2.53],
    [15.22, 38.95, 4.15],
    [8.69, 38.95, 3.84],
    [8.99, 38.95, -2.84],
  ];

  const crest = top.map(([x, , z]): Vec => [
    12.14 + (x - 12.14) * 0.24,
    39.95,
    0.67 + (z - 0.67) * 0.24,
  ]);

  b.use(METAL);
  b.loft([foot, top, crest]);
  b.use(RIB);

  const between = (p: Vec, q: Vec, k: number): Vec => [
    p[0] + (q[0] - p[0]) * k,
    p[1] + (q[1] - p[1]) * k,
    p[2] + (q[2] - p[2]) * k,
  ];

  foot.forEach((corner, i) => {
    const next = (i + 1) % foot.length;

    // The middle of the cap is behind each face, so out is away from it.
    const out: Vec = [
      (corner[0] + foot[next][0]) / 2 - 12.14,
      1.5,
      (corner[2] + foot[next][2]) / 2 - 0.67,
    ];

    const lift = 0.05 / Math.hypot(...out);

    for (let n = 0; n <= 11; n++) {
      const k = 0.01 + (n / 11) * 0.98;

      const line = [
        between(corner, foot[next], k - 0.004),
        between(corner, foot[next], k + 0.004),
        between(top[i], top[next], k + 0.006),
        between(top[i], top[next], k - 0.006),
      ].map(([x, y, z]): Vec => [
        x + out[0] * lift,
        y + out[1] * lift,
        z + out[2] * lift,
      ]);

      b.polygon([12.14, 30, 0.67], line);
    }
  });
}

/** The open steel spire: legs that lean in, two ties and a tall thin cross. */
function spire(b: ModelBuilder) {
  const [X, Z] = [12.12, 0.32];

  const leg = (k: number, y: number): Vec => {
    const turn = 0.0488 + ((k + 0.5) * Math.PI) / 2;
    const reach = 1.15 - ((y - 39.2) / 3.5) * 0.72;

    return [X + Math.cos(turn) * reach, y, Z + Math.sin(turn) * reach];
  };

  b.use(STEEL);
  b.sides = 4;

  for (let k = 0; k < 4; k++) {
    b.cylinder(leg(k, 39.2), leg(k, 42.7), 0.1);
    b.cylinder(leg(k, 41.2), leg(k + 1, 41.2), 0.06);
    b.cylinder(leg(k, 42.4), leg(k + 1, 42.4), 0.06);
  }

  b.cylinder([X, 40.6, Z], [X, 45.4, Z], 0.07);
  b.cylinder([X - 0.02, 44.5, Z - 0.42], [X + 0.02, 44.5, Z + 0.42], 0.06);
  b.sides = 8;
}

/** Out from the middle to the front's wall, and how far it's brought forward. */
const FRONT = 47.8;
const OUT = 0.95;

/** Between the two great piers of the front. */
const GAP: Span = [14.18, 18.12];
const MIDDLE = 16.15;

function front(b: ModelBuilder, glass: PaneBuilder) {
  const south = facing(b, "south");
  const face = FRONT + OUT;

  // The two piers, up to their coping, with the short drops under it.
  for (const [l, r] of [
    [10.32, GAP[0]],
    [GAP[1], 21.92],
  ]) {
    b.use(WALL);
    south.block([l, r], [4.4, 22.98], face, FRONT - 0.3);
    b.use(COPING);
    south.block([l - 0.12, r + 0.12], [22.98, 23.2], face + 0.16, FRONT - 0.3);
    b.use(SHADE);

    for (const u of [l + 0.95, r - 0.95])
      south.moulding(around(u, 0.11), [
        [face, 21.7],
        [face + 0.12, 21.95],
        [face + 0.12, 22.6],
        [face, 22.6],
      ]);
  }

  window(south, glass);
  balcony(south);
  hood(south, glass);
  bastion(b, [-8.5, 46.05]);
  bastion(b, [3.72, 46.65]);

  // Small shuttered lights on the front of the aisles and the lower wings.
  for (const [u, sill, top, v] of [
    [6.55, 7.1, 9.7, 37.98],
    [25.95, 7, 9.7, 38.02],
    [6.5, 1.5, 4.7, 43.28],
    [26.15, 1.5, 4.7, 43.48],
    [29.7, 1.5, 4.7, 43.48],
  ]) {
    b.use(TRIM);
    south.block(around(u, 0.5), [top - 1, top], v + 0.12, v);
    south.block(around(u, 0.46), [sill - 0.16, sill], v + 0.16, v);
    south.shape(
      [
        [u - 0.12, top],
        [u + 0.12, top],
        [u, top + 0.6],
      ],
      v + 0.1,
      v
    );
  }

  coping(south, [4.3, 9.4], 6.98, 43.27);
  coping(south, [23.6, 31.95], 6.14, 43.48);
  coping(south, [4.4, 8.4], 13.91, 37.96);
  coping(south, [24.1, 28.1], 13.91, 38.02);

  // The cross on the ridge.
  b.use(BRONZE);
  const [X, Z] = [-2.35, 43.45];
  b.box([X - 0.35, 26.4, Z - 0.35], [X + 0.35, 26.75, Z + 0.35]);
  b.box([X - 0.13, 26.7, Z - 0.13], [X + 0.13, 29.4, Z + 0.13]);
  b.box([X - 0.78, 28.35, Z - 0.12], [X + 0.78, 28.65, Z + 0.12]);
}

/** The great window: five lights, and the ringed cross that stands before it. */
function window(south: Elevation, glass: PaneBuilder) {
  const { b } = south;
  const [SILL, TOP] = [9.1, 18.9];
  const V = FRONT + 0.16;
  const [l, r] = GAP;

  b.use(0x565656, 0x5c5c5c);
  south.face(
    [
      [l, SILL, V - 0.08],
      [r, SILL, V - 0.08],
      [r, TOP, V - 0.08],
      [l, TOP, V - 0.08],
    ],
    [0, 0, 1]
  );

  const stations = straight(south.place(l, V), south.place(r, V), 4);

  for (let i = 1; i < stations.length; i++)
    glass.bay(stations[i - 1], stations[i], {
      bay: i,
      off: 0,
      foot: [SILL, SILL],
      head: [TOP, TOP],
      sill: SILL,
      rise: 2.45,
      lookAt: PANE,
    });

  // The slim posts in pairs either side, each pair on a block.
  b.use(TRIM);

  for (const side of [-1, 1]) {
    for (const off of [0.98, 1.44])
      south.block(
        around(MIDDLE + side * off, 0.07),
        [9.8, 18.9],
        V + 0.36,
        V,
        "upright"
      );

    south.block(
      side < 0 ? [MIDDLE - 1.6, MIDDLE - 0.86] : [MIDDLE + 0.86, MIDDLE + 1.6],
      [9.1, 9.85],
      V + 0.42,
      V
    );
    south.block(
      side < 0 ? [MIDDLE - 1.52, MIDDLE - 0.9] : [MIDDLE + 0.9, MIDDLE + 1.52],
      [12, 12.2],
      V + 0.34,
      V
    );
  }

  // The ring, and the cross over it.
  const ring = Array.from({ length: 21 }, (_, i): Span => {
    const turn = -(i / 20) * Math.PI * 2;

    return [MIDDLE + Math.cos(turn) * 1.4, 16.85 + Math.sin(turn) * 1.4];
  });

  south.band(ring, 0.19, V + 0.62, V + 0.3);
  south.block(around(MIDDLE, 0.2), [9.35, 18.75], V + 0.95, V + 0.2);

  for (const side of [-1, 1]) {
    const reach = (from: number, to: number): Span =>
      side < 0 ? [MIDDLE - to, MIDDLE - from] : [MIDDLE + from, MIDDLE + to];

    south.block(reach(0.2, 1.05), [16.92, 17.12], V + 0.72, V + 0.3);
    south.block(reach(0.2, 1.05), [16.55, 16.75], V + 0.72, V + 0.3);
    south.block(reach(1.05, 1.86), [16.5, 17.16], V + 0.76, V + 0.2);
  }
}

/** The balcony over it, on two brackets, where the bell hangs. */
function balcony(south: Elevation) {
  const { b } = south;
  const V = FRONT + 0.03;

  // What's behind: a wall in shadow, and a dark way through.
  b.use(SHADE, 0x0c0c0c);
  south.face(
    [
      [GAP[0], 18.9, V],
      [GAP[1], 18.9, V],
      [GAP[1], 21.95, V],
      [GAP[0], 21.95, V],
    ],
    [0, 0, 1]
  );
  b.use(LOUVRE, 0x181818);
  south.face(
    [
      [15.2, 19.4, V + 0.03],
      [17.1, 19.4, V + 0.03],
      [17.1, 21.4, V + 0.03],
      [15.2, 21.4, V + 0.03],
    ],
    [0, 0, 1]
  );

  const ring = (out: number, wide: number, y: number): Vec[] =>
    [
      [-wide, V],
      [-wide, FRONT + 0.55 + out],
      [-wide * 0.62, FRONT + 1.1 + out],
      [wide * 0.62, FRONT + 1.1 + out],
      [wide, FRONT + 0.55 + out],
      [wide, V],
    ].map(([u, v]) => south.at([MIDDLE + u, y, v]));

  b.use(TRIM);
  b.loft(
    [
      ring(-0.42, 1.35, 18.75),
      ring(0, 1.78, 19.2),
      ring(0.1, 1.86, 20.3),
      ring(0.22, 1.94, 20.32),
      ring(0.22, 1.94, 20.5),
    ],
    { ring: false }
  );

  // The slits cut in its front.
  b.use(LOUVRE);

  for (let i = 0; i < 7; i++) {
    const u = MIDDLE + (i - 3) * 0.31;
    south.face(
      [
        [u - 0.06, 19.55, FRONT + 1.2],
        [u, 19.4, FRONT + 1.18],
        [u + 0.06, 19.55, FRONT + 1.2],
        [u + 0.06, 20.05, FRONT + 1.22],
        [u, 20.2, FRONT + 1.23],
        [u - 0.06, 20.05, FRONT + 1.22],
      ],
      [0, 0, 1]
    );
  }

  b.use(TRIM);

  for (const u of [MIDDLE - 1.2, MIDDLE + 1.2])
    south.moulding(around(u, 0.17), [
      [V, 17.9],
      [V + 0.28, 18.05],
      [V + 0.36, 18.5],
      [V + 0.7, 18.95],
      [V, 18.95],
    ]);

  // The bell, under the eaves.
  b.use(BRONZE);
  const bell = south.at([MIDDLE, 21.75, FRONT + 0.75]);
  b.loft(
    [
      [0.1, 21.75],
      [0.19, 21.62],
      [0.23, 21.35],
      [0.34, 21.15],
    ].map(([radius, y]) =>
      Array.from({ length: 8 }, (_, i): Vec => {
        const turn = (i / 8) * Math.PI * 2;

        return [
          bell[0] + Math.cos(turn) * radius,
          y,
          bell[2] + Math.sin(turn) * radius,
        ];
      })
    )
  );
}

/** The glass that sweeps out over the way in, on piers of old stone. */
function hood(south: Elevation, glass: PaneBuilder) {
  const { b } = south;
  const [L, R] = [13.95, 18.35];

  /** Down it: how far out, and how high. */
  const SWEEP: Span[] = [
    [0.55, 9.05],
    [0.6, 7.9],
    [0.74, 7],
    [1.02, 6.2],
    [1.5, 5.6],
    [2.1, 5.25],
    [2.12, 4.2],
  ];

  b.use(0x5c5c5c, 0x505050);

  for (let i = 1; i < SWEEP.length; i++) {
    const [[v, y], [w, z]] = [SWEEP[i - 1], SWEEP[i]];
    south.face(
      [
        [L, y, FRONT + v],
        [R, y, FRONT + v],
        [R, z, FRONT + w],
        [L, z, FRONT + w],
      ],
      [0, w - v, y - z]
    );
  }

  // Its steel, on the lines of the sweep and across the foot.
  b.use(BRONZE);

  for (let k = 0; k <= 4; k++) {
    const u = L + ((R - L) * k) / 4;

    for (let i = 1; i < SWEEP.length; i++) {
      const [[v, y], [w, z]] = [SWEEP[i - 1], SWEEP[i]];
      south.face(
        [
          [u - 0.05, y + 0.05, FRONT + v + 0.06],
          [u + 0.05, y + 0.05, FRONT + v + 0.06],
          [u + 0.05, z + 0.05, FRONT + w + 0.06],
          [u - 0.05, z + 0.05, FRONT + w + 0.06],
        ],
        [0, w - v, y - z]
      );
    }
  }

  south.block([L - 0.05, R + 0.05], [4.1, 4.24], FRONT + 2.22, FRONT + 1.95);
  south.block([L - 0.05, R + 0.05], [5.2, 5.3], FRONT + 2.2, FRONT + 2);
  south.block([L, R], [9.02, 9.16], FRONT + 0.7, FRONT);

  // Stepped piers either side, stone at the foot and fluted above.
  for (const u of [13.2, 19.1]) {
    b.use(STONE);
    south.block(around(u, 0.62), [-1.2, 0.5], FRONT + 2.75, FRONT);
    south.block(around(u, 0.52), [0.5, 3.3], FRONT + 2.6, FRONT);
    south.block(around(u, 0.6), [3.3, 3.55], FRONT + 2.68, FRONT);
    b.use(SHADE);
    south.block(around(u, 0.38), [3.55, 6.5], FRONT + 2, FRONT);
    b.use(TRIM);
    south.moulding(around(u, 0.4), [
      [FRONT, 6.5],
      [FRONT + 2.05, 6.5],
      [FRONT + 1.95, 6.8],
      [FRONT + 1.5, 7.2],
      [FRONT + 1.42, 7.6],
      [FRONT, 7.6],
    ]);
    b.use(SHADE);
    south.block(around(u, 0.3), [7.6, 10], FRONT + 1.35, FRONT);
    b.use(TRIM);
    south.block(around(u, 0.36), [10, 10.25], FRONT + 1.42, FRONT);
    b.use(WALL);
    south.row(around(u, 0.26), [7.7, 9.9], FRONT + 1.37, 0.17, 0.05);
    south.row(around(u, 0.32), [3.7, 6.4], FRONT + 2.02, 0.2, 0.06);
  }

  // The dark of the porch, its glass doors and the lintels over it.
  b.use(0x5a5a5a, 0x5a5a5a);
  south.face(
    [
      [10.95, -1.2, FRONT + 0.04],
      [21.6, -1.2, FRONT + 0.04],
      [21.6, 4.3, FRONT + 0.04],
      [10.95, 4.3, FRONT + 0.04],
    ],
    [0, 0, 1]
  );

  const doors = straight(
    south.place(11.2, FRONT + 0.3),
    south.place(21.1, FRONT + 0.3),
    8
  );

  for (let i = 1; i < doors.length; i++)
    glass.bay(doors[i - 1], doors[i], {
      bay: i,
      off: 0,
      foot: [-0.4, -0.4],
      head: [3, 3],
      sill: -0.4,
      rise: 2.4,
      lookAt: PANE,
    });

  b.use(STONE);

  for (const u of [15.2, 17.1])
    south.block(around(u, 0.28), [-1.2, 3.2], FRONT + 1.3, FRONT + 0.7);

  b.use(WORN);

  for (const [l, r] of [
    [10.9, 12.8],
    [19.5, 21.7],
  ])
    south.block([l, r], [2.75, 4.45], FRONT + 1.15, FRONT);

  b.use(TRIM, 0x202020);
  south.block([12.8, 19.5], [3.2, 4.2], FRONT + 1.05, FRONT, "hung");

  // The top of the steps, in brick.
  b.use(BRICK);
  south.block([10.4, 21.9], [-2.4, -0.42], FRONT + 3, FRONT);

  for (let i = 1; i < 7; i++)
    south.block(
      [10.4 - i * 0.12, 21.9 + i * 0.12],
      [-2.4, -0.42 - i * 0.15],
      FRONT + 3 + i * 0.38,
      FRONT + 2.6 + i * 0.38,
      "all"
    );
}

/** An eight-sided bastion, fluted, over the one in the block. */
function bastion(b: ModelBuilder, [x, z]: Place) {
  const ring = (y: number, wide: number, deep: number): Vec[] =>
    [
      [-wide, deep - 0.75],
      [-wide + 0.8, deep],
      [wide - 0.8, deep],
      [wide, deep - 0.75],
      [wide, -deep],
      [-wide, -deep],
    ].map(([u, v]) => [
      x + u * 0.9988 - v * 0.0484,
      y,
      z + u * 0.0484 + v * 0.9988,
    ]);

  b.use(WORN);
  b.loft([ring(-4, 1.72, 3.35), ring(5.7, 1.5, 2.95)], { caps: false });
  b.use(TRIM);
  b.loft([ring(5.7, 1.5, 2.95), ring(7.1, 1.55, 3)], { caps: false });
  b.use(COPING);
  b.loft([ring(7.1, 1.64, 3.1), ring(7.3, 1.68, 3.14), ring(7.56, 1.62, 3.08)]);

  // The leaves cut round the top of it.
  const [low, high] = [ring(5.8, 1.53, 2.99), ring(7, 1.58, 3.04)];
  b.use(SHADE);

  for (let i = 0; i < 5; i++) {
    const [p, q] = [low[(i + 5) % 6], low[(i + 6) % 6]];
    const [s, t] = [high[(i + 5) % 6], high[(i + 6) % 6]];

    const count = Math.max(
      2,
      Math.round(Math.hypot(q[0] - p[0], q[2] - p[2]) / 0.4)
    );

    const mix = (from: Vec, to: Vec, k: number): Vec => [
      from[0] + (to[0] - from[0]) * k,
      from[1] + (to[1] - from[1]) * k,
      from[2] + (to[2] - from[2]) * k,
    ];

    for (let k = 0; k < count; k++)
      b.triangle(
        [x, 6.4, z],
        mix(p, q, (k + 0.2) / count),
        mix(p, q, (k + 0.8) / count),
        mix(s, t, (k + 0.5) / count)
      );
  }
}

/** The survey's scaffolding, and the cone where the tower's spire is. */
const GONE: Civic["gone"] = [
  {
    outline: [
      [16.87, 4.86],
      [17.1, 4.86],
      [17.0, 7.9],
      [16.87, 7.9],
    ],
    high: 32.3,
  },
  {
    outline: [
      [9.2, 5.62],
      [17.25, 6.02],
      [16.9, 11.8],
      [9.2, 11.4],
    ],
    high: 32.3,
  },
  {
    outline: [
      [10.7, -1.1],
      [13.55, -1.1],
      [13.55, 1.75],
      [10.7, 1.75],
    ],
    high: 44.5,
  },
];

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();

  nave(b);
  chancel(b);
  tower(b);
  front(b, glass);

  return { solid: b.build(), glass: glass.build() };
}

export const cathedral: Civic = {
  id: "cathedral",
  name: "Wellington Cathedral of Saint Paul",
  osm: 47113870,
  site: [1748862.9, 5429048.1, 17.5],
  gone: GONE,
  create,
};
