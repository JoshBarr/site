import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { balustrade, course, shops } from "./cubaParts";
import type { Elevation, Opening, Span } from "./elevation";
import { hanging } from "./shopParts";
import { around, patch } from "./officeFronts";
import { flat, type Place } from "./plan";
import { PaneBuilder } from "./shapes";
import {
  corner,
  coursed,
  facing,
  hooded,
  pedestal,
  spot,
  stretch,
} from "./teAroParts";
import type { Civic } from "./types";

// The Wellington Gas Company's offices of 1898, on the corner of Courtenay
// Place and Tory Street: two floors of pale plaster, with round-headed windows
// in threes between pairs of pilasters, and a parapet of little gables.
//
// The council's block is behind it, with its roof and the flats built over the
// back, less its front walls, which stood out as far as the cornice does. What
// is along the front, and how far, is from the council's textured survey of
// 2022. Its heights and its mouldings are from Feeney's photo of the 1890s on
// Wikimedia Commons, and what's there now from Tom Ackroyd's photo (2023) and
// one from the street on Panoramax (2025).
//
// Guessed: the shops under the verandah, of which photos show only parts.

const WALL = 0x9a9a9a;
const TRIM = 0xa8a8a8;
const LEDGE = 0xb0b0b0;
const SHADE = 0x6e6e6e;
const FRAME = 0x9e9e9e;
const FASCIA = 0xb4b4b4;
const PANEL = 0x7c7c7c;

/** The ways its two fronts face, and how far out they are between pavilions. */
const PLACE: Place = [-0.4132, 0.9106];
const TORY: Place = [0.9139, 0.4059];
const ROAD = 8.6;
const LANE = 17.6;

/** How much further out its pavilions are. */
const STEP = 0.28;

const GROUND = -1.2;
const STRING = 4.9;
const SILL = 5.95;
const FRIEZE = 8.72;
const CORNICE = 10.32;
const TOP = 11.46;

const WEST = -17.95;
const NORTH = 5.4;
const BEND = 0.62;

const TURN = corner(PLACE, ROAD + STEP, TORY, LANE + STEP);

/** Round the corner from one street to the other. */
const ROUND = [0, 0.25, 0.5, 0.75, 1].map((t): Place => {
  const angle = (Math.PI / 2) * t;
  const [back, over] = [1 - Math.sin(angle), 1 - Math.cos(angle)];

  // `back` along from the corner on Courtenay Place, `over` on Tory Street.
  return [
    TURN[0] - PLACE[1] * BEND * back + TORY[1] * BEND * over,
    TURN[1] + PLACE[0] * BEND * back - TORY[0] * BEND * over,
  ];
});

/** Both fronts on plan, in and out with the pavilions. */
const LINE: Place[] = [
  spot(PLACE, WEST, ROAD + STEP),
  spot(PLACE, -10.7, ROAD + STEP),
  spot(PLACE, -10.7, ROAD),
  spot(PLACE, -4.1, ROAD),
  spot(PLACE, -4.1, ROAD + STEP),
  spot(PLACE, 3.5, ROAD + STEP),
  spot(PLACE, 3.5, ROAD),
  spot(PLACE, 10.35, ROAD),
  spot(PLACE, 10.35, ROAD + STEP),
  ...ROUND,
  spot(TORY, -1.75, LANE + STEP),
  spot(TORY, -1.75, LANE),
  spot(TORY, 3.7, LANE),
  spot(TORY, 3.7, LANE + STEP),
  spot(TORY, NORTH, LANE + STEP),
  spot(TORY, NORTH, LANE - 0.9),
];

interface Bay {
  span: Span;
  v: number;
  windows: readonly (readonly [middle: number, half: number])[];
  /** The middles of its pairs of pilasters. */
  pairs?: readonly number[];
  arch?: number;
}

const ROADS: Bay[] = [
  {
    span: [WEST, -10.7],
    v: STEP,
    windows: [
      [-15.72, 0.29],
      [-14.27, 0.47],
      [-12.82, 0.29],
    ],
    pairs: [-17.02, -11.6],
    arch: -14.27,
  },
  {
    span: [-10.7, -4.1],
    v: 0,
    windows: [
      [-9.5, 0.47],
      [-7.1, 0.47],
      [-4.95, 0.47],
    ],
  },
  {
    span: [-4.1, 3.5],
    v: STEP,
    windows: [
      [-1.45, 0.29],
      [0.02, 0.47],
      [1.5, 0.29],
    ],
    pairs: [-2.87, 2.74],
    arch: 0.02,
  },
  {
    span: [3.5, 10.35],
    v: 0,
    windows: [
      [4.85, 0.47],
      [7.15, 0.47],
      [9.55, 0.47],
    ],
  },
  {
    span: [10.35, 17.33],
    v: STEP,
    windows: [
      [12.8, 0.29],
      [14.33, 0.47],
      [15.85, 0.29],
    ],
    pairs: [11.42, 16.92],
    arch: 14.33,
  },
];

