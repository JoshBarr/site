import type { Plan } from "../../../../src/components/scene/port/wharfPlan";
import { between, chance, Shore } from "../monuments/shore";
import type { Monument } from "../monuments/types";
import {
  bench,
  box,
  edge,
  groundOf,
  hedge,
  mark,
  planting,
  rectangle,
  spread,
  tussocks,
  runs,
  spots,
} from "./courtenayParts";

// The gardens up the middle of Kent and Cambridge Terraces, over the culvert
// that the Waitangi Stream's in: the island at Courtenay Place, with the cycle
// path that went through it in 2025; the old tram shelter; the grass and the
// pōhutukawa, with Queen Victoria (../monuments/queenVictoria.ts) among them;
// and the curved walls by the Basin Reserve.
//
// Where everything is, is off the council's aerial photo of 2025, which has the
// island as it was rebuilt that year. The tram shelter, the carved pou, the
// tussocks and the walls by the Basin are from street photos of April 2025.
// The pou is a plain notched post here, not its carving. Guessed: the tram
// shelter's height and the side that isn't in the photo, the walls' heights
// between the lidar's, and the low rail round Queen Victoria, which is from a
// photo at a distance. The columns inside the walls are left out: no photo shows
// them whole.

const CONCRETE = 0x6c6c6c;
const ASPHALT = 0x525252;
const KERB = 0x868686;

const ISLAND: Plan = [346, -962];
const island = groundOf("islandNorth");

/** All of the island, round its kerb from the tip. */
const SHORE: Plan[] = [
  [350.6, -942.6],
  [352.3, -941],
  [354.3, -940.5],
  [355.5, -940.9],
  [357, -942.6],
  [358.3, -945],
  [359.3, -947.3],
  [358.9, -949],
  [357.9, -951],
  [356.3, -952.4],
  [354.9, -953.4],
  [355.8, -956.5],
  [356.2, -958.4],
  [355.1, -960],
  [353.3, -964],
  [351.1, -969],
  [349, -973.8],
  [347.9, -976.3],
  [346.8, -977.8],
  [344.8, -979.6],
  [342.7, -984.2],
  [340.7, -984.4],
  [340.3, -982],
  [338, -979.5],
  [335.8, -979.3],
  [334, -977.5],
  [333.2, -975.5],
  [333.7, -973.4],
  [335.6, -969.6],
  [337, -966.6],
  [338.6, -963],
  [340.6, -959.4],
  [341.4, -957],
  [343, -953.2],
  [344.4, -950.4],
  [345.6, -949.2],
  [347.9, -948.3],
  [348.3, -946.2],
  [349.3, -944.2],
];

/** The tip's bed, which has tussocks and the pou in it. */
const TIP: Plan[] = [
  [350.9, -942.8],
  [352.4, -941.4],
  [354.3, -940.9],
  [355.3, -941.3],
  [356.7, -942.9],
  [358, -945.3],
  [358.7, -946.6],
  [353.3, -944.1],
];

const BEDS: Plan[][] = [
  [
    [348.3, -948.5],
    [348.7, -947],
    [351.3, -947.7],
    [354.8, -949.9],
    [356.9, -950.9],
    [355, -952.6],
    [352.6, -950.6],
    [349.8, -949],
  ],
  [
    [345.9, -949.7],
    [348, -949.3],
    [350.9, -950.4],
    [353, -951.9],
    [352.9, -953.5],
    [347, -956.5],
    [345.3, -957.1],
    [342.3, -956.7],
    [343.6, -953.2],
    [344.9, -950.7],
  ],
  [
    [341, -960.1],
    [342.2, -960.3],
    [343.5, -961.6],
    [344, -963.2],
    [343.9, -964.1],
    [339.7, -962.5],
  ],
  [
    [355, -957.8],
    [355.2, -959.2],
    [352.9, -964.2],
    [351.4, -967.5],
    [347.2, -965.7],
    [347.8, -963.9],
    [348.8, -961.7],
    [350.2, -960],
    [352.2, -958.9],
  ],
  [
    [337.6, -966.9],
    [341.9, -968.6],
    [341.3, -970.3],
    [340.5, -971.5],
    [338.4, -973.2],
    [335.6, -975.4],
    [334, -975.3],
    [334.3, -973.5],
    [336.2, -969.6],
  ],
  [
    [344.9, -970.6],
    [346.1, -970.8],
    [341.9, -982.3],
    [341.2, -983.4],
    [340.7, -982],
    [339.1, -978.1],
    [341, -976.5],
    [343.4, -974.2],
  ],
  [
    [347.5, -971.4],
    [349.1, -972.2],
    [347.5, -975.9],
    [345.9, -976.6],
  ],
];

