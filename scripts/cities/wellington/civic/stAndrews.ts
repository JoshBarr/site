import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { Elevation, type Opening, type Span } from "./elevation";
import type { Place } from "./plan";
import { around, ledge, pane, ring } from "./stMaryOfTheAngels";
import type { Civic } from "./types";

// St Andrew's on the Terrace, the classical church of 1922 by Clere and
// Williams, in ferroconcrete that's grooved like boards. Its portico of paired
// Doric columns, the half gables behind the tower, and the tower itself: a
// base with a round panel, a belfry with three Corinthian columns to a corner,
// an eight-sided lantern of white louvres and a small dome.
//
// The council's 2022 model has the walls, the tower's steps and the dome, but
// its portico is a solid box, which is left out here for one that's open.
// Sizes along and up are off the council's photo of the front; the shapes are
// from Michal Klajban's photos of the front and the tower and Phillip Capper's
// from across the road (Commons), and the south side's windows from
// Panamitsu's. How far things stand out is a guess, as is the wall behind the
// columns, which is only seen in their shade; the north side, which is hard up
// against its neighbour, has only its eaves.

const STONE = 0x888888;
const PALE = 0x969696;
const GROOVE = 0x6e6e6e;
const SHADE = 0x767676;
const WHITE = 0xb8b8b8;
const GLASS = 0x444444;
const SLOT = 0x3e3e3e;
const DOOR = 0x464646;
const ROOF = 0x6c6c6c;
const LAMP = 0xffffff;
const LAMP_OFF = 0x808080;

/** The dome's foot, which heights are read down from. */
const TOP = 28.97;

const down = (metres: number) => TOP - metres;

/** The middle of the tower along the front, and how far in it is. */
const TOWER = 11.46;
const DEEP = -1.95;

/** A white window, `across` panes by `tall`. */
function sash(
  wall: Elevation,
  { u: [l, r], y: [sill, top] }: Opening,
  v: number,
  [across, tall]: Span,
  glow = 0x303030
) {
  const { b } = wall;
  b.use(WHITE);
  wall.skin([l - 0.09, r + 0.09], [sill - 0.09, top + 0.09], v, []);
  b.use(GLASS, glow);
  wall.skin([l, r], [sill, top], v + 0.015, []);
  b.use(WHITE);

  for (let i = 1; i < across; i++)
    wall.skin(
      around(l + ((r - l) * i) / across, 0.022),
      [sill, top],
      v + 0.03,
      []
    );

  for (let i = 1; i < tall; i++)
    wall.skin(
      [l, r],
      around(sill + ((top - sill) * i) / tall, i * 2 === tall ? 0.04 : 0.02),
      v + 0.03,
      []
    );
}

/** Grooves along a wall, like the joints of boards. */
function grooves(
  wall: Elevation,
  spans: readonly Span[],
  [low, high]: Span,
  v: number,
  every = 0.42
) {
  wall.b.use(GROOVE);

  for (let y = low + every; y < high - 0.05; y += every)
    for (const span of spans) wall.skin(span, [y, y + 0.05], v, []);
}

/** A sunk panel, in a raised frame. */
function panel(
  wall: Elevation,
  [l, r]: Span,
  [low, high]: Span,
  v: number,
  wide = 0.07
) {
  const { b } = wall;
  b.use(PALE);
  wall.skin([l - wide, r + wide], [low - wide, high + wide], v, []);
  b.use(SHADE);
  wall.skin([l, r], [low, high], v + 0.012, []);
  b.use(STONE);
  wall.skin([l + 0.05, r - 0.05], [low + 0.04, high - 0.07], v + 0.024, []);
}

/** A round column with its base and capital: `top` is the capital's. */
function column(
  b: ModelBuilder,
  at: Place,
  [low, top]: Span,
  radius: number,
  { sides = 10, leaves = false }: { sides?: number; leaves?: boolean } = {}
) {
  const neck = top - (leaves ? 0.42 : 0.24);
  b.use(STONE);
  b.loft(
    [
      ring(at, radius, low + 0.16, sides),
      ring(at, radius * 0.97, low + (neck - low) * 0.4, sides),
      ring(at, radius * 0.83, neck, sides),
    ],
    { caps: false }
  );
  b.use(PALE);

  if (leaves) {
    b.loft(
      [
        ring(at, radius * 0.86, neck, 8),
        ring(at, radius * 1.02, neck + 0.22, 8),
        ring(at, radius * 1.42, top, 8),
      ],
      { caps: false }
    );

    return;
  }

  b.loft(
    [
      ring(at, radius * 1.28, low, sides),
      ring(at, radius * 1.28, low + 0.1, sides),
      ring(at, radius, low + 0.17, sides),
    ],
    { caps: false }
  );
  b.loft(
    [
      ring(at, radius * 0.86, neck, sides),
      ring(at, radius * 1.2, neck + 0.13, sides),
    ],
    { caps: false }
  );
}

