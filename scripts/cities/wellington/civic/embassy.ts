import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { Elevation, type Opening, type Span } from "./elevation";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The Embassy Theatre, at the end of Courtenay Place: Llewellyn Williams's
// front of 1924, with its cornice, its raised middle under a low gable and
// three palmettes, and its verandah; and the billboards on the wall behind.
//
// The council's 2022 model has the walls and the verandah down Marjoribanks
// Street. The front's measured off three photos on Wikimedia Commons, against
// that model's length and heights: russellstreet's square on (2011),
// lumoplank's and Tom Ackroyd's (2024), which has the ground floor as it is
// now. How far things stand out, and what's in the windows, are guesses. The
// billboards are blank.

const PAINT = 0x9a9a9a;
const TRIM = 0xa8a8a8;
const FASCIA = 0x4c4c4c;
const DECK = 0x787878;
const SOFFIT = 0x969696;
const FRAME = 0x3c3c3c;
const BOARD = 0x4a4a4a;
const GOLD = 0xb0b0b0;
const ROD = 0x5c5c5c;
const LAMP = 0xffffff;
const LAMP_OFF = 0x808080;

/** Below the ground anywhere along it, and the wall's top. */
const DOWN = -2.4;
const TOP = 13.14;

/** The middle, which the front's the same either side of. */
const MIDDLE = 14.95;

/** How far the middle stands out, and the wings. */
const FORWARD = 0.5;
const WING = 0.2;

const around = (u: number, half: number): Span => [u - half, u + half];
const mirrored = ([l, r]: Span): Span => [2 * MIDDLE - r, 2 * MIDDLE - l];

const UPPER: Span = [9.72, 10.86];
const LOWER: Span = [4.85, 7.8];
const WINGS = [1.97, 4.26, 6.55];
const FIVE = [-3.52, -1.76, 0, 1.76, 3.52].map((u) => MIDDLE + u);

function wings(front: Elevation, glass: PaneBuilder) {
  const { b } = front;

  for (const [span, places] of [
    [[-0.04, 8.65], WINGS],
    [mirrored([-0.04, 8.65]), WINGS.map((u) => 2 * MIDDLE - u)],
  ] as const) {
    const holes = places.flatMap((u): Opening[] => [
      { u: around(u, 0.48), y: UPPER },
      { u: around(u, 0.48), y: LOWER },
    ]);

    b.use(PAINT);
    front.skin([span[0], span[1]], [3.3, TOP], WING, holes);

    for (const hole of holes)
      front.glaze(glass, hole, { rise: hole.y[1] > 9 ? 0 : 1.5, lit: 0.5 });

    b.use(TRIM);

    for (const hole of holes) front.surround(hole, 0.14, WING + 0.06, WING);

    for (const u of places)
      front.block(around(u, 0.72), [UPPER[0] - 0.12, UPPER[0]], 0.34, WING);

    const [first, last] = [Math.min(...places), Math.max(...places)];

    front.block([first - 0.75, last + 0.75], [4.68, LOWER[0]], 0.32, WING);
    front.block([first - 0.85, last + 0.85], [11.08, 11.24], 0.3, WING);
  }

  // The cornices, and the wall that stands on them.
  b.use(TRIM);

  for (const [span, ends] of [
    [[-0.75, 8.62], 0],
    [mirrored([-0.04, 8.62]), 1],
  ] as const) {
    front.moulding(
      [span[0], span[1]],
      [
        [WING, 11.42],
        [WING + 0.14, 11.5],
        [WING + 0.62, 11.74],
        [WING + 0.62, 12.02],
        [WING + 0.06, 12.14],
        [WING + 0.06, TOP + 0.04],
        [-0.3, TOP + 0.04],
      ],
      ends === 0 || ends === 1
    );
  }
}

