import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, type Opening, type Span } from "./elevation";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The Dominion Building on Mercer and Wakefield Streets, Crichton, McKay and
// Haughton's of 1928 for the newspaper: tall bays of three windows with dark
// patterned panels between the floors, a deep open balcony along the top under
// a wide cornice, and a tower with a small domed roof where the front begins to
// bend.
//
// The council's 2022 model has the walls, in flats round the bend, the
// tower's roof and lantern, and the verandahs. Across the fronts, things are
// where the council's aerial photos (2022) have them. Its walls there stand at
// the edge of the eaves, over a metre out from the real ones, which throws the
// heights in those photos out, so they're off the street photo instead. That's
// Tom Ackroyd's on Wikimedia Commons (2020), which with Jakob's from the
// library (2026) has the balcony, the cornice, the tower's top and the panels'
// pattern too. The way in under the tower is half behind trees in it, and the
// depths of things are guesses. The shops' names are left off the verandahs,
// as they change. The backs are left plain, as they are.

const WALL = 0xa0a0a0;
const TRIM = 0xaaaaaa;
const PANEL = 0x5e5e5e;
const PATTERN = 0x767676;
const GLAZING = 0x4a4a4a;
const IRON = 0x3e3e3e;
const LETTER = 0x707070;

/** The band over the ground floor and the one with the name on it. */
const STRING: Span = [9.3, 10.75];
const NAME: Span = [25.65, 26.9];

/** The rows of windows between the two. */
const ROWS: Span[] = [
  [11, 13.1],
  [14.95, 17.05],
  [18.9, 21],
  [22.8, 24.9],
];

/** The windows under the first of them. */
const FIRST: Span = [6.4, 8.55];

/** The balcony's roof, and the cornice's top. */
const CORNICE: Span = [28.9, 29.45];

/** The dark panels between the floors. */
const PANELS: Span[] = [
  [13.25, 14.6],
  [17.2, 18.55],
  [21.15, 22.45],
];

const around = (u: number, half: number): Span => [u - half, u + half];

/** An outline of [out, up], from its foot round to its top, run round corners. */
function sweep(
  b: ModelBuilder,
  points: Place[],
  outline: Span[],
  closed = false
) {
  const n = points.length;
  const last = closed ? n : n - 1;

  const outward = Array.from({ length: last }, (_, i): Place => {
    const [p, q] = [points[i], points[(i + 1) % n]];
    const length = Math.hypot(q[0] - p[0], q[1] - p[1]);

    return [-(q[1] - p[1]) / length, (q[0] - p[0]) / length];
  });

  const corner = (i: number, v: number, y: number): Vec => {
    const before = outward[closed ? (i + last - 1) % last : Math.max(i - 1, 0)];
    const after = outward[closed ? i % last : Math.min(i, last - 1)];
    const sum = [before[0] + after[0], before[1] + after[1]];
    const k = (2 * v) / (sum[0] ** 2 + sum[1] ** 2);
    const [x, z] = points[i % n];

    return [x + sum[0] * k, y, z + sum[1] * k];
  };

  for (let i = 0; i < last; i++)
    for (let k = 1; k < outline.length; k++) {
      const [[v, y], [w, z]] = [outline[k - 1], outline[k]];
      const [p, q] = [corner(i, v, y), corner(i + 1, v, y)];
      const [r, s] = [corner(i + 1, w, z), corner(i, w, z)];

      const [x, up, along] = [0, 1, 2].map(
        (c) => (p[c] + q[c] + r[c] + s[c]) / 4
      );

      b.quad(
        [
          x - outward[i][0] * (z - y),
          up - (v - w),
          along - outward[i][1] * (z - y),
        ],
        p,
        q,
        r,
        s
      );
    }

  if (closed) return;

  for (const [i, other] of [
    [0, 1],
    [n - 1, n - 2],
  ])
    b.polygon(
      corner(other, 0, outline[0][1]),
      outline.map(([v, y]) => corner(i, v, y))
    );
}

