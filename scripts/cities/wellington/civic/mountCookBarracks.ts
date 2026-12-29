import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, head, type Opening, type Span } from "./elevation";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The old Mount Cook Police Barracks at Buckle and Tasman Streets, of the 1890s:
// two storeys of red brick, with striped arches and bands, moulded blocks up
// its corners and a lamp over the door.
//
// Where the windows are is off the council's photos of all four sides, of 2025.
// The stripes, the deep sides of the openings, the corners, the lamp, the
// plaque and the gates are from Alixun's street photos of that year on
// Panoramax, which show the Buckle Street front from its west end.
//
// The council's walls stand about a metre taller than the photos have them, so
// what's on them is spread that much further up. Both street walls are taken
// out and drawn again, with openings as deep as they are; the other two are the
// council's, with the front's bands carried on round the west one. How the sashes and
// the door are divided is a guess, and so is the gates' far end.

// The council's corners: east, west, and the south one down Tasman Street.
const EAST: Place = [7.16, -5.8];
const WEST: Place = [-4.79, -10.95];
const SOUTH: Place = [4.23, 7.93];
const BACK: Place = [-10.15, 1.27];

const TOP = 8.55;
const FOOT = -2.4;
const PLINTH = 0.32;

/** Half a window, and how deep it's set. */
const HALF = 0.57;
const DEEP = 0.3;

const UPPER: Span = [5.45, 8.12];
const LOWER: Span = [1.12, 4.1];

// Greys.
const BRICK = 0x585858;
const BLOCK = 0x686868;
const CREAM = 0xb8b8b8;
const BLACK = 0x3c3c3c;
const PAINT = 0x484848;
const SASH = 0xc0c0c0;
const DOOR = 0xb0b0b0;
const IRON = 0x3e3e3e;
const CONCRETE = 0x8c8c8c;

const window = (u: number, y: Span): Opening => ({
  u: [u - HALF, u + HALF],
  y,
  rise: HALF,
});

/** A flat upright piece on a wall. */
function plate(e: Elevation, [l, r]: Span, [low, high]: Span, v: number) {
  e.face(
    [
      [l, low, v],
      [r, low, v],
      [r, high, v],
      [l, high, v],
    ],
    [0, 0, 1]
  );
}

/** Black and cream bricks round an arch, on its face and back into it. */
function striped(e: Elevation, { u: [l, r], y: [, top] }: Opening) {
  const middle = (l + r) / 2;
  const spring = top - HALF;
  const n = 19;

  const at = (i: number, radius: number): Span => {
    const angle = Math.PI * (1 - i / n);

    return [
      middle + Math.cos(angle) * radius,
      spring + Math.sin(angle) * radius,
    ];
  };

  for (let i = 0; i < n; i++) {
    e.b.use(i % 2 ? CREAM : BLACK);
    const [p, q] = [at(i, HALF - 0.008), at(i + 1, HALF - 0.008)];
    const [s, t] = [at(i + 1, HALF + 0.31), at(i, HALF + 0.31)];

    e.face(
      [
        [...p, 0.025],
        [...q, 0.025],
        [...s, 0.025],
        [...t, 0.025],
      ],
      [0, 0, 1]
    );
    e.face(
      [
        [...p, 0.025],
        [...q, 0.025],
        [...q, -DEEP],
        [...p, -DEEP],
      ],
      [middle - (p[0] + q[0]) / 2, spring - (p[1] + q[1]) / 2, 0]
    );
  }
}

/** The band where the arches start: a cream course between two black ones. */
function band(e: Elevation, wall: Span, y: number, holes: readonly Span[]) {
  let from = wall[0];

  for (const [l, r] of [...holes, [wall[1], wall[1]] satisfies Span]) {
    for (const [tone, low, high] of [
      [BLACK, -0.36, -0.24],
      [CREAM, -0.24, -0.12],
      [BLACK, -0.12, 0],
    ]) {
      e.b.use(tone);
      plate(e, [from, l], [y + low, y + high], 0.025);
    }

    from = r;
  }
}

/** A sash window, set back in its arch, and the sill under it. */
function sash(e: Elevation, glass: PaneBuilder, hole: Opening) {
  const { b } = e;
  const [l, r] = hole.u;
  const [foot, top] = hole.y;
  const spring = top - HALF;
  const rim = 0.09;
  const line = head(hole);
  const middle = (l + r) / 2;

  const inner = line.map(([u, y]): Span => [
    middle + ((u - middle) * (HALF - rim)) / HALF,
    spring + ((y - spring) * (HALF - rim)) / HALF,
  ]);

  b.use(SASH);

  for (let i = 1; i < line.length; i++)
    e.face(
      [line[i - 1], line[i], inner[i], inner[i - 1]].map(([u, y]) => [
        u,
        y,
        -0.2,
      ]),
      [0, 0, 1]
    );

  plate(e, [l, l + rim], [foot, spring], -0.2);
  plate(e, [r - rim, r], [foot, spring], -0.2);
  plate(e, [l + rim, r - rim], [foot, foot + 0.12], -0.2);
  const half = (foot + top) / 2 - 0.05;
  plate(e, [l + rim, r - rim], [half, half + 0.08], -0.19);
  e.glaze(glass, hole, { v: -0.235, across: 1, lit: 0.5 });

  b.use(PAINT);
  e.block([l - 0.16, r + 0.16], [foot - 0.2, foot], 0.14, -DEEP);
}

