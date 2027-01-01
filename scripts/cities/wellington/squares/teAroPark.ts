import type { Vec } from "../../../../src/components/scene/models/builder";
import type { Plan } from "../../../../src/components/scene/port/wharfPlan";
import { beside, between, chance, Shore } from "../monuments/shore";
import type { Monument } from "../monuments/types";
import {
  bin,
  cabbageTree,
  drawn,
  inset,
  kerb,
  laid,
  planter,
  triangleTiles,
  tuft,
} from "./cubaParts";
import GROUND from "./cubaGround.json";

// Te Aro Park, which Shona Rapira Davies laid out and tiled as a waka in 1992:
// the prow that stands up at its east end, pools and lawns down its length, and
// triangles all through it. The tiles are hers, so here they're plain greys in
// the same triangles, without what's painted on them.
//
// Where it all is was traced off the council's aerial photo of 2025, and the
// prow's 5.7 m is its lidar's. How the seats and walls are made is from photos
// on Wikimedia Commons (Te Aro Park 01 to 13, and the prow's). The pools' levels
// are guessed from those: the drawn ground is smoother than the real one.
//
// The old toilets at the west end came down in 2022, so the council's two blocks
// for them are left out. The two kiosks there now are from the aerial and its
// lidar: how their sides are made is guessed.

const ground = drawn(GROUND.teAroPark);

const CREAM = 0x9a9a9a;
const TILE = 0x444444;
const GRANITE = 0x757575;
const WATER = 0x1e1e1e;

/** A seat: three places, on black tiles under a slab of granite. */
function seat(s: Shore, ring: Plan[], up = 0.1) {
  const h = Math.max(...ring.map(ground));
  const foot = Math.min(...ring.map(ground)) - 0.1;
  const [edge, body, panel] = [0.12, 0.3, 0.5].map((by) => inset(ring, by));
  s.use(0x303030);
  s.b.loft([
    body.map((p) => s.at(p, foot)),
    body.map((p) => s.at(p, h, up + 0.16)),
  ]);
  // The painted band leans out to the slab.
  s.use(0x6e6e6e);
  s.b.loft(
    [
      body.map((p) => s.at(p, h, up + 0.16)),
      edge.map((p) => s.at(p, h, up + 0.4)),
    ],
    { caps: false }
  );
  s.use(GRANITE);
  s.b.loft([
    ring.map((p) => s.at(p, h, up + 0.39)),
    ring.map((p) => s.at(p, h, up + 0.47)),
  ]);
  s.deck(panel, h, { up: up + 0.478 }, 0x8c8c8c);
  triangleTiles(s, panel, () => h, {
    size: 0.3,
    turn: 0.3,
    tones: [0x5a5a5a, 0x707070],
    up: up + 0.484,
    seed: 7,
  });
}

/** Paving in light and dark triangles, in a border of plain tiles. */
function rug(
  s: Shore,
  ring: Plan[],
  { turn, plain }: { turn: number; plain?: Plan[] }
) {
  s.use(0x868686);
  laid(s, ring, ground, { up: 0.1, foot: -0.4 });
  triangleTiles(s, inset(ring, 0.18), ground, {
    size: 0.36,
    turn,
    tones: [0x4a4a4a, 0x545454, 0x5e5e5e],
    up: 0.135,
    seed: 11,
    except: plain,
  });

  if (!plain) return;
  s.use(0x929292);
  laid(s, plain, ground, { up: 0.145 });
}

/** A fountain: a low triangle with a pale edge, and its jet. */
function fountain(s: Shore, [e, n]: Plan, water: number) {
  const ring = (k: number): Plan[] => [
    [e, n + 0.78 * k],
    [e + 0.68 * k, n - 0.42 * k],
    [e - 0.68 * k, n - 0.42 * k],
  ];

  s.deck(
    ring(1),
    water,
    { foot: water - 0.2, side: 0x3a3a3a, up: 0.12 },
    0xa8a8a8
  );
  s.deck(ring(0.62), water, { up: 0.126 }, 0x4a4a4a);

  const jet = (r: number, up: number): Vec[] =>
    [0, 1, 2, 3, 4].map((i) =>
      s.at(
        [e + Math.cos(i * 1.2566) * r, n + Math.sin(i * 1.2566) * r],
        water,
        up
      )
    );

  s.use(0xd0d0d0);
  s.b.loft([jet(0.2, 0.12), jet(0.1, 0.3), jet(0.13, 0.42), jet(0.04, 0.52)]);
}

