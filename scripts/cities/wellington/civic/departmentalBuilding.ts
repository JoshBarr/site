import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { strip } from "./chapelParts";
import { Elevation, type Opening, type Span } from "./elevation";
import type { Place } from "./plan";
import {
  around,
  front,
  glaze,
  grid,
  outside,
  Panes,
  sweep,
  wallsOf,
} from "./quayParts";
import { prop, rod } from "./shopParts";
import type { Civic } from "./types";

// The Departmental Building of 1940, on Stout Street: eight floors of pale
// stone in two wings with rounded corners, long rows of steel windows that
// carry on round them, a darker granite storey at the foot, and a granite
// porch with lamps either side at the back of the forecourt.
//
// The council's 2022 model has the walls, the roofs and the tower. Where the
// windows go was measured off its aerial photos (2022). What they look like,
// the porch, the lamps and the flagpoles are from photos on Wikimedia Commons
// (2015, 2023) and Heritage New Zealand's list. The council has the porch as
// a solid box, so it's built here. Its depth, the forecourt's steps and where
// the ministry's dark slab stands are judged by eye. The back's windows were
// seen only from the air, and those round the yards behind are the city's own.

const STONE = 0x8e8e8e;
const LEDGE = 0x969696;
const GRANITE = 0x727272;
const PLINTH = 0x7a7a7a;
const PORCH = 0x808080;
const FLUTE = 0x6a6a6a;
const DARK = 0x3c3c3c;
const IRON = 0x505050;
const POLE = 0xb8b8b8;

const DOWN = -1.6;
const FOOT = 6.75;
const TOP = 28.65;
const HIGH = 32.25;
const OUT = 0.26;

/** The rows of windows, from the first floor up. */
const ROWS: Span[] = [
  [6.95, 8.4],
  [10.45, 11.95],
  [14.1, 15.6],
  [17.75, 19.25],
  [21.4, 22.9],
  [25.05, 26.55],
];

const GROUND: Span = [2.6, 4.7];

/** A quarter turn from one place round to another, less the first. */
function turn([x, z]: Place, [p, q]: Place, steps = 4): Place[] {
  const [dx, dz] = [p - x, q - z];
  const centre: Place = [(x + p) / 2 + dz / 2, (z + q) / 2 - dx / 2];
  const from = Math.atan2(z - centre[1], x - centre[0]);

  return Array.from({ length: steps }, (_, i): Place => {
    const angle = from - ((Math.PI / 2) * (i + 1)) / steps;
    const radius = Math.hypot(dx, dz) / Math.SQRT2;

    return [
      centre[0] + Math.cos(angle) * radius,
      centre[1] + Math.sin(angle) * radius,
    ];
  });
}

/** Round the front from the east: a wing, the recess, and the other wing. */
const LINE: Place[] = [
  [41.14, 0.13],
  [17.13, -35.33],
  ...turn([17.13, -35.33], [13.7, -35.72]),
  [4.57, -29.35],
  ...turn([4.57, -29.35], [4.16, -26.73]),
  [8.69, -20.19],
  [-15.58, -3.66],
  [-19.98, -10.31],
  ...turn([-19.98, -10.31], [-22.8, -10.81]),
  [-34.07, -3.2],
];

/** The porch, on the recess: how far along that, and out from it. */
const PORCH_AT: Span = [9.52, 19.86];
const PORCH_OUT = 3.1;

// ---- The walls

/** The long thin ledge under a row of windows. */
function ledge(e: Elevation, [l, r]: Span, y: number) {
  e.b.use(LEDGE);
  e.face(
    [
      [l, y - 0.14, 0],
      [r, y - 0.14, 0],
      [r, y - 0.09, 0.09],
      [l, y - 0.09, 0.09],
    ],
    [0, -0.5, 1]
  );
  e.face(
    [
      [l, y - 0.09, 0.09],
      [r, y - 0.09, 0.09],
      [r, y, 0],
      [l, y, 0],
    ],
    [0, 1, 0.8]
  );
}

const GLAZED = { deep: 0.22, up: 3, blinds: 0.35, lit: 0.45, glow: 0x80 };

