import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, head, type Opening, type Span } from "./elevation";
import type { Place } from "./plan";
import {
  around,
  buttress,
  ledge,
  pane,
  pointed,
  ring,
  spirelet,
  traceried,
} from "./stMaryOfTheAngels";
import type { Civic } from "./types";

// St John's in the City on Willis Street, Thomas Turnbull's timber Gothic
// church of 1885: cream weatherboards, white trim and red roofs. A tall tower
// with paired louvres, a skirt of roof and a spire with four gabled louvres at
// its foot; a short one to match on the other side; the nave's gable between
// them over a canted porch, and long rows of traceried windows down the sides.
//
// The council's 2022 model has every wall and roof, and both spires' true
// heights. Everything else is set out in metres on its photos of each side.
// The shapes are from Heritage New Zealand's photo of the front and one of
// 2022 on Commons by Itineris55. Trees hide the lower half of the south-east
// side, whose windows are taken to match the other's, as they do in a photo of
// the 1890s. How far things stand out is a guess.

export const BOARD = 0x919191;
export const WHITE = 0xaeaeae;
const SEAM = 0x828282;
const DARK = 0x5c5c5c;
const ROOF = 0x5e5e5e;
const DOOR = 0x5a5a5a;
const GLASS = 0x3e3e3e;
const GLOW = 0x3a3a3a;
const VOID = 0x3c3c3c;
const LEAD = 0x6c6c6c;

/** The tall tower's eaves, which heights are read down from. */
const TOP = 21.53;

const down = (metres: number) => TOP - metres;

/** The way the front runs, from left to right. */
const FRONT: Place = [-0.9122, -0.4098];

/** A dark hood over an arch, and the line it runs on into each way. */
export function hood(
  wall: Elevation,
  hole: Opening,
  v: number,
  run?: Span,
  tint = DARK
) {
  const [l, r] = hole.u;
  const grow = 0.17;
  wall.b.use(tint);

  const line = head({
    u: [l - grow, r + grow],
    y: [hole.y[0], hole.y[1] + grow * 1.3],
    rise: (hole.rise ?? 0) + grow,
    pointed: hole.pointed,
  });

  wall.band(line, 0.085, v + 0.13, v, false);

  if (!run) return;
  const y = line[0][1];
  ledge(wall, [run[0], l - grow], [y, y + 0.1], v + 0.09, v);
  ledge(wall, [r + grow, run[1]], [y, y + 0.1], v + 0.09, v);
}

/** A window of two lights under a small quatrefoil, with its sill and bars. */
export function twoLight(
  wall: Elevation,
  hole: Opening,
  v: number,
  { bars = 4, glow = GLOW }: { bars?: number; glow?: number } = {}
) {
  const [l, r] = hole.u;
  const [sill, top] = hole.y;
  traceried(wall, hole, 2, v, { stone: WHITE, glass: GLASS, glow, bar: 0.13 });
  wall.b.use(WHITE);
  wall.block([l - 0.1, r + 0.1], [sill - 0.14, sill], v + 0.16, 0);
  const spring = top - (hole.rise ?? 0);

  for (let i = 1; i <= bars; i++) {
    const y = sill + ((spring - sill) * i) / (bars + 0.5);
    wall.skin([l, r], [y, y + 0.05], v + 0.045, []);
  }
}

/** A single light in a white frame. */
export function lancet(wall: Elevation, hole: Opening, v: number, glow = GLOW) {
  const [l, r] = hole.u;
  const [sill, top] = hole.y;
  wall.b.use(WHITE);
  pane(
    wall,
    {
      ...hole,
      u: [l - 0.09, r + 0.09],
      y: [sill - 0.12, top + 0.13],
      rise: (hole.rise ?? 0) + 0.09,
    },
    v
  );
  wall.b.use(GLASS, glow);
  pane(wall, hole, v + 0.02);
}

