import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, type Opening, type Span } from "./elevation";
import { widthOf } from "./letters";
import type { Civic } from "./types";

// Wellington East Girls' College, over the Basin Reserve on the side of Mount
// Victoria. The front is the school of 1924, held up while everything behind
// it was built again (WSP, finished in 2020): cream plaster with ribbed piers,
// and four great Ionic columns over the way in. Behind and over it is new,
// in dark metal, with brick on the east end and tiles on the courtyard's side.
//
// The council's 2022 model has the walls, the cornice as a flat slab and the
// blocks on the parapet. The bays, bands, piers and windows were measured off
// the council's aerial photos (2022), whose windows are the city's own. The
// columns, balustrades, door and steps are off the Institute of Architects'
// photos of the finished school, two of them after dark, and the west half off
// Tom Ackroyd's on Wikimedia Commons (2020). Where the steps go is off the
// aerial photo of 2025.
//
// Guessed: how far things stand out. The wall behind the columns is set back
// in life, but the council's is flat, so what's either side comes forward
// instead. The lower flight of steps was only seen from the hill above.

const PLASTER = 0x9c9c9c;
const TRIM = 0xaeaeae;
const PIER = 0x929292;
const JOINT = 0x6e6e6e;
const BRICK = 0x5a5a5a;
const TILE = 0x666666;
const METAL = 0x484848;
const LETTER = 0x505050;
const CONCRETE = 0x8a8a8a;
const RAIL = 0x909090;
const DOOR = 0xb4b4b4;
const LAMP_OFF = 0x808080;

/** Lit from below at night: a wall by its foot, and further up. */
const NEAR = 0x484848;
const FAR = 0x242424;

const DOWN = -5.6;

/** Up the front: the string course, the piers' heads and the cornice. */
const COURSE = 0;
const HEAD = 8.1;
const CORNICE = 9.62;
const TOP = 9.92;

const around = (u: number, half: number): Span => [u - half, u + half];

/** A flat patch on a wall. */
const patch = (side: Elevation, [l, r]: Span, [low, high]: Span, v: number) =>
  side.face(
    [
      [l, low, v],
      [r, low, v],
      [r, high, v],
      [l, high, v],
    ],
    [0, 0, 1]
  );

/** A flat pier, lit from its foot at night: `ribbed` ones are cut by joints. */
function pier(side: Elevation, span: Span, out: number, ribbed = false) {
  const { b } = side;

  for (const [low, high, glow] of [
    [COURSE, 1.4, NEAR],
    [1.4, 2.8, 0x3e3e3e],
    [2.8, 4.4, 0x343434],
    [4.4, 6.2, 0x2b2b2b],
    [6.2, HEAD, FAR],
  ] as const) {
    b.use(PIER, glow);
    side.block(span, [low, high], out, 0, "upright");
  }

  if (!ribbed) return;
  b.use(JOINT);

  for (let y = COURSE + 0.36; y < HEAD - 0.1; y += 0.36)
    patch(side, span, [y - 0.025, y + 0.025], out + 0.006);
}

/** The bands from the piers' heads up to the council's cornice. */
function entablature(side: Elevation, span: Span, out = 0) {
  const { b } = side;

  b.use(TRIM, 0x2a2a2a);
  side.moulding(span, [
    [0, HEAD],
    [out + 0.22, HEAD],
    [out + 0.22, HEAD + 0.32],
    [out + 0.32, HEAD + 0.4],
    [out + 0.32, HEAD + 0.5],
    [out + 0.2, HEAD + 0.52],
    [out + 0.2, CORNICE - 0.55],
    [out + 0.42, CORNICE - 0.42],
    [out + 0.5, CORNICE - 0.26],
    [out + 0.95, CORNICE - 0.12],
    [out + 1.12, CORNICE],
    [out + 1.16, TOP + 0.03],
    [-0.2, TOP + 0.05],
  ]);
}

/** The line between the plaster floors and the basement. */
function course(side: Elevation, span: Span, out = 0) {
  side.b.use(TRIM);
  side.moulding(span, [
    [0, COURSE - 0.45],
    [out + 0.14, COURSE - 0.42],
    [out + 0.26, COURSE - 0.2],
    [out + 0.26, COURSE - 0.06],
    [0, COURSE],
  ]);
}

