import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { barges, strip, verge } from "./chapelParts";
import { Elevation, type Opening, type Span } from "./elevation";
import type { Place } from "./plan";
import { panelled, roof } from "./sextonsCottage";
import { PaneBuilder } from "./shapes";
import { prop, rod } from "./shopParts";
import { balusters, broad, hung, lapped } from "./thorndonParts";
import type { Civic } from "./types";

// The Moorings at 31 Glenbervie Terrace, 1905: the house John Sydney Swan, the
// architect, built for his own family. The top floor on the street side came in
// the 1920s, and the ballroom down the bank behind in about 1930, fitted out
// like a ship.
//
// All of it is modelled. Its plan, its roofs and its heights are off the
// council's block of 2022. The street front, with the gabled porch and the
// rising sun in its gable, is off Tom Ackroyd's photo on Wikimedia Commons
// (2023), and the windows on the other sides and the balconies over the
// ballroom off the council's photos from the air. Heritage New Zealand's list
// has the ages of its parts, and the round windows.
//
// Guessed: the glazed porch to the south-west and the ballroom's walls, which
// trees hide, so where its round windows are is a guess too. There's no
// flagpole, as none shows in any photo.

const WALL = 0xaa;
const TRIM = 0xcccccc;
const SASH = 0x6a6a6a;
const IRON = 0x868686;
const RIB = 0x747474;
const GREY_IRON = 0x707070;
const DARK = 0x3e3e3e;
const SOFFIT = 0x9c9c9c;
const BASE = 0x7c7c7c;

const SHEET = { paint: IRON, line: RIB, ribs: 0.3, under: SOFFIT };

/** The street's block: its corners to the north, east, south and west. */
const N: Place = [2.46, -10.23];
const E: Place = [6.45, -6.34];
const S: Place = [-0.64, 0.93];
const W: Place = [-4.63, -2.96];

/** The older range behind it, as far as the balconies. */
const FAR_N: Place = [13.85, 0.98];
const FAR_S: Place = [7.31, 8.26];

const EAVE = 11.7;
const REAR_EAVE = 8.96;

const FRAME = { paint: TRIM, sash: SASH, wide: 0.12, out: 0.07 };

/** Pairs of small brackets under an eave, or under the flare of the floor. */
function pairs(e: Elevation, [l, r]: Span, y: Span, out: number, back = 0) {
  const n = Math.round((r - l) / 1.05);
  e.b.use(TRIM);

  for (let i = 0; i <= n; i++) {
    const u = l + ((r - l) * i) / n;

    for (const side of [-0.13, 0.13])
      e.block([u + side - 0.035, u + side + 0.035], y, out, back, "hung");
  }
}

/** The top floor's boards spread out at their foot, over the floor below. */
function flare(e: Elevation, [l, r]: Span) {
  const { b } = e;
  b.use(TRIM);
  e.moulding(
    [l, r],
    [
      [0, 8.94],
      [0.4, 8.94],
      [0.4, 9.06],
      [0.36, 9.1],
      [0, 9.5],
    ]
  );
}

/** The posts of the middle floor, with a shallow arch from each to the next. */
function sticks(e: Elevation, spots: readonly number[], [low, high]: Span) {
  const { b } = e;
  b.use(TRIM);

  for (const [i, u] of spots.entries()) {
    strip(e, [u - 0.07, u + 0.07], [low, high], 0.035);

    const next = spots[i + 1];

    if (next === undefined || next - u > 1.3) continue;

    // Only its corners, as it's too shallow to see the curve of.
    const [l, r] = [u + 0.07, next - 0.07];
    const cut = Math.min((r - l) / 2, 0.3);

    for (const [from, to] of [
      [l, l + cut],
      [r, r - cut],
    ])
      e.face(
        [
          [from, high, 0.035],
          [to, high, 0.035],
          [(from * 3 + to) / 4, high - cut * 0.35, 0.035],
          [from, high - cut, 0.035],
        ],
        [0, 0, 1]
      );
  }
}

