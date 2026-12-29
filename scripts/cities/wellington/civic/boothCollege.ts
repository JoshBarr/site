import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { course, pilaster, sashes, turned } from "./cubaParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { around, patch, sheet } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import { facing, pedestal, plainly, spot, wire } from "./teAroParts";
import type { Civic } from "./types";

// The Salvation Army's William Booth Memorial Training College at 33 Aro
// Street, opened in 1914 and now a school of philosophy: red brick and white
// plaster at the top of a long flight of steps, with a door under an arched
// hood and four pilasters with leafy heads.
//
// The council's block is behind it, with its tiled roof and its yard, less the
// ramp it has for the top steps. The front, the gates and the steps are from
// Ballofstring's photos on Wikimedia Commons (2014), and how far along each
// thing is from the council's textured survey of 2022, which is all there is
// for the two sides. The urns and the words that the parapet had in 1914 are
// gone, so they're left out.
//
// Guessed: how many steps there are, how far the gates are from the lowest of
// them, and the balconies' rails, which cypresses hide.

const FRONT: Place = [0.4182, -0.9084];
const FACE = 25.82;

const WHITE = 0xbcbcbc;
const WALL = 0xa8a8a8;
const SIDE = 0x9e9e9e;
const BRICK = 0x626262;
const JOINT = 0x808080;
const SASH = 0xc4c4c4;
const IRON = 0x565656;
const TREAD = 0x747474;

/** The block's own corners, from the back of its east side round. */
const BACK_EAST: Place = [7.44, 5.7];
const EAST: Place = [19.13, -19.6];
const WEST: Place = [-3.81, -30.21];
const BACK_WEST: Place = [-20.53, 5.95];

/** The front from end to end, its brick, and the plaster in the middle. */
const ENDS: Span = [-9.36, 16.26];
const LEFT: Span = [-7.55, -1.1];
const MIDDLE: Span = [-1.1, 8.7];
const RIGHT: Span = [8.7, 15.12];
const DOOR = 3.8;
const PILASTERS = [-0.7, 2.18, 5.42, 8.3];
const WINGS = [-6.65, -4.35, -2.05, 9.65, 11.95, 14.25];
const CENTRE = [0.75, 6.85];

const BAND = 0.1;
const FRIEZE = 6.62;
const CORNICE = 7.02;

/** Courses cut into plaster, missing out the windows in it. */
function grooves(
  e: Elevation,
  [l, r]: Span,
  levels: readonly number[],
  holes: readonly Opening[],
  v: number
) {
  e.b.use(JOINT);

  for (const y of levels) {
    let from = l;

    for (const { u } of holes.filter((h) => h.y[0] < y && h.y[1] > y)) {
      patch(e, [from, u[0]], around(y, 0.02), v);
      from = u[1];
    }

    patch(e, [from, r], around(y, 0.02), v);
  }
}

/** A keystone, wider at its head. */
function key(e: Elevation, u: number, [low, high]: Span, half: number) {
  e.shape(
    [
      [u - half * 0.7, low],
      [u + half * 0.7, low],
      [u + half, high],
      [u - half, high],
    ],
    0.2,
    0.12
  );
}

/** The rendered basement, half under the ground by the time it's at its ends. */
function basement(e: Elevation, glass: PaneBuilder) {
  const holes = [...WINGS, ...CENTRE]
    .toSorted((p, q) => p - q)
    .map((u): Opening => ({ u: around(u, 0.54), y: [-2.1, -0.72] }));

  e.b.use(WALL);
  e.skin(ENDS, [-4.6, -0.27], 0.22, holes, 0.02);

  for (const hole of holes) {
    sashes(e, glass, hole, {
      v: 0.05,
      paint: SASH,
      grid: [4, 4],
      frame: 0.07,
      lit: 0.3,
    });
    e.b.use(WALL);
    e.block([hole.u[0] - 0.1, hole.u[1] + 0.1], [-2.22, -2.1], 0.3, 0.05);
  }

  grooves(e, ENDS, [-2.6, -2.08, -1.56, -1.04, -0.62], holes, 0.226);
  e.b.use(WHITE);
  e.block(ENDS, [-0.27, BAND], 0.3, 0);
}

