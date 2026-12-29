import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import {
  balustrade,
  course,
  sashes,
  scroll,
  shops,
  turned,
  verandah,
} from "./cubaParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { around, bar, ends, patch } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The Columbia Private Hotel in lower Cuba Street (Joseph McClatchie Dawson,
// 1908), flats now: painted brick with white trimmings, two giant pilasters,
// bowed balconies on either side, and its name along the frieze.
//
// The council's block is behind it, with the two storeys put on its roof
// since. The front is set out from the council's aerial photos (2022), and its
// detail from Tom Ackroyd's of April 2023 and Quilt Phase's on Wikimedia
// Commons. So are the balconies over the car park behind, from the first.
//
// Guessed: how the shops are divided, and what the gate between them is like.

const BRICK = 0x868686;
const TRIM = 0xa4a4a4;
const WORN = 0x909090;
const GROOVE = 0x707070;
const SASH = 0x9a9a9a;
const DARK = 0x4a4a4a;
const BOARD = 0x4e4e4e;

const FACE = 0.3;
const LENGTH = 19.6;
const MIDDLE = 9.8;
const SIDES = [-1, 1];

/** From the middle to that of either side, and to the giant pilasters. */
const WING = 6;
const PILLAR = 2.72;

const STRING = 7.05;
const FRIEZE = 14.2;
const CORNICE = 14.86;
const LEDGE = 15.5;
const TOP = 18.2;

const VERANDAH = 3.3;

const about = (off: number, half: number) => around(MIDDLE + off, half);

const foot = (u: number) => -2 - 0.03 * u;

/** Every window, by floor. */
const ARCHED = SIDES.flatMap((side) =>
  SIDES.map((way): Opening => ({
    u: about(side * WING + way * 1.32, 0.62),
    y: [4.25, 6.62],
    rise: 0.58,
  }))
);

const SECOND = SIDES.flatMap((side) =>
  SIDES.map((way): Opening => ({
    u: about(side * WING + way * 1.32, 0.66),
    y: [7.95, 10.5],
  }))
);

const PAIR = SIDES.map((way): Opening => ({
  u: about(way * 0.66, 0.46),
  y: [8.3, 10.75],
  rise: 0.44,
}));

const THIRD = SIDES.flatMap((side) =>
  [-1.52, 0, 1.52].map((off): Opening => ({
    u: about(side * WING + off, 0.52),
    y: [11.85, 14],
  }))
);

const DOORS = SIDES.map((way): Opening => ({
  u: about(way * 0.62, 0.45),
  y: [11.75, 13.85],
}));

const ATTIC = SIDES.flatMap((side) =>
  SIDES.map((way): Opening => ({
    u: about(side * WING + way * 1.5, 0.48),
    y: [15.72, 17.2],
  }))
);

const EYE: Opening[] = [
  { u: about(0, 0.42), y: [15.72, 17.62], rise: 0.4 },
  { u: about(-0.98, 0.24), y: [15.72, 16.92] },
  { u: about(0.98, 0.24), y: [15.72, 16.92] },
];