const POOL: Record<"top" | "right" | "bottom" | "left", Plan> = {
  top: [-142.8, -686.3],
  right: [-136.4, -693.8],
  bottom: [-139.7, -701.3],
  left: [-146.1, -693.6],
};

/** The way over between the pools, from the south end. */
const WAY = [
  [-139.7, -701.4],
  [-136.3, -701.4],
  [-133.4, -694.8],
  [-131.4, -690.3],
  [-134.8, -690.3],
  [-136.4, -693.8],
] satisfies Plan[];

const WAY_LEVEL = ([, n]: Plan) =>
  n < -694.5 ? 4.93 : 4.93 - ((n + 694.5) / 4.2) * 0.72;

const CASCADE: Plan[] = [
  [-132.7, -694.3],
  [-128, -700.5],
  [-135.7, -700.6],
];

const LOWER: Plan[] = [
  [-135.7, -700.7],
  [-128.6, -700.7],
  [-126, -704.5],
  [-132.8, -704.8],
];

/** Round the council's blocks for the old toilets. */
const TOILETS: Plan[] = [
  [-174.5, -677.5],
  [-159, -677.5],
  [-159, -692.5],
  [-176, -692.5],
  [-176.5, -688],
];

const WEST: Plan = [-146, -695];

const west: Monument = {
  id: "teAroParkPools",
  name: "Te Aro Park's pools",
  site: Shore.site(WEST),
  clear: 3,
  create() {
    const s = new Shore(WEST);
    const { top, right, bottom, left } = POOL;

    // The paving west of them, either side of a plain triangle.
    rug(
      s,
      [
        [-165, -694.4],
        [-154.9, -694],
        [-153.3, -701.6],
        [-165, -696.7],
      ],
      {
        turn: 0.02,
        plain: [
          [-163, -695.5],
          [-155, -695.4],
          [-154.6, -699.8],
          [-158.8, -698.9],
        ],
      }
    );
    rug(
      s,
      [
        [-154.9, -694],
        [-153.5, -696],
        [-150.4, -699.8],
        [-148.6, -702],
        [-153.3, -701.6],
      ],
      { turn: 0.66 }
    );

    for (const ring of [
      [
        [-147.6, -693.9],
        [-146.3, -693.9],
        [-145.8, -696],
        [-146.9, -698.4],
        [-149.4, -697.4],
        [-148.6, -696],
      ],
      [
        [-149.4, -697.4],
        [-146.9, -698.4],
        [-147.4, -699.8],
        [-148.8, -702.1],
        [-150.4, -699.8],
      ],
      [
        [-146.3, -693.9],
        [-140.2, -701.9],
        [-141.2, -702],
        [-145.8, -696],
      ],
    ] satisfies Plan[][])
      rug(s, ring, { turn: 0.66 });

    // The big pool's in two, and the water drops from one to the other.
    const [upper, lower] = [4.98, 4.94];
    const weir: [Plan, Plan] = [left, between(right, bottom, 0.02)];
    s.deck([top, weir[1], weir[0]], upper, { foot: 4.2 }, WATER);
    s.deck([weir[0], weir[1], bottom], lower, { foot: 4.2 }, WATER);
    s.use(0x4a4a4a).bar(weir, [-0.12, 0.12], [4.5, upper], [0, 0.03]);
    s.use(0xb4b4b4).bar(
      beside(weir, 0.14),
      [-0.03, 0.03],
      [lower, upper],
      [0, 0.02]
    );

    const rim = (path: Plan[], tone: number, wide = 0.3) =>
      s.use(tone).bar(path, [-wide / 2, wide / 2], [3.9, 5.02], [0, 0.1]);

    rim([top, left], CREAM);
    rim([left, bottom], CREAM, 0.42);
    rim([top, right], TILE);
    rim([right, bottom], GRANITE);

    for (const p of [
      [-141.9, -692.7],
      [-142.7, -694.8],
      [-140.2, -694.8],
    ] satisfies Plan[])
      fountain(s, p, p[1] > -693.6 ? upper : lower);

    // The way between: cream tiles with a dark border, on a tiled wall.
    s.sloped(WAY, WAY_LEVEL, ([, n]) => -n, [694.5]);
    s.use(0x8c8c8c);
    const over = (p: Plan) => WAY_LEVEL(p) + 0.01;
    s.sloped(inset(WAY, 0.02), over, ([, n]) => -n, [694.5]);
    triangleTiles(
      s,
      [
        [-134.3, -691],
        [-132.4, -691],
        [-134.2, -694.6],
        [-136, -694.6],
      ],
      WAY_LEVEL,
      { size: 0.42, turn: 0, tones: [0x4a4a4a, 0x565656], up: 0.025, seed: 5 }
    );

    for (const line of [
      [WAY[1], WAY[2], WAY[3]],
      [WAY[0], WAY[5], WAY[4]],
    ]) {
      const on = (i: number) => WAY_LEVEL(line[i]);
      const side = Math.sign(line[0][0] + 138);
      s.use(0x525252).bar(
        line,
        side > 0 ? [-0.1, 0.14] : [-0.14, 0.1],
        [3.7, on],
        [0, 0.06]
      );
      s.use(0x565656).bar(
        line,
        side > 0 ? [-0.75, -0.45] : [0.45, 0.75],
        [on, on],
        [-0.1, 0.022]
      );
    }

    // The fountains' pool is lower, and falls over an edge to the last one.
    const [falls, last] = [4.46, 4.3];
    s.deck(CASCADE, falls, { foot: 3.6, side: TILE }, WATER);
    s.deck(LOWER, last, { foot: 3.6, side: TILE }, WATER);
    s.use(0xb4b4b4).bar(
      [
        [-135.5, -700.64],
        [-128.2, -700.64],
      ],
      [-0.05, 0.05],
      [last, falls],
      [0, 0.02]
    );
    s.use(0x505050).bar(
      [CASCADE[0], CASCADE[1]],
      [-0.3, 0.05],
      [3.6, falls],
      [0, 0.13]
    );
    s.bar([LOWER[3], LOWER[2]], [-0.05, 0.25], [3.6, last], [0, 0.1]);
    s.bar([[-136.1, -701.2], LOWER[3]], [-0.05, 0.25], [3.6, last], [0, 0.1]);

    for (const p of [
      [-132.5, -695.9],
      [-133.4, -697.6],
      [-131, -697.6],
      [-134.3, -699.4],
      [-131.9, -699.4],
      [-129.6, -699.4],
    ] satisfies Plan[])
      fountain(s, p, falls);

    for (const ring of SEATS.filter(([p]) => p[0] < -130)) seat(s, ring);

    // The walls round the lawns on the street's side, and the cream kerbs.
    s.use(CREAM);
    kerb(
      s,
      [
        [-143.4, -682.5],
        [-141.2, -682.5],
        [-134.8, -690.2],
      ],
      ground,
      { tall: 0.3 }
    );
    kerb(
      s,
      [
        [-137.5, -704.4],
        [-133.8, -708.6],
        [-121, -708.6],
      ],
      ground,
      { tall: 0.16, wide: [-0.2, 0.2] }
    );
    kerb(
      s,
      [
        [-158.9, -675.6],
        [-154, -681.6],
      ],
      ground,
      { tall: 0.1 }
    );
    s.use(0x3c3c3c);
    kerb(
      s,
      [
        [-131.3, -690.8],
        [-125.8, -697.1],
        [-124.4, -697.1],
        [-120.8, -700.2],
      ],
      ground,
      { tall: 0.42 }
    );
    kerb(
      s,
      [
        [-136.3, -701.5],
        [-137.5, -704.4],
      ],
      ground,
      { tall: 0.2 }
    );

    // The park's name is on these two, which are left blank.
    for (const [p, q] of [
      [
        [-131.9, -708.1],
        [-130.1, -708.1],
      ],
      [
        [-127.8, -693.7],
        [-126.3, -695.4],
      ],
    ] satisfies [Plan, Plan][]) {
      const h = ground(between(p, q, 0.5));
      s.use(0x6c6c6c).bar([p, q], [-0.15, 0.15], [h, h], [-0.1, 0.95]);
      s.use(0x343434).bar(
        [between(p, q, 0.08), between(p, q, 0.92)],
        [-0.17, 0.17],
        [h, h],
        [0.45, 0.8]
      );
    }

    // Pale slabs in the grass.
    for (const [e, n] of [
      [-129.7, -696.5],
      [-128.4, -698.1],
      [-127.3, -699.4],
    ])
      s.deck(
        [
          [e - 0.35, n - 0.3],
          [e + 0.3, n - 0.35],
          [e + 0.35, n + 0.3],
          [e - 0.3, n + 0.35],
        ],
        ground,
        { up: 0.16, foot: 3.6 },
        0xa0a0a0
      );

    bin(s, [-137.8, -706.2], ground, [1, -0.45]);

    return s.build();
  },
};

