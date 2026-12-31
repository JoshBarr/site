import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { boards, pitched, verge } from "./chapelParts";
import { course, pediment, sashes } from "./cubaParts";
import { type Elevation, head, type Opening, type Span } from "./elevation";
import { around, ends, patch, rim, sheet } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import { downpipe, gutter, lines } from "./suburbParts";
import { shade } from "./upperCubaParts";
import type { Civic } from "./types";

// The former St James' Presbyterian Church of 1899 at 235 Adelaide Road, five
// apartments since 2016: a big timber hall with round-headed windows, a
// pediment at each end, and a tower at its south-east corner under a roof that
// bulges like a cushion.
//
// All of it is modelled. Its plan and its tower's height are the council's
// block's (2022), whose roof is too flat: the hall's own is from LINZ's lidar
// and the photos. All that's left of the block is the gardens' walls on the
// north side. The street front's from Tom Ackroyd's photo on Wikimedia
// Commons (2023), and the tower and the east front from the photos of the
// architects of the apartments, Novak + Middleton. Where the windows are on the
// two long sides is off the council's aerial photos (2022).
//
// Guessed: the tower's north and west sides, taken to be like the two in the
// photos, the small gable over the north side, which is only seen from above,
// and how high the floor is over the garden.

const BOARD = 0xa2a2a2;
const JOINT = 0x808080;
const WHITE = 0xc4c4c4;
const PALE = 0xb2b2b2;
const GREY = 0x686868;
const RED = 0x505050;
const DARK = 0x4a4a4a;
const IRON = 0x6a6a6a;
const RIB = 0x5e5e5e;

const FOOT = -2;

/** The hall's walls on its own lines, metres east and south of the middle. */
const EAST = 10.7;
const SOUTH = 7.52;
const NORTH = -8.52;
const PORCH = -14.8;
const HALL = -11.34;

/** The middle of the street front, and of the east one. */
const STREET = -0.5;
const REAR = -0.95;

const RIDGE = 10.9;
const PITCH = 0.4;

/** The top of the wall over the street doors, and how high they stand. */
const PARAPET = 4.7;
const FLOOR = 0.1;

/** How far down and out the hall's roof comes on its two long sides. */
const EAVE = { north: -9.05, south: 8.05, y: 7.52 };
const TILES = { paint: IRON, line: RIB, ribs: 0.46, under: PALE };

/** The gable over the north side: its middle, half its width, and its top. */
const GABLET = { east: 5.6, half: 4.4, top: 9.4, back: -4.8 };

type Hall = ReturnType<typeof lines>;

const round = (u: number, half: number, [sill, spring]: Span): Opening => ({
  u: around(u, half),
  y: [sill, spring + half],
  rise: half,
});

/** Lapped boards over the block's own wall, with its openings cut. */
function boarded(
  wall: Elevation,
  span: Span,
  y: Span,
  v: number,
  holes: readonly Opening[] = [],
  back = v - 0.12
) {
  wall.b.use(BOARD);
  wall.skin(span, y, v, [...holes], back);
  boards(wall, y, () => span, {
    paint: JOINT,
    every: 0.36,
    v: v + 0.007,
    skip: holes,
  });
}

/** A round-headed window or door: grey boards round it, a white hood over it. */
function framed(
  wall: Elevation,
  glass: PaneBuilder,
  hole: Opening,
  v: number,
  {
    door,
    meet = 0.56,
    wide = 0.17,
    hood = 0.16,
    lit = 0.4,
  }: {
    /** The grey of its doors, if it has them, up to where its arch springs. */
    door?: number;
    meet?: number;
    wide?: number;
    hood?: number;
    lit?: number;
  } = {}
) {
  const { b } = wall;
  const [l, r] = hole.u;
  const middle = (l + r) / 2;
  const half = (r - l) / 2;
  const spring = hole.y[1] - half;
  sashes(wall, glass, hole, {
    v: v + 0.01,
    paint: WHITE,
    meet: door === undefined ? meet : 0,
    frame: 0.06,
    lit,
  });

  // The bars that fan out in its head, and the one they stand on.
  b.use(WHITE);
  const near = v + 0.046;
  patch(wall, hole.u, around(spring, 0.035), near);

  for (const turn of [0.25, 0.5, 0.75]) {
    const [cos, sin] = [
      Math.cos(turn * Math.PI) * half,
      Math.sin(turn * Math.PI) * half,
    ];

    const [du, dy] = [(sin / half) * 0.014, (cos / half) * 0.014];
    sheet(
      wall,
      [
        [middle - du, spring + dy],
        [middle + du, spring - dy],
        [middle + cos + du, spring + sin - dy],
        [middle + cos - du, spring + sin + dy],
      ],
      near
    );
  }

  if (door !== undefined) {
    b.use(door);
    patch(wall, hole.u, [hole.y[0], spring], near);
    b.use(shade(door, 0.78));
    patch(wall, around(middle, 0.012), [hole.y[0], spring], near + 0.006);
    const tall = spring - hole.y[0];

    for (const side of [-1, 1])
      for (const [low, high] of [
        [0.06, 0.3],
        [0.36, 0.62],
        [0.68, 0.94],
      ])
        patch(
          wall,
          around(middle + side * half * 0.5, half * 0.32),
          [hole.y[0] + tall * low, hole.y[0] + tall * high],
          near + 0.006
        );
  }

  b.use(GREY);

  for (const u of [
    [l - wide, l],
    [r, r + wide],
  ] satisfies Span[])
    wall.block(u, [hole.y[0], spring], v + 0.07, v, "upright");
  rim(wall, head(hole), wide, v + 0.07);
  b.use(WHITE);

  const line = head({
    u: [l - wide, r + wide],
    y: [0, hole.y[1] + wide],
    rise: half + wide,
  });

  wall.band(line, hood, v + 0.15, v, false);
}

