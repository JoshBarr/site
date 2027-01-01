import type { Plan } from "../../../../src/components/scene/port/wharfPlan";
import { beside, between, chance, clip, Shore } from "../monuments/shore";
import type { Monument } from "../monuments/types";
import {
  apron,
  bench,
  bins,
  bollard,
  close,
  CONCRETE,
  EARTH,
  flagpole,
  gateLeaf,
  gatePier,
  ground,
  hedge,
  kerb,
  lamp,
  palings,
  pier,
  plans,
  scattered,
  shrub,
  STONE,
  streetWall,
} from "./parliamentParts";

// The paved forecourt in front of Parliament House and the Beehive, the wall
// and steps down from it to the lawn, and the drives in from Molesworth Street
// and out to Lambton Quay, with their gates.
//
// Where everything is, is OpenStreetMap's (every flagpole, lamp and bollard)
// and the council's aerial photo of 2025, and the levels are the lidar's. The
// shapes are off street photos of April 2025 on Panoramax, and Wikimedia
// Commons: the forecourt in 2020 and 2022, and the gates from Lambton Quay in
// March 2022. Guessed: how far apart the street wall's piers are, since trees
// hide it from above, the gates' scrollwork, which is simpler than it is, and
// the back of the Cook bicentenary stone. The two carved pou at the foot of
// the House's steps and the statues are left out.

/** The forecourt's level along its wall. */
const TOP = 11.45;
const LAWN = 10.37;
const COPING = 11.95;

const FLAGPOLES: Plan[] = [
  [-171.2, 809.6],
  [-170.9, 812.2],
  [-170.6, 818.5],
  [-170.4, 821.3],
  [-170.1, 827.3],
  [-169.9, 830.4],
  [-169.6, 836.5],
  [-169.5, 839.3],
  [-169.4, 842.3],
  [-169.6, 848.3],
  [-169.4, 853.7],
  [-169.3, 856.2],
  [-169.2, 858.8],
  [-169.1, 861.6],
  [-169, 863.9],
  [-168.8, 869.5],
  [-168.6, 872.8],
  [-167.6, 875.3],
  [-167.4, 878.3],
  [-167.2, 881.2],
  [-166.9, 887.3],
  [-166.7, 890.1],
  [-166.9, 893.1],
  [-166.3, 896.1],
  [-166.1, 899.3],
];

const FLAG_LAMPS: Plan[] = [
  [-170.7, 815.4],
  [-170.3, 824],
  [-169.9, 833.1],
  [-169.6, 851],
  [-168.9, 866.5],
  [-167.4, 884.4],
];

const ALONG: Plan = [0.05, 1];

