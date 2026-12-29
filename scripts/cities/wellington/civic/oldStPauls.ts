import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, head, type Opening, type Span } from "./elevation";
import type { Place } from "./plan";
import type { Civic } from "./types";

// Old St Paul's on Mulgrave Street: Frederick Thatcher's timber cathedral of
// 1866, with the transepts and aisles added to it by 1876. The way in faces
// west, through the foot of the tower.
//
// The council's 2022 model has every wall and roof, and a plain cone on the
// tower. What it lacks is here: boards and battens, bargeboards on the gables,
// all the windows, the doors, the belfry's louvres and the slates of the spire
// with its flared foot. The west side is from Tony Hisgett's and Michael
// Coghlan's photos (2016) and one by lumoplank (2026), on Wikimedia Commons.
// The other sides are measured off the council's own aerial photos of 2022.
//
// The baptistery between the tower and the south door is a flat-topped drum in
// the block, a metre and a half too high, so it's GONE and this is all of it.
// Trees hide the south aisle's wall from every side: its windows are a guess,
// like those of the north aisle. So is which of them are lit at night.

/** White, as the city's own white boards come out. */
const PAINT = 0x999999;
const BATTEN = 0x7e7e7e;
const TRIM = 0xa6a6a6;
const SHADE = 0x7a7a7a;
const GLASS = 0x404040;
const DOOR = 0x3c3c3c;
const SLATE = 0x565656;
const IRON = 0x525252;
const SKIRT = 0x646464;
const COPPER = 0x868686;
const BOARD = 0x4c4c4c;
const LAMP = 0xffffff;

/** Each side as its photo has it: from its left end, and out from the middle. */
const SIDES = {
  south: [
    [-21.69, -1.5],
    [0.9976, 0.0692],
  ],
  north: [
    [13.74, 1.11],
    [-0.9968, -0.0804],
  ],
  east: [
    [-0.78, 11.86],
    [0.0653, -0.9979],
  ],
  west: [
    [1.03, -13.84],
    [-0.0741, 0.9973],
  ],
} satisfies Record<string, [Place, Place]>;

/** The ground, a little under the paving. */
const FOOT = -0.2;

const around = (u: number, half: number): Span => [u - half, u + half];

const pointed = (u: number, half: number, y: Span): Opening => ({
  u: around(u, half),
  y,
  rise: half * 1.7,
  pointed: true,
});

const outline = (hole: Opening): Span[] => [
  [hole.u[0], hole.y[0]],
  ...head(hole),
  [hole.u[1], hole.y[0]],
];

/** How high a wall's top is at `u`, by its outline from left to right. */
function topAt(top: Span[], u: number) {
  for (let i = 1; i < top.length; i++) {
    const [[p, y], [q, z]] = [top[i - 1], top[i]];

    if (u <= q) return y + ((z - y) * (u - p)) / (q - p);
  }

  return top[top.length - 1][1];
}

/** A flat shape on a wall. */
const flat = (wall: Elevation, points: Span[], v: number) =>
  wall.face(
    points.map(([u, y]) => [u, y, v]),
    [0, 0, 1]
  );

/** A straight strip on a wall, from one point of it to another. */
function strip(
  wall: Elevation,
  [p, y]: Span,
  [q, z]: Span,
  wide: number,
  v: number
) {
  const long = Math.hypot(q - p, z - y);

  const [du, dy] = [
    ((z - y) / long) * wide * 0.5,
    ((q - p) / long) * wide * 0.5,
  ];

  flat(
    wall,
    [
      [p - du, y + dy],
      [q - du, z + dy],
      [q + du, z - dy],
      [p + du, y - dy],
    ],
    v
  );
}

/**
 * A wall of upright boards, its joints covered by battens that stop at its
 * `holes`: from its `foot` to its `top`, which may be a gable or a few.
 */
function boards(
  wall: Elevation,
  top: Span[],
  v: number,
  holes: Opening[] = [],
  foot = FOOT
) {
  const { b } = wall;
  const [l, r] = [top[0][0], top[top.length - 1][0]];
  b.use(PAINT);

  for (let i = 1; i < top.length; i++)
    flat(
      wall,
      [[top[i - 1][0], foot], [top[i][0], foot], top[i], top[i - 1]],
      v
    );

  b.use(BATTEN);
  const count = Math.round((r - l) / 0.44);

  for (let i = 1; i < count; i++) {
    const u = l + ((r - l) * i) / count;
    let from = foot;

    const cuts = holes
      .flatMap(({ u: [from, to], y: [low, high] }): Span[] =>
        u > from - 0.2 && u < to + 0.2 ? [[low - 0.15, high + 0.1]] : []
      )
      .toSorted((p, q) => p[0] - q[0]);

    const high = topAt(top, u) - 0.1;

    for (const [low, next] of [...cuts, [high, high]]) {
      if (low - from > 0.3)
        flat(
          wall,
          [
            [u - 0.035, from],
            [u + 0.035, from],
            [u + 0.035, Math.min(low, high)],
            [u - 0.035, Math.min(low, high)],
          ],
          v + 0.03
        );

      from = Math.max(from, next);
    }
  }

  if (foot > FOOT) return;

  b.use(TRIM);
  wall.block([l, r], [foot, 0.72], v + 0.08, v, "hung");
}