/** Small blocks in a row under a cornice, off its white soffit. */
function modillions(wall: Elevation, span: Span, y: number, v: number) {
  wall.b.use(WHITE);
  wall.row(span, [y - 0.17, y], v + 0.34, 0.54, 0.18, v);
}

/** The lower part of the street front: the entrance between two porches. */
function porches(l: Hall, b: ModelBuilder, glass: PaneBuilder) {
  const wall = l.wall([PORCH, NORTH], [PORCH, 7.42]);
  const middle: Span = [-4.5, 3.36];
  const v = -0.1;

  const windows = [-2.53, 2.53].map((du) =>
    round(STREET + du, 0.43, [1.3, 2.68])
  );

  const door: Opening = { u: around(STREET, 0.8), y: [FLOOR, 2.34] };
  boarded(wall, middle, [FOOT, PARAPET - 0.1], v, [...windows, door], v - 0.05);

  for (const hole of windows) {
    framed(wall, glass, hole, v, { hood: 0.2, meet: 0.5 });
    b.use(WHITE);

    // The hood's two feet, turned out along the wall.
    for (const [u, side] of [
      [hole.u[0] - 0.37, -1],
      [hole.u[1] + 0.37, 1],
    ])
      wall.block(
        side < 0 ? [u - 0.22, u + 0.2] : [u - 0.2, u + 0.22],
        [2.52, 2.7],
        v + 0.16,
        v
      );
    b.use(GREY);
    wall.block([hole.u[0] - 0.24, hole.u[1] + 0.24], [1.18, 1.3], v + 0.18, v);
  }

  // The doors, in five panels each, between grey piers under a pediment.
  b.use(RED);
  patch(wall, door.u, door.y, v - 0.04);
  b.use(shade(RED, 0.74));
  patch(wall, around(STREET, 0.012), door.y, v - 0.034);

  for (const side of [-1, 1])
    for (let i = 0; i < 5; i++)
      patch(
        wall,
        around(STREET + side * 0.4, 0.28),
        [FLOOR + 0.14 + i * 0.42, FLOOR + 0.44 + i * 0.42],
        v - 0.034
      );

  b.use(GREY);

  for (const side of [-1, 1])
    wall.block(
      around(STREET + side * 0.98, 0.18),
      [FLOOR - 0.1, 2.42],
      v + 0.14,
      v,
      "upright"
    );
  b.use(WHITE);
  wall.block(around(STREET, 1.2), [2.4, 2.9], v + 0.12, v);
  wall.row(around(STREET, 1.24), [2.91, 3], v + 0.3, 0.13, 0.065, v);
  pediment(wall, around(STREET, 1.5), [3, 3.74], {
    v: v + 0.12,
    back: v,
    out: 0.34,
    thick: 0.2,
    tone: GREY,
    field: WHITE,
  });
  b.use(GREY);
  wall.block(around(STREET, 1.5), [2.98, 3.07], v + 0.46, v);
  b.use(DARK);
  wall.block(around(STREET, 0.03), [2.72, 2.8], v + 0.3, v + 0.12);
  b.use(0x808080, 0xffffff);
  wall.disc(STREET, 2.66, 0.1, v + 0.31, { sides: 8, back: v + 0.14 });

  b.use(RED);
  wall.letters("Saint  James", [STREET, 3.9, v + 0.01], 0.52, {
    depth: 0.03,
    weight: 0.2,
    font: "slab",
    flat: true,
  });
  wall.block(middle, [PARAPET - 0.1, PARAPET], v + 0.16, v - 0.2);

  // The porches at the two sides, each with a small pediment of its own.
  for (const [span, at] of [
    [[NORTH, middle[0]], -6.35],
    [[middle[1], 7.42], 5.4],
  ] satisfies [Span, number][]) {
    const way = round(at, 0.69, [FLOOR, 2.66]);
    boarded(wall, span, [FOOT, 5.14], 0.05, [way], 0);
    framed(wall, glass, way, 0.05, { door: PALE, hood: 0.2, wide: 0.2 });
    b.use(PALE);

    for (const u of [span[0] + 0.13, span[1] - 0.13])
      wall.block(around(u, 0.13), [FOOT, 4.98], 0.09, 0, "upright");
    b.use(WHITE);
    wall.block(span, [4.72, 5], 0.1);
    b.use(GREY);
    wall.block([span[0] - 0.12, span[1] + 0.12], [5, 5.18], 0.42, 0);
    pediment(wall, [span[0] - 0.16, span[1] + 0.16], [5.14, 6.36], {
      v: 0.1,
      back: -0.1,
      out: 0.36,
      thick: 0.22,
      tone: GREY,
      field: BOARD,
    });

    const rise = (u: number) =>
      6.4 - Math.abs(u - (span[0] + span[1]) / 2) * 0.47;

    b.use(RED);
    verge(
      wall,
      [span[0] - 0.2, (span[0] + span[1]) / 2, span[1] + 0.2].map((u): Span => [
        u,
        rise(u),
      ]),
      0.09,
      0.52,
      -0.1
    );
  }

  // The steps up to the doors, and the wider ones from the street.
  b.use(0x8a8a8a);

  for (let i = 0; i < 6; i++)
    wall.block(
      around(STREET, i < 2 ? 1.25 : 1.6),
      [FOOT, FLOOR - 0.02 - i * 0.19],
      0.45 + i * 0.36,
      v
    );
}

