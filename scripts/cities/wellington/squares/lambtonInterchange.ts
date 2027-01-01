import type { Vec } from "../../../../src/components/scene/models/builder";
import type { Plan } from "../../../../src/components/scene/port/wharfPlan";
import { Panes } from "../civic/quayParts";
import { beside, between, Shore, spaced } from "../monuments/shore";
import type { Monument } from "../monuments/types";
import {
  cut,
  edging,
  ground,
  IRON,
  laid,
  middleOf,
  rod,
  round,
  shell,
  walk,
  places,
} from "./stationParts";

// The Lambton bus interchange as it was rebuilt in 2023: the platform along the
// back of the station, the glass walk down its side from Featherston Street, the
// folded roof in the middle of it, and the island the buses wait beside. Then
// the white canopies on the corners round about, and the glass ones along the
// Stout Street footpath.
//
// All of it is traced from the council's aerial photo of 2025 and named from
// OpenStreetMap. The lidar has the folded roof 2.45 m up, and the walk 3 m. The
// walk's steel is from Wikimedia Commons' photos of the convoy of 2022, and the
// corner canopies from their architects' own, Architecture+.
//
// Guessed: the posts under the folded roof and the Stout Street glass, which no
// photo was found of, and what the pale blocks down the island are. The blue
// patterns on the ground are greys.

const MIDDLE: Plan = [42, 826];

/** The kerb the buses pull up to, from Lambton Quay round to Mulgrave Street. */
const KERB = places(
  [5.1, 807.2],
  [7.4, 808.6],
  [9.6, 809.4],
  [14.2, 810.05],
  [20.1, 811.05],
  [27.8, 812.6],
  [34.2, 813.5],
  [36, 813.9],
  [37.7, 815.4],
  [40.8, 817.7],
  [45.4, 821.4],
  [50, 823.4],
  [55, 825],
  [57.3, 827.7],
  [60.8, 832.7],
  [63, 837.3],
  [63.9, 840.8],
  [65.4, 843.8],
  [67.7, 848],
  [69.8, 850.8]
);

/** The back of it: along the station, and the garden by Featherston Street. */
const BACK = places(
  [72.5, 849.4],
  [74.7, 845],
  [76, 843],
  [74.6, 841.2],
  [71.8, 837],
  [69.3, 833.3],
  [59.3, 817.8],
  [53.3, 806.7],
  [50.7, 802.9],
  [40, 803.6],
  [16.9, 805.2],
  [11.4, 805.1],
  [7.3, 804.3]
);

/** The inside of the pale strip that runs along by the kerb. */
const STRIP = places(
  [6, 806.3],
  [8, 807.5],
  [10, 808.2],
  [14.4, 808.9],
  [20.6, 809.9],
  [28.2, 811.1],
  [34.5, 812],
  [36.2, 812.3],
  [38.6, 813.6],
  [40.8, 815.4],
  [46, 818.3],
  [50.5, 820.6],
  [55, 823.3],
  [57.9, 826],
  [63, 831.5],
  [64.3, 835],
  [64.7, 840.2],
  [66, 843],
  [68.3, 847.4],
  [69.9, 849.8]
);

/** The blue shapes. */
const SHAPES: Plan[][] = [
  places(
    [7.2, 805.1],
    [8.4, 807.4],
    [10.2, 808],
    [14.5, 808.7],
    [20.3, 809.7],
    [14, 807.6],
    [10.6, 806.3]
  ),
  places(
    [21, 809.8],
    [28.3, 811],
    [36.3, 812.1],
    [38, 812.9],
    [37.8, 807.8],
    [32.4, 809.4],
    [26.5, 807.9]
  ),
  places([16.9, 805.4], [19.4, 807.3], [22.8, 805.2]),
  places([30.1, 804.6], [32.9, 806.4], [36.9, 804.2]),
  places(
    [38.4, 812.9],
    [41, 815.3],
    [46.1, 818.1],
    [50.6, 820.4],
    [55, 823],
    [59.3, 822.3],
    [55.6, 816.3],
    [47.2, 816.6],
    [42, 812.9]
  ),
  places(
    [56.5, 824.3],
    [58.1, 825.8],
    [63.2, 831.3],
    [64.5, 834.9],
    [64.9, 840.1],
    [66.2, 842.9],
    [68.3, 847],
    [68.8, 845.7],
    [68.5, 841.5],
    [67.7, 838.5],
    [66, 834.6],
    [63.8, 830],
    [60.3, 824.1]
  ),
  places([44.6, 804.1], [50.4, 808.5], [51, 806.9], [49.2, 803.6]),
  places(
    [72.6, 839.4],
    [75, 842.2],
    [75.3, 842],
    [71.5, 837.2],
    [69, 833.4],
    [68.2, 831.6]
  ),
];