function middle(front: Elevation, glass: PaneBuilder) {
  const { b } = front;
  const span = around(MIDDLE, 6.3);
  const recess: Opening = { u: around(MIDDLE, 4.3), y: [4.62, 11.2] };

  b.use(PAINT);
  front.skin(span, [3.3, 14.1], FORWARD, [recess]);
  front.block([span[0], span[0] + 0.02], [3.3, 14.1], FORWARD);
  front.block([span[1] - 0.02, span[1]], [3.3, 14.1], FORWARD);

  // Two rows of five windows, a panel between them.
  const holes = FIVE.flatMap((u): Opening[] => [
    { u: around(u, 0.52), y: [9.63, 10.73] },
    { u: around(u, 0.52), y: [4.76, 7.62] },
  ]);

  front.skin(recess.u, [recess.y[0], recess.y[1]], 0.24, holes);

  for (const hole of holes)
    front.glaze(glass, hole, {
      rise: hole.y[1] > 9 ? 0 : 0.95,
      lit: 0.9,
      glow: 0xa8,
    });

  b.use(TRIM);

  // Strips with capitals, between them.
  for (const k of [-2.5, -1.5, -0.5, 0.5, 1.5, 2.5]) {
    const u = MIDDLE + k * 1.76;
    front.block(around(u, 0.2), [4.76, 7.2], 0.31, 0.24);
    front.block(around(u, 0.3), [7.2, 7.64], 0.36, 0.24);
    front.block(around(u, 0.24), [9.63, 10.72], 0.31, 0.24);
  }

  front.block(recess.u, [7.86, 8.1], 0.33, 0.24);
  front.block(recess.u, [9.3, 9.5], 0.36, 0.24);
  front.block(recess.u, [10.86, 11.2], 0.34, 0.24);
  front.block(recess.u, [4.62, 4.76], 0.42, 0.24);

  for (const u of FIVE) {
    front.disc(u, 8.7, 0.42, 0.36, { back: 0.24 });
    front.disc(u, 8.7, 0.2, 0.42, { sides: 8, back: 0.36 });
  }

  for (const k of [-2, -1, 0, 1]) {
    const u = MIDDLE + (k + 0.5) * 1.76;
    front.shape(
      [
        [u - 0.09, 8.32],
        [u + 0.09, 8.32],
        [u + 0.17, 9.04],
        [u - 0.17, 9.04],
      ],
      0.34
    );
  }

  // A frame round all of it, and another round that.
  for (const [half, top, wide, out] of [
    [4.3, 11.2, 0.16, 0.14],
    [4.52, 11.42, 0.12, 0.08],
    [5.4, 12.02, 0.34, 0.1],
  ]) {
    for (const side of [-1, 1]) {
      const u = MIDDLE + side * (half + wide / 2);
      front.block(around(u, wide / 2), [4.62, top], FORWARD + out, FORWARD);
    }

    front.block(
      around(MIDDLE, half + wide),
      [top, top + wide],
      FORWARD + out,
      FORWARD
    );
  }

  for (const k of [-2.5, -1.5, -0.5, 0.5, 1.5, 2.5])
    front.disc(MIDDLE + k * 1.82, 13.2, 0.36, FORWARD + 0.08, {
      back: FORWARD,
    });

  // The low gable, and a palmette on its point and at each end.
  front.moulding(around(MIDDLE, 6.02), [
    [FORWARD, 13.92],
    [FORWARD + 0.1, 14.05],
    [FORWARD + 0.12, 14.36],
    [FORWARD + 0.42, 14.46],
    [FORWARD + 0.42, 14.62],
    [-0.45, 14.62],
  ]);

  front.row(
    around(MIDDLE, 5.9),
    [14.1, 14.3],
    FORWARD + 0.17,
    0.42,
    0.21,
    FORWARD
  );
  front.shape(
    [
      [MIDDLE - 6, 14.62],
      [MIDDLE + 6, 14.62],
      [MIDDLE + 6, 14.76],
      [MIDDLE, 15.34],
      [MIDDLE - 6, 14.76],
    ],
    FORWARD + 0.3,
    -0.45
  );

  const palmette = (u: number, y: number, half: number, high: number) => {
    front.shape(
      [
        [u - half * 0.8, y],
        [u + half * 0.8, y],
        [u + half, y + high * 0.42],
        [u + half * 0.72, y + high * 0.78],
        [u, y + high],
        [u - half * 0.72, y + high * 0.78],
        [u - half, y + high * 0.42],
      ],
      0.42,
      0.16
    );
    front.disc(u, y + high * 0.22, half * 0.34, 0.5, { sides: 8, back: 0.42 });
  };

  palmette(MIDDLE, 15.3, 0.56, 1);
  palmette(MIDDLE - 5.6, 14.78, 0.36, 0.95);
  palmette(MIDDLE + 5.6, 14.78, 0.36, 0.95);
}