/** The cycle path, either side of the crossing. */
const PATHS: Plan[][] = [
  [
    [352.8, -954.1],
    [354.2, -956.2],
    [354.9, -957.3],
    [352, -958.5],
    [349.9, -959.7],
    [348.4, -961.4],
    [347.4, -963.8],
    [346.6, -965.9],
    [345, -969.4],
    [342.2, -968.3],
    [344.1, -964.5],
    [344.2, -963],
    [343.6, -961.4],
    [342.2, -960],
    [341, -959.6],
    [342, -957.4],
    [345.6, -957.5],
    [348, -956.5],
  ],
  [
    [342.2, -968.3],
    [345, -969.4],
    [344.6, -971],
    [343, -973.8],
    [340.5, -975.9],
    [338, -977.6],
    [336.6, -978.4],
    [334.6, -976.7],
    [336.2, -975.5],
    [338.6, -973.6],
    [340.8, -971.8],
    [341.7, -970.4],
  ],
  [
    [346.7, -970.4],
    [347.2, -970.8],
    [345.4, -976.6],
    [346.2, -977.8],
    [344.4, -979.4],
    [342.6, -983],
    [342.2, -982.6],
  ],
];

/** The paving at the crossing's ends, and the strips that can be felt. */
const LANDINGS: [pad: Plan[], strips: Plan[][]][] = [
  [
    [
      [339.5, -962.9],
      [343.8, -964.5],
      [342, -968.3],
      [337.5, -966.3],
    ],
    [
      [
        [339.5, -962.9],
        [340.3, -963.2],
        [338.3, -966.65],
        [337.5, -966.3],
      ],
      [
        [343, -964.2],
        [343.8, -964.5],
        [342, -968.3],
        [341.2, -967.95],
      ],
    ],
  ],
  [
    [
      [346.8, -966],
      [350.8, -967.6],
      [349.2, -971.5],
      [345.1, -969.4],
    ],
    [
      [
        [346.8, -966],
        [347.5, -966.3],
        [345.9, -969.8],
        [345.1, -969.4],
      ],
      [
        [350.1, -967.3],
        [350.8, -967.6],
        [349.2, -971.5],
        [348.5, -971.15],
      ],
    ],
  ],
];

const LINES: Plan[][] = [
  [
    [353.6, -955.6],
    [350.8, -956.8],
    [348.8, -958.2],
    [347.4, -960.2],
    [346.7, -962],
    [346.1, -964],
  ],
  [
    [343, -970.2],
    [342.6, -971.8],
    [341, -973.7],
    [338.6, -975.7],
    [336.4, -977.3],
  ],
];

/** Bars to give way at, and a triangle before each. */
const GIVE_WAY: [bar: [Plan, Plan], triangle: Plan][] = [
  [
    [
      [352.7, -954.2],
      [353.6, -955.6],
    ],
    [351.4, -955.4],
  ],
  [
    [
      [342.3, -959.7],
      [342.9, -957.9],
    ],
    [344.1, -958.4],
  ],
  [
    [
      [345.6, -964],
      [347, -964.6],
    ],
    [347, -962.9],
  ],
  [
    [
      [341.6, -969.6],
      [343, -970.2],
    ],
    [341.6, -971.2],
  ],
];