/** Two casements with small leaded lights over them, and a panel under. */
function casements(e: Elevation, glass: PaneBuilder, [l, r]: Span) {
  const y: Span = [10.02, 11.36];
  hung(
    e,
    glass,
    { u: [l, r], y },
    { ...FRAME, across: [6, 2], rows: [2, 1], meet: 0.74 }
  );
  e.b.use(TRIM);
  strip(e, [(l + r) / 2 - 0.05, (l + r) / 2 + 0.05], y, 0.07);
  e.block([l - 0.12, l], [9.5, y[0]], 0.05);
  e.block([r, r + 0.12], [9.5, y[0]], 0.05);
  e.block([l - 0.12, r + 0.12], [9.5, 9.58], 0.07);
}

function street(b: ModelBuilder, glass: PaneBuilder) {
  const e = new Elevation(b, N, W);
  const { length } = e;

  const upper: Span[] = [
    [1.72, 3.32],
    [6.76, 8.36],
  ];

  const middle: Opening[] = [
    [1.72, 2.42],
    [2.62, 3.32],
    [6.76, 7.46],
    [7.66, 8.36],
  ].map(([l, r]) => ({ u: [l, r], y: [6.86, 8.3] }));

  const lower: Opening[] = [
    { u: [3.35, 4.1], y: [3.55, 5.02] },
    { u: [4.4, 5.15], y: [3.55, 5.02] },
  ];

  const door: Opening = { u: [0.25, 1.75], y: [1.95, 4.95], rise: 0.4 };

  broad(e, [9.45, EAVE], [0, length], WALL, {
    seed: 3,
    holes: upper.map((u) => ({ u, y: [10.02, 11.36] })),
  });
  broad(e, [0.6, 9], [0, length], WALL, {
    seed: 17,
    holes: [...middle, ...lower, door],
  });

  for (const u of upper) casements(e, glass, u);

  for (const hole of middle)
    hung(e, glass, hole, { ...FRAME, across: [3, 1], meet: 0.72 });

  for (const hole of lower)
    hung(e, glass, hole, { ...FRAME, across: [3, 1], meet: 0.6 });

  sticks(
    e,
    [0.07, 0.75, 1.5, 3.54, 4.35, 5.2, 5.95, 6.54, 8.58, 9.4, length - 0.07],
    [5.72, 8.94]
  );
  b.use(TRIM);
  e.block([0, length], [5.62, 5.74], 0.07);
  e.block([0, 0.14], [9.5, EAVE], 0.05, 0, "upright");
  e.block([length - 0.14, length], [9.5, EAVE], 0.05, 0, "upright");
  e.block([0, 0.14], [0.6, 5.62], 0.05, 0, "upright");
  e.block([0, length], [EAVE - 0.2, EAVE], 0.05);
  flare(e, [-0.05, length + 0.05]);
  pairs(e, [0.3, length - 0.3], [8.66, 8.94], 0.34);
  pairs(e, [0.3, length - 0.3], [11.4, 11.66], 0.32);

  // Two old pipes go up between the windows and out through the eaves.
  for (const u of [5.75, 6.05])
    rod(e, [u, 9.5, 0.09], [u, 11.6, 0.09], 0.045, 6);

  for (const u of [5.75, 6.05]) rod(e, [u, 11.9, 0.5], [u, 13, 0.5], 0.04, 6);

  // The way in, under an arch.
  b.use(TRIM);
  e.surround(door, 0.16, 0.08);
  const deep = -1.3;
  b.use(0x8c8c8c);
  e.face(
    [
      [0.25, 1.95, deep],
      [1.75, 1.95, deep],
      [1.75, 5, deep],
      [0.25, 5, deep],
    ],
    [0, 0, 1]
  );

  for (const [u, side] of [
    [0.25, 1],
    [1.75, -1],
  ])
    e.face(
      [
        [u, 1.6, 0],
        [u, 5, 0],
        [u, 5, deep],
        [u, 1.6, deep],
      ],
      [side, 0, 0]
    );

  b.use(DARK);
  e.face(
    [
      [0.25, 5, 0],
      [1.75, 5, 0],
      [1.75, 5, deep],
      [0.25, 5, deep],
    ],
    [0, -1, 0]
  );

  // What's over the arch, which the boards leave square.
  const arch = [0, 1, 2, 3, 4].map((i): Span => {
    const t = i / 4;

    return [0.25 + 1.5 * t, 4.55 + 0.4 * (1 - (2 * t - 1) ** 2)];
  });

  b.use(WALL * 0x010101);

  for (let i = 1; i < arch.length; i++)
    e.face(
      [
        [arch[i - 1][0], arch[i - 1][1], 0.01],
        [arch[i][0], arch[i][1], 0.01],
        [arch[i][0], 4.95, 0.01],
        [arch[i - 1][0], 4.95, 0.01],
      ],
      [0, 0, 1]
    );

  panelled(e, [0.5, 1.5], [2, 4.2], {
    door: 0x545454,
    panel: 0x626262,
    trim: TRIM,
    v: deep,
  });
  b.use(BASE);
  e.block([0.1, 1.9], [0.8, 1.96], 0.35, deep);
  e.block([0.1, 1.9], [0.8, 1.72], 0.68, 0.35);
}