/** The tower's four sides are square on to the front. */
const squareAt = (front: Elevation, out: number, y: number) =>
  [
    [-1, 1],
    [1, 1],
    [1, -1],
    [-1, -1],
  ].map(([along, deep]) =>
    front.at([TOWER + along * out, y, DEEP + deep * out])
  );

/** The belfry, on its steps. */
function belfry(front: Elevation) {
  const { b } = front;

  const steps = (rows: Span[]) =>
    b.loft(
      rows.map(([out, y]) => squareAt(front, out, y)),
      { caps: false }
    );

  b.use(STONE);
  steps([
    [2.42, 14.7],
    [2.42, 15.45],
    [2.32, 15.5],
    [2.32, 16.1],
    [2.22, 16.15],
    [2.22, 16.42],
    [1.9, 16.42],
  ]);

  const [p, q, r, s] = squareAt(front, 1.95, 0).map(([x, , z]): Place => [
    x,
    z,
  ]);

  for (const [from, to] of [
    [p, q],
    [q, r],
    [r, s],
    [s, p],
  ]) {
    const wall = new Elevation(b, from, to);
    const middle = wall.length / 2;
    b.use(PALE);
    wall.block(around(middle, 0.86), [16.4, down(8.75)], 0.1, 0, "upright");
    wall.block(around(middle, 0.45), [17.05, 19.25], 0.15, 0.1);
    wall.block(around(middle, 0.45), [19.4, 20.1], 0.15, 0.1);
    sash(wall, { u: around(middle, 0.29), y: [17.2, 19.05] }, 0.17, [2, 5]);
    sash(wall, { u: around(middle, 0.29), y: [19.58, 19.92] }, 0.17, [2, 1]);

    // The shade between the columns.
    b.use(GROOVE);

    for (const side of [-1, 1])
      wall.skin(
        around(middle + side * 1.42, 0.52),
        [16.42, down(8.8)],
        0.03,
        []
      );

    // Two columns by each corner: the third's the next side's.
    for (const u of [0.12, 0.8, wall.length - 0.8])
      column(b, wall.place(u, 0.2), [16.4, down(8.72)], 0.2, {
        sides: 8,
        leaves: true,
      });
  }

  // Its entablature, which comes forward over each corner's columns.
  b.use(STONE);
  steps([
    [2.05, down(8.8)],
    [2.05, 20.95],
  ]);

  for (const [along, deep] of [
    [-1, 1],
    [1, 1],
    [1, -1],
    [-1, -1],
  ]) {
    const [u, v] = [TOWER + along * 1.6, DEEP + deep * 1.6];

    const corner = (out: number, y: number) =>
      [
        [-1, 1],
        [1, 1],
        [1, -1],
        [-1, -1],
      ].map(([x, z]) => front.at([u + x * out, y, v + z * out]));

    b.use(STONE);
    b.loft(
      [
        corner(0.78, down(8.75)),
        corner(0.78, 20.55),
        corner(1.0, 20.72),
        corner(1.06, 21),
        corner(0.7, 21.14),
      ],
      { ring: false }
    );
    b.use(GROOVE);

    // An eight-sided pedestal on it.
    const at = front.place(u + along * 0.05, v + deep * 0.05);
    const turn = Math.atan2(0.184, 0.983);
    b.use(PALE);
    b.loft(
      [
        ring(at, 0.66, 21.05, 8, turn),
        ring(at, 0.6, 21.4, 8, turn),
        ring(at, 0.5, 21.52, 8, turn),
        ring(at, 0.5, 22.1, 8, turn),
        ring(at, 0.58, 22.16, 8, turn),
        ring(at, 0.56, 22.36, 8, turn),
        ring(at, 0.36, 22.48, 8, turn),
      ],
      { ring: true }
    );
  }

  b.use(PALE);
  steps([
    [2.05, 20.72],
    [2.3, 20.8],
    [2.36, 21.02],
    [1.6, 21.2],
  ]);
}

