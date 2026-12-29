import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import {
  barges,
  type Gable,
  gableGlass,
  ruled,
  slopeAt,
  strip,
} from "./chapelParts";
import { type Elevation, type Span } from "./elevation";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// St Anselm's Union Church, Karori, of 1956: a low white church of upright
// boards and battens beside a square blue tower with a white cross the whole
// height of each side, and a lattice of white bars, glazed, down its south.
//
// The street end, its porch, doors, window and sign are off the parish's own
// photo of 2016. The other sides, the letters on the back and all of the sizes
// are off the council's aerial photos of 2022 and 2025.
//
// Guessed: how high the sign stands and just where, worked out from the photo,
// and the doors shut, which the photo has open.

const WHITE = 0xc8c8c8;
const BATTEN = 0xa2a2a2;
const BLUE = 0x6c6c6c;
const CAP = 0x585858;
const PALE = 0x989898;
const RIB = 0x848484;
const TIMBER = 0x6a6a6a;
const PANEL = 0x565656;
const INFILL = 0x868686;
const DARK = 0x464646;
const INK = 0x484848;

const NAVE: Gable = {
  middle: 2.97,
  top: 7.34,
  pitch: 0.354,
  reach: 4.86,
  out: 0.42,
};

/** The tower: a white cross on each blue side, and a low white hipped cap. */
function tower(b: ModelBuilder) {
  const corners: Place[] = [
    [-11.2, 4.65],
    [-11.16, 7.59],
    [-8.38, 7.54],
    [-8.43, 4.6],
  ];

  for (const [i, [l, r, foot, arm]] of [
    [4.46, 7.4, 1.4, 8.62],
    [-11.29, -8.51, 1.2, 8.48],
    [-7.4, -4.46, 5.2, 8.48],
    [8.51, 11.29, 1.6, 8.56],
  ].entries()) {
    const e = ruled(b, corners[i], corners[(i + 1) % 4]);
    const middle = (l + r) / 2;

    b.use(BLUE);
    strip(e, [l - 0.03, r + 0.03], [foot, 9.5], 0.03);
    b.use(WHITE);
    e.block([middle - 0.1, middle + 0.1], [foot, 9.46], 0.07);
    e.block([l - 0.07, r + 0.07], [arm - 0.1, arm + 0.1], 0.075);
    b.use(CAP);
    e.block([l - 0.2, r + 0.2], [9.44, 9.66], 0.2, -0.4);

    const [p, q] = [l - 0.17, r + 0.17].map((u) => e.at([u, 9.66, 0.17]));

    b.use(WHITE);
    b.triangle([-9.8, 8, 6.1], p, q, [-9.79, 10.2, 6.1]);
  }
}

/** Two leaves of a door that folds, in panels. */
function leaves(e: Elevation, [l, r]: Span, [foot, top]: Span, v: number) {
  const { b } = e;
  const wide = (r - l) / 4;

  b.use(TIMBER);
  strip(e, [l, r], [foot, top], v);

  for (let i = 0; i < 4; i++) {
    const u = l + wide * i;

    b.use(DARK);
    strip(e, [u - 0.012, u + 0.012], [foot, top], v + 0.012);
    b.use(PANEL);

    for (let k = 0; k < 4; k++)
      for (const [p, q] of [
        [0.1, 0.46],
        [0.54, 0.9],
      ])
        strip(
          e,
          [u + wide * p, u + wide * q],
          [
            foot + 0.12 + (top - foot - 0.1) * 0.25 * k,
            foot + (top - foot - 0.1) * 0.25 * (k + 1),
          ],
          v + 0.01
        );
  }
}

function porch(b: ModelBuilder) {
  const e = ruled(b, [-13.74, 1.16], [-13.67, 5.35]);

  // The edge of its roof, in two steps.
  b.use(WHITE);

  for (const [p, q, from, to] of [
    [[-13.74, 1.16], [-13.67, 5.35], 0.93, 5.12],
    [[-9.1, 1.08], [-13.74, 1.16], 9.12, 13.72],
    [[-13.67, 5.35], [-11.2, 5.31], -13.72, -11.24],
  ] satisfies [Place, Place, number, number][]) {
    const edge = ruled(b, p, q);

    edge.block([from - 0.08, to + 0.08], [4.88, 5.18], 0.08);
    edge.block([from - 0.03, to + 0.03], [4.66, 4.88], 0.03);
  }

  // Ribbed walls down each side of it, back to the doors.
  const [near, far] = [1.12, 4.78];
  const back = -2.56;

  b.use(PALE);
  e.block([near - 0.07, near + 0.05], [1.5, 4.7], -0.18, -4.5);
  e.block([far - 0.05, far + 0.07], [1.5, 4.7], -0.18, -2.5);
  e.face(
    [
      [near + 0.05, 1.5, back],
      [4.45, 1.5, back],
      [4.45, 4.7, back],
      [near + 0.05, 4.7, back],
    ],
    [0, 0, 1]
  );
  b.use(RIB);

  for (let v = -0.42; v > -2.4; v -= 0.2)
    for (const [u, way] of [
      [near + 0.056, 1],
      [far - 0.056, -1],
      [near - 0.076, -1],
      [far + 0.076, 1],
    ])
      e.face(
        [
          [u, 1.5, v],
          [u, 1.5, v - 0.03],
          [u, 4.7, v - 0.03],
          [u, 4.7, v],
        ],
        [way, 0, 0]
      );

  b.use(WHITE);
  leaves(e, [1.5, 4.1], [2.02, 4.42], back + 0.03);
  b.use(PALE);

  for (const u of [1.44, 4.1])
    e.block([u, u + 0.08], [1.9, 4.5], back + 0.08, back);

  e.block([1.44, 4.18], [4.42, 4.52], back + 0.08, back);
  e.block([1.2, 4.7], [1.5, 2.02], back + 0.3, back);

  // The lamp under its corner.
  b.use(0x808080, 0xffffff);
  e.block([1.42, 1.6], [4.42, 4.6], -0.3, -0.48);
}

