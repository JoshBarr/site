import type { Vec } from "../../../../src/components/scene/models/builder";
import type { Plan } from "../../../../src/components/scene/port/wharfPlan";
import { Panes } from "../civic/quayParts";
import { between, DARK, PALE, Shore } from "../monuments/shore";
import type { Monument } from "../monuments/types";
import {
  bench,
  bin,
  bollard,
  BRICK,
  cut,
  EDGE,
  edging,
  ground,
  hoops,
  IRON,
  laid,
  middleOf,
  planting,
  rod,
  round,
  scaled,
  screen,
  shell,
  walk,
  places,
} from "./stationParts";

// The square in front of the railway station: the brick court up to its doors
// between two planted beds, with the banner poles and seats along them, the
// lawns and their pōhutukawa, two canopies with round skylights either side of
// the portico, and a glass roof over each of the footpaths that come in at the
// corners.
//
// The outlines are OpenStreetMap's, checked against the council's aerial photo
// of 2025, which the poles, lines and trees are off. Heights are the lidar's.
// What things look like is from photos on Wikimedia Commons, of 2016 and 2021,
// and the corner canopy from its architects' own pictures.
//
// Guessed: how many posts the two canopies by the portico have, and the frames
// of the two glass roofs, which are as the one at the bus station. The banners
// are blank. The statue, and the figure on a drum by the doors, are left out.

const MIDDLE: Plan = [63.35, 673];

/** Up the court to the doors, and across it to the right, m from its middle. */
const court = (up: number, across: number): Plan => [
  MIDDLE[0] + 0.619 * up + 0.786 * across,
  MIDDLE[1] + 0.786 * up - 0.619 * across,
];

/** Beds: what faces the court, in order, then round the back. */
const WEST_FRONT: Plan[] = [
  [45.5, 665.7],
  [48.6, 663.3],
  [49.1, 663.2],
  [49.6, 663.5],
  [53.5, 668.3],
  [52.4, 669.2],
  [54.4, 671.6],
  [53.4, 672.3],
  [61.2, 682.2],
  [62.2, 681.4],
  [64, 683.7],
  [65.1, 682.9],
  [66.4, 684.5],
];

const EAST_FRONT: Plan[] = [
  [60.5, 653.9],
  [58.4, 655.4],
  [57.5, 656.2],
  [57.3, 657.2],
  [61.1, 662.3],
  [62.3, 661.5],
  [64.2, 663.8],
  [65, 663.2],
  [72.8, 673],
  [71.7, 673.8],
  [73.6, 676.2],
  [72.6, 677],
  [73.7, 678.4],
];

const WEST_BED: Plan[] = [
  ...WEST_FRONT,
  [64.6, 685.2],
  [62.3, 685.1],
  [59.9, 683.8],
  [58.8, 682.7],
];

const EAST_BED: Plan[] = [
  ...EAST_FRONT,
  [74.3, 678],
  [75.4, 675.9],
  [75.5, 673.4],
  [74, 670.9],
  [70.5, 666.4],
];

/** And two along the drive. */
const DRIVE_BEDS: Plan[][] = [
  [
    [51.8, 693],
    [54.4, 693.9],
    [57.6, 694.1],
    [60.6, 693.8],
    [63.6, 692.6],
    [65.4, 691.4],
    [67.1, 689.3],
    [64.7, 689],
    [61.4, 691.1],
    [58.6, 691.9],
    [55.6, 691.2],
    [53.3, 691.4],
  ],
  [
    [78, 680.4],
    [80.2, 679.6],
    [83.2, 676.5],
    [85, 672.8],
    [85.7, 669],
    [85.6, 666.6],
    [83.6, 668],
    [83.1, 669.3],
    [83.2, 672],
    [81.7, 675.2],
    [78.7, 678.2],
  ],
];

/** The seats: [where, whether it's on the east side]. */
const SEATS: [Plan, boolean][] = [
  [[59.9, 679.7], false],
  [[57.8, 676.8], false],
  [[55.6, 674], false],
  [[66.4, 665.5], true],
  [[68.6, 668.3], true],
  [[70.7, 671.2], true],
];

const BOLLARDS: Plan[] = [
  [45.5, 655.1],
  [47.7, 653.4],
  [49.7, 651.7],
  [70.9, 687.1],
  [73.1, 685.3],
  [75.5, 683.4],
];