/** Red brick, three windows wide, each side of the middle. */
function wings(e: Elevation, glass: PaneBuilder) {
  for (const span of [LEFT, RIGHT]) {
    const holes = WINGS.filter((u) => u > span[0] && u < span[1]).flatMap(
      (u): Opening[] => [
        { u: around(u, 0.6), y: [0.72, 3.1] },
        { u: around(u, 0.6), y: [4.42, 6.02] },
      ]
    );

    e.b.use(BRICK);
    e.skin(span, [BAND, FRIEZE], 0.14, holes, 0.02);

    for (const hole of holes) {
      const u = (hole.u[0] + hole.u[1]) / 2;
      const main = hole.y[0] < 2;

      sashes(e, glass, hole, {
        v: 0.05,
        paint: SASH,
        grid: [4, main ? 6 : 4],
        frame: 0.11,
      });
      e.b.use(SASH);
      e.block(
        [hole.u[0] - 0.1, hole.u[1] + 0.1],
        [hole.y[0] - 0.1, hole.y[0]],
        0.24,
        0.05
      );
      key(e, u, main ? [3.24, 3.82] : [6.16, 6.52], main ? 0.27 : 0.15);
    }
  }

  // White quoins at both ends, in courses.
  for (const span of [
    [ENDS[0], LEFT[0]],
    [RIGHT[1], ENDS[1]],
  ] satisfies Span[]) {
    e.b.use(WHITE);
    e.block(span, [BAND, FRIEZE], 0.22, 0, "upright");
    grooves(
      e,
      span,
      Array.from({ length: 12 }, (_, i) => 0.62 + i * 0.5),
      [],
      0.226
    );
  }
}

/** The plaster middle: its pilasters, the windows between them and the door. */
function middle(e: Elevation, glass: PaneBuilder) {
  const door: Opening = { u: around(DOOR, 0.76), y: [-0.05, 2.62] };

  const tall = CENTRE.map((u): Opening => ({
    u: around(u, 0.62),
    y: [0.24, 3.05],
  }));

  const upper = [...CENTRE, DOOR].map((u): Opening => ({
    u: around(u, 0.55),
    y: [4.52, 6.04],
  }));

  e.b.use(WALL);
  e.skin(MIDDLE, [BAND, FRIEZE], 0.2, [door, ...tall, ...upper], 0.02);
  e.b.use(WHITE);

  for (const hole of [...tall, ...upper]) {
    const [l, r] = hole.u;
    const [low, high] = hole.y;

    for (const span of [
      [l - 0.17, l],
      [r, r + 0.17],
    ] satisfies Span[])
      e.block(span, [low, high], 0.27, 0.2, "upright");

    // Ears at its top corners.
    e.block([l - 0.24, r + 0.24], [high, high + 0.17], 0.29, 0.2);
  }

  for (const hole of upper) {
    sashes(e, glass, hole, {
      v: 0.06,
      paint: SASH,
      grid: [4, 4],
      frame: 0.07,
    });
    e.b.use(WHITE);
    e.block([hole.u[0] - 0.3, hole.u[1] + 0.3], [4.4, 4.52], 0.38, 0.06);
  }

  for (const [i, hole] of tall.entries()) {
    sashes(e, glass, hole, {
      v: 0.06,
      paint: SASH,
      grid: [4, 5],
      meet: 0.78,
      across: 2,
      frame: 0.08,
    });
    balcony(e, CENTRE[i]);
  }

  for (const u of PILASTERS) {
    e.b.use(WHITE);
    e.block(around(u, 0.46), [BAND, 0.34], 0.5, 0.2);
    pilaster(e, u, 0.36, [0.34, 5.95], 0.4, {
      tone: WHITE,
      back: 0.2,
      order: "leaves",
    });
    e.b.use(WHITE);
    e.block(around(u, 0.36), [5.95, FRIEZE], 0.4, 0.2, "upright");
    e.block(around(u, 0.42), [6.3, 6.38], 0.45, 0.2);
  }

  entrance(e, glass, door);
}

/** A ledge under one of the tall windows, and its iron rail. */
function balcony(e: Elevation, u: number) {
  const span = around(u, 0.92);
  e.b.use(WHITE);
  e.block(span, [-0.02, 0.14], 0.86, 0.2);

  for (const side of [-0.62, 0.62])
    e.block(around(u + side, 0.09), [-0.36, -0.02], 0.62, 0.2, "hung");

  e.b.use(IRON);
  e.row([span[0] + 0.03, span[1] - 0.03], [0.2, 0.86], 0.8, 0.16, 0.022);

  for (const y of [0.22, 0.88]) {
    const corners = [
      [span[0] + 0.03, 0.2],
      [span[0] + 0.03, 0.8],
      [span[1] - 0.03, 0.8],
      [span[1] - 0.03, 0.2],
    ].map(([along, v]) => e.at([along, y, v]));

    for (let i = 1; i < corners.length; i++)
      wire(e.b, corners[i - 1], corners[i], 0.02);
  }
}