/** The low wing to the street: boards, two slits, and a sun in its gable. */
function porch(b: ModelBuilder, glass: PaneBuilder) {
  const [north, west]: Place[] = [
    [-5.2, -8.21],
    [-7.24, -6.08],
  ];

  const e = new Elevation(b, north, west);
  const { length } = e;
  const middle = length / 2;
  const deep = 4.15;
  const low = 0.4;
  const eave = 5.72;

  const slits: Opening[] = [
    { u: [0.46, 0.86], y: [3.5, 4.86] },
    { u: [1.94, 2.38], y: [3.5, 4.86] },
  ];

  const shape = { middle, top: 6.87, pitch: 0.6, reach: 1.95, out: 0.5 };
  broad(e, [low, eave], [0, length], WALL, { seed: 31, holes: slits });

  for (const hole of slits)
    hung(e, glass, hole, { ...FRAME, sash: 0x808080, meet: 0, wide: 0.14 });

  // Its framing: a rail under the slits, another over, and studs above that.
  b.use(TRIM);
  strip(e, [0, length], [3.22, 3.38], 0.035);
  strip(e, [0, length], [5, 5.12], 0.035);
  e.block([0, length], [5.5, 5.66], 0.06);

  for (const u of [0.42, 0.95, 1.46, 1.9, 2.42])
    strip(e, [u - 0.06, u + 0.06], [5.12, 5.5], 0.035);

  for (const u of [0, length - 0.14])
    e.block([u, u + 0.14], [low, eave], 0.05, 0, "upright");

  // The dark of the gable, well back under its eaves.
  b.use(DARK);
  e.face(
    [
      [0, eave, 0.02],
      [length, eave, 0.02],
      [middle, 6.72, 0.02],
    ],
    [0, 0, 1]
  );

  const ends = [-1, 1].map((side) => [
    e.at([middle + side * shape.reach, 5.7, shape.out]),
    e.at([middle + side * shape.reach, 5.7, -deep]),
    e.at([middle, shape.top, -deep]),
    e.at([middle, shape.top, shape.out]),
  ]);

  for (const corners of ends) roof(b, corners, SHEET);
  barges(e, shape, { wide: 0.26, paint: TRIM, edge: IRON });

  // The sun coming up between a tie and the point, with a post in the middle.
  const v = shape.out - 0.02;
  const tie = 6.22;
  b.use(TRIM);
  e.block(
    [middle - 0.95, middle + 0.95],
    [tie - 0.14, tie],
    v + 0.05,
    v - 0.04
  );
  b.use(0x8a8a8a);
  e.face(
    [
      [middle - 0.75, tie, v - 0.01],
      [middle + 0.75, tie, v - 0.01],
      [middle, 6.68, v - 0.01],
    ],
    [0, 0, 1]
  );
  b.use(DARK);

  for (let i = 1; i < 12; i++) {
    const angle = (Math.PI * i) / 12;
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    const far = Math.min(0.46 / (sin + 0.61 * Math.abs(cos)), 0.7);

    e.face(
      [
        [middle + cos * 0.13, tie + sin * 0.13, v],
        [middle + cos * far - sin * 0.02, tie + sin * far + cos * 0.02, v],
        [middle + cos * far + sin * 0.02, tie + sin * far - cos * 0.02, v],
      ],
      [0, 0, 1]
    );
  }

  b.use(TRIM);
  e.block([middle - 0.05, middle + 0.05], [tie, 6.8], v + 0.06, v - 0.02);

  // Its sides, back to the house.
  const [left, right] = [e.place(0, -deep), e.place(length, -deep)];
  broad(new Elevation(b, left, north), [low, eave], [0, deep], WALL, {
    seed: 37,
  });
  broad(new Elevation(b, west, right), [low, eave], [0, deep], WALL, {
    seed: 41,
  });
  gate(b, new Elevation(b, west, right), deep);
}

