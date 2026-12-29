import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { away, course } from "./backbencher";
import { strip } from "./chapelParts";
import { Elevation, type Span } from "./elevation";
import { widthOf } from "./letters";
import type { Place } from "./plan";
import { chimney, panelled, roof, sash } from "./sextonsCottage";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// Weir House, the university's hall of residence above the Cable Car, by
// William Gray Young: the wing of 1932, white with a tiled roof, and a portico
// of four columns with the college's arms in its pediment.
//
// All of it is modelled, as the council's block is of when it was wrapped in
// scaffolding, and has that for its walls. The plan, the roof's heights and the
// chimneys are off that block, and the dormers off the council's aerial photo
// (2025). The entrance is off the university's photos (2025) and Darren
// Zhang's on Wikimedia Commons (2012), as are the windows to the courtyard,
// the chimney there and the door with a balcony. The windows of the other
// sides are where the council's aerial ones show them through the scaffolding.
//
// Guessed: the south end, which is behind trees, taken from the north one; what
// the long east side has at the foot of it; and the stairs' window. The ground
// is drawn a little lower than it is, so the windows downstairs are too.

const WALL = 0xbebebe;
const TRIM = 0xcccccc;
const SHADE = 0xa6a6a6;
const LEAF = 0xaeaeae;
const RED = 0x484848;
const GREEN = 0x4e4e4e;
const TILE = 0x646464;
const LAP = 0x525252;
const SOFFIT = 0xa8a8a8;
const COPPER = 0x8c8c8c;
const PIPE = 0x5c5c5c;
const STEP = 0x828282;

const LOW = -4.6;

/** Where the walls stop: under the high roof, and under the wings' lower ones. */
const HIGH = 10.75;
const WING = 9.8;

/** What's between two sills, floor by floor from the top. */
const UPPER: Span = [8.85, 10.42];
const MIDDLE: Span = [5.5, 7.15];
const GROUND: Span = [2.35, 4.3];
const BASEMENT: Span = [-0.65, 1];

/** The eaves' corners, round from the north-east. */
const EAVES = {
  northEast: [14.2, -25],
  northWest: [2.1, -25.7],
  northStep: [1.2, -13],
  court: [0.6, -2.9],
  courtFront: [-0.5, -1.8],
  frontWest: [-21, -0.9],
  backWest: [-20.6, 11],
  yard: [-1.2, 10.05],
  yardSide: [-0.25, 11],
  southStep: [-0.6, 17.9],
  southWest: [-1.4, 30.5],
  southEast: [10.5, 31.2],
  southTurn: [11.2, 18.5],
  southBay: [12.4, 18.6],
  southBayIn: [12.9, 10.2],
  ledgeSouth: [11.8, 10.1],
  ledgeNorth: [12.6, -3.9],
  northBayIn: [13.7, -3.8],
  northBay: [14.2, -12.2],
  northTurn: [13.4, -12.3],
} satisfies Record<string, Place>;

type Corner = keyof typeof EAVES;

const mix = (p: Vec, q: Vec, t: number): Vec => [
  p[0] + (q[0] - p[0]) * t,
  p[1] + (q[1] - p[1]) * t,
  p[2] + (q[2] - p[2]) * t,
];

/** The walls stand in under the eaves. */
const WALLS = new Map<string, Place>();

{
  const names = Object.keys(EAVES);
  const ring: Place[] = Object.values(EAVES);
  const [last, first] = [ring[ring.length - 1], ring[0]];
  const inner = away([last, ...ring, first], -0.5);
  names.forEach((name, i) => WALLS.set(name, inner[i + 1]));
}

const wall = (corner: Corner): Place => WALLS.get(corner) ?? EAVES[corner];

/** A face between two corners, from its left. */
class Face extends Elevation {
  readonly long: number;

  constructor(
    b: ModelBuilder,
    private readonly from: Place,
    private readonly to: Place
  ) {
    super(b, from, to);
    this.long = Math.hypot(to[0] - from[0], to[1] - from[1]);
  }

  /** Along it to where x is `x`, or on the long sides where z is `z`. */
  along({ x, z }: { x?: number; z?: number }) {
    const [i, at] = x === undefined ? [1, z ?? 0] : [0, x];

    return ((at - this.from[i]) / (this.to[i] - this.from[i])) * this.long;
  }
}

const face = (b: ModelBuilder, from: Corner, to: Corner) =>
  new Face(b, wall(from), wall(to));

/** Which of its rooms have their lights on. */
const glowOf = (seed: number) => ((seed * 7) % 11 < 5 ? 0x74 : 0x18);

let rooms = 0;