const cycleIsland: Monument = {
  id: "kentTerraceIsland",
  name: "the garden island at the foot of Kent and Cambridge Terraces",
  site: Shore.site(ISLAND),
  clear: 14,
  create() {
    const s = new Shore(ISLAND);
    const any = chance(61);

    // Each layer a little over the last, so that none of them fight.
    spread(s, SHORE, island, 0.12, CONCRETE);
    edge(s, SHORE, island, { closed: true, tall: 0.15, tone: KERB, gap: 3 });
    spread(
      s,
      [
        [348.6, -946],
        [349.6, -944.2],
        [350.6, -943.2],
        [353.3, -944.4],
        [352.6, -946.6],
        [350.9, -947.3],
      ],
      island,
      0.14,
      0x606060
    );

    for (const path of PATHS) spread(s, path, island, 0.145, ASPHALT);

    for (const [pad, strips] of LANDINGS) {
      spread(s, pad, island, 0.15, 0x747474);

      for (const strip of strips) spread(s, strip, island, 0.17, 0x8c8c8c);
    }

    for (let i = 0; i < 5; i++) {
      const t = 0.1 + i * 0.2;

      mark(
        s,
        [
          between([344.05, -964.9], [346.5, -965.95], t),
          between([342.3, -968.3], [344.9, -969.3], t),
        ],
        island,
        0.165,
        0.3
      );
    }

    for (const line of LINES) mark(s, line, island, 0.165);

    for (const [[a, b], [e, n]] of GIVE_WAY) {
      mark(s, [a, b], island, 0.165, 0.28);
      const mid = between(a, b, 0.5);
      const far = Math.hypot(e - mid[0], n - mid[1]);
      const [x, y] = [(e - mid[0]) / far, (n - mid[1]) / far];

      const point = (along: number, across: number): Plan => [
        e + x * along - y * across,
        n + y * along + x * across,
      ];

      const [p, q, r] = [point(-0.6, 0), point(0.55, 0.45), point(0.55, -0.45)];

      for (const side of [
        [p, q],
        [q, r],
        [r, p],
      ])
        mark(s, side, island, 0.166, 0.14);
    }

    spread(s, TIP, island, 0.2, 0x464646);
    tussocks(s, TIP, island, { gap: 0.8, tall: 0.75, lift: 0.2, seed: 4 });

    for (const [i, bed] of BEDS.entries()) {
      spread(s, bed, island, 0.19, 0x444444);
      planting(s, bed, island, {
        gap: i ? 0.95 : 0.85,
        tall: 0.42,
        lift: 0.19,
        share: 0.85,
        tones: [0x383838, 0x424242, 0x4c4c4c],
        leaves: 7,
        seed: 40 + i,
      });
    }

    for (const [e, n, size] of [
      [352.9, -942.6, 0.8],
      [355, -943.2, 0.9],
      [354.1, -943.4, 0.6],
      [356.9, -944.9, 0.55],
    ])
      s.boulder([e, n], island([e, n]) + 0.15, size, any);

    // The pou, carved all the way up: notches, and a paler edge to each.
    const pou: Plan = [356, -944.3];
    const h = island(pou);

    const size = [
      0.2, 0.23, 0.17, 0.21, 0.16, 0.2, 0.15, 0.18, 0.13, 0.15, 0.1,
    ];

    s.use(0x565656);
    s.b.loft(
      size.map((r, i) =>
        [0, 1, 2, 3, 4, 5].map((k) => {
          const turn = ((k + 0.5) / 6) * Math.PI * 2;

          return s.at(
            [pou[0] + Math.cos(turn) * r, pou[1] + Math.sin(turn) * r * 0.8],
            h,
            i * 0.34 - 0.05
          );
        })
      )
    );

    return s.build();
  },
};

const median = groundOf("terraces");

