import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, head, type Opening, type Span } from "./elevation";
import type { Place } from "./plan";
import type { Civic } from "./types";

// St Mary's in Karori, a white rough-cast church with a tower, and an entrance
// built on at its west end under an open porch.
//
// The porch, the glazed front behind it, the belfry, the crosses, the red
// timber, the north side and the wall with the name on it are from Tom
// Ackroyd's photos of 2023 on Wikimedia Commons. Where the windows and
// buttresses are, and all of the south side, is off the council's aerial
// photos of 2022. The porch and the tower are made again in full, as they're
// open in life and the council's block has walls there. How far the buttresses
// stand out is guessed, and so is what's in the belfry.

const WHITE = 0xc8c8c8;
const TIMBER = 0x646464;
const TILE = 0x4a4a4a;

/**
 * One wall of the council's block, seen from outside from `start` to `end`.
 * It's measured along from where its side's picture is, which `from` says.
 */
export function wallAt(
  b: ModelBuilder,
  start: Place,
  end: Place,
  from: number
) {
  const [dx, dz] = [end[0] - start[0], end[1] - start[1]];
  const back = from / Math.hypot(dx, dz);

  return new Elevation(b, [start[0] - dx * back, start[1] - dz * back], end);
}

/** One of the block's walls to paint, with a gable's top `over` it. */
export interface Painted {
  start: Place;
  end: Place;
  /** Where it starts on its side's picture, and its height from foot to top. */
  from: number;
  y: Span;
  /** The gable's corners from left to right, along and up. */
  over?: readonly Span[];
  /** The block's own windows and doors, to be left showing. */
  holes?: readonly Opening[];
}

/** Paints walls that the block has too dark, as thin skins over them. */
export function coat(b: ModelBuilder, hex: number, walls: readonly Painted[]) {
  for (const { start, end, from, y, over = [], holes = [] } of walls) {
    const side = wallAt(b, start, end, from);
    const to = side.length;
    b.use(hex);
    side.skin([from, to], y, 0.02, [...holes]);

    if (!over.length) continue;

    side.face(
      [
        [from, y[1], 0.02],
        [to, y[1], 0.02],
        ...over.map(([u, top]) => [u, top, 0.02] as const).toReversed(),
      ],
      [0, 0, 1]
    );
  }
}

/** How high an opening's head is at `u`. */
export function headAt(hole: Opening, u: number) {
  const line = head(hole);
  const i = line.findIndex((p, n) => n > 0 && u <= p[0] + 1e-6);

  if (i < 0) return hole.y[1];
  const [[u0, y0], [u1, y1]] = [line[i - 1], line[i]];

  return u1 - u0 < 1e-6 ? y1 : y0 + ((y1 - y0) * (u - u0)) / (u1 - u0);
}

export interface Leading {
  /** What the glass looks like by day, and what it glows at night. */
  day?: number;
  night?: number;
  /** The lead or the glazing bars, and how wide they are, m. */
  bar?: number;
  thick?: number;
  /** Panes across, and how tall each is, m. */
  across?: number;
  rise?: number;
  /** What's round it: none if it's 0 m wide. */
  frame?: number;
  wide?: number;
  /** How far out the glass is, and its frame past that. */
  v?: number;
  proud?: number;
}

/** A window with any head, of small panes, with a plain surround. */
export function leaded(
  side: Elevation,
  hole: Opening,
  {
    day = 0x3e3e3e,
    night = 0x7c7c7c,
    bar = 0x5c5c5c,
    thick = 0.03,
    across = 2,
    rise = 0.5,
    frame = WHITE,
    wide = 0.09,
    v = 0.035,
    proud = 0.05,
  }: Leading = {}
) {
  const { b } = side;
  const [l, r] = hole.u;
  const [sill, top] = hole.y;
  const spring = top - (hole.rise ?? 0);

  b.use(day, night);

  side.face(
    [[l, sill], [r, sill], ...head(hole).toReversed()].map(
      ([u, y]) => [u, y, v] as const
    ),
    [0, 0, 1]
  );

  b.use(bar);

  for (let i = 1; i < across; i++) {
    const u = l + ((r - l) * i) / across;

    side.face(
      [
        [u - thick / 2, sill, v + 0.012],
        [u + thick / 2, sill, v + 0.012],
        [u + thick / 2, headAt(hole, u + thick / 2), v + 0.012],
        [u - thick / 2, headAt(hole, u - thick / 2), v + 0.012],
      ],
      [0, 0, 1]
    );
  }

  for (let y = sill + rise; y < spring + 0.05; y += rise)
    side.face(
      [
        [l, y - thick / 2, v + 0.012],
        [r, y - thick / 2, v + 0.012],
        [r, y + thick / 2, v + 0.012],
        [l, y + thick / 2, v + 0.012],
      ],
      [0, 0, 1]
    );

  if (!wide) return;
  b.use(frame);
  side.surround(hole, wide, v + proud, 0);

  side.block(
    [l - wide * 1.6, r + wide * 1.6],
    [sill - wide * 1.2, sill],
    v + proud * 1.6
  );
}