/** A length of wall: pale stone over the granite storey. */
function wall(
  e: Elevation,
  panes: Panes,
  columns: readonly Span[],
  seed: number,
  {
    foot = columns,
    ledges = [[columns[0][0] - 0.3, columns[columns.length - 1][1] + 0.3]],
  }: { foot?: readonly Span[]; ledges?: Span[] } = {}
) {
  const { length } = e;
  const across = (u: Span) => Math.max(2, Math.round((u[1] - u[0]) / 0.62));

  // Each width of window has its own number of panes.
  const holes = grid(columns, ROWS);
  const below = grid(foot, [GROUND]);

  e.b.use(STONE);
  e.skin([0, length], [FOOT, TOP], 0, holes, -GLAZED.deep);
  e.b.use(GRANITE);
  e.skin([0, length], [2.2, FOOT], 0, below, -GLAZED.deep);
  e.b.use(PLINTH);
  strip(e, [0, length], [DOWN, 2.2], 0.03);

  [...holes, ...below].forEach((hole, i) =>
    glaze(e, panes, [hole], {
      ...GLAZED,
      across: across(hole.u),
      seed: seed * 100 + i,
    })
  );

  for (const [y] of ROWS) for (const u of ledges) ledge(e, u, y);
}

/** One flat of a rounded corner, all window from side to side. */
function bend(e: Elevation, panes: Panes, seed: number) {
  const u: Span = [0, e.length];
  const window = { ...GLAZED, across: 1, blinds: 0, lit: 1, glow: 0x60, seed };

  const bands = ROWS.map(([, high], i): Span => [
    high,
    ROWS[i + 1]?.[0] ?? TOP,
  ]);

  e.b.use(STONE);

  for (const y of [[FOOT, ROWS[0][0]] as const, ...bands]) strip(e, u, y, 0);

  e.b.use(GRANITE);
  strip(e, u, [GROUND[1], FOOT], 0);
  strip(e, u, [2.2, GROUND[0]], 0);
  e.b.use(PLINTH);
  strip(e, u, [DOWN, 2.2], 0.03);

  for (const y of [GROUND, ...ROWS]) {
    glaze(e, panes, [{ u, y }], window);
    e.b.use(LEDGE);

    // Its head and its sill, over and under the glass.
    for (const [at, up] of [
      [y[0], 1],
      [y[1], -1],
    ])
      e.face(
        [
          [u[0], at, 0],
          [u[1], at, 0],
          [u[1], at, -GLAZED.deep],
          [u[0], at, -GLAZED.deep],
        ],
        [0, up, 0]
      );
  }

  for (const [y] of ROWS) ledge(e, u, y);
}

/** Windows at an even pitch. */
const even = (n: number, from: number, pitch: number, wide: number) =>
  Array.from({ length: n }, (_, i): Span => [
    from + pitch * i,
    from + pitch * i + wide,
  ]);

/**
 * The back, whose windows sit in one long groove to a floor: from as far off
 * as anyone sees it, that looks the same as each in its own opening.
 */
function plainer(
  e: Elevation,
  panes: Panes,
  columns: readonly Span[],
  rows: readonly Span[],
  top: number
) {
  const { b, length } = e;
  const [l, r] = [columns[0][0], columns[columns.length - 1][1]];
  b.use(STONE);
  e.skin(
    [0, length],
    [DOWN, top],
    0,
    rows.map((y) => ({ u: [l, r], y })),
    -GLAZED.deep
  );

  rows.forEach((y, k) => {
    b.use(STONE);

    for (let i = 1; i < columns.length; i++)
      strip(e, [columns[i - 1][1], columns[i][0]], y, 0);

    glaze(e, panes, grid(columns, [y]), {
      ...GLAZED,
      across: 3,
      seed: 40 + k,
    });
  });
}

// ---- The top