/** The hall's own gable over that, with a pediment on its middle part. */
function streetGable(l: Hall, b: ModelBuilder, glass: PaneBuilder) {
  const wall = l.wall([HALL, NORTH + 0.3], [HALL, SOUTH - 0.1]);
  const all: Span = [NORTH - 0.05, SOUTH + 0.05];
  const half = 4.85;
  const v = 0.3;

  const roof = (u: number) => RIDGE - Math.abs(u - STREET) * PITCH;

  // The wall each side of the middle, under the slope of the roof.
  for (const [from, to] of [
    [all[0], STREET - half],
    [all[1], STREET + half],
  ]) {
    b.use(BOARD);
    sheet(
      wall,
      [
        [from, PARAPET - 0.1],
        [to, PARAPET - 0.1],
        [to, roof(to) - 0.1],
        [from, roof(from) - 0.1],
      ],
      0.05
    );
    const [low, high] = from < to ? [from, to] : [to, from];
    boards(
      wall,
      [PARAPET - 0.1, roof(to) - 0.2],
      (y) => {
        const reach = (RIDGE - 0.15 - y) / PITCH;

        return [Math.max(low, STREET - reach), Math.min(high, STREET + reach)];
      },
      { paint: JOINT, every: 0.36, v: 0.057 }
    );
    b.use(WHITE);
    wall.block([low, high], [6.5, 6.88], 0.11);
    b.use(PALE);
    wall.block(
      around(from + Math.sign(to - from) * 0.14, 0.14),
      [PARAPET - 0.1, 7.6],
      0.1,
      0,
      "upright"
    );

    // The boards along the roof's edge, grey under a red one.
    const edge = [from - Math.sign(to - from) * 0.42, to].toSorted(
      (p, q) => p - q
    );

    b.use(GREY);
    verge(
      wall,
      edge.map((u): Span => [u, roof(u) + 0.02]),
      0.36,
      0.62,
      0.1
    );
    b.use(RED);
    verge(
      wall,
      edge.map((u): Span => [u, roof(u) + 0.11]),
      0.1,
      0.7,
      0.1
    );
  }

  const windows = [-1.48, 0, 1.48].map((du) =>
    round(STREET + du, 0.52, [PARAPET + 0.16, 6.86])
  );

  const front: Span = around(STREET, half);
  boarded(wall, front, [PARAPET - 0.1, 8.2], v, windows, v - 0.14);
  ends(wall, front, [PARAPET - 0.1, 8.9], v);

  for (const hole of windows) framed(wall, glass, hole, v, { hood: 0.18 });
  b.use(WHITE);

  for (const span of [
    [front[0], STREET - 2.34],
    [STREET + 2.34, front[1]],
  ] satisfies Span[])
    wall.block(span, [6.5, 6.88], v + 0.07, v);
  b.use(PALE);

  for (const u of [front[0] + 0.13, front[1] - 0.13])
    wall.block(around(u, 0.13), [PARAPET - 0.1, 8.1], v + 0.04, v, "upright");
  crown(wall, front, v, STREET);
}