function terrace() {
  const s = new Shore([-169.5, 856]);
  const { b } = s;

  // The drawn ground falls away before the wall, on a grid too coarse for it.
  const west: Plan[] = [
    [-174.2, 807.7],
    [-174, 812],
    [-174, 818],
    [-174, 826],
    [-174, 834],
    [-174, 842],
    [-174, 845.5],
    [-174, 852],
    [-174, 860],
    [-173.6, 868],
    [-172.6, 872.5],
    [-172, 880],
    [-171.5, 888],
    [-171, 896],
    [-170.5, 903],
  ];

  const edge: Plan[] = [
    [-170, 807.7],
    [-169.9, 812],
    [-169, 818],
    [-168.7, 826],
    [-168.4, 834],
    [-168.1, 842],
    [-169.7, 845.5],
    [-169.35, 852],
    [-168.95, 860],
    [-168.6, 868],
    [-168.4, 872.5],
    [-165.9, 880],
    [-165.7, 888],
    [-165.4, 896],
    [-165.2, 903],
  ];

  const top = ([e, n]: Plan) =>
    e < -170.3 ? ground([e, n]) : Math.max(TOP, ground([e, n]));

  apron(s, west, edge, top, 0x606060);
  s.steps(
    [
      [-165.3, 872.4],
      [-166.7, 845.6],
    ],
    [
      [-168.4, 872.4],
      [-169.7, 845.6],
    ],
    [LAWN, TOP + 0.05],
    7,
    { foot: LAWN - 0.3, nose: 0x747474 },
    0x5e5e5e
  );

  // And four down to the path round the lawn.
  s.steps(
    [
      [-168.7, 817.7],
      [-168.9, 812.1],
    ],
    [
      [-169.85, 817.7],
      [-170.05, 812.1],
    ],
    [10.95, TOP + 0.05],
    4,
    { foot: 10.6, nose: 0x747474 },
    0x626262
  );

  const wall = (path: Plan[]) => {
    const line = close(path, 6);
    const foot = (i: number) => Math.min(ground(line[i]), TOP) - 0.3;
    s.use(STONE).bar(line, [-0.3, 0.3], [foot, COPING]);
    s.use(0xa8a8a8).bar(line, [-0.33, 0.33], [COPING, COPING], [-0.1, 0.02]);
  };

  wall([
    [-165.2, 902.6],
    [-165.9, 872.9],
  ]);
  wall([
    [-165.6, 872.7],
    [-168.4, 872.6],
  ]);
  wall([
    [-167.4, 845.3],
    [-170, 845.5],
  ]);
  wall([
    [-167.7, 845],
    [-168.6, 818.1],
  ]);
  wall([
    [-168.3, 818],
    [-170, 817.9],
  ]);

  for (const p of FLAGPOLES) flagpole(s, p, 6.5, TOP);

  for (const p of FLAG_LAMPS) lamp(s, p, ALONG, { h: TOP });

  for (const [e, n] of plans(
    [-164.3, 886.4],
    [-164.6, 881.3],
    [-167.1, 835.2],
    [-167.4, 829.5]
  ))
    bench(s, [e, n], [1, -0.04], { h: ground([e, n]) + 0.05 });
  bins(s, [-164.5, 884], [1, 0]);
  bins(s, [-167.25, 832.5], [1, 0]);

  // The stone for the two hundred years since Cook: a floor of its own, a low
  // wall behind it and an upright slab with a bronze roundel.
  const floor = 11.3;
  s.deck(
    [
      [-165.5, 807.9],
      [-165.4, 811.9],
      [-169.8, 812.05],
      [-170, 807.9],
    ],
    floor,
    { foot: 10.5, side: 0x8a8a8a },
    0xa0a0a0
  );
  s.use(0x9a9a9a).bar(
    [
      [-170, 807.9],
      [-165.5, 807.7],
    ],
    [-0.25, 0.25],
    [10.5, floor],
    [0, 0.9]
  );
  s.use(0x929292).bar(
    [
      [-165.8, 808.1],
      [-165.7, 810],
    ],
    [-0.3, 0.3],
    [10.5, floor],
    [0, 1.25]
  );
  s.use(0xa4a4a4).bar(
    [
      [-168.3, 809],
      [-166.9, 808.95],
    ],
    [-0.3, 0.3],
    [floor, floor],
    [0, 2.1]
  );
  b.sides = 14;
  s.use(0x484848);
  b.cylinder(
    s.at([-167.6, 809.2], floor, 1.3),
    s.at([-167.6, 809.36], floor, 1.3),
    0.5
  );
  b.sides = 8;

  return s.build();
}

const PLANTERS: [Plan, Plan, Plan, Plan][] = [
  [
    [-187.1, 913],
    [-187.4, 905.6],
    [-184.9, 905.5],
    [-184.6, 912.9],
  ],
  [
    [-187.6, 903.3],
    [-187.9, 897.2],
    [-185.4, 897.1],
    [-185.1, 903.2],
  ],
  [
    [-188, 894.6],
    [-188.3, 888.4],
    [-185.8, 888.3],
    [-185.5, 894.5],
  ],
  [
    [-188.6, 885.9],
    [-188.9, 879.7],
    [-186.4, 879.6],
    [-186.1, 885.8],
  ],
];

/** Square granite ones, by the House's steps and round the Beehive. */
const POSTS: Plan[] = [
  [-184.3, 849],
  [-184.4, 847.7],
  [-184.5, 846.4],
  [-184.6, 845.1],
  [-178.3, 844.2],
  [-178.2, 842.1],
  [-178.3, 838.3],
  [-179.3, 836.3],
  [-179.4, 833.3],
  [-179.5, 830.9],
  [-179.6, 828.4],
  [-179.7, 825.6],
  [-181.4, 825.2],
];