/** The lantern, from the belfry's roof to the top of the dome. */
function lantern(front: Elevation) {
  const { b } = front;
  const at = front.place(TOWER, DEEP);
  // Turned so that one of its eight sides faces the street.
  const turn = Math.atan2(0.184, 0.983);

  const rings = (rows: Span[]) =>
    b.loft(
      rows.map(([radius, y]) => ring(at, radius, y, 8, turn)),
      { caps: false }
    );

  b.use(STONE);
  rings([
    [2.26, 21.05],
    [2.22, 21.5],
    [2.12, 21.56],
    [2.1, 21.95],
    [1.99, 22.02],
    [1.97, 22.45],
    [1.88, 22.5],
    [1.88, 25.35],
  ]);
  b.use(PALE);
  rings([
    [1.94, 25.3],
    [1.96, 25.6],
    [2.2, 25.82],
    [2.24, 26],
    [1.5, 26.35],
    [1.3, 26.75],
    [1.24, 27],
  ]);
  b.use(STONE);
  rings([
    [1.22, 26.95],
    [1.22, 28.25],
  ]);
  b.use(PALE);
  rings([
    [1.26, 28.2],
    [1.46, 28.42],
    [1.46, 28.56],
    [1.3, 28.62],
    [1.3, 28.86],
    [1.4, 28.96],
    [1.4, 29.08],
    [1.22, 29.14],
  ]);
  b.use(STONE);
  rings([
    [1.26, 29.12],
    [1.2, 29.62],
    [1.02, 30.05],
    [0.7, 30.38],
    [0.3, 30.52],
    [0.01, 30.54],
  ]);

  /** One of its sides, from left to right as seen from outside. */
  const sideOf = (radius: number, i: number) => {
    const corners = ring(at, radius, 0, 8, turn);
    const [p, q] = [corners[(i + 1) % 8], corners[i]];

    return new Elevation(b, [p[0], p[2]], [q[0], q[2]]);
  };

  for (let i = 0; i < 8; i++) {
    const side = sideOf(1.88, i);
    const middle = side.length / 2;
    b.use(SLOT);
    side.skin(around(middle, 0.36), [22.72, 25.2], 0.02, []);
    b.use(WHITE);

    for (let k = 0; k < 9; k++)
      side.skin(
        around(middle, 0.36),
        [22.76 + k * 0.27, 22.92 + k * 0.27],
        0.04,
        []
      );

    // Every other side has a small pediment.
    if (i % 2) {
      b.use(PALE);
      side.shape(
        [
          [middle - 0.86, 25.98],
          [middle + 0.86, 25.98],
          [middle, 26.36],
        ],
        0.34,
        -0.3
      );
    }

    const upper = sideOf(1.22, i);
    b.use(SHADE);
    upper.skin(around(upper.length / 2, 0.27), [27.2, 28.05], 0.015, []);
  }
}