function pane(
  e: Elevation,
  glass: PaneBuilder,
  u: number,
  y: Span,
  { v = 0, half = 0.5, across = 3 } = {}
) {
  rooms += 1;
  sash(
    e,
    glass,
    { u: [u - half, u + half], y },
    { trim: TRIM, across, up: 4, wide: 0.1, v, glow: glowOf(rooms) }
  );
}

/** A window on each floor, with a keystone over the lowest of the big ones. */
function bay(
  e: Elevation,
  glass: PaneBuilder,
  u: number,
  floors: readonly Span[]
) {
  for (const floor of floors) {
    pane(e, glass, u, floor);

    if (floor !== GROUND) continue;
    e.b.use(GREEN);
    e.shape(
      [
        [u - 0.13, 4.46],
        [u + 0.13, 4.46],
        [u + 0.2, 4.94],
        [u - 0.2, 4.94],
      ],
      0.08,
      0
    );
  }
}

const BELOW = [MIDDLE, GROUND];
const ALL = [UPPER, MIDDLE, GROUND];

/** A window up through the eaves, in a box with a flat copper top. */
function dormer(e: Elevation, glass: PaneBuilder, u: number, round = false) {
  const { b } = e;
  b.use(WALL);
  e.block([u - 0.78, u + 0.78], [8.45, 10.7], 0.05, -1.5, "upright");
  pane(e, glass, u, UPPER, { v: 0.05 });
  b.use(TRIM);

  if (round) {
    const over = Array.from({ length: 7 }, (_, i): Span => {
      const turn = 0.6 - (1.2 * i) / 6;

      return [u - Math.sin(turn) * 1.72, 9.55 + Math.cos(turn) * 1.72];
    });

    e.shape([[u - 0.97, 10.62], ...over, [u + 0.97, 10.62]], 0.24, -1.55);

    return;
  }

  e.block([u - 0.95, u + 0.95], [10.62, 10.84], 0.24, -1.45);
  b.use(COPPER);
  b.polygon(
    e.at([u, 9, -0.6]),
    [
      [u - 0.92, 10.86, 0.21],
      [u + 0.92, 10.86, 0.21],
      [u + 0.92, 10.98, -1.5],
      [u - 0.92, 10.98, -1.5],
    ].map(([x, y, v]) => e.at([x, y, v]))
  );
}

const TILES = {
  paint: TILE,
  line: LAP,
  courses: 0.42,
  under: SOFFIT,
  thick: 0.13,
};

/**
 * A slope from its eaves' left end round by its ridge, open at the eaves for
 * what comes up through them: `cuts` along it, as high as `to`.
 */
function slope(
  b: ModelBuilder,
  [e0, e1, ...ridge]: Vec[],
  cuts: readonly Span[],
  to: number
) {
  const [r1, r0] = [ridge[0], ridge[ridge.length - 1]];

  const [u0, u1] = [
    mix(e0, r0, (to - e0[1]) / (r0[1] - e0[1])),
    mix(e1, r1, (to - e1[1]) / (r1[1] - e1[1])),
  ];

  roof(b, [u0, u1, ...ridge], TILES);

  const long = Math.hypot(e1[0] - e0[0], e1[2] - e0[2]);
  const way: Place = [(e1[0] - e0[0]) / long, (e1[2] - e0[2]) / long];
  const reach = (p: Vec) => (p[0] - e0[0]) * way[0] + (p[2] - e0[2]) * way[1];
  const [from, until] = [reach(u0), reach(u1)];

  const upper = (at: number) => mix(u0, u1, (at - from) / (until - from));
  const lower = (at: number) => mix(e0, e1, at / long);

  let left = 0;

  for (const [p, q] of [...cuts, [long, long]]) {
    roof(
      b,
      [
        lower(left),
        lower(p),
        p === long ? u1 : upper(p),
        left === 0 ? u0 : upper(left),
      ],
      TILES
    );
    left = q;
  }
}