/** The sills and panels of a group of windows on two floors. */
function group(side: Elevation, [l, r]: Span) {
  const { b } = side;

  b.use(TRIM);

  for (const [low, high] of [
    [5.12, 5.5],
    [0.62, 1.12],
  ]) {
    side.block([l - 0.1, r + 0.1], [high - 0.14, high], 0.24);
    side.block([l - 0.04, r + 0.04], [low, high - 0.14], 0.12);
  }

  side.block([l - 0.04, r + 0.04], [4.02, 4.18], 0.1);
  b.use(JOINT);
  patch(side, [l - 0.04, r + 0.04], [COURSE + 0.5, COURSE + 0.54], 0.03);
}

/** Stones round a basement window, and its sill. */
function cellar(side: Elevation, u: number, high = -0.7) {
  side.b.use(TRIM);
  side.block(around(u, 0.6), [high - 1.62, high - 1.38], 0.12);
}

/** The attic blocks' own mouldings, over the council's plain ones. */
function crown(side: Elevation, [l, r]: Span, v: number) {
  side.b.use(TRIM);

  for (const [low, high, out] of [
    [10.62, 10.86, 0.1],
    [10.86, 11.02, 0.18],
    [11.62, 11.76, 0.12],
    [12.56, 12.64, 0.04],
  ])
    side.block([l - out, r + out], [low, high], v + out, v - 0.4);
}

/** A turned post. */
function baluster(side: Elevation, u: number, [low, high]: Span, v: number) {
  const ring = (y: number, radius: number) =>
    Array.from({ length: 4 }, (_, i): Vec => {
      const angle = (i * Math.PI) / 2;

      return side.at([
        u + Math.cos(angle) * radius,
        low + (high - low) * y,
        v + Math.sin(angle) * radius,
      ]);
    });

  side.b.loft(
    [ring(0, 0.07), ring(0.32, 0.11), ring(0.75, 0.05), ring(1, 0.08)],
    { caps: false }
  );
}

/** A run of them under a rail. */
function balustrade(side: Elevation, [l, r]: Span, foot: number, v: number) {
  const { b } = side;

  b.use(TRIM);
  side.block([l, r], [foot, foot + 0.14], v + 0.14, v - 0.14);
  side.block([l, r], [foot + 0.76, foot + 0.92], v + 0.16, v - 0.16);
  const count = Math.max(2, Math.round((r - l) / 0.32));

  for (let i = 0; i < count; i++)
    baluster(
      side,
      l + ((r - l) * (i + 0.5)) / count,
      [foot + 0.14, foot + 0.76],
      v
    );
}

/** One of the four great columns, with its scrolls. */
function column(side: Elevation, u: number, v: number) {
  const { b } = side;

  const ring = (y: number, radius: number) =>
    Array.from({ length: 12 }, (_, i): Vec => {
      const angle = ((i + 0.5) * Math.PI) / 6;

      return side.at([
        u + Math.cos(angle) * radius,
        y,
        v + Math.sin(angle) * radius,
      ]);
    });

  b.use(TRIM, FAR);
  side.block(around(u, 0.55), [0.95, 1.2], v + 0.55, 0);
  b.loft([ring(1.2, 0.53), ring(1.4, 0.53), ring(1.46, 0.45)], {
    caps: false,
  });
  b.use(TRIM, 0x343434);
  b.loft([ring(1.46, 0.43), ring(4, 0.42)], { caps: false });
  b.use(TRIM, 0x2a2a2a);
  b.loft([ring(4, 0.42), ring(7.45, 0.36), ring(7.6, 0.42)], {
    caps: false,
  });
  // The scrolls are rolls that run back from the front.
  side.block(around(u, 0.4), [7.6, 7.85], v + 0.42, v - 0.4);
  side.block(around(u, 0.54), [7.85, HEAD], v + 0.48, 0);

  for (const way of [-1, 1])
    side.disc(u + way * 0.42, 7.64, 0.2, v + 0.46, { sides: 7, back: v - 0.4 });
}