/** The front over the portico: the tower's foot between two half gables. */
function upperFront(front: Elevation) {
  const { b } = front;
  const back = -0.55;
  const near = 0.55;
  const middle = 11.5;

  // The tower's foot, with a round panel in a square one.
  b.use(STONE);
  front.block([9.05, 13.95], [6.4, 11.4], near, back, "upright");
  front.block([9.05, 13.95], [12, 14.75], near, back);
  grooves(
    front,
    [
      [9.05, 10.05],
      [12.95, 13.95],
    ],
    [7.4, 11.3],
    near + 0.012
  );
  grooves(front, [[9.05, 13.95]], [12.1, 14.9], near + 0.012);
  b.use(PALE);
  front.block(around(middle, 0.78), [12.85, 14.35], near + 0.08, near);
  b.use(SHADE);
  front.disc(middle, 13.6, 0.6, near + 0.09, { sides: 16 });
  b.use(STONE);
  front.disc(middle, 13.58, 0.5, near + 0.1, { sides: 16 });

  // Its window, under a hood on brackets.
  b.use(0x808080);
  front.skin([10.05, 12.95], [7.4, 11.35], near + 0.02, []);
  b.use(PALE);
  front.block(around(middle, 0.86), [7.95, 11], near + 0.08, near);
  front.moulding(around(middle, 1.25), [
    [near, 10.85],
    [near + 0.4, 11],
    [near + 0.45, 11.2],
    [near, 11.32],
  ]);
  front.block(around(middle, 1), [7.85, 8.02], near + 0.18, near);

  for (const side of [-1, 1])
    front.block(
      around(middle + side * 0.8, 0.1),
      [10.35, 10.9],
      near + 0.24,
      near
    );

  sash(front, { u: around(middle, 0.56), y: [8.2, 10.6] }, near + 0.1, [4, 6]);

  // Its cornice, which the sides' carries on.
  const cornice = (v: number, low: number): Span[] => [
    [v, low],
    [v + 0.06, low + 0.02],
    [v + 0.06, low + 0.2],
    [v + 0.36, low + 0.36],
    [v + 0.42, low + 0.52],
    [v, low + 0.62],
  ];

  b.use(PALE);
  front.moulding([8.75, 14.25], cornice(near, 11.42));

  for (const [l, r, window, columns, slope] of [
    [6.05, 9.05, 8.16, [6.45, 7.2], 1],
    [13.95, 16.95, 14.84, [15.8, 16.55], -1],
  ] as const) {
    b.use(STONE);
    front.skin([l, r], [6.4, 11.5], back + 0.03, []);
    grooves(front, [[l, r]], [7.7, 11.2], back + 0.045);
    b.use(PALE);
    front.block([l, r], [7.3, 7.62], back + 0.14, back);
    front.moulding([l, r], cornice(back, 11.35), false);
    sash(
      front,
      { u: around(window, 0.36), y: [8.05, 10.75] },
      back + 0.08,
      [3, 6]
    );

    // A pair of Ionic pilasters.
    for (const u of columns) {
      b.use(STONE);
      front.block(around(u, 0.2), [7.62, 11], back + 0.17, back, "upright");
      b.use(PALE);
      front.block(around(u, 0.3), [10.92, 11.16], back + 0.27, back);
    }

    // The half gable's coping, up to the tower.
    const [low, high] = slope > 0 ? [l, r] : [r, l];

    const line: Span[] = [
      [low, 12],
      [high, 13.5],
    ];

    b.use(SHADE);
    front.face(
      [
        [low, 11.9, back + 0.04],
        [high, 11.9, back + 0.04],
        [high, 13.5, back + 0.04],
      ],
      [0, 0, 1]
    );
    b.use(PALE);
    front.band(slope > 0 ? line : line.toReversed(), 0.34, back + 0.42, -1);
  }
}

/** A pavilion's side: panels between its lines, up to its square cap. */
function pavilion(
  wall: Elevation,
  [l, r]: Span,
  v: number,
  { sign = false }: { sign?: boolean } = {}
) {
  const { b } = wall;
  const middle = (l + r) / 2;
  const half = Math.min((r - l) / 2 - 0.42, 0.55);
  const sides = around(middle, half);

  b.use(STONE);
  wall.skin([l, r], [-3.4, 12.6], v, []);
  panel(wall, sides, [10.1, 10.85], v + 0.012);
  panel(wall, sides, [7.9, 9.8], v + 0.012);
  panel(wall, sides, [6.7, 7.2], v + 0.012);
  panel(wall, sides, [4.05, 4.9], v + 0.012);
  panel(wall, sides, [1.25, 3.75], v + 0.012);
  panel(wall, sides, [-0.55, 0.35], v + 0.012);
  b.use(PALE);

  for (const outline of [
    // Its plinth, the portico's cornice carried round, a line, and its own.
    [
      [v, 0.62],
      [v + 0.12, 0.7],
      [v + 0.12, 0.86],
      [v, 0.96],
    ],
    [
      [v, 5.05],
      [v + 0.08, 5.1],
      [v + 0.08, 5.75],
      [v + 0.45, 5.95],
      [v + 0.45, 6.15],
      [v, 6.35],
    ],
    [
      [v, 7.36],
      [v + 0.12, 7.4],
      [v + 0.12, 7.55],
      [v, 7.6],
    ],
    [
      [v, 11.2],
      [v + 0.08, 11.25],
      [v + 0.08, 11.45],
      [v + 0.42, 11.62],
      [v + 0.46, 11.85],
      [v, 12],
    ],
  ] satisfies Span[][])
    wall.moulding([l - 0.3, r + 0.3], outline);

  if (sign) {
    b.use(0xb4b4b4);
    wall.block(around(middle, 0.36), [1.75, 2.95], v + 0.07, v);
    b.use(0x707070);
    wall.row(around(middle, 0.26), [2.6, 2.75], v + 0.08, 0.13, 0.08);
    wall.skin(around(middle, 0.26), [2.1, 2.4], v + 0.08, []);
  }
}