function roofs(b: ModelBuilder, cuts: ReadonlyMap<string, readonly Span[]>) {
  const lift = (corner: Corner, y = 10.8): Vec => [
    EAVES[corner][0],
    y,
    EAVES[corner][1],
  ];

  const ridgeNorth: Vec = [6.8, 15.05, -7.2];
  const ridgeSouth: Vec = [5.7, 15.05, 12.9];
  const meet: Vec = [6.19, 15.05, 3.9];
  const gable: Vec = [-20.8, 14.75, 5.1];

  const north: [Vec, Vec] = [
    [8.3, 14, -8.4],
    [9.2, 14, -8.4],
  ];

  const south: [Vec, Vec] = [
    [6.9, 14.1, 14.1],
    [8, 14.1, 14.2],
  ];

  for (const corners of [
    [lift("northStep"), lift("court"), meet, ridgeNorth],
    [lift("court"), lift("courtFront"), meet],
    [lift("backWest"), lift("yard"), meet, gable],
    [lift("yard"), lift("yardSide"), meet],
    [lift("yardSide"), lift("southStep"), ridgeSouth, meet],
    [lift("southStep"), lift("southBay"), south[1], south[0], ridgeSouth],
    [lift("southBay"), lift("southBayIn"), south[1]],
    [lift("southBayIn"), lift("ledgeSouth"), south[0], south[1]],
    [
      lift("ledgeSouth"),
      lift("ledgeNorth"),
      north[0],
      ridgeNorth,
      ridgeSouth,
      south[0],
    ],
    [lift("ledgeNorth"), lift("northBayIn"), north[1], north[0]],
    [lift("northBayIn"), lift("northBay"), north[1]],
    [lift("northStep"), lift("northBay"), north[1], north[0], ridgeNorth],
  ])
    roof(b, corners, TILES);

  slope(
    b,
    [lift("courtFront"), lift("frontWest"), gable, meet],
    cuts.get("front") ?? [],
    11.66
  );

  // The wings' roofs run in under the high one.
  const [n0, n1]: Vec[] = [
    [7.1, 13.5, -9.2],
    [7.7, 13.5, -19.9],
  ];

  const [s0, s1]: Vec[] = [
    [5.4, 13.8, 14.4],
    [4.7, 13.8, 25.7],
  ];

  const under: Vec[] = [
    [1.17, 9.9, -12.5],
    [13.37, 9.9, -11.8],
    [-0.57, 9.9, 17.4],
    [11.23, 9.9, 18],
  ];

  for (const [name, corners] of [
    ["northWest", [lift("northWest", 9.9), under[0], n0, n1]],
    ["northEast", [under[1], lift("northEast", 9.9), n1, n0]],
    ["northEnd", [lift("northEast", 9.9), lift("northWest", 9.9), n1]],
    ["southWest", [under[2], lift("southWest", 9.9), s1, s0]],
    ["southEast", [lift("southEast", 9.9), under[3], s0, s1]],
    ["southEnd", [lift("southWest", 9.9), lift("southEast", 9.9), s1]],
  ] satisfies [string, Vec[]][])
    slope(b, corners, cuts.get(name) ?? [], 10.96);
}

function walls(b: ModelBuilder) {
  const corners: Corner[] = [
    "northEast",
    "northWest",
    "northStep",
    "court",
    "courtFront",
    "frontWest",
    "backWest",
    "yard",
    "yardSide",
    "southStep",
    "southWest",
    "southEast",
    "southTurn",
    "southBay",
    "southBayIn",
    "northBayIn",
    "northBay",
    "northTurn",
    "northEast",
  ];

  const wings = new Set(["northEast", "northWest", "southWest", "southEast"]);
  b.use(WALL);

  for (let i = 1; i < corners.length; i++) {
    const [p, q] = [corners[i - 1], corners[i]];
    const e = face(b, p, q);
    const ledge = p === "southBayIn";
    const top = ledge ? 8.4 : wings.has(p) || wings.has(q) ? WING : HIGH;
    strip(e, [0, e.long], [LOW, top], 0);
  }

  // Over the wings' roofs, the ends of the high one's walls.
  for (const [p, q] of [
    ["northBay", "northStep"],
    ["southStep", "southBay"],
  ] satisfies [Corner, Corner][]) {
    const e = face(b, p, q);
    strip(e, [0, e.long], [WING - 0.4, HIGH], 0);
  }

  // The east side's top floor stands back, behind a flat white ledge.
  for (const [p, q] of [
    ["southBayIn", "ledgeSouth"],
    ["ledgeSouth", "ledgeNorth"],
    ["ledgeNorth", "northBayIn"],
  ] satisfies [Corner, Corner][]) {
    const e = face(b, p, q);
    strip(e, [0, e.long], [8.3, HIGH], 0);
  }

  b.use(TRIM);
  b.polygon(
    [12.5, 0, 3],
    (
      [
        "southBayIn",
        "ledgeSouth",
        "ledgeNorth",
        "northBayIn",
      ] satisfies Corner[]
    ).map((corner): Vec => {
      const [x, z] = wall(corner);

      return [x, 8.42, z];
    })
  );

  // The gable, with a small shutter in it.
  const e = face(b, "frontWest", "backWest");
  b.use(WALL);
  e.face(
    [
      [0, HIGH, 0],
      [e.long, HIGH, 0],
      [e.along({ z: 5.1 }), 14.62, 0],
    ],
    [0, 0, 1]
  );
  b.use(TRIM);
  e.block(
    [e.along({ z: 5.1 }) - 0.6, e.along({ z: 5.1 }) + 0.6],
    [11.9, 13.2],
    0.05,
    0
  );
  b.use(GREEN);
  strip(
    e,
    [e.along({ z: 5.1 }) - 0.48, e.along({ z: 5.1 }) + 0.48],
    [12, 13.1],
    0.06
  );

  // The dark red string goes right round, from the end that nobody sees.
  const start = e.place(e.long / 2, 0);

  const line = [
    start,
    ...corners.slice(6).map(wall),
    ...corners.slice(1, 6).map(wall),
    start,
  ];

  b.use(RED);
  course(b, line, [
    [0, 7.85],
    [0.07, 7.88],
    [0.09, 8.08],
    [0.24, 8.2],
    [0.27, 8.38],
    [0, 8.44],
  ]);
  b.use(SHADE);
  course(b, line, [
    [0.015, 7.5],
    [0.03, 7.5],
    [0.03, 7.54],
  ]);
}