/** A square tower's four walls: the first runs along `way`, `half` m out. */
export const fourWalls = (
  b: ModelBuilder,
  [x, z]: Place,
  [dx, dz]: Place,
  half: number
) =>
  [
    [dx, dz],
    [dz, -dx],
    [-dx, -dz],
    [-dz, dx],
  ].map(([p, q]) => {
    // Out from the wall's (-q, p).
    const start: Place = [x - q * half - p * half, z + p * half - q * half];

    return new Elevation(b, start, [
      start[0] + p * half * 2,
      start[1] + q * half * 2,
    ]);
  });

/**
 * A tower's roof: square at its eaves, and by the foot of its spire
 * eight-sided. Each row's a height and how far out its sides are.
 */
export function steeple(
  b: ModelBuilder,
  middle: Place,
  way: Place,
  rows: readonly { y: number; half: number; square?: boolean }[]
) {
  const walls = fourWalls(b, middle, way, 1);

  b.loft(
    rows.map(({ y, half, square }): Vec[] =>
      walls.flatMap((wall) => {
        const corner = square ? half : half * Math.SQRT1_2;
        const cut = half * 0.414;

        return [
          wall.at([1 - corner, y, corner - 1]),
          wall.at([1 - cut, y, half - 1]),
          wall.at([1 + cut, y, half - 1]),
        ];
      })
    ),
    { caps: false }
  );
}

/** A small gabled louvre on a spire's side, `v` m out. */
export function lucarne(
  wall: Elevation,
  u: number,
  half: number,
  [low, eave, apex]: readonly [number, number, number],
  v: number,
  roof = ROOF
) {
  const { b } = wall;
  b.use(WHITE);
  wall.face(
    [
      [u - half, low, v],
      [u + half, low, v],
      [u + half, eave, v],
      [u, apex, v],
      [u - half, eave, v],
    ],
    [0, 0, 1]
  );

  for (const side of [-1, 1])
    wall.face(
      [
        [u + side * half, low, v],
        [u + side * half, eave, v],
        [u + side * half, eave, v - 1.2],
        [u + side * half, low, v - 1.2],
      ],
      [side, 0, 0]
    );
  const louvre = pointed(u, half * 0.58, [low + 0.2, eave + half * 0.35]);
  b.use(VOID);
  pane(wall, louvre, v + 0.02);
  b.use(WHITE);
  wall.row(louvre.u, [low + 0.2, eave - 0.2], v + 0.03, half * 2, half * 0.08);

  for (let y = low + 0.34; y < eave; y += 0.26)
    wall.skin(louvre.u, [y, y + 0.1], v + 0.035, []);

  // Its roof runs back into the spire.
  b.use(roof);
  const over = half + 0.13;
  const foot = eave - 0.12;

  for (const side of [-1, 1]) {
    wall.face(
      [
        [u + side * over, foot, v + 0.12],
        [u, apex + 0.1, v + 0.12],
        [u, apex + 0.1, v - 1.4],
        [u + side * over, foot, v - 1.4],
      ],
      [side, 1, 0]
    );
    wall.face(
      [
        [u + side * over, foot, v + 0.12],
        [u, apex + 0.1, v + 0.12],
        [u, apex - 0.05, v + 0.12],
        [u + side * over, foot - 0.15, v + 0.12],
      ],
      [0, 0, 1]
    );
  }
}

/** An iron finial: a ball, a rod and a cross in a ring. */
export function finial(
  wall: Elevation,
  [u, v]: Span,
  [low, high]: Span,
  tint = 0x565656
) {
  const { b } = wall;
  const tall = high - low;
  const at = wall.place(u, v);
  const thin = Math.min(0.04, tall * 0.022);
  b.use(WHITE);
  b.loft(
    [
      ring(at, tall * 0.02, low - tall * 0.08, 6),
      ring(at, tall * 0.075, low + tall * 0.03, 6),
      ring(at, tall * 0.075, low + tall * 0.07, 6),
      ring(at, tall * 0.02, low + tall * 0.15, 6),
    ],
    { caps: false }
  );
  b.use(tint);
  wall.block(around(u, thin), [low, high], v + thin, v - thin, "upright");
  const middle = low + tall * 0.62;
  wall.block(around(u, tall * 0.2), around(middle, thin), v + thin, v - thin);
  wall.band(
    Array.from({ length: 9 }, (_, i): Span => {
      const angle = Math.PI - (i / 8) * Math.PI * 2;

      return [
        u + Math.cos(angle) * tall * 0.1,
        middle + Math.sin(angle) * tall * 0.1,
      ];
    }),
    thin * 1.5,
    v + thin,
    v - thin,
    false
  );
}