const LANES: Bay[] = [
  {
    span: [-8.4, -1.75],
    v: STEP,
    windows: [
      [-6.6, 0.29],
      [-5.12, 0.47],
      [-3.64, 0.29],
    ],
    pairs: [-7.78, -2.55],
    arch: -5.12,
  },
  {
    span: [-1.75, 3.7],
    v: 0,
    windows: [
      [-0.2, 0.47],
      [2.35, 0.47],
    ],
  },
  { span: [3.7, NORTH], v: STEP, windows: [], pairs: [4.55] },
];

/** The first floor of one bay, from its string course to its frieze. */
function upper(e: Elevation, glass: PaneBuilder, bay: Bay) {
  const { b } = e;
  const { span, v, windows, pairs = [], arch } = bay;

  const holes = windows.map(([u, half]): Opening => ({
    u: around(u, half),
    y: [SILL, 7.62 + half],
    rise: half,
  }));

  b.use(WALL);
  e.skin(span, [STRING, CORNICE], v, holes, v - 0.24);

  // The ledge that the arches spring from runs from one to the next.
  b.use(TRIM);

  const stops = [
    span[0],
    ...holes.flatMap(({ u: [l, r] }) => [l - 0.19, r + 0.19]),
    span[1],
  ];

  if (!pairs.length)
    for (let i = 0; i < stops.length; i += 2)
      if (stops[i + 1] - stops[i] > 0.1)
        e.block([stops[i], stops[i + 1]], [7.44, 7.62], v + 0.09, v);

  holes.forEach((hole, i) =>
    hooded(e, glass, hole, {
      v,
      deep: 0.24,
      tone: TRIM,
      paint: FRAME,
      wide: windows[i][1] < 0.4 ? 0.15 : 0.19,
      out: 0.09,
      key: FRIEZE,
      sill: 0.13,
      meet: 0.52,
    })
  );

  for (const middle of pairs) {
    b.use(TRIM);
    e.block(around(middle, 0.86), [STRING, SILL - 0.16], v + 0.16, v);

    for (const side of [-0.45, 0.45]) {
      const u = middle + side;
      e.block(around(u, 0.31), [SILL - 0.16, SILL + 0.05], v + 0.2, v);
      e.block(
        around(u, 0.27),
        [SILL + 0.05, FRIEZE - 0.5],
        v + 0.15,
        v,
        "upright"
      );
      e.block(around(u, 0.31), [FRIEZE - 0.5, FRIEZE - 0.4], v + 0.2, v);
      e.block(around(u, 0.27), [FRIEZE - 0.4, FRIEZE - 0.14], v + 0.16, v);
      e.block(around(u, 0.33), [FRIEZE - 0.14, FRIEZE + 0.02], v + 0.23, v);
      b.use(WALL);
      patch(e, around(u, 0.15), [SILL + 0.25, SILL + 0.85], v + 0.156);
      b.use(TRIM);
    }
  }

  if (arch !== undefined)
    balustrade(e, around(arch, 0.62), [STRING + 0.14, SILL - 0.18], v + 0.12, {
      tone: TRIM,
      back: v,
      every: 0.2,
    });

  // Brackets under the cornice, and plain blocks under the string course.
  b.use(LEDGE);
  e.row([span[0] + 0.1, span[1] - 0.1], [9.52, 9.88], v + 0.44, 0.62, 0.2, v);
  b.use(SHADE);
  e.row([span[0] + 0.05, span[1] - 0.05], [4.4, 4.53], v + 0.112, 0.42, 0.2);
}

