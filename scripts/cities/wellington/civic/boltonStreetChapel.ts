import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, head, type Span } from "./elevation";
import type { Place } from "./plan";
import type { Civic } from "./types";

// The chapel in Bolton Street Cemetery: a copy of Frederick Thatcher's little
// mortuary chapel of 1866, put up after that came down for the motorway in
// 1969, in cream boards under a steep shingled roof.
//
// The council's 2022 model has its walls and its roofs, with the porch shut in.
// What it lacks is here: the open porch, with its posts, its half-height sides
// and the struts in its gable, the notice board beside it, the bargeboards and
// gutters, the cross, the long lancets in the gables and the paired windows
// under the eaves. They're from photos by the Friends of Bolton Street Cemetery
// (its north-east corner, 2025), Cliffano Subagio (the south side, 2010) and
// Tom Ackroyd (the porch, 2026), with their places measured off the council's
// aerial photos. The door is shown open, as it is by day.

const PAINT = 0xc8c8c8;

/** As the block's own boards come out, which these carry on from. */
const WALL = 0x919191;
const GROOVE = 0x666666;

const TRIM = 0xdadada;
const SHADE = 0xa2a2a2;
const GLASS = 0x444444;
const DARK = 0x3a3a3a;
const NOTICE = 0x404040;
const STEP = 0x707070;
const LIT = 0x686868;

const SIDES = {
  north: [
    [5.15, -7.1],
    [-5.02, -3.04],
  ],
  south: [
    [-2.9, 2.24],
    [7.26, -1.82],
  ],
  east: [
    [7.26, -1.82],
    [5.15, -7.1],
  ],
  west: [
    [-5.02, -3.04],
    [-2.9, 2.24],
  ],
  porch: [
    [-1.6, 3.06],
    [-0.33, 2.56],
  ],
} satisfies Record<string, [Place, Place]>;

const facing = (b: ModelBuilder, side: keyof typeof SIDES) =>
  new Elevation(b, ...SIDES[side]);

const strip = (wall: Elevation, [l, r]: Span, [low, high]: Span, v: number) =>
  wall.face(
    [
      [l, low, v],
      [r, low, v],
      [r, high, v],
      [l, high, v],
    ],
    [0, 0, 1]
  );

/** Boards from the ground up to `top`, where the block has no wall for them. */
function boards(wall: Elevation, top: number) {
  const { b, length } = wall;
  const foot = -0.5;
  b.use(WALL);
  strip(wall, [0, length], [foot, top], 0.025);
  b.use(GROOVE);

  for (let y = foot + 0.24; y < top - 0.1; y += 0.24)
    strip(wall, [0, length], [y - 0.011, y + 0.011], 0.035);
}

/** Two casements side by side under the eaves, each of eight panes. */
function pair(wall: Elevation, u: number, lit = false) {
  const { b } = wall;
  const [sill, top] = [2.42, 3.7];
  const [inner, outer] = [0.14, 0.45];

  b.use(TRIM);
  wall.block([u - outer - 0.1, u + outer + 0.1], [sill, top + 0.12], 0.06);
  wall.block([u - outer - 0.18, u + outer + 0.18], [sill - 0.09, sill], 0.13);

  for (const side of [-1, 1]) {
    const middle = (u + side * inner + u + side * outer) / 2;
    const half = (outer - inner) / 2;
    b.use(GLASS, lit ? LIT : 0);
    strip(wall, [middle - half, middle + half], [sill + 0.05, top], 0.07);
    b.use(TRIM);
    strip(wall, [middle - 0.013, middle + 0.013], [sill + 0.05, top], 0.08);

    for (const k of [1, 2, 3]) {
      const y = sill + 0.05 + ((top - sill - 0.05) * k) / 4;
      strip(wall, [middle - half, middle + half], [y - 0.013, y + 0.013], 0.08);
    }
  }
}