function windows(front: Elevation, glass: PaneBuilder) {
  const { b } = front;
  const v = FACE - 0.2;

  for (const hole of ARCHED) {
    sashes(front, glass, hole, { v, paint: SASH, meet: 0.74, across: 2 });
    b.use(TRIM);
    front.surround(hole, 0.24, FACE + 0.07, FACE);
    front.shape(
      [
        [(hole.u[0] + hole.u[1]) / 2 - 0.1, 6.55],
        [(hole.u[0] + hole.u[1]) / 2 + 0.1, 6.55],
        [(hole.u[0] + hole.u[1]) / 2 + 0.16, 6.98],
        [(hole.u[0] + hole.u[1]) / 2 - 0.16, 6.98],
      ],
      FACE + 0.16
    );
  }

  for (const hole of SECOND) {
    sashes(front, glass, hole, { v, paint: SASH, meet: 0.7, across: 2 });
    b.use(TRIM);
    front.surround(hole, 0.2, FACE + 0.07, FACE);
  }

  for (const hole of PAIR) {
    sashes(front, glass, hole, { v, paint: SASH, meet: 0.48 });
    const u = (hole.u[0] + hole.u[1]) / 2;
    b.use(TRIM);
    front.surround(hole, 0.17, FACE + 0.08, FACE);
    front.shape(
      [
        [u - 0.08, 10.7],
        [u + 0.08, 10.7],
        [u + 0.14, 11.12],
        [u - 0.14, 11.12],
      ],
      FACE + 0.18
    );
  }

  for (const hole of [...THIRD, ...DOORS])
    sashes(front, glass, hole, { v, paint: SASH, meet: 0.46 });

  for (const hole of [...ATTIC, ...EYE])
    sashes(front, glass, hole, { v, paint: SASH, meet: hole.rise ? 0 : 0.5 });

  b.use(TRIM);

  for (const hole of ATTIC) front.surround(hole, 0.24, FACE + 0.06, FACE);

  front.surround(EYE[0], 0.24, FACE + 0.1, FACE);

  for (const side of SIDES) {
    front.block(about(side * 1, 0.42), [16.92, 17.12], FACE + 0.1, FACE);
    front.block(about(side * 1.34, 0.12), [LEDGE, 16.92], FACE + 0.07, FACE);
  }
}

/** Three windows as one in either side, and the panel under them. */
function triples(front: Elevation) {
  const { b } = front;

  for (const side of SIDES) {
    const at = side * WING;
    b.use(TRIM);

    for (const [off, half] of [
      [-2.2, 0.16],
      [-0.76, 0.24],
      [0.76, 0.24],
      [2.2, 0.16],
    ])
      front.block(
        about(at + off, half),
        [11.7, 14.02],
        FACE + 0.09,
        FACE,
        "upright"
      );
    front.block(about(at, 2.36), [14, FRIEZE], FACE + 0.12, FACE);
    front.block(about(at, 2.42), [11.68, 11.85], FACE + 0.18, FACE);
    front.block(about(at, 2.3), [10.98, 11.68], FACE + 0.06, FACE);
    b.use(WORN);

    for (const off of [-1.52, 0, 1.52])
      patch(front, about(at + off, 0.6), [11.12, 11.52], FACE + 0.066);
    b.use(TRIM);
    front.block(about(at, 2.42), [10.8, 10.98], FACE + 0.16, FACE);
  }
}

/** A balcony that bows out, with its balusters round it. */
function bow(front: Elevation, at: number) {
  const { b } = front;
  const steps = 10;

  const line = Array.from({ length: steps + 1 }, (_, i): Place => {
    const t = (i / steps) * 2 - 1;

    return front.place(
      MIDDLE + at + t * 2.55,
      FACE + 0.16 + 0.9 * Math.sqrt(1 - t * t * 0.94)
    );
  });

  b.use(TRIM);
  course(b, line, [
    [-0.75, 7.12],
    [-0.4, 7.3],
    [-0.08, 7.5],
    [-0.08, 7.62],
    [0.04, 7.68],
    [0.04, 7.8],
    [-0.9, 7.82],
  ]);
  course(b, line, [
    [-0.22, 7.8],
    [-0.02, 7.8],
    [-0.02, 7.92],
    [-0.22, 7.92],
  ]);
  course(b, line, [
    [-0.26, 8.5],
    [0.02, 8.5],
    [0.02, 8.66],
    [-0.26, 8.66],
  ]);

  for (let i = 1; i < line.length; i++) {
    const wall = new Elevation(b, line[i - 1], line[i]);
    const every = wall.length > 0.45 ? [0.25, 0.75] : [0.5];

    for (const share of every)
      turned(
        wall,
        [wall.length * share, -0.12],
        [
          [7.92, 0.05],
          [8.12, 0.09],
          [8.38, 0.04],
          [8.5, 0.065],
        ],
        [-1, 0, 1]
      );
  }

  // The scrolls that carry it, between its windows and outside them.
  for (const off of [-2.3, 0, 2.3])
    scroll(front, MIDDLE + at + off, [6.3, 7.4], 0.13, 0.62, FACE);
}

