import type { Plan } from "../../../../src/components/scene/port/wharfPlan";
import { chance, Shore } from "../monuments/shore";
import type { Monument } from "../monuments/types";
import {
  bench,
  bollards,
  edge,
  finer,
  groundOf,
  planting,
  spread,
  tuft,
  runs,
  spots,
} from "./courtenayParts";

// What's round Te Papa's street side: its forecourt and the drop-off in front
// of that, the car park under its south wall, the square by the market, and
// the beds on the petrol station's triangle.
//
// The paving and the kerbs are off the council's aerial photo of 2025, in
// plans/cableStreet, tePapaCarPark, marketTriangle and cableTriangle. The
// bollards are where OpenStreetMap has each one. The heights of the hotel's
// terrace walls are the lidar's. Guessed: the kerbs' heights, and what's
// planted. The plinths for sculptures across the north side, the boulders and
// the flagpoles are the council's own models, and so is the tall fin on the
// island. What stands on the plinths changes every two years, so it's left out.

const ground = groundOf("tePapa");
const KERB = 0x868686;

/** Along the brick path's kerb, and the island's, both from the west. */
const PATH: Plan[] = [
  [86.3, -544.7],
  [91, -543.6],
  [97, -543.2],
  [104, -543.7],
  [110, -544.9],
  [116, -547],
  [121.2, -549.6],
  [126, -552.8],
  [130, -556.1],
];

const ISLAND: Plan[] = [
  [90.4, -550.7],
  [93.5, -549.8],
  [96.5, -549.6],
  [99, -551.5],
  [103.5, -553.2],
  [109, -555.2],
  [114, -557.2],
  [119, -559.3],
  [125.5, -560.3],
  [127.5, -561.5],
  [131.5, -566.5],
  [133.3, -570],
  [134.3, -574.5],
  [137, -579.5],
  [141, -583],
  [142.5, -587.5],
  [143.8, -591],
  [144.6, -594.6],
];

/** The low kerb past the crossing, which the bollards stand on. */
const ENTRANCE: Plan[] = [
  [130.9, -556.1],
  [133.3, -558.6],
  [139, -565.8],
  [142.2, -572.3],
  [145, -575.4],
  [150.2, -579.8],
  [152.6, -581.6],
];

const BOLLARDS: Plan[] = [
  [86.09, -543.52],
  [87.79, -543.35],
  [89.69, -543.18],
  [91.73, -542.98],
  [91.55, -540.91],
  [91.38, -539.61],
  [93.72, -542.78],
  [95.62, -542.68],
  [97.62, -542.69],
  [99.88, -542.68],
  [101.77, -542.86],
  [103.71, -543.16],
  [105.75, -543.37],
  [107.76, -543.83],
  [109.65, -544.32],
  [111.59, -544.9],
  [113.56, -545.49],
  [115.33, -546.16],
  [117.21, -546.93],
  [118.97, -547.84],
  [120.72, -548.64],
  [122.68, -549.81],
  [124.43, -550.95],
  [126.01, -552.09],
  [127.74, -553.11],
  [129.39, -554.46],
  [130.73, -555.74],
  [132.21, -557.12],
  [133.57, -558.54],
  [134.74, -559.91],
  [136.18, -561.78],
  [137.38, -563.31],
  [138.68, -565.22],
  [142.08, -572.1],
  [143.22, -574.02],
  [144.87, -575.27],
  [146.36, -576.54],
  [147.93, -577.94],
  [148.98, -578.81],
  [150.1, -579.67],
  [152.39, -581.43],
  [95.74, -550.36],
];

/** And along Cable Street, evenly. */
const STREET: [from: Plan, to: Plan, count: number] = [
  [91.36, -551.22],
  [135.04, -585.21],
  28,
];

const MIDDLE: Plan = [118, -555];

const forecourt: Monument = {
  id: "tePapaForecourt",
  name: "the drop-off at Te Papa's forecourt",
  site: Shore.site(MIDDLE),
  create() {
    const s = new Shore(MIDDLE);
    edge(s, PATH, ground, { tall: 0.17, tone: KERB, gap: 2 });
    edge(s, ISLAND, ground, { tall: 0.17, tone: KERB, gap: 2 });
    edge(s, ENTRANCE, ground, { wide: 0.3, tall: 0.15, tone: KERB, gap: 2 });
    const [from, to, count] = STREET;

    const along = Array.from({ length: count }, (_, i): Plan => [
      from[0] + ((to[0] - from[0]) * i) / (count - 1),
      from[1] + ((to[1] - from[1]) * i) / (count - 1),
    ]);

    bollards(s, [...BOLLARDS, ...along], ground, {
      tall: 1,
      radius: 0.08,
      tone: 0x444444,
    });

    return s.build();
  },
};

/** The hotel's terrace: where its walls go, and how high, m. */
const TERRACE: [path: Plan[], tall: number][] = [
  [
    [
      [106.5, -496.9],
      [110.9, -498.9],
      [115.3, -501],
      [113.2, -505.8],
      [111.3, -510.2],
    ],
    0.9,
  ],
  [
    [
      [107.5, -518.6],
      [105.3, -523.5],
    ],
    0.9,
  ],
];

