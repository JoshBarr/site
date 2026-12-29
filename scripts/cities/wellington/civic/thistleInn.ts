import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, type Span } from "./elevation";
import type { Place } from "./plan";
import type { Civic } from "./types";

// The Thistle Inn at the foot of Mulgrave Street, one of the country's oldest
// pubs: rebuilt in 1866, in wide white boards, with its corner cut off for the
// door under a painted sign.
//
// The council's 2022 model has its walls, its roof and the low wing beside it,
// with the offices built round the back. Its windows are read off their aerial
// photos. The rest is from Michal Klajban's photos of both fronts and the sign
// (2015), Canley's from the corner (2019) and Panamitsu's of 2026, on Wikimedia
// Commons: the frames, the ledges, the names, the lamps, and the terrace it
// stands on, with its rubble walls, rail and steps.
//
// The ground here is a little lower in the scene than in life, so the terrace
// stands higher over the street. The rubble's stones are only roughly their
// sizes.

const TRIM = 0xdadada;
const GROOVE = 0x9c9c9c;
const LETTER = 0x3a3a3a;
const DOOR = 0x3e3e3e;
const PANEL = 0x4c4c4c;
const GLASS = 0x444444;
const TIMBER = 0x747474;
const BRICK = 0x646464;
const JOINT = 0x747474;
const PAVING = 0x666666;
const RUBBLE = 0x464646;
const STONES = [0x5c5c5c, 0x525252, 0x686868];
const FITTING = 0xa8a8a8;
const LAMP = 0xffffff;
const THISTLE = 0x7c7c7c;

/** The corners of its two fronts, from the low wing round to the back. */
const CORNERS: Place[] = [
  [-1.9, -2.54],
  [-2.19, 3.5],
  [7.54, 4.07],
  [8.61, 3.08],
  [9.41, -10.62],
];

/** The terrace's level, and what's under the ground all round it. */
const LEVEL = 0.05;
const FOOT = -3.2;

/** Its windows and doors, from the left of each front. */
const SOUTH = { windows: [2.15, 5, 7.8], door: 5 };
const EAST = { windows: [1.38, 3.33, 5.38, 7.43, 9.63, 12.38], door: 5.38 };

const HALF = 0.44;
const UPPER: Span = [4.75, 6.5];
const LOWER: Span = [1.3, 3.35];

/** What it's drawn into goes out sideways: for letters wider than they're tall. */
class Stretched extends ModelBuilder {
  constructor(
    private readonly onto: ModelBuilder,
    private readonly centre: Vec,
    private readonly along: Place,
    private readonly by: number
  ) {
    super();
  }

  override quad(inside: Vec, a: Vec, b: Vec, c: Vec, d: Vec) {
    const pull = (p: Vec): Vec => {
      const [dx, dz] = this.along;

      const far =
        ((p[0] - this.centre[0]) * dx + (p[2] - this.centre[2]) * dz) *
        (this.by - 1);

      return [p[0] + dx * far, p[1], p[2] + dz * far];
    };

    this.onto.quad(pull(inside), pull(a), pull(b), pull(c), pull(d));
  }
}

/** Mouldings of [out, up] that turn every corner of a line on plan. */
function around(b: ModelBuilder, line: Place[], profile: Span[]) {
  const normal = ([ax, az]: Place, [bx, bz]: Place): Place => {
    const long = Math.hypot(bx - ax, bz - az);

    return [-(bz - az) / long, (bx - ax) / long];
  };

  b.loft(
    line.map(([x, z], i) => {
      const before = normal(line[Math.max(i - 1, 0)], line[Math.max(i, 1)]);

      const last = line.length - 1;

      const after = normal(
        line[Math.min(i, last - 1)],
        line[Math.min(i + 1, last)]
      );

      const [nx, nz] = [before[0] + after[0], before[1] + after[1]];
      const k = 1 + before[0] * after[0] + before[1] * after[1];

      return profile.map(([out, y]): Vec => [
        x + (nx / k) * out,
        y,
        z + (nz / k) * out,
      ]);
    }),
    { caps: false, ring: false }
  );
}

const flat = (wall: Elevation, [l, r]: Span, [low, high]: Span, v: number) =>
  wall.face(
    [
      [l, low, v],
      [r, low, v],
      [r, high, v],
      [l, high, v],
    ],
    [0, 0, 1]
  );