/** What runs round both fronts. */
function courses(b: ModelBuilder) {
  b.use(WALL);
  course(b, LINE, [
    [0, 3.4],
    [0, 4.36],
  ]);
  b.use(LEDGE);

  for (const outline of [
    [
      [0, 4.28],
      [0.08, 4.32],
      [0.08, 4.38],
      [0.1, 4.54],
      [0.3, 4.62],
      [0.34, 4.8],
      [0, STRING],
    ],
    [
      [0, SILL - 0.34],
      [0.07, SILL - 0.3],
      [0.09, SILL - 0.18],
      [0, SILL - 0.14],
    ],
    [
      [0, FRIEZE],
      [0.05, FRIEZE + 0.02],
      [0.05, FRIEZE + 0.16],
      [0.11, FRIEZE + 0.2],
      [0.11, FRIEZE + 0.28],
      [0, FRIEZE + 0.32],
    ],
    [
      [0, 9.4],
      [0.1, 9.44],
      [0.1, 9.86],
      [0.5, 9.9],
      [0.56, 10.06],
      [0.64, 10.2],
      [0.64, 10.26],
      [-0.05, CORNICE],
    ],
  ] satisfies Span[][])
    course(b, LINE, outline);

  // The parapet, with a back to it that's over the council's own.
  b.use(WALL);
  course(b, LINE, [
    [0, CORNICE - 0.05],
    [0, TOP - 0.18],
    [0.1, TOP - 0.16],
    [0.1, TOP],
    [-0.75, TOP + 0.02],
    [-0.75, CORNICE],
  ]);

  // The corner is a round pier, from its foot to its own block on the parapet.
  const pier = ROUND.map((p): Place => p);
  b.use(TRIM);
  course(b, pier, [
    [0.12, STRING],
    [0.12, SILL - 0.1],
    [0.05, SILL],
    [0.05, FRIEZE - 0.5],
    [0.12, FRIEZE - 0.46],
    [0.08, FRIEZE - 0.4],
    [0.15, FRIEZE - 0.06],
    [0.15, FRIEZE],
  ]);
  course(
    b,
    [spot(PLACE, 16.3, ROAD + STEP), ...ROUND, spot(TORY, -7.4, LANE + STEP)],
    [
      [0.1, TOP - 0.2],
      [0.1, 12],
      [0.2, 12.04],
      [0.2, 12.18],
      [-0.75, 12.2],
      [-0.75, TOP],
    ]
  );
}

/** Little gables over the pairs of pilasters, and an arch between them. */
function parapet(e: Elevation, bays: readonly Bay[], skip: number) {
  for (const { v, pairs = [], arch } of bays) {
    const back = v - 0.7;

    for (const u of pairs)
      if (u !== skip)
        pedestal(e, u, 0.62, [CORNICE, 11.86], {
          v: v + 0.12,
          back,
          tone: TRIM,
          rise: 0.32,
        });

    if (arch === undefined) continue;

    pedestal(e, arch, 1.16, [CORNICE, 11.62], {
      v: v + 0.1,
      back,
      tone: TRIM,
      top: "flat",
      over: 0.06,
    });
    pedestal(e, arch, 0.82, [11.6, 12.1], {
      v: v + 0.14,
      back,
      tone: TRIM,
      top: "arch",
      rise: 0.62,
    });
    e.b.use(SHADE);
    e.disc(arch, 12.32, 0.2, v + 0.16, { sides: 9 });

    // A curl on either side of it.
    e.b.use(TRIM);

    for (const side of [-1, 1])
      e.disc(arch + side * 0.98, 11.78, 0.17, v + 0.16, { sides: 9, back });
  }
}

/** Tory Street's ground floor, past the end of the verandah. */
function ground(e: Elevation) {
  const { b } = e;

  const windows = [-0.2, 2.35].map((u): Opening => ({
    u: around(u, 0.5),
    y: [1.05, 3.72],
  }));

  b.use(WALL);
  e.skin([-1.75, 3.7], [GROUND, 4.36], 0, windows, -0.16);

  // They're painted over, sashes and all.
  for (const { u, y } of windows) {
    b.use(0x8c8c8c);
    patch(e, u, y, -0.14);
    b.use(TRIM);
    e.block(around((u[0] + u[1]) / 2, 0.5), [2.36, 2.44], -0.09, -0.14);
    e.surround({ u, y }, 0.14, 0.07);
    e.block([u[0] - 0.2, u[1] + 0.2], [0.9, 1.05], 0.14);
  }

  for (const [l, r] of [
    [-3.2, -1.75],
    [3.7, NORTH],
  ] satisfies Span[]) {
    b.use(TRIM);
    e.block([l, r], [1.05, 3.9], STEP + 0.03, 0);
    e.block([l + 0.18, r - 0.18], [1.2, 3.75], STEP + 0.13, 0);
    coursed(e, [l + 0.18, r - 0.18], [1.2, 3.75], STEP + 0.13, {
      paint: SHADE,
      every: 0.42,
    });
    b.use(TRIM);
    e.block([l, r], [3.75, 3.95], STEP + 0.18, 0);
  }

  b.use(TRIM);
  course(
    b,
    [
      spot(TORY, -3.2, LANE + STEP),
      spot(TORY, -1.75, LANE + STEP),
      spot(TORY, -1.75, LANE),
      spot(TORY, 3.7, LANE),
      spot(TORY, 3.7, LANE + STEP),
      spot(TORY, NORTH, LANE + STEP),
      spot(TORY, NORTH, LANE - 0.9),
    ],
    [
      [0.16, GROUND],
      [0.16, 0.72],
      [0.22, 0.76],
      [0.22, 0.9],
      [0.06, 1.05],
      [0, 1.05],
    ]
  );

  // The wall round at its north end.
  b.use(WALL);
  const end = spot(TORY, NORTH, LANE + STEP);
  const back = spot(TORY, NORTH, LANE - 0.9);
  const inside = spot(TORY, 0, LANE);
  b.quad(
    [inside[0], 4, inside[1]],
    [end[0], GROUND, end[1]],
    [back[0], GROUND, back[1]],
    [back[0], CORNICE, back[1]],
    [end[0], CORNICE, end[1]]
  );
}

