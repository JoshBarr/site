import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, head, type Opening, type Span } from "./elevation";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// Firth Hall at Wellington College: a small brick building of the 1920s with
// a great deal of plaster on it, and a clock in a round gable over the middle.
//
// The council's 2022 model has the walls, the hipped roof, the gable's lump
// and the low wings. The front is off Tom Ackroyd's photos on Wikimedia
// Commons (2023), and the way it meets the wings off So technical
// restrictions' (2025). Heights and bays were measured off the council's
// aerial photos (2022), as were the windows round the two ends.
//
// Guessed: how far things stand out, and which windows are lit after dark,
// as I found no photo of it then. Trees hide the foot of the west wing, so its
// door is the east one's again. The arms in the middle are only their outline.

const PLASTER = 0xa8a8a8;
const GROOVE = 0x7c7c7c;
const FOOT = 0x747474;
const WHITE = 0xcacaca;
const DARK = 0x3a3a3a;
const PIPE = 0x4c4c4c;

const DOWN = -1.4;

/** Up the front: the plaster base, the sill line, the windows and the eaves. */
const LEDGE = 4.1;
const SILL = 5.55;
const WINDOW: Span = [5.8, 8.95];
const FRIEZE = 9.62;
const EAVES = 10.7;

/** The bays' middles along the front. */
const MIDDLE = 9.15;
const BAYS = [-2, -1, 0, 1, 2].map((i) => MIDDLE + i * 3.23);

const around = (u: number, half: number): Span => [u - half, u + half];

/** Thin bars in front of a window. */
function bars(
  wall: Elevation,
  [l, r]: Span,
  [low, high]: Span,
  { across, up, v }: { across: number; up: number; v: number }
) {
  for (let i = 0; i <= across; i++) {
    const u = l + ((r - l) * i) / across;
    const wide = i % across === 0 ? 0.06 : 0.025;

    wall.block(
      [Math.max(u - wide, l), Math.min(u + wide, r)],
      [low, high],
      v,
      v - 0.04,
      "upright"
    );
  }

  for (let i = 0; i <= up; i++) {
    const y = low + ((high - low) * i) / up;
    // Every third is the edge of a sash.
    const half = i % 3 === 0 ? 0.05 : 0.02;

    wall.face(
      [
        [l, Math.max(y - half, low), v + 0.005],
        [r, Math.max(y - half, low), v + 0.005],
        [r, Math.min(y + half, high), v + 0.005],
        [l, Math.min(y + half, high), v + 0.005],
      ],
      [0, 0, 1]
    );
  }
}

/** One of the turned posts under the windows. */
function baluster(wall: Elevation, u: number, [low, high]: Span, v: number) {
  const ring = (y: number, radius: number) =>
    Array.from({ length: 6 }, (_, i): Vec => {
      const angle = (i * Math.PI) / 3;

      return wall.at([
        u + Math.cos(angle) * radius,
        low + (high - low) * y,
        v + Math.sin(angle) * radius,
      ]);
    });

  wall.b.loft(
    [ring(0, 0.07), ring(0.3, 0.115), ring(0.72, 0.05), ring(1, 0.085)],
    { caps: false }
  );
}

/** The plaster round a big window, with a shelf over it. */
function dressed(wall: Elevation, u: number, half: number, [low, high]: Span) {
  const { b } = wall;

  b.use(PLASTER);
  wall.surround({ u: around(u, half), y: [low, high] }, 0.32, 0.16, 0);
  wall.moulding(around(u, half + 0.47), [
    [0, high + 0.32],
    [0.18, high + 0.32],
    [0.36, high + 0.44],
    [0.36, high + 0.52],
    [0, high + 0.56],
  ]);
}

/** Long and short stones up a corner, from `u` along to one side of it. */
function quoins(wall: Elevation, u: number, way: 1 | -1) {
  const rise = 0.36;
  const count = Math.floor((FRIEZE - LEDGE - 0.3) / rise);

  wall.b.use(PLASTER);

  for (let i = 0; i < count; i++) {
    const wide = i % 2 ? 0.34 : 0.56;
    const low = LEDGE + 0.3 + i * rise;

    wall.block(
      way > 0 ? [u, u + wide] : [u - wide, u],
      [low, low + rise - 0.03],
      0.06
    );
  }
}

