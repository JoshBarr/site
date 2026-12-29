import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { Elevation, head, type Opening, type Span } from "./elevation";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The St James Theatre on Courtenay Place: Henry Eli White's front of 1912,
// with its two orders of windows between pilasters, its arched gable and the
// balcony over its verandah; and beside it the brick entrance, with fluted
// piers under one wide window and a ribbed canopy edged with bulbs.
//
// The council's 2022 model has the walls, the balcony's floor and the flat of
// both canopies. The rest is measured against it off Beca's photo of the front
// square on, once it was strengthened (2022), and Tony Hisgett's two (2016) on
// Wikimedia Commons, of the front and of the entrance. How far things stand
// out is a guess, helped by two older photos from the side there (2005, 2007).
//
// That model was made while builders had the entrance fenced off, and has a
// plain box standing out past the canopy, 3 m high, which the tiles leave out:
// HOARDED. The entrance's doors are where they really are.

const PAINT = 0x8c8c8c;
const TRIM = 0x9a9a9a;
const SHADE = 0x6e6e6e;
const FRAME = 0x3a3a3a;
const LETTERS = 0x3c3c3c;
const DOORS = 0x3a3a3a;
const VERANDAH = 0x4a4a4a;
const STONE = 0x7a7a7a;
const CASE = 0x707070;
const RENDER = 0x7c7c7c;
const BRICK = 0x5c5c5c;
const FLUTED = 0x4c4c4c;
const PANEL = 0x8c8c8c;
const HOARDING = 0x5a5a5a;
const RIB = 0x5e5e5e;
const SOFFIT = 0x6a6a6a;
const WHITE = 0xd8d8d8;
const LAMP = 0xffffff;
const LAMP_OFF = 0x808080;

const DOWN = -2.4;

/** The theatre's middle, which it's the same either side of. */
const MIDDLE = 16.1;

/** The balcony's floor, and how far out the wall is brought to cut windows in. */
const FLOOR = 5.42;
const FACE = 0.24;

const around = (u: number, half: number): Span => [u - half, u + half];
const both = (u: number) => [u, 2 * MIDDLE - u];

/** Pilasters at the ends, and the pairs of a pilaster and a column. */
const ENDS = [0.52, 4.0].flatMap(both);
const PAIRS = both(12.42);
const COLUMNS = both(13.3);

const UPPER: Span = [10.82, 12.7];
const LOWER: Span = [6.45, 9];
const WINDOWS = [6.48, 10.28].flatMap(both);
const OUTER = both(2.48);
const INNER = both(15.2);

const DOOR: Opening = { u: around(MIDDLE, 0.97), y: [FLOOR, 8.78], rise: 0.8 };

/** The segmental gable's line, over the middle. */
const ARCH = head({ u: around(MIDDLE, 4), y: [15.1, 17.32], rise: 2.22 });

