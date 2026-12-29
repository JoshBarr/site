import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import {
  cross,
  lancet,
  slopeAt,
  strip,
  verge,
  type Gable,
} from "./chapelParts";
import { single } from "./chapelWindows";
import { Elevation, type Span } from "./elevation";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// St Michael and All Angels, Newlands: a small white boarded church with
// pointed windows, a hall along its south side, a square tower with a low
// pointed roof, and a bell in a little gabled cote on the ridge.
//
// The windows, the boards along the gables and the stone at its foot are off
// the council's slanted aerial photos of 2022. The bell cote is off a photo of
// a tūī by a member of the parish, on its blog, which has it behind the bird.
//
// Guessed: the cote's size, from how big its bell looks beside it, and that the
// windows are plain, as no picture of the church from the street turned up.

const WHITE = 0xc0c0c0;
const EDGE = 0x747474;
const STONE = 0x6c6c6c;
const SHINGLE = 0x5a5a5a;
const DARK = 0x3e3e3e;
const BELL = 0x7c7c7c;

/** Walls with pointed windows: each window's middle, width, sill and top. */
const WALLS: {
  wall: [Place, Place];
  windows: [u: number, wide: number, sill: number, top: number][];
}[] = [
  {
    // The tower, to the street.
    wall: [
      [-6.1, -3.93],
      [-6.78, -0.33],
    ],
    windows: [
      [1.34, 0.6, 1.55, 3.05],
      [2.09, 0.6, 1.55, 3.05],
      [2.84, 0.6, 1.55, 3.05],
    ],
  },
  {
    // The porch beside it.
    wall: [
      [-4.84, -5.57],
      [-5.16, -3.75],
    ],
    windows: [[1.2, 0.36, 1.35, 2.42]],
  },
  {
    // Between the tower and the hall.
    wall: [
      [-5.71, -0.12],
      [-6.14, 1.97],
    ],
    windows: [
      [0.95, 0.5, 1.35, 2.42],
      [1.6, 0.5, 1.35, 2.42],
    ],
  },
  {
    wall: [
      [7.83, -3.15],
      [1.55, -4.49],
    ],
    windows: [
      [1.55, 0.42, 1.45, 3],
      [4.8, 0.46, 1.45, 3],
    ],
  },
  {
    wall: [
      [1.53, -4.41],
      [-4.84, -5.57],
    ],
    windows: [
      [0.57, 0.36, 1.45, 2.5],
      [3, 0.4, 1.45, 2.5],
      [4.37, 0.48, 1.45, 2.5],
      [5.07, 0.48, 1.45, 2.5],
    ],
  },
  {
    wall: [
      [17.25, -4.04],
      [8.42, -5.94],
    ],
    windows: [[6.55, 0.42, 1.45, 3]],
  },
];

/** Gables' edges: down from the ridge to the eaves each side, seen from outside. */
const GABLES: [left: Vec, ridge: Vec, right: Vec][] = [
  [
    [1.2, 3.02, -4.98],
    [0.5, 5.98, -1.95],
    [-0.1, 3.36, 0.98],
  ],
  [
    [-8.5, 2.84, 1],
    [-9.28, 4.9, 4.95],
    [-10.08, 2.82, 8.76],
  ],
];

function walls(b: ModelBuilder, glass: PaneBuilder) {
  for (const { wall, windows } of WALLS) {
    const e = new Elevation(b, ...wall);
    b.use(STONE);
    strip(e, [0, e.length], [-3, 0.06], 0.03);

    for (const [u, wide, sill, top] of windows) {
      const hole = lancet(u, wide, [sill, top], wide * 0.75);
      single(e, glass, hole, { v: 0.05, glow: 0x74 });
      b.use(WHITE);
      e.surround(hole, 0.07, 0.07);
      e.block(
        [u - wide / 2 - 0.1, u + wide / 2 + 0.1],
        [sill - 0.07, sill],
        0.11
      );
    }

    b.use(WHITE);

    for (const u of [0, e.length - 0.1])
      e.block([u, u + 0.1], [0.06, 2.6], 0.04, 0, "upright");
  }

  const hall = new Elevation(b, [-8.11, 1.56], [-9.53, 8.44]);
  b.use(STONE);
  strip(hall, [0, hall.length], [-3, 0.18], 0.03);
}

function edges(b: ModelBuilder) {
  for (const [left, ridge, right] of GABLES)
    for (const [p, q] of [
      [left, ridge],
      [ridge, right],
    ]) {
      const e = new Elevation(b, [p[0], p[2]], [q[0], q[2]]);

      const line = (up: number): Span[] => [
        [0, p[1] + up],
        [e.length, q[1] + up],
      ];

      b.use(WHITE);
      verge(e, line(0.02), 0.2, 0.05, -0.02);
      b.use(EDGE);
      verge(e, line(0.07), 0.06, 0.08, -0.06);
    }
}