/** A flat patch on a wall. */
const patch = (wall: Elevation, [l, r]: Span, [low, high]: Span, v: number) =>
  wall.face(
    [
      [l, low, v],
      [r, low, v],
      [r, high, v],
      [l, high, v],
    ],
    [0, 0, 1]
  );

/** A bay of windows: posts between them, and panels between the floors. */
function bay(wall: Elevation, windows: Span[], low: number) {
  const { b } = wall;

  b.use(TRIM);

  for (let i = 1; i < windows.length; i++)
    wall.block(
      [windows[i - 1][1] + 0.02, windows[i][0] - 0.02],
      [low, NAME[0]],
      0.13,
      0,
      "upright"
    );

  for (const [foot, top] of PANELS) {
    const across: Span = [windows[0][0], windows[windows.length - 1][1]];

    b.use(TRIM);
    wall.block(across, [top, top + 0.3], 0.12, 0);

    for (const [l, r] of windows) {
      const [u, y] = [(l + r) / 2, (foot + top) / 2];
      const half = (r - l) / 2 - 0.12;

      b.use(PANEL);
      patch(wall, [l, r], [foot, top], 0.03);
      b.use(PATTERN);
      wall.face(
        [
          [u, foot + 0.16, 0.045],
          [u + half, y, 0.045],
          [u, top - 0.16, 0.045],
          [u - half, y, 0.045],
        ],
        [0, 0, 1]
      );
      b.use(PANEL);
      wall.face(
        [
          [u, foot + 0.42, 0.055],
          [u + half - 0.16, y, 0.055],
          [u, top - 0.42, 0.055],
          [u - half + 0.16, y, 0.055],
        ],
        [0, 0, 1]
      );
    }
  }
}

/** The balcony along the top of a wall, open between its piers. */
function balcony(
  wall: Elevation,
  piers: Span[],
  [l, r]: Span = [0, wall.length]
) {
  const { b } = wall;

  b.use(IRON);
  patch(wall, [l, r], [NAME[1], CORNICE[0]], 0.03);

  // The doors onto it.
  for (let i = 1; i < piers.length; i++) {
    const [from, to] = [piers[i - 1][1], piers[i][0]];
    const middle = (from + to) / 2;

    if (to - from < 1.6) continue;
    b.use(GLAZING, 0x2c2c2c);

    for (const off of [-0.52, 0.52])
      patch(
        wall,
        around(middle + off, 0.42),
        [NAME[1] + 0.1, CORNICE[0] - 0.25],
        0.05
      );

    b.use(IRON);
    wall.block([from, to], [NAME[1] + 0.62, NAME[1] + 0.7], 0.26, 0.2, "all");
  }

  for (const pier of piers) {
    const middle = (pier[0] + pier[1]) / 2;

    b.use(WALL);
    wall.block(pier, [NAME[1], CORNICE[0]], 0.26, -0.3, "upright");

    // A pair of brackets on each.
    b.use(TRIM);

    for (const off of [-0.22, 0.22])
      wall.moulding(around(middle + off, 0.11), [
        [0.26, CORNICE[0] - 0.6],
        [0.4, CORNICE[0] - 0.55],
        [0.95, CORNICE[0] - 0.2],
        [0.95, CORNICE[0]],
        [0.26, CORNICE[0]],
      ]);
  }
}

const NAME_BAND: Span[] = [
  [0, NAME[0]],
  [0.26, NAME[0] + 0.04],
  [0.26, NAME[1] - 0.1],
  [0.36, NAME[1] - 0.06],
  [0.36, NAME[1] + 0.06],
  [0, NAME[1] + 0.08],
];

const STRING_BAND: Span[] = [
  [0, STRING[0]],
  [0.24, STRING[0] + 0.04],
  [0.24, STRING[1] - 0.6],
  [0.42, STRING[1] - 0.45],
  [0.42, STRING[1] - 0.2],
  [0, STRING[1]],
];

const TOP: Span[] = [
  [-1.4, CORNICE[0]],
  [1.1, CORNICE[0]],
  [1.2, CORNICE[0] + 0.12],
  [1.26, CORNICE[1] - 0.1],
  [1.12, CORNICE[1]],
  [-1.6, CORNICE[1] + 0.04],
];