/** An entablature with a pediment on it, as the hall has at both its ends. */
function crown(wall: Elevation, [l, r]: Span, v: number, middle: number) {
  const { b } = wall;
  b.use(WHITE);
  wall.block([l, r], [8.06, 8.46], v + 0.08, 0);
  modillions(wall, [l, r], 8.64, v + 0.06);
  b.use(GREY);
  wall.moulding(
    [l - 0.32, r + 0.32],
    [
      [0, 8.64],
      [v + 0.5, 8.64],
      [v + 0.54, 8.88],
      [0, 8.92],
    ]
  );

  const [foot, top] = [8.88, RIDGE + 0.16];
  const thick = 0.24;
  pediment(wall, [l - 0.3, r + 0.3], [foot, top], {
    v: v + 0.05,
    back: 0,
    out: 0.46,
    thick,
    tone: GREY,
    field: WHITE,
  });

  // A smaller triangle of boards let into the white one.
  const reach = (r - l) / 2;
  b.use(BOARD);
  sheet(
    wall,
    [
      [middle - reach * 0.46, foot + 0.1],
      [middle + reach * 0.46, foot + 0.1],
      [middle, foot + 1.1],
    ],
    v + 0.07
  );

  // The blocks up under its two slopes.
  b.use(WHITE);
  const count = Math.round(reach / 0.5);

  for (const side of [-1, 1])
    for (let i = 1; i < count; i++) {
      const u = middle + side * reach * (i / count);
      const y = top - thick - (top - thick - foot) * (i / count);
      wall.block(around(u, 0.08), [y - 0.17, y + 0.02], v + 0.34, v, "hung");
    }

  b.use(RED);
  verge(
    wall,
    [l - 0.34, middle, r + 0.34].map((u): Span => [
      u,
      top +
        0.05 -
        (Math.abs(u - middle) * (top - thick - foot)) / (reach + 0.3),
    ]),
    0.1,
    v + 0.6,
    0
  );
}

/** A long side of the hall: its tall windows, and a string where they spring. */
function side(
  wall: Elevation,
  glass: PaneBuilder,
  span: Span,
  middles: readonly number[],
  sill: number,
  doors: readonly number[] = []
) {
  const { b } = wall;
  const v = 0.05;
  const windows = middles.map((u) => round(u, 0.52, [sill, 5.95]));

  const small = doors.map((u): Opening => ({
    u: around(u, 0.42),
    y: [-0.85, 1.3],
  }));

  boarded(wall, span, [FOOT - 0.6, 7.3], v, [...windows, ...small], 0);

  for (const hole of windows) {
    framed(wall, glass, hole, v, { hood: 0.14, wide: 0.15, meet: 0.42 });

    // Its transoms: these light more than one floor now.
    b.use(WHITE);
    const tall = 5.95 - sill;

    for (const t of [0.24, 0.62, 0.8])
      patch(
        wall,
        hole.u,
        around(sill + tall * t, t > 0.7 ? 0.02 : 0.05),
        v + 0.046
      );
    b.use(GREY);
    wall.block(
      [hole.u[0] - 0.2, hole.u[1] + 0.2],
      [sill - 0.12, sill],
      v + 0.15,
      v
    );
  }

  for (const hole of small) {
    b.use(DARK);
    patch(wall, hole.u, hole.y, 0.03);
    b.use(PALE);
    wall.surround(hole, 0.12, v + 0.07, v);
    b.use(GREY);
    const u = (hole.u[0] + hole.u[1]) / 2;
    wall.disc(u, 1.95, 0.27, v + 0.05, { sides: 4, back: v });
    b.use(DARK);
    wall.disc(u, 1.95, 0.18, v + 0.055, { sides: 4 });
  }

  // The string between the windows, and the white cornice under the eaves.
  b.use(WHITE);
  let from = span[0];

  for (const to of [...middles.toSorted((p, q) => p - q), span[1] + 0.81]) {
    if (to - 0.81 > from)
      wall.block([from, to - 0.81], [5.86, 6.1], v + 0.07, v);
    from = to + 0.81;
  }

  wall.moulding(span, [
    [v, 7.14],
    [v + 0.08, 7.19],
    [v + 0.1, 7.38],
    [v + 0.26, 7.46],
    [v + 0.3, 7.6],
  ]);
}

/** The low gable over the north side, boarded, with a red edge. */
function gablet(wall: Elevation) {
  const { b } = wall;
  const middle = -GABLET.east;
  const { half, top } = GABLET;
  const pitch = (top - EAVE.y) / half;
  const v = 0.05;
  b.use(BOARD);
  sheet(
    wall,
    [
      [middle - half + 0.3, EAVE.y - 0.4],
      [middle + half, EAVE.y - 0.4],
      [middle + half, EAVE.y],
      [middle, top - 0.04],
      [middle - half + 0.3, EAVE.y + 0.1],
    ],
    v
  );
  boards(
    wall,
    [EAVE.y + 0.1, top - 0.3],
    (y) => around(middle, (top - 0.1 - y) / pitch),
    { paint: JOINT, every: 0.36, v: v + 0.007 }
  );

  const line = [-half - 0.1, 0, half + 0.1].map((du): Span => [
    middle + du,
    top + 0.05 - Math.abs(du) * pitch,
  ]);

  b.use(WHITE);
  verge(wall, line, 0.42, 0.2, v);
  b.use(RED);
  verge(wall, line, 0.12, 0.56, v);
}