/** The white frame round a window, on a sill with two brackets. */
function frame(
  wall: Elevation,
  u: number,
  [sill, top]: Span,
  crowned: boolean
) {
  const { b } = wall;
  b.use(TRIM);

  for (const side of [-1, 1]) {
    const [p, q] = [u + side * HALF, u + side * (HALF + 0.14)];

    wall.block(
      [Math.min(p, q), Math.max(p, q)],
      [sill, top],
      0.08,
      0,
      "upright"
    );
  }

  const [l, r] = [u - HALF - 0.14, u + HALF + 0.14];
  wall.block([l, r], [top, crowned ? top + 0.14 : 3.9], 0.08, 0, "hung");

  if (!crowned) {
    wall.block([l, r], [sill - 0.09, sill], 0.1, 0);

    return;
  }

  wall.block([l - 0.05, r + 0.05], [top + 0.14, top + 0.21], 0.15, 0);
  wall.block([l - 0.05, r + 0.05], [sill - 0.1, sill], 0.16, 0);

  for (const at of [l + 0.06, r - 0.06])
    wall.block(
      [at - 0.06, at + 0.06],
      [sill - 0.22, sill - 0.1],
      0.09,
      0,
      "hung"
    );
}

/** A dark door in four panels, with a light over it. */
function doorway(wall: Elevation, u: number, foot: number, half = 0.42) {
  const { b } = wall;
  b.use(DOOR);
  flat(wall, [u - half, u + half], [foot, 2.72], 0.05);
  b.use(GLASS, 0x303030);
  flat(wall, [u - half, u + half], [2.8, 3.42], 0.05);
  b.use(TRIM);
  wall.block([u - half, u + half], [2.71, 2.81], 0.08, 0.04, "hung");
  b.use(PANEL);

  for (const side of [-1, 1])
    for (const [low, high] of [
      [0.12, 0.8],
      [1, 2.5],
    ])
      flat(
        wall,
        [
          u + side * half * 0.5 - half * 0.32,
          u + side * half * 0.5 + half * 0.32,
        ],
        [foot + low, foot + high],
        0.065
      );

  frame(wall, u, [foot, 3.42], false);
  b.use(PAVING);
  wall.block([u - 0.7, u + 0.7], [LEVEL - 0.1, foot - 0.09], 0.45, 0);
}

/** A little lamp that shines up and down the boards. */
function lamp(wall: Elevation, u: number, y: number) {
  wall.b.use(FITTING, LAMP);
  wall.block([u - 0.05, u + 0.05], [y - 0.07, y + 0.07], 0.14, 0.02);
}

function name(wall: Elevation, along: Place, u: number) {
  const centre = wall.at([u, 0, 0]);

  wall.b.use(LETTER);
  const [start, end] = [wall.place(0, 0), wall.place(10, 0)];

  new Elevation(new Stretched(wall.b, centre, along, 1.95), start, end).letters(
    "THE THISTLE INN",
    [u, 6.8, 0.03],
    0.26,
    {
      weight: 0.24,
      depth: 0.01,
      flat: true,
    }
  );
}

/** Which way a wall between two of the corners goes. */
function between(b: ModelBuilder, from: number) {
  const [p, q] = [CORNERS[from], CORNERS[from + 1]];
  const long = Math.hypot(q[0] - p[0], q[1] - p[1]);

  return {
    wall: new Elevation(b, p, q),
    along: [(q[0] - p[0]) / long, (q[1] - p[1]) / long] satisfies Place,
    long,
  };
}

function fronts(b: ModelBuilder) {
  for (const [from, { windows, door }, sign] of [
    [1, SOUTH, 4.65],
    [3, EAST, 4.65],
  ] as const) {
    const { wall, along, long } = between(b, from);

    for (const u of windows) {
      frame(wall, u, UPPER, true);

      if (u !== door && u < 12) frame(wall, u, LOWER, false);
    }

    doorway(wall, door, 0.3);
    name(wall, along, sign);

    // Boards up the corners.
    b.use(TRIM);

    for (const u of [0, long - 0.16])
      wall.block([u, u + 0.16], [0, 7.2], 0.05, 0, "upright");

    windows.slice(1).forEach((u, i) => {
      if (u > 12) return;
      const middle = (u + windows[i]) / 2;
      lamp(wall, middle, 6.05);

      if (u !== door) lamp(wall, middle, 3.05);
    });
  }

  b.use(TRIM);
  around(b, CORNERS, [
    [0, 7.18],
    [0.05, 7.2],
    [0.07, 7.28],
    [0.2, 7.36],
    [0.23, 7.44],
    [0.36, 7.52],
    [0.38, 7.62],
    [0, 7.68],
  ]);
  around(b, CORNERS, [
    [0, 3.88],
    [0.07, 3.9],
    [0.07, 3.96],
    [0.15, 4.03],
    [0.16, 4.1],
    [0, 4.16],
  ]);
}

