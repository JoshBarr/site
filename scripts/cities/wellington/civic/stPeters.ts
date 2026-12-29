import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { Elevation, head, type Opening, type Span } from "./elevation";
import type { Place } from "./plan";
import {
  BOARD,
  WHITE,
  barge,
  finial,
  fourWalls,
  hood,
  lancet,
  lucarne,
  steeple,
  twoLight,
} from "./stJohns";
import {
  around,
  buttress,
  ledge,
  pane,
  pointed,
  spirelet,
} from "./stMaryOfTheAngels";
import type { Civic } from "./types";

// St Peter's on Willis Street, Thomas Turnbull's timber church of 1879: cream
// weatherboards and white trim, a tower with paired louvres in the corner of
// its front, four pinnacles round its spire, a gabled porch, piers along the
// sides that stand up past the eaves, and a round east end with tall windows.
//
// The council's 2022 model has the walls, the roofs with their small gables,
// the spire and its pinnacles. Everything else is set out in metres on its
// photos of each side, with the shapes from Heritage New Zealand's photos of
// the front and of the Ghuznee Street side. How far things stand out is a
// guess, and so is what trees hide of the south-west side's windows.

const ROOF = 0x646464;
const DARK = 0x5e5e5e;
const GLASS = 0x404040;
const VOID = 0x3c3c3c;
const DOOR = 0x4c4c4c;
const FOOT = 0x686868;
const LAMP = 0xffffff;
const LAMP_OFF = 0x808080;

/** The tower's eaves, which heights are read down from. */
const TOP = 21.92;

const down = (metres: number) => TOP - metres;

/** The way the front runs, from left to right. */
const FRONT: Place = [-0.4034, 0.915];

/** A white band under some eaves, notched. */
function frieze(
  wall: Elevation,
  span: Span,
  [low, high]: Span,
  v: number,
  every = 0.5
) {
  const { b } = wall;
  b.use(WHITE);
  ledge(wall, span, [low, high], v);
  ledge(wall, span, [high - 0.1, high + 0.06], v + 0.14, v);
  b.use(0x808080);
  wall.row(
    span,
    [low + 0.06, low + (high - low) * 0.55],
    v + 0.012,
    every,
    every * 0.42
  );
}

/** A white pier that stands up past the eaves to a point. */
function pier(
  wall: Elevation,
  u: number,
  [low, waist, top]: readonly [number, number, number],
  half = 0.26,
  out = 0.34,
  point = 0.95
) {
  const { b } = wall;
  b.use(WHITE);
  buttress(
    wall,
    around(u, half),
    low,
    [
      [waist, out + 0.32],
      [top, out],
    ],
    0
  );
  wall.shape(
    [
      [u - half * 1.2, waist - 0.75],
      [u + half * 1.2, waist - 0.75],
      [u, waist + 0.15],
    ],
    out + 0.4,
    out
  );
  spirelet(wall, [u, out / 2], [top - 0.15, top + point], half);
}

