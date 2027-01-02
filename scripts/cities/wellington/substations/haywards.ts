import { GRAVEL, PAD, SEAL, type Spot, type Yard } from "./kit";
import { type Bay, bays, closed, jumps, poles, trench } from "./parts";
import type { Platform } from "./types";
import { VERTICAL_SCALE } from "../../../../src/components/scene/terrain/scale";

const rad = (degrees: number) => (degrees * Math.PI) / 180;

// Haywards, where the cables from the South Island come in: two converter halls
// and their filters, the 220 and 110 kV yards, and the condensers in the bank
// between. Positions, levels and heights are off the 1 m lidar, and what each
// thing is off the aerial photo of 2025 and a photo from the air of the user's.
//
// Guessed: how the insulators, switches, transformers and filters are made,
// which are generic (./kit.ts), the halls' doors and louvres, and whatever's
// under something taller.

/** The converter halls' green, in grey: their sheets, and their roofs. */
const SHEET = 0x585858;
const ROOF = 0x707070;
const WHITE = 0xcfcfcf;
const BARE = 0x969696;
const DARK_ROOF = 0x404040;

const UPPER: Spot[] = [
  [-88, 9],
  [-68, 9],
  [-66, 18],
  [-52, 25],
  [12, 27],
  [36, 37],
  [46, 38],
  [56, 44],
  [74, 50],
  [112, 51],
  [134, 44],
  [140, 36],
  [128, -2],
  [100, -49],
  [94, -82],
  [72, -98],
  [22, -98],
  [20, -105.5],
  [-46, -105.5],
  [-46, -98],
  [-88, -98],
];

const upper: Platform = {
  id: "upper",
  at: [17245, 14745],
  turn: -32.5,
  level: 107.7,
  ends: [[47.5, 17, 16]],
  build(y) {
    y.fence(closed(UPPER));
    y.ground(UPPER, GRAVEL, 10);

    const left: [number, number][] = [
      [-60, -44.5],
      [-41, -29.5],
      [-26, -14.5],
      [-11, 0.5],
    ];

    const right: [number, number][] = [
      [19.5, 31.5],
      [35, 46.5],
      [50, 61.5],
      [65, 76.5],
      [80, 94],
    ];

    const west = [7.8, 4.2, 0.4, -4.3, -7.9, -11.6, -16.6, -20.2, -23.8];
    const east = [10, 6.1, 2.3, -2.4, -6.3, -9.8, -15.2, -18.5, -22.1];
    y.buses(west, left, 8.6);
    y.buses(east, right, 8.6);
    jumps(y, west, left, 8.6);
    jumps(y, east, right, 8.6);

    // The two halves aren't in line.
    for (const [i, v] of west.entries()) {
      y.bar([4, v], 8.7, [16.3, east[i]], 8.7, 0.15);
      y.post([4, v], 8.6);
      y.post([16.3, east[i]], 8.6);
    }

    y.crossBuses(
      [-82, -78.3, -74.6],
      [
        [-7, 8],
        [-28, -9.5],
      ],
      7.8
    );

    for (const v of west) {
      y.breaker([-70.5, v - 0.6], 5.2, "u");
      y.isolator([-64.5, v], 5, 3, "u");

      if (y.lod < 2) y.bar([-74.6, v], 5.3, [-60, v], 5.3, 0.1);
    }

    const through: Omit<Bay, "at" | "gap"> = { tube: [-24, 30], posts: [29.5] };

    bays(y, [
      ...[24.5, 39.5, 55, 70.5].map((at): Bay => ({
        at,
        gap: 3.8,
        ...through,
        isolators: [21.6, 6.1, -6.3, -18.5],
        breakers: [13.6, 0.2],
        meters: [-12.4],
      })),
      ...[-52, -37].map((at): Bay => ({
        at,
        gap: 4,
        tube: [-32.5, 8],
        isolators: [4.2, -7.9, -20.2],
        breakers: [-27.6],
        meters: [-31.5],
      })),
      {
        at: 85.4,
        gap: 3.9,
        tube: [-27, 10],
        isolators: [6.1, -6.3, -18.5],
        breakers: [-26],
      },
      // Under the far ends of the lines, where the switches aren't in yet.
      { at: -20, gap: 3.8, posts: [-28.6] },
    ]);

    for (const u of [81.7, 85.4, 89.1]) y.rack([u, -31.5], [2, 2], 3.4);

    y.gantry(
      [15.8, 32, 47.5, 62.5, 79].map((u): Spot => [u, 17]),
      16,
      { beam: 1.1, foot: 2.6, peak: 3.2, wide: 1.1 }
    );
    y.gantry(
      [-60, -43.5, -28.8, -13.5, 2].map((u): Spot => [u, -34.5]),
      12.5,
      { beam: 0.8, foot: 1.4, wide: 0.8 }
    );
    y.gantry(
      [80, 97].map((u): Spot => [u, -34.5]),
      12.5,
      { beam: 0.8, foot: 1.4, wide: 0.8 }
    );
    y.gantry(
      [19, 2.5, -14, -30.6].map((v): Spot => [100.7, v]),
      16,
      { beam: 1.1, foot: 2.6, peak: 3.2, wide: 1.1 }
    );

    // The coils, in their pits.
    y.pad([
      [-52, 10],
      [-34, 19],
    ]);
    y.wall(
      [
        [-52, 10],
        [-52, 19],
        [-34, 19],
        [-34, 10],
        [-52, 10],
      ],
      1.2
    );

    for (const u of [-48.8, -43.3, -38]) {
      y.coil([u, 14.3], 2.1, 4);
      y.isolator([u, 22], 4.6, 2.6);
    }

    y.pad([
      [81, 12.5],
      [88, 30.5],
    ]);

    for (const v of [16.3, 21.6, 27]) {
      y.coil([84.5, v], 2.1, 4);
      y.isolator([92, v], 4.6, 2.6, "u");
    }

    poles(y, [
      [-58.5, 13],
      [-28, 13],
      [2.5, 12.5],
      [22, -27],
      [47, -27],
      [64, -27],
      [-69, -30],
      [-14, -29],
    ]);
  },
};