function street(b: ModelBuilder, glass: PaneBuilder) {
  const e = ruled(b, [-9.43, -1.7], [-9.36, 4.62]);
  const [l, jamb, r] = [-1.88, 1.14, 4.48];

  b.use(WHITE);
  e.face(
    [
      [l, 1.2, 0.03],
      [jamb, 1.2, 0.03],
      [jamb, slopeAt(NAVE, jamb), 0.03],
      [l, slopeAt(NAVE, l), 0.03],
    ],
    [0, 0, 1]
  );
  strip(e, [jamb, r], [5.1, 7.2], 0.03);
  b.use(BATTEN);

  for (let u = l + 0.3; u < jamb - 0.1; u += 0.3)
    strip(e, [u - 0.02, u + 0.02], [1.2, slopeAt(NAVE, u) - 0.3], 0.04);

  barges(e, NAVE, { wide: 0.26, paint: WHITE, edge: BATTEN, back: 0 });
  b.use(WHITE);
  e.block([jamb - 0.08, jamb + 0.1], [5.1, slopeAt(NAVE, jamb) - 0.2], 0.12);

  gableGlass(e, glass, {
    u: [jamb + 0.12, r],
    sill: 5.62,
    across: 4,
    headAt: (u) => slopeAt(NAVE, u) - 0.36,
    bars: [],
    paint: WHITE,
    half: 0.035,
    glow: 0x90,
  });
}

/** Joints up the boards of a wall, under a top that falls from end to end. */
function battens(
  e: Elevation,
  [l, r]: Span,
  foot: number,
  top: (u: number) => number
) {
  e.b.use(BATTEN);

  for (let u = l + 0.3; u < r - 0.1; u += 0.42)
    strip(e, [u - 0.018, u + 0.018], [foot, top(u)], 0.02);
}

function sides(b: ModelBuilder) {
  const north = ruled(b, [0.93, -2], [-9.19, -1.66]);
  const middle = ruled(b, [14.29, -4.43], [0.85, -4.12]);
  const east = ruled(b, [14.44, 9.46], [14.07, -11.23]);

  battens(north, [-0.99, 9.13], 0, () => 4.36);
  battens(middle, [-5.2, -0.95], -1.4, () => 4.3);
  battens(east, [-9.7, 10.9], -4.4, (u) =>
    u > 4.12 ? 4.4 : 7.2 - Math.abs(u + 2.83) * 0.354
  );

  // The roof's white edges.
  b.use(WHITE);
  north.block([-1.1, 9.3], [5.4, 5.58], 0.14);
  middle.block([-5.2, -0.95], [4.6, 4.78], 0.14);
  barges(
    east,
    { middle: -2.83, top: 7.34, pitch: 0.36, reach: 6.94, out: 0.16 },
    { wide: 0.18, paint: WHITE, edge: BATTEN, back: 0 }
  );
  east.block([4.1, 10.95], [4.3, 4.5], 0.14);

  b.use(INK);
  east.letters("St Anselms", [-2.7, 4.14, 0.1], 0.62, {
    flat: true,
    depth: 0.02,
    weight: 0.15,
  });
}

/** Where a sheet's corners are: its top left, top right, then its foot. */
type Sheet = [Vec, Vec, Vec, Vec];

