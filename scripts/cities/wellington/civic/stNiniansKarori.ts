import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import {
  bar,
  barges,
  clad,
  type Gable,
  gableGlass,
  gableWall,
  light,
  oblong,
  over,
  rim,
  ruled,
  slopeAt,
  spanOf,
  strip,
} from "./chapelParts";
import { type Elevation, type Opening, type Span } from "./elevation";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// St Ninian's Uniting Church, Karori: a tall white tent of a church behind a
// low flat-roofed front, with the brick hall that came before it at its north
// end and a great dark Celtic cross of carved timber in the forecourt.
//
// The street front, the grid of its window and the cross are off the parish's
// own photo. The far gable with a cross on it, the glazed gable on the south
// side, the back and the hall's front are off the council's aerial photos of
// 2022.
//
// Guessed: just where in the forecourt the cross stands, worked out from the
// photo, and its carving, which is left out.

const WHITE = 0xc8c8c8;
const EDGE = 0x565656;
const FRAME = 0xb4b4b4;
const BLUE = 0x6c6c6c;
const JOINT = 0x5a5a5a;
const PLASTER = 0x949494;
const PALE = 0xa0a0a0;
const TILES = 0x969696;
const GAP = 0x808080;
const BRICK = 0x5e5e5e;
const TIMBER = 0x3c3c3c;
const MARK = 0x9c9c9c;
const BLIND = 0x8a8a8a;

const TENT: Gable = {
  middle: -8.86,
  top: 15.42,
  pitch: 2.16,
  reach: 5.62,
  out: 0.4,
};

/** Where the low front's wall is. */
const FRONT: [Place, Place] = [
  [13.99, 11.98],
  [6.35, -9.69],
];

function tent(b: ModelBuilder, glass: PaneBuilder) {
  const e = ruled(b, [8.62, 12.31], [4.92, 1.83]);
  const low = 3.2;

  b.use(WHITE);
  gableWall(
    e,
    { ...TENT, top: TENT.top - 0.12 },
    [TENT.middle - 5.55, TENT.middle + 5.5],
    low,
    0.03
  );
  barges(e, TENT, { wide: 0.34, paint: WHITE, edge: EDGE, back: 0.03 });

  const half = 2.33;
  const shoulder = 8.66;

  gableGlass(e, glass, {
    u: [TENT.middle - half, TENT.middle + half],
    sill: 3.92,
    across: 4,
    headAt: (u) =>
      shoulder + (1 - Math.abs(u - TENT.middle) / half) * (13.45 - shoulder),
    bars: [5.06, 6.24, 7.44, 8.64, 9.88, 11.1, 12.3],
    paint: FRAME,
    half: 0.035,
    glow: 0x90,
  });

  // The pale panes along its foot.
  b.use(PALE, 0x3a3a3a);

  for (let i = 0; i < 4; i++) {
    const u = TENT.middle - half + (i * half) / 2;

    strip(e, [u + 0.06, u + half / 2 - 0.06], [3.98, 5], 0.092);
  }

  // The far end, blank but for a ringed cross.
  const west = ruled(b, [-14.25, 8.6], [-10.56, 19.07]);
  const back: Gable = { ...TENT, middle: 8.86 };

  b.use(WHITE);
  gableWall(west, { ...back, top: back.top - 0.12 }, [3.4, 14.4], low, 0.03);
  barges(west, back, { wide: 0.34, paint: WHITE, edge: EDGE, back: 0.03 });
  b.use(MARK);
  west.block([8.5, 8.72], [6.4, 9.24], 0.09, 0.02);
  west.block([7.78, 9.44], [8.18, 8.4], 0.088, 0.02);
  ring(west, [8.61, 8.29], 0.68, 0.1, 0.085, 0.02);

  // A smaller glazed gable that looks south.
  const south = ruled(b, [-10.56, 19.08], [-5.39, 17.25]);

  const small: Gable = {
    middle: -13.36,
    top: 9.34,
    pitch: 2.16,
    reach: 2.72,
    out: 0.3,
  };

  b.use(WHITE);
  gableWall(south, small, [-16.05, -10.67], 3.42, 0.03);
  barges(south, small, { wide: 0.26, paint: WHITE, edge: EDGE, back: 0.03 });
  gableGlass(south, glass, {
    u: [small.middle - 2.04, small.middle + 2.04],
    sill: 4.12,
    across: 4,
    headAt: (u) => slopeAt(small, u) - 0.76,
    bars: [5.3, 6.46],
    paint: FRAME,
  });
}

/** A flat ring on a wall, `wide` m across its band. */
function ring(
  e: Elevation,
  [u, y]: Span,
  radius: number,
  wide: number,
  v: number,
  back: number
) {
  const line = Array.from({ length: 21 }, (_, i): Span => {
    const angle = (-i / 20) * Math.PI * 2;

    return [u + Math.cos(angle) * radius, y + Math.sin(angle) * radius];
  });

  e.band(line, wide, v, back);
}