/** The middle: ribbed pylons with the columns between them, and the way in. */
function centre(side: Elevation) {
  const { b, length } = side;
  const columns = [4.5, 7.6, 10.68, 13.78];
  const [out, forward] = [0.6, 0.5];

  for (const [from, to] of [
    [0, 3.95],
    [length - 3.95, length],
  ]) {
    pier(side, [from, from + 1.55], out, true);
    pier(side, [to - 1.55, to], out, true);
    b.use(PLASTER);
    side.block([from + 1.55, to - 1.55], [COURSE, 0.8], out - 0.1);
    b.use(TRIM);

    for (const [low, high] of [
      [0.8, 1.1],
      [4.05, 4.25],
      [5.2, 5.6],
      [7.95, HEAD],
    ])
      side.block([from + 1.5, to - 1.5], [low, high], out - 0.04);

    entablature(side, [from - 0.05, to + 0.05], out - 0.1);
    course(side, [from - 0.05, to + 0.05], out);
    b.use(PLASTER);
    side.skin([from, to], [DOWN, COURSE - 0.45], 0.06, [
      { u: around(from < 1 ? 2.05 : 16.25, 0.48), y: [-2.35, -0.82] },
    ]);
  }

  entablature(side, [3.95, length - 3.95], 0.32);

  for (const u of columns) column(side, u, forward);

  // Panels between the floors, and the ledges over and under them.
  for (const u of [6.15, 9.14, 12.24]) {
    b.use(TRIM, 0x101010);
    side.block(around(u, 1.08), [5.95, 6.25], 0.2);
    side.block(around(u, 1.02), [4.5, 4.7], 0.16);
    b.use(PLASTER);
    side.block(around(u, 0.94), [4.8, 5.85], 0.06);
  }

  // Balustrades between the columns, the middle one out over the door.
  course(side, [3.95, length - 3.95], 0.5);

  for (const span of [
    [5, 7],
    [11.25, 13.25],
  ] as const) {
    b.use(PLASTER);
    side.block(span, [COURSE, 0.28], forward + 0.16);
    balustrade(side, span, 0.24, forward);
  }

  const hood = 1.45;
  b.use(TRIM);

  side.moulding(
    [6.85, 11.43],
    [
      [0, -0.12],
      [hood + 0.1, -0.12],
      [hood + 0.3, 0.08],
      [hood + 0.3, 0.22],
      [0, 0.28],
    ]
  );
  balustrade(side, [8.05, 10.25], 0.24, hood);

  for (const u of [7.6, 10.68]) {
    // A block at each end of it, with a shell on top.
    b.use(TRIM);
    side.block(around(u, 0.42), [0.24, 1.18], hood + 0.24, 0.9);
    side.block(around(u, 0.5), [1.18, 1.32], hood + 0.3, 0.84);
    side.shape(
      [
        [u - 0.34, 1.32],
        [u + 0.34, 1.32],
        [u + 0.38, 1.6],
        [u + 0.2, 1.86],
        [u, 1.96],
        [u - 0.2, 1.86],
        [u - 0.38, 1.6],
      ],
      hood + 0.1,
      hood - 0.12
    );

    // And a pair of brackets under it.
    for (const x of [u - 0.32, u + 0.32])
      side.moulding(around(x, 0.17), [
        [0, -1.75],
        [0.3, -1.75],
        [0.42, -1.35],
        [0.78, -0.75],
        [1.25, -0.42],
        [1.3, -0.12],
        [0, -0.12],
      ]);
  }

  b.use(TRIM);

  for (const u of [7.75, 10.45])
    side.block(around(u, 0.3), [DOWN, -1.75], 0.24, 0);

  b.use(DOOR);
  side.block([8.2, 10], [-4.15, -1.75], 0.08);
  b.use(JOINT);
  patch(side, [9.085, 9.115], [-4.1, -1.8], 0.09);

  for (const [low, high] of [
    [-3.9, -3.1],
    [-2.95, -1.95],
  ])
    for (const u of [8.65, 9.55])
      patch(side, around(u, 0.27), [low, high], 0.086);

  b.use(CONCRETE);
  side.block([7, 11.2], [DOWN, -4.15], 1.9);

  b.use(LETTER);
  const words = "WELLINGTON EAST GIRLS' COLLEGE";
  side.letters(words, [length / 2, HEAD + 0.6, 0.54], 6.6 / widthOf(words), {
    flat: true,
    weight: 0.15,
  });

  // Over the cornice, three open panels between the blocks.
  const back = 0.02;
  b.use(TRIM);
  side.block([4, length - 4], [11.14, 11.34], back + 0.24, back - 0.1);
  side.block([4, length - 4], [TOP, 10.35], back + 0.2, back - 0.1);

  for (const u of [6.15, 9.14, 12.24]) {
    b.use(METAL);
    patch(side, around(u, 1.05), [10.35, 11.14], back + 0.1);
    b.use(TRIM);

    for (let k = 0; k < 7; k++)
      baluster(side, u - 0.9 + k * 0.3, [10.35, 11.14], back + 0.16);
  }

  crown(side, [0.3, 3.95], 0.04);
  crown(side, [length - 3.95, length - 0.3], 0.04);

  // Basement windows' sills.
  for (const u of [2.05, 6.05, 12.25, 16.25]) cellar(side, u, -0.8);
}