/** The side door in the corner, behind a board cut in points. */
function gate(b: ModelBuilder, side: Elevation, deep: number) {
  // Out from the porch's side: a lean-to roof on a post, with an open front.
  const from = 2.2;
  const out = 1.42;

  roof(
    b,
    [
      side.at([from - 0.15, 5.62, 0]),
      side.at([deep, 5.62, 0]),
      side.at([deep, 4.98, out + 0.2]),
      side.at([from - 0.15, 4.98, out + 0.2]),
    ],
    SHEET
  );

  const front = new Elevation(b, side.place(from, 0), side.place(from, out));
  b.use(TRIM);
  front.face(
    [
      [0, 4.45, 0],
      [out, 4.3, 0],
      [out, 4.96, 0],
      [0, 5.52, 0],
    ],
    [0, 0, 1]
  );

  const points = 9;

  for (let i = 0; i < points; i++) {
    const [p, q] = [i, i + 1].map((k) => (out * k) / points);
    front.face(
      [
        [p, 4.46 - p * 0.11, 0],
        [q, 4.46 - q * 0.11, 0],
        [(p + q) / 2, 4.36 - q * 0.11, 0],
      ],
      [0, 0, 1]
    );
  }

  front.block([out - 0.14, out], [0.4, 4.9], 0.05, -0.1);
  front.block([0, out], [4.94, 5.02], 0.06, -0.02);
  b.use(DARK);
  strip(front, [0, out - 0.14], [1, 4.5], -1.2);
  lapped(
    new Elevation(b, side.place(from, out), side.place(deep, out)),
    [0.2, 4.95],
    [0, deep - from],
    WALL
  );
}