/** The little balcony in the middle, and the festoons under it. */
function balcony(front: Elevation) {
  const { b } = front;
  b.use(TRIM);
  front.moulding(about(0, 1.42), [
    [FACE, 11.62],
    [FACE + 0.82, 11.66],
    [FACE + 0.9, 11.8],
    [FACE + 0.96, 11.94],
    [FACE, 11.96],
  ]);
  balustrade(front, about(0, 1.36), [11.94, 12.62], FACE + 0.88, {
    tone: TRIM,
    back: FACE + 0.7,
    every: 0.24,
    behind: GROOVE,
  });

  for (const side of SIDES) {
    const u = MIDDLE + side * 1.3;
    front.block(around(u, 0.05), [12.5, 12.62], FACE + 0.72, FACE);
    front.block(around(u, 0.05), [11.94, 12.06], FACE + 0.72, FACE);
  }

  for (const off of [-1.16, 0, 1.16])
    scroll(front, MIDDLE + off, [10.95, 11.64], 0.12, 0.7, FACE);
  b.use(WORN);

  for (const side of SIDES)
    front.band(
      Array.from({ length: 7 }, (_, i): Span => {
        const t = i / 3 - 1;

        return [MIDDLE + side * 0.58 + t * 0.36, 11.14 + 0.2 * t * t];
      }),
      0.11,
      FACE + 0.06,
      FACE
    );
  b.use(TRIM);
  front.block(about(0, 1.42), [10.86, 10.96], FACE + 0.1, FACE);
  front.block(about(0, 1.24), [8.14, 8.3], FACE + 0.14, FACE);
  b.use(WORN);
  front.block(about(0, 1.2), [7.36, 8.1], FACE + 0.05, FACE);
}

/** The window that stands out over the way in, its glass in three. */
function bay(front: Elevation, glass: PaneBuilder) {
  const { b } = front;

  const line = [
    [-1.28, 0],
    [-0.62, 0.5],
    [0.62, 0.5],
    [1.28, 0],
  ].map(([off, out]) => front.place(MIDDLE + off, FACE + out));

  for (let i = 1; i < line.length; i++) {
    const wall = new Elevation(b, line[i - 1], line[i]);
    const hole: Opening = { u: [0.12, wall.length - 0.12], y: [3.75, 5.75] };
    b.use(TRIM);
    wall.skin([0, wall.length], [VERANDAH, 6.55], 0, [hole], -0.1);
    wall.block([0.14, wall.length - 0.14], [5.95, 6.38], 0.03);
    sashes(wall, glass, hole, { v: -0.08, paint: SASH, meet: 0.68 });
  }

  b.use(TRIM);
  course(b, line, [
    [0, 6.48],
    [0.1, 6.52],
    [0.12, 6.66],
    [-0.7, 6.76],
  ]);
}

/** The two fluted pilasters, on pedestals that have gables of their own. */
function pillars(front: Elevation) {
  const { b } = front;

  for (const side of SIDES) {
    const u = MIDDLE + side * PILLAR;
    const out = FACE + 0.24;
    b.use(TRIM);
    front.block(around(u, 0.62), [VERANDAH, 6.1], FACE + 0.1, FACE, "upright");

    for (const off of [-0.36, 0.36])
      scroll(front, u + off, [5.7, 6.95], 0.16, 0.4, FACE);
    front.block(around(u, 0.6), [STRING, 7.75], out + 0.14, FACE);
    front.block(around(u, 0.76), [7.75, 7.88], out + 0.26, FACE);
    front.shape(
      [
        [u - 0.76, 7.88],
        [u + 0.76, 7.88],
        [u, 8.26],
      ],
      out + 0.24,
      FACE
    );
    front.block(around(u, 0.46), [7.88, 13.62], out, FACE, "upright");
    front.block(around(u, 0.52), [8.1, 8.4], out + 0.06, FACE);
    b.use(GROOVE);

    for (let i = 0; i < 6; i++)
      patch(
        front,
        around(u - 0.34 + i * 0.136, 0.034),
        [8.5, 13.55],
        out + 0.006
      );
    b.use(TRIM);
    front.moulding(around(u, 0.54), [
      [FACE, 13.62],
      [out + 0.06, 13.66],
      [out + 0.06, 13.98],
      [out + 0.14, 14.04],
      [out + 0.14, FRIEZE],
      [FACE, FRIEZE],
    ]);
  }
}

