import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { clearOf, flank, skyline, SUNK } from "./courtenayParts";
import { sashes } from "./cubaParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { around, ends, patch } from "./officeFronts";
import { flat, type Place } from "./plan";
import { PaneBuilder } from "./shapes";
import { wire } from "./teAroParts";
import type { Civic } from "./types";

// Perth Chambers on Tory Street, a brick warehouse of 1906 that's a hotel
// now: windows in tall black frames, a black parapet, and three floors of
// black metal set back on its roof.
//
// The front's off the hotel's own photos, with its heights off the council's
// textured survey of 2022. The council's block, from before the new floors,
// is behind it. Those are off the same photos and the council's aerial of
// 2025, sized by where each edge comes in both.
//
// Guessed: how high the new floors go, to half a metre or so. Their sides and
// back aren't in any photo, so have no windows. No hotel's name is on it.

const BRICK = 0x646464;
const SOLDIER = 0x707070;
const BLACK = 0x3c3c3c;
const RENDER = 0x424242;
const EDGE = 0x4a4a4a;
const FRAME = 0x505050;
const METAL = 0x3e3e3e;
const JOINT = 0x484848;
const PALE = 0x8c8c8c;

const WIDE = 18.67;
const GROUND = -0.65;

const FLOORS: readonly Span[] = [
  [4.62, 6.72],
  [8.15, 10.3],
  [11.7, 13.85],
];

/** Single windows in the brick, and the tall black frames between them. */
const SINGLES: readonly Span[] = [
  [1.17, 2.48],
  [16.24, 17.55],
];

const FRAMES: readonly { u: Span; lights: readonly Span[] }[] = [
  { u: [4.42, 6.03], lights: [[4.58, 5.87]] },
  {
    u: [6.9, 11.8],
    lights: [
      [7.08, 8.35],
      [8.73, 10.03],
      [10.38, 11.64],
    ],
  },
  { u: [12.63, 14.28], lights: [[12.79, 14.12]] },
];

/** A window, with small panes along its head and a curtain to each side. */
function window(
  front: Elevation,
  glass: PaneBuilder,
  hole: Opening,
  n: number
) {
  const { b } = front;
  sashes(front, glass, hole, {
    v: SUNK,
    paint: FRAME,
    meet: 0.72,
    across: 2,
    small: [4, 1],
    lit: 0.4,
    seed: n,
    frame: 0.06,
  });
  b.use(PALE, 0x2c2c2c);
  const [l, r] = hole.u;
  const drawn = 0.2 + 0.16 * ((n * 7) % 3);

  for (const u of [
    [l + 0.05, l + 0.05 + drawn],
    [r - 0.05 - drawn, r - 0.05],
  ] satisfies Span[])
    patch(front, u, hole.y, SUNK - 0.044);
}

/** Bricks between two floors' windows, with an iron plate at each corner. */
function spandrel(
  front: Elevation,
  [l, r]: Span,
  [low, high]: Span,
  v: number
) {
  const { b } = front;
  b.use(SOLDIER);
  patch(front, [l, r], [low, low + 0.24], v);
  patch(front, [l, r], [high - 0.24, high], v);
  b.use(BLACK);

  for (const u of [l + 0.07, r - 0.07])
    for (const y of [low + 0.16, high - 0.16])
      patch(front, around(u, 0.07), around(y, 0.07), v + 0.008);
}