/** The triangles you can sit on. */
const SEATS: Plan[][] = [
  [
    [-145.6, -685.8],
    [-142.7, -685.8],
    [-143.6, -688.2],
  ],
  [
    [-147.1, -689.9],
    [-144.4, -689.9],
    [-145.4, -692.2],
  ],
  [
    [-150.1, -685.9],
    [-147.3, -685.9],
    [-148.8, -688.4],
  ],
  [
    [-155, -693.8],
    [-152, -693.8],
    [-153.4, -696],
  ],
  [
    [-150.5, -693.8],
    [-147.6, -693.8],
    [-148.7, -696],
  ],
  [
    [-152.4, -697.4],
    [-149.5, -697.4],
    [-150.4, -699.8],
  ],
  [
    [-145.8, -696],
    [-144, -698.4],
    [-146.9, -698.4],
  ],
  [
    [-147.4, -699.8],
    [-145.7, -702.1],
    [-148.7, -702.1],
  ],
  [
    [-142.8, -699.6],
    [-141.2, -702.1],
    [-144.1, -702.1],
  ],
  [
    [-121, -708.5],
    [-118.1, -708.5],
    [-119.5, -710.8],
  ],
  [
    [-116.7, -708.4],
    [-113.7, -708.4],
    [-115.1, -710.6],
  ],
  [
    [-118.4, -712],
    [-115.5, -712],
    [-116.5, -714.3],
  ],
  [
    [-110.8, -711.8],
    [-109.3, -714.3],
    [-112.1, -714.3],
  ],
  [
    [-112.7, -715.5],
    [-110.8, -717.9],
    [-113.8, -717.9],
  ],
  [
    [-108, -715.3],
    [-106.1, -717.8],
    [-109.1, -717.8],
  ],
];