/** The end wall of the street's block, or what's over the range behind. */
function ends(b: ModelBuilder, glass: PaneBuilder) {
  const north = new Elevation(b, E, N);
  const south = new Elevation(b, W, S);
  const back = new Elevation(b, S, E);

  const tall: Opening = { u: [0.55, 1.2], y: [7.15, 8.6] };
  const low: Opening = { u: [0.02, 0.62], y: [3.6, 5.3] };
  lapped(north, [9.45, EAVE], [0, north.length], WALL);
  lapped(north, [0.6, 9.2], [0, north.length], WALL, {
    holes: [tall, low],
  });
  lapped(south, [9.45, EAVE], [0, south.length], WALL);

  const slim: Opening[] = [
    { u: [1.1, 1.75], y: [6.9, 8.5] },
    { u: [3.1, 3.75], y: [6.9, 8.5] },
  ];

  lapped(south, [0, 9.2], [0, south.length], WALL, { holes: slim });

  for (const hole of slim)
    hung(south, glass, hole, { ...FRAME, across: [2, 1] });

  lapped(back, [REAR_EAVE, EAVE], [0, back.length], WALL);

  hung(north, glass, tall, { ...FRAME, across: [2, 1] });
  hung(north, glass, low, { ...FRAME, across: [2, 1] });

  const vent: Opening = { u: [2.6, 3.1], y: [8.1, 8.8] };
  hung(north, glass, vent, { ...FRAME, meet: 0, wide: 0.08 });

  for (const e of [north, south]) {
    b.use(TRIM);

    for (const u of [0, e.length - 0.14])
      e.block([u, u + 0.14], [9.5, EAVE], 0.05, 0, "upright");

    e.block(
      [e === north ? e.length - 0.14 : 0, e === north ? e.length : 0.14],
      [0.4, 8.94],
      0.05,
      0,
      "upright"
    );
    e.block([0, e.length], [EAVE - 0.2, EAVE], 0.05);
    flare(e, [0, e.length + 0.05]);
    pairs(e, [0.3, e.length - 0.3], [11.4, 11.66], 0.32);
  }

  // Its roof, hipped at both ends.
  const [w, n, x, s]: Vec[] = [
    [-4.98, 11.86, -2.96],
    [2.46, 11.86, -10.58],
    [6.81, 11.86, -6.34],
    [-0.63, 11.86, 1.28],
  ];

  const [p, q]: Vec[] = [
    [-0.62, 13.8, -3.06],
    [2.47, 13.8, -6.23],
  ];

  roof(b, [w, n, q, p], SHEET);
  roof(b, [x, s, p, q], SHEET);
  roof(b, [n, x, q], SHEET);
  roof(b, [s, w, p], SHEET);
  b.use(RIB);
  b.sides = 6;

  for (const [from, to] of [
    [p, q],
    [w, p],
    [s, p],
    [n, q],
    [x, q],
  ])
    b.cylinder(from, to, 0.07);

  b.sides = 8;
  b.use(TRIM);

  for (const [from, to] of [
    [w, n],
    [n, x],
    [x, s],
    [s, w],
  ]) {
    const e = new Elevation(b, [to[0], to[2]], [from[0], from[2]]);
    e.block([0, e.length], [11.68, 11.88], 0.03, -0.08);
  }
}

/** The older range behind: two long sides under one gable. */
function range(b: ModelBuilder, glass: PaneBuilder) {
  const north = new Elevation(b, FAR_N, E);
  const south = new Elevation(b, S, FAR_S);

  const sashes: Opening[] = [
    { u: [0.95, 1.8], y: [3.3, 5.35] },
    { u: [4.68, 5.4], y: [3.5, 5.35] },
  ];

  const small: Opening[] = [
    { u: [6.75, 7.5], y: [4.55, 5.45] },
    { u: [8.85, 9.25], y: [3.8, 4.35] },
  ];

  const long: Opening = { u: [6.9, 10.1], y: [7.72, 8.5] };
  lapped(north, [-2, REAR_EAVE], [0, north.length], WALL, {
    holes: [...sashes, ...small, long],
  });

  for (const hole of sashes)
    hung(north, glass, hole, { ...FRAME, across: [2, 1] });

  for (const hole of small) hung(north, glass, hole, { ...FRAME, meet: 0 });

  hung(north, glass, long, { ...FRAME, meet: 0, across: [1, 5], sill: 0.2 });
  b.use(TRIM);
  north.block([0, 0.14], [-2, REAR_EAVE], 0.05, 0, "upright");

  const lone: Opening = { u: [8.7, 9.4], y: [3.2, 4.8] };
  lapped(south, [-4, REAR_EAVE], [0, south.length], WALL, {
    holes: [lone],
  });
  hung(south, glass, lone, { ...FRAME, across: [2, 1] });
  b.use(TRIM);
  south.block(
    [south.length - 0.14, south.length],
    [-4, REAR_EAVE],
    0.05,
    0,
    "upright"
  );

  const ridge: [Vec, Vec] = [
    [2.7, 11.15, -2.5],
    [10.86, 11.15, 4.98],
  ];

  roof(b, [[14.43, 9.1, 1.19], [6.35, 9.1, -6.45], ridge[0], ridge[1]], SHEET);
  roof(b, [[7.28, 9.1, 8.64], [-0.85, 9.1, 0.85], ridge[0], ridge[1]], SHEET);
  b.use(RIB);
  b.sides = 6;
  b.cylinder(...ridge, 0.07);
  b.sides = 8;
}

