import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import {
  BLOCKWORK,
  blockwork,
  boarded,
  casements,
  CONCRETE,
  downlights,
  further,
  grounds,
  gutter,
  ledge,
  SHADE,
  STEEL,
  TRIM,
} from "./bowenHospitalParts";
import type { Span } from "./elevation";
import { box, lightsIn, panel, slope } from "./hospitalGrounds";
import { patch } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// Bowen Hospital's wards and its way in: a long two-storey bend of about 1971
// with white block piers and brown boards between them, a square tiled wing in
// front of it for the entrance, and a canopy cars stop under. Two later
// buildings on the gorge side go with it: a stained one with a white roof and
// one in pale ribbed metal.
//
// The roofs and the outlines are the council's (2022), and so are the places
// of the windows, measured off its photos from the air. The canopy, the doors
// and the wards' windows and boards are from the hospital's own photos of the
// entrance (about 2010 and 2024). The photo from above (2025) has it the same.
//
// Guessed: the wards' windows behind trees on the gorge side, taken to keep
// their rhythm; the entrance wing's far side, which was in shade; and what's
// behind the windows.

const site: Civic["site"] = [1748036.5, 5430958.7, 87.8];
const hospital = grounds(site);

const TAN = 0x949494;
const FASCIA = 0x5c5c5c;
const METAL = 0x949494;
const RIB = 0x848484;
const FRAME = 0xb4b4b4;
const PAVING = 0x868686;

/** How far the white piers stand out, and how low their feet go. */
const PIER = 0.28;
const FOOT = -2.4;

interface Ward {
  from: Place;
  to: Place;
  /** Where each stack of windows is. */
  windows: readonly Span[];
}

/** The road's side, north to south, and the gorge's side back again. */
const NORTH_END: readonly Ward[] = [
  { from: [-4.24, -42.05], to: [-3.95, -34.42], windows: [[4.7, 6.4]] },
  {
    from: [-3.95, -34.42],
    to: [-1.58, -22.33],
    windows: [
      [1.1, 2.9],
      [5.2, 7],
      [9.3, 11.2],
    ],
  },
];

const ROADWARD: readonly Ward[] = [
  {
    from: [-1.58, -22.33],
    to: [0.8, -12.79],
    windows: [
      [1.3, 3],
      [5.5, 7.2],
    ],
  },
  {
    from: [0.8, -12.79],
    to: [5.52, 0.49],
    windows: [
      [-0.2, 1.6],
      [4.1, 5.8],
      [8, 9.8],
      [12.2, 14],
    ],
  },
];

const GORGEWARD: readonly Ward[] = [
  {
    from: [32.56, 23.44],
    to: [25.52, 12.87],
    windows: [
      [1.4, 3.2],
      [5.2, 7],
      [9, 10.8],
    ],
  },
  {
    from: [25.52, 12.87],
    to: [19.08, 0.72],
    windows: [
      [0.1, 1.9],
      [3.9, 5.7],
      [7.7, 9.5],
      [11.5, 13.4],
    ],
  },
  {
    from: [19.08, 0.72],
    to: [15.2, -9.14],
    windows: [
      [1.5, 3.4],
      [5.3, 7.2],
      [9.1, 10.5],
    ],
  },
  {
    from: [15.2, -9.14],
    to: [11.27, -21.6],
    windows: [
      [2.3, 4.2],
      [6.1, 8],
      [9.9, 11.8],
    ],
  },
];

/** A stretch of the wards: white piers, and windows over brown boards. */
function ward(
  b: ModelBuilder,
  glass: PaneBuilder,
  { from, to, windows }: Ward,
  seed: number,
  { up = 0, out = 0 } = {}
) {
  const wall = further(hospital.side(b, from, to), out);
  const long = wall.length;
  const top = up ? 7.1 : 6.95;
  const foot = up ? 0.95 : 0.05;
  const lows: Span = up ? [2.7, 4.3] : [1.5, 3.25];
  const highs: Span = up ? [5.65, 6.95] : [4.25, 5.95];

  panel(wall, [0, long], [FOOT, foot], CONCRETE, PIER + 0.03);
  b.use(CONCRETE);
  wall.block([0, long], [foot - 0.2, foot], PIER + 0.04, 0);

  for (const [i, u] of windows.entries()) {
    boarded(wall, u, [foot, top], { v: 0.03, every: 0.45 });

    for (const [k, y] of [lows, highs].entries())
      casements(wall, glass, [u[0] + 0.1, u[1] - 0.1], y, {
        v: 0.13,
        seed: seed * 17 + i * 5 + k * 2,
      });
  }

  // A pipe runs down the middle of each pier.
  const edges = [0, ...windows.flat(), long];

  for (let i = 0; i < edges.length; i += 2) {
    const [l, r] = [Math.max(edges[i], 0), edges[i + 1]];

    if (r - l < 0.3) continue;
    blockwork(wall, [l, r], [foot, top], PIER);

    if (r - l < 1.5 || r - l > 4) continue;
    const middle = (l + r) / 2;
    b.use(TRIM);
    wall.block(
      [middle - 0.05, middle + 0.05],
      [foot, top],
      PIER + 0.1,
      PIER,
      "upright"
    );
  }
}