/** A gabled timber shelter of the trams': boarded in, but for its north end. */
function tramShelter(s: Shore) {
  // Its four corners, from the north west, and how high its eaves and ridge are.
  const corners: Plan[] = [
    [327.35, -998.45],
    [329.85, -999.45],
    [327.95, -1003.85],
    [325.45, -1002.85],
  ];

  const [nw, ne, se, sw] = corners;
  const floor = Math.max(...corners.map(median));
  const [eaves, ridge] = [2.35, 3.3];
  const boards = 0x555555;
  const pale = 0x9c9c9c;

  s.deck(corners, floor, { up: 0.05, foot: floor - 0.4 }, 0x646464);

  /** A wall between two places, up to `high`. */
  const wall = (a: Plan, b: Plan, tone: number, low = 0, high = eaves) =>
    s.use(tone).bar([a, b], [-0.05, 0.05], [floor, floor], [low, high]);

  const open = between(ne, se, 0.02);
  wall(open, se, boards);
  wall(se, sw, boards);
  wall(sw, between(sw, nw, 0.58), boards);
  wall(between(ne, se, 0.58), between(nw, sw, 0.42), boards);
  // The end that's open: a boarded panel, a cross of braces, and the gable.
  wall(ne, between(ne, nw, 0.24), pale);
  const post = between(ne, nw, 0.26);
  s.use(pale);
  s.beam(s.at(post, floor, 0.1), s.at(nw, floor, 1.95), 0.05, 0.13);
  s.beam(s.at(post, floor, 1.95), s.at(nw, floor, 0.1), 0.05, 0.13);

  for (const p of [nw, between(nw, sw, 0.42), ne]) {
    s.use(0x8a8a8a).post(p, floor - 0.1, 0.3, 0.34, [0.92, -0.39]);
    s.use(0x3a3a3a).post(p, floor, eaves, 0.14, [0.92, -0.39]);
  }

  const top = (a: Plan, b: Plan, out: number, up: number) => {
    const mid = between(a, b, 0.5);

    return s.at([mid[0] + out * 0.4, mid[1] + out * 0.917], floor, up);
  };

  const inside = s.at([327.65, -1001.15], floor, 1);

  for (const [a, b, tone, out] of [
    [nw, ne, pale, 0.02],
    [sw, se, boards, -0.02],
  ] as const) {
    s.use(tone);
    s.b.quad(
      inside,
      s.at(a, floor, 2),
      s.at(b, floor, 2),
      s.at(b, floor, eaves),
      s.at(a, floor, eaves)
    );
    s.b.triangle(
      inside,
      s.at(a, floor, eaves),
      s.at(b, floor, eaves),
      top(a, b, out, ridge)
    );
  }

  // The roof: a thin sheet each side, out past the walls.
  const [n, w] = [
    top(nw, ne, 0.4, ridge + 0.05),
    top(sw, se, -0.4, ridge + 0.05),
  ];

  const slope = (ridge - eaves) / 1.35;

  const lip = (p: Plan, q: Plan, out: number) => {
    const across = between(p, q, -0.28 / Math.hypot(q[0] - p[0], q[1] - p[1]));

    return s.at(
      [across[0] + out * 0.4, across[1] + out * 0.917],
      floor,
      eaves + 0.05 - 0.28 * slope
    );
  };

  s.use(0x4e4e4e);
  s.b.slab([n, w, lip(sw, se, -0.4), lip(nw, ne, 0.4)], [0, -0.07, 0]);
  s.b.slab([w, n, lip(ne, nw, 0.4), lip(se, sw, -0.4)], [0, -0.07, 0]);
}