const EAST: Plan = [-114, -708];

const east: Monument = {
  id: "teAroParkTiles",
  name: "Te Aro Park's tiled paths",
  site: Shore.site(EAST),
  clear: 3,
  create() {
    const s = new Shore(EAST);

    // The sloping slab beside the last pool, and the long rug past it.
    s.use(0x7c7c7c);
    s.b.quad(
      s.at([-126.6, -702.5], 3),
      s.at([-128.5, -700.6], 4.42),
      s.at([-127.3, -700.6], 4.3),
      s.at([-124.6, -704.4], 4.14),
      s.at([-125.9, -704.5], 4.36)
    );
    rug(
      s,
      [
        [-127.4, -700.5],
        [-116.6, -700.4],
        [-112.5, -704.2],
        [-124.6, -704.4],
      ],
      {
        turn: 0,
        plain: [
          [-122.5, -701.4],
          [-116.9, -701.4],
          [-116.8, -703.5],
          [-122.5, -703.5],
        ],
      }
    );
    s.use(0x4a4a4a);
    kerb(
      s,
      [
        [-127.4, -700.4],
        [-120.8, -700.3],
      ],
      ground,
      { tall: 0.2 }
    );

    // Between the seats, on a slant.
    rug(
      s,
      [
        [-113.6, -708.9],
        [-111, -711.7],
        [-112.1, -714.3],
        [-113.9, -717.4],
        [-116.3, -714.2],
        [-115.1, -710.4],
      ],
      { turn: -0.75 }
    );

    for (const ring of SEATS.filter(([p]) => p[0] > -130)) seat(s, ring);

    // The dry pools' edges, and the kerbs round the grass.
    s.use(0x3c3c3c);

    for (const path of [
      [
        [-118.1, -708.5],
        [-116.7, -708.5],
      ],
      [
        [-118.4, -712],
        [-119.5, -710.8],
      ],
      [
        [-109.3, -714.3],
        [-108, -715.3],
      ],
      [
        [-109.1, -717.8],
        [-110.8, -717.8],
      ],
    ] satisfies Plan[][])
      kerb(s, path, ground, { tall: 0.2 });

    s.use(0x404040);
    kerb(
      s,
      [
        [-110.7, -711.9],
        [-109, -707.7],
        [-100, -715.3],
      ],
      ground,
      { tall: 0.3 }
    );
    kerb(
      s,
      [
        [-113.6, -718],
        [-100.4, -724],
      ],
      ground,
      { tall: 0.22 }
    );
    s.use(CREAM);
    kerb(
      s,
      [
        [-128.8, -711.1],
        [-121.5, -711.2],
        [-117.8, -716],
        [-122.2, -714.5],
        [-128.8, -711.1],
      ],
      ground,
      { tall: 0.1, wide: [-0.1, 0.1] }
    );

    // Stepping stones across the grass.
    s.use(0x7e7e7e);

    for (const [e, count] of [
      [-122.4, 3],
      [-121.3, 3],
      [-117.6, 3],
      [-116.5, 2],
    ])
      for (let i = 0; i < count; i++)
        for (const n of [-705.5 - i * 0.95])
          s.deck(
            [
              [e - 0.2, n - 0.2],
              [e + 0.2, n - 0.2],
              [e + 0.2, n + 0.2],
              [e - 0.2, n + 0.2],
            ],
            ground,
            { up: 0.07, foot: 3.5 }
          );

    // The stone for the first church service, on its own square of tiles.
    const base: Plan[] = [
      [-109.2, -709.6],
      [-107.3, -710.5],
      [-108.2, -712.9],
      [-110.4, -711.8],
    ];

    s.use(CREAM);
    laid(s, base, ground, { up: 0.14, foot: -0.2 });
    triangleTiles(s, inset(base, 0.3), ground, {
      size: 0.3,
      turn: -0.44,
      tones: [0x565656, 0x626262],
      up: 0.15,
      seed: 3,
    });
    const any = chance(4);
    const stone: Plan = [-108.9, -711.2];

    const course = (half: number, up: number) =>
      [-2.3, -0.7, 0.7, 2.3].map((angle) =>
        s.at(
          [
            stone[0] + Math.cos(angle - 0.44) * half * (0.94 + 0.12 * any()),
            stone[1] + Math.sin(angle - 0.44) * half * (0.94 + 0.12 * any()),
          ],
          ground(stone),
          up
        )
      );

    s.use(0x8a8a8a);
    s.b.loft([course(0.62, 0.1), course(0.6, 0.45)]);
    s.use(0x949494);
    s.b.loft([course(0.5, 0.45), course(0.46, 1.1), course(0.3, 1.45)]);
    s.use(0x3c3c3c).post(
      [stone[0] - 0.22, stone[1] - 0.3],
      ground(stone),
      0.9,
      0.26,
      [0.9, 0.43]
    );

    bin(s, [-115.9, -706.3], ground, [0.8, -0.6]);
    const tree = chance(8);

    for (const [e, n, tall, heads] of [
      [-122.2, -712.4, 4.7, 3],
      [-108.8, -719.3, 4.6, 3],
      [-102.8, -722, 3.4, 2],
      [-101.2, -712.8, 4.2, 2],
    ])
      cabbageTree(s, [e, n], ground([e, n]), tall, tree, { heads });

    return s.build();
  },
};