/** The tower's corners at its eaves, from its south-east side round. */
const EAVES: Place[] = [
  [11.75, -9.4],
  [15.72, -11.72],
  [16.04, -13.12],
  [13.5, -17.03],
  [12.3, -17.32],
  [8.4, -15],
  [8.12, -13.6],
  [10.3, -9.75],
];

function tower(b: ModelBuilder, glass: PaneBuilder) {
  const wall = new Elevation(b, [16.02, -13.1], [13.49, -17.02]);
  const middle = wall.length / 2;

  b.use(TRIM);

  for (const span of [
    [0, 0.42],
    [wall.length - 0.42, wall.length],
  ] satisfies Span[])
    wall.block(span, [9.3, 33.4], 0.16, 0, "upright");

  for (const off of [-0.55, 0.55])
    for (const [low, high] of [
      [10.7, 12.7],
      [14.7, 16.7],
      [18.7, 20.6],
      [22.6, 24.5],
      [26.5, 28],
    ])
      wall.block(around(middle + off, 0.12), [low, high], 0.1, 0, "upright");

  // The fluted panel under the top row, and the sills.
  wall.block(around(middle, 1.6), [24.62, 24.74], 0.12);
  wall.row(around(middle, 1.5), [24.85, 26.2], 0.06, 0.24, 0.13, 0);
  wall.block(around(middle, 1.6), [26.24, 26.42], 0.18);

  for (const y of [10.45, 14.45, 18.45, 22.35])
    wall.block(around(middle, 1.6), [y, y + 0.2], 0.16);

  // An arched window with a little iron balcony on brackets.
  const arch: Opening = {
    u: around(middle, 0.85),
    y: [30.1, 32.9],
    rise: 0.85,
  };

  b.use(WALL);
  wall.skin([0.42, wall.length - 0.42], [29, 33.6], 0.12, [arch], 0.02);
  wall.glaze(glass, arch, { v: 0.09, across: 3, rise: 0.93, lit: 1 });
  b.use(TRIM);
  wall.surround(arch, 0.24, 0.24, 0.1);
  wall.block(around(middle, 1.35), [29.75, 30.05], 1, 0.1);

  for (const off of [-0.95, 0.95])
    wall.moulding(around(middle + off, 0.13), [
      [0.12, 29],
      [0.3, 29.05],
      [0.85, 29.55],
      [0.85, 29.75],
      [0.12, 29.75],
    ]);

  b.use(IRON);
  wall.row(around(middle, 1.28), [30.05, 30.95], 0.94, 0.2, 0.05);
  wall.block(around(middle, 1.32), [30.92, 31], 0.97, 0.89);

  for (const off of [-1.3, 1.3])
    wall.block(around(middle + off, 0.03), [30.05, 31], 0.95, 0.12, "all");

  // The eaves, under the council's roof.
  b.use(TRIM);
  sweep(
    b,
    EAVES,
    [
      [0, 33.6],
      [0.14, 33.65],
      [0.14, 34.2],
      [0.5, 34.55],
      [0.55, 34.95],
      [0.1, 35.3],
    ],
    true
  );
}

/** The way in, under the tower. */
function porch(b: ModelBuilder, glass: PaneBuilder) {
  const wall = new Elevation(b, [17.56, -12.83], [14.14, -18.51]);
  const middle = wall.length / 2;
  const out = 0.14;
  const door: Opening = { u: around(middle, 1.25), y: [-0.4, 4.15] };

  b.use(TRIM);
  wall.block([-0.1, wall.length + 0.1], [8.8, 9.28], 0.5, -1.6);
  b.use(WALL);
  wall.skin([0, wall.length], [-2.6, 8.9], out, [door], 0.02);

  // The tower's joints go on down either side of it.
  b.use(TRIM);

  for (const side of [-1, 1])
    for (const [off, wide, on] of [
      [2.35, 0.2, 0.1],
      [2.85, 0.24, 0.2],
    ])
      wall.block(
        around(middle + side * off, wide),
        [-2.6, 8.8],
        out + on,
        out,
        "upright"
      );

  wall.glaze(glass, door, {
    v: 0.02,
    across: 4,
    rise: 3.1,
    lit: 1,
    glow: 0x9a,
  });
  b.use(IRON);
  wall.block(door.u, [2.7, 2.95], out - 0.02, 0);
  wall.block(around(middle, 0.06), [-0.4, 2.7], out - 0.04, 0);
  wall.block(around(middle, 1.6), [4.75, 5.05], out + 0.45, out, "all");
}

