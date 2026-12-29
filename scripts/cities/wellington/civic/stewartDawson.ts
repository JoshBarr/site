import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, type Opening, type Span } from "./elevation";
import { fill } from "./glass";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// Stewart Dawson's, the jewellers' on the corner of Lambton Quay and Willis
// Street: ten bays of tall windows between pilasters on two floors, bent at
// the corner, with a balustrade over the cornice and an iron verandah.
//
// The council's 2022 model was made while it was wrapped in scaffolding with
// its parapet off, so that has the walls and the roof and no more. How it
// looks since it was put back in 2022 is from the builders' and the
// architects' photos (McKee Fehl's and Architecture Now's), which the heights
// were measured off as well, against the windows that show in the council's
// aerial photos. The turned ornament is only hinted at. The two fronts beside
// it that were done with it are other buildings, and aren't here.

const WALL = 0x989898;
const TRIM = 0xa8a8a8;
const SHADE = 0x787878;
const IRON = 0xc8c8c8;
const FASCIA = 0x565656;
const GRANITE = 0x505050;

/** Up the walls. */
const FOOT = 4.7;
const STRING: Span = [8.5, 9.75];
const EAVES: Span = [13.85, 14.75];
const TOP = 16;

const LOWER: Span = [5.75, 8];
const UPPER: Span = [10.3, 12.45];

/** How far the fronts stand out from the council's walls. */
const OUT = 0.3;

/** The shops' glass. */
const SHOP: Span = [0.14, 2.62];

const around = (u: number, half: number): Span => [u - half, u + half];