const BOW: Plan = [-86, -726];

/** Along the prow, from where its walls start to the tip. */
const STERN: Plan = [-81.9, -730.9];
const TIP: Plan = [-77.5, -733.2];

const prow: Monument = {
  id: "teAroParkProw",
  name: "Te Aro Park's prow",
  site: Shore.site(BOW),
  clear: 3,
  create() {
    const s = new Shore(BOW);
    const long = Math.hypot(TIP[0] - STERN[0], TIP[1] - STERN[1]);
    const way = [(TIP[0] - STERN[0]) / long, (TIP[1] - STERN[1]) / long];
    const h = 3.95;

    /** So far along it, and so far to its right. */
    const at = (d: number, across: number, up: number) =>
      s.at(
        [
          STERN[0] + way[0] * d + way[1] * across,
          STERN[1] + way[1] * d - way[0] * across,
        ],
        h,
        up
      );

    // Two walls that lean together and meet in a rounded end, each [along,
    // half its width at the foot, and at its top, and how high that is].
    const ribs = [
      [0, 1.15, 1.12, 0.35],
      [1.2, 1.12, 1, 1.75],
      [2.4, 1.05, 0.82, 3.2],
      [3.5, 0.95, 0.62, 4.5],
      [4.35, 0.72, 0.4, 5.45],
      [long - 0.1, 0.36, 0.16, 5.75],
    ];

    const thick = 0.2;
    const shade = chance(23);

    for (let i = 1; i < ribs.length; i++)
      for (const side of [-1, 1]) {
        // Courses of tiles, no two quite alike, each part of the way up.
        const courses = 6;

        const section = ([d, foot, top, up]: number[], k: number): Vec[] =>
          [
            [0, k],
            [0, k + 1],
            [thick, k + 1],
            [thick, k],
          ].map(([deep, own]) => {
            const t = own / courses;
            const half = foot + (top - foot) * t - deep;

            return at(d, side * Math.max(half, 0), -0.3 + (up + 0.3) * t);
          });

        for (let k = 0; k < courses; k++) {
          s.use((0x46 + Math.floor(shade() * 0x12)) * 0x10101);
          s.b.loft([section(ribs[i - 1], k), section(ribs[i], k)]);
        }

        const [a, c] = [
          section(ribs[i - 1], courses - 1),
          section(ribs[i], courses - 1),
        ];

        // The coping along its edge.
        s.use(0x8a8a8a).beam(a[1], c[1], 0.24, 0.07);
      }

    // The end of it, flat across.
    const last = ribs.at(-1)!;
    s.use(0x484848);
    s.b.quad(
      at(1, 0, 2),
      at(last[0], -last[1], -0.3),
      at(last[0], last[1], -0.3),
      at(last[0], last[2], last[3]),
      at(last[0], -last[2], last[3])
    );

    // Rows of tiles show across it.
    s.use(0x3a3a3a);

    for (let up = 0.9; up < 5.4; up += 0.9)
      s.beam(
        at(last[0] + 0.01, -last[1] + up * 0.03, up),
        at(last[0] + 0.01, last[1] - up * 0.03, up),
        0.02,
        0.03
      );

    const any = chance(19);

    for (const [d, across] of [
      [-0.5, 0],
      [0.1, 0.6],
      [0.3, -0.5],
      [0.9, 0.1],
    ])
      tuft(
        s,
        [
          STERN[0] + way[0] * d + way[1] * across,
          STERN[1] + way[1] * d - way[0] * across,
        ],
        h,
        { tall: 1.3, wide: 0.8, leaves: 12, tone: 0x606060, up: 0.1 },
        any
      );

    s.use(0x404040);
    kerb(
      s,
      [
        [-100, -715.3],
        [-94.4, -718.8],
        [-85, -726],
        [-81.2, -729.7],
      ],
      ground,
      { tall: 0.3 }
    );
    kerb(
      s,
      [
        [-100.4, -724],
        [-92.8, -726.9],
        [-82.4, -731.8],
      ],
      ground,
      { tall: 0.22 }
    );
    const tree = chance(12);

    for (const [e, n, tall, heads] of [
      [-97.2, -724.6, 3.2, 1],
      [-91.8, -726.3, 5.1, 3],
      [-96.2, -716.6, 4.8, 3],
    ])
      cabbageTree(s, [e, n], ground([e, n]), tall, tree, { heads });

    return s.build();
  },
};