/** The front that the canopy's box covered, on either side of the way in. */
function beside(flat: Elevation, near: Elevation, glass: PaneBuilder) {
  const { b } = flat;
  const shop: Opening = { u: [0.55, 2.12], y: [0.34, 3.05] };

  const windows = [
    [0.13, 0.83],
    [1.18, 2.13],
  ].map(([l, r]): Opening => ({ u: [l, r], y: FIRST }));

  b.use(WALL);
  patch(flat, [10.4, flat.length], [-2.6, 9.4], 0.02);
  near.skin([0, 2.3], [-2.6, 9.4], 0.03, [shop, ...windows], -0.1);
  near.glaze(glass, shop, { v: -0.05, across: 2, lit: 0.6, glow: 0x80 });

  for (const window of windows)
    near.glaze(glass, window, { v: -0.05, across: 2, rise: 1.5 });

  // The bay over it, whose middle window is across a joint in the block.
  for (const y of ROWS)
    for (const u of [
      [0.13, 0.83],
      [1.18, 2.13],
      [2.38, 3.28],
    ] satisfies Span[])
      near.glaze(glass, { u, y }, { v: 0.06, across: 2, rise: 1.05, lit: 0.3 });
}

/** The council's canopy, which its model has solid down to the ground. */
function canopy(b: ModelBuilder) {
  const outline = (y: number): Vec[] => [
    [18.28, y, -11.7],
    [20.5, y, -12.76],
    [14.88, y, -21.61],
    [12.9, y, -20.36],
  ];

  b.use(0x606060);
  b.slab(outline(8.95), [0, 0.35, 0]);
}

/** A lantern on a pier. */
function lantern(wall: Elevation, u: number) {
  const { b } = wall;

  b.use(IRON);
  wall.block(around(u, 0.2), [5.2, 5.34], 0.56, 0.14, "all");
  wall.block(around(u, 0.12), [4.55, 4.65], 0.48, 0.14, "all");
  b.use(0x808080, 0xb0b0b0);
  wall.block(around(u, 0.15), [4.65, 5.2], 0.5, 0.2, "upright");
}

/** The row of small panes over the verandah's roof, lighting the shops. */
function transoms(wall: Elevation, glass: PaneBuilder, windows: Span[]) {
  const { b } = wall;

  for (const [l, r] of windows) {
    const across = Math.round((r - l) / 0.95);
    const over: Opening = { u: [l + 0.1, r - 0.1], y: [4.35, 5.3] };

    wall.glaze(glass, over, { v: 0.08, across, lit: 0.3, glow: 0x60 });
    b.use(TRIM);
    wall.block([l, r], [4.15, 4.33], 0.16);
  }
}