/** The bands under the roof's edge, and the row of blocks that carry it. */
function eaves(wall: Elevation, ends: Span) {
  const { b } = wall;
  const [l, r] = [0 - ends[0], wall.length + ends[1]];

  b.use(PLASTER);
  wall.moulding(
    [l * 0.25, wall.length + ends[1] * 0.25],
    [
      [0, FRIEZE],
      [0.1, FRIEZE],
      [0.1, FRIEZE + 0.14],
      [0.17, FRIEZE + 0.2],
      [0.06, FRIEZE + 0.24],
      [0.06, EAVES - 0.42],
    ]
  );
  wall.moulding(
    [l, r],
    [
      [0, EAVES - 0.42],
      [0.16, EAVES - 0.4],
      [0.2, EAVES - 0.24],
      [0.56, EAVES - 0.24],
      [0.56, EAVES - 0.12],
      [0.66, EAVES + 0.02],
      [-0.4, EAVES + 0.06],
    ]
  );
  wall.row(
    [0.1, wall.length - 0.1],
    [EAVES - 0.37, EAVES - 0.24],
    0.46,
    0.52,
    0.2,
    0.1
  );
}

/** The bars of a round-headed window, and the fan in its head. */
function fanned(wall: Elevation, hole: Opening, across: number) {
  const { b } = wall;
  const [l, r] = hole.u;
  const [sill, top] = hole.y;
  const spring = top - (hole.rise ?? 0);
  const u = (l + r) / 2;

  b.use(WHITE);
  bars(wall, hole.u, [sill, spring], { across, up: 3, v: 0.13 });

  const line = head(hole);
  wall.band(
    line.map(([x, y]): Span => [
      u + (x - u) * 0.93,
      spring + (y - spring) * 0.93,
    ]),
    0.05,
    0.13,
    0.1,
    false
  );

  for (const i of [2, 3, 4, 5, 6, 7, 8].filter((k) => k % 2 === 0)) {
    const [x, y] = line[Math.min(i, line.length - 1)];
    const far = Math.hypot(x - u, y - spring) || 1;
    const [dx, dy] = [(x - u) / far, (y - spring) / far];

    wall.face(
      [
        [u - dy * 0.018, spring + dx * 0.018, 0.13],
        [u + dy * 0.018, spring - dx * 0.018, 0.13],
        [x + dy * 0.018, y - dx * 0.018, 0.13],
        [x - dy * 0.018, y + dx * 0.018, 0.13],
      ],
      [0, 0, 1]
    );
  }
}

