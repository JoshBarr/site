import type { Plan } from "../../../../src/components/scene/port/wharfPlan";
import { beside, between, chance, Shore } from "../monuments/shore";
import type { Monument } from "../monuments/types";
import {
  bench,
  CONCRETE,
  gateLeaf,
  ground,
  hedge,
  IRON,
  kerb,
  pier,
  plans,
  scattered,
  shrub,
  streetWall,
  tuft,
} from "./parliamentParts";

// The lawn in front of Parliament, with the paved ground at the foot of the
// forecourt's steps, the walk under the pōhutukawa, the wall and hedge along
// Molesworth Street, and the children's playground.
//
// The playground's timber tower and slide of 2019 (Studio Pacific
// Architecture) were gone after the occupation of 2022. What's here is what the
// council's aerial photo of 2025 shows in their place: a rubber floor with a
// darker patch, beams to balance along, and a curved metal slide. No photo of
// it from the ground turned up, so how high the slide starts, its landing and
// the steps up to it are guesses, and so are the plants. The rest is off
// OpenStreetMap, the aerial and Wikimedia Commons (March 2022). The statue at
// the foot of the steps is left out.

/** The slide, down from where it starts. */
const CHUTE: [east: number, north: number, up: number][] = [
  [-135.6, 840.5, 1.75],
  [-134.6, 840.2, 1.68],
  [-133.7, 839.6, 1.38],
  [-133, 838.7, 1.02],
  [-132.6, 837.7, 0.68],
  [-132.4, 836.7, 0.4],
  [-132.3, 835.8, 0.3],
  [-132.25, 835.1, 0.28],
];

const BEAMS: [Plan, Plan][] = [
  [
    [-133.2, 849.1],
    [-132.7, 847.9],
  ],
  [
    [-134.9, 848.3],
    [-132.5, 847.8],
  ],
  [
    [-134.2, 848],
    [-134.6, 845.7],
  ],
  [
    [-134.6, 845.7],
    [-133.4, 844.6],
  ],
  [
    [-133.4, 844.6],
    [-134.9, 844.1],
  ],
];

/** Where what's planted is, and how far apart. */
const PLANTED: [gap: number, flax: number, ring: Plan[]][] = [
  [
    1.3,
    0.7,
    [
      [-134.2, 829.2],
      [-134.4, 833],
      [-129.4, 833.2],
      [-129.9, 830.6],
    ],
  ],
  [
    1.1,
    0.5,
    [
      [-138.6, 840.6],
      [-137.5, 839.6],
      [-135.9, 837.6],
      [-134.6, 835.6],
      [-132.9, 836.3],
      [-133.4, 838],
      [-134.5, 839.2],
      [-136, 839.7],
    ],
  ],
  [
    2.1,
    0.25,
    [
      [-127.4, 842],
      [-127.2, 848.5],
      [-127.8, 850.6],
      [-126.5, 852.3],
      [-118.9, 838],
      [-117.4, 833.5],
      [-120.5, 831.8],
      [-128, 831.5],
      [-127.2, 838.5],
    ],
  ],
  [
    1.3,
    0.6,
    [
      [-134.2, 854.5],
      [-134.4, 852.2],
      [-136.4, 852.2],
      [-141, 849.4],
      [-141.6, 850.2],
      [-138.4, 853.4],
    ],
  ],
];

const WALL: Plan[] = [
  [-121.9, 854.4],
  [-120.1, 854.8],
  [-118.4, 854.6],
  [-117.3, 854.1],
  [-116.9, 853.6],
  [-107.9, 833.8],
];