/** White bars both ways over a sheet of glass, on the slope of a roof. */
function lattice(b: ModelBuilder, [p, q, s, t]: Sheet, across: number) {
  const at = (u: number, v: number, up: number): Vec => {
    const [x, y, z] = [0, 1, 2].map((k) => {
      const [high, low] = [p[k] + (q[k] - p[k]) * u, t[k] + (s[k] - t[k]) * u];

      return high + (low - high) * v;
    });

    return [x, y + up, z];
  };

  const under: Vec = [at(0.5, 0.5, 0)[0], -9, at(0.5, 0.5, 0)[2]];

  const patch = ([l, r]: Span, [top, foot]: Span, up: number) =>
    b.polygon(under, [
      at(l, top, up),
      at(r, top, up),
      at(r, foot, up),
      at(l, foot, up),
    ]);

  const long = Math.hypot(q[0] - p[0], q[2] - p[2]);
  const deep = Math.hypot(t[1] - p[1], t[2] - p[2]);
  const down = Math.max(2, Math.round(deep / 0.62));

  b.use(0x6a6a6a, 0x202020);
  patch([0, 1], [0, 1], 0.05);
  b.use(WHITE);

  for (let i = 0; i <= across; i++) {
    const u = Math.min(Math.max(i / across, 0.03 / long), 1 - 0.03 / long);

    patch([u - 0.035 / long, u + 0.035 / long], [0, 1], 0.09);
  }

  for (let i = 0; i <= down; i++) {
    const v = Math.min(Math.max(i / down, 0.04 / deep), 1 - 0.04 / deep);

    patch([0, 1], [v - 0.045 / deep, v + 0.045 / deep], 0.1);
  }
}

/** The glazed passage down the south side, whose foot steps with the hill. */
function passage(b: ModelBuilder) {
  const south = ruled(b, [-7.7, 11.59], [14.12, 11.05]);
  const west = ruled(b, [-7.86, 7.3], [-7.7, 11.59]);
  const eaves = (u: number) => 4.36 - (u + 7.98) * 0.011;

  const screen = (
    e: Elevation,
    [l, r]: Span,
    foot: number,
    top: (u: number) => number,
    every: number,
    rails: readonly number[]
  ) => {
    b.use(INFILL, 0x343434);
    e.face(
      [
        [l, foot, 0.025],
        [r, foot, 0.025],
        [r, top(r), 0.025],
        [l, top(l), 0.025],
      ],
      [0, 0, 1]
    );
    b.use(WHITE);

    const n = Math.round((r - l) / every);

    for (let i = 0; i <= n; i++) {
      const u = l + ((r - l) * i) / n;

      e.block([u - 0.03, u + 0.03], [foot, top(u)], 0.09, 0.02, "upright");
    }

    for (const y of [foot + 0.04, ...rails])
      if (y < Math.min(top(l), top(r)))
        e.block([l, r], [y - 0.035, y + 0.035], 0.08, 0.02);
  };

  for (const [l, r, foot] of [
    [-7.98, 1.3, 2.02],
    [1.3, 6, 1.62],
    [6, 13.84, 1.2],
  ]) {
    screen(south, [l, r], foot, eaves, 0.545, [2.24, 3.02, 3.8]);
    b.use(DARK);
    strip(south, [l, r], [-0.8, foot], 0.02);
  }

  const slope = (u: number) => 5.42 - (u - 7.75) * 0.3;

  screen(west, [7.78, 11.29], 2.2, slope, 0.3, [3, 3.8]);
  b.use(WHITE);
  south.block([-8.05, 13.9], [4.2, 4.4], 0.14);
  west.block([11.15, 11.33], [1.2, 4.4], 0.1);

  lattice(
    b,
    [
      [-7.75, 5.43, 8.15],
      [1, 5.34, 7.95],
      [1, 4.31, 11.36],
      [-7.7, 4.41, 11.57],
    ],
    11
  );
  lattice(
    b,
    [
      [1, 4.79, 9.82],
      [13.9, 4.68, 9.62],
      [13.9, 4.17, 11.05],
      [1, 4.31, 11.36],
    ],
    17
  );
}

/** The board by the road, that faces it. */
function notice(b: ModelBuilder) {
  const e = ruled(b, [-22.4, 5], [-22.36, 6.4]);
  const middle = 5.32;

  b.use(0x8c8c8c);

  for (const u of [-0.42, 0.42])
    e.block([middle + u - 0.05, middle + u + 0.05], [1.6, 4.9], -0.05, -0.15);

  b.use(INK);
  e.block([middle - 0.66, middle + 0.66], [4.76, 5.74], 0, -0.05);
  b.use(WHITE);
  strip(e, [middle - 0.635, middle + 0.635], [4.785, 5.715], 0.006);
  b.use(INK);

  for (const [text, y, size] of [
    ["St Anselms", 5.5, 0.13],
    ["Union Church", 5.32, 0.13],
    ["Sunday Service", 5.2, 0.07],
    ["and", 5.11, 0.07],
    ["Sunday School - 10am", 5.02, 0.07],
    ["www.stanselms.org.nz", 4.88, 0.06],
  ] as const)
    e.letters(text, [middle, y, 0.02], size, {
      flat: true,
      depth: 0.01,
      weight: 0.18,
    });
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();

  tower(b);
  porch(b);
  street(b, glass);
  sides(b);
  passage(b);
  notice(b);

  return { solid: b.build(), glass: glass.build() };
}

export const stAnselmsKarori: Civic = {
  id: "stAnselmsKarori",
  name: "St Anselm’s Union Church, Karori",
  osm: 326832283,
  site: [1744196.2, 5427942.8, 151.5],
  create,
};