/** Brackets under a tower's eaves, and the white band they stand on. */
export function brackets(
  wall: Elevation,
  [l, r]: Span,
  [low, high]: Span,
  v: number,
  every = 0.42
) {
  const { b } = wall;
  b.use(WHITE);
  ledge(wall, [l - v, r + v], [low, high], v);
  ledge(wall, [l - v - 0.08, r + v + 0.08], [low, low + 0.12], v + 0.08, v);
  b.use(0x8a8a8a);
  wall.row([l, r], [low + 0.28, high - 0.02], v + 0.015, every, every * 0.5);
}

/** A gable's white bargeboards, from its left foot over its top. */
export const barge = (
  wall: Elevation,
  line: readonly Span[],
  wide: number,
  v: number,
  back: number
) => {
  wall.b.use(WHITE);
  // The band is on the line's upper side: down by its own width.
  wall.band(
    line.map(([u, y]): Span => [u, y - wide * 1.2]),
    wide,
    v,
    back
  );
};

/** A clasping buttress at a corner, with a gabled head. */
export function clasp(
  wall: Elevation,
  span: Span,
  low: number,
  stages: readonly (readonly [number, number])[],
  tint = BOARD
) {
  const { b } = wall;
  const [l, r] = span;
  const [top, out] = stages[stages.length - 1];
  b.use(tint);
  buttress(wall, span, low, stages, 0.02);
  b.use(WHITE);

  for (const [high, far] of stages.slice(0, -1))
    ledge(wall, [l - 0.03, r + 0.03], [high - 0.5, high - 0.38], far + 0.05);
  wall.shape(
    [
      [l - 0.05, top - 0.75],
      [r + 0.05, top - 0.75],
      [(l + r) / 2, top + 0.1],
    ],
    out + 0.07,
    0
  );
}

/** The top of the tall tower: louvres between piers, on every side. */
function belfry(b: ModelBuilder, middle: Place) {
  const half = 2.6;
  const walls = fourWalls(b, middle, FRONT, half);

  // The skirt of roof its piers stand on.
  b.use(ROOF);
  steeple(b, middle, FRONT, [
    { y: down(7.8), half: 3.22, square: true },
    { y: down(7.55), half: 3.22, square: true },
    { y: down(6.25), half: 2.56, square: true },
  ]);

  for (const wall of walls) {
    brackets(wall, [0, half * 2], [down(1.25), down(0.1)], 0.12);

    for (const u of [half - 0.93, half + 0.93]) {
      const hole = pointed(u, 0.42, [down(6.15), down(1.95)], 0.66);
      b.use(WHITE);
      pane(wall, pointed(u, 0.53, [down(6.3), down(1.78)], 0.78), 0.05);
      b.use(VOID);
      pane(wall, hole, 0.07);
      b.use(WHITE);

      // Eight boards with a scalloped foot, that lean out.
      for (let i = 0; i < 8; i++) {
        const y = down(6.05) + i * 0.46;
        wall.face(
          [
            [u - 0.4, y, 0.2],
            [u + 0.4, y, 0.2],
            [u + 0.4, y + 0.26, 0.08],
            [u - 0.4, y + 0.26, 0.08],
          ],
          [0, 0.4, 1]
        );
      }

      hood(wall, hole, 0.05);
    }

    b.use(WHITE);

    for (const [l, r] of [
      [0, 0.7],
      [half - 0.23, half + 0.23],
      [half * 2 - 0.7, half * 2],
    ])
      buttress(
        wall,
        [l, r],
        down(7.3),
        [
          [down(4.3), 0.36],
          [down(2.1), 0.26],
          [down(1.2), 0.16],
        ],
        0.02
      );
  }
}