/** The double door, the lights over it, and its arched hood. */
function entrance(e: Elevation, glass: PaneBuilder, hole: Opening) {
  const { b } = e;
  const v = 0.05;
  const [l, r] = hole.u;
  e.glaze(glass, hole, {
    v,
    across: 1,
    lit: 1,
    glow: 0xa0,
    look: { tone: 0.05, day: 0.7, night: 0.1, mesh: 0 },
  });
  b.use(SASH);

  for (const [span, y] of [
    [[l, l + 0.12], hole.y],
    [[r - 0.12, r], hole.y],
    [around(DOOR, 0.12), [hole.y[0], 2.08]],
    [
      [l, r],
      [hole.y[0], 0.42],
    ],
    [
      [l, r],
      [1.94, 2.14],
    ],
    [
      [l, r],
      [2.54, hole.y[1]],
    ],
  ] satisfies [Span, Span][])
    patch(e, span, y, v + 0.04);

  b.use(JOINT);
  patch(e, around(DOOR, 0.012), [hole.y[0], 1.94], v + 0.05);

  // Crossed bars in the lights over it.
  b.use(SASH);

  for (let i = 0; i < 4; i++) {
    const [from, to] = [0, 1].map((k) => l + 0.12 + ((i + k) * 1.28) / 4);

    for (const [p, q] of [
      [2.14, 2.54],
      [2.54, 2.14],
    ])
      sheet(
        e,
        [
          [from, p - 0.022],
          [to, q - 0.022],
          [to, q + 0.022],
          [from, p + 0.022],
        ],
        v + 0.04
      );
  }

  b.use(WHITE);

  for (const side of [-1, 1]) {
    const u = DOOR + side * 1.0;
    e.block(around(u, 0.18), [-0.05, 2.78], 0.42, 0.2, "upright");
    e.block(around(u, 0.23), [-0.05, 0.22], 0.48, 0.2);
    e.block(around(u, 0.22), [2.62, 2.72], 0.48, 0.2);
  }

  e.block([DOOR - 1.2, DOOR + 1.2], [2.78, 3.2], 0.46, 0.2, "hung");
  e.moulding(
    [DOOR - 1.4, DOOR + 1.4],
    [
      [0.46, 3.18],
      [0.62, 3.22],
      [0.86, 3.28],
      [0.86, 3.36],
      [0.2, 3.38],
    ]
  );

  const arch = Array.from({ length: 13 }, (_, i): Span => {
    const across = (i / 12) * 2 - 1;

    return [DOOR + across * 1.36, 3.37 + 0.56 * (1 - across ** 2)];
  });

  b.use(WALL);
  sheet(e, arch, 0.42);
  b.use(WHITE);
  e.band(arch, 0.12, 0.88, 0.2);
}