/** The lancet in the middle of a gable, its two lights crossing in the head. */
function lancet(wall: Elevation, u: number, lit = false) {
  const { b } = wall;
  const [sill, top] = [3.84, 6.72];
  const half = 0.29;

  const hole = {
    u: [u - half, u + half],
    y: [sill, top],
    rise: 0.82,
    pointed: true,
  } as const;

  const line = head(hole);
  const spring = top - hole.rise;

  b.use(GLASS, lit ? LIT : 0);
  wall.face(
    [[u - half, sill], ...line, [u + half, sill]].map(([x, y]) => [x, y, 0.05]),
    [0, 0, 1]
  );

  b.use(TRIM);
  wall.surround(hole, 0.09, 0.09);
  wall.block([u - half - 0.17, u + half + 0.17], [sill - 0.09, sill], 0.15);
  strip(wall, [u - 0.022, u + 0.022], [sill, spring + 0.1], 0.07);

  for (let i = 1; i < 9; i++) {
    const y = sill + ((spring - sill) * i) / 8;
    strip(wall, [u - half, u + half], [y - 0.013, y + 0.013], 0.065);
  }

  // From the middle bar, each light's inner edge goes on to the far side.
  for (const side of [-1, 1])
    wall.face(
      [
        [u - side * 0.02, spring, 0.07],
        [u + side * 0.02, spring, 0.07],
        [u + side * 0.185, spring + 0.49, 0.07],
        [u + side * 0.15, spring + 0.53, 0.07],
      ],
      [0, 0, 1]
    );
}

/** Deep boards down a gable's slopes, out at the edge of the roof. */
function barge(
  wall: Elevation,
  slope: [foot: Span, peak: Span, foot: Span],
  wide: number,
  v: number
) {
  wall.b.use(TRIM);
  wall.band(slope, wide, v, v - 0.07);
  wall.b.use(SHADE);
  wall.band(slope, 0.05, v + 0.02, v - 0.02);
}

/** A gutter along the eaves, with a pipe down the wall at each end. */
function eaves(wall: Elevation, y: number, out: number, pipes: number[]) {
  const { b, length } = wall;
  b.use(TRIM);
  wall.moulding(
    [-0.45, length + 0.45],
    [
      [out - 0.06, y - 0.05],
      [out + 0.02, y - 0.05],
      [out + 0.09, y + 0.06],
      [out - 0.04, y + 0.07],
    ]
  );
  b.sides = 6;

  for (const u of pipes)
    b.cylinder(wall.at([u, -0.3, 0.08]), wall.at([u, y, 0.08]), 0.04);
}

function corners(wall: Elevation, high: number) {
  wall.b.use(TRIM);

  for (const u of [-0.03, wall.length - 0.11])
    wall.block([u, u + 0.14], [-0.4, high], 0.055, 0, "upright");
}

/** The porch's walls: a post at each corner, with boards halfway up between. */
function porch(b: ModelBuilder) {
  const wall = facing(b, "porch");
  const wide = wall.length;
  const u = wide / 2;
  const deep = 1.22;
  const rail = 1.25;

  // The chapel's own wall behind it, then its sides.
  boards(new Elevation(b, [-2.09, 1.92], [-0.77, 1.39]), 4.02);
  boards(new Elevation(b, [-2.07, 1.91], [-1.6, 3.06]), rail);
  boards(new Elevation(b, [-0.33, 2.56], [-0.79, 1.4]), rail);

  b.use(TRIM);

  for (const [l, r] of [
    [0, 0.16],
    [wide - 0.16, wide],
  ] satisfies Span[]) {
    wall.block([l, r], [-0.4, 2.95], 0.03, -0.14);
    wall.block([l + 0.02, r - 0.02], [rail, 2.7], -0.6, -0.7);
    wall.block([l, r], [2.68, 3.34], -0.14, -deep);
    wall.block([l - 0.02, r + 0.02], [rail, rail + 0.06], -0.14, -deep);
  }

  b.use(WALL);
  wall.block([0.02, 0.1], [-0.4, rail], -0.14, -deep);
  wall.block([wide - 0.1, wide - 0.02], [-0.4, rail], -0.14, -deep);

  // The underside of its roof, which the council's model leaves open.
  b.use(SHADE);
  wall.face(
    [
      [0, 3.33, 0],
      [u, 4.25, 0],
      [u, 4.25, -deep],
      [0, 3.33, -deep],
    ],
    [0.6, -0.8, 0]
  );
  wall.face(
    [
      [wide, 3.33, 0],
      [u, 4.25, 0],
      [u, 4.25, -deep],
      [wide, 3.33, -deep],
    ],
    [-0.6, -0.8, 0]
  );

  // The gable: a beam across, with two struts leaning out from its middle.
  b.use(TRIM);
  wall.block([-0.3, wide + 0.3], [2.72, 2.88], 0.44, 0.34);

  for (const side of [-1, 1])
    wall.band(
      [
        [u + side * 0.03, 2.86],
        [u + side * 0.5, 3.48],
      ],
      0.09,
      0.42,
      0.35
    );

  barge(
    wall,
    [
      [u - 1.12, 2.72],
      [u, 4.28],
      [u + 1.12, 2.72],
    ],
    0.2,
    0.49
  );

  const way: Span = [0.26, wide - 0.26];
  b.use(TRIM);
  wall.block([way[0] - 0.09, way[1] + 0.09], [0, 2.44], 0.07 - deep, -deep);
  b.use(DARK);
  strip(wall, way, [0.1, 2.34], 0.08 - deep);

  // Its door, folded back against the side.
  b.use(PAINT);
  wall.block([way[1] - 0.05, way[1]], [0.12, 2.32], -0.42, 0.08 - deep);

  b.use(STEP);
  wall.block([0.02, wide - 0.02], [-0.4, 0.1], 0.12, -deep);
}