function walls(front: Elevation, glass: PaneBuilder) {
  const { b } = front;

  const holes: Opening[] = [
    ...OUTER.flatMap((u) => [
      { u: around(u, 0.46), y: UPPER },
      { u: around(u, 0.46), y: LOWER },
    ]),
    ...WINDOWS.flatMap((u) => [
      { u: around(u, 0.64), y: UPPER },
      { u: around(u, 0.64), y: LOWER },
    ]),
    ...INNER.map((u): Opening => ({ u: around(u, 0.56), y: UPPER })),
    DOOR,
    ...both(14.33).map((u): Opening => ({
      u: around(u, 0.3),
      y: [6.45, 7.95],
    })),
  ];

  b.use(PAINT);
  front.skin([0.02, front.length - 0.02], [FLOOR, 14.4], FACE, holes);
  front.block([0, 0.02], [FLOOR, 14.4], FACE);
  front.block([front.length - 0.02, front.length], [FLOOR, 14.4], FACE);

  for (const hole of holes) front.glaze(glass, hole, { rise: 1.35, lit: 0.75 });

  // The doors out to the balcony, under their fanlight.
  b.use(DOORS);
  front.block(DOOR.u, [FLOOR, 6.5], 0.15, 0.05);
  front.block(DOOR.u, [7.9, 8.02], 0.16, 0.05);
  front.block(around(MIDDLE, 0.06), [6.5, 7.9], 0.15, 0.05);

  b.use(TRIM);

  // Round the windows upstairs, with a small gable on each, over a shelf on
  // two brackets.
  for (const u of WINDOWS) {
    front.surround({ u: around(u, 0.64), y: UPPER }, 0.2, FACE + 0.1, FACE);
    front.block(around(u, 1.02), [12.98, 13.12], FACE + 0.26, FACE);
    front.shape(
      [
        [u - 1.02, 13.12],
        [u + 1.02, 13.12],
        [u, 13.52],
      ],
      FACE + 0.22,
      FACE
    );
    front.block(around(u, 0.14), [13.3, 13.85], FACE + 0.26, FACE);
    front.moulding(around(u, 1.17), [
      [FACE, 10.02],
      [FACE + 0.38, 10.22],
      [FACE + 0.5, 10.3],
      [FACE + 0.5, 10.44],
      [FACE + 0.42, 10.72],
      [FACE, 10.76],
    ]);

    for (const side of [-0.86, 0.86])
      front.moulding(around(u + side, 0.13), [
        [FACE, 9.55],
        [FACE + 0.14, 9.6],
        [FACE + 0.36, 10.12],
        [FACE, 10.12],
      ]);

    front.surround({ u: around(u, 0.64), y: LOWER }, 0.17, FACE + 0.08, FACE);

    for (const side of [-1, 1])
      front.block(
        around(u + side * 0.98, 0.09),
        [7.9, 9.3],
        FACE + 0.08,
        FACE,
        "upright"
      );
  }

  for (const u of OUTER) {
    front.surround({ u: around(u, 0.46), y: UPPER }, 0.2, FACE + 0.1, FACE);
    front.surround({ u: around(u, 0.46), y: LOWER }, 0.2, FACE + 0.1, FACE);
    front.block(around(u, 0.92), [12.94, 13.12], FACE + 0.24, FACE);
    front.block(around(u, 0.86), [9.3, 9.72], FACE + 0.16, FACE);
    front.block(around(u, 0.98), [9.72, 9.86], FACE + 0.3, FACE);
    front.shape(
      [
        [u - 0.98, 9.86],
        [u + 0.98, 9.86],
        [u, 10.42],
      ],
      FACE + 0.24,
      FACE
    );
    // A blind arch, up into the gable.
    front.block(around(u, 0.92), [13.6, 13.74], FACE + 0.14, FACE);
    front.band(
      head({ u: around(u, 0.62), y: [13.74, 14.36], rise: 0.62 }),
      0.3,
      FACE + 0.16,
      FACE
    );
  }

  // The two over the doors share a frame.
  for (const u of INNER)
    front.surround({ u: around(u, 0.56), y: UPPER }, 0.22, FACE + 0.12, FACE);

  front.block(around(MIDDLE, 1.95), [12.98, 13.3], FACE + 0.14, FACE);
  front.block(around(MIDDLE, 2.1), [13.3, 13.44], FACE + 0.3, FACE);
  front.block(around(MIDDLE, 1.9), [10.6, 10.76], FACE + 0.2, FACE);

  // A broken pediment, its ends rolled into scrolls, over an arch.
  for (const side of [-1, 1]) {
    const line: Span[] = [
      [MIDDLE + side * 2.55, 9.62],
      [MIDDLE + side * 1.75, 9.68],
      [MIDDLE + side * 1.2, 9.92],
      [MIDDLE + side * 0.85, 10.3],
    ];

    front.band(side < 0 ? line : line.toReversed(), 0.17, FACE + 0.3, FACE);
    front.disc(MIDDLE + side * 0.72, 10.2, 0.28, FACE + 0.34, {
      back: FACE,
    });
    front.disc(MIDDLE + side * 0.72, 10.2, 0.13, FACE + 0.36, { sides: 8 });
  }

  front.band(head(DOOR), 0.32, FACE + 0.12, FACE);
  front.band(
    head({
      u: around(MIDDLE, 1.29),
      y: [FLOOR, 9.1],
      rise: 1.12,
    }),
    0.12,
    FACE + 0.2,
    FACE
  );

  for (const side of [-1, 1])
    front.block(
      around(MIDDLE + side * 1.13, 0.16),
      [FLOOR, 7.98],
      FACE + 0.12,
      FACE
    );

  // Between them: cut stone below, and a drop of flowers above.
  for (const u of both(8.38)) {
    for (let y = 6.35; y < 9.3; y += 0.42)
      front.block(around(u, 0.38), [y, y + 0.34], FACE + 0.07, FACE, "upright");

    front.block(around(u, 0.36), [10.9, 13], FACE + 0.05, FACE);
    front.shape(
      [
        [u, 11.15],
        [u + 0.15, 11.7],
        [u + 0.17, 12.5],
        [u, 12.75],
        [u - 0.17, 12.5],
        [u - 0.15, 11.7],
      ],
      FACE + 0.13,
      FACE
    );
  }

  // Lines along it, at the floors.
  for (const [l, r] of [
    [4.45, 11.95],
    [2 * MIDDLE - 11.95, 2 * MIDDLE - 4.45],
  ]) {
    front.block([l, r], [6.05, 6.3], FACE + 0.12, FACE);
    front.block([l, r], [10.62, 10.78], FACE + 0.1, FACE);
    b.use(SHADE);
    front.block([l, r], [9.52, 9.78], FACE + 0.06, FACE);
    b.use(TRIM);
  }
}