/** Courses of blocks up both ends of it. */
function quoins(front: Elevation) {
  const { b } = front;
  const every = 0.5;

  for (const u of [
    [0, 1.02],
    [LENGTH - 1.02, LENGTH],
  ] satisfies Span[]) {
    b.use(GROOVE);
    patch(front, u, [VERANDAH, 13.75], FACE + 0.02);
    b.use(TRIM);

    for (let y = VERANDAH + 0.2; y < 13.6; y += every)
      front.block(
        u,
        [y + 0.025, Math.min(y + every - 0.025, 13.72)],
        FACE + 0.09,
        FACE
      );
    front.block([u[0] - 0.04, u[1] + 0.04], [13.75, FRIEZE], FACE + 0.16, FACE);
  }
}

function crown(front: Elevation) {
  const { b } = front;
  b.use(WORN);
  front.moulding(
    [0, LENGTH],
    [
      [FACE, FRIEZE - 0.02],
      [FACE + 0.16, FRIEZE],
      [FACE + 0.16, FRIEZE + 0.06],
      [FACE + 0.08, FRIEZE + 0.1],
      [FACE + 0.08, CORNICE],
    ]
  );
  b.use(TRIM);
  front.moulding(
    [-0.12, LENGTH + 0.12],
    [
      [FACE, CORNICE - 0.02],
      [FACE + 0.3, CORNICE],
      [FACE + 0.36, CORNICE + 0.18],
      [FACE + 0.95, CORNICE + 0.2],
      [FACE + 0.95, CORNICE + 0.38],
      [FACE + 1.06, LEDGE - 0.08],
      [FACE + 1.06, LEDGE],
      [FACE, LEDGE + 0.06],
    ]
  );

  // Pairs of long scrolls over the pillars and the ends, small ones between.
  const pairs = [0.5, MIDDLE - PILLAR, MIDDLE + PILLAR, LENGTH - 0.5];

  for (const u of pairs)
    for (const off of [-0.3, 0.3])
      scroll(front, u + off, [FRIEZE - 0.02, CORNICE + 0.19], 0.16, 0.78, FACE);

  for (let i = 1; i < pairs.length; i++) {
    const [l, r] = [pairs[i - 1] + 0.75, pairs[i] - 0.75];
    const n = Math.round((r - l) / 0.56);

    for (let k = 0; k <= n; k++)
      front.moulding(around(l + ((r - l) * k) / n, 0.11), [
        [FACE + 0.3, CORNICE],
        [FACE + 0.62, CORNICE + 0.02],
        [FACE + 0.8, CORNICE + 0.2],
      ]);
  }

  b.use(DARK);

  for (const [text, off, size] of [
    ["COLUMBIA", -WING, 0.4],
    ["PRIVATE", 0, 0.4],
    [".HOTEL.", WING, 0.4],
  ] as const)
    front.letters(text, [MIDDLE + off, FRIEZE + 0.15, FACE + 0.085], size, {
      weight: 0.2,
      depth: 0.03,
      flat: true,
    });

  // The attic: its piers, and a cornice that's higher over the middle.
  for (const u of pairs) {
    b.use(TRIM);
    front.block(around(u, 0.5), [LEDGE, TOP], FACE + 0.12, -0.5);
    b.use(WORN);
    patch(front, around(u, 0.3), [15.95, 17.75], FACE + 0.126);
  }

  b.use(TRIM);

  for (const [l, r, up] of [
    [-0.06, MIDDLE - PILLAR, 0],
    [MIDDLE - PILLAR, MIDDLE + PILLAR, 0.06],
    [MIDDLE + PILLAR, LENGTH + 0.06, 0],
  ]) {
    front.moulding(
      [l, r],
      [
        [FACE, TOP - 0.16 + up],
        [FACE + 0.12, TOP - 0.12 + up],
        [FACE + 0.14, TOP + 0.12 + up],
        [FACE + 0.42, TOP + 0.2 + up],
        [FACE + 0.48, TOP + 0.4 + up],
        [-0.55, TOP + 0.44 + up],
      ]
    );
    front.row(
      [l + 0.6, r - 0.6],
      [TOP + up, TOP + 0.13 + up],
      FACE + 0.24,
      0.2,
      0.11,
      FACE + 0.12
    );
  }

  for (const u of pairs)
    front.moulding(around(u, 0.62), [
      [FACE + 0.12, TOP - 0.16],
      [FACE + 0.26, TOP - 0.1],
      [FACE + 0.28, TOP + 0.14],
      [FACE + 0.56, TOP + 0.22],
      [FACE + 0.62, TOP + 0.46],
      [-0.6, TOP + 0.56],
    ]);
}