/** The front door: a panelled leaf under a round fanlight, up a step. */
function door(e: Elevation, glass: PaneBuilder, hole: Opening) {
  const { b } = e;
  const [l, r] = hole.u;
  const [foot, top] = hole.y;
  const spring = top - HALF - 0.1;
  e.glaze(
    glass,
    { u: hole.u, y: [spring, top] },
    { v: -0.22, across: 2, lit: 1, glow: 0x78 }
  );
  b.use(SASH);
  plate(e, [l, r], [spring - 0.06, spring + 0.08], -0.17);
  plate(e, [l, l + 0.12], [foot, spring], -0.17);
  plate(e, [r - 0.12, r], [foot, spring], -0.17);
  b.use(DOOR);
  plate(e, [l, r], [foot, spring], -0.2);
  b.use(0x949494);

  for (const [p, q] of [
    [l + 0.2, l + HALF - 0.05],
    [l + HALF + 0.05, r - 0.2],
  ])
    for (const y of [
      [foot + 0.25, foot + 1.05],
      [foot + 1.25, spring - 0.2],
    ] satisfies Span[])
      plate(e, [p, q], y, -0.19);

  b.use(PAINT);
  e.block([l, r], [FOOT, foot], 0.06, -DEEP);
  e.block([l - 0.1, r + 0.1], [FOOT, foot - 0.18], 0.4, 0);
}

/** Moulded blocks up a corner, long and short in turn. */
function quoins(e: Elevation, corner: number, way: -1 | 1) {
  const course = 0.315;
  const n = Math.floor((TOP - 0.15 - PLINTH) / course);

  for (let i = 0; i < n; i++) {
    const long = i % 2 === 0;
    const to = corner + way * (long ? 0.44 : 0.24);
    const y = PLINTH + i * course;
    e.b.use(long ? BLOCK : 0x626262);
    e.block(
      [Math.min(corner, to), Math.max(corner, to)],
      [y + 0.01, y + course - 0.01],
      long ? 0.06 : 0.035,
      0,
      long ? "all" : "upright"
    );

    // The flower on each long one.
    if (!long) continue;
    e.b.use(0x545454);
    e.disc(corner + way * 0.24, y + course / 2, 0.085, 0.065, { sides: 6 });
  }
}

/** A street front, from one corner to the other. */
function front(
  e: Elevation,
  glass: PaneBuilder,
  windows: readonly number[],
  way?: number
) {
  const { b, length } = e;
  const wall: Span = [0, length];

  const upper = [...windows, ...(way === undefined ? [] : [way])]
    .toSorted((p, q) => p - q)
    .map((u) => window(u, UPPER));

  const lower = windows.map((u) => window(u, LOWER));

  const entry =
    way === undefined ? [] : [window(way, [PLINTH - 0.12, LOWER[1]])];

  const below = [...lower, ...entry].toSorted((p, q) => p.u[0] - q.u[0]);

  b.use(BRICK);
  e.skin(wall, [PLINTH - 0.12, TOP + 0.05], 0, [...upper, ...below], -DEEP);

  for (const hole of [...upper, ...lower]) sash(e, glass, hole);

  for (const hole of [...upper, ...below]) striped(e, hole);

  for (const [holes, y] of [
    [upper, UPPER[1]],
    [below, LOWER[1]],
  ] as const)
    band(
      e,
      wall,
      y - HALF,
      holes.map(({ u }) => u)
    );

  // The painted plinth, which stops for the door.
  b.use(PAINT);
  let from = -0.06;

  for (const to of [...entry.map((hole) => hole.u), [length + 0.06, 0]]) {
    e.moulding(
      [from, to[0]],
      [
        [0.09, FOOT],
        [0.09, PLINTH - 0.06],
        [0, PLINTH],
      ]
    );
    from = to[1];
  }

  // A moulding under the eaves.
  e.moulding(
    [0, length],
    [
      [0, TOP - 0.34],
      [0.1, TOP - 0.24],
      [0.1, TOP - 0.1],
      [0.22, TOP],
    ]
  );
  quoins(e, 0, 1);
  quoins(e, length, -1);

  for (const hole of entry) door(e, glass, hole);
}