/** The notice board beside the porch, under a little gable of its own. */
function notice(b: ModelBuilder) {
  const wall = facing(b, "south");
  const [u, v] = [3.5, 0.75];
  const half = 0.4;
  b.use(TRIM);

  for (const side of [-1, 1]) {
    const post = u + side * half;
    wall.block([post - 0.04, post + 0.04], [-0.4, 1.72], v + 0.05, v - 0.05);
    wall.band(
      [
        [u, 1.76],
        [u + side * 0.2, 2.02],
      ],
      0.05,
      v + 0.03,
      v - 0.03
    );
  }

  wall.block([u - half, u + half], [1.7, 1.77], v + 0.05, v - 0.05);
  barge(
    wall,
    [
      [u - 0.62, 1.52],
      [u, 2.36],
      [u + 0.62, 1.52],
    ],
    0.1,
    v + 0.1
  );
  b.use(NOTICE);
  wall.block(
    [u - half + 0.04, u + half - 0.04],
    [0.55, 1.7],
    v + 0.03,
    v - 0.03
  );
  b.use(PAINT);

  for (const [y, long] of [
    [1.52, 0.2],
    [1.42, 0.24],
    [1.32, 0.17],
    [1.12, 0.12],
  ])
    strip(
      wall,
      [u - 0.28, u - 0.28 + 2 * long],
      [y - 0.02, y + 0.02],
      v + 0.04
    );
}

/** The cross on the east gable. */
function cross(b: ModelBuilder) {
  const wall = facing(b, "east");
  const u = wall.length / 2;
  b.use(TRIM);
  wall.block([u - 0.05, u + 0.05], [8.1, 9.35], 0.45, 0.36);
  wall.block([u - 0.24, u + 0.24], [8.98, 9.08], 0.45, 0.36);
}

function create() {
  const b = new ModelBuilder();

  const north = facing(b, "north");
  [2.35, 5.1, 7.95].forEach((u, i) => pair(north, u, i === 1));
  eaves(north, 3.93, 0.46, [0.08, 10.7]);
  corners(north, 4.1);

  const south = facing(b, "south");
  [5.66, 8.55].forEach((u, i) => pair(south, u, i === 0));
  eaves(south, 3.4, 0.46, [10.7]);
  corners(south, 3.5);

  for (const side of ["east", "west"] as const) {
    const wall = facing(b, side);
    const middle = wall.length / 2;
    const over = side === "east" ? [0.56, 0.72] : [0.72, 0.56];
    const feet = side === "east" ? [3.3, 3.82] : [3.82, 3.3];

    lancet(wall, middle, side === "east");
    corners(wall, 3.9);
    barge(
      wall,
      [
        [-over[0], feet[0] - 0.12],
        [middle, 8.14],
        [wall.length + over[1], feet[1] - 0.12],
      ],
      0.22,
      0.5
    );
  }

  cross(b);
  porch(b);
  notice(b);

  // The ridge, capped along its length.
  b.use(SHADE);

  const ridge = ([x, z]: Place): Vec[] => [
    [x - 0.06, 8.24, z - 0.15],
    [x, 8.4, z],
    [x + 0.06, 8.24, z + 0.15],
  ];

  b.loft([ridge([-4.3, -0.55]), ridge([6.55, -4.88])], {
    caps: false,
    ring: false,
  });

  return { solid: b.build() };
}

export const boltonStreetChapel: Civic = {
  id: "boltonStreetChapel",
  name: "Bolton St Cemetery Chapel",
  osm: 624607128,
  site: [1748592.4, 5428698.8, 22],
  gone: [
    {
      outline: [
        [-2.07, 1.91],
        [-1.6, 3.06],
        [-0.33, 2.56],
        [-0.79, 1.4],
      ],
      high: 4.4,
    },
  ],
  create,
};