const EDGE = { road: 12.5, lane: 20.35 };
const DROP: Span = [2.92, 3.42];

/** The verandah round the corner, hung on rods, with the shops' signs on it. */
function cover(b: ModelBuilder, road: Elevation, lane: Elevation) {
  const west = spot(PLACE, WEST, EDGE.road);
  const south = spot(PLACE, 17, EDGE.road + 0.15);
  const east = spot(TORY, -9.4, EDGE.lane);
  const north = spot(TORY, -3.15, EDGE.lane);
  const rim = [west, south, east, north];

  const pieces: Place[][] = [
    [west, south, TURN, spot(PLACE, WEST, ROAD)],
    [south, east, TURN],
    [east, north, spot(TORY, -3.15, LANE), TURN],
  ];

  for (const piece of pieces) {
    b.use(0x5c5c5c);
    flat(b, piece, 3.5);
    b.use(0x9c9c9c);
    flat(b, piece, 3.02, false);
  }

  const ends = [spot(PLACE, WEST, ROAD), ...rim, spot(TORY, -3.15, LANE)];
  b.use(FASCIA);
  course(
    b,
    ends,
    [
      [-0.1, DROP[0]],
      [0, DROP[0]],
      [0.02, DROP[0] + 0.28],
      [0.1, DROP[0] + 0.34],
      [0.1, DROP[1]],
      [-0.1, DROP[1]],
    ],
    { caps: false }
  );
  b.use(PANEL);
  course(
    b,
    ends,
    [
      [0, DROP[1] - 0.02],
      [0, 3.98],
      [-0.08, 3.98],
      [-0.08, DROP[1]],
    ],
    { caps: false }
  );

  // The games hall's sign, along the west half of it.
  const sign = stretch(b, PLACE, [WEST, 17], EDGE.road + 0.06);
  b.use(0x8e8e8e);
  sign.block([3.2, 15.2], [3.44, 3.98], 0.03);

  for (let i = 0; i < 15; i++) {
    b.use(i % 3 ? 0x6a6a6a : 0xa4a4a4);
    const u = 3.4 + i * 0.8;

    if (u > 7.2 && u < 11.2) continue;

    sign.shape(
      [
        [u, 3.46],
        [u + 0.5, 3.46],
        [u + 0.7, 3.96],
        [u + 0.2, 3.96],
      ],
      0.045,
      0.03
    );
  }

  b.use(0x4a4a4a);
  sign.block([7.4, 11.2], [3.44, 3.98], 0.06);
  b.use(0xc4c4c4, 0x606060);
  sign.letters("TIMEZONE", [9.3, 3.56, 0.06], 0.3, { depth: 0.03 });

  // Its rods, up to the wall under the windows.
  b.sides = 4;
  b.use(0x828282);

  const rod = (e: Elevation, u: number, far: number, lean: number) =>
    b.cylinder(e.at([u, 5.35, 0.1]), e.at([u + lean, 3.95, far]), 0.03);

  for (let i = 0; i < 14; i++)
    rod(road, -16.9 + i * 2.52, EDGE.road - ROAD - 0.15, 0.25);

  for (const u of [-7.7, -5.4, -3.4]) rod(lane, u, EDGE.lane - LANE - 0.12, 0);
  b.sides = 8;
  b.use(0x808080, 0xffffff);

  for (let i = 0; i < 9; i++)
    road.block(around(-16 + i * 4, 0.35), [2.97, 3.02], 2.3, 2.05);
}