/** The tall tower's spire, up from its eaves. */
function tallSpire(b: ModelBuilder, middle: Place, foot: Place) {
  b.use(DARK);
  steeple(b, middle, FRONT, [
    { y: 21.35, half: 2.75, square: true },
    { y: 21.5, half: 3, square: true },
    { y: 21.75, half: 3.05, square: true },
  ]);
  b.use(ROOF);
  steeple(b, middle, FRONT, [
    { y: 21.75, half: 3.06, square: true },
    { y: 22.45, half: 2.2, square: true },
    { y: 23.35, half: 1.76 },
  ]);
  steeple(b, foot, FRONT, [
    { y: 23.2, half: 1.78 },
    { y: 43.6, half: 0.07 },
  ]);
  const walls = fourWalls(b, foot, FRONT, 1.95);
  walls.forEach((wall) => {
    lucarne(wall, 1.95, 0.43, [22.75, 24.75, 26], 0);
    b.use(0x565656);
    wall.block(around(1.95, 0.02), [26, 26.6], 0.02, -0.02, "upright");
  });
  finial(walls[0], [1.95, -1.95], [43.6, 45.9]);
}

/** The short tower's roof. */
function shortSpire(b: ModelBuilder, middle: Place, foot: Place) {
  b.use(DARK);
  steeple(b, middle, FRONT, [
    { y: 13.5, half: 2.3, square: true },
    { y: 13.62, half: 2.6, square: true },
    { y: 13.88, half: 2.66, square: true },
  ]);
  b.use(ROOF);
  steeple(b, middle, FRONT, [
    { y: 13.88, half: 2.67, square: true },
    { y: 14.4, half: 2.1, square: true },
    { y: 15, half: 1.72 },
  ]);
  steeple(b, foot, FRONT, [
    { y: 14.45, half: 1.8 },
    { y: 21.5, half: 0.09 },
  ]);
  const walls = fourWalls(b, foot, FRONT, 1.72);
  walls.forEach((wall) => {
    lucarne(wall, 1.72, 0.34, [14.7, 15.75, 16.5], 0);
    b.use(0x565656);
    wall.block(around(1.72, 0.02), [16.5, 17.2], 0.02, -0.02, "upright");
  });
  finial(walls[0], [1.72, -1.72], [21.45, 23.3]);
}