/** A round-headed opening, `wide` across, about `u`. */
export const round = (u: number, wide: number, y: Span): Opening => ({
  u: [u - wide / 2, u + wide / 2],
  y,
  rise: wide / 2,
});

/** A buttress about `u`, `out` m deep, that slopes back to the wall above. */
export function buttress(
  side: Elevation,
  u: number,
  wide: number,
  [foot, top]: Span,
  out: number,
  { cap, slope = out }: { cap?: number; slope?: number } = {}
) {
  const span: Span = [u - wide / 2, u + wide / 2];
  side.block(span, [foot, top], out, 0, "upright");

  if (cap !== undefined) side.b.use(cap);
  const lap = cap === undefined ? 0 : 0.05;

  side.moulding(
    [span[0] - lap, span[1] + lap],
    [
      [0, top - lap],
      [out + lap, top - lap],
      [out + lap, top],
      [0, top + slope],
    ]
  );
}

/** A board along a roof's edge from `p` to `q`, hung from its top. */
export function edging(
  b: ModelBuilder,
  p: Vec,
  q: Vec,
  deep: number,
  thick = 0.06
) {
  // Seen from outside, `p` is on the left.
  const length = Math.hypot(q[0] - p[0], q[2] - p[2]);
  const out: Place = [-(q[2] - p[2]) / length, (q[0] - p[0]) / length];

  const near = ([x, y, z]: Vec, down: number): Vec => [
    x + out[0] * 0.015,
    y - down + 0.02,
    z + out[1] * 0.015,
  ];

  b.slab(
    [near(p, 0), near(q, 0), near(q, deep), near(p, deep)],
    [out[0] * thick, 0, out[1] * thick]
  );
}

/** Windows of the same size, from where each starts. */
const row = (starts: readonly number[], wide: number, y: Span): Opening[] =>
  starts.map((u) => ({ u: [u, u + wide], y }));