function playground() {
  const s = new Shore([-131, 845]);
  const any = chance(83);

  for (const [p, q] of BEAMS) {
    const [a, b] = [ground(p), ground(q)];
    s.use(0x6e6e6e).beam(s.at(p, a, 0.42), s.at(q, b, 0.42), 0.2, 0.16);
    s.use(0x505050);

    for (const t of [0.1, 0.9]) {
      const m = between(p, q, t);
      s.beam(s.at(m, a, -0.1), s.at(m, a, 0.36), 0.14);
    }
  }

  const line = CHUTE.map(([e, n]): Plan => [e, n]);
  const h = (i: number) => ground(line[i]);
  const up = (k: number) => (i: number) => h(i) + (CHUTE[i][2] + k) / 1.15;
  s.use(0xa4a4a4).sweep(line, [
    [-0.36, up(0.24)],
    [-0.3, up(0.24)],
    [-0.24, up(0)],
    [0.24, up(0)],
    [0.3, up(0.24)],
    [0.36, up(0.24)],
    [0.28, up(-0.07)],
    [-0.28, up(-0.07)],
  ]);
  s.use(IRON);

  for (const [e, n, tall] of CHUTE.slice(1, 6))
    s.beam(
      s.at([e, n], ground([e, n]), -0.2),
      s.at([e, n], ground([e, n]), tall - 0.06),
      0.09
    );

  // Where it starts, and the way up there.
  const foot = ground([-136.3, 840.8]);

  const stage: Plan[] = [
    [-137, 841.3],
    [-135.7, 841],
    [-135.55, 840],
    [-136.8, 840.2],
  ];

  const top = foot + 1.7 / 1.15;
  s.deck(stage, top, { foot: top - 0.1, side: 0x5a5a5a }, 0x6e6e6e);
  s.use(0x5a5a5a);

  for (const p of stage) s.beam(s.at(p, foot, -0.2), s.at(p, foot, 2.6), 0.1);

  for (const rail of [2.1, 2.55]) {
    s.beam(s.at(stage[0], foot, rail), s.at(stage[3], foot, rail), 0.05);
    s.beam(s.at(stage[3], foot, rail), s.at(stage[2], foot, rail), 0.05);
  }

  s.steps(
    [
      [-137.6, 843.2],
      [-136.3, 842.9],
    ],
    [stage[0], stage[1]],
    [foot, top],
    7,
    { foot: foot - 0.1 },
    0x6a6a6a
  );

  // Seats: one on its own pad, the others with their backs to the street.
  bench(s, [-137.1, 850.2], [0.5, -0.86], {
    h: ground([-137.1, 850.2]) + 0.05,
  });

  for (const p of plans(
    [-128.4, 847.4],
    [-128.3, 845.4],
    [-128.4, 838.8],
    [-128.4, 836.9]
  ))
    bench(s, p, [-1, 0.05]);

  for (const [gap, flax, ring] of PLANTED)
    for (const p of scattered(ring, gap, any)) {
      if (any() < flax) tuft(s, p, 1 + 0.5 * any(), any, 0x6c6c6c);
      else shrub(s, p, 0.7 + 0.5 * any(), any);
    }

  kerb(
    s,
    [
      [-126.9, 853.4],
      [-124.4, 850],
      [-119.7, 840.6],
      [-117, 835.5],
      [-116.7, 833.4],
    ],
    0.16,
    0.12,
    CONCRETE
  );
  streetWall(s, WALL);
  hedge(s, beside(WALL.slice(1), 0.85), 0.9, 1.35, 89);

  // The gate across from the steps, which stands open.
  const way: Plan = [-0.4, 0.92];
  pier(s, [-122.1, 855.2], way, { wide: 0.6, tall: 1.7, globe: true });
  pier(s, [-123, 857.4], way, { wide: 0.6, tall: 1.7, globe: true });
  gateLeaf(s, [-122.5, 855.2], [-124.3, 854.6], 1.3, 0.9);

  return s.build();
}

const STREET: Plan[] = [
  [-123.2, 857.9],
  [-121.9, 858.5],
  [-121, 859.1],
  [-120.6, 860.5],
  [-121.3, 862.4],
  [-126.1, 873.2],
  [-127, 876],
  [-127.7, 879.1],
  [-128, 883],
  [-128.2, 888],
  [-127.8, 898.1],
  [-127.1, 910],
  [-127, 913.9],
  [-127.3, 917.5],
  [-128, 918.8],
  [-129.2, 920.2],
  [-131.2, 921.5],
  [-132.1, 921.9],
];