/** The wards' quiet end, over the grey building, and the end wall. */
function wardEnds(b: ModelBuilder, glass: PaneBuilder) {
  const [quiet, last] = hospital.round(b, [
    [11.27, -21.6],
    [8.5, -35.98],
    [7.8, -43.13],
  ]);

  for (const [wall, windows] of [
    [
      quiet,
      [
        [1, 2.4],
        [4.8, 6.2],
        [8.5, 9.9],
        [12, 13.8],
      ],
    ],
    [
      last,
      [
        [1.2, 2.2],
        [4.8, 5.8],
      ],
    ],
  ] as const) {
    boarded(wall, [0, wall.length], [3.2, 6.95]);

    for (const [i, u] of windows.entries())
      lightsIn(wall, glass, u, [4.25, 5.85], {
        paint: TRIM,
        across: i === 3 ? 2 : 1,
        bars: [0.45],
        wide: 0.1,
        v: 0.1,
        seed: i + wall.length,
      });
  }

  const south = hospital.side(b, [24.39, 29.35], [32.56, 23.44]);
  blockwork(south, [0, south.length], [-1.4, 6.95], 0.06);

  for (const y of [
    [1.5, 3.25],
    [4.75, 6.2],
  ] as const)
    for (const l of y[0] > 4 ? [1.4, 6.6] : [6.6])
      casements(south, glass, [l, l + 1.9], y, { v: 0.14, seed: l + y[0] });
}

/** The corner where the wards and the entrance wing meet. */
function crook(b: ModelBuilder, glass: PaneBuilder) {
  const [inner, end] = hospital.round(b, [
    [5.31, 1.04],
    [1.57, 3.04],
    [-0.45, -0.79],
  ]);

  blockwork(inner, [0, inner.length], [-0.6, 6.7], 0.04);
  blockwork(end, [0, end.length], [-0.6, 6.7], 0.04);
  boarded(end, [1.2, 3], [3.4, 4.9], { v: 0.06, every: 0.45 });
  casements(end, glass, [1.3, 2.9], [4.95, 6.5], { seed: 15 });
}