/** The tower, and the pinnacles and spire on it. */
function tower(b: ModelBuilder, middle: Place) {
  const half = 2.5;
  const walls = fourWalls(b, middle, FRONT, half);

  walls.forEach((wall, side) => {
    // The street's two sides go down to the ground, the others to the roof.
    const low = [-4, -4, 11.8, 12.4][side];
    const whole = low < 0;

    // Two louvred lights, side by side.
    for (const u of [half - 0.74, half + 0.74]) {
      const hole = pointed(u, 0.47, [down(5.05), down(1.15)], 0.66);
      b.use(WHITE);
      pane(wall, pointed(u, 0.66, [down(5.3), down(0.92)], 0.86), 0.07);
      b.use(VOID);
      pane(wall, hole, 0.09);
      b.use(WHITE);
      wall.skin(hole.u, around(down(2.05), 0.1), 0.12, []);
      b.use(0x8a8a8a);

      for (let i = 0; i < 4; i++) {
        const y = down(4.95) + i * 0.62;
        wall.face(
          [
            [u - 0.45, y, 0.24],
            [u + 0.45, y, 0.24],
            [u + 0.45, y + 0.36, 0.1],
            [u - 0.45, y + 0.36, 0.1],
          ],
          [0, 0.4, 1]
        );
      }

      hood(wall, pointed(u, 0.52, hole.y, 0.72), 0.06, undefined, DARK);
    }

    // The boarded skirt under them.
    b.use(BOARD);
    wall.moulding(
      [0.3, 4.7],
      [
        [0.04, 14.45],
        [0.42, 14.75],
        [0.42, 14.95],
        [0.08, 16.65],
      ],
      false
    );
    b.use(0x747474);

    for (const [y, v] of [
      [14.95, 0.43],
      [15.4, 0.34],
      [15.85, 0.25],
      [16.3, 0.16],
    ])
      wall.skin([0.6, 4.4], [y, y + 0.05], v, []);
    frieze(wall, [0, 5], [20.95, 21.35], 0.12, 0.36);

    // A blind round where a clock might go.
    b.use(WHITE);
    wall.disc(half, down(8.9), 0.82, 0.08, { sides: 16 });
    b.use(BOARD);
    wall.disc(half, down(8.9), 0.62, 0.1, { sides: 16 });
    b.use(DARK);
    wall.band(
      Array.from({ length: 7 }, (_, i): Span => {
        const angle = Math.PI - (i / 6) * Math.PI;

        return [
          half + Math.cos(angle) * 0.84,
          down(8.9) + Math.sin(angle) * 0.84,
        ];
      }),
      0.07,
      0.16,
      0.05,
      false
    );

    // Its corners' piers.
    for (const [l, r] of [
      [-0.12, 0.56],
      [4.44, 5.12],
    ] as const) {
      b.use(WHITE);
      buttress(
        wall,
        [l, r],
        low,
        whole
          ? [
              [6.4, 0.72],
              [10.9, 0.52],
              [15.3, 0.36],
              [21.3, 0.2],
            ]
          : [
              [15.3, 0.36],
              [21.3, 0.2],
            ],
        0.02
      );

      for (const [y, v] of whole
        ? [
            [15.2, 0.44],
            [6.3, 0.8],
          ]
        : [[15.2, 0.44]])
        wall.shape(
          [
            [l - 0.06, y - 0.8],
            [r + 0.06, y - 0.8],
            [(l + r) / 2, y + 0.15],
          ],
          v,
          0.1
        );
    }

    if (!whole) return;
    b.use(WHITE);
    ledge(wall, [0, 5], [down(11.3), down(11.12)], 0.14);
    ledge(wall, [0, 5], [down(15.85), down(15.65)], 0.18);
    ledge(wall, [0, 5], [down(19.35), down(19.1)], 0.2);
    b.use(FOOT);
    wall.skin([0, 5], [-4, 1.3], 0.07, []);

    const light = pointed(half, 0.4, [down(15.3), down(12.4)], 0.62);
    lancet(wall, light, 0.07);
    hood(wall, light, 0.05, undefined, DARK);
  });

  // The front's gabled doorway, and the small window round the corner.
  const [front, side] = walls;
  const small = pointed(half, 0.33, [down(18.85), down(17.05)], 0.5);
  lancet(side, small, 0.07);
  hood(side, small, 0.05, undefined, DARK);

  const door = pointed(2.4, 0.92, [0.8, down(17.05)], 1.35);
  b.use(WHITE);
  front.shape(
    [
      [0.85, -3],
      [3.95, -3],
      [3.95, 3.7],
      [2.4, down(15.6)],
      [0.85, 3.7],
    ],
    0.5
  );
  b.use(BOARD);
  front.face(
    [
      [1.5, 4.5, 0.515],
      [3.3, 4.5, 0.515],
      [2.4, 5.9, 0.515],
    ],
    [0, 0, 1]
  );
  b.use(WHITE);
  front.band(
    [
      [0.6, 3.3],
      [2.4, down(15.65)],
      [4.2, 3.3],
    ],
    0.2,
    0.74,
    0
  );
  front.band(head(pointed(2.4, 1.02, door.y, 1.45)), 0.14, 0.62, 0.5, false);
  b.use(DOOR);
  pane(front, door, 0.52);
  b.use(WHITE);
  // Under its arch, two smaller ones.
  front.skin(around(2.4, 0.92), [3.05, 3.16], 0.54, []);
  b.use(VOID);
  front.skin(around(2.4, 0.02), [0.8, 3.05], 0.54, []);

  // The pinnacles.
  for (const [wall, u] of [
    [front, 0.36],
    [front, 4.64],
    [walls[2], 0.36],
    [walls[2], 4.64],
  ] as const) {
    b.use(WHITE);
    wall.block(around(u, 0.37), [21.3, 23.8], 0.03, -0.71, "upright");
    b.use(DARK);
    wall.block(around(u, 0.44), [23.75, 23.95], 0.1, -0.78);
    b.use(ROOF);
    spirelet(wall, [u, -0.34], [23.95, 26.2], 0.42);
  }

  // The spire, with a gabled louvre on each side of its foot.
  const tip: Place = [-18.74, -2.4];
  b.use(DARK);
  steeple(b, middle, FRONT, [
    { y: 21.3, half: 2.62, square: true },
    { y: 21.42, half: 2.8, square: true },
    { y: 21.58, half: 2.82, square: true },
  ]);
  b.use(ROOF);
  steeple(b, middle, FRONT, [
    { y: 21.58, half: 2.82, square: true },
    { y: 22.6, half: 2, square: true },
    { y: 23.6, half: 1.5 },
  ]);
  steeple(b, tip, FRONT, [
    { y: 23.4, half: 1.52 },
    { y: 38.3, half: 0.05 },
  ]);
  const inner = fourWalls(b, tip, FRONT, 1.68);

  for (const wall of inner)
    lucarne(wall, 1.68, 0.37, [22.75, 24.2, 25.2], 0, ROOF);
  finial(inner[0], [1.68, -1.68], [38.2, 40.2]);
}