/** The far end of the front to Mulgrave Street, past a pipe down the wall. */
function end(b: ModelBuilder) {
  const { wall } = between(b, 3);
  const u = 12.38;

  b.use(GLASS, 0x383838);
  flat(wall, [u - 0.72, u + 0.72], [0.2, 3.4], 0.05);
  b.use(TRIM);

  for (const at of [-0.8, -0.4, 0.4, 0.8])
    wall.block([u + at - 0.05, u + at + 0.05], [0.2, 3.4], 0.1, 0, "upright");

  for (const y of [2.55, 3.4])
    wall.block([u - 0.85, u + 0.85], [y, y + 0.1], 0.1, 0);

  for (const at of [10.85, 13.55]) {
    b.sides = 6;
    b.cylinder(wall.at([at, LEVEL, 0.1]), wall.at([at, 6.95, 0.1]), 0.055);
    wall.shape(
      [
        [at - 0.07, 6.85],
        [at + 0.07, 6.85],
        [at + 0.16, 7.16],
        [at - 0.16, 7.16],
      ],
      0.22,
      0
    );
  }
}

/** The corner: its door, and over that the sign, lit from its foot. */
function corner(b: ModelBuilder) {
  const { wall, long } = between(b, 2);
  const u = long / 2;

  b.use(TRIM);

  for (const at of [0, long - 0.22])
    wall.block([at, at + 0.22], [0, 7.2], 0.06, 0, "upright");

  wall.block([0.22, long - 0.22], [6.62, 6.75], 0.16, 0);
  wall.block([0.22, long - 0.22], [4.72, 4.84], 0.14, 0);

  const [low, high] = [4.84, 6.62];
  const half = 0.4;
  b.use(0xd8d8d8, 0x707070);
  flat(wall, [u - half, u + half], [low, high], 0.04);
  b.use(TRIM);

  for (const side of [-1, 1])
    wall.block(
      side < 0 ? [u - half - 0.1, u - half] : [u + half, u + half + 0.1],
      [low, high],
      0.1,
      0,
      "upright"
    );

  b.use(LETTER);
  wall.letters("THE", [u, 6.27, 0.05], 0.2, {
    weight: 0.26,
    depth: 0.01,
    flat: true,
  });
  wall.letters("INN", [u, 5.26, 0.05], 0.2, {
    weight: 0.26,
    depth: 0.01,
    flat: true,
  });
  wall.letters("ESTD 1840", [u, 5.03, 0.05], 0.09, { depth: 0.01, flat: true });

  // The thistle: its stalk, its head and tuft, and a leaf to each side.
  b.use(THISTLE, 0x303030);

  const paint = (points: Span[]) =>
    wall.face(
      points.map(([x, y]) => [u + x, y, 0.055]),
      [0, 0, 1]
    );

  paint([
    [-0.012, 5.5],
    [0.012, 5.5],
    [0.012, 5.84],
    [-0.012, 5.84],
  ]);
  wall.disc(u, 5.9, 0.075, 0.055, { sides: 8 });
  paint([
    [-0.04, 5.96],
    [0.04, 5.96],
    [0.09, 6.12],
    [-0.09, 6.12],
  ]);

  for (const side of [-1, 1]) {
    paint([
      [0, 5.58],
      [side * 0.2, 5.66],
      [side * 0.24, 5.84],
      [side * 0.08, 5.72],
    ]);
    paint([
      [side * 0.18, 5.72],
      [side * 0.27, 5.92],
      [side * 0.31, 6.16],
      [side * 0.2, 5.98],
    ]);
  }

  b.use(0x4c4c4c);
  wall.block([u - 0.16, u + 0.16], [4.7, 4.86], 0.44, 0.26);

  // Its two leaves, and the light over them.
  b.use(DOOR);
  flat(wall, [u - 0.5, u + 0.5], [0.3, 2.85], 0.05);
  b.use(GLASS, 0x484848);
  flat(wall, [u - 0.5, u + 0.5], [2.95, 3.6], 0.05);
  b.use(0x808080);
  wall.disc(u, 3.31, 0.17, 0.06, { sides: 10 });
  b.use(TRIM);
  wall.block([u - 0.5, u + 0.5], [2.85, 2.95], 0.09, 0, "hung");
  wall.block([0.22, long - 0.22], [3.6, 3.9], 0.08, 0, "hung");
  b.use(PANEL);

  for (const side of [-1, 1])
    for (const [p, q] of [
      [0.42, 1.2],
      [1.35, 2.7],
    ])
      flat(
        wall,
        [u + side * 0.26 - 0.16, u + side * 0.26 + 0.16],
        [p, q],
        0.065
      );

  b.use(0x3a3a3a);
  flat(wall, [u - 0.012, u + 0.012], [0.3, 2.85], 0.07);
  b.use(PAVING);
  wall.block([0.1, long - 0.1], [LEVEL - 0.1, 0.22], 0.5, 0);
}