/** The storeys on the roof, set back, with a balcony cut in at an angle. */
function above(b: ModelBuilder, glass: PaneBuilder) {
  const wall = new Elevation(b, [-0.2, 18], [7.5, 0.7]);
  const v = 0.3;
  const loggia: Opening = { u: [0.55, 2.9], y: [21.9, 23.15] };
  const gap: Opening = { u: [8.4, 10.4], y: [19, 23.2] };

  const holes: Opening[] = [
    { u: [5.45, 6.85], y: [21.45, 23] },
    { u: [12.1, 13.7], y: [21.45, 23] },
    { u: [16.7, 17.3], y: [21.6, 22.9] },
    { u: [5.45, 6.85], y: [19, 20.3] },
    { u: [12.1, 13.7], y: [19, 20.3] },
    { u: [16.7, 17.3], y: [19, 20.3] },
  ];

  b.use(TRIM);
  wall.skin([0, wall.length], [18.6, 24.1], v, [loggia, gap, ...holes], 0.03);
  ends(wall, [0, wall.length], [18.6, 24.1], v);

  for (const hole of holes) {
    const wide = hole.u[1] - hole.u[0];
    sashes(wall, glass, hole, {
      v: v - 0.12,
      paint: SASH,
      meet: 0,
      grid: [wide > 1 ? 3 : 1, 2],
    });
    b.use(WORN);
    wall.surround(hole, 0.16, v + 0.04, v);
  }

  b.use(DARK);

  for (const hole of [loggia, gap]) patch(wall, hole.u, hole.y, 0.04);
  b.use(TRIM);
  wall.shape(
    [
      [gap.u[0], 20.3],
      [gap.u[1], 21.2],
      [gap.u[1], 22.1],
      [gap.u[0], 21.3],
    ],
    v - 0.04,
    v - 0.2
  );
  wall.block([-0.3, wall.length + 0.3], [23.75, 24.18], 0.62, -0.3);
}

/** Two stacks of round balconies over the car park, open between their walls. */
function behind(b: ModelBuilder) {
  for (const line of [
    [
      [-7.4, -10.5],
      [-8.1, -10],
      [-9.1, -9.2],
      [-9.9, -7.6],
      [-9.8, -6.3],
    ],
    [
      [-11.7, -1.8],
      [-12.5, -1.1],
      [-13.3, 0],
      [-13.8, 1.5],
      [-13.7, 2.8],
    ],
  ] satisfies Place[][]) {
    b.use(DARK);

    for (const y of [
      [12.15, 14.6],
      [8.65, 10.95],
      [4.65, 7.5],
      [-1.4, 3.3],
    ])
      course(b, line, [
        [0.04, y[0]],
        [0.04, y[1]],
      ]);
    b.use(WORN);

    for (const [low, high] of [
      [14.6, 15.62],
      [10.95, 12.15],
      [7.5, 8.65],
      [3.3, 4.65],
    ])
      course(b, line, [
        [0, low],
        [0.14, low],
        [0.14, high],
        [0, high],
      ]);
  }
}