/** The portico: a deep porch behind four pairs of Doric columns. */
function portico(front: Elevation) {
  const { b } = front;
  const back = -0.55;
  const [l, r]: Span = [6.02, 16.98];
  const middle = 11.5;
  const floor = -0.15;
  const beam = 4.98;

  // What's behind: grooved walls, round windows and three pairs of doors.
  b.use(STONE, 0x2a2a2a);
  front.skin([l, r], [-3, 6.6], back + 0.02, []);
  front.block([9.3, 13.7], [-3, beam], 0.25, back, "upright");
  grooves(
    front,
    [
      [7.55, 9.3],
      [13.7, 15.45],
    ],
    [floor, 4.8],
    back + 0.03
  );
  grooves(
    front,
    [
      [9.3, 10.3],
      [12.7, 13.7],
    ],
    [floor, 4.8],
    0.262
  );

  for (const [u, half, top, v] of [
    [8.32, 0.52, 1.95, back],
    [14.68, 0.52, 1.95, back],
    [middle, 0.86, 2.75, 0.25],
  ]) {
    b.use(PALE);
    front.block(around(u, half + 0.17), [floor, top + 0.72], v + 0.1, v);
    front.block(around(u, half + 0.24), [top + 0.72, top + 0.86], v + 0.2, v);
    b.use(DOOR);
    front.skin(around(u, half), [floor, top], v + 0.115, []);
    b.use(0x383838);
    front.skin(around(u, 0.02), [floor, top], v + 0.13, []);
    b.use(0x565656);

    for (const [low, high] of [
      [0.08, 0.3],
      [0.38, 0.62],
      [0.7, 0.92],
    ])
      for (const side of [-1, 1])
        front.skin(
          around(u + side * half * 0.5, half * 0.3),
          [floor + (top - floor) * low, floor + (top - floor) * high],
          v + 0.125,
          []
        );

    b.use(GLASS, 0x606060);
    front.skin(around(u, half), [top + 0.14, top + 0.56], v + 0.115, []);
  }

  for (const u of [8.32, 14.68]) {
    b.use(PALE);
    front.disc(u, 3.72, 0.68, back + 0.08, { sides: 16, back });
    b.use(GLASS, 0x606060);
    front.disc(u, 3.72, 0.5, back + 0.095, { sides: 16 });
    b.use(WHITE);

    for (const step of [-0.3, -0.1, 0.1, 0.3]) {
      const reach = Math.sqrt(0.25 - step ** 2);
      front.skin(around(u + step, 0.02), around(3.72, reach), back + 0.11, []);
      front.skin(around(u, reach), around(3.72 + step, 0.02), back + 0.11, []);
    }
  }

  // Its floor, and steps up between the pedestals.
  b.use(SHADE);
  front.block([l, r], [-3, floor], 1.7, back);

  for (const [from, to, near] of [
    [7.5, 9.15, 2.05],
    [10.6, 12.45, 2.7],
    [13.9, 15.5, 2.05],
  ])
    for (let i = 0; i < 6; i++)
      front.block([from, to], [-3, floor - i * 0.3], near + i * 0.3, 1.5);

  // The pedestals and their columns.
  for (const [from, to, near, deep] of [
    [6.02, 7.55, 2.3, 1.2],
    [9.1, 10.65, 3, 1.35],
    [12.4, 13.92, 3, 1.35],
    [15.48, 17, 2.3, 1.2],
  ]) {
    b.use(STONE);
    front.block([from, to], [-3, 0.7], near, deep);
    b.use(PALE);
    front.block([from - 0.1, to + 0.1], [-3, -0.62], near + 0.1, deep);
    front.block(
      [from - 0.09, to + 0.09],
      [0.68, 0.88],
      near + 0.09,
      deep - 0.1
    );
    panel(front, [from + 0.26, to - 0.26], [-0.32, 0.38], near + 0.01);

    for (const u of [from + 0.4, to - 0.4])
      column(b, front.place(u, near - 0.42), [0.88, beam], 0.31);

    // And one behind, or a pilaster on the wall.
    if (near > 2.5) {
      const u = from > middle ? to - 0.4 : from + 0.4;
      column(b, front.place(u, near - 1.25), [0.88, beam], 0.31, { sides: 8 });
    } else {
      b.use(STONE);

      for (const u of [from + 0.4, to - 0.4])
        front.block(around(u, 0.24), [floor, 4.8], back + 0.2, back, "upright");
    }
  }

  // The entablature, that steps forward over the middle, and its parapet.
  for (const [from, to, near] of [
    [l - 0.05, 9.05, 2.25],
    [13.97, r + 0.05, 2.25],
    [9.05, 13.97, 2.95],
  ]) {
    b.use(STONE, 0x141414);
    front.block([from, to], [beam, 5.82], near, back);
    b.use(PALE);
    front.block(
      [from - 0.04, to + 0.04],
      [5.24, 5.32],
      near + 0.05,
      near - 0.3
    );
    front.row(
      [from + 0.1, to - 0.1],
      [5.32, 5.76],
      near + 0.05,
      0.72,
      0.3,
      near
    );
    front.block([from - 0.4, to + 0.4], [5.93, 6.14], near + 0.45, back);
    b.use(STONE);
    front.row(
      [from - 0.1, to + 0.1],
      [5.8, 5.94],
      near + 0.34,
      0.72,
      0.3,
      near
    );
  }

  for (const [from, to, near] of [
    [l - 0.05, 9.05, 2.25],
    [13.97, r + 0.05, 2.25],
  ]) {
    b.use(STONE);
    front.block([from, to], [6.14, 7], near, near - 0.3);

    for (const u of [from + 0.15, to - 0.15])
      front.block(around(u, 0.15), [6.14, 7], near, back);
    b.use(PALE);
    front.block([from - 0.08, to + 0.08], [6.98, 7.14], near + 0.1, near - 0.4);

    for (const u of [from, to - 0.3])
      front.block([u, u + 0.3], [6.98, 7.14], near, back);
    panel(front, [from + 0.25, from + 1.05], [6.34, 6.82], near + 0.01, 0.05);
    panel(front, [from + 1.35, to - 0.25], [6.34, 6.82], near + 0.01, 0.05);
  }

  // The pediment, with the porch's roof behind it.
  b.use(STONE);
  front.block([9.05, 13.97], [6.14, 7], 2.2, 1.9);
  front.shape(
    [
      [8.75, 6.12],
      [14.27, 6.12],
      [middle, 7.5],
    ],
    2.9,
    2.2
  );
  b.use(PALE);
  front.band(
    [
      [8.55, 6.12],
      [middle, 7.5],
      [14.47, 6.12],
    ],
    0.2,
    3.45,
    2.1
  );
  b.use(STONE);

  for (let i = 1; i < 6; i++)
    for (const side of [-1, 1]) {
      const u = middle + side * (2.95 - i * 0.5);
      const y = 7.5 - ((2.95 - i * 0.5) / 2.95) * 1.38;
      front.block(around(u, 0.13), [y - 0.14, y + 0.02], 3.3, 2.9, "hung");
    }

  b.use(ROOF);
  front.face(
    [
      [l, 6.3, back],
      [r, 6.3, back],
      [r, 6.3, 2.2],
      [l, 6.3, 2.2],
    ],
    [0, 1, 0]
  );
  front.face(
    [
      [9.05, 6.3, 2.2],
      [middle, 7.4, 2.2],
      [middle, 7.4, 0.55],
      [9.05, 6.3, 0.55],
    ],
    [-0.4, 1, 0]
  );
  front.face(
    [
      [13.97, 6.3, 2.2],
      [middle, 7.4, 2.2],
      [middle, 7.4, 0.55],
      [13.97, 6.3, 0.55],
    ],
    [0.4, 1, 0]
  );

  // Its lamps, under the ceiling.
  b.use(LAMP_OFF, LAMP);

  for (const [u, v] of [
    [8.32, 1],
    [middle, 1.5],
    [14.68, 1],
  ])
    front.block(
      around(u, 0.14),
      [beam - 0.12, beam - 0.02],
      v + 0.14,
      v - 0.14
    );
}