/** The grass, round its edges. Each has a kerb a hand high. */
const OVALS: Plan[][] = [
  [
    [335, -979.9],
    [337.2, -979.4],
    [339.4, -980.1],
    [340.9, -982],
    [341, -984.3],
    [339, -990],
    [336.5, -995],
    [334, -998.1],
    [331, -998.8],
    [328.4, -997.3],
    [328.3, -994],
    [330.3, -988],
    [332.9, -981.9],
  ],
  [
    [323.1, -1007],
    [325, -1005.7],
    [327.4, -1005.8],
    [328.8, -1007.5],
    [328.9, -1010],
    [327.6, -1014],
    [325.3, -1019],
    [323, -1023],
    [321, -1024.8],
    [318.9, -1024.8],
    [317.5, -1023],
    [317.7, -1020.6],
    [319.2, -1016],
    [321.5, -1010],
  ],
  [
    [314.3, -1031.5],
    [316.7, -1032.3],
    [317.9, -1034.5],
    [317.3, -1038],
    [314.2, -1044],
    [311.6, -1050.2],
    [309, -1052.6],
    [306.4, -1052.2],
    [305.6, -1049.5],
    [307, -1045.5],
    [309.3, -1040],
    [311.5, -1034],
  ],
  [
    [299.2, -1059],
    [300.5, -1057.9],
    [302.5, -1057.4],
    [304.7, -1058],
    [306.2, -1059.6],
    [306.8, -1061.8],
    [306.6, -1064],
    [305.5, -1067.8],
    [304.5, -1070.5],
    [303.2, -1072.5],
    [301, -1073.5],
    [298.5, -1073.5],
    [296, -1072],
    [294.6, -1069.8],
    [294.3, -1067.3],
    [295.1, -1065],
    [296.8, -1061.5],
  ],
  [
    [287, -1081],
    [289, -1079.4],
    [292, -1078.7],
    [295, -1079.6],
    [297.2, -1081.8],
    [297.7, -1084.5],
    [297, -1087],
    [294, -1095],
    [290.8, -1102],
    [289.2, -1104.4],
    [286.8, -1105.9],
    [284, -1105.5],
    [281, -1103.4],
    [278.9, -1101.4],
    [278.7, -1099.5],
    [281, -1093.5],
    [284.5, -1086],
  ],
];

const northGrass: Monument = {
  id: "kentTerraceGrass",
  name: "the grass and the tram shelter between Kent and Cambridge Terraces",
  site: Shore.site([323, -1014]),
  create() {
    const s = new Shore([323, -1014]);

    for (const oval of OVALS.slice(0, 3))
      edge(s, oval, median, { closed: true, tall: 0.14, gap: 2, tone: KERB });
    tramShelter(s);

    // Seats and bins where OpenStreetMap has them, round about these places.
    for (const [from, to] of runs(
      [
        [330.9, -999.15],
        [332.7, -999.95],
      ],
      [
        [325.8, -1004.8],
        [327.6, -1005.55],
      ],
      [
        [329.5, -1001.6],
        [328.8, -1003.3],
      ],
      [
        [313.5, -1030.9],
        [315.3, -1031.7],
      ],
      [
        [318.1, -1031.6],
        [316.5, -1032.5],
      ],
      [
        [306.7, -1054.5],
        [307.6, -1052.9],
      ]
    ))
      bench(s, from, to, median, { tone: 0x5c5c5c });

    for (const p of spots([324.9, -1005.3], [312, -1032.2], [309.4, -1053.2]))
      box(
        s,
        rectangle(p, [0.4, 0.92], [0.55, 0.55]),
        median,
        [-0.1, 1.15],
        0x484848
      );

    return s.build();
  },
};

/** Each bed by Queen Victoria: a D, its straight side to her. */
const ROUND_HER: Plan[][] = [
  [
    [299.3, -1060.3],
    [300.3, -1059.1],
    [302, -1058.3],
    [303.9, -1058.8],
    [305.4, -1060.4],
    [305.9, -1062],
    [305.6, -1062.9],
  ],
  [
    [302.3, -1069.8],
    [301.8, -1070.8],
    [300.5, -1071.8],
    [298.7, -1071.9],
    [297, -1071],
    [296, -1069.3],
    [296.2, -1067.8],
  ],
];