/** The cornice and its parapet, a way back down both sides as well. */
function top(e: Elevation) {
  const { b } = e;

  const along = ([x, z]: Place, [p, q]: Place, far: number): Place => {
    const share = far / Math.hypot(p - x, q - z);

    return [x + (p - x) * share, z + (q - z) * share];
  };

  const line = [
    along(EAST, BACK_EAST, 14.4),
    EAST,
    WEST,
    along(WEST, BACK_WEST, 13.8),
  ];

  b.use(WHITE);
  course(b, line, [
    [0.18, FRIEZE],
    [0.28, FRIEZE + 0.02],
    [0.28, CORNICE - 0.06],
    [0.4, CORNICE],
    [0.4, CORNICE + 0.08],
    [0.76, CORNICE + 0.14],
    [0.84, CORNICE + 0.34],
    [0.84, CORNICE + 0.4],
    [0.32, CORNICE + 0.46],
    [0.32, 7.8],
    [-0.5, 7.82],
  ]);

  b.use(JOINT);
  e.row([ENDS[0] - 0.1, ENDS[1] + 0.1], [6.88, 6.98], 0.31, 0.3, 0.13);

  // It steps out over the middle, and again over each pilaster.
  b.use(WHITE);

  const step = (span: Span, out: number) =>
    e.moulding(span, [
      [0.2, FRIEZE],
      [0.28 + out, FRIEZE + 0.02],
      [0.28 + out, CORNICE - 0.06],
      [0.4 + out, CORNICE],
      [0.4 + out, CORNICE + 0.08],
      [0.76 + out, CORNICE + 0.14],
      [0.84 + out, CORNICE + 0.34],
      [0.84 + out, CORNICE + 0.41],
      [0.3, CORNICE + 0.48],
    ]);

  step([MIDDLE[0] - 0.12, MIDDLE[1] + 0.12], 0.1);

  for (const u of PILASTERS) step(around(u, 0.52), 0.24);

  // The parapet over the middle, its panels and its four low blocks.
  e.block([MIDDLE[0], MIDDLE[1]], [CORNICE + 0.4, 8.28], 0.36, -0.12);
  e.block([MIDDLE[0] - 0.05, MIDDLE[1] + 0.05], [8.28, 8.38], 0.44, -0.2);
  b.use(WALL);

  for (let i = 1; i < PILASTERS.length; i++)
    patch(
      e,
      [PILASTERS[i - 1] + 0.62, PILASTERS[i] - 0.62],
      [7.62, 8.14],
      0.368
    );

  for (const u of PILASTERS)
    pedestal(e, u, 0.4, [CORNICE + 0.4, 8.46], {
      v: 0.48,
      back: -0.2,
      tone: WHITE,
      top: "arch",
      rise: 0.16,
      over: 0.06,
    });
}

/** A side of the college: two floors of windows in painted brick. */
function side(
  e: Elevation,
  glass: PaneBuilder,
  span: Span,
  holes: readonly Opening[]
) {
  const { b } = e;
  b.use(SIDE);
  e.skin(span, [-4.8, 6.72], 0.17, [...holes], 0.02);

  for (const hole of holes) {
    const [l, r] = hole.u;
    const [low, high] = hole.y;
    const v = 0.05;
    const meet = high - low > 1 ? 0.5 : 0;
    plainly(e, glass, hole, { v, paint: SASH, meet });

    const across = Math.round((r - l) / 0.3);

    for (let i = 1; i < across; i++)
      patch(
        e,
        around(l + ((r - l) * i) / across, 0.014),
        [low, high],
        v + 0.03
      );

    for (const share of [0.25, 0.75])
      patch(e, [l, r], around(low + (high - low) * share, 0.014), v + 0.03);

    b.use(WHITE);
    e.block([l - 0.08, r + 0.08], [low - 0.12, low], 0.26, 0.05);
  }
}

function sides(b: ModelBuilder, glass: PaneBuilder) {
  const wide = 0.5;

  const pair = (u: number): Opening[] => [
    { u: around(u, wide), y: [1.36, 3.2] },
    { u: around(u, wide), y: [4.86, 6.32] },
  ];

  const east = new Elevation(b, BACK_EAST, EAST);
  side(
    east,
    glass,
    [0, east.length + 0.16],
    [
      ...[2.2, 4.1, 6.1, 8.1, 10.1, 12.1, 16, 18.5, 20.3].flatMap(pair),
      { u: around(14, 0.32), y: [5.2, 6.32] },
      { u: around(23.1, 0.78), y: [0.96, 2.06] },
      { u: around(23.1, 0.78), y: [3.36, 6.36] },
      ...pair(25.3),
      ...pair(27.1),
    ]
  );

  const west = new Elevation(b, WEST, BACK_WEST);
  side(
    west,
    glass,
    [-0.16, west.length],
    [
      ...[1.1, 3, 8.5, 10.2, 12.8, 16.7, 18.6, 20.6, 22.5].flatMap(pair),
      { u: around(5.7, 0.8), y: [1.1, 2.3] },
      { u: around(5.7, 0.8), y: [3.5, 5.4] },
      { u: around(5.7, 0.8), y: [5.6, 6.4] },
      { u: around(1.1, 0.5), y: [-1.2, -0.3] },
      ...[14.8, 24.4, 26.4, 29, 30.8, 32.6, 34.5, 36.4, 38.3].map(
        (u): Opening => ({ u: around(u, wide), y: [5.1, 6.36] })
      ),
    ]
  );
}