/** The entrance wing's front, under a deep eave. */
function entrance(b: ModelBuilder, glass: PaneBuilder) {
  const wall = hospital.side(b, [-0.45, -0.79], [-17.57, 8.37]);
  const long = wall.length;
  const floor = 4.15;
  const top = 6.75;

  blockwork(wall, [0, long], [1, top], 0.05);
  boarded(wall, [1, 2.4], [1, 4.9], { v: 0.07 });
  casements(wall, glass, [1.1, 2.3], [4.95, 6.5], { seed: 3 });

  // The long pane beside the doors, and the porch that stands out from them.
  lightsIn(wall, glass, [2.95, 5.4], [floor, 6.6], {
    paint: FRAME,
    across: 2,
    bars: [0.62],
    v: 0.12,
    lit: 1,
    seed: 2,
  });

  const porch = further(wall, 2.05);
  const [l, r]: Span = [5.6, 11.4];

  lightsIn(porch, glass, [l + 0.2, r - 0.2], [floor, 6.25], {
    paint: FRAME,
    across: 4,
    bars: [0.86],
    wide: 0.16,
    thin: 0.08,
    v: 0.05,
    lit: 1,
    glow: 0x80,
    seed: 5,
  });

  for (const [from, to] of [
    [wall.place(l, 0), wall.place(l, 2.05)],
    [wall.place(r, 2.05), wall.place(r, 0)],
  ] as const) {
    const [ox, oz] = hospital.place([0, 0]);

    const side = hospital.side(
      b,
      [from[0] - ox, from[1] - oz],
      [to[0] - ox, to[1] - oz]
    );

    lightsIn(side, glass, [0.1, 1.95], [floor, 6.25], {
      paint: FRAME,
      across: 2,
      bars: [0.86],
      v: 0.05,
      lit: 1,
      seed: 7,
    });
  }

  // Its dark board, with the hospital's name.
  b.use(SHADE);
  porch.block([l - 0.35, r + 0.35], [6.28, 7.12], 0.35, -2.05);
  b.use(0xc0c0c0, 0x90);
  porch.letters("Bowen Hospital", [(l + r) / 2 - 0.3, 6.5, 0.365], 0.46, {
    flat: true,
  });

  // Block walls, a wide window and a white door, as far as the corner.
  boarded(wall, [13.3, 15.3], [2, 4.85], { v: 0.07 });
  casements(wall, glass, [13.4, 15.2], [4.95, 6.55], { seed: 8 });
  boarded(wall, [17.2, long], [2, top], { v: 0.07 });

  lightsIn(wall, glass, [17.6, 18.9], [floor, 6.3], {
    paint: TRIM,
    across: 2,
    wide: 0.12,
    v: 0.13,
    lit: 0.6,
    seed: 9,
  });

  // Posts hold up the eave.
  b.use(FASCIA);

  for (const u of [0.35, 4.9, 12.2, 16.2, 19.6])
    wall.block([u - 0.08, u + 0.08], [1.6, 6.75], 1.86, 1.7, "upright");

  b.use(PAVING);
  wall.block([2.6, 13], [1.6, floor - 0.06], 4.1, 0);
  wall.block([0, long], [1.4, floor - 0.14], 2.4, 0);
}

/** Where cars stop: a tilted roof on two white posts. */
function canopy(b: ModelBuilder) {
  const roof = (
    [
      [-9.89, -7.06, 8.3],
      [-15.84, -3.9, 8.3],
      [-12.16, 2.94, 7.68],
      [-6.22, -0.22, 7.68],
    ] as const
  ).map(([x, z, y]): readonly [number, number, number] => [
    ...hospital.place([x, z]),
    y,
  ]);

  const deep = 0.62;
  const middle = [0, 1].map((k) => roof.reduce((sum, p) => sum + p[k], 0) / 4);
  const inside: Vec = [middle[0], 7.5, middle[1]];

  b.use(0x6c6c6c);
  slope(b, roof, { lift: 0.04 });
  b.use(BLOCKWORK);
  slope(b, roof, { up: false, lift: -deep });

  for (const [i, p] of roof.entries()) {
    const q = roof[(i + 1) % 4];
    const [x, z] = [q[0] - p[0], q[1] - p[1]];
    const long = Math.hypot(x, z);
    const [dx, dz] = [(-z / long) * 0.03, (x / long) * 0.03];
    const out = (p[0] - middle[0]) * dx + (p[1] - middle[1]) * dz > 0 ? 1 : -1;

    const at = (c: readonly number[], y: number): Vec => [
      c[0] + dx * out,
      c[2] + y,
      c[1] + dz * out,
    ];

    b.use(TAN);
    b.quad(inside, at(p, -deep), at(q, -deep), at(q, 0), at(p, 0));
    b.use(0x5c5c5c);
    b.quad(inside, at(p, 0), at(q, 0), at(q, 0.06), at(p, 0.06));
  }

  /** Across the canopy and down it, from its outer left corner: 0 to 1. */
  const under = (s: number, t: number, drop: number): Vec => {
    const [p, q, r, o] = roof;

    const mix = (k: 0 | 1 | 2) =>
      (p[k] * (1 - s) + q[k] * s) * (1 - t) + (o[k] * (1 - s) + r[k] * s) * t;

    return [mix(0), mix(2) - deep - drop, mix(1)];
  };

  // Beams under it, and posts at two of the places they cross.
  b.use(TRIM);

  for (const [from, to] of [
    [
      [0.21, 0.02],
      [0.21, 0.98],
    ],
    [
      [0.8, 0.02],
      [0.8, 0.98],
    ],
    [
      [0.21, 0.41],
      [0.8, 0.41],
    ],
    [
      [0.21, 0.8],
      [0.8, 0.8],
    ],
  ] as const) {
    const [p, q] = [under(from[0], from[1], 0), under(to[0], to[1], 0)];
    const long = Math.hypot(q[0] - p[0], q[2] - p[2]);

    const [dx, dz] = [
      (-(q[2] - p[2]) / long) * 0.09,
      ((q[0] - p[0]) / long) * 0.09,
    ];

    b.slab(
      [
        [p[0] - dx, p[1] - 0.2, p[2] - dz],
        [q[0] - dx, q[1] - 0.2, q[2] - dz],
        [q[0] - dx, q[1], q[2] - dz],
        [p[0] - dx, p[1], p[2] - dz],
      ],
      [dx * 2, 0, dz * 2]
    );
  }

  for (const s of [0.21, 0.8]) {
    const [x, y, z] = under(s, 0.41, 0.1);
    b.box([x - 0.09, 3.8, z - 0.09], [x + 0.09, y, z + 0.09]);
  }

  for (const s of [0.4, 0.62])
    for (const t of [0.22, 0.58, 0.9]) {
      const [x, y, z] = under(s, t, 0.12);
      b.use(SHADE);
      b.box([x - 0.12, y, z - 0.12], [x + 0.12, y + 0.14, z + 0.12]);
      downlights(b, [[x, z]], y - 0.01, 0.1);
    }
}