/** The side to the garden: two balconies over the ballroom, under a gable. */
function garden(b: ModelBuilder, glass: PaneBuilder) {
  const e = new Elevation(b, FAR_S, FAR_N);
  const { length } = e;
  const middle = length / 2;

  const tall: Opening[] = [
    { u: [1.05, 2.5], y: [6.8, 8.55] },
    { u: [7.4, 8.85], y: [6.8, 8.55] },
  ];

  const bay: Opening = { u: [3.3, 6.6], y: [5.5, 8.6] };

  const under: Opening[] = [
    { u: [0.45, 1.75], y: [3.4, 5.1] },
    { u: [8, 9.3], y: [3.4, 5.1] },
  ];

  lapped(e, [-5, REAR_EAVE], [0, length], WALL, {
    holes: [...tall, bay, ...under],
  });

  for (const hole of tall)
    hung(e, glass, hole, { ...FRAME, across: [3, 1], rows: [2, 1], meet: 0.6 });

  for (const hole of under)
    hung(e, glass, hole, { ...FRAME, across: [3, 3], meet: 0.72 });

  // The middle's open, with doors at the back of it.
  const deep = -1.1;
  const [l, r] = bay.u;
  b.use(0x8c8c8c);

  for (const [u, side] of [
    [l, 1],
    [r, -1],
  ])
    e.face(
      [
        [u, 5.4, 0],
        [u, 8.6, 0],
        [u, 8.6, deep],
        [u, 5.4, deep],
      ],
      [side, 0, 0]
    );

  strip(e, [l, r], [5.4, 8.6], deep);
  e.face(
    [
      [l, 8.6, 0],
      [r, 8.6, 0],
      [r, 8.6, deep],
      [l, 8.6, deep],
    ],
    [0, -1, 0]
  );

  for (const u of [
    [l + 0.35, l + 1.05],
    [l + 1.2, r - 1.2],
    [r - 1.05, r - 0.35],
  ] satisfies Span[])
    hung(
      e,
      glass,
      { u, y: [5.75, 8.1] },
      { ...FRAME, meet: 0.75, across: [2, 2], v: deep, sill: 0 }
    );

  b.use(TRIM);
  e.surround(bay, 0.14, 0.06);
  e.block([0, 0.14], [-5, REAR_EAVE], 0.05, 0, "upright");
  e.block([length - 0.14, length], [-5, REAR_EAVE], 0.05, 0, "upright");

  // The floor steps out further in the middle, and so does the rail.
  const wings = 0.8;
  const front = 1.16;
  const [p, q] = [2.75, 7.15];
  b.use(0x8c8c8c);
  e.block([0, length], [5.36, 5.5], wings, deep);
  e.block([p, q], [5.12, 5.5], front, 0);
  b.use(TRIM);
  e.block([p, q], [5.08, 5.46], front + 0.03, front);

  const rails: [Elevation, Span][] = [
    [new Elevation(b, e.place(0, wings), e.place(p, wings)), [0, p]],
    [
      new Elevation(b, e.place(p, wings), e.place(p, front)),
      [0, front - wings],
    ],
    [new Elevation(b, e.place(p, front), e.place(q, front)), [0, q - p]],
    [
      new Elevation(b, e.place(q, front), e.place(q, wings)),
      [0, front - wings],
    ],
    [
      new Elevation(b, e.place(q, wings), e.place(length, wings)),
      [0, length - q],
    ],
    [new Elevation(b, e.place(0, 0), e.place(0, wings)), [0, wings]],
    [new Elevation(b, e.place(length, wings), e.place(length, 0)), [0, wings]],
  ];

  for (const [rail, span] of rails) {
    b.use(TRIM);
    rail.block(span, [6.34, 6.43], 0.05, -0.05);
    rail.block(span, [5.52, 5.62], 0.03, -0.03);
    b.use(0xbababa);

    if (span[1] > 0.5) balusters(rail, span, [5.62, 6.34], 0, 0.2, 0.06);

    b.use(TRIM);
    prop(rail, [0.02, 0], [5.36, 6.52], 0.07);
  }

  // The gable stands out over it, boarded, with two small lights.
  const shape = { middle, top: 11.12, pitch: 0.4, reach: 5.17, out: 0.36 };
  broad(
    e,
    [REAR_EAVE, 10.95],
    (y) => {
      const half = Math.max((11.05 - y) / shape.pitch, 0.02);

      return [Math.max(middle - half, 0), Math.min(middle + half, length)];
    },
    WALL,
    { seed: 89, v: 0.2 }
  );
  b.use(TRIM);
  e.moulding(
    [-0.1, length + 0.1],
    [
      [0, 8.86],
      [0.24, 8.9],
      [0.24, 9.06],
      [0, 9.1],
    ]
  );

  for (const u of [middle - 0.55, middle + 0.05] satisfies number[])
    hung(
      e,
      glass,
      { u: [u, u + 0.5], y: [9.55, 10.2] },
      { ...FRAME, meet: 0, v: 0.22, wide: 0.08 }
    );

  verge(
    e,
    [
      [middle - shape.reach, 9.06],
      [middle, 11.12],
      [middle + shape.reach, 9.06],
    ],
    0.24,
    0.4,
    0.2
  );
}