/** A skin of something else on a wall, with holes where its windows are. */
const clad = (
  side: Elevation,
  hex: number,
  span: Span,
  rise: Span,
  holes: Opening[],
  v = 0.04
) => {
  side.b.use(hex);
  side.skin(span, rise, v, holes, 0);
};

/** Wide steps down the bank from the drive, between walls with lamps in. */
function flight(
  b: ModelBuilder,
  out: Elevation,
  [near, far]: Span,
  [top, foot]: Span
) {
  const STEPS = Math.round((top - foot) / 0.18);
  const run = (far - near) / STEPS;
  const half = 3;

  const height = (v: number) =>
    top + ((foot - top) * (v - near)) / (far - near);

  for (let i = 0; i < STEPS; i++) {
    const y = top - ((top - foot) * (i + 1)) / STEPS;
    const v = near + run * i;

    b.use(CONCRETE, 0x0c0c0c);
    out.moulding(
      [-half, half],
      [
        [v, y + (top - foot) / STEPS],
        [v, y],
        [v + run, y],
      ],
      false
    );
  }

  for (const side of [-1, 1]) {
    const [inner, outer] = [side * half, side * (half + 0.3)];
    const [l, r] = [Math.min(inner, outer), Math.max(inner, outer)];

    b.use(CONCRETE);
    out.moulding(
      [l, r],
      [
        [near - 0.6, top - 1.5],
        [far + 0.6, foot - 1.5],
        [far + 0.6, foot + 0.95],
        [near - 0.6, top + 0.95],
        [near - 0.6, top - 1.5],
      ]
    );

    for (let v = near + 0.4; v < far; v += 1.1) {
      const y = height(v) + 0.42;
      const u = inner - side * 0.012;

      b.use(LAMP_OFF, 0xffffff);
      out.face(
        [
          [u, y - 0.06, v - 0.13],
          [u, y - 0.06, v + 0.13],
          [u, y + 0.06, v + 0.13],
          [u, y + 0.06, v - 0.13],
        ],
        [-side, 0, 0]
      );
    }
  }

  b.use(RAIL);
  b.sides = 4;
  b.cylinder(
    out.at([0, top + 0.95, near - 0.3]),
    out.at([0, foot + 0.95, far + 0.3]),
    0.04
  );

  for (const v of [near, (near + far) / 2, far])
    b.cylinder(
      out.at([0, height(v), v]),
      out.at([0, height(v) + 0.95, v]),
      0.03
    );

  b.sides = 8;
}