/** The nave's front: a tall gable, with windows at two heights. */
function front(b: ModelBuilder) {
  const wall = new Elevation(b, [-11.26, -22.3], [-15.37, -13.18]);
  const middle = 14.65;
  const slope = (u: number) => 16.75 - Math.abs(u - middle) * 0.795;
  const [l, r]: Span = [6.35, 18.85];

  // Its bargeboards, toothed underneath.
  const line: Span[] = [
    [l, slope(l) + 0.25],
    [middle, slope(middle) + 0.25],
    [r, slope(r) + 0.25],
  ];

  barge(wall, line, 0.62, 0.28, -0.1);
  b.use(DARK);
  wall.band(line, 0.1, 0.42, -0.3);
  b.use(0x808080);

  for (const [side, n] of [
    [-1, 17],
    [1, 9],
  ])
    for (let i = 1; i < n; i++) {
      const u = middle + side * i * 0.47;
      wall.skin(around(u, 0.09), [slope(u) - 0.62, slope(u) - 0.36], 0.295, []);
    }

  const great = pointed(middle, 1.02, [down(14.75), down(9.75)], 1.6);
  b.use(WHITE);
  pane(wall, pointed(middle, 1.22, [down(15), down(9.5)], 1.82), 0.07);
  hood(wall, pointed(middle, 1.08, great.y, 1.68), 0.05, undefined, DARK);
  b.use(GLASS, 0x4e4e4e);
  pane(wall, great, 0.09);
  b.use(DARK);
  wall.skin(great.u, around(down(12), 0.035), 0.1, []);

  for (const [u, half, foot, top] of [
    [11.93, 0.5, 15.3, 10.55],
    [17.32, 0.5, 15.3, 10.55],
    [8.52, 0.34, 15.35, 13],
    [8.52, 0.34, 18.8, 16.75],
    [11.35, 0.34, 18.8, 16.75],
    [17.6, 0.3, 18.8, 16.75],
  ]) {
    const light = pointed(u, half, [down(foot), down(top)], half * 1.55);
    lancet(wall, light, 0.07);
    hood(wall, light, 0.05, undefined, DARK);
  }

  const small = pointed(middle, 0.5, [down(8), down(7)], 0.85);
  lancet(wall, small, 0.07);
  hood(wall, small, 0.05, undefined, DARK);
  b.use(WHITE);
  ledge(wall, [l, r], [down(15.85), down(15.65)], 0.16);
  ledge(wall, [l, r], [down(19.35), down(19.1)], 0.18);
  b.use(FOOT);
  wall.skin([l, r], [-4, down(20.3)], 0.07, []);
  finial(wall, [middle, 0.05], [slope(middle) + 0.6, slope(middle) + 2.6]);

  pier(wall, 6.8, [-4, down(15.4), 12.1], 0.34, 0.36, 1.6);
  pier(wall, 9.8, [-4, down(15.4), 14.1], 0.32, 0.36, 1.6);
  pier(wall, 18.45, [-4, down(15.4), down(9.2)], 0.3, 0.3);
}