function order(front: Elevation) {
  const { b } = front;

  b.use(TRIM);

  for (const u of [...ENDS, ...PAIRS]) {
    front.block(around(u, 0.48), [FLOOR, 6.5], FACE + 0.38, FACE);
    front.block(around(u, 0.42), [6.5, 8.55], FACE + 0.3, FACE, "upright");
    front.block(around(u, 0.45), [8.55, 8.72], FACE + 0.35, FACE);
    front.block(around(u, 0.37), [8.72, 12.85], FACE + 0.24, FACE, "upright");
    front.block(around(u, 0.41), [12.85, 13.32], FACE + 0.32, FACE, "hung");
    front.block(around(u, 0.5), [13.32, 13.5], FACE + 0.4, FACE);

    // Flutes, on the foot of each.
    b.use(SHADE);

    front.row(around(u, 0.3), [6.65, 8.1], FACE + 0.32, 0.17, 0.07);

    b.use(TRIM);
  }

  for (const u of COLUMNS) {
    const v = FACE + 0.4;
    b.sides = 12;
    front.block(around(u, 0.46), [FLOOR, 6.5], FACE + 0.84, FACE);
    b.cylinder(front.at([u, 6.5, v]), front.at([u, 8.6, v]), 0.4);
    b.cylinder(front.at([u, 8.6, v]), front.at([u, 8.76, v]), 0.44);
    b.cylinder(front.at([u, 8.76, v]), front.at([u, 12.9, v]), 0.34);
    b.sides = 8;
    front.block(around(u, 0.42), [12.9, 13.32], FACE + 0.8, FACE);
    front.block(around(u, 0.5), [13.32, 13.5], FACE + 0.9, FACE);
  }
}