const STAND: Plan = [-168, -687];

/** Each roof, its hatch's side first, and how high it is. */
const KIOSKS: { roof: Plan[]; tall: number }[] = [
  {
    roof: [
      [-173.5, -686.1],
      [-169.4, -687.8],
      [-170.5, -690.1],
      [-174.6, -687.9],
    ],
    tall: 2.8,
  },
  {
    roof: [
      [-162.5, -689.2],
      [-163, -690.6],
      [-166, -690.6],
      [-164.8, -688.2],
    ],
    tall: 2.5,
  },
];

const kiosks: Monument = {
  id: "teAroParkKiosks",
  name: "Te Aro Park's kiosks",
  site: Shore.site(STAND),
  gone: [
    {
      outline: TOILETS.map(([e, n]): [number, number] => [
        e - STAND[0],
        STAND[1] - n,
      ]),
      high: 9,
      dark: true,
    },
  ],
  create() {
    const s = new Shore(STAND);

    for (const { roof, tall } of KIOSKS) {
      const walls = inset(roof, 0.14);
      const h = Math.max(...roof.map(ground));
      const foot = Math.min(...roof.map(ground)) - 0.2;
      s.use(0x565656);
      s.b.loft([
        walls.map((p) => s.at(p, foot)),
        walls.map((p) => s.at(p, h, tall - 0.14)),
      ]);
      s.use(0x8e8e8e);
      s.b.loft([
        roof.map((p) => s.at(p, h, tall - 0.14)),
        roof.map((p) => s.at(p, h, tall)),
      ]);

      // The hatch, its counter, and the flap that's propped up over it.
      const [a, c] = walls;
      const [p, q] = [between(a, c, 0.16), between(a, c, 0.84)];
      const out = (by: number) => beside([p, q], by);
      const hatch = beside([p, q], -0.02);
      s.use(0x2a2a2a).bar(hatch, [0, 0.05], [h, h], [1, 2.1]);
      s.use(0x9a9a9a).bar(out(-0.16), [-0.16, 0.16], [h, h], [0.95, 1]);
      s.use(0x6a6a6a).sweep(out(0), [
        [0, () => h, 2.16],
        [-0.85, () => h, 2.34],
        [-0.85, () => h, 2.38],
        [0, () => h, 2.2],
      ]);
    }

    return s.build();
  },
};