/** The block's walls: it has them as dark as brick, and they're white. */
const WALLS: readonly Painted[] = [
  // North.
  { start: [21.14, -10.38], end: [16.88, -9.05], from: -0.53, y: [-4, 5.25] },
  { start: [16.07, -13.14], end: [11.87, -11.96], from: 3.55, y: [-4, 3.17] },
  {
    start: [11.69, -12.59],
    end: [3.68, -10.29],
    from: 7.91,
    y: [-4, 3.95],
    over: [
      [7.92, 4.19],
      [11.67, 6.36],
    ],
  },
  {
    start: [5.45, -12.01],
    end: [1.1, -10.68],
    from: 14.05,
    y: [-4, 3.26],
    holes: row([15.58, 16.38], 0.45, [2.48, 3.18]),
  },
  {
    start: [2.17, -8.78],
    end: [-11.87, -4.67],
    from: 18.12,
    y: [-4, 4.14],
    holes: row(
      [
        19.12, 19.88, 20.67, 22.67, 23.47, 24.17, 26.07, 26.97, 27.77, 29.47,
        30.27, 31.07,
      ],
      0.46,
      [2.98, 3.73]
    ),
  },
  { start: [-11.58, -3.64], end: [-20.74, -1.05], from: 32.76, y: [-4, 2.85] },
  { start: [-19.77, 2.38], end: [-23.35, 3.45], from: 42.32, y: [-4, 4.0] },
  // South.
  { start: [-21.33, 10.28], end: [-17.83, 9.24], from: 0, y: [-4, 4.0] },
  { start: [-16.87, 12.69], end: [-7.78, 10.13], from: 3.61, y: [-4, 2.85] },
  {
    start: [-7.87, 11.48],
    end: [8.88, 6.85],
    from: 12.59,
    y: [-4, 4.04],
    holes: row(
      [
        14.18, 14.97, 15.78, 17.67, 18.47, 19.17, 21.07, 21.88, 22.67, 24.67,
        25.47, 26.27,
      ],
      0.45,
      [3.23, 3.98]
    ),
  },
  {
    start: [7.15, 8.25],
    end: [10.86, 7.19],
    from: 27.93,
    y: [-4, 3.21],
    holes: row([29.07, 29.97], 0.46, [2.08, 2.73]),
  },
  {
    start: [9.47, 7.11],
    end: [17.11, 4.8],
    from: 30.47,
    y: [-4, 4.16],
    over: [[34.46, 6.6]],
  },
  {
    start: [19.33, 1.2],
    end: [20.8, 0.75],
    from: 41.57,
    y: [-4, 3.13],
    over: [[41.58, 4.46]],
  },
  { start: [18.58, -1.23], end: [23.29, -2.66], from: 41.52, y: [-4, 5.46] },
  // East and west.
  {
    start: [17.11, 4.8],
    end: [16.52, 2.76],
    from: 0,
    y: [-4, 4.13],
    over: [
      [0.9, 4.13],
      [2.1, 4.93],
    ],
  },
  { start: [20.8, 0.75], end: [20.13, -1.7], from: 2.85, y: [-4, 3.1] },
  {
    start: [23.4, -2.22],
    end: [21.12, -10.38],
    from: 4.96,
    y: [-4, 5.35],
    over: [
      [4.97, 5.56],
      [9.04, 7.35],
    ],
  },
  {
    start: [16.88, -9.05],
    end: [15.64, -13.02],
    from: 13.35,
    y: [-4, 3.2],
    over: [[13.36, 5.11]],
  },
  {
    start: [5.37, -10.77],
    end: [5.02, -11.88],
    from: 18.26,
    y: [-4, 3.14],
    over: [[18.27, 3.67]],
  },
  {
    start: [1.53, -10.82],
    end: [2.17, -8.78],
    from: 0,
    y: [-4, 3.14],
    over: [[2.11, 4.13]],
  },
  // Either side of the porch.
  {
    start: [-20.74, -1.05],
    end: [-19.77, 2.4],
    from: 3.2,
    y: [-4, 2.88],
    over: [[6.77, 4.55]],
  },
  {
    start: [-17.83, 9.3],
    end: [-16.88, 12.69],
    from: 13.95,
    y: [-4, 2.88],
    over: [[13.96, 4.5]],
  },
  {
    start: [-11.86, -4.67],
    end: [-7.63, 10.55],
    from: 2.18,
    y: [-4, 4.17],
    over: [
      [10.08, 7.99],
      [17.95, 4.35],
    ],
  },
  {
    start: [-7.78, 10.13],
    end: [-7.43, 11.36],
    from: 17.53,
    y: [-4, 3.96],
    over: [[17.54, 4.53]],
  },
];

/** A cross standing on `foot`, its arms along `way`. */
export function cross(
  b: ModelBuilder,
  foot: Vec,
  way: Place,
  tall: number,
  { span = tall * 0.55, thick = tall * 0.07, arms = 0.68 } = {}
) {
  const side = new Elevation(
    b,
    [foot[0], foot[2]],
    [foot[0] + way[0], foot[2] + way[1]]
  );

  const half = thick / 2;
  const level = foot[1] + tall * arms;
  side.block([-half, half], [foot[1] - 0.1, foot[1] + tall], half, -half);
  side.block([-span / 2, span / 2], [level - half, level + half], half, -half);
}

const TOP = 14.48;

/** Heights, from metres down a side's picture. */
const up = (low: number, high: number): Span => [TOP - low, TOP - high];