/** A round window with a wide rim, as a ship has. */
function porthole(e: Elevation, u: number, y: number) {
  const { b } = e;
  b.use(TRIM);
  e.disc(u, y, 0.42, 0.07, { sides: 12, back: 0 });
  b.use(0x383838, 0x565656);
  e.disc(u, y, 0.3, 0.075, { sides: 12 });
}

/** The ballroom, down the bank, with a low lean-to across the end of it. */
function ballroom(b: ModelBuilder) {
  const south = new Elevation(b, [9.12, 7.55], [13.82, 12.18]);
  const end = new Elevation(b, [13.82, 12.18], [18.94, 7.05]);
  const north = new Elevation(b, [18.94, 7.05], [14.5, 2.6]);
  const middle = 3.45;
  const under = 0x9c;
  lapped(south, [-6.5, 3.55], [0, south.length], under);
  lapped(north, [-5, 3.4], [0, north.length], under);
  lapped(end, [-7, 3.4], [0, end.length], under);
  broad(
    end,
    [3.4, 4.9],
    (y) => {
      const half = Math.max((5 - y) / 0.46, 0.02);

      return [Math.max(middle - half, 0), Math.min(middle + half, end.length)];
    },
    under,
    { seed: 107 }
  );

  const cover = { paint: GREY_IRON, line: 0x606060, ribs: 0.3, under: SOFFIT };

  const ridge: [Vec, Vec] = [
    [16.45, 5.06, 10.3],
    [11.5, 5.06, 5.4],
  ];

  roof(
    b,
    [[13.84, 3.55, 12.83], [8.81, 3.55, 7.88], ridge[1], ridge[0]],
    cover
  );
  roof(b, [[19.56, 3.28, 7.02], [14.6, 3.28, 2.05], ridge[1], ridge[0]], cover);
  verge(
    end,
    [
      [-0.5, 3.5],
      [middle, 5.05],
      [end.length + 0.45, 3.24],
    ],
    0.2,
    0.42,
    0.36
  );

  // Two skylights in its south-west slope.
  for (const t of [0.35, 0.68]) {
    const at = (along: number, up: number): Vec => {
      const [foot, top] = [
        [13.84 + (8.81 - 13.84) * along, 3.55, 12.83 + (7.88 - 12.83) * along],
        [16.45 + (11.5 - 16.45) * along, 5.06, 10.3 + (5.4 - 10.3) * along],
      ];

      return [
        foot[0] + (top[0] - foot[0]) * up,
        foot[1] + (top[1] - foot[1]) * up + 0.07,
        foot[2] + (top[2] - foot[2]) * up,
      ];
    };

    const down: Vec = [13, -5, 9];
    b.use(TRIM);
    b.quad(
      down,
      at(t - 0.08, 0.35),
      at(t + 0.08, 0.35),
      at(t + 0.08, 0.72),
      at(t - 0.08, 0.72)
    );
    b.use(0x3c3c3c, 0x343434);

    const lift = ([x, y, z]: Vec): Vec => [x, y + 0.02, z];
    b.quad(
      down,
      lift(at(t - 0.062, 0.4)),
      lift(at(t + 0.062, 0.4)),
      lift(at(t + 0.062, 0.67)),
      lift(at(t - 0.062, 0.67))
    );
  }

  for (const u of [1.8, 3.4, 5]) {
    porthole(south, u, 1.7);
    porthole(north, u - 0.3, 1.7);
  }

  const lean = new Elevation(b, [15.8, 13.07], [20.2, 8.67]);
  lapped(lean, [-8, 1.75], [0, lean.length], under);

  for (const [p, q] of [
    [
      [14.3, 11.6],
      [15.8, 13.07],
    ],
    [
      [20.2, 8.67],
      [18.7, 7.2],
    ],
  ] satisfies [Place, Place][]) {
    const e = new Elevation(b, p, q);
    lapped(e, [-8, 1.8], [0, e.length], under);
  }

  roof(
    b,
    [
      [16.12, 1.7, 13.39],
      [20.5, 1.7, 8.98],
      [18.74, 2.14, 7.21],
      [14.37, 2.14, 11.64],
    ],
    cover
  );

  // Its chimney.
  b.use(0x6c6c6c);
  prop(lean, [2.25, -0.4], [1.6, 4.55], 0.3);
  lean.block([1.9, 2.6], [4.55, 4.7], -0.05, -0.75);
}