/** Steps down from the wall, `v` m out and `y` m up at each end. */
function flight(
  e: Elevation,
  span: Span,
  [near, high]: Span,
  [far, low]: Span,
  count: number
) {
  const { b } = e;
  const [run, rise] = [(far - near) / count, (high - low) / count];

  for (let i = 0; i < count; i++) {
    const v = near + run * i;
    const y = high - rise * i;
    b.use(TREAD);
    patch(e, span, [y - rise, y - 0.045], v);
    e.face(
      [
        [span[0], y - rise, v],
        [span[1], y - rise, v],
        [span[1], y - rise, v + run],
        [span[0], y - rise, v + run],
      ],
      [0, 1, 0]
    );
    // White along every edge.
    b.use(WHITE);
    patch(e, span, [y - 0.045, y], v + 0.02);
  }
}

/** A wall that runs out from the front, its top through [out, up]s. */
function rake(e: Elevation, [l, r]: Span, tops: readonly Span[], foot: number) {
  for (let i = 1; i < tops.length; i++) {
    const [[v, y], [w, z]] = [tops[i - 1], tops[i]];
    e.face(
      [
        [l, y, v],
        [r, y, v],
        [r, z, w],
        [l, z, w],
      ],
      [0, w - v, y - z]
    );

    for (const [u, way] of [
      [l, -1],
      [r, 1],
    ])
      e.face(
        [
          [u, foot, v],
          [u, foot, w],
          [u, z, w],
          [u, y, v],
        ],
        [way, 0, 0]
      );
  }

  const [v, y] = tops[tops.length - 1];
  patch(e, [l, r], [foot, y], v);
}

/** A block at the end of a wall by the steps. */
const block = (e: Elevation, u: number, v: number, foot: number, y: number) => {
  e.block(around(u, 0.27), [foot, y - 0.1], v + 0.27, v - 0.27);
  e.block(around(u, 0.31), [y - 0.1, y], v + 0.31, v - 0.31);
};

/** The way up from Aro Street, in three flights that get narrower. */
function steps(e: Elevation) {
  const { b } = e;

  // The landing at the door.
  b.use(TREAD);
  e.face(
    [
      [2.5, -0.06, 0.1],
      [4.9, -0.06, 0.1],
      [4.9, -0.06, 2.28],
      [2.5, -0.06, 2.28],
    ],
    [0, 1, 0]
  );

  // Asphalt between the flights and down to the gates, with a white edge.
  const path: [half: number, line: Span[]][] = [
    [
      1.55,
      [
        [6.4, -3.42],
        [9.3, -3.6],
      ],
    ],
    [
      1.6,
      [
        [13.6, -5.72],
        [16.9, -6.02],
      ],
    ],
    [
      1.6,
      [
        [22.2, -8.14],
        [24.2, -8.74],
        [26.2, -9.28],
        [28.2, -9.86],
        [29.7, -10.3],
      ],
    ],
  ];

  for (const [half, line] of path) {
    b.use(TREAD);

    for (let i = 1; i < line.length; i++) {
      const [[v, y], [w, z]] = [line[i - 1], line[i]];
      const [l, r] = around(3.7, half);
      e.face(
        [
          [l, y, v],
          [r, y, v],
          [r, z, w],
          [l, z, w],
        ],
        [0, 1, 0]
      );
    }

    b.use(WALL);

    for (const side of [-1, 1])
      rake(
        e,
        around(3.7 + side * half, 0.07),
        line.map(([v, y]): Span => [v, y + 0.1]),
        line[line.length - 1][1] - 0.6
      );
  }

  flight(e, [2.5, 4.9], [2.28, -0.06], [6.4, -3.42], 19);
  flight(e, [2.2, 5.2], [9.3, -3.6], [13.6, -5.72], 12);
  flight(e, [2.15, 5.25], [16.9, -6.02], [22.2, -8.14], 12);

  for (const side of [-1, 1]) {
    const at = (out: number, half = 0.2): Span =>
      around(3.7 + side * out, half);

    b.use(WALL);
    rake(
      e,
      at(1.4),
      [
        [0.1, 0.42],
        [2.28, 0.42],
        [6, -2.55],
      ],
      -4.4
    );
    b.use(WHITE);
    block(e, 3.7 + side * 1.44, 6.25, -4.6, -2.42);

    // An iron newel on it, with a white ball.
    b.use(IRON);
    wire(
      b,
      e.at([3.7 + side * 1.44, -2.42, 6.25]),
      e.at([3.7 + side * 1.44, -1.2, 6.25]),
      0.075
    );
    b.use(WHITE);
    turned(
      e,
      [3.7 + side * 1.44, 6.25],
      [
        [-1.22, 0.02],
        [-1.12, 0.12],
        [-1, 0.12],
        [-0.9, 0.02],
      ],
      [-1, -0.5, 0.5, 1]
    );

    // The middle flight has iron between its blocks, painted white.
    const u = 3.7 + side * 1.78;
    block(e, u, 9.2, -5, -2.86);
    block(e, u, 13.7, -6.9, -4.96);
    b.use(SASH);

    const rail = (share: number, up: number): Vec =>
      e.at([u, -2.96 - 2.1 * share + up, 9.2 + 4.5 * share]);

    for (const up of [-0.62, -0.08])
      wire(b, rail(0.05, up), rail(0.95, up), 0.03);

    for (let i = 0; i < 9; i++)
      for (const [from, to] of [
        [-0.62, -0.08],
        [-0.08, -0.62],
      ])
        wire(b, rail(0.05 + i * 0.1, from), rail(0.15 + i * 0.1, to), 0.014);

    b.use(WALL);
    rake(
      e,
      at(1.74, 0.19),
      [
        [16.9, -5.66],
        [22.1, -7.76],
      ],
      -9.2
    );
    b.use(WHITE);
    block(e, 3.7 + side * 1.76, 16.7, -7.4, -5.3);
    block(e, 3.7 + side * 1.76, 22.3, -9.4, -7.3);
  }
}