/** The plaster base: its round-headed openings, joints and keystones. */
function base(front: Elevation, glass: PaneBuilder) {
  const { b, length } = front;
  const out = 0.26;

  const holes = BAYS.map((u, i): Opening =>
    i === 2
      ? { u: around(u, 0.86), y: [-0.25, 2.95], rise: 0.72 }
      : { u: around(u, 0.86), y: [0.78, 2.95], rise: 0.72 }
  );

  b.use(PLASTER);
  front.skin([-0.12, length + 0.12], [DOWN, LEDGE], out, holes, 0.02);

  for (const u of [-0.12, length + 0.12])
    front.block(
      [Math.min(u, u > 0 ? length : u), u > 0 ? u : 0],
      [DOWN, LEDGE],
      out - 0.001,
      -0.4,
      "upright"
    );

  front.moulding(
    [-0.3, length + 0.3],
    [
      [0, LEDGE - 0.02],
      [out + 0.05, LEDGE - 0.02],
      [out + 0.18, LEDGE + 0.14],
      [out + 0.18, LEDGE + 0.24],
      [0, LEDGE + 0.32],
    ]
  );

  // Joints between the courses stop at the arches, and go up round them.
  b.use(GROOVE);

  for (const [y, clear] of [
    [0.5, 0.86],
    [1.12, 0.86],
    [1.74, 0.86],
    [2.36, 0.9],
    [2.98, 1.0],
    [3.6, 0.9],
  ]) {
    let from = -0.12;

    for (const u of [...BAYS, length + 0.12 + clear]) {
      if (y > 0.6 || u === BAYS[2] || u > length)
        front.face(
          [
            [from, y - 0.025, out + 0.006],
            [u - clear, y - 0.025, out + 0.006],
            [u - clear, y + 0.025, out + 0.006],
            [from, y + 0.025, out + 0.006],
          ],
          [0, 0, 1]
        );

      from = u + clear;
    }
  }

  for (const u of BAYS)
    for (const side of [-1, 1])
      for (const [x, y, xx, yy] of [
        [0.9, 2.36, 0.74, 2.28],
        [1.0, 2.98, 0.6, 2.68],
        [0.9, 3.6, 0.36, 2.86],
      ])
        front.face(
          [
            [u + side * x, y - 0.03, out + 0.006],
            [u + side * xx, yy - 0.03, out + 0.006],
            [u + side * xx, yy + 0.03, out + 0.006],
            [u + side * x, y + 0.03, out + 0.006],
          ],
          [0, 0, 1]
        );

  b.use(PLASTER);

  for (const u of BAYS) {
    front.shape(
      [
        [u - 0.14, 2.9],
        [u + 0.14, 2.9],
        [u + 0.23, LEDGE],
        [u - 0.23, LEDGE],
      ],
      out + 0.12,
      out
    );

    for (const side of [-1, 1])
      front.shape(
        [
          [u + side * 0.16, 2.88],
          [u + side * 0.3, 2.84],
          [u + side * 0.42, LEDGE],
          [u + side * 0.25, LEDGE],
        ],
        out + 0.06,
        out
      );
  }

  holes.forEach((hole, i) => {
    const u = BAYS[i];

    front.glaze(glass, hole, { v: 0.09, across: 2, lit: 0.6, glow: 0x80 });

    if (i !== 2) {
      fanned(front, hole, 4);
      b.use(FOOT);
      front.block(around(u, 0.95), [0.6, 0.78], out + 0.1, 0.05);

      return;
    }

    // The way in: a white door between tall narrow panes.
    fanned(front, hole, 1);
    b.use(WHITE);
    front.block(around(u, 0.5), [-0.25, 2.2], 0.15, 0.05);
    front.block(around(u, 0.86), [2.16, 2.26], 0.18, 0.05);

    for (const side of [-1, 1])
      for (const y of [0.35, 0.95, 1.55])
        front.block(
          around(u + side * 0.68, 0.18),
          [y - 0.02, y + 0.02],
          0.135,
          0.1
        );

    b.use(0xa4a4a4);

    for (const [low, high] of [
      [-0.05, 0.5],
      [0.62, 1.4],
      [1.52, 2.05],
    ])
      for (const side of [-1, 1])
        front.face(
          [
            [u + side * 0.07, low, 0.156],
            [u + side * 0.4, low, 0.156],
            [u + side * 0.4, high, 0.156],
            [u + side * 0.07, high, 0.156],
          ],
          [0, 0, 1]
        );
  });

  // A darker foot all along but for the door.
  b.use(FOOT);

  for (const span of [
    [-0.14, BAYS[2] - 0.9],
    [BAYS[2] + 0.9, length + 0.14],
  ] as const)
    front.block(span, [DOWN, 0.45], out + 0.06, 0.05);

  front.block(around(BAYS[2], 1.15), [DOWN, -0.27], 1.1);
}

/** The school's arms on the white panel: scroll, crest and shield. */
function arms(front: Elevation, u: number) {
  const { b } = front;

  b.use(DARK);
  front.shape(
    [
      [u - 0.3, 7.05],
      [u, 6.42],
      [u + 0.3, 7.05],
      [u + 0.27, 7.5],
      [u - 0.27, 7.5],
    ],
    0.1,
    0.05
  );
  front.disc(u, 7.62, 0.17, 0.12, { sides: 8 });

  for (const side of [-1, 1]) {
    front.shape(
      [
        [u + side * 0.26, 7.1],
        [u + side * 0.42, 6.68],
        [u + side * 0.5, 7.05],
        [u + side * 0.4, 7.45],
      ],
      0.09,
      0.05
    );
    front.shape(
      [
        [u + side * 0.16, 7.5],
        [u + side * 0.44, 7.4],
        [u + side * 0.5, 7.72],
        [u + side * 0.24, 7.78],
      ],
      0.09,
      0.05
    );
  }

  front.block(around(u, 0.03), [7.7, 8.1], 0.08, 0.05);
  front.disc(u, 8.14, 0.08, 0.1, { sides: 6 });
  front.band(
    [
      [u - 0.52, 8.5],
      [u - 0.4, 8.32],
      [u - 0.22, 8.3],
      [u, 8.34],
      [u + 0.22, 8.3],
      [u + 0.4, 8.32],
      [u + 0.52, 8.5],
    ].map(([x, y]): Span => [x, y]),
    0.15,
    0.09,
    0.05
  );
}