/** The low front: the way in, blue boards and white roof edges. */
function low(b: ModelBuilder, glass: PaneBuilder) {
  const e = ruled(b, ...FRONT);

  // White edges to the flat roofs, all round.
  b.use(WHITE);
  e.block([-16.05, 7.1], [2.76, 3.24], 0.16);

  for (const [p, q] of [
    [
      [-14.88, 22.16],
      [13.99, 11.98],
    ],
    [
      [-19.6, 8.78],
      [-14.88, 22.16],
    ],
    [
      [-10.11, 5.43],
      [-19.6, 8.78],
    ],
  ] satisfies [Place, Place][]) {
    const [from, to] = spanOf(p, q);

    ruled(b, p, q).block([from - 0.1, to + 0.1], [3.08, 3.26], 0.14);
  }

  const canopy = ruled(b, [12.74, 8.08], [11.1, -1.58]);

  b.use(WHITE);
  canopy.block([-10.1, -0.27], [2.44, 2.76], 0.05);

  // The office that stands forward under the canopy, blue below its windows.
  const [l, r] = [-12.05, -7.4];
  const out = 1.1;

  b.use(BLUE);
  e.block([l, r], [-1.4, 1.14], out, 0.02);
  b.use(FRAME);
  e.block([l, r], [1.14, 1.22], out + 0.05, 0.02);
  b.use(0x3a3a3a, 0x303030);
  e.block([l + 0.02, r - 0.02], [1.22, 2.46], out - 0.06, 0.02);
  b.use(BLIND, 0x242424);
  strip(e, [l + 0.9, l + 2.2], [1.24, 2.42], out - 0.05);
  strip(e, [r - 0.75, r - 0.1], [1.24, 2.42], out - 0.05);
  b.use(FRAME);

  for (const u of [
    l,
    l + 0.45,
    l + 0.88,
    l + 1.32,
    l + 2.7,
    l + 3.2,
    l + 3.7,
    r,
  ])
    e.block([u - 0.035, u + 0.035], [1.2, 2.46], out, out - 0.06, "upright");

  e.block([l, r], [2.36, 2.46], out, out - 0.06, "hung");
  b.use(JOINT);

  for (let y = -0.2; y < 1.1; y += 0.17)
    strip(e, [l, r], [y, y + 0.02], out + 0.006);

  const doors = oblong([-6.9, -2.55], [-0.36, 2.42]);

  clad(e, glass, [r, 1.12], [-1.4, 2.5], {
    paint: BLUE,
    joint: JOINT,
    every: 0.17,
    holes: [doors],
    frame: FRAME,
    glazing: { across: 5, glow: 0x88 },
  });
  b.use(FRAME);

  for (const u of [-6.03, -5.16, -4.29, -3.42])
    e.block([u - 0.04, u + 0.04], [-0.36, 2.42], 0.08, 0.03, "upright");

  // The big window past the doors, blinds in its top.
  const [from, to] = [1.26, 4.08];

  for (let i = 0; i < 4; i++) {
    const u = from + ((to - from) * i) / 3;

    e.block([u - 0.04, u + 0.04], [0.42, 2.76], 0.08, 0, "upright");
  }

  for (const y of [0.42, 1.28, 2.22])
    e.block([from - 0.04, to + 0.04], [y - 0.04, y + 0.04], 0.07);

  b.use(BLIND, 0x242424);
  strip(e, [from, to], [2.26, 2.76], 0.04);

  // The post at the canopy's corner, and lamps under it.
  b.use(WHITE);
  canopy.block([-0.5, -0.4], [-0.8, 2.46], 0, -0.1);
  b.use(0x808080, 0xffffff);

  for (const u of [-5.6, -4, -2.4])
    e.block([u, u + 0.2], [2.44, 2.47], 1.1, 0.9);

  // The window in the brick at the south end, blinds down.
  const end: Opening = oblong([-14.35, -12.55], [0.95, 2.3]);

  b.use(PALE);
  strip(e, [-14.4, -12.5], [2.3, 2.74], 0.04);
  light(e, glass, end, { across: 3, v: 0.09, glow: 0x40 });
  b.use(FRAME);
  e.surround(end, 0.07, 0.11);
}