/** Both towers' walls below their roofs. */
function towers(b: ModelBuilder) {
  const tall = new Elevation(b, [16.98, -9.19], [7.91, -13.41]);
  const south = new Elevation(b, [2.67, 21.61], [6.88, 12.54]);
  const short = new Elevation(b, [16.52, -8.17], [7.35, -12.17]);
  const west = new Elevation(b, [0.47, -16.8], [-3.54, -7.64]);

  // The tall one's front and its south-east side.
  for (const [wall, l, r] of [
    [tall, -0.05, 5.6],
    [south, 28.25, 34],
  ] as const) {
    const middle = (l + r) / 2;
    const own: Span = [l + 0.72, r - 0.72];
    const window = pointed(middle, 0.62, [down(14.85), down(11.2)], 1.05);
    twoLight(wall, window, 0.08);
    hood(wall, window, 0.06, own);
    b.use(WHITE);
    ledge(wall, own, [down(15.4), down(15.1)], 0.16);
    brackets(wall, [l, r], [down(8.95), down(7.9)], 0.12);

    for (const [from, to] of [
      [l, l + 0.75],
      [r - 0.75, r],
    ] as const)
      clasp(wall, [from, to], -4, [
        [down(16.4), 0.62],
        [down(12.5), 0.44],
        [down(9.1), 0.24],
      ]);
  }

  // Its door, under a gable of its own.
  const door = pointed(2.72, 0.95, [0.9, down(17.45)], 1.25);
  b.use(BOARD);
  tall.block([1.05, 4.4], [-4, down(17.9)], 0.72, 0, "upright");
  tall.shape(
    [
      [1.05, down(17.9)],
      [4.4, down(17.9)],
      [2.72, down(15.9)],
    ],
    0.72
  );
  b.use(WHITE);
  tall.band(
    [
      [0.8, down(18.15)],
      [2.72, down(15.85)],
      [4.65, down(18.15)],
    ],
    0.26,
    0.95,
    0
  );
  tall.surround(door, 0.24, 0.86, 0.6);
  hood(tall, pointed(2.72, 1.12, door.y, 1.42), 0.72);
  b.use(DOOR);
  pane(tall, door, 0.75);
  b.use(VOID);
  tall.skin(around(2.72, 0.02), [0.9, down(18.2)], 0.77, []);

  // The south-east side's lower window.
  const lower = pointed(31.1, 0.55, [down(20), down(17.2)], 0.85);
  twoLight(south, lower, 0.08, { bars: 2 });
  hood(south, lower, 0.06);

  // The short one's: two windows, one over the other.
  const own: Span = [14.65, 17.5];
  const upper = pointed(16.05, 0.66, [down(14.8), down(11.35)], 1.05);
  twoLight(short, upper, 0.08);
  hood(short, upper, 0.06, own);
  const under = pointed(16.05, 0.66, [down(19.15), down(17)], 1.05);
  twoLight(short, under, 0.08, { bars: 1 });
  hood(short, under, 0.06);
  b.use(WHITE);
  ledge(short, own, [down(15.55), down(15.2)], 0.16);
  ledge(short, own, [down(20.35), down(20)], 0.16);
  brackets(short, [14, 18.15], [down(9.1), down(8)], 0.12);

  for (const span of [
    [14, 14.62],
    [17.52, 18.14],
  ] as const)
    clasp(short, span, -4, [
      [down(16.5), 0.62],
      [down(12.8), 0.44],
      [down(9.2), 0.24],
    ]);

  // Round its corner: plain boards, over a gabled porch.
  brackets(west, [1.45, 5.55], [down(9.1), down(8)], 0.12);

  for (const span of [
    [1.5, 2.05],
    [4.95, 5.5],
  ] as const)
    clasp(west, span, 5.4, [
      [down(12.8), 0.4],
      [down(9.2), 0.22],
    ]);

  const porch = new Elevation(b, [-1.33, -17.61], [-5.37, -8.46]);
  barge(
    porch,
    [
      [0.95, down(16.05)],
      [3.36, down(14.05)],
      [5.75, down(16.05)],
    ],
    0.26,
    0.24,
    -0.5
  );
  const light = pointed(3.3, 0.24, [down(18.85), down(17.35)], 0.36);
  lancet(porch, light, 0.05);
  hood(porch, light, 0.04, [2.4, 4.2]);
  b.use(WHITE);
  ledge(porch, [1.3, 5.5], [down(19.4), down(19.2)], 0.14);
}

/** The nave's gable, between the towers, over the canted porch. */
function gable(b: ModelBuilder) {
  // Clear of the gable's top, which leans out.
  const wall = new Elevation(b, [16.02, -7.06], [6.95, -11.29]);
  const middle = 9.82;
  const [l, r]: Span = [5.75, 13.95];
  const slope = (u: number) => down(5.95) - Math.abs(u - middle) * 0.83;

  barge(
    wall,
    [
      [l, slope(l) + 0.2],
      [middle, slope(middle) + 0.24],
      [r, slope(r) + 0.2],
    ],
    0.36,
    0.4,
    -0.2
  );

  const great = pointed(middle, 0.8, [down(15), down(10.15)], 1.35);
  twoLight(wall, great, 0.07, { bars: 2, glow: 0x505050 });
  hood(wall, great, 0.05, [8.4, 11.22]);

  for (const u of [7.7, 11.94]) {
    const light = pointed(u, 0.36, [down(15), down(12.15)], 0.56);
    lancet(wall, light, 0.07);
    hood(wall, light, 0.05, u < middle ? [l, 8.4] : [11.22, r]);
  }

  // A louvre high up.
  const louvre = pointed(middle, 0.55, [down(8.7), down(7.75)], 0.75);
  hood(wall, louvre, 0.05);
  b.use(WHITE);
  pane(wall, louvre, 0.07);
  b.use(SEAM);

  for (const [y, half] of [
    [0.15, 0.5],
    [0.36, 0.42],
    [0.57, 0.28],
  ])
    wall.skin(
      around(middle, half),
      [down(8.7) + y, down(8.7) + y + 0.07],
      0.085,
      []
    );

  b.use(WHITE);
  wall.moulding(
    [l, r],
    [
      [0, down(16.15)],
      [0.24, down(16.05)],
      [0.24, down(15.75)],
      [0, down(15.6)],
    ],
    false
  );
  finial(wall, [middle, 0.1], [down(5.7), down(3.7)]);
}