/** Where the old yard's frames stand, and the height of its beams by row. */
const BENTS = [
  -81, -68.5, -56, -43, -30.5, -18, -5, 8, 20.5, 33, 46, 58.5, 71.5,
];

const ROWS = [3.8, -2, -14.5, -20.8];

const lattice: Platform = {
  id: "lattice",
  at: [17215, 14692],
  turn: -32.5,
  level: 107.7,
  ends: [
    [-48.7, -20.8, 15.5],
    [-68.5, -20.8, 15.5],
  ],
  build(y) {
    // Every so often the south side's as high as the middle, for a line out.
    const high = (row: number, u: number) => {
      if (row === 1 || row === 2) return 16;

      const raised = (u >= -68.5 && u <= -43) || (u >= 8 && u <= 33) || u >= 46;

      return row === 3 && raised ? 15.5 : 11.5;
    };

    for (const [i, u] of BENTS.entries()) {
      for (const [row, v] of ROWS.entries()) {
        y.lattice([u, v], 0, [u, v], high(row, u), 1.1, 0.7, 1.5);

        if (i) {
          const from = BENTS[i - 1];
          const h = Math.min(high(row, u), high(row, from)) - 0.4;
          y.lattice([from, v], h, [u, v], h, 0.75);
        }
      }

      y.lattice([u, ROWS[0]], 11.1, [u, ROWS[1]], 11.1, 0.7);
      y.lattice([u, ROWS[1]], 14.6, [u, ROWS[2]], 14.6, 0.7);
      y.lattice([u, ROWS[2]], 11.1, [u, ROWS[3]], 11.1, 0.7);
    }

    for (const v of [-2, -14.5]) {
      y.lattice([82, v], 0, [82, v], 14.6, 1.1, 0.7, 1.5);
      y.lattice([71.5, v], 12, [82, v], 12, 0.75);
    }

    y.lattice([82, -2], 14.6, [82, -14.5], 14.6, 0.7);

    // Slung between the frames, rather than tubes on posts.
    if (y.lod < 2)
      for (let i = 1; i < BENTS.length; i++)
        for (const v of [-4.5, -6.9, -9.5, -12]) {
          const mid: Spot = [(BENTS[i - 1] + BENTS[i]) / 2, v];
          y.bar([BENTS[i - 1], v], 10.4, mid, 9.7, 0.05);
          y.bar(mid, 9.7, [BENTS[i], v], 10.4, 0.05);
        }

    for (let i = 1; i < BENTS.length; i++)
      y.phases((BENTS[i - 1] + BENTS[i]) / 2, 2.5, (u) => {
        if (![3, 6, 7, 10].includes(i)) {
          y.breaker([u, 1.6], 4.2);
          y.isolator([u, -4.4], 4, 2.2);
        }

        y.isolator([u, -11.4], 4, 2.2);
        y.breaker([u, -17], 4.2);
        y.meter([u, -19.4], 4);
      });

    // Along the north side, on a strip of concrete.
    y.pad([
      [-69, 10.5],
      [86, 22.5],
    ]);
    y.wall(
      [
        [-67, 21],
        [-67, 11.5],
        [-26, 11.5],
        [-26, 21],
      ],
      3.2
    );
    y.wall(
      [
        [-46.5, 11.5],
        [-46.5, 21],
      ],
      6
    );
    y.wall(
      [
        [-58.5, 20.5],
        [-58.5, 12],
      ],
      5.6
    );
    y.radiators([-62.5, 16.8], [7, 8.4], 5.6);
    y.radiators([-29.8, 16.8], [6, 8.4], 5.6);
    y.transformer([-52.4, 17], [10, 6.4], 5.2, { fins: 0 });
    y.transformer([-39.6, 17], [10, 6.4], 5.2, { fins: 0 });
    y.transformer([-17, 17.4], [12, 5.6], 4.2);
    y.wall(
      [
        [-23.6, 11],
        [-23.6, 23],
      ],
      5.4
    );
    y.transformer([39.8, 17.4], [11, 5.6], 4);
    y.wall(
      [
        [32.8, 11],
        [32.8, 20],
      ],
      6
    );
    y.transformer([80.5, 16.6], [11, 7], 5.4, { fins: 2 });
    y.wall(
      [
        [74, 21],
        [74, 12],
        [87, 12],
        [87, 21],
      ],
      4.6
    );

    // The station's own small ones, between.
    y.rack([10, 15.5], [4, 4], 3.9);
    y.box([4, 14.6], [6.5, 3.4], [0, 1.6], BARE);

    for (const u of [-7, 28]) {
      y.isolator([u, 20], 4.4, 3);
      y.meter([u, 15], 4);
      y.rack([u, 13], [2.6, 1.6], 2.6);
    }

    y.phases(50, 1.8, (u) => y.isolator([u, 19], 4.6, 2.4));
  },
};