/** The gabled porch, its door in rings of arches. */
function porch(b: ModelBuilder) {
  const wall = new Elevation(b, [-14.13, -23.56], [-18.15, -14.4]);
  const middle = 14.6;
  const arch: Opening = pointed(middle, 1.18, [1.4, down(16.75)], 1.7);
  b.use(WHITE);
  wall.skin([12.95, 16.25], [-3, 4.8], 0.24, [arch], 0.03);
  wall.face(
    [
      [12.95, 4.8, 0.24],
      [16.25, 4.8, 0.24],
      [middle, 7.35, 0.24],
    ],
    [0, 0, 1]
  );
  wall.band(
    [
      [12.45, 4],
      [middle, 7.35],
      [16.75, 4],
    ],
    0.26,
    0.55,
    -0.3
  );

  for (const [grow, v] of [
    [0, 0.34],
    [0.2, 0.42],
  ])
    wall.band(
      head(pointed(middle, 1.2 + grow, arch.y, 1.72 + grow)),
      0.13,
      v,
      0.24,
      false
    );
  b.use(DARK);
  wall.disc(middle, 6.05, 0.3, 0.26, { sides: 8 });
  b.use(DOOR, 0x505050);
  pane(wall, arch, 0.05);

  // Two arched doorways under the great one.
  b.use(BOARD);
  wall.face(
    [
      [middle - 1.12, 3.75, 0.08],
      [middle + 1.12, 3.75, 0.08],
      [middle + 0.5, 4.75, 0.08],
      [middle, 5.1, 0.08],
      [middle - 0.5, 4.75, 0.08],
    ],
    [0, 0, 1]
  );
  b.use(VOID);
  wall.disc(middle, 4.35, 0.26, 0.1, { sides: 8 });
  b.use(WHITE);
  wall.block(around(middle, 0.05), [1.4, 3.75], 0.14, 0.05, "upright");
  wall.block(around(middle, 1.12), [3.62, 3.75], 0.14, 0.05);
  finial(wall, [middle, 0.3], [7.8, 9.3]);

  for (const u of [12.58, 16.62]) {
    b.use(WHITE);
    buttress(
      wall,
      around(u, 0.36),
      -3,
      [
        [down(19.2), 0.62],
        [4.6, 0.5],
        [5.5, 0.34],
      ],
      0
    );
    wall.block(around(u, 0.24), [5.4, 6.6], 0.36, -0.12, "upright");
    wall.block(around(u, 0.31), [6.55, 6.7], 0.43, -0.19);
    b.use(ROOF);
    spirelet(wall, [u, 0.12], [6.7, 8], 0.3);
  }

  // Its steps.
  b.use(0x8e8e8e);

  for (let i = 0; i < 5; i++)
    wall.block(
      [12.95 - i * 0.12, 16.25 + i * 0.12],
      [-3, 1.4 - i * 0.2],
      0.7 + i * 0.32,
      0
    );
  b.use(LAMP_OFF, LAMP);
  wall.block(around(middle, 0.09), [4.95, 5.12], 0.3, 0.12);
}