/** The outer sides of the two porches, one of them with a window. */
function porchSides(l: Hall, glass: PaneBuilder) {
  const north = l.wall([HALL, NORTH], [PORCH, NORTH]);
  const south = l.wall([PORCH, 7.42], [HALL, 7.42]);
  const hole = round(-(HALL + PORCH) / 2, 0.44, [0.9, 2.7]);
  const out = 0.05;

  for (const [wall, span, holes] of [
    [north, [-HALL, -PORCH + out], [hole]],
    [south, [PORCH - out, HALL], []],
  ] satisfies [Elevation, Span, Opening[]][]) {
    boarded(wall, span, [FOOT, 5.14], 0, holes);
    wall.b.use(WHITE);
    wall.block(span, [4.72, 5], 0.06);
    wall.b.use(GREY);
    wall.block(span, [4.98, 5.14], 0.34, -0.1);
  }

  framed(north, glass, hole, 0, { hood: 0.16, wide: 0.14 });
}

/** The roofs of the hall, its north gable, the porches and between those. */
function roofs(l: Hall, b: ModelBuilder) {
  const [west, east] = [HALL - 0.5, EAST + 0.05];

  const [near, far]: Vec[] = [
    [west, STREET, RIDGE + 0.04],
    [east, -1.4, RIDGE + 0.1],
  ];

  const { north, south, y } = EAVE;
  const corner = 9.98;

  // How high the slope on one side is, at the hall's east end.
  const down = (s: number, eave: number) =>
    far[2] - ((s - far[1]) / (eave - far[1])) * (far[2] - y);

  const beside = TOWER.north + 0.1;
  const pier = -5.9;

  l.roof(
    [
      far,
      near,
      [west, north, y],
      [corner, north, y],
      [corner, pier, down(pier, north)],
      [east, pier, down(pier, north)],
    ],
    TILES
  );

  // The south slope stops at the tower, and goes on past it to the east front.
  const { west: tower } = TOWER;
  const along = (tower - near[0]) / (far[0] - near[0]);

  const ridge: Vec = [
    tower,
    near[1] + (far[1] - near[1]) * along,
    near[2] + (far[2] - near[2]) * along,
  ];

  l.roof([near, ridge, [tower, south, y], [west, south, y]], TILES);
  l.roof(
    [
      ridge,
      far,
      [east, beside, down(beside, south)],
      [tower, beside, down(beside, south)],
    ],
    TILES
  );

  const { east: middle, half, top, back } = GABLET;
  const peak: Vec = [middle, north, top];

  for (const way of [-1, 1])
    l.roof(
      [[middle, back, top], peak, [middle + way * half, north, y + 0.02]],
      TILES
    );

  b.use(WHITE);

  const sides = [
    [l.wall([west, SOUTH], [tower, SOUTH]), [west, tower], south - SOUTH],
    [
      l.wall([corner, NORTH], [west, NORTH]),
      [half - middle, -west],
      NORTH - north,
    ],
  ] satisfies [Elevation, Span, number][];

  for (const [wall, span, out] of sides)
    gutter(wall, span, y + 0.02, out + 0.1);

  // Each porch's own two slopes, and the lean-to over the doors.
  const front = l.wall([PORCH, NORTH], [PORCH, 7.42]);

  for (const [at, reach] of [
    [-6.51, 2.2],
    [5.39, 2.2],
  ])
    pitched(
      front,
      { middle: at, top: 6.36, pitch: 0.47, reach, out: 0.4 },
      PORCH - HALL,
      TILES
    );

  l.roof(
    [
      [HALL, -4.4, PARAPET + 0.12],
      [HALL, 3.4, PARAPET + 0.12],
      [PORCH - 0.05, 3.4, PARAPET],
      [PORCH - 0.05, -4.4, PARAPET],
    ],
    TILES
  );
}