/** The boards up a gable's edges, as far out as its roof is. */
function barge(wall: Elevation, line: Span[], v: number, wide = 0.36) {
  const { b } = wall;
  b.use(TRIM);
  wall.band(
    line.map(([u, y]): Span => [u, y - wide * 0.9]),
    wide,
    v + 0.06,
    v - 0.06
  );
}

/** A pointed window, in one light or in two under a small roundel. */
function lancet(
  wall: Elevation,
  hole: Opening,
  v: number,
  { two = false, glow = 0x303030 }: { two?: boolean; glow?: number } = {}
) {
  const { b } = wall;
  const [l, r] = hole.u;
  const [sill, top] = hole.y;
  const middle = (l + r) / 2;

  b.use(GLASS, glow);
  flat(wall, outline(hole), v + 0.03);
  b.use(TRIM);
  wall.surround(hole, 0.09, v + 0.12, v);
  wall.block([l - 0.16, r + 0.16], [sill - 0.12, sill], v + 0.16, v);

  if (!two) return;

  const half = (r - l) / 4;
  const spring = top - (hole.rise ?? 0) * 0.92;
  wall.block(
    around(middle, 0.05),
    [sill, spring + half],
    v + 0.1,
    v,
    "upright"
  );

  for (const u of [l + half, r - half])
    wall.band(
      head(pointed(u, half - 0.03, [sill, spring + half * 1.5])),
      0.07,
      v + 0.1,
      v,
      false
    );
}

const circle = (u: number, y: number, radius: number, sides: number): Span[] =>
  Array.from({ length: sides + 1 }, (_, i): Span => {
    const turn = -(i / sides) * Math.PI * 2;

    return [u + Math.cos(turn) * radius, y + Math.sin(turn) * radius];
  });

/** A great window: two pointed lights, a flower over each and one over both. */
function great(wall: Elevation, hole: Opening, v: number, quarters = false) {
  const { b } = wall;
  const [l, r] = hole.u;
  const [sill, top] = hole.y;
  const middle = (l + r) / 2;
  const half = (r - l) / 2;

  b.use(GLASS, 0x484848);
  flat(wall, outline(hole), v + 0.03);
  b.use(TRIM);
  wall.surround(hole, 0.14, v + 0.16, v);
  wall.block([l - 0.22, r + 0.22], [sill - 0.16, sill], v + 0.24, v);

  // The hood over it, which turns out at its ends.
  const over: Opening = {
    ...hole,
    u: around(middle, half + 0.3),
    y: [sill, top + 0.38],
    rise: (hole.rise ?? 0) + 0.2,
  };

  wall.band(head(over), 0.1, v + 0.22, v, false);

  b.use(TRIM);
  const high = top - half * 1.05;
  wall.block(around(middle, 0.07), [sill, high], v + 0.13, v, "upright");

  for (const u of [l + half / 2, r - half / 2]) {
    const light = pointed(u, half / 2 - 0.05, [sill, high + half * 0.12]);
    wall.band(head(light), 0.1, v + 0.13, v, false);
    wall.band(
      circle(u, high - half * 0.42, half * 0.27, 6),
      0.07,
      v + 0.11,
      v,
      false
    );

    for (const side of quarters ? [-1, 1] : []) {
      const part = pointed(u + (side * half) / 4, half / 4 - 0.03, [
        sill,
        high - half * 0.72,
      ]);

      wall.band(head(part), 0.06, v + 0.1, v, false);
    }

    if (quarters)
      wall.block(around(u, 0.04), [sill, high - half], v + 0.1, v, "upright");
  }

  wall.band(
    circle(middle, high + half * 0.32, half * 0.33, 8),
    0.08,
    v + 0.13,
    v,
    false
  );
}

/** A round window with a six-pointed star in it, and half a hood over. */
function star(
  wall: Elevation,
  u: number,
  y: number,
  radius: number,
  v: number
) {
  const { b } = wall;
  b.use(GLASS, 0x303030);
  flat(wall, circle(u, y, radius, 14).slice(1), v + 0.03);
  b.use(TRIM);
  wall.band(circle(u, y, radius, 14), 0.11, v + 0.13, v, false);
  wall.band(circle(u, y, radius + 0.24, 14).slice(7), 0.08, v + 0.18, v, false);

  for (const up of [0, 1])
    for (let i = 0; i < 3; i++) {
      const [p, q] = [i, i + 1].map((k): Span => {
        const turn = Math.PI * (0.5 + up + (k * 2) / 3);

        return [u + Math.cos(turn) * radius, y + Math.sin(turn) * radius];
      });

      strip(wall, p, q, 0.07, v + 0.08);
    }
}