/** A bar from one place to another, square to the ground. */
function bar(b: ModelBuilder, from: Vec, to: Vec, wide: number, tall: number) {
  const long = Math.hypot(to[0] - from[0], to[2] - from[2]);

  const [nx, nz] = [
    (-(to[2] - from[2]) / long) * wide * 0.5,
    ((to[0] - from[0]) / long) * wide * 0.5,
  ];

  b.loft(
    [from, to].map(([x, y, z]) =>
      [
        [-1, 0],
        [1, 0],
        [1, 1],
        [-1, 1],
      ].map(([side, up]): Vec => [x + nx * side, y + tall * up, z + nz * side])
    ),
    { caps: false }
  );
}

/** White posts with two rails, along a line at the feet of them. */
function rail(b: ModelBuilder, line: Vec[]) {
  b.use(TRIM);

  for (let i = 1; i < line.length; i++) {
    const [p, q] = [line[i - 1], line[i]];

    const n = Math.max(
      1,
      Math.round(Math.hypot(q[0] - p[0], q[2] - p[2]) / 1.9)
    );

    for (const y of [0.52, 0.98])
      bar(b, [p[0], p[1] + y, p[2]], [q[0], q[1] + y, q[2]], 0.06, 0.11);

    for (let k = i > 1 ? 1 : 0; k <= n; k++) {
      const [x, y, z] = [0, 1, 2].map((a) => p[a] + ((q[a] - p[a]) * k) / n);
      b.box([x - 0.055, y - 0.3, z - 0.055], [x + 0.055, y + 1.1, z + 0.055]);
    }
  }
}

/** A wall of rough stones up to the terrace, seen from the left of `to`. */
function rubble(b: ModelBuilder, from: Place, to: Place) {
  const wall = new Elevation(b, from, to);
  b.use(RUBBLE);
  flat(wall, [0, wall.length], [FOOT, LEVEL], 0);

  const across = Math.max(1, Math.round(wall.length / 0.62));

  for (let row = 0; row < 4; row++)
    for (let i = 0; i < across; i++) {
      const jog = Math.sin(i * 12.9 + row * 78.2 + from[0] * 3.1);
      const other = Math.sin(i * 39.3 + row * 11.1 + from[1] * 5.7);
      const wide = wall.length / across;
      const l = (i + (row % 2 ? 0.18 : 0) + jog * 0.12) * wide;
      const r = l + wide * (0.9 + other * 0.06);
      const y = LEVEL - 0.08 - row * 0.52 + other * 0.04;

      if (l < 0 || r > wall.length) continue;
      b.use(STONES[(i * 7 + row * 5) % 3]);

      wall.face(
        [
          [l + 0.06, y - 0.48, 0.03],
          [r - 0.03, y - 0.45 + jog * 0.05, 0.03],
          [r, y - 0.08, 0.05],
          [l + 0.04, y + jog * 0.03, 0.05],
        ],
        [0, 0, 1]
      );
    }
}