/** The two floors set back over the recess, and the tower's shoulders. */
function above(recess: Elevation, b: ModelBuilder, panes: Panes) {
  const [start, end] = [recess.place(-7.8, 0), recess.place(37.4, 0)];
  const e = new Elevation(b, start, end);

  const windows: Span[] = [
    [0.8, 2.4],
    [3.2, 5.1],
    [8.7, 11.2],
    [12.2, 14.8],
    [15.7, 17.4],
    [18.1, 19.4],
    [21.1, 21.9],
    [22.4, 23.1],
    [23.6, 24.3],
    [24.8, 25.6],
    [26.6, 27.5],
    [28.5, 30.3],
    [31.2, 33.9],
    [34.4, 37],
    [38.1, 40.2],
    [40.8, 42.7],
  ];

  b.use(STONE);
  e.skin(
    [0, e.length],
    [TOP, HIGH],
    0,
    grid(windows, [[28.85, 30.15]]),
    -GLAZED.deep
  );
  windows.forEach((u, i) =>
    glaze(e, panes, [{ u, y: [28.85, 30.15] }], {
      ...GLAZED,
      across: Math.max(2, Math.round((u[1] - u[0]) / 0.62)),
      seed: 900 + i,
    })
  );

  for (const u of [
    [0.4, 5.5],
    [8.3, 19.7],
    [20.9, 25.8],
    [26.4, 42.9],
  ] as const)
    ledge(e, u, 28.85);

  // The tower stands on this wall, and steps in from its shoulders.
  b.use(STONE);
  strip(e, [20.75, 25.45], [HIGH, 38.55], 0.02);

  for (const [u, y] of [
    [[19.65, 20.75], 33.3],
    [[25.45, 26.55], 33.3],
    [[20.15, 20.75], 34.3],
    [[25.45, 26.05], 34.3],
  ] as const)
    e.block(u, [HIGH - 0.3, y], 0.02, -1.4);

  b.use(LEDGE);

  for (const u of [
    [0, 19.65],
    [26.55, e.length],
  ] as const)
    e.block(u, [HIGH - 0.25, HIGH + 0.06], 0.08, -0.4);

  return e;
}

/** The plain floors at the sides of the roof, that the street hardly sees. */
function attics(b: ModelBuilder, panes: Panes) {
  const [side, corner] = wallsOf(
    b,
    outside(
      [
        [35.78, 3.98],
        [17.88, -21.14],
        [15.43, -24.75],
      ],
      0.22
    )
  );

  const [east, west] = [
    [
      [12.18, -17.34],
      [1.98, -10.38],
    ],
    [
      [-3.67, -6.53],
      [-14.12, 0.59],
    ],
  ].map(
    ([p, q]) =>
      wallsOf(
        b,
        outside(
          [
            [p[0], p[1]],
            [q[0], q[1]],
          ],
          0.22
        )
      )[0]
  );

  for (const [e, y, low, high, columns] of [
    [side, [28.85, 30.15], TOP, HIGH, even(12, 1, 2.42, 1.65)],
    [corner, [28.85, 30.15], TOP, HIGH, even(1, 1.2, 1, 1.65)],
    [
      east,
      [33, 34.4],
      HIGH - 0.2,
      35.95,
      [
        [1.5, 4.1],
        [5, 7.6],
        [8.5, 11.1],
      ],
    ],
    [
      west,
      [33, 34.4],
      HIGH - 0.2,
      35.95,
      [
        [1.1, 3.9],
        [5.1, 7.1],
        [8.1, 10.9],
      ],
    ],
  ] as const)
    front(e, panes, [0, e.length], [low, high], grid(columns, [y]), STONE, {
      ...GLAZED,
      deep: 0.18,
      across: 3,
      seed: Math.round(low * 7),
    });
}

// ---- The way in