/** The nave's long sides, a window between each two piers. */
function sides(b: ModelBuilder) {
  const north = new Elevation(b, [16.4, -2.87], [7.28, -6.99]);
  const south = new Elevation(b, [-22.65, -2.77], [-13.53, 1.33]);

  for (const [wall, l, r, windows, piers, sill, top] of [
    [
      north,
      9.3,
      33.2,
      [11.42, 15.5, 19.52, 23.55],
      [9.5, 13.35, 17.4, 21.4, 25.4, 29.5, 32.85],
      17.9,
      13,
    ],
    [
      south,
      6.05,
      30.5,
      [8.1, 12.2, 16.25, 20.3, 24.4],
      [6.35, 10.15, 14.2, 18.25, 22.3, 26.25, 30.35],
      18.45,
      13.3,
    ],
  ] as const) {
    frieze(wall, [l, r], [9.45, 10.15], 0.12);
    b.use(WHITE);
    ledge(wall, [l, r], [down(18.95), down(18.75)], 0.16);
    b.use(FOOT);
    wall.skin([l, r], [-4, down(20.2)], 0.06, []);

    for (const u of windows) {
      const window = pointed(u, 0.76, [down(sill), down(top)], 1.2);
      twoLight(wall, window, 0.05, { bars: 3 });
      hood(wall, pointed(u, 0.86, window.y, 1.3), 0.03, undefined, DARK);
    }

    for (const u of piers) pier(wall, u, [-4, down(15.9), 10.6], 0.25, 0.3);
  }

  // By the tower: a deeper window, and a door under a small one.
  const deep = pointed(27.9, 0.72, [down(18.35), down(13.25)], 1.15);
  twoLight(north, deep, 0.05, { bars: 1 });
  hood(north, pointed(27.9, 0.82, deep.y, 1.25), 0.03, undefined, DARK);

  const high = pointed(31.4, 0.27, [down(15.2), down(12.85)], 0.42);
  lancet(north, high, 0.05);
  hood(north, high, 0.03, undefined, DARK);

  const door = pointed(31.38, 0.52, [down(20), down(17.75)], 0.75);
  b.use(DOOR);
  pane(north, door, 0.05);
  hood(north, door, 0.03, undefined, DARK);
  b.use(0x8e8e8e);

  for (let i = 0; i < 4; i++)
    north.block(
      [30.5, 32.3],
      [-3, down(20) - 0.05 - i * 0.2],
      0.8 + i * 0.3,
      0
    );
}

/** The two low chapels to the south, a small gable over each window. */
function chapels(b: ModelBuilder) {
  const near = new Elevation(b, [-24, 0.27], [-14.8, 4.19]);
  const far = new Elevation(b, [-22.55, -2.95], [-13.43, 1.12]);

  for (const [wall, l, r, u, light] of [
    [near, 26.5, 30.3, 28.4, [18.55, 16.6]],
    [far, 31.05, 35.75, 33.1, [18.65, 16.4]],
  ] as const) {
    const [foot, top] = [5.35, 7.35];
    const reach = 1.45;

    const line: Span[] = [
      [u - reach, foot],
      [u, top],
      [u + reach, foot],
    ];

    b.use(BOARD);
    wall.shape(line, 0.05, -1.2);
    barge(
      wall,
      line.map(([x, y]): Span => [x, y + 0.24]),
      0.24,
      0.2,
      -1.3
    );
    b.use(WHITE);
    ledge(wall, [l, r], [5.2, 5.55], 0.14);
    ledge(wall, [l, r], [down(19.1), down(18.9)], 0.14);
    b.use(FOOT);
    wall.skin([l, r], [-4, down(20.2)], 0.06, []);

    const window = pointed(u, 0.35, [down(light[0]), down(light[1])], 0.55);
    lancet(wall, window, 0.07);
    hood(wall, window, 0.05, undefined, DARK);

    for (const place of [l + 0.2, r - 0.2]) {
      b.use(WHITE);
      buttress(wall, around(place, 0.2), -4, [[5.3, 0.35]]);
    }

    finial(wall, [u, -0.05], [7.6, 8.9]);
  }
}