function facade(front: Elevation, glass: PaneBuilder) {
  const { b } = front;

  const singles = SINGLES.flatMap((u) =>
    FLOORS.map((y): Opening => ({ u, y }))
  );

  const strips = FRAMES.map(({ u }): Opening => ({ u, y: [4.5, 13.98] }));
  b.use(BRICK);
  front.skin([0, WIDE], [3.25, 13.98], 0, [...singles, ...strips], -0.24);
  singles.forEach((hole, i) => window(front, glass, hole, i));

  for (const u of SINGLES) {
    // The brick to either side of each stands a little forward.
    for (const at of [u[0] - 0.62, u[1] + 0.62]) {
      b.use(BRICK);
      front.block(around(at, 0.33), [4.55, 13.98], 0.06, 0, "upright");
    }

    for (let i = 1; i < FLOORS.length; i++)
      spandrel(front, u, [FLOORS[i - 1][1] + 0.12, FLOORS[i][0] - 0.1], 0.008);

    for (const y of FLOORS) {
      b.use(EDGE);
      front.block([u[0] - 0.06, u[1] + 0.06], [y[0] - 0.1, y[0]], 0.07);
    }
  }

  FRAMES.forEach(({ u, lights }, i) => {
    const holes = lights.flatMap((light) =>
      FLOORS.map((y): Opening => ({ u: light, y }))
    );

    b.use(BLACK);
    front.skin(u, [4.5, 13.98], -0.06, holes, -0.24);
    holes.forEach((hole, k) => window(front, glass, hole, i * 11 + k));

    for (const light of lights)
      for (let k = 1; k < FLOORS.length; k++) {
        const y: Span = [FLOORS[k - 1][1] + 0.18, FLOORS[k][0] - 0.2];
        b.use(BRICK);
        patch(front, light, y, -0.052);
        spandrel(front, light, y, -0.046);
      }

    b.use(EDGE);

    for (const [low] of FLOORS)
      front.block(u, [low - 0.13, low - 0.03], 0.02, -0.08);
  });

  // The ledge under the windows, and the band over the street floor.
  b.use(EDGE);
  front.moulding(
    [-0.02, WIDE + 0.02],
    [
      [0, 4.22],
      [0.12, 4.26],
      [0.16, 4.44],
      [0.16, 4.5],
      [0, 4.54],
    ]
  );
  front.block([0, WIDE], [3.1, 3.26], 0.08);
  front.block([3.55, 4.35], [13.3, 13.42], 0.02);
  front.block([14.32, 15.1], [13.3, 13.42], 0.02);
}

function parapet(front: Elevation) {
  const { b } = front;
  b.use(RENDER);
  patch(front, [0, WIDE], [13.98, 15.5], 0.03);
  ends(front, [0, WIDE], [13.98, 15.5], 0.03, -0.27);
  skyline(
    front,
    [
      [0, 16.07],
      [3.7, 16.07],
      [3.7, 16.4],
      [9.33, 16.85],
      [14.9, 16.4],
      [14.9, 16.07],
      [WIDE, 16.07],
    ],
    15.45,
    0.03,
    -0.32
  );
  b.use(EDGE);
  front.moulding(
    [2.95, 15.75],
    [
      [0.03, 14.86],
      [0.12, 14.9],
      [0.16, 15.04],
      [0.42, 15.1],
      [0.46, 15.3],
      [0.46, 15.38],
      [0.03, 15.44],
    ]
  );
  front.row([3.4, 15.3], [14.66, 14.86], 0.14, 1.2, 0.3, 0.03);
  front.block([0, WIDE], [13.93, 14.03], 0.06);
}