/** What was a verandah to the south-west, glazed all along. */
function sunroom(b: ModelBuilder, glass: PaneBuilder) {
  const line: Place[] = [
    [0.37, 1.66],
    [-2.16, 4.29],
    [1.31, 7.63],
    [3.84, 4.99],
  ];

  for (const [i, p] of line.slice(0, -1).entries()) {
    const q = line[i + 1];
    const e = new Elevation(b, p, q);
    const n = Math.round(e.length / 1.2);

    const holes = Array.from({ length: n }, (_, k): Opening => {
      const step = (e.length - 0.3) / n;

      return {
        u: [0.15 + step * k + 0.1, 0.15 + step * (k + 1) - 0.1],
        y: [3.1, 4.95],
      };
    });

    lapped(e, [-4, 5.3], [0, e.length], WALL, { holes });

    for (const hole of holes)
      hung(e, glass, hole, { ...FRAME, across: [3, 1], meet: 0.7, wide: 0.08 });

    b.use(TRIM);
    e.block([0, e.length], [5.14, 5.3], 0.06);
    e.block([0, 0.12], [-4, 5.2], 0.05, 0, "upright");
    e.block([e.length - 0.12, e.length], [-4, 5.2], 0.05, 0, "upright");
  }

  const [a, c, d, f]: Vec[] = [
    [0.1, 5.46, 1.42],
    [-2.51, 5.46, 4.3],
    [1.31, 5.46, 7.98],
    [4.1, 5.46, 5.26],
  ];

  const [p, q]: Vec[] = [
    [1.08, 6.24, 4.43],
    [2.12, 6.24, 3.34],
  ];

  roof(b, [a, c, p, q], SHEET);
  roof(b, [c, d, p], SHEET);
  roof(b, [d, f, q, p], SHEET);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  street(b, glass);
  porch(b, glass);
  ends(b, glass);
  range(b, glass);
  garden(b, glass);
  sunroom(b, glass);
  ballroom(b);

  return { solid: b.build(), glass: glass.build() };
}

export const theMoorings: Civic = {
  id: "the-moorings",
  name: "The Moorings",
  osm: 819704942,
  site: [1748349.7, 5428900, 49],
  instead: "building",
  create,
};