/** The canted porch: a gabled doorway, with a door on each side of it. */
function porch(b: ModelBuilder) {
  const wall = new Elevation(b, [18.09, -11.66], [8.98, -15.8]);
  const left = new Elevation(b, [12.2, -11.6], [11.75, -14.45]);
  const right = new Elevation(b, [7.1, -16.65], [3.5, -12.7]);
  const middle = 9.62;

  for (const [side, l, r, u] of [
    [wall, 6.95, 12.1, undefined],
    [left, 0, 2.85, 1.6],
    [right, 0.1, 4.6, 1.6],
  ] as const) {
    b.use(WHITE);
    side.moulding(
      [l - 0.1, r + 0.1],
      [
        [0, 4.35],
        [0.1, 4.4],
        [0.1, 4.75],
        [0.3, 4.95],
        [0.34, 5.2],
        [0, 5.28],
      ],
      false
    );
    b.use(LEAD);
    side.face(
      [
        [l - 0.1, 5.24, 0.34],
        [r + 0.1, 5.24, 0.34],
        [r - 0.6, 5.62, -1.4],
        [l + 0.6, 5.62, -1.4],
      ],
      [0, 1, 0]
    );

    if (u === undefined) continue;
    const door = pointed(u, 0.5, [1, 3.75], 0.45);
    hood(side, door, 0.03);
    b.use(WHITE);
    side.surround(door, 0.09, 0.09, 0);
    b.use(DOOR);
    pane(side, door, 0.05);
  }

  // The gabled piece in front.
  const near = 0.55;
  const arch = pointed(middle, 1.02, [1, down(17)], 1.35);
  b.use(BOARD);
  wall.skin([7.95, 11.3], [-3, 4.6], near, [arch], 0);
  wall.face(
    [
      [7.95, 4.6, near],
      [11.3, 4.6, near],
      [middle, 6.35, near],
    ],
    [0, 0, 1]
  );
  b.use(ROOF);

  for (const side of [-1, 1])
    wall.face(
      [
        [middle + side * 1.75, 4.65, near],
        [middle, 6.45, near],
        [middle, 6.45, -2.2],
        [middle + side * 1.75, 4.65, -2.2],
      ],
      [side, 1, 0]
    );
  b.use(WHITE);
  wall.band(
    [
      [7.9, 4.42],
      [middle, 6.28],
      [11.34, 4.42],
    ],
    0.24,
    near + 0.22,
    0
  );
  wall.band(head(arch), 0.16, near + 0.1, near, false);
  hood(wall, pointed(middle, 1.16, arch.y, 1.48), near);
  finial(wall, [middle, near + 0.05], [6.6, 7.9]);
  b.use(DOOR);
  pane(wall, arch, 0.06);
  b.use(VOID);
  wall.skin(around(middle, 0.02), [1, 3.4], 0.08, []);
  b.use(SEAM);
  wall.block([8.3, 10.95], [-3, 1], near + 0.5, 0);
  wall.block([8.1, 11.15], [-3, 0.8], near + 0.85, 0);

  for (const u of [7.62, 11.62]) {
    b.use(BOARD);
    buttress(
      wall,
      around(u, 0.34),
      -3,
      [
        [3.6, 0.95],
        [4.9, 0.8],
      ],
      0
    );
    b.use(WHITE);
    wall.block(around(u, 0.4), [4.7, 4.95], 0.86, 0);
    wall.block(around(u, 0.29), [4.95, 5.75], 0.75, 0.17);
    wall.block(around(u, 0.4), [5.72, 5.9], 0.86, 0.06);
    b.use(ROOF);
    spirelet(wall, [u, 0.46], [5.9, 7.3], 0.38);
    b.use(WHITE);
    spirelet(wall, [u, 0.46], [7.15, 7.65], 0.09);
  }
}