function verandah(front: Elevation) {
  const { b } = front;
  const out = 4;
  const [l, r] = around(MIDDLE, 6);
  const end = front.length + 0.25;

  const deck = (span: Span, [low, high]: Span, ends = true) => {
    b.use(DECK);
    front.moulding(
      span,
      [
        [out - 0.1, high - 0.06],
        [0, high + 0.12],
      ],
      false
    );
    b.use(SOFFIT, 0x4c4c4c);
    front.moulding(
      span,
      [
        [0, low + 0.12],
        [out - 0.1, low + 0.12],
      ],
      false
    );
    b.use(FASCIA);
    front.moulding(
      span,
      [
        [out - 0.1, low + 0.12],
        [out - 0.1, low],
        [out, low],
        [out + 0.02, low + 0.24],
        [out + 0.12, low + 0.28],
        [out + 0.12, high - 0.16],
        [out + 0.2, high - 0.12],
        [out + 0.2, high],
        [out - 0.1, high],
      ],
      ends
    );
  };

  deck([-2.72, l], [2.78, 3.5]);
  deck([r, end], [2.78, 3.5]);
  // Up a step over the doors, and further out.
  deck([l, r], [3.7, 4.56]);
  b.use(SOFFIT, 0x4c4c4c);

  for (const [u, side] of [
    [l, 1],
    [r, -1],
  ])
    front.face(
      [
        [u, 2.9, 0],
        [u, 2.9, out - 0.1],
        [u + side * 0.7, 3.82, out - 0.1],
        [u + side * 0.7, 3.82, 0],
      ],
      [side, -1, 0]
    );

  b.use(FASCIA);

  for (const u of [l, r])
    front.block([u - 0.1, u + 0.1], [2.78, 4.56], out + 0.2, 0);

  b.use(GOLD, 0xc0c0c0);
  front.letters("EMBASSY", [MIDDLE, 3.86, out + 0.12], 0.66, {
    font: "slab",
    weight: 0.2,
  });

  // The rods it hangs from.
  b.use(ROD);

  for (const u of [0.4, 2.6, 5, 7.6, 11.4, 18.5, 22.3, 24.9, 27.3, 29.5]) {
    const high = u > l && u < r ? 4.5 : 3.45;
    b.cylinder(
      front.at([u, high + 1.75, u > l && u < r ? FORWARD : WING]),
      front.at([u, high, out - 0.3]),
      0.035
    );
  }

  b.use(LAMP_OFF, LAMP);

  for (const k of [-2.5, -1.5, -0.5, 0.5, 1.5, 2.5])
    front.block(around(MIDDLE + k * 1.7, 0.16), [3.7, 3.84], 2.6, 2.28);

  for (const u of [2, 6, 24, 28])
    front.block(around(u, 0.14), [2.8, 2.92], 2.4, 2.12);
}