/** Where the lawn stops: a kerb there holds it up from the paving. */
const EDGE: Plan[] = [
  [-165.4, 875.2],
  [-162, 875],
  [-160.6, 874.8],
  [-159.6, 874.3],
  [-158.9, 873.6],
  [-152.5, 860.2],
  [-152, 859.5],
  [-128.8, 858.4],
  [-128.4, 859.6],
  [-130.8, 865.2],
  [-134.5, 874.9],
  [-136, 880.1],
  [-136.9, 884.9],
  [-138, 896.9],
  [-138.6, 906.2],
  [-138.8, 919.1],
  [-139.4, 921.1],
  [-140.6, 921.7],
  [-143.3, 921.2],
  [-152.1, 917.7],
  [-159.1, 914],
  [-161.5, 912.4],
  [-163.1, 910.6],
  [-163.9, 908.7],
  [-164.5, 903],
];

const BED_EDGE: Plan[] = [
  [-124.6, 858.6],
  [-128, 866.1],
  [-129.9, 870.1],
  [-131.1, 873.7],
  [-132, 877.6],
  [-132.7, 881.9],
  [-133.7, 890.9],
  [-134.2, 895.6],
  [-135.4, 920.2],
  [-135.1, 922.1],
];

function lawn() {
  const s = new Shore([-138, 890]);
  streetWall(s, STREET);
  hedge(s, beside(STREET.slice(1), -0.85), 0.9, 1.35, 97);
  kerb(s, EDGE, 0.16, 0.14, 0x747474, 4);
  kerb(s, BED_EDGE, 0.16, 0.14, 0x747474, 4);

  for (const p of plans([-128.3, 866.6], [-133.1, 889.2], [-134.1, 907]))
    bench(s, p, [-1, 0.1]);

  return s.build();
}

const SOUTH_EDGE: Plan[] = [
  [-133.6, 855.1],
  [-151.3, 855.8],
  [-152.4, 855.2],
  [-159.9, 843.2],
  [-161.3, 841.9],
  [-163.2, 841.7],
  [-167, 841.8],
];

const DRIVE_EDGE: Plan[] = [
  [-164.9, 815.8],
  [-161.7, 815.5],
  [-159.6, 814.9],
  [-157.5, 813.7],
  [-154.5, 810.2],
  [-152.4, 808.5],
  [-150.4, 807.6],
  [-148, 807.3],
  [-143.5, 818],
  [-142.2, 820.6],
  [-140.4, 823.2],
  [-138.3, 825.5],
  [-135.9, 827.3],
  [-133.9, 828.5],
  [-130.1, 830.1],
  [-125.9, 830.7],
  [-120.5, 831],
  [-117.5, 831.9],
];

const LOOP: Plan[] = [
  [-169.9, 807.5],
  [-170.2, 801.9],
  [-169.4, 798.4],
  [-167.6, 795.9],
  [-164.7, 793.5],
  [-162.8, 792.7],
  [-160.9, 792.4],
  [-159, 792.5],
  [-157.3, 793],
  [-154.9, 794.5],
  [-152.9, 796.4],
  [-150.9, 800.2],
  [-148.8, 805.3],
  [-151.8, 805.9],
  [-154.4, 807.3],
  [-156.4, 809.2],
  [-157.9, 811.3],
  [-159.7, 812.6],
  [-161.7, 813.4],
  [-165, 813.3],
];

/** The kerbs of the lawns along the drive out. */
function edges() {
  const s = new Shore([-145, 826]);

  for (const path of [SOUTH_EDGE, DRIVE_EDGE, LOOP])
    kerb(s, path, 0.16, 0.14, 0x7c7c7c, 4);
  bench(s, [-134.8, 804.6], [-0.3, 0.95]);

  return s.build();
}

export const parliamentLawn: Monument[] = [
  {
    id: "parliamentLawnWall",
    name: "Parliament's lawn",
    site: Shore.site([-138, 890]),
    create: lawn,
  },
  {
    id: "parliamentPlayground",
    name: "Parliament's playground",
    site: Shore.site([-131, 845]),
    clear: 14,
    create: playground,
  },
  {
    id: "parliamentLawnEdges",
    name: "Parliament's lawns by the drive",
    site: Shore.site([-145, 826]),
    create: edges,
  },
];