/** One length of the cornice, on its brackets. */
function cornice(front: Elevation, [l, r]: Span, out: number) {
  const { b } = front;
  const v = FACE + out;

  b.use(TRIM);
  front.moulding(
    [l, r],
    [
      [FACE, 13.5],
      [v + 0.08, 13.5],
      [v + 0.12, 13.9],
      [v, 13.92],
      [v, 14.42],
      [v + 0.1, 14.66],
      [v + 0.62, 14.7],
      [v + 0.62, 14.84],
      [v + 0.76, 15.06],
      [-0.02, 15.18],
    ]
  );
  b.use(SHADE);
  front.row([l + 0.08, r - 0.08], [14.44, 14.69], v + 0.52, 0.66, 0.24, v);
}

function crown(front: Elevation) {
  const { b } = front;

  const far = (span: Span): Span => [
    2 * MIDDLE - span[1],
    2 * MIDDLE - span[0],
  ];

  for (const [span, out] of [
    [[-0.14, 1.12], 0.32],
    [[3.36, 4.6], 0.32],
    [[4.6, 11.9], 0.05],
    [[11.9, 13.85], 0.5],
  ] as const) {
    cornice(front, [span[0], span[1]], out);
    cornice(front, far([span[0], span[1]]), out);
  }

  cornice(front, [13.85, 2 * MIDDLE - 13.85], 0.05);

  // The wall above, with its name in two panels.
  const panel = (l: number, r: number) => {
    front.block([l, r], [15.4, 15.5], 0.12);
    front.block([l, r], [16.86, 16.96], 0.12);
    front.block([l, l + 0.1], [15.5, 16.86], 0.12);
    front.block([r - 0.1, r], [15.5, 16.86], 0.12);
  };

  b.use(TRIM);
  panel(4.85, 11.3);
  panel(2 * MIDDLE - 11.3, 2 * MIDDLE - 4.85);
  front.moulding(
    [-0.04, front.length + 0.04],
    [
      [0, 17.2],
      [0.16, 17.3],
      [0.2, 17.72],
      [-0.4, 17.72],
    ]
  );

  for (const [places, half, top, out] of [
    [ENDS, 0.4, 18.1, 0.3],
    [both(12.75), 0.78, 18.2, 0.42],
  ] as const)
    for (const u of places) {
      b.use(PAINT);
      front.block(around(u, half), [15.1, top - 0.3], out, -0.4);
      b.use(TRIM);
      front.block(around(u, half + 0.1), [top - 0.8, top - 0.66], out + 0.1, 0);
      front.block(around(u, half + 0.12), [top - 0.3, top], out + 0.12, -0.45);
    }

  b.use(LETTERS);
  front.letters("ST JAMES", [8.2, 15.82, 0.02], 0.74, {
    weight: 0.2,
    flat: true,
  });
  front.letters("THEATRE", [2 * MIDDLE - 8.35, 15.82, 0.02], 0.74, {
    weight: 0.2,
    flat: true,
  });

  // Gables over the ends, and the arch over the middle, all on brackets.
  const reach = FACE + 1;

  for (const u of both(2.26)) {
    const line: Span[] = [
      [u - 2.62, 15.08],
      [u, 16.3],
      [u + 2.62, 15.08],
    ];

    b.use(PAINT);
    front.shape([line[0], line[2], line[1]], 0.3);
    b.use(TRIM);
    front.band(line, 0.24, reach + 0.1);
    b.use(SHADE);

    for (const side of [-1, 1])
      for (const k of [0.14, 0.34, 0.54, 0.74, 0.94]) {
        const [x, y] = [u + side * 2.5 * k, 16.24 - 1.16 * k];
        front.block(around(x, 0.1), [y - 0.24, y], reach - 0.08, 0.3, "hung");
      }
  }

  b.use(PAINT);
  front.shape(
    ARCH.map(([u, y]): Span => [u, y]),
    0.26
  );
  b.use(TRIM);
  front.band(ARCH, 0.42, reach + 0.15);
  front.band(
    ARCH.map(([u, y]): Span => [
      MIDDLE + (u - MIDDLE) * 0.86,
      15.1 + (y - 15.1) * 0.8,
    ]),
    0.12,
    0.36
  );
  b.use(SHADE);

  for (let i = 1; i < 17; i++) {
    const at = (i / 17) * (ARCH.length - 1);
    const j = Math.min(Math.floor(at), ARCH.length - 2);
    const u = ARCH[j][0] + (ARCH[j + 1][0] - ARCH[j][0]) * (at - j);
    const y = ARCH[j][1] + (ARCH[j + 1][1] - ARCH[j][1]) * (at - j);
    front.block(around(u, 0.1), [y - 0.26, y + 0.02], reach, 0.3, "hung");
  }
}