/** Where the kerb is striped, by how far along it goes: [from, to, stripes]. */
const STRIPED = [
  [4.1, 7, 20],
  [9, 11.9, 22],
  [12.6, 15.1, 20],
] as const;

/** The top of the platform, m over the street. */
const TOP = 0.17;

const on = (line: Plan[], at: number) => {
  const i = Math.min(Math.floor(at), line.length - 2);

  return between(line[i], line[i + 1], at - i);
};

function platform(s: Shore) {
  laid(s.use(0x545454), [...KERB, ...BACK], TOP);
  edging(s.use(0x9c9c9c), KERB, { wide: [0, 0.34], tall: TOP + 0.03 });
  edging(s.use(0x8a8a8a), BACK.slice(0, 9), {
    wide: [-0.12, 0.05],
    tall: TOP + 0.05,
  });

  for (const ring of SHAPES) laid(s.use(0x707070), ring, TOP + 0.03);

  const strip = s.use(0x909090);
  const inner = beside(KERB, 0.34);

  for (let i = 0; i < KERB.length - 1; i++)
    laid(strip, [inner[i], inner[i + 1], STRIP[i + 1], STRIP[i]], TOP + 0.03);

  for (const [from, to, count] of STRIPED)
    for (let i = 0; i < count; i++) {
      const [a, b] = [0, 0.5].map(
        (k) => from + ((to - from) * (i + k)) / count
      );

      // The strip's own 0.6 m is left down the inside of them.
      const bar = [a, b].map((at): [Plan, Plan] => {
        const [p, q] = [on(inner, at), on(STRIP, at)];
        const long = Math.hypot(q[0] - p[0], q[1] - p[1]);

        return [between(p, q, 0.08), between(p, q, 1 - 0.55 / long)];
      });

      laid(
        s.use(0x545454),
        [bar[0][0], bar[1][0], bar[1][1], bar[0][1]],
        TOP + 0.05
      );
    }

  // Ridged paving across to the doors, for anyone who can't see them.
  for (const line of [
    places([14.9, 808.8], [15.5, 805.4]),
    places([38, 812.7], [38.2, 804]),
    places([55.5, 823], [60.8, 821.2]),
  ])
    edging(s.use(0x909090), line, {
      wide: [-0.3, 0.3],
      tall: TOP + 0.05,
      sunk: 0,
    });
}

/** The folded roof: what its middle follows, and it's as wide due north. */
const FOLDED = places([38.2, 810.7], [42.3, 810.7], [47.2, 814.4], [53, 814.8]);

function folded(s: Shore) {
  const line = spaced(FOLDED, 1.28);

  const rows = [-2, 0, 2].map((off, k) =>
    line.map(([e, n], i): Vec => {
      // Edge and middle take turns at being the higher.
      const up = (i + k) % 2 ? 2.56 : 2.34;

      return s.at([e, n + off], ground([e, n]), TOP + up);
    })
  );

  const middle = ([a, b, c]: Vec[], lift: number): Vec => [
    (a[0] + b[0] + c[0]) / 3,
    (a[1] + b[1] + c[1]) / 3 + lift,
    (a[2] + b[2] + c[2]) / 3,
  ];

  for (const k of [0, 1])
    for (let i = 0; i < line.length - 1; i++) {
      const [a, b, c, d] = [
        rows[k][i],
        rows[k][i + 1],
        rows[k + 1][i + 1],
        rows[k + 1][i],
      ];

      // Each square is folded along the line between its two high corners.
      const folds =
        (i + k) % 2
          ? [
              [a, b, c],
              [a, c, d],
            ]
          : [
              [a, b, d],
              [b, c, d],
            ];

      for (const fold of folds) {
        s.use(0x7c7c7c).b.polygon(middle(fold, -1), fold);
        s.use(0x8c8c8c).b.polygon(
          middle(fold, 1),
          fold.map(([x, y, z]): Vec => [x, y - 0.06, z])
        );
      }
    }

  s.use(0x5a5a5a);

  for (const row of [rows[0], rows[2]])
    for (let i = 0; i < row.length - 1; i++)
      s.beam(
        [row[i][0], row[i][1] - 0.04, row[i][2]],
        [row[i + 1][0], row[i + 1][1] - 0.04, row[i + 1][2]],
        0.05,
        0.12
      );

  for (const i of [1, 4, 7, 10, 13])
    for (const off of [-1.3, 1.3]) {
      const p = line[Math.min(i, line.length - 2)];
      const q: Plan = [p[0], p[1] + off];
      const h = ground(q);
      rod(s.use(IRON), [s.at(q, h, 0), s.at(q, h, TOP + 2.38)], 0.07, 6);
    }
}