function street(front: Elevation, glass: PaneBuilder) {
  const { b } = front;
  const gate = about(0, 1.35);

  shops(
    front,
    glass,
    [
      { span: [0.7, 7.4], door: [5.9, 6.9], over: 5, seed: 3 },
      { span: [12.2, 18.9], door: [13, 14], over: 5, seed: 8 },
    ],
    { foot, top: 1.75, v: FACE, tone: TRIM, riser: 0.4, frame: DARK }
  );

  // The gate to the flats, and a round lamp on either side of it.
  const ground = foot(MIDDLE);
  b.use(DARK);
  patch(front, gate, [ground, 1.2], FACE + 0.02);
  b.use(0x7a7a7a);

  for (let u = gate[0] + 0.15; u < gate[1]; u += 0.2)
    patch(front, around(u, 0.018), [ground + 0.05, 1.15], FACE + 0.05);

  for (const y of [ground + 0.25, -0.9, 0.6])
    bar(front, gate, [y, y + 0.05], FACE + 0.06, FACE + 0.02);
  b.use(TRIM);
  front.block(about(0, 1.55), [1.2, 1.4], FACE + 0.1, FACE);
  b.use(0x808080, 0xffffff);

  for (const side of SIDES)
    front.disc(MIDDLE + side * 1.8, 0.25, 0.15, FACE + 0.12, {
      sides: 8,
      back: FACE,
    });

  verandah(front, [-0.05, LENGTH + 0.05], {
    out: 3.3,
    edge: [2.72, 3.36],
    soffit: 2.8,
    from: FACE,
    board: BOARD,
    under: 0x8a8a8a,
    rods: [0.35, 5.15, 14.45, 19.25].map((u) => [u, 5.9] as const),
    lamps: [2.6, 6.4, MIDDLE, 13.2, 17],
  });

  // Dark battens across its underside.
  b.use(BOARD);

  for (const u of [3.7, 7.6, 12, 15.9])
    front.face(
      [
        [u - 0.07, 2.79, FACE],
        [u + 0.07, 2.79, FACE],
        [u + 0.07, 2.79, 3.2],
        [u - 0.07, 2.79, 3.2],
      ],
      [0, -1, 0]
    );
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const front = new Elevation(b, [1, 19.4], [9, 1.5]);

  b.use(BRICK);
  front.skin(
    [0, LENGTH],
    [2.05, FRIEZE],
    FACE,
    [...ARCHED, ...SECOND, ...PAIR, ...THIRD, ...DOORS],
    FACE - 0.24
  );
  front.skin([0, LENGTH], [LEDGE, TOP], FACE, [...ATTIC, ...EYE], FACE - 0.24);
  ends(front, [0, LENGTH], [-3, TOP], FACE);
  windows(front, glass);
  triples(front);
  b.use(TRIM);
  front.moulding(
    [0, LENGTH],
    [
      [FACE, STRING - 0.02],
      [FACE + 0.12, STRING],
      [FACE + 0.2, STRING + 0.14],
      [FACE, STRING + 0.2],
    ]
  );

  for (const side of SIDES) bow(front, side * WING);
  b.use(TRIM);
  pillars(front);
  bay(front, glass);
  balcony(front);
  quoins(front);
  crown(front);
  street(front, glass);
  above(b, glass);
  behind(b);

  return { solid: b.build(), glass: glass.build() };
}

export const columbiaHotel: Civic = {
  id: "columbia-hotel",
  name: "Columbia Private Hotel",
  osm: 261293550,
  site: [1748808.1, 5427497.3, 4.2],
  // The council's verandah, a slab.
  gone: [
    {
      outline: [
        [1.15, 19.45],
        [9.15, 1.5],
        [13.2, 3],
        [5, 21.6],
      ],
      high: 4,
    },
  ],
  create,
};