/** Each leg of a filter under the bank: a stack between two coils. */
function bankFilter(y: Yard, middle: number) {
  for (const [row, v] of [5.8, 1, -3.9].entries()) {
    const u = middle + row * 3.1;
    y.pad([
      [u - 17, v - 2],
      [u + 15, v + 2],
    ]);

    for (const side of [-1, 1]) {
      y.rack([u + side * 5, v], [2.4, 2.4], 5.6);
      y.coil([u + side * 9.2, v], 0.75, 3);
      y.coil([u + side * 13, v], 0.95, 2.2);
      y.post([u + side * 1.4, v], 4, { leg: 0.2 });

      if (!y.lod) y.bar([u, v], 4.1, [u + side * 13, v], 3.1, 0.06);
    }
  }
}

const bank: Platform = {
  id: "bank",
  at: [17180, 14658],
  turn: -32.5,
  level: 100.9,
  build(y) {
    const pads: [Spot[], number][] = [
      [
        [
          [-82, 12.6],
          [-38, 12.6],
          [-38, -8],
          [-82, -8],
        ],
        -65,
      ],
      [
        [
          [30, 12.6],
          [77, 12.6],
          [77, -8],
          [30, -8],
        ],
        51,
      ],
    ];

    for (const [ring, middle] of pads) {
      y.ground(ring, GRAVEL, 3);
      bankFilter(y, middle);
    }

    // The wall's other end comes round to the front.
    y.wall(
      [
        [77, 10],
        [77, -4],
      ],
      4.5
    );

    // Four transformers in cells on the edge of the yard over the condensers.
    const deck = 7.8;

    for (const u of [-34.6, -22.4, -7.9, 6.9, 22.5])
      y.wall(
        [
          [u, 17.5],
          [u, 4.8],
        ],
        deck + 6.6,
        { thick: 0.7, low: deck - 1, tone: 0xa2a2a2 }
      );
    y.wall(
      [
        [-34.6, 4.8],
        [22.5, 4.8],
      ],
      deck + 6.6,
      { thick: 0.5, low: deck - 1, tone: 0xaaaaaa }
    );

    for (const u of [-27.5, -12, 2.5, 17]) {
      const t = { fins: 1, tall: 1.4 } as const;
      y.raised(deck, () => y.transformer([u, 10.6], [6.6, 5.4], 4.6, t));
    }

    // The hall they're over hasn't a roof, but for a shed at its east end.
    const floor = 1.7;
    y.pad(
      [
        [-38.5, -7.4],
        [26, 4.4],
      ],
      0x565656,
      floor
    );
    y.wall(
      [
        [-38.5, 3.4],
        [-38.5, -7.2],
        [25.5, -7.2],
        [25.5, 3.4],
      ],
      7.2,
      { thick: 0.5, low: -3, tone: 0xa6a6a6 }
    );
    y.raised(floor, () => {
      for (const u of [-30.5, -15.5, -0.8]) {
        y.box([u, -2.4], [9.5, 3.4], [0, 1], BARE);
        y.drum([u - 4.4, -2.4], [u + 4.4, -2.4], 2.3, 1.9, 0x888888);
        y.drum([u - 6, -2.4], [u - 4.6, -2.4], 2.3, 1.1, WHITE);
      }

      y.shed([14.3, -2.2], [19.5, 9], 5.2, { roof: 0x8a8a8a, ridge: 0.6 });
    });

    // Their coolers, on legs over the road below.
    for (const u of [-23.2, 7.6]) {
      y.cooler([u, -17.4], [15, 5], [2.6, 5], [4, 1], 0xb8b8b8);

      if (!y.lod) y.bar([u - 7.4, -14.7], 6, [u + 7.4, -14.7], 6, 0.08);
    }

    y.gantry(
      [
        [-66, -15],
        [-57, -15],
      ],
      11,
      { beam: 0.6, foot: 0.8, wide: 0.6 }
    );
    y.gantry(
      [
        [50, -16.5],
        [58.5, -16.5],
      ],
      11,
      { beam: 0.6, foot: 0.8, wide: 0.6 }
    );
  },
};

const FILTERS: Spot[] = [
  [-43, 27],
  [36, 25],
  [57, 12],
  [58.5, -33],
  [60, -66],
  [46, -70],
  [-18, -66],
  [-32, -56],
  [-46, -44],
];