/** The nave's long sides. */
function sides(b: ModelBuilder) {
  const west = new Elevation(b, [1.12, -16.51], [-3, -7.4]);
  const east = new Elevation(b, [1.09, 20.9], [5.21, 11.78]);

  for (const [wall, l, r, windows, piers] of [
    [west, 14.1, 26.4, [14.7, 17.95, 21.45, 25], [16.2, 19.7, 23.15, 26.3]],
    [
      east,
      7.7,
      28,
      [9.55, 13.05, 16.6, 20.1, 23.65],
      [11.3, 14.8, 18.35, 21.9, 25.45],
    ],
  ] as const) {
    b.use(WHITE);
    wall.moulding(
      [l, r],
      [
        [0, 8.55],
        [0.16, 8.65],
        [0.16, 8.95],
        [0.4, 9.1],
        [0.42, 9.3],
        [0, 9.3],
      ],
      false
    );
    ledge(wall, [l, r], [down(19.15), down(18.9)], 0.14);

    for (const u of windows) {
      const window = pointed(u, 0.62, [down(18.5), down(14.25)], 0.98);
      twoLight(wall, window, 0.05);
      hood(wall, window, 0.03, [Math.max(l, u - 1.5), Math.min(r, u + 1.5)]);
    }

    for (const u of piers) {
      b.use(BOARD);
      buttress(
        wall,
        around(u, 0.27),
        -4,
        [
          [down(17.6), 0.85],
          [down(13.6), 0.5],
        ],
        0
      );
    }
  }

  // The gabled bay at the east side's far end.
  const bay = new Elevation(b, [1.5, 21.08], [5.62, 11.97]);
  barge(
    bay,
    [
      [2.05, down(12.45)],
      [4.93, down(8.95)],
      [7.8, down(12.45)],
    ],
    0.3,
    0.3,
    -0.3
  );

  for (const u of [4.35, 6.02]) {
    const light = pointed(u, 0.3, [down(16.6), down(13.8)], 0.46);
    lancet(bay, light, 0.05);
    hood(bay, light, 0.03, u < 5 ? [3.5, 5.18] : [5.18, 6.85]);
  }
}

/** The gable at the back, over a row of small windows. */
function back(b: ModelBuilder) {
  const wall = new Elevation(b, [-18.11, 10.7], [-8.98, 14.79]);
  const upper = new Elevation(b, [-16.62, 7.4], [-7.56, 11.64]);
  barge(
    wall,
    [
      [9.05, down(12.1)],
      [13.98, down(8.45)],
      [18.85, down(12.1)],
    ],
    0.3,
    0.35,
    -0.3
  );
  barge(
    upper,
    [
      [9.95, down(9.2)],
      [13.98, down(5.7)],
      [18.1, down(9.2)],
    ],
    0.3,
    0.3,
    -0.2
  );

  for (const u of [11.38, 16.62]) {
    const light = pointed(u, 0.34, [down(15.65), down(13.35)], 0.5);
    lancet(wall, light, 0.05);
    hood(wall, light, 0.03);
  }

  for (const u of [11.35, 13.95, 16.6]) {
    const pair: Opening = {
      u: around(u, 0.7),
      y: [down(19.55), down(18.15)],
      rise: 0.42,
    };

    hood(wall, pair, 0.03);
    lancet(wall, pointed(u - 0.37, 0.24, pair.y, 0.34), 0.05);
    lancet(wall, pointed(u + 0.37, 0.24, pair.y, 0.34), 0.05);
  }

  const blind = pointed(13.98, 0.55, [down(11.45), down(10.5)], 0.75);
  hood(wall, blind, 0.03);
  hood(upper, pointed(13.98, 0.55, [down(8.1), down(7.2)], 0.75), 0.03);
  b.use(WHITE);
  ledge(wall, [9.4, 18.5], [down(20.45), down(20.25)], 0.16);

  // A low gabled porch on each corner.
  for (const [low, l, middle, r, foot, top, sill, crown] of [
    [
      new Elevation(b, [-18.44, 11.43], [-9.37, 15.64]),
      6.85,
      8.72,
      10.6,
      18.75,
      16.7,
      19.75,
      18.75,
    ],
    [
      new Elevation(b, [-18.68, 11.97], [-9.57, 16.08]),
      17.85,
      19.83,
      21.85,
      18.95,
      16.25,
      20,
      18.4,
    ],
  ] as const) {
    barge(
      low,
      [
        [l, down(foot)],
        [middle, down(top)],
        [r, down(foot)],
      ],
      0.24,
      0.22,
      -0.3
    );
    lancet(low, pointed(middle, 0.22, [down(sill), down(crown)], 0.34), 0.05);
  }
}