/** The balcony's railing, the verandah below, and the wall behind that. */
function below(front: Elevation) {
  const { b } = front;

  // Each bay's wall as the council's model has it, some further out.
  const bays: [Span, number, Opening[]][] = [
    [[0.02, 4.05], 2.2, [{ u: [1.55, 3.6], y: [DOWN, 2.3] }]],
    [[4.05, 11.95], 1.68, [{ u: [9.4, 11.5], y: [DOWN, 2.3] }]],
    [
      [11.95, 19.95],
      2.4,
      [{ u: around(MIDDLE, 2), y: [DOWN, 2.75], rise: 0.45 }],
    ],
    [[19.95, 27.95], 1.76, [{ u: [20.75, 22.85], y: [DOWN, 2.3] }]],
    [[27.95, 32.1], 2.34, [{ u: [28.55, 30.6], y: [DOWN, 2.3] }]],
  ];

  for (const [span, v, doors] of bays) {
    b.use(STONE);
    front.skin(span, [DOWN, 4.1], v, doors, v - 0.14);
    b.use(DOORS, 0x2c2c2c);

    for (const { u, y } of doors) {
      front.block(u, y, v - 0.1, v - 0.13);
      b.use(FRAME);
      front.block(around((u[0] + u[1]) / 2, 0.04), y, v - 0.06, v - 0.12);
      b.use(DOORS, 0x2c2c2c);
    }

    // Iron railings, over the edge that model has round the balcony.
    b.use(FRAME);
    const edge = v - 0.12;
    front.block(span, [6.5, 6.57], edge + 0.04, edge - 0.04);
    front.row(span, [5.98, 6.5], edge + 0.015, 0.48, 0.035);

    for (const u of [span[0] + 0.1, (span[0] + span[1]) / 2, span[1] - 0.1])
      front.block(around(u, 0.06), [5.98, 6.85], edge + 0.08, edge - 0.06);
  }

  // Cases for posters, lit after dark.
  for (const [span, v] of [
    [[5.5, 7.8], 1.68],
    [[2 * MIDDLE - 7.8, 2 * MIDDLE - 5.5], 1.76],
    [[12.55, 13.3], 2.4],
    [[2 * MIDDLE - 13.3, 2 * MIDDLE - 12.55], 2.4],
  ] as const) {
    b.use(FRAME);
    front.block([span[0], span[1]], [0.35, 1.95], v + 0.08, v);
    b.use(CASE, 0x6c6c6c);
    front.block([span[0] + 0.1, span[1] - 0.1], [0.45, 1.85], v + 0.1, v);
  }

  // The verandah's sloping roof, and its fringe.
  b.use(VERANDAH);
  front.moulding(
    [-0.45, 32.3],
    [
      [4.72, 3.82],
      [4.76, 3.82],
      [4.76, 4.24],
      [2.2, 4.98],
      [1.5, 4.98],
    ]
  );
  front.row([-0.45, 32.3], [3.68, 3.82], 4.76, 0.46, 0.28);
  b.use(LAMP_OFF, LAMP);

  for (const u of [2.5, 7, 12.2, 20, 25.2, 29.7])
    front.block(around(u, 0.14), [3.98, 4.08], 3.5, 3.2);
}