/** A tapering round column with leaves about its head, on a square foot. */
function column(e: Elevation, u: number, v: number) {
  const { b } = e;
  b.use(TRIM);
  e.block([u - 0.42, u + 0.42], [0.3, 1.32], v + 0.42, v - 0.42);

  const ring = (radius: number, y: number) =>
    Array.from({ length: 14 }, (_, i): Vec => {
      const turn = (Math.PI * 2 * i) / 14;

      return e.at([
        u + Math.cos(turn) * radius,
        y,
        v + Math.sin(turn) * radius,
      ]);
    });

  b.loft([ring(0.4, 1.32), ring(0.4, 1.42), ring(0.33, 1.52)], { caps: false });
  b.loft([ring(0.32, 1.5), ring(0.31, 3.5), ring(0.265, 6.78)], {
    caps: false,
  });
  b.use(SHADE);
  b.loft([ring(0.29, 6.76), ring(0.29, 6.82)]);
  b.use(TRIM);
  b.loft([ring(0.26, 6.82), ring(0.33, 7.12)]);
  b.loft([ring(0.28, 7.12), ring(0.38, 7.46)]);
  b.use(LEAF);

  // Gaps between the leaves.
  for (let i = 0; i < 14; i += 2) {
    const [p, q] = [ring(0.275, 6.86), ring(0.335, 7.09)];
    const [r, s] = [ring(0.3, 7.16), ring(0.375, 7.4)];
    const inside = e.at([u, 7.1, v]);
    const j = (i + 1) % 14;
    b.triangle(inside, p[i], p[j], mix(q[i], q[j], 0.5));
    b.triangle(inside, r[j], r[(j + 1) % 14], mix(s[j], s[(j + 1) % 14], 0.5));
  }

  b.use(TRIM);
  e.block([u - 0.41, u + 0.41], [7.46, 7.6], v + 0.41, v - 0.41);
}

/** An urn with a flame to it. */
function urn(e: Elevation, u: number, v: number, foot: number) {
  const ring = (radius: number, y: number) =>
    Array.from({ length: 8 }, (_, i): Vec => {
      const turn = (Math.PI * (i + 0.5)) / 4;

      return e.at([
        u + Math.cos(turn) * radius,
        foot + y,
        v + Math.sin(turn) * radius,
      ]);
    });

  e.b.use(TRIM);
  e.b.loft(
    [
      [0.2, 0],
      [0.09, 0.1],
      [0.24, 0.3],
      [0.27, 0.62],
      [0.32, 0.68],
      [0.12, 0.78],
      [0.09, 0.86],
      [0.02, 1.1],
    ].map(([radius, y]) => ring(radius, y))
  );
}

/** Words cut dark, spread between two ends. */
function words(e: Elevation, text: string, [l, r]: Span, y: number, v: number) {
  const size = 0.37;
  const letters = [...text];

  const widths = letters.map((letter) =>
    letter === " " ? 0.12 : widthOf(letter) * size
  );

  const gap =
    (r - l - widths.reduce((sum, wide) => sum + wide, 0)) /
    (letters.length - 1);

  let at = l;

  letters.forEach((letter, i) => {
    if (letter !== " ")
      e.letters(letter, [at + widths[i] / 2, y, v], size, { flat: true });

    at += widths[i] + gap;
  });
}