const filters: Platform = {
  id: "filters",
  at: [17140, 14590],
  turn: -12,
  level: 93.3,
  build(y) {
    y.fence(closed(FILTERS));
    y.ground(FILTERS, GRAVEL, 2.4);
    y.wall(
      [
        [-41, 27],
        [-10, 25],
        [37, 22],
      ],
      1.7
    );

    const legs = (us: number[], v: number, coils: number[]) => {
      y.pad(
        [
          [us[0] - 3.2, v - 4],
          [us.at(-1)! + 3.6, v + 22],
        ],
        PAD
      );

      for (const u of us) {
        y.rack([u, v], [3.2, 3.6], 7.4);

        for (const d of coils) y.coil([u + d * 0.05, v + d], 0.95, 3);
        y.rack([u + 1, v + 20], [2.2, 1.6], 2.6);

        if (!y.lod) y.bar([u, v], 7.6, [u + 1, v + 20], 3.2, 0.06);
      }
    };

    trench(
      y,
      [
        [-38.5, -13],
        [-22, -14],
        [-7, -16.6],
        [0, -17.2],
        [4, -19.4],
        [30, -21.4],
        [57, -23],
      ],
      1.3
    );
    trench(y, [
      [-22.6, -14],
      [-20, 24],
    ]);
    trench(y, [
      [43, -21],
      [45.6, 20],
    ]);

    legs([-14.3, -6.6, 1.6], 2.2, [5, 9.8, 14.2]);
    legs([23.5, 31.3, 39.3], -1.6, [5, 10, 14.4]);
    y.pad([
      [-39, -1],
      [-25, 15],
    ]);

    for (const u of [-36.5, -29.5]) {
      y.rack([u, 3.4], [3, 2.8], 7.2);
      y.coil([u, 8.4], 1.1, 2.8);
      y.coil([u, 11.8], 1.1, 2.8);
    }

    y.pad([
      [-37, 17],
      [-23, 23.5],
    ]);
    y.coil([-33, 20.6], 1.2, 2.8);
    y.rack([-27, 20], [2.8, 2.4], 6.6);

    const out = { meters: [-6], breakers: [-9.8], isolators: [-14.2] };
    bays(y, [
      { at: -30.5, gap: 5.8, ...out },
      { at: -6.4, gap: 8, ...out },
      {
        at: 28.5,
        gap: 5.6,
        meters: [-10],
        breakers: [-13.6],
        isolators: [-18],
      },
    ]);

    const spans: [number, number][] = [
      [-39, -26.5],
      [-24.5, -13],
      [-11, 0.5],
    ];

    y.buses([-18.4, -22, -25.8], spans, 7.8);
    jumps(y, [-18.4, -22, -25.8], spans, 7.8);
    y.buses(
      [-22, -25.6, -29.2],
      [
        [22.5, 35],
        [37, 48],
      ],
      7.8
    );

    // The site's own huts, and its stores.
    y.shed([-36, -39.5], [24, 6.4], 2.8, { roof: DARK_ROOF, turn: -1 });
    y.shed([-10, -41.6], [13, 7], 2.8, { roof: DARK_ROOF, turn: -1 });
    y.shed([-3, -53], [5.4, 12], 2.8, { roof: DARK_ROOF, ridge: 0.3 });
    y.shed([-22.5, -52], [12.6, 8], 3, { roof: WHITE, turn: -7 });
    y.shed([-12.5, -61], [7, 3.6], 2.6, { roof: WHITE, ridge: 0.2, turn: -3 });
    y.shed([0, -40.6], [6.2, 2.8], 2.6, { roof: WHITE, ridge: 0.1 });

    for (const [u, tone] of [
      [7.6, 0xa6a6a6],
      [10.2, 0xb0b0b0],
      [16.8, 0xbababa],
      [20.6, 0xc4c4c4],
      [24.4, 0x9c9c9c],
      [28.3, 0x6c6c6c],
      [32, 0xaeaeae],
      [36, 0x565656],
    ])
      y.box([u, -44 - u * 0.05], [2.44, 6.1], [0, 2.6], tone, -1);

    poles(y, [
      [11.5, 21],
      [16, -8],
      [17.5, 2],
      [7, -35],
      [52, -38],
      [-44, 8],
    ]);
  },
};

const wedge: Platform = {
  id: "wedge",
  at: [17265, 14540],
  turn: 50,
  level: 91.5,
  ends: [[1.5, 49.5, 26.4]],
  build(y) {
    y.ground(
      [
        [-52, 28.5],
        [-30, 26],
        [0, 23.3],
        [42, 22.3],
        [43, 33],
        [30, 46],
        [8, 55],
        [-6, 55],
        [-22, 47],
      ],
      GRAVEL,
      7
    );

    // Where the line from the strait comes down.
    y.pad([
      [-3, 47],
      [6, 54],
    ]);
    y.lattice([1.5, 50.5], 0, [1.5, 50.5], 29, 3.4, 0.9, 2);

    for (const [high, reach] of [
      [12.6, 7],
      [26.4, 4.6],
    ])
      y.lattice([1.5 - reach, 50.5], high, [1.5 + reach, 50.5], high, 0.9);

    for (const u of [-4.6, 7.6]) {
      y.insulator([u, 50.5], 8.6, 12.2, 0.18);

      if (y.lod < 2) y.bar([u, 50.5], 8.6, [u, 44], 5.8, 0.06);
      y.post([u, 44], 5.8);
    }

    // The bus that the halls share, along the top of the wall.
    for (let u = -48; u < 40; u += 5.5) {
      const v = 27.6 - (u + 50) * 0.05;
      y.post([u, v], 6);
      y.bar([u, v], 6.1, [u + 5.5, v - 0.27], 6.1, 0.26);

      if (Math.round(u) % 3) y.meter([u + 1.5, v + 3.4], 5);
      else y.isolator([u + 1.5, v + 4.6], 5, 2.6);
    }

    const masts: [Spot, Spot][] = [
      [
        [-34.5, 34],
        [-23, 35],
      ],
      [
        [16, 34.6],
        [27.5, 32.6],
      ],
    ];

    for (const [a, b] of masts) {
      y.gantry([a, b], 14, { beam: 0.9, foot: 1.6, wide: 0.9, peak: 1.6 });
      y.pad(
        [
          [a[0] - 3, a[1] - 4],
          [b[0] + 3, b[1] + 5],
        ],
        PAD
      );
    }

    const filterCoils: Spot[] = [
      [-14, 37.5],
      [-17, 32],
      [-13.6, 31],
      [6, 36],
      [7, 31.5],
    ];

    for (const p of filterCoils) y.coil(p, 1.1, 3.2);

    for (const u of [-44, -38, -6, 1, 33])
      for (const v of [36, 41]) y.post([u + (v - 36) * 0.5, v], 5.6);
    y.raised(2, () =>
      y.cooler([-57.5, 30.2], [10, 5.4], [-1, 2.6], [4, 3], WHITE)
    );
  },
};