const terrace: Monument = {
  id: "tePapaHotelTerrace",
  name: "the hotel's terrace walls by Te Papa",
  site: Shore.site([109, -510]),
  create() {
    const s = new Shore([109, -510]);
    const way: Plan = [0.91, -0.41];

    for (const [path, tall] of TERRACE) {
      edge(s, path, ground, { wide: 0.3, tall, tone: 0x9a9a9a, gap: 2 });
      edge(s, path, (p) => ground(p) + tall / 1.15, {
        wide: 0.42,
        tall: 0.1,
        tone: 0xa8a8a8,
        gap: 2,
      });

      for (const p of path) {
        s.use(0xa0a0a0);
        s.post(p, ground(p) - 0.1, tall + 0.35, 0.55, way);
        s.post(p, ground(p), tall + 0.42, 0.68, way);
      }
    }

    return s.build();
  },
};

const square = groundOf("market");

const LAWN: Plan[] = [
  [251.5, -604.2],
  [256, -606],
  [259.6, -608.2],
  [261, -610.5],
  [259.5, -614],
  [257, -618.5],
  [256.2, -622],
  [255.4, -626],
  [252.5, -627.6],
  [249.5, -627.8],
  [246.5, -626.6],
  [243.6, -624.2],
  [243.6, -620.5],
  [245.5, -616],
  [248.3, -611.5],
  [250, -607],
];

/** The kerb round the whole square, where there's a row of bollards inside. */
const ROUND: Plan[] = [
  [250.6, -602.6],
  [262, -606.2],
  [272.4, -611.4],
  [270.4, -617],
  [273.2, -621.3],
  [271.6, -627.8],
  [266.6, -636.1],
  [263.6, -640.7],
  [258.8, -643.2],
  [253.6, -642.9],
  [247, -640.4],
  [240.6, -636.9],
  [239, -632],
  [240.9, -626],
  [243.7, -619],
  [247.6, -609.5],
];

const market: Monument = {
  id: "marketTriangle",
  name: "the square by the Harbourside Market",
  site: Shore.site([256, -623]),
  create() {
    const s = new Shore([256, -623]);
    edge(s, LAWN, square, { closed: true, tall: 0.1, tone: KERB, gap: 2 });
    bollards(s, finer(ROUND, 3, true), square, {
      tall: 0.85,
      radius: 0.07,
      tone: 0x484848,
    });

    for (const [from, to] of runs(
      [
        [267, -609.6],
        [269, -610.4],
      ],
      [
        [269.6, -610.7],
        [271.4, -611.6],
      ],
      [
        [271.1, -612.9],
        [270.2, -614.8],
      ],
      [
        [270, -615.4],
        [269.1, -617.3],
      ],
      [
        [271.9, -625.4],
        [271.3, -627.3],
      ],
      [
        [270.3, -630.4],
        [269.2, -632.2],
      ]
    ))
      bench(s, from, to, square, { back: false, tone: 0x8a8a8a });

    return s.build();
  },
};

const triangle = groundOf("triangle");

const BEDS: Plan[][] = [
  [
    [54.5, -545],
    [57, -543.7],
    [60, -545.5],
    [61.5, -547.8],
    [58, -548.6],
    [54.5, -550],
    [52, -552.5],
    [50.8, -552.2],
    [52, -548.5],
  ],
  [
    [68.7, -553.5],
    [71.5, -555.5],
    [76.5, -559.8],
    [78.5, -561.8],
    [76.5, -563.3],
    [73.4, -563.6],
    [70.5, -559],
    [69, -556],
  ],
  [
    [30, -603.4],
    [39.5, -610.6],
    [48, -617.2],
    [52.4, -620.4],
    [50.6, -617.4],
    [46, -613.6],
    [40.5, -608.6],
    [36.5, -604.4],
  ],
];

const corner: Monument = {
  id: "cableStreetBeds",
  name: "the beds between Cable and Wakefield Streets",
  site: Shore.site([55, -580]),
  create() {
    const s = new Shore([55, -580]);
    const any = chance(91);

    for (const [i, bed] of BEDS.entries()) {
      spread(s, bed, triangle, 0.14, 0x484848);
      edge(s, bed, triangle, { closed: true, tall: 0.2, tone: KERB, gap: 2 });
      planting(s, bed, triangle, {
        gap: 1.1,
        tall: 0.45,
        share: 0.55,
        lift: 0.13,
        tones: [0x3a3a3a, 0x444444, 0x4e4e4e],
        leaves: 9,
        seed: 92 + i,
      });
    }

    for (const p of spots(
      [55.6, -546.2],
      [58.2, -546.6],
      [53.6, -549.6],
      [71.6, -557.2],
      [74.4, -560.8],
      [38, -608],
      [45, -614]
    )) {
      s.use(0x505050);
      tuft(s, s.at(p, triangle(p), 0.14), [1.1, 0.5], 14, any);
    }

    // The wall behind the bed on Wakefield Street.
    edge(
      s,
      [
        [29.6, -603.6],
        [39.3, -611],
        [47.8, -617.6],
        [52.4, -621],
      ],
      triangle,
      { wide: 0.25, tall: 0.75, tone: 0x8c8c8c, gap: 2 }
    );

    return s.build();
  },
};

export const cableStreet: Monument[] = [forecourt, terrace, market, corner];