function openPorch(b: ModelBuilder) {
  const west = wallAt(b, [-23.35, 3.45], [-21.33, 10.28], 6.8);
  const [ridge, eaves] = [5.82, 3.93];
  const [middle, half] = [10.34, 4.02];
  const [front, back] = [0.45, -3.73];
  const fall = (ridge - eaves) / half;
  const roof = (d: number) => ridge - Math.abs(d) * fall;

  for (const side of [-1, 1]) {
    const eave = middle + side * half;

    b.use(TILE);

    b.quad(
      west.at([middle, 0, -2]),
      west.at([middle, ridge, front]),
      west.at([eave, eaves, front]),
      west.at([eave, eaves, back]),
      west.at([middle, ridge, back])
    );

    b.use(0x9a9a9a);

    b.quad(
      west.at([middle, 9, -2]),
      west.at([middle, ridge - 0.18, front]),
      west.at([eave, eaves - 0.18, front]),
      west.at([eave, eaves - 0.18, back]),
      west.at([middle, ridge - 0.18, back])
    );

    b.use(TIMBER);

    // Boards along the edges.
    const near = side < 0 ? [eave, middle] : [middle, eave];

    edging(
      b,
      west.at([near[0], roof(near[0] - middle), front]),
      west.at([near[1], roof(near[1] - middle), front]),
      0.26
    );

    const [from, to] = side < 0 ? [back, front] : [front, back];

    edging(
      b,
      west.at([eave, eaves, from]),
      west.at([eave, eaves, to]),
      0.2,
      0.1
    );

    // Purlins, with their ends showing past the frame in front.
    for (const d of [0.9, 1.75, 2.6, 3.45]) {
      const u = middle + side * d;

      west.block(
        [u - 0.05, u + 0.05],
        [roof(d) - 0.4, roof(d) - 0.2],
        front - 0.05,
        back,
        "upright"
      );

      west.block(
        [u - 0.05, u + 0.05],
        [roof(d) - 0.41, roof(d) - 0.4],
        front - 0.05,
        back
      );
    }

    // A pair of rafters in front and another by the glass, and their posts.
    for (const v of [-0.12, -3.4])
      for (const [d, e] of [[0, half + 0.12]]) {
        const [p, q] = [middle + side * d, middle + side * e];

        west.shape(
          [
            [p, roof(d) - 0.4],
            [q, roof(e) - 0.4],
            [q, roof(e) - 0.66],
            [p, roof(d) - 0.72],
          ],
          v + 0.07,
          v - 0.07
        );
      }

    for (const d of [2.3, 3.3]) {
      const u = middle + side * d;
      west.block([u - 0.08, u + 0.08], [-0.6, roof(d) - 0.55], -0.04, -0.2);
      west.face(
        [
          [u - 0.08, -0.6, -0.2],
          [u + 0.08, -0.6, -0.2],
          [u + 0.08, roof(d) - 0.55, -0.2],
          [u - 0.08, roof(d) - 0.55, -0.2],
        ],
        [0, 0, -1]
      );
    }
  }

  // White walls either side of the glazed front, up to the roof.
  const [l, r] = [7.45, 13.25];
  b.use(WHITE);

  for (const [from, to] of [
    [6.78, l],
    [r, 13.95],
  ])
    west.face(
      [
        [from, -1, back + 0.02],
        [to, -1, back + 0.02],
        [to, roof(to - middle) - 0.1, back + 0.02],
        [from, roof(from - middle) - 0.1, back + 0.02],
      ],
      [0, 0, 1]
    );

  // Glass up to the roof, over doors in the middle.
  const v = back + 0.05;
  b.use(0x3c3c3c, 0x8a8a8a);

  west.face(
    [
      [l, -1, v],
      [r, -1, v],
      [r, roof(r - middle) - 0.18, v],
      [middle, ridge - 0.18, v],
      [l, roof(l - middle) - 0.18, v],
    ],
    [0, 0, 1]
  );

  b.use(TIMBER);
  const floor = 0.32;

  for (const u of [l, 8.45, 9.2, 11.48, 12.23, r])
    west.block(
      [u - 0.08, u + 0.08],
      [floor - 0.6, roof(u - middle) - 0.18],
      v + 0.14,
      v
    );

  west.block([middle - 0.07, middle + 0.07], [2.8, ridge - 0.2], v + 0.14, v);
  west.block([9.2, 11.48], [2.72, 2.95], v + 0.16, v);

  for (const [from, to] of [
    [l, 9.2],
    [11.48, r],
  ]) {
    west.block([from, to], [1.55, 1.75], v + 0.12, v);
    west.block([from, to], [floor - 0.6, floor + 0.2], v + 0.12, v);
  }

  // The doors stand open, against the glass at each side.
  for (const [from, to] of [
    [9.26, 9.75],
    [10.93, 11.42],
  ]) {
    b.use(TIMBER);
    west.block([from, to], [floor, 2.7], v + 0.5, v);
    b.use(0x747474, 0x909090);
    west.block([from + 0.12, to - 0.12], [floor + 0.3, 2.5], v + 0.52, v + 0.5);
  }
}