/** The porch: three openings between fluted piers, and the arms over them. */
function porch(recess: Elevation, b: ModelBuilder, panes: Panes) {
  const [l, r] = PORCH_AT;
  const wide = r - l;

  const line: Place[] = [
    recess.place(l, 0),
    recess.place(l, PORCH_OUT),
    recess.place(r, PORCH_OUT),
    recess.place(r, 0),
  ];

  // A wall's left end is on the left from outside: the cheeks first and last.
  const [left, e, right] = wallsOf(b, line);
  const floor = 1.35;
  const top = 6.75;
  const way: Opening = { u: [3.6, 6.74], y: [floor, 5.2] };

  const sides: Opening[] = [
    { u: [1.25, 2.6], y: [1.6, 4.65] },
    { u: [7.74, 9.09], y: [1.6, 4.65] },
  ];

  b.use(PORCH);
  e.skin([0, wide], [DOWN, top], 0, [way, ...sides], -0.75);
  strip(left, [0, left.length], [DOWN, top], 0);
  strip(right, [0, right.length], [DOWN, top], 0);

  // Its roof, with the middle a step higher and fringed ends.
  e.block([-0.06, wide + 0.06], [top - 0.02, top + 0.02], 0.06, -PORCH_OUT);
  e.block(around(wide / 2, 0.95), [top, top + 0.2], 0.08, -0.5);
  b.use(LEDGE);

  for (const [p, q] of [
    [0.05, 2.7],
    [wide - 2.7, wide - 0.05],
  ])
    e.row([p, q], [top - 0.26, top - 0.02], 0.05, 0.2, 0.1);

  // The lobby behind, dark, with its lamp and the glass doors at the back.
  b.use(0x565656);
  const back = -2.7;

  for (const [u, facing] of [
    [0.7, 1],
    [wide - 0.7, -1],
  ])
    e.face(
      [
        [u, floor, -0.75],
        [u, floor, back],
        [u, 5.6, back],
        [u, 5.6, -0.75],
      ],
      [facing, 0, 0]
    );

  strip(e, [0.7, wide - 0.7], [floor, 5.6], back);
  e.face(
    [
      [0.7, floor, 0],
      [wide - 0.7, floor, 0],
      [wide - 0.7, floor, back],
      [0.7, floor, back],
    ],
    [0, 1, 0]
  );
  b.use(0x4a4a4a, 0x1c1c1c);
  e.face(
    [
      [0.7, 5.6, 0],
      [wide - 0.7, 5.6, 0],
      [wide - 0.7, 5.6, back],
      [0.7, 5.6, back],
    ],
    [0, -1, 0]
  );
  b.use(DARK, 0x303030);
  strip(e, around(wide / 2, 1.05), [floor, 4.3], back + 0.02);
  panes.add(
    e,
    { u: around(wide / 2, 1.05), y: [floor, 4.3] },
    back + 0.06,
    4,
    2
  );
  b.use(0x808080, 0xffffff);
  e.block(around(wide / 2, 0.16), [4.6, 5], -1.2, -1.5);

  // Fluted piers by the middle opening, and carved panels over the others.
  for (const [p, q] of [
    [2.75, 3.5],
    [6.84, 7.59],
  ]) {
    const step = (q - p) / 4;
    b.use(FLUTE);
    strip(e, [p, q], [floor, 5.2], 0.01);
    b.use(LEDGE);

    for (let i = 0; i < 4; i++)
      e.block(
        around(p + step * (i + 0.5), step * 0.33),
        [floor, 5.2],
        0.09,
        0,
        "upright"
      );
  }

  for (const { u } of sides) {
    b.use(LEDGE);
    e.block(u, [4.65, 5.15], 0.02, -0.3);
    b.use(FLUTE);
    e.row([u[0] + 0.1, u[1] - 0.1], [4.72, 5.04], 0.03, 0.18, 0.07);
  }

  // The royal arms: a shield, a crown, and a beast each side.
  const u = wide / 2;
  b.use(0xa0a0a0);
  e.shape(
    [
      [u - 0.2, 6.35],
      [u - 0.2, 6.05],
      [u, 5.84],
      [u + 0.2, 6.05],
      [u + 0.2, 6.35],
    ],
    0.14
  );
  e.block(around(u, 0.13), [6.4, 6.58], 0.13);

  for (const way of [-1, 1])
    e.shape(
      [
        [u + way * 0.24, 5.9],
        [u + way * 0.7, 5.86],
        [u + way * 0.62, 6.12],
        [u + way * 0.44, 6.4],
        [u + way * 0.28, 6.5],
        [u + way * 0.3, 6.2],
      ],
      0.11
    );

  // Up-lights over the piers, the address, and two brass plates.
  b.use(IRON);

  for (const at of [0.5, 2.95, wide - 2.95, wide - 0.5])
    e.block(around(at, 0.07), [5.32, 5.58], 0.22);

  b.use(DARK);
  e.letters("15 - 21", [0.6, 3.35, 0.02], 0.17, { weight: 0.18, depth: 0.03 });
  e.letters("STOUT ST", [0.6, 3.08, 0.02], 0.17, { weight: 0.18, depth: 0.03 });

  for (const y of [2.55, 3.2])
    e.block([wide - 0.85, wide - 0.35], [y, y + 0.36], 0.04);

  forecourt(e, wide, floor);
}