/** The long side to the drive: five bays, arched windows over plain ones. */
function southSide(wall: Elevation) {
  const { b } = wall;
  const [l, r]: Span = [18.4, 41.1];
  const bay = (r - l) / 5;
  b.use(PALE);
  wall.moulding(
    [l - 0.4, r],
    [
      [0, 9.05],
      [0.12, 9.1],
      [0.12, 9.42],
      [0.62, 9.55],
      [0.66, 9.8],
      [0, 9.86],
    ]
  );
  ledge(wall, [l, r], [5.9, 6.06], 0.09);
  ledge(wall, [l, r], [3.72, 3.86], 0.09);
  ledge(wall, [l, r], [-0.05, 0.12], 0.14);
  b.use(STONE);
  ledge(wall, [l, r], [-3.2, -0.05], 0.1);

  for (let i = 0; i <= 5; i++)
    wall.block(
      around(Math.min(l + i * bay, r - 0.25), 0.25),
      [0.1, 9.05],
      0.13,
      0,
      "upright"
    );

  for (let i = 0; i < 5; i++) {
    const u = l + (i + 0.5) * bay;
    const arch: Opening = { u: around(u, 1.12), y: [6.3, 8.35], rise: 1.12 };
    b.use(PALE);
    pane(wall, { u: around(u, 1.3), y: [6.12, 8.53], rise: 1.3 }, 0.05);
    b.use(GLASS, 0x343434);
    pane(wall, arch, 0.07);
    b.use(WHITE);

    for (const [side, tall] of [
      [-0.4, 0.98],
      [0.4, 0.98],
    ])
      wall.skin(around(u + side, 0.045), [6.3, 7.26 + tall], 0.09, []);

    for (const y of [6.72, 7.2])
      wall.skin(around(u, 1.12), around(y, 0.03), 0.09, []);

    // The one by the front is short.
    sash(wall, { u: around(u, 0.46), y: [0.5, i === 4 ? 2.3 : 3.45] }, 0.05, [
      2,
      i === 4 ? 3 : 6,
    ]);
  }
}