/** The police lamp over the door, on its bracket, and the plaque beside it. */
function lamp(e: Elevation, u: number, y: number) {
  const { b } = e;
  const out = 0.5;

  const ring = (up: number, radius: number): Vec[] =>
    Array.from({ length: 6 }, (_, i) => {
      const angle = (i / 6) * Math.PI * 2;

      return e.at([
        u + Math.cos(angle) * radius,
        y + up,
        out + Math.sin(angle) * radius,
      ]);
    });

  b.use(IRON);
  b.cylinder(e.at([u, y - 0.42, 0]), e.at([u, y - 0.08, out]), 0.035);
  e.block([u - 0.05, u + 0.05], [y - 0.6, y - 0.1], 0.04);
  b.loft([ring(-0.12, 0.03), ring(0, 0.13)]);
  b.use(0x808080, 0xffffff);
  b.loft([ring(0, 0.12), ring(0.32, 0.18)], { caps: false });
  b.use(IRON);
  b.loft([ring(0.32, 0.23), ring(0.46, 0.09), ring(0.68, 0.015)]);
}

/** The drive's iron gates, west of the Buckle Street front. */
function gates(e: Elevation) {
  const { b } = e;
  const from = e.length;
  b.use(IRON);

  for (const [u, high] of [
    [from + 0.12, 3.5],
    [from + 3.15, 2.9],
  ]) {
    e.block([u, u + 0.36], [FOOT, high], 0.12, -0.24);
    e.block([u - 0.07, u + 0.43], [high - 0.22, high], 0.19, -0.31);
    e.block([u - 0.05, u + 0.41], [FOOT, 0.75], 0.17, -0.29);
  }

  for (const [l, r] of [
    [from + 0.5, from + 1.8],
    [from + 1.84, from + 3.14],
  ]) {
    for (const u of [l, r - 0.06])
      e.block([u, u + 0.06], [0.4, 2.85], 0, -0.06, "upright");

    for (const y of [0.45, 0.85, 2.3, 2.79])
      e.block([l, r], [y, y + 0.06], 0.01, -0.05);

    e.row([l + 0.12, r - 0.1], [0.45, 2.33], -0.01, 0.125, 0.025, -0.04);
    e.band(
      [
        [l, 2.33],
        [r, 2.8],
      ],
      0.035,
      -0.01,
      -0.04
    );
    e.band(
      [
        [l, 2.8],
        [r, 2.33],
      ],
      0.035,
      -0.01,
      -0.04
    );
  }

  // The brick pier they end at.
  const pier: Span = [from + 3.55, from + 4.55];
  b.use(BRICK);
  e.block(pier, [FOOT, 2.55], 0.05, -0.45);
  b.use(CONCRETE);
  e.block([pier[0] - 0.08, pier[1] + 0.08], [2.55, 2.75], 0.13, -0.53);
}

/** The west wall: the bands carry on round it, and so do the corner's blocks. */
function west(b: ModelBuilder) {
  const e = new Elevation(b, WEST, BACK);

  band(e, [0.4, e.length], UPPER[1] - HALF, [
    [2.13, 3.03],
    [7.24, 8.04],
    [9.24, 10.14],
  ]);
  band(e, [0.4, e.length], LOWER[1] - HALF, [[2.13, 3.03]]);
  quoins(e, 0, 1);
  b.use(IRON);
  b.cylinder(e.at([0.62, FOOT, 0.09]), e.at([0.62, TOP - 0.2, 0.09]), 0.055);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();

  const buckle = new Elevation(b, EAST, WEST);
  const way = 6.84;
  front(buckle, glass, [2.28, 4.38, 9.26, 11.32], way);
  lamp(buckle, way, 4.95);
  b.use(0x8e8e8e);
  buckle.disc(8.06, 2.85, 0.22, 0.05, { sides: 14, back: 0 });
  gates(buckle);

  front(new Elevation(b, SOUTH, EAST), glass, [3.32, 7.37, 11.42]);
  west(b);

  return { solid: b.build(), glass: glass.build() };
}

/** A strip along a wall, for what's taken out of the council's model. */
const along = ([x, z]: Place, [p, q]: Place): Place[] => {
  const length = Math.hypot(p - x, q - z);
  const [dx, dz] = [((p - x) / length) * 0.05, ((q - z) / length) * 0.05];

  return [
    [x - dz, z + dx],
    [p - dz, q + dx],
    [p + dz, q - dx],
    [x + dz, z - dx],
  ];
};

export const mountCookBarracks: Civic = {
  id: "mountCookBarracks",
  name: "Old Mount Cook Police Barracks",
  osm: 534186206,
  site: [1748864.7, 5426542.5, 18.6],
  gone: [
    { outline: along(EAST, WEST), high: 8.45 },
    { outline: along(SOUTH, EAST), high: 8.45 },
  ],
  create,
};