/** Steps up to the porch, between low walls and the two stone lamps. */
function forecourt(e: Elevation, wide: number, floor: number) {
  const { b } = e;
  const out = 3.4;
  const level = 0.92;
  b.use(PLINTH);

  // Three steps in the porch's own middle, and four across the front.
  for (let i = 1; i < 3; i++)
    e.block(
      [3.6, 6.74],
      [level, floor - ((floor - level) * i) / 3],
      0.32 * i,
      0.32 * (i - 1)
    );

  e.block([-1.7, wide + 1.7], [DOWN, level], out);

  for (let i = 1; i < 5; i++)
    e.block([-1.9, wide + 1.9], [DOWN, level - 0.15 * i], out + 0.38 * i, out);

  b.use(IRON);

  for (const u of [3.3, 7.04])
    for (const [p, q] of [
      [
        [u, floor + 0.9, 0.05],
        [u, level + 0.9, 1.1],
      ],
      [
        [u, level + 0.9, 1.1],
        [u, level, 1.1],
      ],
      [
        [u, level + 0.9, out - 0.1],
        [u, 1.2, out + 1.5],
      ],
      [
        [u, level + 0.9, out - 0.1],
        [u, level, out - 0.1],
      ],
      [
        [u, 1.2, out + 1.5],
        [u, 0.2, out + 1.5],
      ],
    ] as const)
      rod(e, [...p], [...q], 0.025);

  for (const way of [-1, 1]) {
    const middle = wide / 2;
    const reach = (k: number) => middle + way * (middle + k);

    // A curved wall, from the porch out to the lamp.
    const curve = [
      [0.05, 0.35],
      [0.75, 0.6],
      [1.35, 1.15],
      [1.75, 1.95],
      [1.9, 2.9],
    ].map(([k, v]) => e.place(reach(k), v));

    b.use(PLINTH);

    for (const part of wallsOf(b, way < 0 ? curve.reverse() : curve))
      part.block([-0.04, part.length + 0.04], [0, 1.95], 0.14, -0.14);

    const at: Span = [reach(1.95), out + 0.35];
    prop(e, at, [DOWN, 2.3], 0.62);
    e.block(around(at[0], 0.66), [2.3, 2.42], at[1] + 0.66, at[1] - 0.66);
    b.use(LEDGE);
    prop(e, at, [2.42, 4], 0.36);
    e.block(around(at[0], 0.44), [3.95, 4.3], at[1] + 0.44, at[1] - 0.44);
    b.use(0x808080, 0xe0e0e0);
    prop(e, at, [4.3, 5.2], 0.24);
    b.use(IRON);

    for (const [p, q] of [
      [-1, -1],
      [-1, 1],
      [1, -1],
      [1, 1],
    ])
      prop(e, [at[0] + p * 0.25, at[1] + q * 0.25], [4.3, 5.2], 0.025);

    b.loft(
      [
        [5.2, 0.34],
        [5.3, 0.32],
        [5.62, 0.02],
      ].map(([y, half]) =>
        [
          [-half, -half],
          [half, -half],
          [half, half],
          [-half, half],
        ].map(([p, q]) => e.at([at[0] + p, y, at[1] + q]))
      )
    );
  }
}

/** A flagpole that leans out from a wing, on an iron bracket. */
function flagpole(e: Elevation, u: number) {
  const { b } = e;
  b.use(IRON);
  e.block(around(u, 0.16), [24, 24.9], 0.5);
  e.block(around(u, 0.1), [27.3, 27.5], 1);
  b.use(POLE);
  rod(e, [u, 24.4, 0.4], [u, 33.4, 1.75], 0.07, 6);
}