/** The brick floor: five bays, with a panel for the arms in the middle one. */
function upper(front: Elevation, glass: PaneBuilder) {
  const { b, length } = front;

  BAYS.forEach((u, i) => {
    dressed(front, u, 0.8, WINDOW);

    if (i === 2) {
      b.use(WHITE);
      front.block(around(u, 0.8), WINDOW, 0.045);
      arms(front, u);
    } else {
      front.glaze(
        glass,
        { u: around(u, 0.8), y: WINDOW },
        { v: 0.08, across: 2, rise: 1.05, lit: 0.6, glow: 0x80 }
      );
      b.use(WHITE);
      bars(front, around(u, 0.8), WINDOW, { across: 2, up: 9, v: 0.12 });
    }

    // Its own little balcony front: posts, a rail and turned balusters.
    b.use(PLASTER);
    front.moulding(around(u, 1.3), [
      [0, SILL - 0.17],
      [0.42, SILL - 0.17],
      [0.5, SILL - 0.05],
      [0.5, SILL + 0.02],
      [0, SILL + 0.08],
    ]);
    front.block(around(u, 1.22), [LEDGE + 0.3, LEDGE + 0.46], 0.42);

    for (const side of [-1, 1])
      front.block(
        around(u + side * 1.04, 0.18),
        [LEDGE + 0.46, SILL - 0.17],
        0.42,
        0,
        "upright"
      );

    for (let k = 0; k < 6; k++)
      baluster(front, u - 0.7 + k * 0.28, [LEDGE + 0.46, SILL - 0.17], 0.27);
  });

  // The line of the sills carries on between them.
  b.use(PLASTER);

  for (const [l, r] of [
    [0, BAYS[0] - 1.3],
    ...BAYS.slice(1).map((u, i) => [BAYS[i] + 1.3, u - 1.3]),
    [BAYS[4] + 1.3, length],
  ])
    front.block([l, r], [SILL - 0.13, SILL + 0.02], 0.13);
}

/** The gable over the middle: the clock in its wreath, and curved shoulders. */
function clock(front: Elevation) {
  const { b } = front;
  const [u, v] = [MIDDLE, 0.05];
  const middle = 11.72;

  b.use(PLASTER);
  // The parapet, a little in from the edge below it.
  front.block([0.32, front.length - 0.32], [EAVES, 11.32], 0.03, -0.6);

  front.shape(
    [
      [u + 1.42, EAVES],
      ...Array.from({ length: 13 }, (_, i): Span => {
        const angle = (Math.PI * i) / 12;

        return [u + Math.cos(angle) * 1.42, middle + Math.sin(angle) * 1.3];
      }),
      [u - 1.42, EAVES],
    ],
    v,
    -0.95
  );

  for (const side of [-1, 1])
    for (const [near, far, low, high, end] of [
      [1.42, 1.62, EAVES, 11.9, 11.6],
      [1.62, 1.95, EAVES, 11.6, 11.4],
      [1.95, 2.35, EAVES, 11.4, 11.34],
    ])
      front.shape(
        [
          [u + side * near, low],
          [u + side * far, low],
          [u + side * far, end],
          [u + side * near, high],
        ],
        v - 0.02,
        -0.7
      );

  const circle = (radius: number, sides: number) =>
    Array.from({ length: sides + 1 }, (_, i): Span => {
      const angle = (Math.PI * 2 * i) / sides;

      return [u + Math.sin(angle) * radius, middle - Math.cos(angle) * radius];
    });

  b.use(0x969696);
  front.band(circle(1.06, 24), 0.17, v + 0.1, v, false);
  b.use(0xb8b8b8);
  front.disc(u, middle, 0.89, v + 0.02, { sides: 24 });
  b.use(DARK);
  front.band(circle(0.89, 24), 0.05, v + 0.05, v, false);
  front.band(circle(0.6, 24), 0.035, v + 0.05, v, false);

  for (let i = 0; i < 12; i++) {
    const angle = (Math.PI * i) / 6;
    const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
    const half = i % 3 === 0 ? 0.09 : 0.065;

    front.face(
      [
        [0.61, -half],
        [0.61, half],
        [0.84, half * 1.2],
        [0.84, -half * 1.2],
      ].map(([out, over]) => [
        u + sin * out + cos * over,
        middle + cos * out - sin * over,
        v + 0.055,
      ]),
      [0, 0, 1]
    );
  }

  for (const [turn, long, half] of [
    [100, 0.5, 0.05],
    [258, 0.78, 0.035],
  ]) {
    const angle = (turn * Math.PI) / 180;
    const [sin, cos] = [Math.sin(angle), Math.cos(angle)];

    front.face(
      [
        [-0.16, -half],
        [-0.16, half],
        [long, half * 0.5],
        [long, -half * 0.5],
      ].map(([out, over]) => [
        u + sin * out + cos * over,
        middle + cos * out - sin * over,
        v + 0.08,
      ]),
      [0, 0, 1]
    );
  }
}