const halls: Platform = {
  id: "halls",
  at: [17265, 14540],
  turn: 50,
  level: 86.25,
  build(y) {
    y.ground(
      [
        [-95, 29],
        [-84, 35],
        [-63, 26.5],
        [-43, 26.3],
        [-27, 24.5],
        [43, 23.5],
        [46, 18],
        [56, 13.5],
        [72, 9.5],
        [83, 9],
        [94, 4],
        [108, 0.5],
        [127, -6.5],
        [146, -14],
        [193, -19],
        [202, -27],
        [212, -37],
        [199, -50],
        [184, -55],
        [165, -76],
        [-10, -80],
        [-56, -60],
        [-56, -40],
        [-61, -34],
        [-78, -30],
        [-97, -4],
      ],
      GRAVEL,
      2
    );
    y.fence([
      [165, -76],
      [184, -55],
      [199, -50],
      [212, -37],
      [202, -27],
    ]);
    y.pad(
      [
        [-68, -36],
        [-10, -16.5],
      ],
      0x868686
    );
    y.pad(
      [
        [-10, -41],
        [34, -25],
      ],
      0x8c8c8c
    );
    y.pad(
      [
        [-97, -18],
        [-68, -16],
        [-68, -33],
        [-76, -33],
      ],
      SEAL
    );

    // Pole 3's hall, its roof falling away from the transformers.
    y.block([-66, -23], [-6.5, 11], [18.8, 15.8], SHEET, ROOF);
    y.block([-89, -66], [-2, 19.5], [10.8, 10.2], SHEET, ROOF);
    y.block([-66, -48], [11, 19.5], [10.6, 10.2], SHEET, ROOF);

    // And the older one's, with what was built between them.
    y.block([-22, 0], [-17.5, 10], [11.2, 11.8], SHEET, ROOF);
    y.block([-1, 29], [-11, 1], [16.2, 17], SHEET, ROOF);
    y.block([-1, 29], [1, 13.5], [17, 16], SHEET, ROOF);

    if (y.lod < 2)
      for (const u of [2, 10.4, 18.8]) {
        y.box([u, 3], [1.8, 4], [16.6, 17.6], WHITE);
        y.box([u, -4], [1.8, 3.4], [16.6, 17.4], BARE);
      }

    // The transformers stand against the halls in cells, open at the front.
    for (const u of [-65.3, -51.8, -38.6, -25.4])
      y.box([u, -11.6], [1.5, 10], [0, 10.6], WHITE);
    y.box([-45.3, -6.9], [40, 0.5], [9, 18.4], WHITE);

    for (const [i, u] of [-58.5, -45.2, -32].entries()) {
      y.transformer([u, -11.4], [8, 7], 5.6, { fins: 0, tall: 3 });
      y.radiators([u + 4, -14.4], [3.2, 3], 5, 90);
      y.lattice([u - 6, -16.4], 10.2, [u + 6, -16.4], 10.2, 0.6);

      // Out over the wall to the yard.
      if (y.lod < 2) y.bar([u, -12], 8, [u + 3 - i, -21], 10.6, 0.08);
    }

    for (const u of [-0.2, 9.2, 18.5, 27.8]) {
      y.box([u, -15.6], [0.9, 9], [0, 11.4], BARE);
      y.gantry([[u, -24.6]], 11, { foot: 0.8, wide: 0.8 });
      y.lattice([u, -20], 10.6, [u, -24.6], 10.6, 0.7);
    }

    y.lattice([-0.2, -24.6], 10.6, [27.8, -24.6], 10.6, 0.8);
    y.lattice([-0.2, -20.2], 10.6, [27.8, -20.2], 10.6, 0.8);

    for (const u of [4.5, 13.8, 23.2])
      y.transformer([u, -15.4], [7.6, 6.6], 6, { fins: 0, tall: 2.6 });
    y.transformer([32.6, -14.5], [5, 8], 6, { fins: 0 });

    // The coils that smooth the line to the south, up out of the way.
    y.coil([-33.8, 15], 3.1, 11, 7);
    y.coil([37, 14.6], 2.6, 11, 7);
    y.bar([14, 16.3], 10.6, [34.6, 15.6], 10.6, 0.3);

    for (const u of [14.5, 23, 31]) y.post([u, 16.2], 10.4);
    y.cooler([-15.8, 17.6], [4.4, 7], [0.4, 2.6], [2, 4], WHITE);

    for (const u of [-9.4, -4.8, -0.4])
      y.cooler([u, 19.4], [3.6, 6.4], [0.4, 2.9], [2, 3], 0x8e8e8e);
    y.cooler([-54, 18.9], [7, 1.6], [10.4, 11.4], [5, 1], WHITE);
  },
};