function belfryTower(b: ModelBuilder) {
  const corners: Place[] = [
    [15.96, 2.93],
    [19.51, 1.86],
    [18.38, -1.93],
    [14.82, -0.86],
  ];

  const [foot, sill, plate] = [-5.4, 11.75, 14.42];

  const faces = corners.map((corner, i) => {
    const side = new Elevation(b, corner, corners[(i + 1) % 4]);
    const { length } = side;
    b.use(WHITE);

    side.face(
      [
        [0, foot, 0],
        [length, foot, 0],
        [length, sill, 0],
        [0, sill, 0],
      ],
      [0, 0, 1]
    );

    // Five posts between a beam that sticks out and the eaves.
    b.use(TIMBER);
    side.block([-0.16, length + 0.16], [sill, sill + 0.24], 0.16, -0.2);

    for (let n = 0; n < 5; n++) {
      const u = 0.1 + ((length - 0.2) * n) / 4;
      side.block([u - 0.09, u + 0.09], [sill - 0.14, plate], 0.05, -0.13);
      side.block([u - 0.07, u + 0.07], [sill - 0.16, sill + 0.1], 0.24, 0);
    }

    side.block([0, length], [sill + 1.05, sill + 1.22], 0.02, -0.1);
    side.block([0, length], [plate - 0.2, plate], 0.02, -0.12);

    // Rafters' ends under the eaves.
    for (let n = 0; n < 9; n++) {
      const u = -0.4 + ((length + 0.8) * n) / 8;
      side.block([u - 0.04, u + 0.04], [plate + 0.02, plate + 0.14], 0.7, 0);
    }

    return side;
  });

  // A floor, and the bell's frame, against the sky.
  b.use(0x3e3e3e);
  const [p, q, r, s] = corners.map(([x, z]): Vec => [x, sill + 0.02, z]);
  b.quad([17, 0, 0.5], p, q, r, s);
  b.use(TIMBER);
  b.box([16.2, sill, 0.3], [16.36, sill + 1.5, 0.46]);
  b.box([17.9, sill, 0.3], [18.06, sill + 1.5, 0.46]);
  b.box([16.2, sill + 1.4, 0.3], [18.06, sill + 1.56, 0.46]);

  // The roof, low and wide.
  const middle: Vec = [17.17, 16.2, 0.5];

  const eave = corners.map(([x, z]): Vec => {
    const [dx, dz] = [x - middle[0], z - middle[2]];

    return [middle[0] + dx * 1.36, 14.56, middle[2] + dz * 1.36];
  });

  eave.forEach((corner, i) => {
    const next = eave[(i + 1) % 4];
    b.use(TILE);
    b.triangle([middle[0], 0, middle[2]], corner, next, middle);
    b.use(0x5a5a5a);

    b.triangle([middle[0], 30, middle[2]], corner, next, [
      middle[0],
      14.75,
      middle[2],
    ]);
    b.use(TIMBER);
    edging(b, corner, next, 0.12, 0.05);
  });

  b.use(WHITE);
  cross(b, middle, [0.96, -0.28], 1.65, { span: 0.95 });

  const [south, east, , west] = faces;

  for (const [side, u, y] of [
    [south, 1.14, up(6.75, 5.05)],
    [south, 2.24, up(6.75, 5.05)],
    [south, 1.74, up(11.3, 9.6)],
    [south, 2.24, up(15.4, 14.3)],
    [west, 1.26, up(6.55, 4.95)],
    [west, 2.46, up(6.55, 4.95)],
    [east, 1.26, up(6.7, 5.1)],
    [east, 2.46, up(6.7, 5.1)],
  ] as const)
    leaded(side, round(u, 0.5, y));
}