const LAWN_BED: Plan[] = [
  [288.1, -1085.8],
  [294, -1088],
  [290, -1097.7],
  [284, -1095.5],
];

const victoriaGarden: Monument = {
  id: "queenVictoriaGarden",
  name: "the garden round Queen Victoria",
  site: Shore.site([295, -1080]),
  create() {
    const s = new Shore([295, -1080]);

    for (const oval of OVALS.slice(3))
      edge(s, oval, median, { closed: true, tall: 0.14, gap: 2, tone: KERB });

    for (const [i, bed] of ROUND_HER.entries()) {
      planting(s, bed, median, {
        gap: 0.6,
        tall: 0.35,
        tones: [0x3a3a3a, 0x444444],
        leaves: 7,
        seed: 70 + i,
      });
      hedge(s, [...bed, bed[0], bed[1]], median, [0.55, 0.5], 0x525252);
    }

    planting(s, LAWN_BED, median, {
      gap: 1.15,
      tall: 0.45,
      share: 0.6,
      tones: [0x3a3a3a, 0x444444, 0x4e4e4e],
      leaves: 9,
      seed: 75,
    });

    // The rail round her grass, a hand or two inside its kerb.
    const her = OVALS[3];

    const rail = [...her, her[0]].map(([e, n]): Plan => [
      300.6 + (e - 300.6) * 0.97,
      -1065.5 + (n + 1065.5) * 0.98,
    ]);

    s.use(0x383838);
    s.railing(rail, (i) => median(rail[i]), {
      gap: 1.2,
      tall: 0.4,
      rails: [0.38],
      thick: 0.04,
    });

    return s.build();
  },
};

const south = groundOf("terracesSouth");

const SOUTH_BED: Plan[] = [
  [271.5, -1120.6],
  [274, -1119.8],
  [276.8, -1121.2],
  [278.5, -1123.6],
  [278.2, -1126],
  [275.4, -1131],
  [272, -1137.3],
  [269.5, -1139.3],
  [266.9, -1139.3],
  [265.5, -1137],
  [265.8, -1134],
  [268.2, -1128],
];

const SOUTH_OVALS: Plan[][] = [
  [
    [262, -1144.5],
    [264.6, -1143.3],
    [267.6, -1143.8],
    [268.6, -1146],
    [267.4, -1149.4],
    [265, -1153.4],
    [262.6, -1155],
    [259.9, -1154.9],
    [258.6, -1152.8],
    [259.9, -1149],
  ],
  [
    [255.5, -1159],
    [258, -1158.1],
    [260, -1159.1],
    [260.5, -1161.5],
    [259.5, -1165],
    [255.5, -1172.5],
    [253, -1174.8],
    [251, -1174.8],
    [249.9, -1172.5],
    [251.2, -1168],
    [254.2, -1161],
  ],
  [
    [245, -1182.6],
    [247, -1182.1],
    [248.9, -1183],
    [249.5, -1185],
    [248.4, -1188.5],
    [245, -1196],
    [242.9, -1198.8],
    [240.6, -1199.2],
    [239.2, -1197.4],
    [240.2, -1193.5],
    [243.2, -1186],
  ],
  [
    [234.5, -1206.6],
    [237, -1206.1],
    [238.8, -1207.5],
    [239, -1210],
    [236, -1216],
    [234, -1220.5],
    [231.5, -1223.2],
    [229.2, -1223.5],
    [228, -1221.5],
    [229.6, -1216],
    [232.5, -1209],
  ],
  [
    [224.5, -1227],
    [227, -1226.2],
    [229.3, -1228],
    [230.2, -1231],
    [229, -1235],
    [226.4, -1238.3],
    [223.6, -1238.7],
    [221.8, -1236.8],
    [222, -1232],
  ],
  [
    [218.1, -1242.2],
    [220.5, -1241.8],
    [222.6, -1243.1],
    [223, -1245.5],
    [221.4, -1249.5],
    [217.5, -1257.3],
    [214.6, -1259.2],
    [212.1, -1258.2],
    [212.8, -1254.5],
    [216.1, -1246],
  ],
];