/** The shield in the pediment, between swags of leaves tied with ribbons. */
function arms(e: Elevation, middle: number, y: number, v: number) {
  const { b } = e;
  b.use(TRIM);
  e.shape(
    [
      [middle - 0.34, y + 0.36],
      [middle - 0.32, y - 0.12],
      [middle, y - 0.42],
      [middle + 0.32, y - 0.12],
      [middle + 0.34, y + 0.36],
    ],
    v + 0.09,
    v
  );
  b.use(GREEN);
  strip(e, [middle - 0.24, middle + 0.24], [y + 0.1, y + 0.27], v + 0.1);
  e.face(
    [
      [middle - 0.22, y - 0.05, v + 0.1],
      [middle, y - 0.3, v + 0.1],
      [middle + 0.22, y - 0.05, v + 0.1],
    ],
    [0, 0, 1]
  );

  for (const side of [-1, 1]) {
    const swag = (from: Span, to: Span, drop: number) =>
      Array.from({ length: 6 }, (_, i): Span => {
        const t = side < 0 ? 1 - i / 5 : i / 5;

        return [
          middle + side * (from[0] + (to[0] - from[0]) * t),
          y + from[1] + (to[1] - from[1]) * t - Math.sin(t * Math.PI) * drop,
        ];
      });

    b.use(GREEN);
    e.band(swag([0.42, 0.12], [1.18, 0.12], 0.22), 0.15, v + 0.06, v);
    e.band(swag([0.06, -0.52], [0.4, -0.16], 0.08), 0.11, v + 0.06, v);
    e.shape(
      [
        [middle + side * 1.12, y + 0.16],
        [middle + side * 1.12, y - 0.2],
        [middle + side * 1.22, y - 0.42],
        [middle + side * 1.32, y - 0.2],
        [middle + side * 1.32, y + 0.16],
      ],
      v + 0.06,
      v
    );
    b.use(RED);
    e.disc(middle + side * 1.22, y + 0.26, 0.11, v + 0.07, { sides: 8 });
    e.band(swag([0.12, 0.56], [0.95, 0.38], -0.05), 0.07, v + 0.05, v);

    for (const out of [1.06, 1.38])
      strip(
        e,
        [middle + side * out - 0.03, middle + side * out + 0.03],
        [y - 0.36, y + 0.16],
        v + 0.05
      );
  }

  b.use(RED);
  e.disc(middle, y + 0.6, 0.14, v + 0.07, { sides: 10 });
  b.use(WALL);
  e.disc(middle, y + 0.62, 0.07, v + 0.075, { sides: 8 });
}

/** The front door, in a surround with a scrolled top and the year on it. */
function entrance(e: Elevation, glass: PaneBuilder, middle: number) {
  const { b } = e;
  b.use(0x3e3e3e, 0x6a6a6a);
  strip(e, [middle - 0.72, middle + 0.72], [1.2, 3.75], 0.02);
  b.use(RED);

  for (const u of [middle - 0.72, middle + 0.42])
    e.block([u, u + 0.3], [1.2, 3.75], 0.32, 0.03, "upright");

  b.use(0x747474);
  strip(e, [middle - 0.42, middle + 0.42], [3.1, 3.2], 0.04);
  strip(e, [middle - 0.42, middle + 0.42], [2.05, 2.25], 0.04);
  strip(e, [middle - 0.03, middle + 0.03], [1.2, 3.1], 0.04);
  b.use(TRIM);

  for (const u of [middle - 1.05, middle + 0.72])
    e.block([u, u + 0.33], [1.2, 3.75], 0.2, 0, "upright");

  e.block([middle - 1.05, middle + 1.05], [3.75, 4.32], 0.2, 0);
  e.moulding(
    [middle - 1.25, middle + 1.25],
    [
      [0.2, 4.3],
      [0.3, 4.36],
      [0.42, 4.46],
      [0.42, 4.54],
      [0, 4.58],
    ]
  );
  b.use(RED);
  e.letters("1932", [middle, 3.98, 0.205], 0.22, { flat: true });
  b.use(TRIM);

  for (const side of [-1, 1]) {
    const line = [
      [1.2, 4.56],
      [0.85, 4.66],
      [0.55, 4.88],
      [0.36, 5.12],
    ].map(([out, y]): Span => [middle + side * out, y]);

    if (side > 0) line.reverse();
    e.band(line, 0.13, 0.32, 0);
    e.disc(middle + side * 0.36, 5.1, 0.17, 0.34, { sides: 10, back: 0 });
  }

  e.block([middle - 0.1, middle + 0.1], [4.56, 5.02], 0.2, 0);
  pane(e, glass, middle, MIDDLE, { half: 0.72, across: 4 });
}