/** The wheel window, its twelve petals in white, on two grey piers. */
function wheel(wall: Elevation, u: number, y: number, v: number) {
  const { b } = wall;
  const [hub, tip, edge] = [0.24, 1.22, 1.34];
  b.use(GREY);
  wall.disc(u, y, edge + 0.16, v + 0.06, { sides: 24, back: v });
  b.use(WHITE);
  wall.disc(u, y, edge, v + 0.075, { sides: 24 });

  for (let i = 0; i < 12; i++) {
    const turn = ((i + 0.5) / 12) * Math.PI * 2;

    const at = (radius: number, half: number): Span => {
      const [cos, sin] = [Math.cos(turn), Math.sin(turn)];

      return [u + cos * radius - sin * half, y + sin * radius + cos * half];
    };

    b.use(0x3a3a3a, 0xa0a0a0);
    sheet(
      wall,
      [
        at(hub, 0.035),
        at(hub, -0.035),
        at(tip * 0.8, -0.225),
        at(tip * 0.95, -0.14),
        at(tip, 0),
        at(tip * 0.95, 0.14),
        at(tip * 0.8, 0.225),
      ],
      v + 0.085
    );
  }

  b.use(WHITE);
  wall.band(
    head({
      u: around(u, edge + 0.16),
      y: [0, y + edge + 0.16],
      rise: edge + 0.16,
    }),
    0.2,
    v + 0.18,
    v
  );
  b.use(GREY);

  for (const side of [-1, 1]) {
    wall.block(
      around(u + side * (edge + 0.3), 0.15),
      [y - edge - 0.12, y - 0.04],
      v + 0.2,
      v
    );
    wall.block(
      around(u + side * (edge + 0.3), 0.21),
      [y - 0.04, y + 0.1],
      v + 0.26,
      v
    );
  }

  wall.block(
    around(u, edge + 0.56),
    [y - edge - 0.34, y - edge - 0.12],
    v + 0.3,
    v
  );
}

/** The east front beside the tower: a pediment, the wheel and four lights. */
function eastFront(l: Hall, b: ModelBuilder, glass: PaneBuilder) {
  const north = -5.6;
  const wall = l.wall([EAST, 2.9], [EAST, north]);
  const v = 0.36;
  const span: Span = [-2.8, -north];
  const middle = -REAR + 0.4;

  const lights = [-1.98, -0.66, 0.66, 1.98].map((du): Opening => ({
    u: around(middle + du, 0.44),
    y: [0.72, 2.5],
  }));

  boarded(wall, span, [FOOT - 0.6, 8.2], v, lights, v - 0.14);

  // Its two ends go back to the bay on the north and past the tower's face.
  ends(wall, span, [FOOT - 0.6, 9.2], v, -1.15);

  for (const [i, hole] of lights.entries()) {
    sashes(wall, glass, hole, {
      v: v - 0.09,
      paint: WHITE,
      meet: 0.62,
      seed: 53 + i,
    });
    b.use(GREY);
    wall.surround(hole, 0.1, v + 0.05, v);
  }

  for (const du of [-2.64, -1.32, 0, 1.32, 2.64])
    wall.block(around(middle + du, 0.12), [0.6, 2.66], v + 0.15, v, "upright");
  wall.block(around(middle, 2.86), [0.42, 0.6], v + 0.22, v);
  wall.block(around(middle, 2.8), [2.64, 2.92], v + 0.18, v);
  wall.block(around(middle, 2.96), [2.92, 3.08], v + 0.4, v);
  wheel(wall, middle, 5.5, v);
  b.use(PALE);

  for (const u of [span[0] + 0.15, span[1] - 0.15])
    wall.block(around(u, 0.15), [FOOT - 0.6, 8.1], v + 0.05, v, "upright");
  b.use(PALE);
  wall.block(span, [FOOT - 0.6, -0.5], v + 0.09, v);
  crown(wall, span, v, (span[0] + span[1]) / 2);

  // The narrow bay past it, with a door like the tower's.
  const bay = l.wall([9.58, north], [9.58, NORTH]);
  const way = round(7.05, 0.52, [-0.7, 2.05]);
  boarded(bay, [-north, -NORTH + 0.05], [FOOT - 0.6, 7.3], 0.05, [way], 0);
  framed(bay, glass, way, 0.05, { door: PALE, hood: 0.18 });
  b.use(WHITE);
  bay.block([-north, -NORTH], [5.4, 5.7], 0.12);
  bay.block([-north, -NORTH], [7.02, 7.4], 0.2);
  b.use(BOARD);

  // Up to the roof, which slopes down over it to the north.
  sheet(
    bay,
    [
      [-north, 7.2],
      [-NORTH + 0.05, 7.2],
      [-NORTH + 0.05, 7.7],
      [-north, 9],
    ],
    0.05
  );
  downpipe(bay, -north + 0.2, [FOOT - 0.6, 7.2], 0.05);
}

/** The tower's four corners, from its north-west one round by the south. */
const TOWER = { west: 5.65, east: 10.46, north: 2.82, south: 7.66 };