/** The entrance beside it: brick, with one wide window above. */
function entrance(wing: Elevation, glass: PaneBuilder) {
  const { b } = wing;
  const out = 0.92;
  const centre = 10.6;
  const [l, r]: Span = [4.2, 17];
  const wide: Opening = { u: [4.4, 16.8], y: [12.5, 15.7] };

  const three: Opening[] = [
    { u: [5.2, 7.85], y: [6.75, 10] },
    { u: [8.8, 12.4], y: [6.75, 10] },
    { u: [13.35, 16], y: [6.75, 10] },
  ];

  const sides: Opening[] = [
    { u: [1.25, 3.95], y: [6.75, 10] },
    { u: [17.25, 19.95], y: [6.75, 10] },
  ];

  b.use(RENDER);
  wing.skin([0.05, wing.length], [11.15, 16.6], out, [wide], out - 0.2);
  b.use(BRICK);
  wing.skin(
    [0.05, wing.length],
    [6.3, 11.15],
    out,
    [...three, ...sides],
    out - 0.2
  );
  b.use(RENDER);
  wing.block([wing.length - 0.02, wing.length], [5.7, 16.6], out);

  wing.glaze(glass, wide, {
    v: out - 0.12,
    across: 15,
    rise: 0.8,
    lit: 1,
    glow: 0x90,
    behind: 0x58,
  });

  for (const hole of [...three, ...sides])
    wing.glaze(glass, hole, {
      v: out - 0.12,
      across: 4,
      rise: 0.82,
      lit: 1,
      glow: 0x98,
    });

  // The parapet, lower over the middle.
  b.use(RIB);

  for (const span of [
    [-0.02, 7.7],
    [13.2, wing.length + 0.05],
  ] as const) {
    wing.block([span[0], span[1]], [16.45, 16.62], out + 0.1, -0.35);
    wing.block([span[0], span[1]], [16.62, 16.96], out + 0.22, -0.35);
  }

  wing.block([7.7, 13.2], [16.1, 16.6], out + 0.12, -0.35);
  wing.block([l - 0.05, r + 0.05], [15.72, 15.86], out + 0.35, out);

  // The ledge with its scalloped edge, and those of the bays either side.
  b.use(PANEL);
  wing.block([l, r], [12.3, 12.46], out + 0.36, out);
  wing.row([l, r], [12.02, 12.3], out + 0.28, 0.3, 0.26);

  b.use(RENDER);
  wing.block([0.05, l], [11.6, 11.9], out + 0.12, out);
  wing.block([r, wing.length], [11.6, 11.9], out + 0.12, out);

  // Fluted piers between the windows, each with a scroll over it.
  for (const u of [4.68, 8.32, 12.88, 16.52]) {
    b.use(FLUTED);
    wing.block(around(u, 0.46), [6.3, 10.66], out + 0.1, out);

    for (const k of [-0.34, -0.12, 0.12, 0.34])
      wing.block(
        around(u + k, 0.06),
        [6.3, 10.6],
        out + 0.17,
        out + 0.1,
        "upright"
      );

    b.use(PANEL);
    wing.block(around(u, 0.46), [10.8, 11.1], out + 0.12, out);
  }

  // Panels of flowers over the windows.
  for (const { u } of three) {
    b.use(PANEL);
    wing.block(u, [10.12, 10.6], out + 0.08, out);
    b.use(SHADE);
    const n = Math.round((u[1] - u[0]) / 0.46);

    for (let i = 0; i < n; i++)
      wing.disc(
        u[0] + ((i + 0.5) / n) * (u[1] - u[0]),
        10.36,
        0.17,
        out + 0.1,
        { sides: 6 }
      );
  }

  b.use(WHITE, 0x707070);
  wing.letters("ST JAMES THEATRE", [11.95, 11.34, out + 0.02], 0.42, {
    font: "slab",
    weight: 0.13,
    depth: 0.07,
    flat: true,
  });

  // Boards for what's on.
  for (const u of both(0).map((_, i) => (i ? 2 * centre - 2.2 : 2.2))) {
    b.use(FRAME);
    wing.block(around(u, 1.6), [12.45, 15.85], out + 0.24, out);
    b.use(HOARDING, 0x262626);
    wing.block(around(u, 1.54), [12.51, 15.79], out + 0.27, out);
  }

  // The canopy's ribbed edge, up a step in the middle, and its bulbs.
  const edge = (span: Span, [low, high]: Span) => {
    const rib = (high - low) / 3;
    b.use(RIB);
    wing.moulding(span, [
      [4.1, low],
      ...[0, 1, 2].flatMap((i): Span[] => [
        [4.72 + i * 0.1, low + i * rib],
        [4.86 + i * 0.1, low + (i + 0.3) * rib],
        [4.86 + i * 0.1, low + (i + 0.7) * rib],
        [4.74 + i * 0.1, low + (i + 1) * rib],
      ]),
      [4.1, high],
    ]);
    b.use(SOFFIT, 0x303030);
    wing.moulding(
      span,
      [
        [0.7, low - 0.02],
        [4.72, low - 0.02],
      ],
      false
    );
    b.use(LAMP_OFF, 0xe0e0e0);
    const n = Math.round((span[1] - span[0]) / 0.42);

    for (let i = 0; i < n; i++) {
      const u = span[0] + ((i + 0.5) / n) * (span[1] - span[0]);

      wing.face(
        [
          [u - 0.05, low - 0.1, 4.74],
          [u + 0.05, low - 0.1, 4.74],
          [u + 0.05, low, 4.74],
          [u - 0.05, low, 4.74],
        ],
        [0, 0, 1]
      );
    }
  };

  edge([-0.05, l], [4.98, 5.74]);
  edge([l, r], [5.68, 6.46]);
  edge([r, wing.length + 0.4], [4.98, 5.74]);
}