function portico(b: ModelBuilder, e: Face, glass: PaneBuilder) {
  const middle = e.along({ x: -10.33 });
  const front = 1.85;
  const columns = [-3.2, -1.27, 1.27, 3.2].map((out) => middle + out);

  // Its floor, a step up from the paving.
  b.use(STEP);
  e.block([middle - 3.75, middle + 3.75], [LOW, 1.2], front + 0.25, 0);
  e.block([middle - 4.1, middle + 4.1], [LOW, 1.02], front + 0.65, 0);

  for (const u of columns) {
    column(e, u, front - 0.42);
    b.use(TRIM);
    e.block([u - 0.27, u + 0.27], [1.2, 6.85], 0.12, 0, "upright");
    e.block([u - 0.34, u + 0.34], [1.2, 1.5], 0.18, 0);
    e.block([u - 0.32, u + 0.32], [6.85, 7.45], 0.2, 0);
    e.block([u - 0.38, u + 0.38], [7.45, 7.6], 0.26, 0);
  }

  for (const side of [-1, 1]) {
    const u = middle + side * 2.24;
    pane(e, glass, u, MIDDLE, { half: 0.48 });
    b.use(TRIM);
    e.block([u - 0.68, u + 0.68], [5.12, 5.24], 0.1, 0);
    e.block([u - 0.68, u + 0.68], [3.78, 3.9], 0.1, 0);
  }

  entrance(e, glass, middle);

  // The beam, with the name, and the pediment on that.
  b.use(TRIM);
  e.block([middle - 3.65, middle + 3.65], [7.6, 8.36], front, 0);
  b.use(RED);
  words(e, "WEIR HOUSE", [middle - 1.36, middle + 1.36], 7.78, front + 0.005);
  b.use(TRIM);
  e.moulding(
    [middle - 3.95, middle + 3.95],
    [
      [front, 8.34],
      [front + 0.12, 8.38],
      [front + 0.3, 8.48],
      [front + 0.33, 8.6],
      [0, 8.64],
    ]
  );

  const [reach, foot, peak] = [3.98, 8.6, 10.36];
  b.use(WALL);
  e.face(
    [
      [middle - reach + 0.3, foot, front - 0.02],
      [middle + reach - 0.3, foot, front - 0.02],
      [middle, peak - 0.14, front - 0.02],
    ],
    [0, 0, 1]
  );
  b.use(TRIM);

  for (const side of [-1, 1]) {
    const slant: Span[] = [
      [middle + side * reach, foot],
      [middle, peak],
    ];

    if (side > 0) slant.reverse();
    e.band(slant, -0.13, front + 0.12, front - 0.05);
    e.band(slant, 0.13, front + 0.33, front - 0.05);

    // Its roof, back to the wall.
    b.quad(
      e.at([middle, 5, 0.8]),
      e.at([middle + side * reach, foot + 0.12, front + 0.33]),
      e.at([middle, peak + 0.13, front + 0.33]),
      e.at([middle, peak + 0.13, 0]),
      e.at([middle + side * reach, foot + 0.12, 0])
    );
  }

  // The two slopes' top edges, joined at the point.
  b.use(TRIM);
  e.shape(
    [
      [middle - 0.06, peak + 0.1],
      [middle, peak - 0.02],
      [middle + 0.06, peak + 0.1],
      [middle, peak + 0.142],
    ],
    front + 0.33,
    front - 0.05
  );
  arms(e, middle, 9.28, front - 0.02);
}

/** What stands up in front of the roof over the portico, with four urns. */
function attic(e: Face, glass: PaneBuilder) {
  const { b } = e;
  const middle = e.along({ x: -10.33 });
  const [out, back] = [0.3, -0.95];
  b.use(WALL);
  e.block([middle - 3.88, middle + 3.88], [8.44, 11.6], out, back);
  b.use(TRIM);

  const band = (u: Span, more: number) => {
    e.moulding(u, [
      [out + more, 10.68],
      [out + more + 0.06, 10.72],
      [out + more + 0.18, 10.84],
      [out + more + 0.18, 10.92],
      [out + more, 10.98],
    ]);
  };

  band([middle - 3.9, middle + 3.9], 0);

  for (const at of [-3.5, -1.4, 1.4, 3.5]) {
    const u = middle + at;
    e.block([u - 0.36, u + 0.36], [8.44, 10.68], out + 0.09, out, "upright");
    band([u - 0.4, u + 0.4], 0.09);
    e.block([u - 0.36, u + 0.36], [10.96, 11.78], out + 0.09, back);
    urn(e, u, out - 0.28, 11.78);
  }

  for (const at of [-2.45, 2.45])
    pane(e, glass, middle + at, UPPER, { v: out, half: 0.48 });
}

/** The chimney up the courtyard's wall. */
function breast(b: ModelBuilder, e: Face) {
  const u = e.along({ z: -21.8 });
  b.use(WALL);
  e.block([u - 1, u + 1], [LOW, 7.86], 0.6, 0);
  b.use(RED);
  e.moulding(
    [u - 1.22, u + 1.22],
    [
      [0.6, 7.85],
      [0.69, 7.9],
      [0.71, 8.08],
      [0.86, 8.2],
      [0.89, 8.38],
      [0, 8.44],
    ]
  );
  b.use(WALL);
  e.block([u - 0.74, u + 0.74], [8.4, 13.55], 0.62, -0.7, "upright");
  b.use(TRIM);

  // Scrolls either side of its foot.
  for (const side of [-1, 1])
    e.shape(
      [
        [u + side * 0.74, 8.42],
        [u + side * 1.04, 8.42],
        [u + side * 1.02, 8.66],
        [u + side * 0.86, 8.86],
        [u + side * 0.74, 9.3],
      ],
      0.5,
      0
    );

  e.block([u - 0.8, u + 0.8], [13.3, 13.42], 0.68, -0.76);
  e.block([u - 0.86, u + 0.86], [13.55, 13.72], 0.74, -0.82);
  e.block([u - 0.94, u + 0.94], [13.72, 13.9], 0.82, -0.9);
}