/** An outline of [out, up], from its foot round to its top, run round corners. */
function sweep(b: ModelBuilder, points: Place[], outline: Span[]) {
  const n = points.length;
  const last = n - 1;

  const outward = Array.from({ length: last }, (_, i): Place => {
    const [p, q] = [points[i], points[i + 1]];
    const length = Math.hypot(q[0] - p[0], q[1] - p[1]);

    return [-(q[1] - p[1]) / length, (q[0] - p[0]) / length];
  });

  const corner = (i: number, v: number, y: number): Vec => {
    const before = outward[Math.max(i - 1, 0)];
    const after = outward[Math.min(i, last - 1)];
    const sum = [before[0] + after[0], before[1] + after[1]];
    const k = (2 * v) / (sum[0] ** 2 + sum[1] ** 2);
    const [x, z] = points[i];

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

/** A pilaster on a pedestal, with a capital, and an ornament part way up. */
function pilaster(wall: Elevation, u: number, [low, high]: Span) {
  const { b } = wall;

  b.use(TRIM);
  wall.block(around(u, 0.27), [low, low + 0.75], OUT + 0.28, OUT);
  wall.block(around(u, 0.2), [low + 0.75, high], OUT + 0.18, OUT, "upright");
  wall.moulding(around(u, 0.27), [
    [OUT + 0.18, high - 0.42],
    [OUT + 0.3, high - 0.1],
    [OUT + 0.3, high],
    [OUT, high],
  ]);
  b.use(SHADE);
  wall.face(
    [
      [u - 0.12, low + 1.05, OUT + 0.19],
      [u, low + 0.88, OUT + 0.19],
      [u + 0.12, low + 1.05, OUT + 0.19],
      [u, low + 1.45, OUT + 0.19],
    ],
    [0, 0, 1]
  );
}

/** A bay: a square window over one with an arched head, both in frames. */
function bay(wall: Elevation, glass: PaneBuilder, holes: Opening[], u: number) {
  const { b } = wall;

  holes.forEach((hole, i) => {
    const [low, high] = hole.y;

    wall.glaze(glass, hole, {
      v: 0.1,
      across: 1,
      rise: (high - low) / 2 + 0.01,
      lit: 0.5,
    });
    b.use(TRIM);

    // A slim shaft either side, a sill, and the panel under it.
    for (const side of [-1, 1])
      wall.block(
        around(u + side * 0.58, 0.07),
        [low, high + (i ? 0.1 : -0.1)],
        OUT + 0.08,
        OUT,
        "upright"
      );

    wall.block(around(u, 0.7), [low - 0.14, low], OUT + 0.14, OUT);
    patch(wall, around(u, 0.42), [low - 0.42, low - 0.2], OUT + 0.03);

    if (i) {
      wall.moulding(around(u, 0.74), [
        [OUT, high + 0.12],
        [OUT + 0.2, high + 0.2],
        [OUT + 0.2, high + 0.3],
        [OUT, high + 0.36],
      ]);
      wall.block(
        around(u, 0.1),
        [high - 0.02, high + 0.34],
        OUT + 0.24,
        OUT,
        "hung"
      );

      return;
    }

    wall.band(
      [-0.66, -0.35, 0, 0.35, 0.66].map((t): Span => [
        u + t,
        high + 0.08 - t * t * 0.55,
      ]),
      0.16,
      OUT + 0.14,
      OUT
    );
    wall.block(around(u, 0.1), [high, high + 0.34], OUT + 0.2, OUT, "hung");
  });
}

/** One of the two fronts, over the verandah. */
function front(
  wall: Elevation,
  glass: PaneBuilder,
  { windows, piers }: { windows: number[]; piers: number[] }
) {
  const { b, length } = wall;

  const bays = windows.map((u): Opening[] => [
    { u: around(u, 0.5), y: LOWER, rise: 0.18 },
    { u: around(u, 0.5), y: UPPER },
  ]);

  b.use(WALL);
  wall.skin([0, length], [FOOT, EAVES[0]], OUT, bays.flat(), 0.06);
  bays.forEach((holes, i) => bay(wall, glass, holes, windows[i]));

  for (const u of piers) {
    pilaster(wall, u, [5.05, STRING[0]]);
    pilaster(wall, u, [STRING[1], 13.1]);
    b.use(TRIM);

    // On up through the string course, and the parapet.
    wall.moulding(around(u, 0.24), [
      [OUT, STRING[0]],
      [OUT + 0.2, STRING[0] + 0.05],
      [OUT + 0.42, 9.2],
      [OUT + 0.42, 9.35],
    ]);
    wall.block(around(u, 0.25), [EAVES[1], TOP], OUT + 0.12, -0.2);
    wall.block(around(u, 0.33), [TOP, TOP + 0.16], OUT + 0.2, -0.28);
  }

  // Balusters and panels by turns between the piers of the parapet.
  for (let i = 1; i < piers.length; i++) {
    const [l, r] = [piers[i - 1] + 0.25, piers[i] - 0.25];

    if (r - l < 0.6) continue;

    if ((i + (piers.length > 5 ? 0 : 1)) % 2) {
      b.use(TRIM);
      patch(wall, [l, r], [EAVES[1] + 0.2, TOP - 0.14], OUT - 0.02);
      wall.shape(
        [
          [l + 0.2, 15.35],
          [(l + r) / 2, 15.05],
          [r - 0.2, 15.35],
          [(l + r) / 2, 15.65],
        ],
        OUT + 0.05,
        OUT - 0.02
      );
      continue;
    }

    const n = Math.round((r - l) / 0.24);
    b.use(SHADE);
    patch(wall, [l, r], [EAVES[1] + 0.2, TOP - 0.14], OUT - 0.18);
    b.use(TRIM);

    for (let k = 0; k < n; k++) {
      const at = l + ((r - l) * (k + 0.5)) / n;

      wall.shape(
        [
          [at - 0.05, EAVES[1] + 0.2],
          [at + 0.05, EAVES[1] + 0.2],
          [at + 0.09, EAVES[1] + 0.45],
          [at + 0.04, TOP - 0.14],
          [at - 0.04, TOP - 0.14],
          [at - 0.09, EAVES[1] + 0.45],
        ],
        OUT,
        OUT - 0.12
      );
    }
  }

  // The brackets under the cornice, and the small ones of the course below.
  b.use(TRIM);
  wall.row([0.2, length - 0.2], [13.95, 14.2], OUT + 0.62, 0.52, 0.15, OUT);

  windows.forEach((u, i) => {
    if (i % 2 === (piers.length > 5 ? 0 : 1))
      wall.row(around(u, 0.52), [8.75, 9.05], OUT + 0.1, 0.2, 0.1, OUT);
  });
}

/**
 * The shops: granite round real glass, `panes` to each. Their wall goes out of
 * the block along with the old verandah, so this has the whole of it.
 */
function shops(
  wall: Elevation,
  glass: PaneBuilder,
  piers: Span[],
  windows: { u: Span; panes: number; deep: number }[]
) {
  const { b, length } = wall;
  const [p, q] = [wall.place(0, 0), wall.place(1, 0)];

  b.use(WALL);
  wall.skin([0, length], [2.62, 5.8], 0, []);
  b.use(GRANITE);
  wall.skin(
    [0, length],
    [-2.3, 2.62],
    0,
    windows.map(({ u }) => ({ u, y: SHOP })),
    -0.1
  );

  for (const pier of piers) wall.block(pier, [-2.3, 3.1], 0.14, 0, "upright");

  wall.block([0, length], [2.62, 3.1], 0.1, 0, "hung");

  windows.forEach(({ u: [l, r], panes, deep }, i) => {
    const wide = (r - l) / panes;

    fill(
      b,
      glass,
      {
        at: [p[0], p[1]],
        right: [q[0] - p[0], q[1] - p[1]],
        width: length,
        foot: 0,
        roof: [3, 3],
        deep,
        panes: Array.from({ length: panes }, (_, k) => [
          l + wide * k,
          l + wide * (k + 1),
          ...SHOP,
        ]),
        doors: [],
      },
      { lit: 0.8, seed: Math.round(length * 100) + i * 17 }
    );
  });
}

export const stewartDawson: Civic = {
  id: "stewartDawson",
  name: "Stewart Dawson's Building",
  osm: 1005201773,
  site: [1748721.8, 5427931.6, 2.8],
  // The verandah, which ran off in a wedge across the street. The shops' walls
  // under it go too, as they share its corners, and so does the short side of
  // the building to the north: both are put back below.
  gone: [
    {
      outline: [
        [2.6, -17.6],
        [4.6, -17.6],
        [11.8, 3.6],
        [12, 10.4],
        [7.9, 10.75],
        [8.3, 4.7],
        [3.1, -8.4],
      ],
      high: 6.9,
    },
  ],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();

    const line: Place[] = [
      [7.97, 10.62],
      [8.75, 4.57],
      [3.57, -8.59],
    ];

    const willis = new Elevation(b, line[0], line[1]);
    const lambton = new Elevation(b, line[1], line[2]);

    front(willis, glass, {
      windows: [1.32, 3.05, 4.8],
      piers: [0.4, 2.18, 3.93, 5.7],
    });
    front(lambton, glass, {
      windows: [1.4, 3.3, 5.2, 7.05, 9.45, 11.3, 13.05],
      piers: [0.4, 2.35, 4.25, 6.12, 8, 8.58, 10.38, 12.17, 13.9],
    });

    b.use(TRIM);
    sweep(b, line, [
      [OUT, 9.05],
      [OUT + 0.12, 9.15],
      [OUT + 0.12, 9.3],
      [OUT + 0.42, 9.42],
      [OUT + 0.42, 9.62],
      [OUT, STRING[1]],
    ]);
    sweep(b, line, [
      [OUT, 13.1],
      [OUT + 0.12, 13.14],
      [OUT + 0.12, 13.24],
      [OUT, 13.28],
    ]);
    sweep(b, line, [
      [OUT, EAVES[0]],
      [OUT + 0.14, 13.9],
      [OUT + 0.14, 14.22],
      [OUT + 0.7, 14.3],
      [OUT + 0.85, 14.62],
      [OUT, EAVES[1]],
      [OUT, EAVES[1] + 0.2],
      [-0.18, EAVES[1] + 0.2],
      [-0.18, 13.6],
    ]);

    // The parapet's back and its rail.
    sweep(b, line, [
      [OUT - 0.3, TOP - 0.14],
      [OUT + 0.06, TOP - 0.14],
      [OUT + 0.06, TOP],
      [-0.18, TOP],
      [-0.18, EAVES[1]],
    ]);

    b.use(SHADE);

    for (const [wall, text, u] of [
      [willis, "STEWART DAWSON & CO", 3.05],
      [lambton, "JEWELLERS", 4.25],
      [lambton, "STEWART DAWSON & CO", 11.25],
    ] as const)
      wall.letters(text, [u, 13.38, OUT], 0.36, {
        depth: 0.04,
        weight: 0.17,
        flat: true,
      });

    // The verandah: a green edge, and white iron up to the wall.
    b.use(0x9a9a9a);
    sweep(b, line, [
      [0, 3.12],
      [2.55, 3.05],
    ]);
    b.use(FASCIA);
    sweep(b, line, [
      [2.55, 3.05],
      [2.55, 3.5],
    ]);
    b.use(IRON);
    sweep(b, line, [
      [2.6, 3.48],
      [2.6, 3.56],
      [0.28, FOOT],
    ]);

    shops(
      willis,
      glass,
      [
        [0, 0.3],
        [5.75, 6.1],
      ],
      [{ u: [0.35, 5.7], panes: 4, deep: 1.8 }]
    );
    shops(
      lambton,
      glass,
      [
        [0, 0.75],
        [3.3, 3.6],
        [7.95, 8.6],
        [13.75, 14.15],
      ],
      [
        { u: [0.85, 3.25], panes: 2, deep: 1.8 },
        { u: [3.65, 7.9], panes: 3, deep: 3.2 },
        { u: [8.65, 13.7], panes: 3, deep: 3.2 },
      ]
    );

    // What went with the old verandah: the short side of the building to the
    // north, and the ends of both its neighbours' verandahs.
    b.use(0x7c7c7c);

    for (const [from, to, rise] of [
      [
        [3.577, -8.588],
        [4.174, -8.818],
        [-2.3, 6.75],
      ],
      [
        [10.46, 9.57],
        [7.97, 10.62],
        [5.38, 5.78],
      ],
      [
        [3.52, -16.99],
        [4.174, -8.818],
        [5.37, 5.77],
      ],
    ] satisfies [Place, Place, Span][]) {
      const end = new Elevation(b, from, to);

      patch(end, [0, end.length], rise, 0);
    }

    return { solid: b.build(), glass: glass.build() };
  },
};