/** A tall eye-shaped window with a ring in it, on the tower's sides. */
function eye(wall: Elevation, u: number, [low, high]: Span, v: number) {
  const { b } = wall;
  const middle = (low + high) / 2 - 0.1;
  const half = (high - low) * 0.32;

  const upper = head({
    u: around(u, half),
    y: [middle, high],
    rise: high - middle,
    pointed: true,
  });

  const lower = upper
    .map(([p, y]): Span => [
      p,
      middle - ((y - middle) * (middle - low)) / (high - middle),
    ])
    .toReversed();

  b.use(GLASS, 0x282828);
  flat(wall, [...upper, ...lower], v + 0.03);
  b.use(TRIM);
  wall.band(upper, 0.14, v + 0.16, v);
  wall.band(lower, 0.14, v + 0.16, v);
  wall.band(circle(u, middle, half * 0.72, 8), 0.06, v + 0.09, v, false);
}

/** A dark door with its lintel and its step. */
function door(
  wall: Elevation,
  u: number,
  half: number,
  top: number,
  v: number
) {
  const { b } = wall;
  b.use(DOOR);
  wall.block(around(u, half), [0.3, top], v + 0.05, v);
  b.use(0x585858);
  flat(
    wall,
    [
      [u - 0.02, 0.5],
      [u + 0.02, 0.5],
      [u + 0.02, top],
      [u - 0.02, top],
    ],
    v + 0.07
  );
  b.use(TRIM);
  wall.block(around(u, half + 0.14), [top, top + 0.14], v + 0.16, v);
  b.use(0x606060);
  wall.block(around(u, half + 0.2), [FOOT, 0.42], v + 0.55, v);
}

function west(b: ModelBuilder) {
  const wall = facing(b, "west");

  // The tower, over its door.
  const T = 21.8;
  const U = 7.95;
  const door1: Opening = { u: around(U, 1.5), y: [0.4, 4.1] };
  const lattice: Opening = { u: around(U, 1.3), y: [5.85, 6.95] };
  boards(
    wall,
    [
      [5.4, 7.58],
      [10.51, 7.58],
    ],
    T,
    [door1, lattice]
  );
  corners(wall, [5.4, 10.51], [FOOT, 7.55], T);
  b.use(TRIM);
  wall.block([5.36, 6.05], [2.92, 3.06], T + 0.14, T);
  wall.block([9.85, 10.55], [2.92, 3.06], T + 0.14, T);

  b.use(DOOR);
  flat(
    wall,
    [
      [U - 0.95, FOOT],
      [U + 0.95, FOOT],
      [U + 0.95, 2.85],
      [U - 0.95, 2.85],
    ],
    T + 0.05
  );

  // Its gable, and the three-lobed arch over the doors.
  b.use(PAINT);
  wall.shape(
    [
      [U - 1.75, 2.95],
      [U + 1.75, 2.95],
      [U, 5.35],
    ],
    T + 0.14,
    T
  );
  b.use(SHADE);
  flat(
    wall,
    [
      [U - 0.78, 3.05],
      [U + 0.78, 3.05],
      [U + 0.8, 3.35],
      [U + 0.62, 3.6],
      [U + 0.44, 3.62],
      [U + 0.4, 3.9],
      [U + 0.2, 4.12],
      [U, 4.18],
      [U - 0.2, 4.12],
      [U - 0.4, 3.9],
      [U - 0.44, 3.62],
      [U - 0.62, 3.6],
      [U - 0.8, 3.35],
    ],
    T + 0.16
  );
  b.use(TRIM);
  wall.block(around(U, 1.05), [2.86, 3.02], T + 0.24, T);

  for (const side of [-1, 1])
    wall.block(
      around(U + side * 1.02, 0.08),
      [FOOT, 2.86],
      T + 0.16,
      T,
      "upright"
    );

  b.use(BOARD);
  wall.band(
    [
      [U - 1.95, 2.86],
      [U, 5.36],
      [U + 1.95, 2.86],
    ],
    0.2,
    T + 0.42,
    T
  );
  cross(wall, U, 5.55, T + 0.3, 0.62);

  // The pierced panel over it, and the toothed board over that.
  b.use(SHADE);
  flat(
    wall,
    [
      [U - 1.2, 5.95],
      [U + 1.2, 5.95],
      [U + 1.2, 6.35],
      [U - 1.2, 6.35],
    ],
    T + 0.05
  );
  b.use(TRIM);

  for (let i = 0; i < 6; i++) {
    const [p, q] = [U - 1.2 + i * 0.4, U - 0.8 + i * 0.4];
    strip(wall, [p, 5.95], [q, 6.35], 0.07, T + 0.08);
    strip(wall, [p, 6.35], [q, 5.95], 0.07, T + 0.09);
  }

  for (const y of [5.9, 6.35])
    wall.block(around(U, 1.26), [y, y + 0.07], T + 0.12, T, "hung");

  teeth(wall, around(U, 1.55), 6.75, T);

  // The nave's gable, and the great window over the baptistery's roof.
  const N = 18.18;
  const window: Opening = pointed(13.05, 1.12, [5.75, 9.55]);
  boards(
    wall,
    [
      [9.95, 7.85],
      [12.87, 12.55],
      [16.54, 6.6],
    ],
    N,
    [window],
    4.2
  );
  great(wall, window, N);
  barge(
    wall,
    [
      [9.6, 7.35],
      [12.87, 12.66],
      [16.9, 6.1],
    ],
    18.62
  );
  cross(wall, 12.87, 12.7, 18.5, 0.95);

  // The two porches.
  for (const [top, v, middle, half, y, radius, edge, out] of [
    [
      [
        [3.09, 4.95],
        [4.4, 6.17],
        [5.4, 5.15],
      ],
      19.9,
      4.38,
      0.48,
      4.35,
      0.36,
      [
        [2.72, 4.62],
        [4.4, 6.32],
        [5.42, 5.25],
      ],
      20.33,
    ],
    [
      [
        [15.77, 4.7],
        [18.05, 7.39],
        [20.36, 4.68],
      ],
      19.6,
      18.05,
      0.74,
      4.6,
      0.6,
      [
        [15.7, 4.58],
        [18.05, 7.52],
        [20.78, 4.5],
      ],
      20.03,
    ],
  ] satisfies [
    Span[],
    number,
    number,
    number,
    number,
    number,
    Span[],
    number,
  ][]) {
    boards(wall, top, v, [
      { u: around(middle, half + 0.1), y: [FOOT, 3.15] },
      { u: around(middle, radius + 0.1), y: [y - radius, y + radius + 0.3] },
    ]);
    door(wall, middle, half, 2.95, v);
    star(wall, middle, y, radius, v);
    barge(wall, edge, out, 0.3);
  }

  // The transepts' west walls, and the lean-to beyond the south one.
  boards(
    wall,
    [
      [0, 6.6],
      [1.7, 6.6],
    ],
    5.46
  );
  boards(
    wall,
    [
      [1.71, 5.4],
      [3.1, 5.4],
    ],
    17.12
  );
  const side = pointed(21.5, 0.48, [3.45, 5.75]);
  boards(
    wall,
    [
      [20.36, 6.6],
      [24.4, 6.6],
    ],
    5.46,
    [side]
  );
  lancet(wall, side, 5.46, { two: true });

  const small = pointed(24.35, 0.27, [1.5, 3.1]);
  boards(
    wall,
    [
      [22.9, 3.25],
      [24.45, 4.98],
      [25.74, 3.4],
    ],
    6.69,
    [small]
  );
  lancet(wall, small, 6.69, { glow: 0x484848 });
  barge(
    wall,
    [
      [22.5, 2.78],
      [24.45, 5.12],
      [26.2, 2.95],
    ],
    7.13,
    0.26
  );
}