/** The gates on Aro Street, between posts with obelisks on them. */
function gates(e: Elevation) {
  const { b } = e;
  const v = 29.85;
  const foot = -11.4;

  for (const side of [-1, 1]) {
    const u = 3.7 + side * 1.9;

    const ring = (half: number, y: number) =>
      [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ].map(([p, q]) => e.at([u + p * half, y, v + q * half]));

    const stack = (rows: Span[]) =>
      b.loft(rows.map(([y, half]) => ring(half, y)));

    b.use(WHITE);
    stack([
      [foot, 0.5],
      [-9.9, 0.5],
      [-9.82, 0.43],
      [-7.1, 0.43],
      [-6.96, 0.5],
      [-6.86, 0.62],
      [-6.72, 0.62],
      [-6.68, 0.46],
      [-6.42, 0.42],
      [-6.36, 0.32],
      [-6.16, 0.3],
    ]);
    stack([
      [-6.16, 0.31],
      [-5.1, 0.17],
      [-4.94, 0.02],
    ]);

    b.use(WALL);
    patch(e, around(u, 0.27), [-9.5, -7.35], v + 0.436);

    // Half of the gate, its top swept up to where the two meet.
    b.use(IRON);
    const wide = 1.36;

    const line = (share: number, y: number): Vec =>
      e.at([3.7 + side * wide * share, y, v]);

    const sweep = (share: number) =>
      -7.25 + 0.5 * (0.5 + 0.5 * Math.cos(Math.PI * Math.min(share * 1.25, 1)));

    for (let i = 0; i <= 8; i++)
      wire(
        b,
        line(i / 8, -10.75),
        line(i / 8, sweep(i / 8)),
        i % 8 ? 0.016 : 0.04
      );

    for (const down of [0, 0.24])
      for (let i = 1; i <= 8; i++)
        wire(
          b,
          line((i - 1) / 8, sweep((i - 1) / 8) - down),
          line(i / 8, sweep(i / 8) - down),
          0.022
        );

    for (const y of [-10.6, -8.6, -8.38])
      wire(b, line(0, y), line(1, y), 0.022);
  }
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const e = facing(b, FRONT, FACE);

  basement(e, glass);
  wings(e, glass);
  middle(e, glass);
  top(e);
  sides(b, glass);
  steps(e);
  gates(e);

  return { solid: b.build(), glass: glass.build() };
}

export const boothCollege: Civic = {
  id: "booth-college",
  name: "William Booth Memorial College",
  osm: 645740705,
  site: [1748090.5, 5426842.3, 36.8],
  // The ramp and the walls the block has for its top steps.
  gone: [
    {
      outline: [
        spot(FRONT, 1.8, 25.7),
        spot(FRONT, 1.8, 32.6),
        spot(FRONT, 5.6, 32.6),
        spot(FRONT, 5.6, 25.7),
      ],
      high: 0.6,
    },
  ],
  create,
};