function northSide(b: ModelBuilder) {
  const vestry = wallAt(b, [21.14, -10.38], [16.88, -9.05], -0.53);
  leaded(vestry, round(2.05, 0.58, up(10.75, 9)));
  b.use(TIMBER);
  vestry.block([-0.5, 3.4], up(13.75, 13.65), 0.06);

  const transept = wallAt(b, [11.69, -12.59], [3.68, -10.29], 7.91);

  for (const u of [10.2, 11.68, 13.12])
    leaded(transept, round(u, 0.62, up(11.75, 9.75)), { rise: 0.4 });

  leaded(transept, round(11.68, 0.36, up(8.95, 8.1)), { rise: 0.3 });
  b.use(TIMBER);
  transept.block([7.95, 14], up(13.42, 13.3), 0.05);

  const chancel = wallAt(b, [16.07, -13.14], [11.87, -11.96], 3.55);
  chancel.block([3.6, 7.85], up(13.42, 13.3), 0.05);

  const nave = wallAt(b, [2.17, -8.78], [-11.87, -4.67], 18.12);

  for (const u of [18.8, 22.2, 25.6, 29, 32.45]) naveButtress(nave, u);
  b.use(TIMBER);
  nave.block([18.15, 32.7], up(13.35, 13.25), 0.04);
}

function naveButtress(side: Elevation, u: number) {
  side.b.use(WHITE);
  buttress(side, u, 0.5, [-2, 2.75], 0.42, { cap: TIMBER, slope: 0.42 });
}

function southSide(b: ModelBuilder) {
  const nave = wallAt(b, [-7.87, 11.48], [8.88, 6.85], 12.59);

  for (const u of [13.5, 17, 20.5, 23.9]) naveButtress(nave, u);

  const aisle = wallAt(b, [7.15, 8.25], [10.86, 7.19], 27.93);

  for (const u of [28.4, 31.1]) naveButtress(aisle, u);

  const transept = wallAt(b, [9.47, 7.11], [17.11, 4.8], 30.47);

  for (const [u, top] of [
    [32.95, 9.75],
    [34.3, 9.6],
    [35.65, 9.75],
  ])
    leaded(transept, round(u, 0.62, up(11.85, top)), { rise: 0.4 });

  b.use(TIMBER);
  transept.block([31.8, 38], up(13.05, 12.93), 0.05);
}

function eastEnd(b: ModelBuilder) {
  // The gable's own wall, behind the trees.
  const gable = wallAt(b, [23.4, -2.22], [21.12, -10.38], 4.96);

  for (const [u, top] of [
    [8.2, 8.25],
    [9, 7.65],
    [9.8, 8.2],
  ])
    leaded(gable, round(u, 0.55, up(9.75, top)), {
      rise: 0.4,
      night: 0x9a9a9a,
    });

  const chancel = wallAt(b, [16.88, -9.05], [15.64, -13.02], 13.35);
  leaded(chancel, round(14.32, 0.45, up(11.4, 10)));
  b.use(TIMBER);
  chancel.block([13.4, 17.4], up(13.1, 13), 0.05);
}