/**
 * Dixon Street's footpath was widened with a deck on the road, and planters
 * along the edge of it: the middle of each, and how long it is, m.
 */
const PLANTERS: [at: Plan, long: number][] = [
  [[-158.5, -701.9], 1.4],
  [[-153.2, -704.3], 1.4],
  [[-147.9, -706.8], 2],
  [[-145.4, -708], 2],
  [[-141.4, -709.9], 3],
  [[-138.5, -711.3], 1.6],
  [[-134.3, -713.2], 2.4],
  [[-131.4, -714.6], 2.4],
  [[-127.1, -716.5], 2],
];

const DECK: Plan = [-143, -709];

const planters: Monument = {
  id: "dixonStreetPlanters",
  name: "Planters on Dixon Street",
  site: Shore.site(DECK),
  create() {
    const s = new Shore(DECK);

    /** Along the street, and in from the kerb. */
    const [along, back]: Plan[] = [
      [0.904, -0.428],
      [0.428, 0.904],
    ];

    for (const [i, [[e, n], long]] of PLANTERS.entries()) {
      const corner = (u: number, v: number): Plan => [
        e + along[0] * u + back[0] * v,
        n + along[1] * u + back[1] * v,
      ];

      const ring = [
        corner(-long / 2, 0.25),
        corner(long / 2, 0.25),
        corner(long / 2, 0.8),
        corner(-long / 2, 0.8),
      ];

      planter(s, ring, ground, {
        tall: 0.55,
        wall: 0.06,
        tone: 0x5e5e5e,
        plants: 0.5,
        bushes: 0.6,
        gap: 0.5,
        seed: 900 + i,
      });
    }

    return s.build();
  },
};

export const teAroPark: Monument[] = [west, east, prow, kiosks, planters];