/** The side door to the courtyard, and a balcony over it. */
function sideDoor(b: ModelBuilder, e: Face, glass: PaneBuilder, u: number) {
  panelled(e, [u - 0.55, u + 0.55], [0.95, 3.35], {
    door: RED,
    panel: 0x545454,
    trim: TRIM,
    wide: 0.24,
  });
  b.use(STEP);
  e.block([u - 0.9, u + 0.9], [LOW, 0.95], 0.6, 0);
  b.use(TRIM);
  e.block([u - 0.85, u + 0.85], [3.6, 4.2], 0.14, 0);
  e.block([u - 1.05, u + 1.05], [4.42, 4.6], 0.66, 0);
  e.moulding(
    [u - 0.95, u + 0.95],
    [
      [0.14, 4.18],
      [0.3, 4.28],
      [0.52, 4.42],
    ]
  );

  // A long window under a blind arch.
  pane(e, glass, u, [4.72, 6.6], { half: 0.46 });
  b.use(TRIM);

  const over = Array.from({ length: 9 }, (_, i): Span => {
    const turn = Math.PI * (i / 8);

    return [u - Math.cos(turn) * 0.6, 6.76 + Math.sin(turn) * 0.6];
  });

  e.band(over, 0.13, 0.07, 0);

  b.use(RED);

  for (const y of [4.72, 5.4])
    e.block([u - 1, u + 1], [y, y + 0.04], 0.62, 0.58);

  for (let i = 0; i <= 8; i++) {
    const at = u - 1 + i / 4;
    strip(e, [at - 0.016, at + 0.016], [4.6, 5.42], 0.6);
  }

  for (const side of [-1, 1])
    for (const y of [4.72, 5.4])
      e.block([u + side - 0.02, u + side + 0.02], [y, y + 0.04], 0.6, 0);
}

/** Dark down to the string, and white under it. */
function drainpipe(e: Elevation, u: number, top = 10.6) {
  e.b.use(PIPE);
  e.block([u - 0.05, u + 0.05], [8.44, top], 0.12, 0.02, "upright");
  e.b.use(TRIM);
  e.block([u - 0.05, u + 0.05], [0, 7.86], 0.11, 0, "upright");
}