/** Pale walls at the back, with their own windows. */
function back(b: ModelBuilder, glass: PaneBuilder) {
  const pale = { paint: PLASTER, frame: FRAME };
  const hall = ruled(b, [-15.65, -11.91], [-11.94, -1.35]);
  const kitchen = ruled(b, [-12.44, -1.18], [-10.11, 5.43]);

  clad(hall, glass, [-16.2, -5.4], [0.55, 3.06], {
    ...pale,
    holes: [
      oblong([-10.1, -9.1], [2.62, 2.98]),
      oblong([-8.35, -7.25], [2.56, 2.98]),
    ],
  });
  clad(kitchen, glass, [-5.2, 1.7], [0.55, 3.06], {
    ...pale,
    holes: [oblong([-3.78, 0.88], [1.36, 2.96])],
    glazing: { across: 7 },
  });

  // The rooms under the church: white between the rows of windows.
  const west = ruled(b, [-19.6, 8.78], [-14.88, 22.16]);

  b.use(WHITE);
  strip(west, [3.95, 13.4], [0.7, 2.1], 0.04);
  strip(west, [3.95, 8.75], [-1.92, -0.72], 0.04);
  strip(west, [11, 13.4], [-1.92, -0.72], 0.04);

  for (const u of [3.95, 6.18, 8.66, 11.04, 13.28])
    west.block([u - 0.02, u + 0.24], [-0.74, 3.08], 0.07);
}

/** The gable of the old hall, with tiles hung in its top. */
function hall(b: ModelBuilder, glass: PaneBuilder) {
  const e = ruled(b, [11.45, -11.41], [8.66, -19.67]);

  const gable: Gable = {
    middle: 11.42,
    top: 8.12,
    pitch: 1.17,
    reach: 4.4,
    out: 0.3,
  };

  barges(e, gable, { wide: 0.24, paint: PALE, edge: BRICK, back: 0 });
  b.use(TILES);
  gableWall(e, { ...gable, top: gable.top - 0.1 }, [8.9, 13.94], 4.98, 0.05);
  b.use(GAP);

  for (let y = 5.2; y < 7.8; y += 0.21) {
    const half = (gable.top - 0.1 - y) / gable.pitch;

    strip(e, [gable.middle - half, gable.middle + half], [y, y + 0.03], 0.056);
  }

  b.use(WHITE);
  e.block([8.6, 14.24], [4.84, 5], 0.12);

  const arch: Opening = { u: [10.78, 12.42], y: [3.16, 4.42], rise: 0.8 };

  light(e, glass, arch, { glow: 0x50, across: 1 });
  b.use(WHITE);
  rim(e, arch, 0.09, 0.1);
  e.block([10.69, 12.51], [3.04, 3.16], 0.14);

  for (const u of [11.33, 11.87])
    e.block([u - 0.03, u + 0.03], [3.16, 4.3], 0.1, 0.04, "upright");
}

/** The dark cross out in front, with its ring, in a bed with a brick edge. */
function forecourt(b: ModelBuilder) {
  // Along the front as the walls are ruled, and out from the middle.
  const at = (u: number, out: number): Place => [
    u * -0.329 + out * 0.944,
    u * -0.944 - out * 0.33,
  ];

  const e = ruled(b, at(-6, 13.5), at(0, 13.5));
  const u = -3.2;

  b.use(TIMBER);
  b.loft(
    [
      [-1.6, 0.34, 0.24],
      [2.6, 0.26, 0.19],
      [4.18, 0.27, 0.17],
    ].map(([y, wide, deep]) => [
      e.at([u - wide, y, -deep]),
      e.at([u + wide, y, -deep]),
      e.at([u + wide, y, deep]),
      e.at([u - wide, y, deep]),
    ])
  );
  e.block([u - 1.16, u + 1.16], [3.2, 3.66], 0.15, -0.15);
  e.face(
    [
      [u - 1.16, 3.2, -0.15],
      [u + 1.16, 3.2, -0.15],
      [u + 1.16, 3.66, -0.15],
      [u - 1.16, 3.66, -0.15],
    ],
    [0, 0, -1]
  );

  for (let i = 0; i < 24; i++) {
    const [p, q] = [i, i + 1].map((k) => {
      const angle = (k / 24) * Math.PI * 2;

      return e.at([
        u + Math.cos(angle) * 0.66,
        3.43 + Math.sin(angle) * 0.66,
        0,
      ]);
    });

    bar(b, p, q, 0.075, at(1, 0));
  }

  const bed = ruled(b, at(-7.2, 15), at(2.6, 15));

  b.use(BRICK);
  bed.block([-7.2, 2.6], [-2.6, 0.02], 0, -0.25);
  over(
    b,
    [at(-7.2, 14.75), at(2.6, 14.75), at(2.6, 14.75), at(-7.2, 14.75)].map(
      ([x, z], i) => [x, i < 2 ? 0.02 : -1.4, z]
    ),
    [-0.944, 0, 0.33]
  );
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();

  tent(b, glass);
  low(b, glass);
  back(b, glass);
  hall(b, glass);
  forecourt(b);

  return { solid: b.build(), glass: glass.build() };
}

export const stNiniansKarori: Civic = {
  id: "stNiniansKarori",
  name: "St Ninian’s Uniting Church, Karori",
  osm: 587376778,
  site: [1745796.6, 5428317.6, 175.5],
  create,
};