/** A small cross on a gable's end. */
function cross(wall: Elevation, u: number, y: number, v: number, high: number) {
  const { b } = wall;
  b.use(COPPER);
  wall.block(around(u, 0.045), [y - 0.2, y + high], v + 0.045, v - 0.045);
  wall.block(
    around(u, high * 0.3),
    [y + high * 0.58, y + high * 0.58 + 0.09],
    v + 0.045,
    v - 0.045
  );
}

/** Boards up a tower's corners. */
function corners(wall: Elevation, [l, r]: Span, y: Span, v: number) {
  wall.b.use(TRIM);
  wall.block([l - 0.06, l + 0.12], y, v + 0.08, v, "upright");
  wall.block([r - 0.12, r + 0.06], y, v + 0.08, v, "upright");
}

/** A board with teeth cut in its foot. */
function teeth(wall: Elevation, [l, r]: Span, y: number, v: number) {
  const { b } = wall;
  b.use(TRIM);
  wall.block([l, r], [y, y + 0.1], v + 0.14, v, "hung");
  const count = Math.round((r - l) / 0.28);
  const wide = (r - l) / count;

  for (let i = 0; i < count; i++)
    flat(
      wall,
      [
        [l + (i + 0.2) * wide, y],
        [l + (i + 0.5) * wide, y - 0.15],
        [l + (i + 0.8) * wide, y],
      ],
      v + 0.09
    );
}

function facing(b: ModelBuilder, side: keyof typeof SIDES) {
  const [[x, z], [dx, dz]] = SIDES[side];

  return new Elevation(b, [x, z], [x + dx * 10, z + dz * 10]);
}