function tower(l: Hall, b: ModelBuilder, glass: PaneBuilder) {
  const { west, east, north, south } = TOWER;

  const plan: Place[] = [
    [west, north],
    [west, south],
    [east, south],
    [east, north],
    [west, north],
  ];

  const corners = plan.map(([e, s]) => l.on(e, s));
  const [w, s, e, n] = plan.slice(1).map((q, i) => l.wall(plan[i], q));

  const faces: [Elevation, Span][] = [
    [w, [north, south]],
    [s, [west, east]],
    [e, [-south, -north]],
    [n, [-east, -west]],
  ];

  for (const [wall, span] of faces) belfry(wall, glass, span);

  foot(s, glass, faces[1][1], round(8, 0.55, [-0.1, 4.6]));
  foot(e, glass, faces[2][1], round(-5.24, 0.54, [-0.75, 2.05]), PALE);

  // Its strings and its two cornices, all the way round.
  b.use(WHITE);
  course(b, corners, [
    [0, 12.36],
    [0.07, 12.39],
    [0.07, 12.52],
    [0, 12.55],
  ]);
  course(b, corners, [
    [0, 10.46],
    [0.09, 10.49],
    [0.12, 10.62],
    [0, 10.66],
  ]);
  course(b, corners, [
    [0, 9.52],
    [0.07, 9.54],
    [0.07, 9.7],
    [0, 9.73],
  ]);
  course(b, corners, [
    [0, 13.62],
    [0.08, 13.66],
    [0.1, 13.86],
    [0.14, 14.14],
    [0.66, 14.16],
  ]);
  b.use(GREY);
  course(b, corners, [
    [0.66, 14.16],
    [0.72, 14.5],
  ]);
  b.use(RED);
  course(b, corners, [
    [0.72, 14.5],
    [0.82, 14.56],
    [0.82, 14.68],
    [0.1, 14.8],
  ]);

  const lower = corners.slice(0, 4);
  b.use(WHITE);
  course(b, lower, [
    [0, 8.62],
    [0.08, 8.66],
    [0.12, 8.94],
    [0.5, 8.96],
  ]);
  b.use(GREY);
  course(b, lower, [
    [0.5, 8.96],
    [0.56, 9.22],
  ]);
  b.use(RED);
  course(b, lower, [
    [0.56, 9.22],
    [0.64, 9.27],
    [0.64, 9.36],
    [0, 9.54],
  ]);

  for (const [wall, [l0, r0]] of faces) {
    modillions(wall, [l0 + 0.05, r0 - 0.05], 14.14, 0.12);

    if (wall !== n) modillions(wall, [l0 + 0.05, r0 - 0.05], 8.95, 0.06);
  }

  dome(l, b);
}

/** One side of the belfry, two round-headed windows over a dark balustrade. */
function belfry(wall: Elevation, glass: PaneBuilder, [l, r]: Span) {
  const { b } = wall;
  const middle = (l + r) / 2;

  const holes = [-0.74, 0.74].map((du) =>
    round(middle + du, 0.5, [10.68, 12.45])
  );

  b.use(shade(BOARD, 1.06));
  wall.skin([l, r], [7.6, 14.2], 0, holes, -0.16);

  for (const hole of holes) {
    sashes(wall, glass, hole, {
      v: -0.11,
      paint: WHITE,
      meet: 0.46,
      lit: 0.5,
      frame: 0.06,
    });
    b.use(WHITE);
    patch(wall, hole.u, around(12.45, 0.04), -0.075);
    wall.band(head(hole), 0.2, 0.12, 0, false);
  }

  b.use(DARK);

  for (const du of [-1.36, -0.12, 0.12, 1.36])
    wall.block(around(middle + du, 0.09), [10.66, 12.36], 0.12, 0, "upright");
  b.use(shade(DARK, 0.8));
  patch(wall, around(middle, 1.44), [9.76, 10.46], 0.012);
  b.use(GREY);
  wall.row(around(middle, 1.42), [9.8, 10.42], 0.05, 0.17, 0.085);
  wall.block(around(middle, 1.44), [10.38, 10.47], 0.07);
  wall.block(around(middle, 1.44), [9.74, 9.82], 0.07);
}