function planters() {
  const s = new Shore([-182, 866]);
  const any = chance(41);

  for (const ring of PLANTERS) {
    const h = Math.max(...ring.map(ground));
    s.deck(ring, h, { foot: h - 0.4, side: CONCRETE, up: 0.5 }, 0x9a9a9a);
    const middle = between(ring[0], ring[2], 0.5);
    const soil = ring.map((p) => between(p, middle, 0.13));
    s.deck(soil, h, { up: 0.52 }, EARTH);

    for (const [e, n] of scattered(soil, 0.9, any))
      shrub(s, [e, n], 0.55 + 0.3 * any(), any, 0x484848, h + 0.45);
  }

  for (const p of POSTS) {
    const h = ground(p);
    s.use(0x808080).post(p, h - 0.15, 1, 0.3, ALONG);
    s.use(0x8c8c8c).post(p, h + 0.85 / 1.15, 0.06, 0.24, ALONG);
  }

  for (const p of plans([-165.9, 905.2], [-165.9, 907.9]))
    flagpole(s, p, 6.5, TOP);
  lamp(s, [-166, 902.4], ALONG, { h: TOP });

  return s.build();
}

/** The Library's steps, and the corners of the walls beside them. */
const STEPS: [[Plan, Plan], [Plan, Plan]] = [
  [
    [-168.9, 925.3],
    [-170, 923.7],
  ],
  [
    [-175.9, 931.5],
    [-177, 930.3],
  ],
];

const RAMP_NORTH: Plan[] = [
  [-168, 925.9],
  [-164, 928],
  [-157.6, 931.5],
  [-152.6, 933.7],
  [-148.8, 934.8],
  [-144.5, 936],
  [-140.1, 937],
];

const ISLAND: Plan[] = [
  [-168.3, 925.4],
  [-166.5, 923.4],
  [-165, 922.2],
  [-164, 921.8],
  [-162.9, 921.9],
  [-156.6, 924.8],
  [-151, 927.3],
  [-147, 929],
];

/** What the walls round the car park's ramp come up to. */
const rampTop = ([e]: Plan) =>
  e < -152.6
    ? 12.6 - ((e + 168) / 15.4) * 0.6
    : 12 - ((e + 152.6) / 12.5) * 0.3;

const TERRACE_WALLS: Plan[][] = [
  [
    [-177.4, 930],
    [-179.7, 928.6],
    [-182.5, 928],
    [-190.6, 928.5],
  ],
  [
    [-175.5, 931.9],
    [-174.5, 933.9],
    [-174.1, 935.4],
  ],
  [
    [-173.8, 937.8],
    [-172.4, 953.8],
  ],
];