function south(b: ModelBuilder) {
  const wall = facing(b, "south");

  // The tower's side.
  boards(
    wall,
    [
      [-0.02, 7.58],
      [3.6, 7.58],
    ],
    -3.43,
    [{ u: around(2.25, 0.6), y: [4.7, 6.95] }]
  );
  eye(wall, 2.25, [4.7, 6.4], -3.43);
  teeth(wall, [0.7, 3.5], 6.8, -3.43);

  // The aisle.
  const lights = [4.9, 5.6, 8.7, 9.4, 12.5, 13.2].map((u) =>
    pointed(u, 0.24, [1.5, 3.7])
  );

  boards(
    wall,
    [
      [2.14, 4.75],
      [15.05, 4.75],
    ],
    6.49,
    lights
  );

  for (const [i, light] of lights.entries())
    lancet(wall, light, 6.49, { glow: i < 2 ? 0x101010 : 0x303030 });

  // The transept's gable, over its own lean-to.
  const window = pointed(20.25, 1.18, [5.35, 8.8]);
  boards(
    wall,
    [
      [16.26, 6.55],
      [20.05, 12.55],
      [24.19, 6.55],
    ],
    10.78,
    [window],
    4.9
  );
  great(wall, window, 10.78);
  barge(
    wall,
    [
      [15.8, 5.85],
      [20.02, 12.7],
      [24.62, 5.85],
    ],
    11.21
  );

  const low = [17.6, 21.85].map((u) => pointed(u, 0.22, [1.7, 3]));
  boards(
    wall,
    [
      [15.02, 3.1],
      [24.16, 3.1],
    ],
    11.92,
    low,
    -1
  );

  for (const light of low) lancet(wall, light, 11.92);

  const pair = [26.38, 27.02].map((u) => pointed(u, 0.24, [3.2, 5.3]));
  boards(
    wall,
    [
      [24.2, 4.4],
      [26.72, 8.05],
      [29.31, 4.35],
    ],
    8.13,
    pair
  );

  for (const light of pair) lancet(wall, light, 8.13);

  barge(
    wall,
    [
      [24.6, 5],
      [26.65, 8.2],
      [29.8, 3.7],
    ],
    8.55
  );
}

function north(b: ModelBuilder) {
  const wall = facing(b, "north");
  const window = pointed(15.75, 1.3, [4.9, 8.9]);

  boards(
    wall,
    [
      [11.36, 6.55],
      [15.55, 12.55],
      [19.29, 6.55],
    ],
    13.93,
    [window]
  );
  great(wall, window, 13.93, true);
  barge(
    wall,
    [
      [10.95, 5.85],
      [15.55, 12.7],
      [19.74, 5.85],
    ],
    14.36
  );

  // The aisle's three cross gables, with two tall lights in each.
  const gables = [21.3, 25.5, 29.42];

  const lights = gables.flatMap((u) =>
    [-0.36, 0.36].map((off) => pointed(u + off, 0.25, [3.05, 5.65]))
  );

  boards(
    wall,
    [
      [19.28, 6.2],
      [21.3, 7.95],
      [23.55, 5.8],
      [25.5, 7.95],
      [27.4, 5.8],
      [29.42, 7.95],
      [30.95, 5.5],
    ],
    12.15,
    lights
  );

  for (const [i, light] of lights.entries())
    lancet(wall, light, 12.15, { glow: i < 4 ? 0x383838 : 0x101010 });

  barge(
    wall,
    [
      [19.5, 6.35],
      [21.3, 8.1],
      [23.55, 5.9],
      [25.5, 8.1],
      [27.4, 5.9],
      [29.42, 8.1],
      [31.4, 5],
    ],
    12.6,
    0.3
  );

  const porch = pointed(32.35, 0.2, [1.9, 3.8]);
  boards(
    wall,
    [
      [30.95, 4.75],
      [33.72, 4.75],
    ],
    10.72,
    [porch]
  );
  lancet(wall, porch, 10.72);

  boards(
    wall,
    [
      [31, 7.58],
      [35.6, 7.58],
    ],
    8.66,
    [{ u: around(33.2, 0.6), y: [4.8, 6.95] }],
    4.7
  );
  eye(wall, 33.2, [5, 6.6], 8.66);
  teeth(wall, [31.9, 34.7], 6.85, 8.66);

  // The vestry, and the gable that looks over its roof.
  const panes = [3.3, 3.85, 4.42, 5.75].map((u): Opening => ({
    u: around(u, 0.2),
    y: [1.75, 2.65],
  }));

  boards(
    wall,
    [
      [0, 2.95],
      [11.36, 2.95],
    ],
    13.13,
    panes,
    -1
  );

  for (const pane of panes) lancet(wall, pane, 13.13, { glow: 0x202020 });

  boards(
    wall,
    [
      [7.9, 6.7],
      [8.93, 7.95],
      [11.34, 4.5],
    ],
    10.23,
    [],
    3.5
  );
  barge(
    wall,
    [
      [7.9, 6.75],
      [8.93, 8.15],
      [11.34, 4.65],
    ],
    10.55,
    0.28
  );
}