function create() {
  const b = new ModelBuilder();

  const middle = new Elevation(b, [-4.82, -10.96], [-21.93, -17.28]);
  const east = new Elevation(b, [15.9, -1.89], [-5, -9.62]);
  const west = new Elevation(b, [-22.3, -15.83], [-36.65, -21.15]);
  const pavilion = new Elevation(b, [30.72, 0.82], [22.7, -2.15]);
  const recess = new Elevation(b, [21.1, 1.43], [15.6, -0.61]);

  centre(middle);

  // The long runs either side, their windows in threes between piers.
  for (const [side, piers, groups, cellars] of [
    [
      east,
      [
        [0, 2.6],
        [8.45, 9.95],
        [15.85, 17.3],
      ],
      [
        [2.85, 8.3],
        [10.15, 15.75],
        [17.45, 22.2],
      ],
      [3.75, 5.75, 7.8, 11.1, 13.1, 15.1, 18.4, 20.5],
    ],
    [
      west,
      [
        [0, 1],
        [6.85, 8.5],
        [14.3, 15.3],
      ],
      [
        [1.25, 6.75],
        [8.75, 14.25],
      ],
      [],
    ],
  ] as const) {
    for (const span of piers) pier(side, span, 0.2);

    for (const span of groups) group(side, span);

    for (const u of cellars) cellar(side, u);

    entablature(side, [0, side.length]);
    course(side, [0, side.length]);
    // The parapet over the cornice.
    b.use(TRIM);
    side.block([0, side.length], [TOP, 10.42], -0.1, -0.5);
  }

  // Blind panels where the west end has no basement.
  b.use(PIER);

  for (const u of [1.9, 4, 6.05, 9.4, 11.5, 13.6])
    patch(west, around(u, 0.55), [-2.7, -0.85], 0.04);

  // The block at the east end, which has ribbed corners.
  for (const span of [
    [0, 1.9],
    [6.7, pavilion.length],
  ] as const)
    pier(pavilion, span, 0.14, true);

  group(pavilion, [2.3, 6.35]);
  b.use(TRIM);
  // A small pediment over the middle one of the lower windows.
  pavilion.block([3.4, 5.3], [4.02, 4.2], 0.26);
  pavilion.shape(
    [
      [3.3, 4.2],
      [5.4, 4.2],
      [4.35, 4.72],
    ],
    0.26
  );
  entablature(pavilion, [-0.2, pavilion.length + 0.2]);
  course(pavilion, [-0.1, pavilion.length + 0.1]);
  crown(pavilion, [0.25, 8.35], -0.09);

  for (const u of [2.85, 4.4, 5.95]) cellar(pavilion, u, -0.6);

  const end = new Elevation(b, [29.42, 4.4], [30.72, 0.86]);
  pier(end, [end.length - 1.8, end.length], 0.14, true);
  entablature(end, [1.6, end.length + 0.2]);
  course(end, [1.6, end.length + 0.1]);
  crown(end, [1.7, end.length], -0.1);

  const inner = new Elevation(b, [22.7, -2.1], [21.3, 1.4]);
  entablature(inner, [0, inner.length]);
  course(inner, [0, inner.length]);

  // Between it and the front, a door under a hood.
  entablature(recess, [0, recess.length], -0.5);
  b.use(TRIM);
  recess.block([1.7, 4.5], [5.0, 5.9], 0.12);
  recess.block([1.5, 4.7], [-1.35, -1.1], 1.3);
  recess.block([1.7, 4.5], [0.9, 1.6], 0.1);
  b.use(CONCRETE);
  recess.block([1.4, 4.8], [DOWN, -4.5], 2.2);

  // The new top floor: dark metal round its glass.
  const attic = new Elevation(b, [19.63, 0.92], [-35.4, -19.55]);
  b.use(METAL);

  for (const [span, rise] of [
    [
      [0, attic.length],
      [TOP, 10.42],
    ],
    [
      [0, attic.length],
      [12, 12.24],
    ],
    [
      [0, 0.8],
      [10.42, 12],
    ],
    [
      [22, 40.4],
      [10.42, 12],
    ],
    [
      [54.2, attic.length],
      [10.42, 12],
    ],
  ] as const)
    attic.block(span, rise, 0.06);

  // The east end is brick between white bands.
  const brick = new Elevation(b, [23.19, 20.04], [29.08, 4.09]);
  const long = 18.9;

  const pairs: Span[] = [
    [4.75, 5.55],
    [6.55, 7.25],
    [8.25, 9.05],
    [10.75, 12.15],
    [12.85, 14.15],
    [14.85, 16.15],
    [16.75, 18.15],
  ];

  clad(
    brick,
    BRICK,
    [3, long],
    [DOWN + 1, 9.9],
    [
      ...pairs.flatMap((u): Opening[] => [
        { u, y: [4.9, 7.1] },
        { u, y: [0.6, 3.1] },
      ]),
      { u: [13.95, 14.95], y: [-3.9, -1.4] },
    ]
  );
  clad(
    brick,
    METAL,
    [0, 17],
    [9.9, 12.2],
    [
      { u: [3.05, 4.75], y: [11.3, 11.9] },
      { u: [5.65, 8.25], y: [11.3, 11.9] },
      { u: [9.25, 11.85], y: [11.3, 11.9] },
      { u: [12.85, 14.55], y: [11.3, 11.9] },
    ]
  );
  b.use(TRIM, 0x080808);

  for (const [rise, v] of [
    [[4.4, 4.85], 0.14],
    [[3.12, 3.5], 0.1],
    [[0.1, 0.56], 0.14],
    [[7.15, 7.5], 0.1],
  ] as const)
    for (const span of [
      [4.6, 9.5],
      [10.5, 18.5],
    ] as const)
      brick.block(span, rise, v);

  brick.block([9.9, 10.55], [DOWN + 1, 7.9], 0.18);
  brick.block([4, 4.6], [DOWN + 1, 7.9], 0.18);
  brick.moulding(
    [3, long + 0.1],
    [
      [0, 7.9],
      [0.25, 7.9],
      [0.25, 8.8],
      [0.75, 9.4],
      [0.75, 9.85],
      [0, 9.95],
    ]
  );

  // The courtyard's side is tiled, under metal, and has a pier to each bay.
  const court = new Elevation(b, [-16.33, 6.36], [12.6, 17.42]);
  const bays = [4.05, 11.15, 18.2, 25.4];

  clad(
    court,
    TILE,
    [0.1, court.length],
    [-0.35, 10.95],
    bays.flatMap((l): Opening[] => [
      { u: [l - 0.05, l + 3.7], y: [6.3, 9.2] },
      { u: [l - 0.05, l + 3.7], y: [0, 5.3] },
    ])
  );
  clad(
    court,
    METAL,
    [0.1, court.length],
    [10.95, 12.2],
    bays.map((l) => ({ u: [l, l + 3.8], y: [11.5, 12.15] }))
  );

  for (const l of bays) {
    b.use(METAL);
    court.block([l - 0.05, l + 3.7], [5.3, 6.3], 0.07);
    court.block([l + 3.7, l + 4.7], [9.1, 9.5], 1.05);
    b.use(TILE);
    court.block([l + 4.2, l + 4.7], [-0.5, 9.1], 1.05);
  }

  const over = new Elevation(b, [-35.65, -19.6], [-41.4, -4.6]);
  b.use(METAL);
  over.block([0, over.length], [TOP, 12.24], 0.06);

  // The west end's plain gable has the school's shield and name on it.
  const gable = new Elevation(b, [-36.92, -21.13], [-42.6, -5.2]);
  entablature(gable, [0, 1.1]);

  // Its bands, square on the corner between that and the front.
  b.use(TRIM, 0x2a2a2a);

  for (const [low, high, out] of [
    [HEAD, HEAD + 0.32, 0.22],
    [HEAD + 0.32, HEAD + 0.5, 0.32],
    [HEAD + 0.5, CORNICE - 0.5, 0.2],
    [CORNICE - 0.5, CORNICE - 0.16, 0.5],
    [CORNICE - 0.16, TOP + 0.03, 1.14],
  ])
    west.block(
      [west.length - 0.1, west.length + 0.25 + out],
      [low, high],
      out,
      -0.1
    );

  b.use(METAL);
  gable.shape(
    [
      [4.95, 11.5],
      [6.1, 11.5],
      [6.1, 10.75],
      [5.85, 10.35],
      [5.52, 10.1],
      [5.2, 10.35],
      [4.95, 10.75],
    ]
      .toReversed()
      .map(([u, y]): Span => [u, y]),
    0.1
  );
  b.use(LETTER);
  const name = "WELLINGTON EAST GIRLS' COLLEGE";
  gable.letters(name, [5.4, 9.2, 0.05], 6 / widthOf(name), {
    flat: true,
    weight: 0.18,
  });

  // The great steps, straight out from the door and down to the road.
  const out = new Elevation(b, middle.place(9.14, 0), middle.place(10, 0));
  flight(b, out, [6.2, 20], [-4.05, -9.6]);
  flight(b, out, [29, 42], [-9.95, -14.9]);

  return { solid: b.build() };
}

export const wellingtonEastGirls: Civic = {
  id: "wellingtonEastGirls",
  name: "Wellington East Girls’ College",
  osm: 970640053,
  site: [1749459.1, 5426131.6, 50.9],
  create,
};