/** One phase of a filter: dark racks, a can, and two lower racks. */
function leg(y: Yard, u: number, v: number, large: boolean) {
  const way = -12;

  if (large) {
    y.rack([u, v], [3, 3], 6.9, way, 0x6a6a6a);
    y.rack([u + 3.6, v - 0.8], [3, 3], 6.3, way, 0x6a6a6a);
    y.coil([u + 8.7, v - 2], 1.75, 5.4);
    y.rack([u + 15, v - 3.7], [2.2, 2.8], 3.2, way);
    y.rack([u + 22.4, v - 5.6], [2.2, 2.8], 4.2, way);
  } else {
    y.box([u, v], [3.3, 3.3], [0.3, 2.7], 0x6a6a6a, way);
    y.coil([u + 7, v - 1.7], 1.05, 3);
    y.rack([u + 11.7, v - 2.8], [2.3, 2.9], 3.5, way);
  }

  const end = large ? 27.5 : 17.5;
  y.meter([u + end, v - end * 0.24], 4.4);
  y.breaker([u + end + 3.4, v - (end + 3.4) * 0.24], 4.6, "u");
  y.isolator([u + end + 8, v - (end + 8) * 0.24], 4.6, 2.8, "u");

  if (!y.lod)
    y.bar(
      [u, v],
      large ? 7 : 3,
      [u + end + 9, v - (end + 9) * 0.24],
      4.7,
      0.06
    );
}

const north: Platform = {
  id: "north",
  at: [17360, 14610],
  turn: 50,
  level: 86.25,
  build(y) {
    const banks: [u: number, v: number, large: boolean][] = [
      [-68.5, 35.5, true],
      [-21, 22, true],
      [-65, 12.8, false],
      [-26.5, 1.8, false],
    ];

    for (const [u, v, large] of banks) {
      const [step, back] = large ? [-5.8, -1.8] : [-5.3, -1.7];
      const [l, w] = large ? [25, 3] : [14, 3];
      y.pad([
        [u - 3, v + w],
        [u + l, v + w - l * 0.21],
        [u + l + back * 2, v + step * 2 - w - l * 0.21],
        [u - 3 + back * 2, v + step * 2 - w],
      ]);

      for (let i = 0; i < 3; i++) leg(y, u + back * i, v + step * i, large);
    }

    y.gantry(
      [
        [-52, -13.5],
        [-36, -13],
      ],
      11,
      { beam: 0.8, foot: 1.3, wide: 0.8 }
    );
    y.phases(-44, 3.6, (u) => y.isolator([u, -11], 4.6, 2.6));
    y.pad(
      [
        [-62, -15.5],
        [16, -15],
        [22, -20],
        [16, -22.5],
        [-40, -20.5],
        [-64, -18.5],
      ],
      SEAL
    );
    y.shed([-58.5, -22.8], [6.6, 3.2], 2.8, { roof: WHITE, ridge: 0.1 });
    y.shed([-52, -27], [4.2, 6.5], 2.8, { roof: BARE, ridge: 0.1 });

    // What's outside the hall for the newest plant, which is the city's own.
    y.pad(
      [
        [22, -14.6],
        [66, 11],
      ],
      0x848484,
      0.03
    );

    const fans: Spot[] = [
      [28, 8.5],
      [28, 4.3],
      [38, 6.4],
    ];

    for (const [u, v] of fans)
      y.cooler([u, v], [8, 2.6], [0.3, 1.9], [3, 1], WHITE);

    for (const v of [-1, -4.6, -8.2]) {
      y.coil([48.5, v], 1.1, 2.7);
      y.isolator([45, v], 4.4, 2, "u");
    }

    y.wall(
      [
        [44, -14],
        [55.5, -14],
        [55.5, 5],
        [44, 5],
      ],
      2,
      { thick: 0.12, tone: BARE }
    );
  },
};