function east(b: ModelBuilder) {
  const wall = facing(b, "east");

  const side = pointed(4.4, 0.42, [4.4, 6.25]);
  boards(
    wall,
    [
      [1.2, 6.6],
      [5, 6.6],
    ],
    2.6,
    [side],
    -1
  );
  lancet(wall, side, 2.6);

  // Three-sided lights in the gables either side of the apse.
  for (const [top, v, u, y] of [
    [
      [
        [5.26, 4.5],
        [7.6, 7.35],
        [9.1, 5.5],
      ],
      8.17,
      7.55,
      4.3,
    ],
    [
      [
        [16.67, 5.6],
        [18.38, 7.95],
        [20.72, 4.6],
      ],
      8.47,
      18.05,
      4.4,
    ],
  ] satisfies [Span[], number, number, number][]) {
    boards(wall, top, v, [{ u: around(u, 0.6), y: [y, y + 1.1] }], 3.1);
    barge(
      wall,
      top.map(([p, q]): Span => [p, q + 0.2]),
      v + 0.42,
      0.28
    );
    b.use(GLASS, 0x282828);

    const light: Span[] = [
      [u - 0.55, y],
      [u + 0.55, y],
      [u + 0.36, y + 0.6],
      [u, y + 1.05],
      [u - 0.36, y + 0.6],
    ];

    flat(wall, light, v + 0.04);
    b.use(TRIM);
    wall.band([light[4], light[3], light[2]], 0.1, v + 0.12, v);
    wall.block(around(u, 0.65), [y - 0.12, y], v + 0.14, v);
  }

  const pair = [22.28, 22.92].map((u) => pointed(u, 0.24, [1.3, 3.55]));
  boards(
    wall,
    [
      [20.27, 3.45],
      [22.72, 6.6],
      [24.76, 3.6],
    ],
    14.02,
    pair,
    -1
  );

  for (const light of pair) lancet(wall, light, 14.02);

  barge(
    wall,
    [
      [19.95, 3.2],
      [22.72, 6.78],
      [25.21, 3],
    ],
    14.44,
    0.3
  );

  // The apse: a pair of lights under one head on each of its faces.
  for (const [from, to] of [
    [
      [11.55, 3.19],
      [13.68, 1.08],
    ],
    [
      [13.68, 1.08],
      [13.68, -1.16],
    ],
    [
      [13.68, -1.16],
      [12.04, -3.61],
    ],
  ] satisfies [Place, Place][]) {
    const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const face = new Elevation(b, from, to);
    const light = pointed(long / 2, 0.5, [3.8, 6.35]);
    boards(
      face,
      [
        [0, 6.9],
        [long, 6.9],
      ],
      0.05,
      [light],
      -1
    );
    lancet(face, light, 0.05, { two: true, glow: 0x505050 });
  }
}

/** The eight-sided vestry, and the flat-roofed store on the other side. */
function outbuildings(b: ModelBuilder) {
  const rounds: Place[][] = [
    [
      [8.95, 7.11],
      [9.57, 7.84],
      [11.65, 8.02],
      [12.74, 7.02],
      [12.82, 5.59],
      [11.61, 4.08],
    ],
    [
      [15.15, -2.55],
      [15.44, -7.4],
      [14.46, -7.46],
    ],
  ];

  for (const round of rounds)
    for (let i = 1; i < round.length; i++) {
      const wall = new Elevation(b, round[i - 1], round[i]);
      boards(
        wall,
        [
          [0, 2.85],
          [wall.length, 2.85],
        ],
        0.05
      );
    }
}

/** Of three or four sides under one roof, between the tower and south door. */
function baptistery(b: ModelBuilder) {
  const RING: Place[] = [
    [-20.1, -4.87],
    [-21.37, -3.78],
    [-21.56, -1.11],
    [-19.72, 1.17],
  ];

  for (let i = 1; i < RING.length; i++) {
    const [from, to] = [RING[i - 1], RING[i]];
    const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const face = new Elevation(b, from, to);

    const lights = (i === 2 ? [-0.42, 0, 0.42] : [0]).map((off) =>
      pointed(long / 2 + off, 0.15, [1.6, 2.55])
    );

    boards(
      face,
      [
        [0, 3],
        [long, 3],
      ],
      0,
      [{ u: [-1, long + 1], y: [1.45, 3] }]
    );
    b.use(TRIM);
    face.block([0, long], [1.38, 1.5], 0.1, 0, "hung");
    face.block([0, long], [2.78, 2.95], 0.08, 0, "hung");

    for (const light of lights) lancet(face, light, 0, { glow: 0x484848 });

    // The blind arches that run round it over the rail.
    const count = Math.round(long / 0.42);
    b.use(BATTEN);

    for (let k = 0; k < count; k++) {
      const u = ((k + 0.5) * long) / count;

      if (lights.some(({ u: [l, r] }) => u > l - 0.2 && u < r + 0.2)) continue;

      const top = head(pointed(u, long / count / 2 - 0.03, [1.5, 2.6]));

      for (let j = 1; j < top.length; j++)
        strip(face, top[j - 1], top[j], 0.05, 0.03);

      strip(
        face,
        [u - long / count / 2, 1.5],
        [u - long / count / 2, 2.3],
        0.05,
        0.03
      );
    }
  }

  // Its iron roof runs up to the nave's wall.
  const wall = facing(b, "west");

  const eave = [
    wall.at([10.35, 2.9, 20.2]),
    wall.at([11.6, 2.9, 21.86]),
    wall.at([14.55, 2.9, 21.86]),
    wall.at([16.6, 2.9, 19.9]),
  ];

  const ridge = [
    wall.at([10.4, 4.6, 18.2]),
    wall.at([13.1, 4.75, 18.6]),
    wall.at([13.1, 4.75, 18.6]),
    wall.at([15.9, 4.6, 18.2]),
  ];

  b.use(IRON);
  const under: Vec = [-19, 0, -1.8];

  for (let i = 1; i < eave.length; i++)
    b.quad(under, eave[i - 1], eave[i], ridge[i], ridge[i - 1]);

  b.triangle(under, ridge[0], ridge[1], wall.at([13.1, 4.75, 18]));
  b.triangle(under, ridge[1], ridge[3], wall.at([13.1, 4.75, 18]));
  b.use(TRIM);

  for (let i = 1; i < eave.length; i++) {
    const [p, q] = [eave[i - 1], eave[i]];
    b.quad(under, p, q, [q[0], q[1] - 0.14, q[2]], [p[0], p[1] - 0.14, p[2]]);
  }
}