/** The entrance wing's other side, by the car park. */
function wingSide(b: ModelBuilder, glass: PaneBuilder) {
  const wall = hospital.side(b, [-17.57, 8.37], [-2.39, 37.52]);

  blockwork(wall, [0, wall.length], [0.8, 6.8], 0.05);

  for (const [i, u] of (
    [
      [1.5, 3],
      [5, 6.2],
      [7.2, 8.4],
      [17, 18.6],
      [21.4, 23],
      [25.6, 27.2],
    ] as const
  ).entries()) {
    boarded(wall, [u[0] - 0.1, u[1] + 0.1], [i > 2 ? 2.6 : 3.9, 4.75], {
      v: 0.07,
      every: 0.45,
    });

    casements(wall, glass, u, [4.8, 6.3], { seed: i * 3 + 1 });
  }

  lightsIn(wall, glass, [9.2, 14.4], [4.3, 6.3], {
    paint: TRIM,
    across: 5,
    bars: [0.3],
    wide: 0.12,
    v: 0.13,
    lit: 0.7,
    seed: 4,
  });

  for (const l of [30.2])
    lightsIn(wall, glass, [l, l + 1.5], [2.9, 5.2], {
      paint: TRIM,
      across: 2,
      wide: 0.12,
      v: 0.13,
      lit: 0.7,
      seed: 6,
    });

  b.use(FASCIA);

  wall.block([0.32, 0.48], [1.4, 6.8], 1.72, 1.56, "upright");
}

/** The grey building behind the wards, in ribbed metal. */
function shed(b: ModelBuilder) {
  const [north, east, south] = [
    hospital.side(b, [24.31, -44.41], [12.3, -42.44]),
    hospital.side(b, [27.61, -25.55], [24.31, -44.41]),
    hospital.side(b, [15.46, -23.55], [27.61, -25.55]),
  ];

  for (const [wall, peak] of [
    [north, 4],
    [south, 8.2],
  ] as const) {
    const long = wall.length;

    const over = (u: number) =>
      u < peak
        ? 4.72 + (0.55 * u) / peak
        : 4.72 + (0.55 * (long - u)) / (long - peak);

    b.use(METAL);
    wall.shape(
      [
        [0, -2],
        [long, -2],
        [long, 4.72],
        [peak, 5.27],
        [0, 4.72],
      ],
      0.03
    );

    b.use(RIB);

    for (let u = 0.45; u < long; u += 0.45)
      patch(wall, [u - 0.035, u + 0.035], [-2, over(u)], 0.042);

    b.use(TRIM);
    wall.band(
      [
        [-0.05, 4.6],
        [peak, 5.15],
        [long + 0.05, 4.6],
      ],
      0.16,
      0.1
    );
  }

  boarded(east, [0, east.length], [-2.4, 4.75], {
    v: 0.03,
    every: 0.45,
    hex: METAL,
    gap: RIB,
  });
  ledge(east, [0, east.length], [4.62, 4.78], [0, 0.1], TRIM);

  // Cooling units on the wall by the way in.
  panel(north, [6.4, 11.7], [1.05, 1.95], SHADE, 0.06);

  for (const l of [6.9, 9.7])
    box(north, [l, l + 1.8], [1.12, 1.88], [0.06, 0.45], TRIM);

  const low = hospital.side(b, [12.3, -42.44], [8.3, -42.1]);
  boarded(low, [0.05, low.length], [-0.6, 3.5], { hex: METAL, gap: RIB });
}