export const stAndrews: Civic = {
  id: "stAndrews",
  name: "St Andrew's on the Terrace",
  osm: 402874338,
  site: [1748646.1, 5428647.1, 14.9],
  // The council's portico, which is solid.
  gone: [
    {
      outline: [
        [21.48, 8.61],
        [23.48, -2.51],
        [27.37, -1.81],
        [25.37, 9.31],
      ],
      high: 7.4,
    },
  ],
  create: () => {
    const b = new ModelBuilder();
    // Along each wall from where the council's photo of that side starts.
    const front = new Elevation(b, [20.79, 14.43], [22.56, 4.58]);
    const south = new Elevation(b, [-22.19, 2.83], [-12.33, 4.51]);
    const north = new Elevation(b, [26.43, -4.48], [16.57, -6.16]);

    lantern(front);
    belfry(front);
    upperFront(front);
    portico(front);
    pavilion(front, [3.95, 6.02], 0.05, { sign: true });
    pavilion(front, [16.98, 19], 0.05, { sign: true });
    pavilion(south, [41.95, 44.35], 0.06);
    pavilion(north, [2.3, 4.55], -0.5);

    // Their caps.
    for (const [l, r] of [
      [3.95, 6.05],
      [16.9, 18.98],
    ]) {
      const cap = (out: number, y: number) =>
        [
          [l - out, 0.05 + out],
          [r + out, 0.05 + out],
          [r + out, -2.35 - out],
          [l - out, -2.35 - out],
        ].map(([u, v]) => front.at([u, y, v]));

      b.use(STONE);
      b.loft([cap(0.02, 11.9), cap(0.02, 12.75)], { caps: false });
      b.use(PALE);
      b.loft([cap(0.1, 12.7), cap(0.16, 12.92), cap(-0.9, 13.2)]);
    }

    southSide(south);
    b.use(PALE);
    north.moulding(
      [5.5, 28],
      [
        [0, 9.3],
        [0.55, 9.45],
        [0.6, 9.75],
        [0, 9.85],
      ]
    );

    return { solid: b.build() };
  },
};