/** The eight sides of the belfry, from the one that faces west. */
const BELFRY: [Place, Place][] = [
  [
    [-20.91, -8.45],
    [-21.05, -6.62],
  ],
  [
    [-21.05, -6.62],
    [-19.97, -5.19],
  ],
  [
    [-19.97, -5.19],
    [-18.05, -5.05],
  ],
  [
    [-18.05, -5.05],
    [-16.83, -6.13],
  ],
  [
    [-16.83, -6.13],
    [-16.7, -8.07],
  ],
  [
    [-16.7, -8.07],
    [-17.8, -9.49],
  ],
  [
    [-17.8, -9.49],
    [-19.56, -9.61],
  ],
  [
    [-19.56, -9.61],
    [-20.91, -8.45],
  ],
];

const TOWER: Place[] = [
  [-21.08, -10.06],
  [-21.46, -4.96],
  [-16.35, -4.58],
  [-15.97, -9.68],
];

const SPIRE: Place = [-18.86, -7.33];

function tower(b: ModelBuilder) {
  const [X, Z] = SPIRE;
  const inside: Vec = [X, 5, Z];

  // Its north side, as far back as the porch.
  const north = new Elevation(b, [-19.19, -9.92], [-21.08, -10.05]);
  boards(
    north,
    [
      [0, 7.5],
      [north.length, 7.5],
    ],
    0.05
  );

  // The skirt of roof round the belfry's foot, which rises at each corner.
  const edge = TOWER.map(([x, z]): Vec => {
    const [dx, dz] = [x - X, z - Z];
    const reach = Math.hypot(dx, dz);

    return [x + (dx / reach) * 0.42, 7.56, z + (dz / reach) * 0.42];
  });

  b.use(TRIM);

  for (let i = 0; i < 4; i++) {
    const [p, q] = [edge[i], edge[(i + 1) % 4]];
    b.quad(inside, p, q, [q[0], 7.4, q[2]], [p[0], 7.4, p[2]]);
    b.quad(
      [X, 12, Z],
      [p[0], 7.4, p[2]],
      [q[0], 7.4, q[2]],
      [X, 7.4, Z],
      [X, 7.4, Z]
    );
  }

  b.use(SKIRT);

  for (let i = 0; i < 4; i++) {
    const [p, q] = [edge[i], edge[(i + 1) % 4]];
    const [from, to] = BELFRY[i * 2];
    const [, next] = BELFRY[i * 2 + 1];
    b.quad(inside, p, q, [to[0], 8.12, to[1]], [from[0], 8.12, from[1]]);

    // A corner's pyramid leans on the slanting face behind it.
    const lean: Vec = [(to[0] + next[0]) / 2, 8.95, (to[1] + next[1]) / 2];
    b.triangle(inside, q, [to[0], 8.12, to[1]], lean);
    b.triangle(inside, q, [next[0], 8.12, next[1]], lean);
  }

  for (const [i, [from, to]] of BELFRY.entries()) {
    const face = new Elevation(b, from, to);
    const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
    boards(
      face,
      [
        [0, 10.05],
        [long, 10.05],
      ],
      0.03,
      [{ u: around(long / 2, 0.45), y: [8.1, 9.95] }],
      7.6
    );
    b.use(TRIM);
    face.block([-0.04, 0.08], [7.6, 10.05], 0.09, 0, "upright");
    b.use(0x484848);

    if (i % 2) {
      // Three lobes, and a slat across them.
      const lobes: Span[] = [
        [-0.32, 9.2],
        [0.32, 9.2],
        [0.4, 9.36],
        [0.3, 9.52],
        [0.17, 9.55],
        [0.14, 9.72],
        [0, 9.82],
        [-0.14, 9.72],
        [-0.17, 9.55],
        [-0.3, 9.52],
        [-0.4, 9.36],
      ];

      flat(
        face,
        lobes.map(([u, y]) => [long / 2 + u, y]),
        0.06
      );
      b.use(TRIM);
      face.band(
        head(pointed(long / 2, 0.44, [9.2, 9.95])),
        0.09,
        0.14,
        0.03,
        false
      );
      face.block(around(long / 2, 0.5), [9.08, 9.18], 0.14, 0.03);

      for (const y of [9.33, 9.5])
        face.block(around(long / 2, 0.26), [y, y + 0.05], 0.09, 0.05, "hung");
    } else {
      const light = pointed(long / 2, 0.32, [8.2, 9.85]);
      flat(face, outline(light), 0.06);
      b.use(TRIM);
      face.surround(light, 0.1, 0.15, 0.03);
      b.use(BATTEN);

      for (let y = 8.26; y < 9.6; y += 0.17)
        face.moulding(
          around(long / 2, y > 9.4 ? 0.2 : 0.3),
          [
            [0.13, y],
            [0.07, y + 0.1],
          ],
          false
        );
    }
  }

  // The spire: slates that flare out over the belfry.
  const ring = (y: number, reach: number): Vec[] =>
    BELFRY.map(([[x, z]]) => [X + (x - X) * reach, y, Z + (z - Z) * reach]);

  b.use(TRIM);
  b.loft([ring(9.92, 1.02), ring(10, 1.15)], { caps: false });
  b.use(SLATE);
  b.loft(
    [
      ring(10, 1.16),
      ring(10.6, 1.03),
      ring(11.6, 0.9),
      ring(14, 0.665),
      ring(20.2, 0.09),
    ],
    { caps: false }
  );

  // Courses of slates, now and then, a shade lighter.
  b.use(0x626262);

  for (const [y, reach] of [
    [11.6, 0.9],
    [12.9, 0.774],
    [14.3, 0.638],
    [15.8, 0.5],
    [17.4, 0.352],
  ])
    b.loft([ring(y, reach + 0.012), ring(y + 0.16, reach - 0.002)], {
      caps: false,
    });

  // The finial: a copper cap, a rod and an open cross.
  b.use(COPPER);
  b.loft([ring(20.05, 0.13), ring(20.35, 0.1), ring(20.9, 0.03)]);
  b.sides = 5;
  b.cylinder([X, 20.8, Z], [X, 23, Z], 0.045);
  b.sides = 8;
  b.box([X - 0.09, 21.25, Z - 0.09], [X + 0.09, 21.4, Z + 0.09]);
  b.box([X - 0.03, 22.35, Z - 0.42], [X + 0.03, 22.42, Z + 0.42]);

  for (const side of [-1, 1])
    b.box(
      [X - 0.03, 22.18, Z + side * 0.24 - 0.03],
      [X + 0.03, 22.6, Z + side * 0.24 + 0.03]
    );
}