/** Blocks to sit on, by the walk. */
const BLOCKS = places(
  [55, 817],
  [56.8, 819.1],
  [57.8, 821],
  [60, 825.1],
  [61.5, 826.9],
  [62.9, 828.5]
);

/** The island that the buses lie over beside. */
const ISLAND = places(
  [3, 829.1],
  [2.9, 830.3],
  [3.7, 832.3],
  [5.3, 833.6],
  [31, 848.1],
  [32.4, 848.6],
  [33.7, 848.2],
  [34.3, 847],
  [33.7, 845.7],
  [32.6, 845],
  [6.2, 829.8],
  [4.4, 828.7]
);

export const busPlatform: Monument = {
  id: "busPlatform",
  name: "the Lambton bus interchange",
  site: Shore.site(MIDDLE),
  gone: [
    // The old roofs, and the walk as a slab.
    {
      outline: cut(
        places([15.5, 807.6], [15.5, 814.5], [32, 815.5], [32, 808.4]),
        MIDDLE,
        1
      ),
      high: 8.4,
      dark: true,
    },
    {
      outline: cut(
        places(
          [51, 803.4],
          [48.8, 805.6],
          [66.5, 839.5],
          [66.4, 849.6],
          [74, 849.6],
          [75, 839.2],
          [54.6, 803.6]
        ),
        MIDDLE,
        1
      ),
      high: 8.2,
      dark: true,
    },
  ],
  create() {
    const s = new Shore(MIDDLE);
    const panes = new Panes();
    platform(s);
    folded(s);

    // Two roofs side by side where it widens for the crossing.
    walk(s, panes, places([51.9, 803.5], [71.3, 839.3], [71.1, 848.5]), {
      wide: 3.3,
      high: 2.8,
      bays: 3.4,
      ribs: 3,
      up: TOP,
    });
    walk(s, panes, places([68.4, 840], [68.5, 848.2]), {
      wide: 2.1,
      high: 2.8,
      bays: 3.4,
      ribs: 3,
      posts: [-1],
      up: TOP,
    });

    BLOCKS.forEach((p, i) => {
      const way = i < 3 ? 0.9 : 0.75;
      const [x, y] = [Math.cos(way), Math.sin(way)];
      const h = ground(p);

      const end = (along: number) =>
        s.at([p[0] + x * along, p[1] + y * along], h, TOP + 0.22);

      s.use(0xa0a0a0).beam(end(-0.95), end(0.95), 0.5, 0.44);
    });

    return { ...s.build(), glass: panes.build() };
  },
};

export const busIsland: Monument = {
  id: "busIsland",
  name: "the island at the Lambton bus interchange",
  site: Shore.site(MIDDLE),
  gone: [
    {
      outline: cut(round([57.4, 856.7], 2.9, 8), MIDDLE),
      high: 8.6,
      dark: true,
    },
  ],
  create() {
    const s = new Shore(MIDDLE);
    laid(s.use(0x4e4e4e), ISLAND, 0.16);
    edging(s.use(0x9c9c9c), [...ISLAND, ISLAND[0]], {
      wide: [-0.05, 0.25],
      tall: 0.19,
    });

    for (const p of places([5, 831.2], [33, 846.9]))
      s.use(0xa8a8a8).b.loft(
        [0.05, 0.6].map((up) =>
          round(p, 0.5, 10).map((q) => s.at(q, ground(p), up))
        )
      );

    for (const p of places(
      [10.7, 834.3],
      [16.2, 837.5],
      [21.8, 840.7],
      [27.5, 843.8]
    ))
      s.use(0xa8a8a8).beam(
        s.at([p[0] - 0.6, p[1] - 0.25], ground(p), 0.32),
        s.at([p[0] + 0.6, p[1] + 0.25], ground(p), 0.32),
        0.85,
        0.55
      );

    shell(
      s,
      places(
        [55.5, 857.8],
        [55.4, 856.9],
        [55.3, 856.1],
        [55.5, 855.4],
        [55.9, 854.9],
        [56.4, 854.7],
        [57.2, 854.8],
        [57.9, 854.9],
        [58.7, 855.3],
        [59.2, 855.9],
        [59.4, 856.4],
        [59.3, 857],
        [58.7, 857.8],
        [58.1, 858.4],
        [57.2, 858.7],
        [56.4, 858.7],
        [55.9, 858.4]
      ),
      [
        [
          [57.3, 856.9],
          [0.7, 0.7],
        ],
      ],
      { high: 2.5, reach: 0.95 }
    );

    return s.build();
  },
};