function create() {
  rooms = 0;
  const b = new ModelBuilder();
  const glass = new PaneBuilder();

  walls(b);

  // To the courtyard: the front with the portico, and the splayed corner.
  const front = face(b, "courtFront", "frontWest");

  for (const x of [-2.4, -5.35, -15.35, -18.35])
    bay(front, glass, front.along({ x }), ALL);

  for (const x of [-3.9, -16.9]) drainpipe(front, front.along({ x }));
  portico(b, front, glass);
  attic(front, glass);

  const corner = face(b, "court", "courtFront");
  bay(corner, glass, corner.long / 2, ALL);

  const northWest = face(b, "northWest", "northStep");
  const west = face(b, "northStep", "court");

  for (const z of [-19.9, -13.9])
    bay(northWest, glass, northWest.along({ z }), BELOW);

  bay(northWest, glass, northWest.along({ z: -24.2 }), BELOW);
  sideDoor(b, northWest, glass, northWest.along({ z: -16.9 }));

  for (const z of [-18.2, -15.5])
    drainpipe(northWest, northWest.along({ z }), 9.75);

  for (const z of [-10.7, -7.6, -4.1]) bay(west, glass, west.along({ z }), ALL);

  drainpipe(west, west.along({ z: -5.9 }));
  breast(b, northWest);
  b.use(GREEN);
  course(
    b,
    (
      [
        "northWest",
        "northStep",
        "court",
        "courtFront",
        "frontWest",
      ] satisfies Corner[]
    ).map(wall),
    [
      [0.02, LOW],
      [0.05, LOW],
      [0.05, 1.05],
      [0, 1.08],
    ]
  );

  // The north end, and the south one like it.
  const northEnd = face(b, "northEast", "northWest");

  for (const x of [10.8, 8.1, 5.4])
    bay(northEnd, glass, northEnd.along({ x }), BELOW);

  const southEnd = face(b, "southWest", "southEast");

  for (const x of [1.9, 4.65, 7.4])
    bay(southEnd, glass, southEnd.along({ x }), BELOW);

  // The yard at the back, with the stairs' window in three.
  const back = face(b, "backWest", "yard");

  for (const x of [-17.8, -15.1, -12.95, -6.6, -4.5, -2.1])
    bay(back, glass, back.along({ x }), ALL);

  const stairs = back.along({ x: -9.75 });

  for (const [at, half, across] of [
    [0, 0.5, 3],
    [-0.93, 0.17, 1],
    [0.93, 0.17, 1],
  ])
    pane(back, glass, stairs + at, [8.7, 10.42], { half, across });

  const yard = face(b, "yardSide", "southStep");
  bay(yard, glass, yard.along({ z: 15.1 }), ALL);

  const southWest = face(b, "southStep", "southWest");

  for (const z of [18.7, 21.6, 24.7, 27.4])
    bay(southWest, glass, southWest.along({ z }), BELOW);

  // The long side over the hill, a floor deeper.
  const southEast = face(b, "southEast", "southTurn");
  const northEast = face(b, "northTurn", "northEast");
  const deep = [...BELOW, BASEMENT];

  for (const z of [28.1, 25.3, 22.5, 19.65])
    bay(southEast, glass, southEast.along({ z }), deep);

  for (const z of [-13.8, -16.55, -19.3, -22.2])
    bay(northEast, glass, northEast.along({ z }), deep);

  for (const [e, places] of [
    [face(b, "southBay", "southBayIn"), [15.5, 13]],
    [face(b, "northBayIn", "northBay"), [-6.8, -9.3]],
  ] satisfies [Face, number[]][])
    for (const z of places) bay(e, glass, e.along({ z }), [UPPER, ...deep]);

  const long = face(b, "southBayIn", "northBayIn");
  const ledge = face(b, "ledgeSouth", "ledgeNorth");

  for (const z of [8.4, 5.8, 3, 0.2, -2.4]) {
    bay(long, glass, long.along({ z }), deep);
    bay(ledge, glass, ledge.along({ z }), [UPPER]);
  }

  // Dormers in the wings' roofs, and the eaves cut for them. A cut's measured
  // from the eaves' own end, which isn't the wall's.
  const cuts = new Map<string, Span[]>();

  const cut = (e: Face, corner: Corner, u: number, half: number, more = 0) => {
    const [x, z] = EAVES[corner];
    const [px, pz] = e.place(u, 0.5);
    const at = Math.hypot(px - x, pz - z) + more;

    return [at - half, at + half] satisfies Span;
  };

  cuts.set("front", [
    cut(front, "courtFront", front.along({ x: -10.33 }), 3.9),
  ]);

  for (const [name, e, corner, places] of [
    [
      "northWest",
      northWest,
      "northWest",
      [{ z: -19.9 }, { z: -16.9 }, { z: -13.9 }],
    ],
    [
      "northEast",
      northEast,
      "northTurn",
      [{ z: -13.8 }, { z: -16.55 }, { z: -19.3 }, { z: -22.2 }],
    ],
    ["northEnd", northEnd, "northEast", [{ x: 10.8 }, { x: 8.1 }, { x: 5.4 }]],
    [
      "southWest",
      southWest,
      "southStep",
      [{ z: 18.7 }, { z: 21.6 }, { z: 24.7 }],
    ],
    [
      "southEast",
      southEast,
      "southEast",
      [{ z: 28.1 }, { z: 25.3 }, { z: 22.5 }, { z: 19.65 }],
    ],
    ["southEnd", southEnd, "southWest", [{ x: 1.9 }, { x: 4.65 }, { x: 7.4 }]],
  ] satisfies [string, Face, Corner, { x?: number; z?: number }[]][]) {
    // The high roof laps over the start of two of them.
    const more = corner === "northTurn" || corner === "southStep" ? 0.5 : 0;

    cuts.set(
      name,
      places.map((place, i) => {
        const u = e.along(place);
        dormer(e, glass, u, places.length === 3 && i === 1 && "x" in place);

        return cut(e, corner, u, 0.86, more);
      })
    );
  }

  roofs(b, cuts);

  for (const [x, z] of [
    [-7.25, 2.65],
    [-13.1, 2.85],
  ])
    chimney(
      b,
      (m, n) => [x + m * 0.62 + n * 0.03, z + n * 0.62 - m * 0.03],
      [12, 17],
      { brick: TRIM }
    );

  return { solid: b.build(), glass: glass.build() };
}

export const weirHouse: Civic = {
  id: "weirHouse",
  name: "Weir House",
  osm: 757776500,
  site: [1748274.2, 5428120.9, 88.6],
  instead: "building",
  create,
};