function gates() {
  const s = new Shore([-152, 930]);
  const any = chance(57);

  // The ground that's drawn sags into the ramp and has to be made up again.
  const south = ISLAND.slice(1);
  apron(
    s,
    [
      [-171.5, 920.6],
      [-170.5, 918.5],
      [-167, 917.5],
      [-162, 918],
      [-155, 919.6],
      [-149.5, 922],
      [-145.5, 926],
    ],
    south,
    (p) => Math.max(ground(p), 11.62 - Math.max(p[0] + 168, 0) * 0.011),
    0x5c5c5c
  );

  s.deck(
    [
      [-168.3, 925.6],
      [-170.4, 923.4],
      [-171.5, 920.6],
      [-166.5, 923.4],
    ],
    11.66,
    { up: 0.065 }
  );

  // Both walls, and the bed behind the north one.
  const low = (path: Plan[]) => (i: number) => ground(path[i]) - 0.9;
  const north = close(RAMP_NORTH, 4);
  s.use(0x7c7c7c).bar(
    north,
    [-0.18, 0.18],
    [low(north), (i) => rampTop(north[i])]
  );
  const bank = north.map(([e, n]): Plan => [e - 1.6, n + 4.6]);
  apron(
    s,
    north.map(([e, n]): Plan => [e - 0.05, n + 0.12]),
    bank,
    (p) => Math.max(ground(p), rampTop(p) - 0.35),
    0x474747
  );
  palings(s, north.slice(0, -4), {
    from: 0,
    tall: 1,
    gap: 0.5,
    h: (p) => rampTop(p),
  });

  const island = close(ISLAND, 3);
  s.use(0x7c7c7c).bar(island, [-0.45, 0.45], [low(island), 11.9]);
  s.use(0x565656).sweep(island, [
    [-0.42, 11.88],
    [-0.38, 11.9, 0.62],
    [0.38, 11.9, 0.62],
    [0.42, 11.88],
  ]);

  // The way in under the forecourt.
  const mouth: [Plan, Plan] = [
    [-168.05, 925.7],
    [-164.1, 922.4],
  ];

  s.use(0x707070).bar(mouth, [-0.25, 0.25], [8.6, 12.5]);
  s.use(0x2a2a2a).bar(
    [between(...mouth, 0.1), between(...mouth, 0.9)],
    [-0.28, 0],
    [8.7, 9],
    [0, 2.6]
  );

  // Up to the Library.
  const [bottom, top] = STEPS;
  s.steps(
    bottom,
    top,
    [11.7, 15.72],
    24,
    { foot: 11, nose: 0x8a8a8a },
    0x707070
  );

  for (const [a, b, c, d] of [
    [-168.5, 925.7, -175.5, 931.9],
    [-170.4, 923.3, -177.4, 929.9],
  ]) {
    const line = close(
      [
        [a, b],
        [c, d],
      ],
      1.2
    );

    const h = (i: number) => 11.8 + (15.8 - 11.8) * (i / (line.length - 1));
    s.use(0x6c6c6c).bar(line, [-0.22, 0.22], [(i) => h(i) - 1.6, h], [0, 0.75]);
    s.use(0x868686).bar(line, [-0.27, 0.27], [h, h], [0.75, 0.87]);
  }

  for (const [e, n, h] of [
    [-168.5, 925.7, 11.7],
    [-170.4, 923.3, 11.7],
    [-175.5, 931.9, 15.7],
    [-177.4, 929.9, 15.7],
  ])
    pier(s, [e, n], [0.74, 0.67], { wide: 0.5, tall: 1.5, h });

  // Its terrace has pale walls round it.
  for (const path of TERRACE_WALLS) {
    const line = close(path, 3);
    const h = (i: number) => ground(line[i]);
    s.use(0x8e8e8e).bar(line, [-0.2, 0.2], [h, h], [-0.4, 0.85]);
    s.use(0xa2a2a2).bar(line, [-0.26, 0.26], [h, h], [0.85, 0.98]);
  }

  for (const [e, n] of plans([-174.1, 935.5], [-173.8, 937.6], [-172.4, 953.9]))
    pier(s, [e, n], [0.08, 1], { wide: 0.5, tall: 1.45, globe: true });

  hedge(
    s,
    [
      [-173.6, 935.3],
      [-172, 935.3],
      [-150, 939.9],
    ],
    0.5,
    0.55,
    7,
    0x5a5a5a
  );

  // The bed on the bank: new planting, still small in the photo.
  const bed = clip(
    [
      [-150.5, 939],
      [-171.5, 934.6],
      [-173.6, 932.4],
      [-168.6, 927],
      [-157.8, 932.4],
      [-150, 935.3],
    ],
    () => 1
  );

  for (const p of scattered(bed, 1.5, any))
    shrub(s, p, 0.5 + 0.4 * any(), any, 0x484848);

  for (const [e, n] of plans([-172.3, 948.6], [-172.8, 942.4]))
    bench(s, [e, n], [1, -0.08]);
  bins(s, [-173, 939.7], [1, -0.08]);
  bins(s, [-172, 951.4], [1, -0.08]);

  for (const p of plans(
    [-154.6, 914.8],
    [-140.3, 920.4],
    [-140.1, 938.4],
    [-139.9, 941.3],
    [-141.1, 951.1],
    [-169, 953.2]
  ))
    lamp(s, p, ALONG, { globes: 1, tall: 4.2 });

  // King George V's gates, which are off: posts that go down stand there now.
  for (const p of plans([-132.1, 931.5], [-132.3, 925.1]))
    gatePier(s, p, [-0.03, 1]);
  pier(s, [-132.5, 922.4], [-0.03, 1], { wide: 0.8, tall: 2.3 });
  gateLeaf(s, [-132.36, 924.5], [-132.48, 922.85], 2, 0.9);

  for (const n of [927, 928.3, 929.7])
    bollard(s, [-132.1, n], { tone: 0x5a5a5a });

  for (const p of plans([-132.9, 941.1], [-133.1, 953.8])) bench(s, p, [-1, 0]);

  return s.build();
}