/** The hall across the back: its round end, and its door to the street. */
function hall(b: ModelBuilder) {
  const west = new Elevation(b, [-4.73, -19.14], [-8.78, -10]);
  const street = new Elevation(b, [14.82, -4.38], [5.67, -8.43]);

  barge(
    west,
    [
      [5.95, down(13.35)],
      [9.05, down(10.35)],
      [12.6, down(13.35)],
    ],
    0.32,
    0.25,
    -0.3
  );

  // The round end, in five flats with a tall light in each.
  const line: Place[] = [
    [-7.35, -13.2],
    [-8.18, -12.7],
    [-8.92, -11.95],
    [-9.42, -11.05],
    [-9.62, -10.05],
    [-9.4, -9],
  ];

  for (let i = 1; i < line.length; i++) {
    const flat = new Elevation(b, line[i - 1], line[i]);
    const wide = flat.length;
    b.use(WHITE);
    flat.skin([0, wide], [down(18.4), down(13.9)], 0.06, []);
    ledge(flat, [-0.03, wide + 0.03], [down(18.7), down(18.35)], 0.2);
    ledge(flat, [-0.05, wide + 0.05], [7.75, 8.15], 0.26);
    b.use(GLASS, 0x4c4c4c);
    pane(flat, pointed(wide / 2, 0.33, [down(17.9), down(14.25)], 0.5), 0.08);
  }

  // To the street: a small rose over a red door.
  b.use(WHITE);
  street.moulding(
    [18.1, 23.8],
    [
      [0, 7.95],
      [0.2, 8.05],
      [0.3, 8.4],
      [0, 8.45],
    ],
    false
  );
  street.block([20.2, 20.55], [-3, 7.95], 0.3, 0, "upright");
  ledge(street, [20.55, 23.8], [down(17.55), down(17.42)], 0.12);
  street.disc(21.75, down(16.25), 0.72, 0.07, { sides: 16 });
  b.use(GLASS, GLOW);
  street.disc(21.75, down(16.25), 0.16, 0.09, { sides: 8 });

  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2;
    street.disc(
      21.75 + Math.cos(angle) * 0.43,
      down(16.25) + Math.sin(angle) * 0.43,
      0.14,
      0.09,
      { sides: 6 }
    );
  }

  const door: Opening = {
    u: around(21.82, 0.78),
    y: [down(20.1), down(17.85)],
    rise: 0.4,
  };

  b.use(DOOR);
  pane(street, door, 0.06);
  b.use(WHITE);
  street.surround(door, 0.12, 0.12);
}

export const stJohns: Civic = {
  id: "stJohns",
  name: "Saint John's in the City",
  osm: 190558059,
  site: [1748485.5, 5427419.5, 17.1],
  create: () => {
    const b = new ModelBuilder();
    const tall: Place = [13.23, -7.75];
    const short: Place = [0.94, -12.68];

    belfry(b, tall);
    tallSpire(b, tall, [13.1, -7.63]);
    shortSpire(b, short, [1.2, -12.72]);
    towers(b);
    gable(b);
    porch(b);
    sides(b);
    back(b);
    hall(b);

    return { solid: b.build() };
  },
};