const east: Platform = {
  id: "east",
  at: [17370, 14545],
  turn: 48.4,
  level: 86.25,
  build(y) {
    y.ground(
      [
        [-129, -20],
        [-72, -20],
        [-45, -21.5],
        [97, -21.5],
        [101, 0],
        [101, 36],
        [-129, 36],
      ],
      GRAVEL,
      7
    );
    y.fence([
      [-129, 36],
      [-129, -20],
      [-72, -20],
      [-45, -21.5],
      [97, -21.5],
    ]);

    const spans: [number, number][] = [
      [-114, -91.5],
      [-89.5, -76],
      [-74, -62],
      [-59, -46],
      [-43, -30],
      [-28, -14],
      [-12, 0],
      [2, 14],
      [16, 30],
      [32, 45],
      [47, 60],
    ];

    const far: [number, number][] = [...spans, [62, 76], [78, 92]];

    y.buses([15.3, 12, 8.1], spans, 8.4);
    jumps(y, [15.3, 12, 8.1], spans, 8.4);
    y.buses([3.3, -0.2, -3.5], far, 8.4);
    jumps(y, [3.3, -0.2, -3.5], far, 8.4);
    y.buses([-8.7, -12.2, -15.9], [[-125, -116], ...far], 8.4);
    jumps(y, [-8.7, -12.2, -15.9], [[-125, -116], ...far], 8.4);

    const bay = (at: number, gap: number): Bay => ({
      at,
      gap,
      tube: [-16, 21],
      isolators: [11.8, -0.2, -12.2],
      breakers: [18.4, -6.2],
      meters: [20.8, 5.8],
    });

    bays(y, [
      bay(-105.5, 4.3),
      bay(-53, 4.8),
      bay(-37.5, 4),
      bay(7.3, 4.2),
      bay(22.5, 4.5),
      bay(38.3, 4),
      bay(54, 4),
      { ...bay(70, 4), tube: [-16, 15], isolators: [-0.2, -12.2] },
      { ...bay(87, 4.3), tube: [-16, 15], isolators: [-0.2, -12.2] },
    ]);
    // Between bays, where the busbars are only joined.
    y.phases(-84, 4, (u) => y.isolator([u, 11.8], 5, 3));

    y.gantry(
      [0, 15.5, 31, 46.5, 62].map((u): Spot => [u, 23.4]),
      16.4,
      { beam: 1.1, foot: 2.6, peak: 3.2, wide: 1.1 }
    );
    y.gantry(
      [28.6, 12, -4, -20].map((v): Spot => [-126, v]),
      15,
      { beam: 1, foot: 2.2, peak: 2.6, wide: 1 }
    );
    y.gantry(
      [
        [-112, 28.6],
        [-99, 28.6],
      ],
      14,
      { foot: 1.4 }
    );
    y.gantry(
      [
        [-61, 24],
        [-45, 24],
      ],
      13,
      { foot: 1.4 }
    );

    // Transformers along the north side.
    y.pad([
      [-96, 19.5],
      [-79, 33],
    ]);
    y.transformer([-87, 26], [10, 8], 7, { fins: 2, tall: 2.4 });
    y.transformer([-37.4, 29.6], [5.4, 4.4], 3.6, { fins: 0 });
    y.transformer([71, 23.8], [7, 6], 5.2, { fins: 0, tall: 2.2 });

    for (const u of [65.6, 77.6])
      y.wall(
        [
          [u, 20.4],
          [u, 29],
        ],
        6.4,
        { thick: 0.6, tone: 0xa8a8a8 }
      );
    y.transformer([88.4, 25.4], [9, 7], 6, { tall: 2.2 });
    y.wall(
      [
        [82.4, 21.5],
        [82.4, 31.6],
        [95.4, 31.6],
      ],
      7.4,
      { thick: 0.6, tone: 0xa8a8a8 }
    );

    for (const u of [-57.6, -52.6, -47.4]) y.coil([u, 29], 1, 4.6, 3.2);

    // Decks out over the bank, where the cables from the last towers come down.
    for (const u of [-21.8, 3.2]) {
      y.box([u, -27.4], [14.6, 11.4], [-0.5, -0.2], BARE);

      for (const i of [-1, 1])
        for (const j of [-1, 1])
          y.bar(
            [u + i * 6.8, -27.4 + j * 5.2],
            -7,
            [u + i * 6.8, -27.4 + j * 5.2],
            -0.3,
            0.4
          );

      for (const i of [-1, 0, 1]) y.meter([u + i * 2.6, -27 + i], 4.2);
    }

    y.wall(
      [
        [-127, -20.4],
        [-30, -20.4],
      ],
      1
    );
    y.wall(
      [
        [11, -20.4],
        [93, -20.4],
      ],
      1
    );

    poles(
      y,
      [-90, -62, -32, 0, 29, 59, 80].map((u) => [u, -18.8]),
      12
    );
  },
};

const SOUTH: Spot[] = [
  [-71, 38],
  [-12, 33],
  [4, 31],
  [18, 23],
  [36, 14],
  [46, 3],
  [46, -8],
  [40, -14],
  [30, -20],
  [20, -26],
  [10, -32.5],
  [0, -38],
  [-71, -38],
];