/** The round east end: three great windows between tall white piers. */
function eastEnd(b: ModelBuilder) {
  const corners: Place[] = [
    [10.95, 8.55],
    [12.95, 9.25],
    [16.85, 8.72],
    [18.65, 5],
    [16.45, 1.6],
    [14.7, 0.8],
  ];

  for (let i = 1; i < corners.length; i++) {
    const wall = new Elevation(b, corners[i - 1], corners[i]);
    const wide = wall.length;
    frieze(wall, [0, wide], [10.2, 10.95], 0.14);
    b.use(WHITE);
    ledge(wall, [0, wide], [down(19.1), down(18.9)], 0.18);
    b.use(FOOT);
    wall.skin([0, wide], [-4, down(20.2)], 0.08, []);

    if (wide < 2.6) continue;

    const window = pointed(wide / 2, 0.72, [down(17.6), down(13.35)], 1.1);

    twoLight(wall, window, 0.1, { bars: 2, glow: 0x4c4c4c });
    hood(wall, pointed(wide / 2, 0.82, window.y, 1.2), 0.08, undefined, DARK);
  }

  // A pier at each corner, square to the two walls beside it.
  for (let i = 1; i < corners.length - 1; i++) {
    const [p, q, r] = [corners[i - 1], corners[i], corners[i + 1]];
    const [dx, dz] = [r[0] - p[0], r[1] - p[1]];
    const long = Math.hypot(dx, dz);

    const wall = new Elevation(
      b,
      [q[0] - dx / long, q[1] - dz / long],
      [q[0] + dx / long, q[1] + dz / long]
    );

    pier(wall, 1, [-4, down(16.2), 12], 0.34, 0.24);
  }

  // The nave's gable over it, toothed like the front's, and the hall's eaves.
  const gable = new Elevation(b, [4.27, 12.32], [8.37, 3.2]);
  const middle = 10.75;

  const line: Span[] = [
    [2.55, 10.35],
    [middle, 17.05],
    [18.95, 10.35],
  ];

  barge(gable, line, 0.6, 0.3, -0.1);
  b.use(DARK);
  gable.band(line, 0.1, 0.4, -0.3);
  gable.disc(middle, down(7.75), 0.52, 0.04, { sides: 12 });
  b.use(WHITE);
  gable.disc(middle, down(7.75), 0.42, 0.05, { sides: 12 });
  b.use(0x808080);

  for (const side of [-1, 1])
    for (let i = 1; i < 17; i++) {
      const u = middle + side * i * 0.47;
      const y = 16.8 - i * 0.47 * 0.817;
      gable.skin(around(u, 0.09), [y - 0.6, y - 0.36], 0.315, []);
    }

  finial(gable, [middle, 0], [17.3, 19.2]);
}

/** The low hall to the north: three lancets that can be seen. */
function hall(b: ModelBuilder) {
  const street = new Elevation(b, [10.57, -12.67], [6.5, -3.54]);
  const back = new Elevation(b, [7.06, 13.56], [11.14, 4.43]);

  for (const [wall, span, windows] of [
    [street, [0, 6.2], [2.38]],
    [back, [18.6, 25.2], [19.85, 23.2]],
  ] as const) {
    b.use(WHITE);
    ledge(wall, span, [5.45, 5.9], 0.22);
    ledge(wall, span, [down(19.2), down(19)], 0.14);

    for (const u of windows) {
      const light = pointed(u, 0.36, [down(18.6), down(16.6)], 0.56);
      lancet(wall, light, 0.05);
      hood(wall, light, 0.03, undefined, DARK);
    }

    for (const u of [span[0] + 0.25, span[1] - 0.25]) {
      b.use(WHITE);
      buttress(wall, around(u, 0.22), -4, [[5.3, 0.4]]);
    }
  }

  const door = pointed(5.35, 0.62, [1.3, down(17.1)], 0.85);
  b.use(DOOR);
  pane(street, door, 0.05);
  hood(street, door, 0.03, undefined, DARK);
}

export const stPeters: Civic = {
  id: "stPeters",
  name: "Saint Peter's on Willis Anglican Church",
  osm: 190558054,
  site: [1748482.1, 5427276.9, 14.6],
  create: () => {
    const b = new ModelBuilder();

    tower(b, [-18.83, -2.33]);
    front(b);
    porch(b);
    sides(b);
    chapels(b);
    eastEnd(b);
    hall(b);

    return { solid: b.build() };
  },
};