/** The tower below that, where it stands clear of the hall. */
function foot(
  wall: Elevation,
  glass: PaneBuilder,
  span: Span,
  hole: Opening,
  door?: number
) {
  const { b } = wall;
  const [l, r] = span;
  const middle = (l + r) / 2;
  boarded(wall, span, [FOOT - 0.6, 7.7], 0, [hole], -0.14);
  framed(wall, glass, hole, 0, { door, hood: 0.18, wide: 0.19, meet: 0.5 });

  // Grey piers beside it, up to where it springs.
  const spring = hole.y[1] - (hole.rise ?? 0);
  b.use(GREY);

  for (const u of [hole.u[0] - 0.12, hole.u[1] + 0.12]) {
    wall.block(around(u, 0.13), [hole.y[0] - 0.1, spring - 0.1], 0.17);
    wall.block(around(u, 0.18), [spring - 0.1, spring + 0.06], 0.23);
  }

  b.use(PALE);
  wall.block(span, [FOOT - 0.6, -0.5], 0.08);

  for (const u of [l + 0.14, r - 0.14])
    wall.block(around(u, 0.14), [-0.5, 5.2], 0.05, 0, "upright");

  // The string, the white piers over it and the frieze they carry.
  b.use(WHITE);
  wall.moulding(
    [l - 0.06, r + 0.06],
    [
      [0, 5.2],
      [0.08, 5.24],
      [0.1, 5.44],
      [0.16, 5.48],
      [0, 5.56],
    ]
  );

  for (const u of [l + 0.3, r - 0.3]) {
    wall.block(around(u, 0.24), [5.52, 6.9], 0.09, 0, "upright");
    wall.block(around(u, 0.3), [6.62, 6.76], 0.16);
  }

  wall.block(span, [6.76, 7.3], 0.11);
  b.use(GREY);
  wall.moulding(
    [l - 0.2, r + 0.2],
    [
      [0, 7.3],
      [0.2, 7.36],
      [0.32, 7.52],
      [0.32, 7.64],
      [0, 7.74],
    ]
  );

  // Two blind arches in the band under the lower cornice.
  b.use(shade(GREY, 1.24));
  patch(wall, around(middle, 1.5), [7.78, 8.6], 0.012);

  for (const du of [-0.74, 0.74]) {
    const arch = head({
      u: around(middle + du, 0.62),
      y: [0, 8.44],
      rise: 0.62,
    });

    b.use(BOARD);
    sheet(wall, arch, 0.02);
    b.use(WHITE);
    rim(wall, arch, 0.08, 0.03);
  }
}

/** Its roof, which goes up steeply and then curves in to a point. */
function dome(l: Hall, b: ModelBuilder) {
  const { west, east, north, south } = TOWER;
  const [e, s] = [(west + east) / 2, (north + south) / 2];
  const half = (east - west) / 2;

  const profile: Span[] = [
    [half + 0.5, 14.72],
    [half + 0.12, 14.86],
    [half + 0.08, 15.4],
    [half - 0.16, 15.98],
    [half - 0.62, 16.52],
    [half - 1.3, 16.96],
    [0.04, 17.36],
  ];

  const ring = ([reach, y]: Span) =>
    [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ].map(([p, q]) => l.at(e + p * reach, s + q * reach, y));

  b.use(IRON);
  b.loft(profile.map(ring), { caps: false });

  // The ribs of its iron, up each of its four sides.
  b.use(shade(IRON, 1.16));

  for (const [across, out] of [
    [
      [1, 0],
      [0, 1],
    ],
    [
      [1, 0],
      [0, -1],
    ],
    [
      [0, 1],
      [1, 0],
    ],
    [
      [0, 1],
      [-1, 0],
    ],
  ])
    for (let i = -6; i <= 6; i++) {
      const u = (i / 6.5) * half;

      for (let k = 2; k < profile.length; k++) {
        const [low, high] = [profile[k - 1], profile[k]];

        // As far up as the hip lets it go.
        const t = Math.min(
          1,
          (low[0] - Math.abs(u)) / Math.max(low[0] - high[0], 1e-3)
        );

        if (t <= 0.02) continue;

        const tip: Span = [
          low[0] + (high[0] - low[0]) * t,
          low[1] + (high[1] - low[1]) * t,
        ];

        const at = (along: number, [reach, y]: Span) =>
          l.at(
            e + across[0] * along + out[0] * (reach + 0.012),
            s + across[1] * along + out[1] * (reach + 0.012),
            y + 0.012
          );

        b.polygon(l.at(e, s, 14), [
          at(u - 0.02, low),
          at(u + 0.02, low),
          at(u + 0.02, tip),
          at(u - 0.02, tip),
        ]);
      }
    }
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const l = lines(b, -15.15);

  porches(l, b, glass);
  streetGable(l, b, glass);

  const south = l.wall([-11.3, SOUTH], [TOWER.west, SOUTH]);
  side(
    south,
    glass,
    [HALL - 0.05, TOWER.west],
    [-9.4, -6.1, -2.84, 0.66, 3.66],
    0.3,
    [-0.74, 2.16]
  );

  const north = l.wall([9.5, NORTH], [-11.3, NORTH]);
  side(
    north,
    glass,
    [-9.63, 0.05 - HALL],
    [-7.6, -3.6, -0.6, 2.9, 6.3, 9.5],
    0.9
  );

  gablet(north);
  porchSides(l, glass);
  eastFront(l, b, glass);
  tower(l, b, glass);
  roofs(l, b);

  return { solid: b.build(), glass: glass.build() };
}

export const stJamesNewtown: Civic = {
  id: "st-james-newtown",
  name: "St James’ Church, Newtown",
  osm: 561923695,
  site: [1748790.4, 5425328.8, 34.8],
  gone: [
    {
      // All but the walls of the gardens, on the hall's own lines.
      outline: [
        [-12.74, -13.03],
        [13.81, -5.84],
        [9.17, 11.29],
        [-17.38, 4.1],
      ],
      high: 20,
    },
  ],
  create,
};