/** The entrance's doors, between the same piers, under the canopy. */
function foyer(wing: Elevation, glass: PaneBuilder) {
  const { b } = wing;
  const out = 0.8;

  const bays: Opening[] = [
    [0.6, 4.22],
    [5.14, 7.86],
    [8.78, 12.42],
    [13.34, 16.06],
    [16.98, 20.6],
  ].map(([l, r]): Opening => ({ u: [l, r], y: [DOWN, 4] }));

  b.use(FLUTED);
  wing.skin([0.05, wing.length], [DOWN, 5], out, bays, out - 0.2);

  for (const bay of bays) {
    wing.glaze(glass, bay, {
      v: out - 0.12,
      across: 4,
      rise: 2.5,
      from: -0.2,
      lit: 1,
      glow: 0xb4,
    });
    b.use(PANEL);
    wing.row(bay.u, [4, 4.3], out + 0.03, 0.45, 0.32);
  }

  b.use(FLUTED);

  for (const u of [4.68, 8.32, 12.88, 16.52])
    wing.block(around(u, 0.46), [DOWN, 5], out + 0.22, out, "upright");
}

/** The hoarding of the years it was being strengthened. */
const HOARDED: Civic["gone"] = [
  {
    outline: [
      [2, -36],
      [-15.35, -48.2],
      [-16.7, -47],
      [-18.2, -40.9],
      [-11.4, -37.8],
      [-4.1, -33.9],
      [0.8, -33.5],
    ],
    high: 3,
  },
];

export const stJames: Civic = {
  id: "st-james",
  name: "St James Theatre",
  osm: 288450695,
  site: [1749020, 5427143.2, 3.5],
  gone: HOARDED,
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    // Both seen from Courtenay Place: the lane's end is to the left.
    const front = new Elevation(b, [30.67, -19.02], [1.33, -32.34]);

    walls(front, glass);
    order(front);
    crown(front);
    below(front);

    const wing = new Elevation(b, [1.04, -31.86], [-18.3, -40.49]);
    entrance(wing, glass);
    foyer(wing, glass);

    return { solid: b.build(), glass: glass.build() };
  },
};