export const dominionBuilding: Civic = {
  id: "dominionBuilding",
  name: "Dominion Building",
  osm: 256928901,
  site: [1748683, 5427673.3, 1.9],
  // The canopy over the way in, which is solid down to the ground there.
  gone: [
    {
      outline: [
        [18.2, -11.4],
        [18.5, -11.35],
        [20.7, -12.7],
        [14.9, -21.8],
        [12.7, -20.4],
        [13.1, -19.9],
        [14.1, -18.6],
        [17.5, -12.85],
      ],
      high: 9.35,
    },
  ],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();

    // The flat of the front, then the two flats of its bend.
    const front: Place[] = [
      [24.09, -2.55],
      [17.56, -12.83],
    ];

    const bend: Place[] = [
      [14.14, -18.51],
      [10.09, -24.54],
      [5.11, -27.81],
    ];

    const flat = new Elevation(b, front[0], front[1]);
    const near = new Elevation(b, bend[0], bend[1]);
    const far = new Elevation(b, bend[1], bend[2]);

    const piers: [Elevation, Span[]][] = [
      [
        flat,
        [
          [-0.3, 0],
          [2.92, 3.73],
          [6.87, 7.68],
          [10.62, 12.18],
        ],
      ],
      [
        near,
        [
          [-0.05, 0.12],
          [3.3, 4.02],
          [6.95, 7.26],
        ],
      ],
      [
        far,
        [
          [0, 1.96],
          [5.05, 5.96],
        ],
      ],
    ];

    for (const line of [front, bend]) {
      b.use(WALL);
      sweep(b, line, NAME_BAND);
      sweep(b, line, STRING_BAND);
      b.use(TRIM);
      sweep(b, line, TOP);
    }

    for (const [wall, spans] of piers) {
      balcony(wall, spans);
      b.use(WALL);

      // Between the shops, which the bake has the glass of.
      for (const [l, r] of spans)
        wall.block(
          [Math.max(l, 0), r],
          [-2.6, STRING[0] + 0.1],
          0.14,
          0,
          "upright"
        );

      for (const span of spans)
        wall.block(span, [STRING[1] - 0.1, NAME[0] + 0.1], 0.2, 0, "upright");
    }

    for (const windows of [
      [
        [0.02, 0.65],
        [0.85, 1.9],
        [2.1, 2.9],
      ],
      [
        [3.75, 4.6],
        [4.75, 5.75],
        [6, 6.85],
      ],
      [
        [7.7, 8.5],
        [8.7, 9.7],
        [9.9, 10.6],
      ],
    ] satisfies Span[][])
      bay(flat, windows, FIRST[0]);

    for (const windows of [
      [
        [0.13, 0.83],
        [1.18, 2.13],
        [2.38, 3.28],
      ],
      [
        [4.03, 4.83],
        [5.03, 6.03],
        [6.28, 6.93],
      ],
    ] satisfies Span[][])
      bay(near, windows, FIRST[0]);

    bay(
      far,
      [
        [2, 2.76],
        [2.97, 4.05],
        [4.15, 5.02],
      ],
      FIRST[0]
    );

    transoms(flat, glass, [
      [-0.05, 2.75],
      [3.9, 6.7],
      [7.85, 10.6],
    ]);
    transoms(near, glass, [
      [0.15, 3.2],
      [4.1, 6.85],
    ]);
    transoms(far, glass, [[2.05, 4.95]]);

    // The verandah's edge, where the shops' names go.
    b.use(0xb8b8b8);
    new Elevation(b, [29.63, 3.21], [19.45, -12.09]).block(
      [0.1, 18.2],
      [3.12, 3.98],
      0.07
    );

    b.use(LETTER);

    for (const [wall, u] of [
      [flat, 5.7],
      [near, 5.2],
    ] as const)
      wall.letters("The Dominion", [u, 25.95, 0.27], 0.62, {
        weight: 0.16,
        depth: 0.04,
        flat: true,
      });

    // The set-back bay left of them, and the pier at the end.
    const recess = new Elevation(b, [25.73, 1.53], [23.8, -1.5]);
    const end = new Elevation(b, [26.94, 4.61], [25.27, 1.81]);

    b.use(TRIM);

    for (const post of [
      [0.9, 1.21],
      [2, 2.31],
    ] satisfies Span[])
      recess.block(post, [6, 29.4], 0.12, 0, "upright");

    recess.block([0, recess.length], [29.55, 29.95], 0.5);
    end.moulding(
      [-0.2, end.length + 0.2],
      [
        [0, 30.2],
        [0.3, 30.35],
        [0.3, 30.75],
        [0, 30.85],
      ]
    );

    tower(b, glass);
    porch(b, glass);
    beside(flat, near, glass);
    canopy(b);

    for (const [wall, u] of [
      [flat, 3.32],
      [flat, 7.27],
      [near, 3.66],
    ] as const)
      lantern(wall, u);

    return { solid: b.build(), glass: glass.build() };
  },
};