/** The stained building with a white roof, and the way across to it. */
function stained(b: ModelBuilder, glass: PaneBuilder) {
  const walls = hospital.round(b, [
    [19.83, -14.23],
    [28.28, 8.68],
    [35.94, 5.79],
    [27.43, -17.01],
    [19.83, -14.23],
  ]);

  const [, , east, north] = walls;

  for (const wall of walls) {
    boarded(wall, [0, wall.length], [-3.4, 4.2], { v: 0.03, every: 0.4 });
    ledge(wall, [-0.05, wall.length + 0.05], [4.15, 4.46], [0, 0.09], TRIM);
  }

  lightsIn(north, glass, [2.75, 5.05], [0.65, 3.15], {
    paint: TRIM,
    across: 2,
    bars: [0.38],
    wide: 0.14,
    thin: 0.1,
    v: 0.1,
    seed: 3,
  });

  for (const [i, u] of (
    [
      [6.8, 8],
      [9.4, 10.5],
      [11.8, 16.6],
      [17.8, 21.2],
    ] as const
  ).entries())
    lightsIn(east, glass, u, [1, 2.95], {
      paint: 0x9c9c9c,
      across: Math.round((u[1] - u[0]) / 1.2),
      v: 0.1,
      seed: i + 11,
    });

  const [near, far] = [
    hospital.side(b, [26.61, 4.16], [22.18, 6.57]),
    hospital.side(b, [22.93, 7.99], [27.17, 5.68]),
  ];

  for (const wall of [near, far]) {
    boarded(wall, [0, wall.length], [-2, 3.3], { v: 0.03, every: 0.4 });
    ledge(wall, [0, wall.length], [3.15, 3.4], [0, 0.09], TRIM);

    lightsIn(wall, glass, [1.2, 3.2], [0.1, 2.7], {
      paint: TRIM,
      across: 2,
      bars: [0.4],
      wide: 0.12,
      v: 0.1,
      lit: 0.8,
      seed: wall.length,
    });
  }
}

/** The gutters: white round the entrance wing, brown along the wards. */
function eaves(b: ModelBuilder) {
  const lines: readonly [readonly Place[], number, number][] = [
    [
      [
        [-0.5, -2.4],
        [-0.76, -2.89],
        [-18.64, 6.68],
      ],
      6.84,
      TRIM,
    ],
    [
      [
        [-19.39, 9.21],
        [-4.84, 37.14],
      ],
      6.92,
      TRIM,
    ],
    [
      [
        [-4.58, -42.39],
        [-4.47, -34.73],
        [-2.04, -22.71],
      ],
      7.43,
      FASCIA,
    ],
    [
      [
        [-2.66, -22.13],
        [-1.91, -18.4],
        [-0.25, -12.48],
        [2.18, -5.08],
        [4.48, 0.85],
      ],
      7.2,
      FASCIA,
    ],
    [
      [
        [24.9, 30.34],
        [34.06, 23.71],
        [26.47, 12.31],
        [20.08, 0.26],
        [16.24, -9.51],
        [12.37, -21.81],
        [10.8, -28.83],
        [9.59, -36.13],
        [8.79, -44.32],
      ],
      7.2,
      STEEL,
    ],
  ];

  for (const [line, y, hex] of lines)
    for (const wall of hospital.round(b, line)) gutter(wall, y, hex);
}

export const bowenMiddle: Civic = {
  id: "bowen-middle",
  name: "Bowen Hospital",
  osm: 768962577,
  site,
  gone: [
    {
      outline: (
        [
          [-9.6, -7.9],
          [-16.6, -4.1],
          [-12.6, 3.1],
          [-6, -0.4],
        ] as const
      ).map(hospital.place),
      high: 9,
    },
  ],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();

    for (const [i, stretch] of NORTH_END.entries())
      ward(b, glass, stretch, i + 1, { up: 1, out: 0.3 });

    for (const [i, stretch] of [...ROADWARD, ...GORGEWARD].entries())
      ward(b, glass, stretch, i + 4);

    wardEnds(b, glass);
    crook(b, glass);
    entrance(b, glass);
    canopy(b);
    wingSide(b, glass);
    shed(b);
    stained(b, glass);
    eaves(b);

    return { solid: b.build(), glass: glass.build() };
  },
};