/** Under the verandah: shopfronts, and the doors between two columns. */
function street(front: Elevation, glass: PaneBuilder) {
  const { b } = front;
  const out = 0.3;

  const doors: Opening = { u: around(MIDDLE, 4.05), y: [-0.95, 2.5] };

  const shops: Opening[] = [
    { u: [1.2, 3.6], y: [-0.45, 2.55] },
    { u: [3.75, 4.85], y: [-1.1, 2.55] },
    { u: [5, 7.2], y: [-0.45, 2.55] },
    { u: [22.6, 24.4], y: [-0.2, 2.55] },
    { u: [24.55, 25.6], y: [-0.85, 2.55] },
    { u: [25.75, 28.9], y: [-0.2, 2.55] },
  ];

  b.use(PAINT);
  front.skin([-0.02, front.length], [DOWN, 3.6], out, [doors, ...shops]);

  for (const shop of shops)
    front.glaze(glass, shop, { lit: 1, glow: 0x90, rise: 2.1, from: -1 });

  front.glaze(glass, doors, {
    across: 8,
    rise: 2.15,
    from: -0.95,
    lit: 1,
    glow: 0xb4,
    behind: 0x40,
  });

  b.use(FRAME);
  front.block(doors.u, [1.2, 1.42], 0.24, 0.05);

  for (const k of [-2, 0, 2])
    front.block(around(MIDDLE + k * 1.01, 0.07), [-0.95, 2.5], 0.2, 0.05);

  // The cases for posters, either side.
  for (const u of [9.6, 2 * MIDDLE - 9.6]) {
    front.block(around(u, 0.48), [0.2, 1.95], out + 0.08, out);
    b.use(0x7a7a7a, 0x9c9c9c);
    front.block(around(u, 0.38), [0.32, 1.83], out + 0.1, out);
    b.use(FRAME);
  }

  b.use(TRIM);

  for (const u of [doors.u[0] - 0.1, doors.u[1] + 0.1]) {
    b.cylinder(front.at([u, DOWN, 0.75]), front.at([u, 3.4, 0.75]), 0.26);
    front.block(around(u, 0.38), [3.2, 3.5], 1.13, 0.3);
    front.block(around(u, 0.36), [DOWN, -0.6], 1.1, 0.3);
  }
}

/** The big wall over the auditorium, which three billboards hang on. */
function behind(back: Elevation) {
  const { b } = back;
  const r = back.length;

  b.use(PAINT);

  for (const u of [0.45, 4.1, 8.3, 12.75, 18.85, 22.4, 26.1, r - 0.4])
    back.block(around(u, 0.32), [13, 22.4], 0.2, -0.3);

  back.block([-0.1, r + 0.1], [22, 22.5], 0.36, -0.2);
  back.block([-0.1, r + 0.1], [17.3, 17.62], 0.2, -0.3);

  for (const span of [
    [1, 12.4],
    [13.2, 18.4],
    [19.3, 29],
  ] as const) {
    b.use(FRAME);
    back.block([span[0], span[1]], [18.1, 21.7], 0.6, -0.3);
    b.use(BOARD, 0x343434);
    back.block([span[0] + 0.14, span[1] - 0.14], [18.24, 21.56], 0.64, 0.58);
  }
}

/** Round the corner the cornice runs on, over windows with frames. */
function corner(side: Elevation) {
  const { b } = side;

  b.use(TRIM);
  side.moulding(
    [0, side.length + 0.2],
    [
      [0, 11.42],
      [0.14, 11.5],
      [0.62, 11.74],
      [0.62, 12.02],
      [0.06, 12.14],
      [0.06, TOP + 0.04],
      [-0.3, TOP + 0.04],
    ]
  );
}

export const embassy: Civic = {
  id: "embassy",
  name: "Embassy Theatre",
  osm: 251575875,
  site: [1749399.4, 5427032.1, 4.6],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    // From Marjoribanks Street to the south end, as it's seen from the west.
    const front = new Elevation(b, [-18.12, -24.8], [-30.3, 2.52]);

    wings(front, glass);
    middle(front, glass);
    verandah(front);
    street(front, glass);
    behind(new Elevation(b, [-11.35, -21.75], [-23.45, 5.4]));
    corner(new Elevation(b, [-11.3, -21.78], [-18.12, -24.8]));

    return { solid: b.build(), glass: glass.build() };
  },
};