function street(front: Elevation, glass: PaneBuilder) {
  const { b } = front;

  const shown: Opening[] = [
    { u: [4.62, 6.05], y: [0.5, 3] },
    { u: [12.9, 14.2], y: [0.62, 3] },
  ];

  const entrance: Opening[] = [
    { u: [7.12, 8.35], y: [-0.5, 1.95] },
    { u: [8.5, 10.4], y: [-0.58, 1.95] },
    { u: [10.55, 11.75], y: [-0.5, 1.95] },
    { u: [7.12, 11.75], y: [2.08, 3] },
  ];

  const doors: Opening[] = [
    { u: [0.85, 2.55], y: [-0.55, 1.85] },
    { u: [16.05, 17.85], y: [-0.6, 1.85] },
  ];

  b.use(BRICK);
  front.skin(
    [0, WIDE],
    [GROUND - 0.4, 3.12],
    0,
    [...shown, ...entrance, ...doors],
    -0.24
  );

  for (const [i, hole] of [...shown, ...entrance, ...doors].entries()) {
    front.glaze(glass, hole, {
      v: -0.14,
      across: i === 5 ? 4 : i === 3 || i > 5 ? 2 : 1,
      lit: 1,
      glow: i < 2 || i > 5 ? 0x46 : 0x88,
      look: { tone: 0.035, day: 0.6, night: 0.12, mesh: 0 },
      seed: i,
    });
    b.use(BLACK);
    front.surround(hole, 0.07, 0.02, -0.14);
  }

  // Black plinths, and the pilasters and hoods round the two side doors.
  for (const span of [
    [3.2, 7.05],
    [11.82, 15.7],
  ] satisfies Span[]) {
    b.use(RENDER);
    front.block(span, [GROUND - 0.4, 0.42], 0.05);
    b.use(EDGE);
    front.block(span, [0.42, 0.52], 0.08);
  }

  for (const [l, r] of [
    [0.3, 3.15],
    [15.7, 18.45],
  ]) {
    b.use(RENDER);

    for (const span of [
      [l, l + 0.48],
      [r - 0.52, r],
    ] satisfies Span[])
      front.block(span, [GROUND - 0.4, 2.35], 0.1);

    front.block([l, r], [2.35, 2.95], 0.1);
    patch(front, [l + 0.48, r - 0.52], [1.92, 2.36], 0.012);
    b.use(EDGE);
    front.block([l - 0.1, r + 0.1], [2.93, 3.1], 0.2);
  }

  // Boards for a name, and the tall one square to the wall: all left plain.
  b.use(0x6a6a6a);
  front.block([6.1, 6.95], [2.1, 2.95], 0.05);
  front.block([11.92, 12.77], [2.1, 2.95], 0.05);
  front.block([15.24, 15.5], [4.35, 9.55], 0.95, 0.12);
  b.use(0x9c9c9c);
  front.block([15.22, 15.52], [9.55, 9.75], 0.97, 0.1);
  front.block([15.22, 15.52], [4.15, 4.35], 0.97, 0.1);
  b.use(BLACK);

  for (const u of [0.2, 18.47]) {
    front.block(around(u, 0.14), [13.7, 14], 0.26);
    wire(b, front.at([u, 13.7, 0.14]), front.at([u, GROUND, 0.14]), 0.055);
  }

  b.use(0x808080, 0xffffff);

  for (const u of [8.3, 10.5])
    front.block(around(u, 0.2), [2.99, 3.03], 0.02, -0.1);
}

/** One of the new floors: its four walls in panels, and its roof. */
function storey(
  front: Elevation,
  [l, r]: Span,
  [near, far]: Span,
  [low, high]: Span,
  { edge = 0.1, roof = high - 0.25 }: { edge?: number; roof?: number } = {}
) {
  const { b } = front;

  const corners: Place[] = [
    front.place(l, -far),
    front.place(l, -near),
    front.place(r, -near),
    front.place(r, -far),
  ];

  const sides = corners.map(
    (corner, i) => new Elevation(b, corner, corners[(i + 1) % 4])
  );

  for (const side of sides) {
    const span: Span = [0, side.length];
    b.use(METAL);
    patch(side, span, [low, high], 0);
    // The parapet's back, where it stands over the roof.
    side.face(
      [
        [0, roof, -0.12],
        [side.length, roof, -0.12],
        [side.length, high, -0.12],
        [0, high, -0.12],
      ],
      [0, 0, -1]
    );
    side.block([-0.02, side.length + 0.02], [high - edge, high], 0.04, -0.14);
    b.use(JOINT);
    const n = Math.max(1, Math.round(side.length / 1.55));

    for (let i = 1; i < n; i++)
      patch(
        side,
        around((side.length * i) / n, 0.014),
        [low, high - edge],
        0.008
      );
  }

  b.use(0x464646);
  flat(b, corners, roof);

  return sides[1];
}

/** Metal windows in one of them. */
function strip(
  side: Elevation,
  glass: PaneBuilder,
  list: readonly Span[],
  y: Span,
  seed: number
) {
  const { b } = side;

  for (const [i, u] of list.entries()) {
    side.glaze(
      glass,
      { u, y },
      {
        v: 0.07,
        across: 1,
        lit: 0.45,
        glow: 0x78,
        seed: seed + Math.floor(i / 2) * 3,
      }
    );
    b.use(JOINT);
    side.surround({ u, y }, 0.05, 0.09);
    side.block([u[0] - 0.05, u[1] + 0.05], [y[0] - 0.05, y[0]], 0.09);

    if (i % 3) continue;

    b.use(PALE, 0x2c2c2c);
    patch(side, [u[0] + 0.04, u[0] + 0.3], y, 0.026);
  }
}