/** A white pole with a banner off the top of it. */
function banner(s: Shore, p: Plan, way: Plan) {
  const h = ground(p);

  const at = (out: number, up: number) =>
    s.at([p[0] + way[0] * out, p[1] + way[1] * out], h, up);

  rod(s.use(0xc2c2c2), [at(0, -0.2), at(0, 8.1)], (i) => (i ? 0.05 : 0.075), 6);
  rod(
    s.use(0xb0b0b0),
    [at(0, 8), at(0.06, 8.28), at(0.26, 8.42), at(1.25, 8.5)],
    0.022,
    4
  );

  // It's rounded at the top by the pole, and hangs a little slack.
  const cloth: [number, number][] = [
    [0.08, 8.1],
    [0.26, 8.38],
    [1.22, 8.46],
    [1.12, 5],
    [0.12, 4.75],
  ];

  const side: Plan = [way[1] * 0.02, -way[0] * 0.02];
  s.use(0xb8b8b8).b.slab(
    cloth.map(([out, up]) => at(out, up)),
    [side[0], 0, -side[1]]
  );
}

/** The dark mast in the middle of each side, a lamp hung off its arm. */
function mast(s: Shore, p: Plan, way: Plan) {
  const h = ground(p);

  const at = (out: number, up: number) =>
    s.at([p[0] + way[0] * out, p[1] + way[1] * out], h, up);

  rod(
    s.use(IRON),
    [at(0, -0.2), at(0, 3.4), at(0, 3.45), at(0, 10.4)],
    (i) => [0.14, 0.13, 0.11, 0.09][i],
    8
  );
  s.beam(at(-1.5, 8.05), at(2.7, 8.05), 0.07, 0.14);
  s.cable(at(0, 9.6), at(2.65, 8.1), 0.025);
  s.cable(at(0, 9.6), at(-1.45, 8.1), 0.025);

  // A perforated sail over the short end.
  s.use(0x707070).b.slab(
    [at(-0.12, 9.35), at(-0.12, 8.2), at(-1.45, 8.2)],
    [way[1] * 0.03, 0, way[0] * 0.03]
  );

  const ring = (r: number, up: number): Vec[] =>
    round([p[0] + way[0] * 2.6, p[1] + way[1] * 2.6], r, 8).map((q) =>
      s.at(q, h, up)
    );

  s.use(0x5a5a5a);
  s.beam(at(2.6, 8), at(2.6, 7.55), 0.04);
  s.b.loft([ring(0.34, 7.2), ring(0.26, 7.42), ring(0.07, 7.56)]);
  s.use(0xd0d0d0, 0xffffff).b.polygon(at(2.6, 8), ring(0.3, 7.19));
}

/** The way to everything, with a little engine on top. */
function signpost(s: Shore, p: Plan, way: Plan) {
  const h = ground(p);

  const at = (along: number, up: number, out = 0) =>
    s.at(
      [
        p[0] + way[0] * along - way[1] * out,
        p[1] + way[1] * along + way[0] * out,
      ],
      h,
      up
    );

  s.use(0x5c5c5c);
  s.beam(at(-0.42, -0.1), at(-0.42, 2.95), 0.12, 0.22);
  s.beam(at(0.42, -0.1), at(0.42, 2.75), 0.12, 0.22);
  s.beam(at(-0.75, 2.98), at(0.75, 2.84), 0.3, 0.06);
  s.use(0xbcbcbc).beam(at(0, 0.55), at(0, 2.7), 0.72, 0.1);

  // Its frame, tanks, cab, boiler, chimney, dome and wheels.
  s.use(0x6c6c6c);
  s.beam(at(-0.62, 3.14), at(0.62, 3.05), 0.24, 0.05);
  s.beam(at(-0.5, 3.28), at(0.24, 3.23), 0.26, 0.2);
  s.beam(at(-0.34, 3.34), at(-0.34, 3.62), 0.24, 0.22);
  s.use(0x3a3a3a);
  s.beam(at(-0.5, 3.64), at(-0.16, 3.62), 0.3, 0.03);
  rod(s, [at(0.1, 3.33), at(0.56, 3.3)], 0.1, 8);
  rod(
    s,
    [at(0.47, 3.36), at(0.47, 3.56), at(0.47, 3.66)],
    (i) => [0.035, 0.035, 0.08][i]
  );

  for (const along of [-0.42, -0.08, 0.2])
    rod(s, [at(along, 3.1, -0.13), at(along, 3.1, 0.13)], 0.08, 8);
}