/** Two round signs, square to the wall. */
function discs(road: Elevation, lane: Elevation) {
  for (const [e, u, v, text, field, ink] of [
    [road, 3.75, 0.1, "TIMEZONE", 0x4a4a4a, 0xb4b4b4],
    [lane, -1.45, 0.1, "KFC", 0xb4b4b4, 0x505050],
  ] as const) {
    const { b } = e;
    b.use(0x5a5a5a);
    e.block(around(u, 0.03), [7.55, 7.61], v + 0.35, 0);

    const faces = hanging(e, u, [v + 0.7, v + 0.76], [7.54, 7.6], 0.05);

    const ring = (at: number): Vec[] =>
      Array.from({ length: 16 }, (_, i) => {
        const angle = (Math.PI * 2 * i) / 16;

        return e.at([
          at,
          7.2 + Math.sin(angle) * 0.52,
          v + 0.8 + Math.cos(angle) * 0.52,
        ]);
      });

    b.use(field, field === 0x4a4a4a ? 0x0c0c0c : 0x505050);
    b.loft([ring(u - 0.09), ring(u + 0.09)]);
    b.use(ink, 0x4a4a4a);

    for (const [i, face] of faces.entries())
      face.letters(
        text,
        [i ? -0.04 : 0.1, text === "KFC" ? 7.04 : 7.13, 0.045],
        text === "KFC" ? 0.32 : 0.14,
        { depth: 0.012, flat: true }
      );
  }
}

/** Shops behind the verandah, and the piers between them. */
function under(b: ModelBuilder, glass: PaneBuilder) {
  const road = stretch(b, PLACE, [WEST, 17.4], ROAD + 0.1);

  shops(
    road,
    glass,
    [
      { span: [0.9, 3], seed: 3 },
      { span: [3.4, 6.6], door: [4.5, 5.7], over: 4, seed: 11 },
      { span: [8.1, 10.4], seed: 17 },
      { span: [10.8, 13.2], seed: 23 },
      { span: [14.8, 17.6], over: 3, seed: 29 },
      { span: [18.1, 20.7], door: [18.8, 20], over: 3, seed: 31 },
      { span: [22.3, 24.6], seed: 37 },
      { span: [25, 27.7], seed: 41 },
      { span: [28.9, 30.2], door: [29, 30.1], seed: 43 },
      { span: [31, 33], seed: 47 },
    ],
    {
      foot: () => -0.45,
      top: 2.8,
      tone: WALL,
      frame: 0x484848,
      riser: 0.5,
      transom: 0.55,
      back: -0.2,
    }
  );

  // Its old rusticated piers still stand between them.
  for (const u of [0.45, 7.35, 14, 21.5, 28.3]) {
    b.use(TRIM);
    road.block(around(u, 0.4), [-0.9, 3], 0.14, 0);
    coursed(road, around(u, 0.4), [-0.4, 3], 0.14, {
      paint: SHADE,
      every: 0.42,
    });
  }

  // The round corner, and the shop's window round it.
  b.use(FASCIA);
  course(
    b,
    [spot(PLACE, 15.4, ROAD + STEP), ...ROUND, spot(TORY, -7.5, LANE + STEP)],
    [
      [0, GROUND],
      [0, 3.45],
    ]
  );

  const side = stretch(b, TORY, [-7.5, -3.2], LANE + 0.1);
  shops(side, glass, [{ span: [0.4, 3.9], seed: 53 }], {
    foot: () => -0.5,
    top: 2.8,
    tone: FASCIA,
    frame: 0x484848,
    back: -0.2,
  });
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const road = facing(b, PLACE, ROAD);
  const lane = facing(b, TORY, LANE);

  for (const bay of ROADS) upper(road, glass, bay);

  for (const bay of LANES) upper(lane, glass, bay);

  courses(b);
  parapet(road, ROADS, 16.92);
  parapet(lane, LANES, -7.78);
  ground(lane);
  under(b, glass);
  cover(b, road, lane);
  discs(road, lane);

  return { solid: b.build(), glass: glass.build() };
}

/** Inside the block's own front walls and verandah. */
const INNER = corner(PLACE, 8.4, TORY, 17.35);

export const gasCompany: Civic = {
  id: "gas-company",
  name: "Wellington Gas Company Building",
  osm: 258024512,
  site: [1749122.8, 5427166.8, 2.7],
  // Its front walls, which are as far out as its cornice, and its verandah.
  gone: [
    {
      outline: [
        spot(PLACE, -18.7, 8.4),
        spot(PLACE, -18.7, 13.3),
        spot(PLACE, 23, 13.3),
        spot(TORY, 5.7, 21.2),
        spot(TORY, 5.7, 17.35),
        INNER,
      ],
      high: 12,
    },
  ],
  create,
};