const MULGRAVE: Plan = [-76.5, 783.2];

/** The two corners of Mulgrave Street where it comes down to Lambton Quay. */
const MULGRAVE_SHELLS: [Plan[], way: Plan][] = [
  [
    places(
      [-69.8, 785.1],
      [-70.8, 784.7],
      [-71.5, 784.1],
      [-71.9, 783.3],
      [-71.8, 782.8],
      [-71.2, 782],
      [-70.5, 781.5],
      [-69.4, 781.2],
      [-68.1, 782],
      [-67.8, 783.8],
      [-68.1, 784.7],
      [-68.9, 785.2]
    ),
    [1, 0.4],
  ],
  [
    places(
      [-82.9, 781],
      [-84.1, 781.4],
      [-84.6, 781.8],
      [-85.4, 782.7],
      [-85.3, 783.5],
      [-84.7, 784.3],
      [-83.3, 785.1],
      [-82.1, 785],
      [-81.7, 784.6],
      [-81.4, 783.4],
      [-81.6, 782],
      [-82.2, 781.1]
    ),
    [0.3, 1],
  ],
];

export const mulgraveShells: Monument = {
  id: "mulgraveShells",
  name: "the corner canopies on Mulgrave Street",
  site: Shore.site(MULGRAVE),
  gone: MULGRAVE_SHELLS.map(([ring]) => ({
    outline: cut(ring, MULGRAVE, 1.2),
    high: 8,
    dark: true,
  })),
  create() {
    const s = new Shore(MULGRAVE);

    for (const [ring, way] of MULGRAVE_SHELLS)
      shell(s, ring, [[middleOf(ring), way]], { high: 2.4, reach: 0.95 });

    return s.build();
  },
};

/** Each length of the glass over the Stout Street footpath, down its middle. */
const STOUT: [id: string, middle: Plan, lines: [Plan, Plan][]][] = [
  [
    "stoutGlassSouth",
    [-75, 626],
    [
      [
        [-99, 608.8],
        [-86.4, 617.4],
      ],
      [
        [-83.5, 619.4],
        [-77.1, 623.5],
      ],
      [
        [-70.8, 628],
        [-61.3, 634.2],
      ],
      [
        [-58.3, 636.3],
        [-48.9, 642.6],
      ],
    ],
  ],
  [
    "stoutGlassNorth",
    [-29, 663],
    [
      [
        [-42.6, 647],
        [-36.3, 651.2],
      ],
      [
        [-35.9, 651.5],
        [-29.8, 656.1],
      ],
      [
        [-29.6, 656.6],
        [-24.5, 662.3],
      ],
      [
        [-24.1, 662.8],
        [-20.6, 669.4],
      ],
      [
        [-18.4, 674.3],
        [-14.2, 682.6],
      ],
    ],
  ],
];

const stoutGlass = STOUT.map(([id, middle, lines]): Monument => ({
  id,
  name: "the glass over the Stout Street footpath",
  site: Shore.site(middle),
  gone: lines.map((line) => ({
    outline: cut(
      [...beside(line, 1.6), ...beside(line, -1.6).toReversed()],
      middle
    ),
    high: 6.8,
    dark: true,
  })),
  create() {
    const s = new Shore(middle);
    const panes = new Panes();

    for (const line of lines)
      walk(s, panes, line, {
        wide: 3.2,
        high: 2.5,
        bays: 3.9,
        ribs: 3,
        posts: [0],
        dip: 0.03,
        thick: 0.06,
        steel: 0x585858,
      });

    return { ...s.build(), glass: panes.build() };
  },
}));

export const lambtonInterchange: Monument[] = [
  busPlatform,
  busIsland,
  mulgraveShells,
  ...stoutGlass,
];