export const stationCourt: Monument = {
  id: "stationCourt",
  name: "Wellington Railway Station's court",
  site: Shore.site(MIDDLE),
  create() {
    const s = new Shore(MIDDLE);

    for (const [i, [front, bed]] of (
      [
        [WEST_FRONT, WEST_BED],
        [EAST_FRONT, EAST_BED],
      ] as const
    ).entries()) {
      planting(s, bed, { up: 0.26, size: 0.9, tall: 0.14, seed: 3 + i });
      edging(s.use(BRICK), front, {
        wide: i ? [-0.3, 0] : [0, 0.3],
        tall: 0.34,
      });

      // The ledge that the seats are on, a step up from the court.
      const own = front.slice(4, 12);
      laid(s.use(0x6e6e6e), own, 0.14);
      edging(s.use(0x7c7c7c), [own[0], own.at(-1)!], {
        wide: [-0.15, 0.15],
        tall: 0.15,
      });
    }

    for (const [i, bed] of DRIVE_BEDS.entries()) {
      planting(s, bed, { up: 0.16, size: 0.8, tall: 0.16, seed: 7 + i });
      edging(s.use(EDGE), [...bed, bed[0]], { wide: [-0.08, 0.08], tall: 0.2 });
    }

    for (const [p, east] of SEATS)
      bench(s, p, east ? [-0.786, 0.619] : [0.786, -0.619], { up: 0.14 });

    for (const side of [-1, 1]) {
      // The banners and the lamps all go up the court, and in over it.
      for (const up of [-9, -3, 3, 9])
        banner(s, court(up, side * 8.9), [side * 0.619, side * 0.786]);
      mast(s, court(0, side * 8.7), [-side * 0.786, side * 0.619]);
      bin(s, court(-6.9, side * 6.5), 0.14);
    }

    for (const p of BOLLARDS) bollard(s, p);
    signpost(s, [45.9, 664], [0.786, -0.619]);

    return s.build();
  },
};

const WEST_CANOPY: Plan[] = [
  [61.2, 713.4],
  [62.5, 712.3],
  [64.1, 710.7],
  [65, 709.6],
  [65.4, 708.6],
  [65.5, 707],
  [65, 706],
  [64.4, 705.3],
  [63.4, 704.7],
  [62.1, 704.2],
  [59.2, 703.5],
  [56.1, 703.2],
  [54.5, 703.4],
  [52.7, 703.7],
  [51.7, 704.3],
  [50.9, 705.5],
  [50.7, 706.9],
  [51.4, 708.8],
  [52.8, 711.4],
  [54.6, 713.3],
  [57, 714.6],
  [58.6, 714.7],
  [59.7, 714.3],
];

const EAST_CANOPY: Plan[] = [
  [98.8, 682.8],
  [101.3, 681.5],
  [103.1, 680.2],
  [104.6, 678.9],
  [105.2, 677.8],
  [105.7, 676.1],
  [105.5, 674.9],
  [104.7, 673.5],
  [102.8, 671],
  [101.6, 669.9],
  [100.1, 668.8],
  [98.9, 668.3],
  [97.7, 668.3],
  [96.4, 668.9],
  [95.4, 670.5],
  [94.4, 673.8],
  [94, 677.4],
  [94.4, 680.6],
  [95.2, 682.3],
  [96.4, 683],
  [97.4, 683.1],
];

const CANOPIES_AT: Plan = [79, 692];