/** The ministry's own sign, a dark slab that leans over the pavement. */
function slab(recess: Elevation, b: ModelBuilder) {
  const at = recess.place(3.4, 11.6);

  const [dx, dz] = [recess.place(4.4, 11.6), at].reduce((p, q) => [
    p[0] - q[0],
    p[1] - q[1],
  ]);

  const e = new Elevation(b, at, [at[0] + dx * 1.7, at[1] + dz * 1.7]);
  b.use(DARK);

  b.loft(
    [
      [-0.6, 0, 1.7],
      [3.9, 0.35, 2.05],
    ].map(([y, l, r]) => [
      e.at([l, y, 0.09]),
      e.at([r, y, 0.09]),
      e.at([r, y, -0.09]),
      e.at([l, y, -0.09]),
    ])
  );
  b.use(0xb0b0b0);

  ["MINISTRY OF BUSINESS", "INNOVATION &", "EMPLOYMENT"].forEach((line, i) =>
    e.letters(line, [1.05, 2.5 - i * 0.18, 0.1], 0.09, {
      weight: 0.16,
      depth: 0.01,
    })
  );
}

export const departmentalBuilding: Civic = {
  id: "departmental-building",
  name: "Departmental Building, Stout Street",
  osm: 256795593,
  site: [1748800.2, 5428493.4, 2],
  gone: [
    {
      outline: [
        [1.35, -14.7],
        [-0.85, -17.95],
        [-10, -11.6],
        [-7.95, -8.5],
        [-7.4, -8.7],
        [0.6, -14.2],
      ],
      high: 7.5,
    },
  ],
  create: () => {
    const b = new ModelBuilder();
    const panes = new Panes();
    const line = outside(LINE, OUT);
    const walls = wallsOf(b, line);

    // Six lengths of wall, and three bends of four flats between them.
    const [north, wing, inner, recess, opposite, west] = [
      0, 5, 10, 11, 12, 17,
    ].map((i) => walls[i]);

    wall(north, panes, even(17, 1.4, 2.5, 1.7), 1);
    wall(
      wing,
      panes,
      [
        [0.6, 2.25],
        [3, 4.7],
        [5.5, 7.2],
        [7.9, 9.65],
      ],
      3
    );
    wall(inner, panes, even(3, 1, 2.45, 1.7), 4);
    wall(opposite, panes, even(3, 0.9, 2.45, 1.7), 5);
    wall(west, panes, even(5, 1.3, 2.45, 1.7), 6);

    const outer: Span[] = [
      [0.7, 3.1],
      [4, 6.6],
      [7.5, 9.2],
    ];

    const far: Span[] = [
      [20.3, 21.9],
      [23, 25.7],
      [26.3, 28.7],
    ];

    wall(
      recess,
      panes,
      [...outer, [10.7, 11.5], [13.1, 16.7], [18.1, 19], ...far],
      2,
      {
        foot: [...outer, ...far],
        ledges: [
          [0.3, 9.6],
          [10.5, 11.7],
          [12.9, 16.9],
          [17.9, 19.2],
          [19.9, 29.1],
        ],
      }
    );

    for (const from of [1, 6, 13])
      for (let i = 0; i < 4; i++) bend(walls[from + i], panes, 700 + i);

    // The parapet's top edge, and the line where the granite stops.
    b.use(LEDGE);
    sweep(b, line, [
      [0, TOP - 0.35],
      [0.06, TOP - 0.3],
      [0.06, TOP + 0.06],
      [-0.55, TOP + 0.06],
    ]);

    above(recess, b, panes);
    attics(b, panes);
    porch(recess, b, panes);
    flagpole(wing, 5.1);
    flagpole(west, 6.2);
    slab(recess, b);

    // The back, down to Maginnity Street.
    const [back] = wallsOf(
      b,
      outside(
        [
          [0.08, 46.66],
          [24.86, 29.71],
        ],
        OUT
      )
    );

    const rows = Array.from({ length: 8 }, (_, i): Span => [
      3.15 + 3.65 * i,
      4.75 + 3.65 * i,
    ]);

    plainer(back, panes, even(12, 0.95, 2.42, 1.6), rows, 32.3);

    for (const [y] of rows) ledge(back, [0.6, 29.5], y);

    return { solid: b.build(), glass: panes.build() };
  },
};