const WALL_NORTH: Plan[] = [
  [-178.6, 968.7],
  [-134.4, 966.8],
  [-132, 966.3],
  [-129.3, 964.8],
  [-128, 963.5],
  [-126.8, 961.9],
  [-126.1, 960],
  [-125.9, 957],
  [-127.1, 935.9],
  [-127.3, 934.7],
  [-127.9, 933.8],
  [-128.9, 933],
  [-130.4, 932.4],
  [-131.6, 932.3],
];

function hillStreet() {
  const s = new Shore([-146, 952]);
  streetWall(s, WALL_NORTH);
  hedge(s, beside(WALL_NORTH, 0.85), 0.9, 1.35, 71);

  return s.build();
}

const WALL_SOUTH: Plan[] = [
  [-118.2, 757.1],
  [-117.2, 757.4],
  [-116.4, 758.5],
  [-115, 763.5],
  [-113, 770],
  [-110.2, 778],
  [-104.7, 791.2],
  [-100.7, 800.3],
  [-99.8, 803.3],
  [-98.9, 808.5],
  [-98.8, 810.2],
  [-99.4, 814.3],
  [-101.3, 819.5],
  [-104.9, 827.1],
  [-107.8, 833.5],
];

/** Down the east side of the way out. */
const WAY_OUT: Plan[] = [
  [-118.4, 760],
  [-116.3, 768.5],
  [-113.2, 778.5],
  [-105, 798],
  [-102, 805.8],
  [-101, 810],
  [-102.2, 814.7],
  [-105.2, 821.4],
  [-109.5, 828],
];

function wayOut() {
  const s = new Shore([-119, 792]);
  streetWall(s, WALL_SOUTH);
  kerb(s, WAY_OUT, 0.16, 0.12, 0x848484);

  hedge(s, beside(WALL_SOUTH, -0.85), 0.9, 1.35, 73);

  // The south gates, shut but for the drive's own hours.
  const way: Plan = [0.97, 0.24];
  gatePier(s, [-126.2, 758.9], way);
  gatePier(s, [-121.2, 757.8], way);
  pier(s, [-129.2, 759.6], way, { wide: 0.8, tall: 2.3 });
  pier(s, [-118.6, 757.1], way, { wide: 0.8, tall: 2.3 });
  gateLeaf(s, [-125.6, 758.75], [-123.72, 758.35], 2.5);
  gateLeaf(s, [-123.68, 758.35], [-121.8, 757.95], 2.5);
  gateLeaf(s, [-128.8, 759.5], [-126.8, 759.05], 2, 0.9);
  gateLeaf(s, [-120.6, 757.65], [-119, 757.2], 2, 0.9);

  // Posts across the drive where it's checked, and along its lawn.
  for (let i = 0; i < 6; i++)
    bollard(s, between([-118.2, 788.1], [-110.8, 785.1], i / 5), {
      tone: 0x5a5a5a,
    });

  for (let i = 0; i < 13; i++)
    bollard(s, between([-126, 769], [-117.6, 788.2], i / 12), {
      tone: 0x4c4c4c,
    });

  for (const [e, n] of plans(
    [-123.8, 822.3],
    [-138.4, 808.4],
    [-110.2, 808.2],
    [-117.2, 789.7],
    [-124.4, 773.6],
    [-113.8, 767.4]
  ))
    lamp(s, [e, n], ALONG, { globes: 1, tall: 4.2 });
  bench(s, [-130.9, 777.2], [0.95, -0.3]);

  return s.build();
}

export const parliamentForecourt: Monument[] = [
  {
    id: "parliamentTerrace",
    name: "Parliament's forecourt",
    site: Shore.site([-169.5, 856]),
    create: terrace,
  },
  {
    id: "parliamentPlanters",
    name: "Parliament's forecourt planters",
    site: Shore.site([-182, 866]),
    create: planters,
  },
  {
    id: "parliamentGates",
    name: "King George V Gates",
    site: Shore.site([-152, 930]),
    create: gates,
  },
  {
    id: "parliamentHillStreet",
    name: "Parliament grounds' wall on Hill Street",
    site: Shore.site([-146, 952]),
    create: hillStreet,
  },
  {
    id: "parliamentWayOut",
    name: "Parliament grounds' south gates",
    site: Shore.site([-119, 792]),
    create: wayOut,
  },
];