function floors(front: Elevation, glass: PaneBuilder) {
  const { b } = front;
  const back = 30.6;

  const lowest = storey(front, [0, WIDE], [5.3, back], [15.5, 17.6], {
    roof: 17.5,
  });

  strip(
    lowest,
    glass,
    [
      [2.6, 3.9],
      [4.2, 5.5],
      [13, 14.3],
      [14.6, 15.9],
    ],
    [15.9, 16.95],
    3
  );

  const middle = storey(front, [0, WIDE], [8.6, back], [17.4, 21.85], {
    roof: 21,
  });

  strip(
    middle,
    glass,
    [
      [0.62, 1.45],
      [1.6, 2.44],
      [2.55, 3.36],
      [3.6, 4.4],
      [13.95, 14.7],
    ],
    [18.5, 20.15],
    15
  );
  b.use(JOINT);
  middle.block([0, 4.5], [19.95, 20.02], 0.03);
  middle.block([13.9, WIDE], [19.95, 20.02], 0.03);

  // The top floor's front part comes down through the one under it.
  const top = storey(front, [4.55, 13.75], [7.9, 13.2], [17.4, 24.85], {
    edge: 0.14,
    roof: 24.2,
  });

  strip(
    top,
    glass,
    Array.from({ length: 8 }, (_, i): Span => [
      0.56 + i * 1.01,
      0.56 + i * 1.01 + 0.88,
    ]),
    [18.5, 20.1],
    27
  );
  strip(
    top,
    glass,
    [0, 1, 2, 3].flatMap((i): Span[] => [
      [0.68 + i * 2.04, 0.68 + i * 2.04 + 0.8],
      [0.68 + i * 2.04 + 0.9, 0.68 + i * 2.04 + 1.7],
    ]),
    [22.35, 23.7],
    39
  );
  b.use(JOINT);
  top.block([-0.02, top.length + 0.02], [21, 21.12], 0.07);
  top.block([-0.02, top.length + 0.02], [23.95, 24.02], 0.05);
  storey(front, [2.25, 16.4], [13, 30], [20.8, 23.9], { roof: 23.7 });

  // Three rooflights in front of it, and two boxes for the cooling.
  b.use(0xb0b0b0, 0x202020);

  for (const u of [5.8, 8.4, 11])
    flat(
      b,
      [
        front.place(u, -5.7),
        front.place(u + 2.3, -5.7),
        front.place(u + 2.3, -7.7),
        front.place(u, -7.7),
      ],
      17.62
    );

  b.use(0x9c9c9c);

  for (const u of [3.75, 14.45])
    front.block(around(u, 0.45), [17.5, 18.25], -7.9, -8.3);
}

export const perthChambers: Civic = {
  id: "perth-chambers",
  name: "Perth Chambers",
  osm: 1150364163,
  site: [1749187.5, 5427193.7, 2.4],
  // The front few metres, which the council has higher than the parapet.
  gone: [
    {
      outline: [
        [-9.89, -16.83],
        [-18.01, 0.63],
        [-15.92, 1.6],
        [-7.81, -15.86],
      ],
      high: 17.5,
    },
  ],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    const front = clearOf(b, [-9.84, -16.47], [-17.71, 0.46]);
    facade(front, glass);
    parapet(front);
    street(front, glass);
    floors(front, glass);
    b.use(BRICK);

    for (const [u, side] of [
      [0, -1],
      [WIDE, 1],
    ] as const)
      flank(front, u, side, [GROUND - 0.4, 15.95], 0, -2.6);

    b.use(0x4c4c4c);
    flat(
      b,
      [
        front.place(0, -0.3),
        front.place(WIDE, -0.3),
        front.place(WIDE, -5.3),
        front.place(0, -5.3),
      ],
      15.85
    );

    return { solid: b.build(), glass: glass.build() };
  },
};