/** One with its three round skylights, and the posts between them. */
function canopy(s: Shore, ring: Plan[], lights: Plan[]) {
  const middle = middleOf(ring);
  const h = ground(middle);

  const level = (k: number, up: number) =>
    scaled(ring, k, middle).map((p) => s.at(p, h, up));

  // Hollow under a deep rim, which leans out.
  s.use(0x4e4e4e);
  s.b.loft([level(0.05, 2.72), level(0.86, 2.66), level(0.95, 2.44)], {
    caps: false,
  });
  s.b.polygon(s.at(middle, h, 5), level(0.05, 2.72));
  s.use(0x8a8a8a);
  s.b.loft([level(0.95, 2.44), level(0.985, 2.62), level(1, 3.06)], {
    caps: false,
  });
  s.use(0x666666);
  s.b.loft([level(1, 3.06), level(0.97, 3.07), level(0.05, 3.12)], {
    caps: false,
  });
  s.b.polygon(s.at(middle, h, 0), level(0.05, 3.12));

  for (const p of lights) {
    const disc = (r: number, up: number) =>
      round(p, r, 14).map((q) => s.at(q, h, up));

    s.use(0x8c8c8c).b.loft(
      [disc(1.5, 3.02), disc(1.5, 3.2), disc(1.36, 3.24)],
      {
        caps: false,
      }
    );
    s.use(0x4a4a4a).b.loft([
      disc(1.36, 3.24),
      disc(0.7, 3.38),
      disc(0.1, 3.42),
    ]);
    s.use(0x8a8a8a, 0x8c8c8c).b.polygon(s.at(p, h, 5), disc(1.3, 2.64));
  }

  lights.forEach((p, i) => {
    const q = between(
      between(p, lights[(i + 1) % lights.length], 0.5),
      middle,
      -0.35
    );

    rod(s.use(IRON), [s.at(q, ground(q), -0.15), s.at(q, h, 2.75)], 0.12, 8);
  });
}

export const stationCanopies: Monument = {
  id: "stationCanopies",
  name: "Wellington Railway Station's forecourt canopies",
  site: Shore.site(CANOPIES_AT),
  gone: [WEST_CANOPY, EAST_CANOPY].map((ring) => ({
    outline: cut(ring, CANOPIES_AT),
    high: 7.2,
    dark: true,
  })),
  create() {
    const s = new Shore(CANOPIES_AT);
    canopy(s, WEST_CANOPY, [
      [57.5, 711.1],
      [55.3, 708.3],
      [60.2, 708.9],
    ]);
    canopy(s, EAST_CANOPY, [
      [99.4, 679.2],
      [102, 677.1],
      [99.9, 674.2],
    ]);
    hoops(
      s,
      [
        [58.6, 717],
        [67.4, 710.1],
      ],
      11
    );
    hoops(
      s,
      [
        [101.2, 683.9],
        [106.6, 679.6],
      ],
      8
    );

    for (const p of places(
      [54.7, 702.5],
      [52.1, 702.9],
      [50.4, 704.4],
      [49.8, 706.8],
      [74.8, 691.8],
      [79.5, 688.1],
      [95.2, 668.7],
      [97.3, 667.4],
      [99.6, 667.4]
    ))
      bollard(s, p);

    return s.build();
  },
};

const WEST_AT: Plan = [30, 694];

const WEST_WALK: [Plan, Plan] = [
  [24.35, 696.6],
  [42.15, 702.65],
];

const SMALL_SHELL: Plan[] = [
  [16.8, 682.4],
  [16.9, 683.8],
  [17.5, 685],
  [18.2, 685.2],
  [19, 684.6],
  [19.6, 683.8],
  [19.9, 682.9],
  [19.6, 682.2],
  [18.8, 681.6],
  [17.8, 681.2],
  [17.2, 681.4],
];

export const stationWestWalk: Monument = {
  id: "stationWestWalk",
  name: "the covered walk to the railway station from Featherston Street",
  site: Shore.site(WEST_AT),
  gone: [
    {
      outline: places(
        [25.2, 694],
        [23, 698.9],
        [41.7, 705.2],
        [43.4, 700.4]
      ).map(([e, n]) => [e - WEST_AT[0], WEST_AT[1] - n] as const),
      high: 6.6,
      dark: true,
    },
    { outline: cut(SMALL_SHELL, WEST_AT, 1.3), high: 6.4, dark: true },
  ],
  create() {
    const s = new Shore(WEST_AT);
    const panes = new Panes();
    walk(s, panes, WEST_WALK, { wide: 4.1, high: 2.55, bays: 3.1, ribs: 3 });
    shell(
      s,
      SMALL_SHELL,
      [
        [
          [18.4, 683.2],
          [0.5, 0.86],
        ],
      ],
      {
        high: 2.5,
        reach: 0.75,
      }
    );

    // The lawn the trees are on, and its edge.
    edging(
      s.use(EDGE),
      [
        [21, 680.7],
        [25.4, 686.2],
        [29.5, 688.4],
        [32.7, 692],
        [35, 696.2],
        [41.4, 698.3],
      ],
      { wide: [-0.1, 0.1], tall: 0.14 }
    );
    bench(s, [22.6, 690.4], [-0.6, 0.8], { back: false, long: 2 });

    for (const p of places(
      [45.6, 700.8],
      [45.3, 703.1],
      [43.1, 705.2],
      [40.7, 705.8],
      [44.6, 698.2]
    ))
      bollard(s, p);

    return { ...s.build(), glass: panes.build() };
  },
};