/** Copper along the ridges, and the lamps over the ways in. */
function trimmings(b: ModelBuilder) {
  const wall = facing(b, "west");
  b.use(COPPER);

  // u, y, and how far out from and to.
  for (const [u, y, from, to] of [
    [12.87, 12.68, 18.6, 5.6],
    [18.08, 7.55, 20, 13],
    [4.42, 6.34, 20.3, 17.6],
  ])
    wall.block(around(u, 0.09), [y - 0.1, y + 0.06], from, to);

  for (const [u, y, v] of [
    [20.66, 3.9, 19.9],
    [2.7, 3.9, 17.5],
  ]) {
    b.use(BOARD);
    wall.block(around(u, 0.03), [y + 0.34, y + 0.4], v, v - 0.4);
    wall.block(around(u, 0.13), [y + 0.26, y + 0.34], v + 0.13, v - 0.13);
    b.use(0xb0b0b0, LAMP);
    wall.block(around(u, 0.09), [y, y + 0.26], v + 0.09, v - 0.09);
  }
}

const GONE: Civic["gone"] = [
  {
    outline: [
      [-20.3, -5.3],
      [-21.75, -3.95],
      [-21.95, -0.95],
      [-20, 1.75],
      [-17.9, 1.75],
      [-17.4, -5.3],
    ],
    high: 4.6,
  },
];

function create() {
  const b = new ModelBuilder();
  west(b);
  south(b);
  north(b);
  east(b);
  outbuildings(b);
  baptistery(b);
  tower(b);
  trimmings(b);

  return { solid: b.build() };
}

export const oldStPauls: Civic = {
  id: "oldStPauls",
  name: "Old Saint Paul's",
  osm: 47116383,
  site: [1749111, 5429043.5, 12.5],
  gone: GONE,
  create,
};