/** Kerbs round some of the grass, and the bed at its north end. */
const southern = (
  id: string,
  middle: Plan,
  ovals: Plan[][],
  bed?: Plan[]
): Monument => ({
  id,
  name: "the grass between Kent and Cambridge Terraces",
  site: Shore.site(middle),
  create() {
    const s = new Shore(middle);

    for (const oval of ovals)
      edge(s, oval, south, { closed: true, tall: 0.14, gap: 2, tone: KERB });

    if (bed) {
      edge(s, bed, south, { closed: true, tall: 0.2, gap: 2, tone: KERB });
      planting(s, bed, south, {
        gap: 1,
        tall: 0.5,
        share: 0.7,
        lift: 0.05,
        tones: [0x3a3a3a, 0x444444, 0x4e4e4e],
        leaves: 9,
        seed: 81,
      });
    }

    return s.build();
  },
});

const basin = groundOf("basinSteps");

/** The long wall: where it is, and how high, m. */
const OUTER: [at: Plan, tall: number][] = [
  [[188.6, -1318.7], 1.2],
  [[190.3, -1317.3], 1.3],
  [[191.5, -1315.3], 1.4],
  [[192, -1313], 1.6],
  [[192.1, -1310.6], 1.7],
  [[193, -1308.6], 2],
  [[194.6, -1307], 2.4],
  [[196.1, -1305.4], 2.9],
  [[196.9, -1303.2], 3.2],
  [[196.6, -1301], 3.2],
  [[195.5, -1299.4], 3],
  [[194, -1298.3], 2.7],
];

/** The wall inside it, that the seats are round. */
const INNER: [at: Plan, tall: number][] = [
  [[190.2, -1316.2], 0.5],
  [[190.9, -1313.6], 0.55],
  [[190.7, -1311], 0.55],
  [[191.3, -1308.7], 0.7],
  [[192.7, -1306.9], 0.8],
  [[194, -1305.3], 0.9],
  [[194.6, -1303.4], 0.9],
  [[194.1, -1301.6], 0.9],
  [[192.8, -1300.4], 0.9],
  [[191.5, -1300.1], 0.9],
];

const walls: Monument = {
  id: "kentTerraceWalls",
  name: "the curved walls by the Basin Reserve",
  site: Shore.site([192, -1308]),
  create() {
    const s = new Shore([192, -1308]);

    const along = (line: [Plan, number][], wide: number, tone: number) => {
      const path = line.map(([p]) => p);

      s.use(tone).sweep(path, [
        [-wide / 2, (i) => basin(path[i]), -0.3],
        [-wide / 2, (i) => basin(path[i]) + line[i][1] / 1.15],
        [wide / 2, (i) => basin(path[i]) + line[i][1] / 1.15],
        [wide / 2, (i) => basin(path[i]), -0.3],
      ]);
    };

    along(OUTER, 0.28, 0x7c7c7c);
    along(INNER, 0.3, 0x848484);

    for (const [from, to] of runs(
      [
        [190.9, -1302.2],
        [193.3, -1302.7],
      ],
      [
        [190.4, -1303.9],
        [192.8, -1304.5],
      ]
    ))
      box(
        s,
        rectangle(
          between(from, to, 0.5),
          [to[0] - from[0], to[1] - from[1]],
          [2.3, 0.5]
        ),
        basin,
        [-0.1, 0.45],
        0x8e8e8e
      );

    return s.build();
  },
};

export const kentCambridge: Monument[] = [
  cycleIsland,
  northGrass,
  victoriaGarden,
  southern(
    "kentTerraceSouth",
    [264, -1148],
    SOUTH_OVALS.slice(0, 2),
    SOUTH_BED
  ),
  southern("cambridgeTerraceSouth", [231, -1220], SOUTH_OVALS.slice(2)),
  walls,
];