/** The bell cote, standing across the ridge over the west gable. */
function cote(b: ModelBuilder) {
  // Its front's to the west, the way the ridge runs.
  const [x, z] = [0.95, -1.86];
  const [dx, dz] = [-0.206, 0.979];
  const wide = 1.24;

  const e = new Elevation(
    b,
    [x - (dx * wide) / 2, z - (dz * wide) / 2],
    [x + (dx * wide) / 2, z + (dz * wide) / 2]
  );

  const foot = 5.5;
  const spring = 7.55;
  const half = 0.13;

  const roof: Gable = {
    middle: wide / 2,
    top: 8.7,
    pitch: 1.82,
    reach: 0.7,
    out: 0.36,
  };

  const back = new Elevation(b, e.place(wide, 0), e.place(0, 0));
  b.use(WHITE);

  for (const face of [e, back])
    for (const u of [0, wide - 0.24])
      face.block([u, u + 0.24], [foot, spring], half, 0, "upright");

  // The caps on its posts.
  for (const face of [e, back])
    for (const u of [-0.02, wide - 0.29])
      face.block([u, u + 0.31], [spring - 0.12, spring], half + 0.05);

  // Both faces of its gable, cut away over the bell, and the small three-
  // cornered hole over that.
  const line: Span[] = [
    [0.3, spring],
    [0.42, 7.79],
    [0.82, 7.79],
    [0.94, spring],
  ];

  for (const way of [1, -1]) {
    const v = way * half;

    const plate = (points: Span[]) =>
      e.face(
        points.map(([u, y]): Vec => [u, y, v]),
        [0, 0, way]
      );

    b.use(WHITE);
    const all: Span[] = [[0, spring], ...line, [wide, spring]];

    for (let i = 1; i < all.length; i++) {
      const [p, q] = [all[i - 1], all[i]];
      plate([
        p,
        q,
        [q[0], slopeAt(roof, q[0]) - 0.04],
        [p[0], slopeAt(roof, p[0]) - 0.04],
      ]);
    }

    b.use(DARK);
    e.face(
      [
        [roof.middle - 0.08, 8.03, v + way * 0.01],
        [roof.middle + 0.08, 8.03, v + way * 0.01],
        [roof.middle, 8.18, v + way * 0.01],
      ],
      [0, 0, way]
    );
  }

  b.use(WHITE);

  for (let i = 1; i < line.length; i++) {
    const [p, q] = [line[i - 1], line[i]];

    e.face(
      [
        [p[0], p[1], -half],
        [q[0], q[1], -half],
        [q[0], q[1], half],
        [p[0], p[1], half],
      ],
      [0, -1, 0]
    );
  }

  // Its shingled roof, with a board along each end.
  for (const side of [-1, 1]) {
    const eave = roof.middle + side * roof.reach;
    const low = slopeAt(roof, eave);

    for (const [up, way, paint] of [
      [0.05, 1, SHINGLE],
      [-0.03, -1, WHITE],
    ]) {
      b.use(paint);
      e.face(
        [
          [roof.middle, roof.top + up, roof.out],
          [eave, low + up, roof.out],
          [eave, low + up, -roof.out],
          [roof.middle, roof.top + up, -roof.out],
        ],
        [side * way, way, 0]
      );
    }
  }

  b.use(EDGE);

  for (const face of [e, back])
    verge(
      face,
      [-1, 0, 1].map((k): Span => [
        roof.middle + k * roof.reach,
        slopeAt(roof, roof.middle + k * roof.reach) + 0.06,
      ]),
      0.11,
      roof.out + 0.03,
      roof.out - 0.02
    );

  // The bell, on its bar, and the cross that stands on the roof.
  b.use(DARK);
  e.block([0.2, wide - 0.2], [7.62, 7.68], 0.03, -0.03);
  b.use(BELL);
  b.loft(
    [
      [7.06, 0.27],
      [7.14, 0.22],
      [7.36, 0.17],
      [7.54, 0.14],
      [7.64, 0.05],
    ].map(([y, radius]) =>
      Array.from({ length: 10 }, (_, i): Vec => {
        const turn = (i / 10) * Math.PI * 2;

        return e.at([
          roof.middle + Math.cos(turn) * radius,
          y,
          Math.sin(turn) * radius,
        ]);
      })
    )
  );
  b.use(WHITE);
  cross(e, [roof.middle, roof.top - 0.1, 0], {
    high: 1.82,
    wide: 0.93,
    half: 0.075,
    arm: 0.63,
  });
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();

  walls(b, glass);
  edges(b);
  cote(b);

  return { solid: b.build(), glass: glass.build() };
}

export const stMichaelsNewlands: Civic = {
  id: "stMichaelsNewlands",
  name: "St Michael and All Angels Anglican Church, Newlands",
  osm: 643265872,
  site: [1752578, 5434676.4, 186.4],
  create,
};