const SOUTH_AT: Plan = [98, 642];

const BIG_SHELL: Plan[] = [
  [96.8, 629],
  [99, 629.7],
  [100.5, 629.8],
  [101.4, 629.7],
  [102.1, 629.1],
  [102.3, 628.4],
  [102, 626.9],
  [101.1, 625.1],
  [100.1, 624],
  [99, 623.8],
  [98.4, 623.9],
  [97.5, 624.3],
  [96, 625.4],
  [95.1, 626.4],
  [94.9, 627.1],
  [95.1, 627.8],
  [95.9, 628.5],
];

/** The advertising boards on the corner's lawn. */
const BOARDS: Plan[] = [
  [101.6, 634.4],
  [105, 635.4],
  [103.7, 639.2],
];

export const stationSouthWalk: Monument = {
  id: "stationSouthWalk",
  name: "the covered walk to the railway station from Waterloo Quay",
  site: Shore.site(SOUTH_AT),
  gone: [
    {
      outline: places(
        [92.2, 632.6],
        [95.2, 659.8],
        [100.3, 659.3],
        [97.3, 632.1]
      ).map(([e, n]) => [e - SOUTH_AT[0], SOUTH_AT[1] - n] as const),
      high: 6.4,
      dark: true,
    },
    { outline: cut(BIG_SHELL, SOUTH_AT, 1.1), high: 6.4, dark: true },
  ],
  create() {
    const s = new Shore(SOUTH_AT);
    const panes = new Panes();
    walk(
      s,
      panes,
      [
        [94.75, 632.85],
        [97.75, 659],
      ],
      { wide: 4.1, high: 2.55, bays: 3.2, ribs: 3, steel: 0x6e6e6e }
    );

    // Three columns, and glass to keep the wind off between them.
    const columns: [Plan, Plan][] = [
      [
        [96.9, 627.2],
        [0.3, 1],
      ],
      [
        [100.4, 628.2],
        [1, -0.3],
      ],
      [
        [99.3, 625.4],
        [0.8, 0.6],
      ],
    ];

    shell(s, BIG_SHELL, columns, { reach: 0.9 });

    for (const [i, j] of [
      [0, 1],
      [1, 2],
    ]) {
      const [p, q] = [columns[i][0], columns[j][0]];
      const pane: [Plan, Plan] = [between(p, q, 0.16), between(p, q, 0.72)];
      screen(s, panes, pane, [0.12, 2]);
      s.use(0x7a7a7a).post(pane[1], ground(pane[1]) - 0.1, 1.15, 0.08, [
        q[0] - p[0],
        q[1] - p[1],
      ]);
    }

    BOARDS.slice(1).forEach((q, i) => {
      const p = BOARDS[i];
      s.use(0x9a9a9a).beam(
        s.at(p, ground(p), 1.55),
        s.at(q, ground(q), 1.55),
        0.14,
        1.9
      );
      s.use(DARK);

      for (const t of [0.12, 0.88])
        s.post(between(p, q, t), ground(p) - 0.15, 0.8, 0.12);
    });

    // The edges of the two lawns.
    for (const line of [
      places(
        [75.4, 638.4],
        [81.6, 633.8],
        [85.8, 639.5],
        [86.8, 644],
        [89.5, 648],
        [92.9, 651.4],
        [93.2, 658.1],
        [92.8, 658.4],
        [89.2, 656.9]
      ),
      places(
        [101.3, 655.8],
        [100.3, 656.4],
        [99.4, 655.7],
        [97.1, 635.7],
        [98.3, 633.2],
        [100.4, 631.5],
        [102.5, 630.9],
        [104.8, 632.3]
      ),
    ])
      edging(s.use(PALE), line, { wide: [-0.08, 0.08], tall: 0.13 });

    for (const p of places([94.3, 661.5], [96.5, 661.6], [98.8, 660.4]))
      bollard(s, p);
    bin(s, [107.1, 631]);

    return { ...s.build(), glass: panes.build() };
  },
};

export const stationSquare: Monument[] = [
  stationCourt,
  stationCanopies,
  stationWestWalk,
  stationSouthWalk,
];