/** A low wing: a round-headed door, with a small window over it. */
function wing(
  wall: Elevation,
  glass: PaneBuilder,
  u: number,
  top: number,
  pipe: number
) {
  const { b, length } = wall;
  const door: Opening = { u: around(u, 0.52), y: [-0.2, 2.75], rise: 0.45 };
  const pane: Opening = { u: around(u, 0.42), y: [5.5, 6.85] };

  b.use(PLASTER);
  wall.skin([0, length], [DOWN, LEDGE], 0.12, [door], 0.02);
  b.use(WHITE);
  wall.block(door.u, [door.y[0], 2.3], 0.05);
  wall.glaze(
    glass,
    { ...door, y: [2.32, 2.75] },
    { v: 0.08, across: 1, lit: 0.5 }
  );

  b.use(GROOVE);

  for (const y of [0.5, 1.12, 1.74, 2.36, 2.98, 3.6])
    for (const [l, r] of y < 2.8
      ? [
          [0, u - 0.6],
          [u + 0.6, length],
        ]
      : [[0, length]])
      wall.face(
        [
          [l, y - 0.025, 0.126],
          [r, y - 0.025, 0.126],
          [r, y + 0.025, 0.126],
          [l, y + 0.025, 0.126],
        ],
        [0, 0, 1]
      );

  b.use(PLASTER);
  wall.surround(pane, 0.17, 0.12);
  wall.block([0, length], [LEDGE - 0.02, LEDGE + 0.12], 0.2);
  wall.block([0, length], [5.2, 5.36], 0.14);
  wall.moulding(
    [-0.1, length],
    [
      [0, top - 1],
      [0.1, top - 1],
      [0.1, top - 0.45],
      [0.4, top - 0.28],
      [0.4, top - 0.14],
      [0, top + 0.02],
    ]
  );
  wall.glaze(glass, pane, { v: 0.08, across: 1, lit: 0.5 });
  b.use(WHITE);
  bars(wall, pane.u, pane.y, { across: 3, up: 4, v: 0.11 });

  b.use(PIPE);
  b.sides = 6;
  b.cylinder(wall.at([pipe, DOWN, 0.26]), wall.at([pipe, top - 1, 0.2]), 0.06);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();

  const front = new Elevation(b, [6, -9.9], [-10.7, -2.4]);
  const east = new Elevation(b, [10.7, 0.7], [6, -9.9]);
  const west = new Elevation(b, [-10.7, -2.4], [-6, 8.2]);

  base(front, glass);
  upper(front, glass);
  clock(front);

  for (const [wall, ends] of [
    [front, [0.66, 0.66]],
    [east, [0, 0.1]],
    [west, [0.1, 0]],
  ] as const)
    eaves(wall, ends);

  quoins(front, 0, 1);
  quoins(front, front.length, -1);
  quoins(east, east.length, -1);
  quoins(west, 0, 1);

  // Round the two ends the base and a window or two go on, over the wings.
  for (const [wall, bays, far] of [
    [east, [9.1], [6, 11.62]],
    [west, [2.7], [0, 4.6]],
  ] as const) {
    b.use(PLASTER);
    wall.block(far, [DOWN, LEDGE], 0.2);
    wall.block(far, [LEDGE, LEDGE + 0.24], 0.36);

    for (const u of bays) dressed(wall, u, 0.66, WINDOW);
  }

  wing(new Elevation(b, [13.2, -9], [7.5, -6.5]), glass, 4.95, 7.42, 1.6);
  wing(new Elevation(b, [-9.3, 0.7], [-12.1, 1.9]), glass, 1.35, 8.12, 2.5);

  return { solid: b.build(), glass: glass.build() };
}

export const firthHall: Civic = {
  id: "firthHall",
  name: "Firth Hall, Wellington College",
  osm: 640750417,
  site: [1749222.7, 5426016.2, 23.5],
  gone: [
    // The trees across the front, which were taken for walls.
    {
      outline: [
        [7.3, -8.3],
        [-13.3, -1.2],
        [-15, -9.5],
        [3.2, -17.4],
      ],
      high: 3.8,
    },
  ],
  create,
};