const south: Platform = {
  id: "south",
  at: [17150, 14400],
  turn: -40,
  level: 85.78,
  fall: -0.0285,
  build(y) {
    y.fence(closed(SOUTH));
    y.ground(SOUTH, GRAVEL, 2);

    trench(
      y,
      [
        [-69, 20],
        [-50, 21.6],
        [-10.5, 24.6],
      ],
      1.6
    );
    trench(
      y,
      [
        [-49, 21.6],
        [-44.4, -27.5],
      ],
      1.6
    );

    // Two lots of three busbars, which turn a corner.
    const sets: [Spot[], number][] = [
      [
        [
          [-61, -7.5],
          [-47, -6.3],
          [-44, -5.9],
          [-30, -4.6],
          [-26.5, -4.2],
          [-13, -2.7],
          [-7.5, -1],
          [7, 9],
          [8, 9.7],
          [15.5, 14.8],
        ],
        3.6,
      ],
      [
        [
          [-60, -20],
          [-47, -19],
          [-43, -18.7],
          [-29, -17.6],
          [-25, -17.2],
          [-12, -16],
          [-6, -14.6],
          [9, -6],
          [10.5, -5],
          [31, 7.5],
        ],
        3.5,
      ],
    ];

    for (const [path, gap] of sets)
      for (let phase = 0; phase < 3; phase++)
        for (let i = 1; i < path.length; i++) {
          const [a, b] = [path[i - 1], path[i]];
          const long = Math.hypot(b[0] - a[0], b[1] - a[1]);

          const [du, dv] = [
            ((b[1] - a[1]) / long) * gap * phase,
            (-(b[0] - a[0]) / long) * gap * phase,
          ];

          const [p, q]: Spot[] = [
            [a[0] + du, a[1] + dv],
            [b[0] + du, b[1] + dv],
          ];

          if (i % 2) {
            y.bar(p, 7.9, q, 7.9, 0.15);
            y.post(p, 7.8);
            y.post(q, 7.8);
          } else if (!y.lod) y.bar(p, 7.8, q, 7.8, 0.06);
        }

    bays(y, [
      {
        at: -58,
        gap: 4.6,
        tube: [-27, 9],
        meters: [15.6],
        isolators: [-10.4, -22.6],
        posts: [9, -2],
      },
      {
        at: -40.5,
        gap: 4.6,
        tube: [-26, 10.5],
        meters: [17.4],
        isolators: [-8.6, -21.4],
        posts: [10.5, -1],
      },
    ]);
    y.gantry(
      [
        [-67.5, 22.6],
        [-50.4, 24.2],
        [-33, 26],
      ],
      15,
      { beam: 1, foot: 2.4, wide: 1, peak: 2.4 }
    );
    y.gantry(
      [
        [8, 19],
        [23.5, 9.8],
        [39.5, 0.6],
      ],
      16,
      { beam: 1, foot: 2.4, wide: 1, peak: 2.4 }
    );

    poles(
      y,
      [
        [-69, -11],
        [-60, -36],
        [-38, -33.5],
        [-7.5, -31.5],
        [18.5, -18],
        [-30.5, 1],
      ],
      12
    );
  },
};

/** The lines from one yard to another, on the plans' own grid. */
const LINES = 86.2;

const lines: Platform = {
  id: "lines",
  at: [17200, 14500],
  turn: 0,
  level: LINES,
  build(y) {
    // Ground's drawn taller than life, and what stands on it isn't.
    const over = (ground: number, high: number) =>
      (ground - LINES) * VERTICAL_SCALE + high;

    const south = (u: number): [Spot, number] => {
      const v = 22.6 + ((u + 67.5) / 34.5) * 3.4;
      const [c, d] = [Math.cos(rad(-40)), Math.sin(rad(-40))];

      return [
        [-50 + u * c - v * d, -100 + u * d + v * c],
        over(85.78 - 0.0285 * u, 14.4),
      ];
    };

    // Two that come down into the filters' yard from the one to the south.
    for (const [at, bay] of [
      [[-79.5, 83.5], -59],
      [[-23, 66], -41.6],
    ] as const) {
      const [e, n] = at;

      const arms: [number, number][] = [
        [30.6, 6],
        [24.8, 7.4],
        [19, 6],
      ];

      const base = over(93.3, 0);
      y.raised(base, () => {
        y.box([e, n], [8.4, 8.4], [-0.4, 0.12], PAD, 8);
        y.tower([e, n], 35, 8, arms);
      });

      for (const [i, [high, reach]] of arms.entries())
        for (const side of [-1, 1]) {
          const end: Spot = [e + side * (reach - 0.3), n + side * 0.8];
          const [foot, top] = south(bay + side * (1.2 + i * 2.2));
          y.insulator(end, base + high, base + high + 1.8);
          y.wire(end, base + high, foot, top, 2.6);
          // And down to its busbars.
          y.wire(end, base + high, [end[0], n - 9], base + 8, 0.8);
        }
    }

    // And six over the gully to the yard by the motorway.
    for (let i = 0; i < 6; i++) {
      const t = (i + 0.7) / 6.4;
      const [c, d] = [Math.cos(rad(-40)), Math.sin(rad(-40))];
      const [u, v] = [8 + 31.5 * t, 19 - 18.4 * t];
      const [a, b] = [Math.cos(rad(48.4)), Math.sin(rad(48.4))];
      const w = 26 - 44 * t;

      for (const twin of [-0.2, 0.2])
        y.wire(
          [-50 + (u + twin) * c - v * d, -100 + (u + twin) * d + v * c],
          over(84.9, 15.4),
          [170 - 126 * a - (w - twin) * b, 45 - 126 * b + (w - twin) * a],
          over(86.2, 14.4),
          5
        );
    }
  },
};

export const haywards: Platform[] = [
  upper,
  lattice,
  bank,
  filters,
  wedge,
  halls,
  north,
  east,
  south,
  lines,
];