/** The red boards along gables and gutters: from the left, seen from outside. */
const EDGES: [Vec, Vec][] = [
  [
    [15.45, 6.78, -1.05],
    [14.66, 8.11, -3.82],
  ],
  [
    [14.66, 8.11, -3.82],
    [12.27, 4.05, -12.21],
  ],
  [
    [12, 4.05, -13.14],
    [7.93, 6.5, -11.98],
  ],
  [
    [7.93, 6.5, -11.98],
    [3.55, 4.06, -10.72],
  ],
  [
    [-10.2, 8.13, 3.06],
    [-7.87, 4.08, 11.49],
  ],
  [
    [-12.42, 4.07, -4.98],
    [-10.2, 8.13, 3.06],
  ],
  [
    [-7.75, 3.87, 11.92],
    [9.01, 3.85, 7.28],
  ],
  [
    [1.6, 4.05, -9.08],
    [-12.42, 4.07, -4.98],
  ],
  [
    [-19.26, 6.41, 5.86],
    [-17.17, 2.77, 13.25],
  ],
  [
    [-21.3, 2.77, -1.37],
    [-19.26, 6.41, 5.86],
  ],
  [
    [-17.17, 2.77, 13.25],
    [-7.66, 2.77, 10.56],
  ],
  [
    [-11.7, 2.76, -4.07],
    [-21.3, 2.77, -1.37],
  ],
  [
    [23.84, 5.56, -2.35],
    [22.77, 7.4, -6.25],
  ],
  [
    [22.77, 7.41, -6.25],
    [21.55, 5.33, -10.6],
  ],
  [
    [15.93, 3.13, -13.57],
    [11.75, 2.97, -12.39],
  ],
  [
    [9.14, 4.06, 7.73],
    [13.43, 6.86, 6.43],
  ],
  [
    [13.43, 6.86, 6.43],
    [17.73, 4.05, 5.13],
  ],
  [
    [6.8, 3.19, 8.87],
    [11.45, 3.19, 7.55],
  ],
];

/** The low wall by the drive, north of the front. */
function nameWall(b: ModelBuilder) {
  const [from, to] = [1.15, 7.5];
  const way: Place = [-0.277, -0.961];

  // From its left end, as it's read.
  const wall = new Elevation(
    b,
    [-20.74 + way[0] * to, -1.05 + way[1] * to],
    [-20.74 + way[0] * from, -1.05 + way[1] * from]
  );

  b.use(WHITE);
  wall.block([0, wall.length], [-1.5, 2.05], 0.12, -0.12);
  b.use(WHITE);
  wall.face(
    [
      [0, -1.5, -0.12],
      [wall.length, -1.5, -0.12],
      [wall.length, 2.05, -0.12],
      [0, 2.05, -0.12],
    ],
    [0, 0, -1]
  );
  b.use(TIMBER);

  wall.moulding(
    [-0.08, wall.length + 0.08],
    [
      [-0.2, 2.05],
      [0.2, 2.05],
      [0, 2.2],
      [-0.2, 2.05],
    ]
  );

  b.use(0x3c3c3c);
  wall.letters("ST MARY'S ANGLICAN CHURCH", [3.1, 1.2, 0.12], 0.3, {
    depth: 0.03,
    flat: true,
  });
}

function church(b: ModelBuilder) {
  coat(b, WHITE, WALLS);
  openPorch(b);
  belfryTower(b);
  northSide(b);
  southSide(b);
  eastEnd(b);

  b.use(TIMBER);

  for (const [p, q] of EDGES) edging(b, p, q, 0.24);

  nameWall(b);

  // Crosses on the gables.
  const across: Place = [0.277, 0.961];
  const along: Place = [0.961, -0.277];
  b.use(WHITE);
  cross(b, [-19.1, 6.4, 5.82], across, 1.5);
  cross(b, [-10.05, 8.1, 3.02], across, 1.4);
  cross(b, [14.5, 8.1, -3.8], across, 1.3);
  cross(b, [22.6, 7.4, -6.2], across, 1.3);
  cross(b, [7.96, 6.5, -11.85], along, 1.3);
}

export const stMarysKarori: Civic = {
  id: "stMarysKarori",
  name: "St Mary's Anglican Church, Karori",
  osm: 587601636,
  site: [1745988.3, 5428387.9, 186.1],
  gone: [
    // The porch, which is open, and the tower with its belfry.
    {
      outline: [
        [-24.6, 3],
        [-19.6, 1.6],
        [-17.2, 9.9],
        [-22.3, 11.3],
      ],
      high: 6,
    },
    {
      outline: [
        [14, -1.4],
        [18.9, -3],
        [20.5, 2.4],
        [15.6, 3.9],
      ],
      high: 20,
    },
  ],
  create: () => {
    const b = new ModelBuilder();
    church(b);

    return { solid: b.build() };
  },
};