/** What it stands on: paved, with steps down to the street's corner. */
function terrace(b: ModelBuilder) {
  b.use(PAVING);

  for (const floor of [
    [
      [-2.2, 3.4],
      [-2.2, 5.2],
      [6.6, 7.3],
      [6.6, 3.9],
    ],
    [
      [6.6, 3.9],
      [6.6, 6],
      [8.5, 6],
      [8.5, 3],
    ],
    [
      [8.5, 3],
      [8.5, 8.2],
      [10.2, 7.6],
      [10.55, 3],
    ],
    [
      [8.5, 3],
      [10.55, 3],
      [11.4, -10.7],
      [9.3, -10.7],
    ],
  ])
    b.polygon(
      [floor[0][0], -9, floor[0][1]],
      floor.map(([x, z]): Vec => [x, LEVEL, z])
    );

  const steps = 11;

  for (let i = 0; i < steps; i++) {
    const y = LEVEL - (i + 1) * 0.21;
    b.use(0x5a5a5a);
    b.box([6.6, y - 0.5, 6 + i * 0.25], [8.5, y, 6.25 + i * 0.25]);
  }

  for (const [from, to] of [
    [
      [-2.2, 3.6],
      [-2.2, 5.2],
    ],
    [
      [-2.2, 5.2],
      [6.6, 7.3],
    ],
    [
      [6.6, 7.3],
      [6.6, 6],
    ],
    [
      [8.5, 6],
      [8.5, 8.2],
    ],
    [
      [8.5, 8.2],
      [10.2, 7.6],
    ],
    [
      [10.2, 7.6],
      [10.55, 3],
    ],
    [
      [10.55, 3],
      [11.4, -10.7],
    ],
  ] satisfies [Place, Place][])
    rubble(b, from, to);

  const low = LEVEL - steps * 0.21;
  const end = 6 + steps * 0.25;
  rail(b, [
    [-2.05, LEVEL, 5.08],
    [6.5, LEVEL, 7.08],
    [6.52, LEVEL, 6.1],
    [6.52, low, end],
  ]);
  rail(b, [
    [8.6, low, end],
    [8.6, LEVEL, 6.1],
    [10.18, LEVEL, 6.1],
    [10.42, LEVEL, 3],
    [11.25, LEVEL, -10.4],
  ]);
}

/** The low wing to the west: brick, white louvres, and doors under a ledge. */
function wing(b: ModelBuilder) {
  const wall = new Elevation(b, [-11.42, 2.03], [-6.43, 2.37]);
  const long = wall.length;
  b.use(BRICK);
  flat(wall, [0, long], [-1.5, 2.4], 0.03);
  b.use(JOINT);

  for (let y = -0.4; y < 2.4; y += 0.2)
    flat(wall, [0, long], [y, y + 0.02], 0.04);

  b.use(TRIM);
  wall.block([0, long], [2.4, 3.7], 0.1, 0);
  wall.block([0, long], [5.1, 5.6], 0.14, 0);
  b.use(GROOVE);

  for (let y = 2.52; y < 3.65; y += 0.14)
    flat(wall, [0.1, long - 0.1], [y, y + 0.05], 0.115);

  b.use(TRIM);

  for (const u of [0, 1.6, 3.3, long - 0.1])
    wall.block([u, u + 0.1], [3.7, 5.1], 0.08, 0, "upright");

  b.sides = 6;
  b.cylinder(wall.at([long, -1, 0.1]), wall.at([long, 5.2, 0.1]), 0.06);

  const doors = new Elevation(b, [-6.05, 2.57], [-2.21, 2.81]);
  b.use(TRIM);

  doors.block([0, doors.length], [2.68, 2.98], 0.55, 0);
  doors.block([0, 0.14], [-1, 2.68], 0.06, 0, "upright");
  doors.block([3.3, 3.42], [-1, 2.68], 0.06, 0, "upright");
  b.use(TIMBER);
  flat(doors, [0.4, 3.3], [0, 2.5], 0.03);
  b.use(GLASS, 0x606060);

  for (let i = 0; i < 4; i++)
    flat(doors, [0.52 + i * 0.72, 0.99 + i * 0.72], [0.35, 2.35], 0.045);

  // The pavement up to it.
  b.use(PAVING);
  b.polygon(
    [-6, -9, 4],
    [
      [-11.6, -0.05, 2],
      [-2.2, 0, 2.8],
      [-2.2, -1.1, 5.2],
      [-11.6, -0.5, 4.6],
    ]
  );
}

function create() {
  const b = new ModelBuilder();

  fronts(b);
  end(b);
  corner(b);
  terrace(b);
  wing(b);

  return { solid: b.build() };
}

export const thistleInn: Civic = {
  id: "thistleInn",
  name: "Thistle Inn",
  osm: 1149566648,
  site: [1749044.5, 5428887.6, 7.3],
  create,
};
