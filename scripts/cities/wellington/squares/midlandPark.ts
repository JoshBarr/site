import type { Vec } from "../../../../src/components/scene/models/builder";
import type { Plan } from "../../../../src/components/scene/port/wharfPlan";
import { Panes } from "../civic/quayParts";
import {
  beside,
  between,
  chance,
  Shore,
  spaced,
  STEEL,
} from "../monuments/shore";
import type { Monument } from "../monuments/types";
import {
  bed,
  bench,
  bin,
  BRONZE,
  clumps,
  groundOf,
  KERB,
  laid,
  lamp,
  over,
  rod,
  square,
  wall,
  list,
} from "./lambtonParts";

// Midland Park, where the Midland Hotel was until 1981: lawns behind low
// concrete walls, a plaza two steps down between them, the long glazed vault
// with steel hoops over it down the Lambton Quay side, and "Ngā Kōrerorero", a
// fountain of tipped basalt plates with bronze heads on stalks (1996).
//
// Where it all is, is off the council's aerial photo of 2025 and
// OpenStreetMap's outlines, and the levels are the lidar's. The vault's shape
// and the fountain's are from photos on Wikimedia Commons, Panoramax and
// publicart.nz. Guessed: how the plates tip, which way some of the stalks
// lean, and the posts of the two canopies along the office tower. The statue
// of a writer at the north end is left out.

const ground = groundOf("midlandPark");
const MIDDLE: Plan = [-246, 385];

/** Across the way the park's set out, to the street. */
const WEST: Plan = [-0.911, 0.412];

const WALK = 1.95;
const TERRACE = 2.42;
const LAWN = 2.72;

/** The foot of the steps up to the tower's terrace, and the top of them. */
const FOOT: Plan[] = [
  [-234.9, 397.3],
  [-236.9, 392.9],
  [-237.5, 390],
  [-237, 387.3],
];

const TOP: Plan[] = [
  [-231.9, 396.5],
  [-232.7, 392.6],
  [-232.9, 390],
  [-232.6, 386.4],
];

/** How high each step is, and how far up the way it starts: at the north, then. */
const RISES: [height: number, north: number, south: number][] = [
  [1.68, 0, 0],
  [1.86, 0.2, 0.1],
  [2.04, 0.4, 0.2],
  [2.22, 0.6, 0.3],
  [2.32, 0.8, 0.9],
  [TERRACE, 1, 1],
];

const inner: Plan[] = [
  [-249.4, 383.1],
  [-252.1, 384.3],
  [-257.7, 372.5],
  [-251.9, 369.8],
  [-252.6, 367.6],
  [-246.1, 364.7],
];

const outer: Plan[] = [
  [-255.1, 387.3],
  [-262.4, 371],
  [-256.2, 368.1],
];

const BEDS: {
  ring: Plan[];
  top: number;
  up: number;
  seed: number;
  tall?: number;
}[] = [
  {
    ring: [
      [-251.3, 411.6],
      [-248.3, 410.2],
      [-257.5, 389.8],
      [-259.9, 390.9],
    ],
    top: WALK,
    up: 0.45,
    seed: 11,
    tall: 0.7,
  },
  {
    ring: [
      [-263.3, 382.5],
      [-261.2, 381.6],
      [-265.6, 371.8],
      [-267.2, 372.5],
      [-264.1, 379.6],
    ],
    top: 1.98,
    up: 0.45,
    seed: 12,
  },
  {
    ring: [
      [-241.5, 411.2],
      [-233.9, 407.8],
      [-235.3, 404.7],
      [-242.7, 408.1],
    ],
    top: 1.86,
    up: 0.45,
    seed: 13,
  },
  {
    ring: [
      [-243.4, 411.4],
      [-242.9, 408],
      [-243.7, 406.1],
      [-246.1, 407.2],
      [-244.4, 411.1],
    ],
    top: 1.9,
    up: 0.45,
    seed: 14,
  },
  {
    ring: [
      [-257.2, 361.5],
      [-255.9, 364.4],
      [-263.9, 367.9],
      [-264.9, 365.2],
    ],
    top: 1.95,
    up: 0.4,
    seed: 15,
  },
  {
    ring: [
      [-255.2, 360.5],
      [-246.9, 356.9],
      [-245.4, 360.5],
      [-250, 362.6],
      [-250.5, 361.7],
      [-254, 363.3],
    ],
    top: 1.9,
    up: 0.4,
    seed: 16,
  },
  {
    ring: [
      [-233.4, 400.2],
      [-232.1, 397.4],
      [-230.6, 396.6],
      [-226.8, 404.5],
      [-230.5, 406.3],
    ],
    top: 2.35,
    up: 0.35,
    seed: 17,
  },
];

const BENCHES: [from: Plan, to: Plan, back?: boolean][] = [
  // Along the planter, under the vault.
  ...[0.06, 0.22, 0.38, 0.54, 0.7, 0.86].map((t): [Plan, Plan] => {
    const [a, b]: Plan[] = [
      [-247.6, 409.9],
      [-256.8, 389.5],
    ];

    return [between(a, b, t + 0.1), between(a, b, t)];
  }),
  ...[0.1, 0.55].map((t): [Plan, Plan] => {
    const [a, b]: Plan[] = [
      [-260.5, 381.3],
      [-264.9, 371.5],
    ];

    return [between(a, b, t + 0.28), between(a, b, t)];
  }),
  // Three in a row among the trees.
  [[-250.1, 392.9], [-251.5, 393.5], false],
  [[-248.6, 392.2], [-250, 392.8], false],
  [[-247.1, 391.5], [-248.5, 392.1], false],
  // In the corner of the lawn's wall.
  [
    [-253.4, 369.7],
    [-254.8, 370.3],
  ],
  [
    [-252.1, 369.1],
    [-253.3, 369.6],
  ],
  [
    [-248.9, 383.3],
    [-249.8, 381.4],
  ],
  [
    [-249.2, 380.8],
    [-247.5, 380],
  ],
  [
    [-247.9, 401.4],
    [-248.7, 399.7],
  ],
  [
    [-237.1, 405.2],
    [-238.8, 405.9],
  ],
  [
    [-239.7, 406.3],
    [-241.4, 407.1],
  ],
  [
    [-252.3, 363.3],
    [-250.7, 362.6],
  ],
];

const midlandPlaza: Monument = {
  id: "midlandPark",
  name: "Midland Park",
  site: Shore.site(MIDDLE),
  create() {
    const s = new Shore(MIDDLE);

    // The plaza's concrete, over a hollow that the ground's drawn across.
    const floor: typeof ground = (p) => Math.max(over(ground)(p), 1.58);

    for (const [ring, tone] of list<[Plan[], number]>([
      [
        [-243.2, 399.5],
        [-238.9, 397.5],
        [-234.9, 397.3],
        [-236.9, 392.9],
        [-237.5, 390],
        [-237, 386.6],
        [-240.8, 387.5],
        [-242.8, 383.5],
        [-244.9, 384.1],
        [-242, 390.4],
        [-246.3, 392.4],
        [-245.6, 394.3],
      ],
      0x6e6e6e,
    ]))
      laid(s, ring, floor, tone);

    // Two steps down to it, from the trees.
    const edge: Plan[] = [
      [-244.9, 384.1],
      [-242.1, 390.3],
      [-246.5, 392.3],
      [-245.8, 394.1],
    ];

    for (const [far, h] of [
      [0.45, 1.79],
      [0, WALK],
    ] as const) {
      const line = beside(edge, far);
      s.use(far ? 0x747474 : 0x6a6a6a).sweep(line, [
        [-1.3, 1.3],
        [-1.3, h],
        [0, h],
        [0, 1.3],
      ]);
    }

    // Up to the tower's terrace, round a landing.
    const line = (i: number) =>
      FOOT.map((p, j) => {
        const [, north, south] = RISES[i];

        return between(p, TOP[j], north + (south - north) * Math.min(j / 1, 1));
      });

    RISES.forEach(([h], i) => {
      const own = line(i);
      const last = i === RISES.length - 1;
      const next = last ? beside(own, -1.2) : line(i + 1);
      s.deck(
        [...own, ...next.toReversed()],
        h,
        { foot: 1.25, side: 0x666666 },
        last ? 0x6e6e6e : 0x727272
      );
      s.use(0x5c5c5c).bar(own, [-0.01, 0.1], [h, h], [-0.02, 0.008]);
    });

    // And from the walk by the lawn, two more.
    const arc: Plan[] = [
      [-240.6, 374],
      [-238.9, 374.7],
      [-237.2, 375.7],
      [-235.8, 376.9],
      [-234.9, 377.9],
    ];

    for (const [far, h] of [
      [0.35, 2.28],
      [0, TERRACE],
    ] as const)
      s.use(0x707070).sweep(beside(arc, -far), [
        [0, 1.6],
        [0, h],
        [1, h],
        [1, 1.6],
      ]);

    // The walls round the lawns. They're wide, and sat on.
    s.use(0x7c7c7c);
    wall(s, inner, ground, [-0.25, 0.25], LAWN, 0.12);
    wall(
      s,
      [
        [-252.4, 367.3],
        [-246.4, 364.6],
      ],
      ground,
      [0, 0.9],
      2.3,
      0.1
    );
    wall(s, outer, ground, [-0.3, 0.3], 2.2, 0.12);
    wall(
      s,
      [
        [-249.3, 383.1],
        [-250.4, 380.5],
        [-241.3, 376.4],
      ],
      ground,
      [-0.3, 0.3],
      2.55,
      0.05
    );
    wall(
      s,
      [
        [-241.3, 376.4],
        [-239.9, 379.4],
        [-245.9, 382.1],
        [-247.1, 379.4],
      ],
      ground,
      [-0.15, 0.2],
      2.12,
      0.1
    );
    wall(
      s,
      [
        [-246.1, 364.8],
        [-243.8, 364.2],
        [-240.3, 371.9],
        [-241.4, 376.3],
      ],
      ground,
      [-0.15, 0.15],
      2.55,
      0.12
    );
    wall(
      s,
      [
        [-249.5, 390.4],
        [-252.4, 391.5],
        [-253.3, 389.4],
        [-250.3, 388],
      ],
      ground,
      [-0.3, 0.1],
      WALK,
      0.38
    );
    wall(
      s,
      [
        [-248.5, 395.9],
        [-245.6, 394.5],
        [-243.4, 399.4],
        [-239, 397.3],
        [-236.3, 402.9],
      ],
      ground,
      [-0.05, 0.3],
      WALK,
      0.14
    );

    for (const [p, q, back = true] of BENCHES)
      bench(s, [p, q], Math.max(ground(p), ground(q)) + 0.04, { back });

    // Trees stand in square gratings.
    for (const p of list<Plan>([-245, 387], [-246.2, 390.1], [-248.9, 388.6]))
      s.use(0x3a3a3a).deck(
        [
          [p[0] - 0.55, p[1] - 0.55],
          [p[0] + 0.55, p[1] - 0.55],
          [p[0] + 0.55, p[1] + 0.55],
          [p[0] - 0.55, p[1] + 0.55],
        ],
        (q) => ground(q) + 0.09
      );

    bin(s, [-242.9, 391], WALK, WEST);
    bin(s, [-248.4, 398.8], WALK, WEST);
    bin(s, [-263.4, 366.6], 2, WEST);
    lamp(s, [-242.9, 389.4], WALK, [1, 0.3]);
    lamp(s, [-246, 381.6], WALK, [-1, 0.3]);

    return s.build();
  },
};

const midlandBeds: Monument = {
  id: "midlandBeds",
  name: "Midland Park's planting",
  site: Shore.site(MIDDLE),
  create() {
    const s = new Shore(MIDDLE);

    for (const { ring, top, up, seed, tall } of BEDS) {
      bed(s, ring, ground, { top, up, thick: 0.25 });
      clumps(s, ring, (p) => Math.max(top, ground(p) - 0.3), {
        seed,
        tall,
        gap: 0.8,
        up: up - 0.06,
      });
    }

    return s.build();
  },
};

/** The tipped plates: outlines, how high in the middle, and up which way. */
const PLATES: {
  ring: Plan[];
  height: number;
  tip: Plan;
  stones: [Plan, Plan];
}[] = [
  {
    ring: [
      [-240.9, 385.9],
      [-240, 384.5],
      [-237.2, 384.4],
      [-236.9, 386.4],
      [-239.1, 387.1],
    ],
    height: 2.24,
    tip: [0.045, 0.06],
    stones: [
      [-237.3, 386.1],
      [-237.5, 384.7],
    ],
  },
  {
    ring: [
      [-236.8, 386.3],
      [-237, 384.3],
      [-234.4, 384],
      [-232, 385.3],
      [-232.9, 386],
    ],
    height: 2.55,
    tip: [0.03, 0.1],
    stones: [
      [-236.2, 385.9],
      [-234.3, 384.5],
    ],
  },
  {
    ring: [
      [-241.1, 383.4],
      [-239.4, 381.6],
      [-237.8, 381],
      [-237.2, 383.3],
      [-239.8, 383.9],
    ],
    height: 2.42,
    tip: [0.05, -0.08],
    stones: [
      [-239.6, 383.3],
      [-237.7, 382.3],
    ],
  },
  {
    ring: [
      [-237, 383.2],
      [-237.6, 380.8],
      [-235.7, 379],
      [-233.9, 380],
      [-233.6, 382.7],
    ],
    height: 2.66,
    tip: [0.02, -0.06],
    stones: [
      [-236.6, 382.4],
      [-234.4, 381.8],
    ],
  },
];

/** The heads: where each stalk stands, which plate on, its height and lean. */
const HEADS: [at: Plan, plate: number, tall: number, lean: Plan][] = [
  [[-235.9, 385.7], 1, 1.5, [0.25, -0.3]],
  [[-234.8, 385], 1, 1.3, [-0.5, -0.15]],
  [[-235.3, 384.7], 1, 0.95, [-0.15, -0.3]],
  [[-239.3, 383.1], 2, 1.35, [0.75, -0.35]],
  [[-238.1, 382.6], 2, 1.45, [-0.5, 0.35]],
  [[-235.9, 382.2], 3, 1.25, [-0.3, 0.35]],
  [[-235.1, 382], 3, 1.4, [-0.5, 0.2]],
];

const midlandFountain: Monument = {
  id: "midlandFountain",
  name: "Ngā Kōrerorero, Midland Park's fountain",
  site: Shore.site([-237, 383]),
  create() {
    const s = new Shore([-237, 383]);
    const any = chance(3);

    // The pool and the weirs down to it, between the plates.
    for (const [ring, h] of list<[Plan[], number]>(
      [
        [
          [-242.9, 383.6],
          [-241, 387.5],
          [-237.5, 386.3],
          [-238, 381.2],
        ],
        1.8,
      ],
      [
        [
          [-239.9, 383.3],
          [-239.9, 385],
          [-236.4, 385],
          [-236.4, 382.8],
        ],
        2.1,
      ],
      [
        [
          [-237.3, 383],
          [-237.3, 384.8],
          [-234.6, 384.4],
          [-234.6, 382.6],
        ],
        2.3,
      ],
      [
        [
          [-235.3, 382.3],
          [-235.3, 384.6],
          [-232.3, 385.4],
          [-233.3, 382.3],
        ],
        2.46,
      ]
    ))
      s.deck(ring, h, { foot: 1.3, side: 0x5e5e5e }, 0x3a3a3a);

    // Its rim, flush on two sides and a seat on the other.
    const rim: Plan[] = [
      [-242.8, 383.5],
      [-240.9, 387.6],
      [-237.2, 386.6],
    ];

    s.use(0x7c7c7c).bar(rim, [-0.15, 0.15], [1.2, 1.83], [0, 0.04]);
    s.use(KERB).bar(
      [
        [-243.5, 383.3],
        [-238.5, 380.9],
        [-234.9, 377.6],
      ],
      [-0.1, 0.5],
      [1.5, 2.4]
    );

    for (const { ring, height, tip, stones } of PLATES) {
      const [e, n] = [0, 1].map(
        (k) => ring.reduce((sum, p) => sum + p[k], 0) / ring.length
      );

      const top = (p: Plan) =>
        height + (p[0] - e) * tip[0] + (p[1] - n) * tip[1];

      const rings = (
        [
          [1, 0],
          [1, -0.14],
          [0.62, -0.75],
        ] as const
      ).map(([k, up]) =>
        ring.map((p) => {
          const q: Plan = [e + (p[0] - e) * k, n + (p[1] - n) * k];

          return s.at(q, k < 1 ? height : top(p), up);
        })
      );

      // Basalt pavers over a rough concrete hull.
      s.use(0x4c4c4c);
      s.b.loft(rings, { caps: false });
      s.deck(ring, top, {}, 0x646464);

      for (let k = 1; k < 5; k++) {
        const cut = (t: number) => between(ring[0], ring[t], k / 5);
        s.use(0x525252).beam(
          s.at(cut(1), top(cut(1)), 0.004),
          s.at(cut(3), top(cut(3)), 0.004),
          0.025,
          0.012
        );
      }

      // Pebbles on edge, in a strip across.
      for (const q of spaced(stones, 0.17))
        for (const k of [-0.3, -0.1, 0.1, 0.3]) {
          const p: Plan = [
            q[0] + k * 0.9 + (any() - 0.5) * 0.06,
            q[1] + k + (any() - 0.5) * 0.06,
          ];

          const tone = 0x4a + Math.floor(any() * 0x28);
          s.use(tone * 0x10101);
          const [a, b, c, d] = square(s, p, top(p), 0, 0.15, [1, 1]);
          const tipped: Vec = s.at(p, top(p), 0.05);
          const under: Vec = s.at(p, top(p), -1);
          s.b.triangle(under, a, b, tipped);
          s.b.triangle(under, b, c, tipped);
          s.b.triangle(under, c, d, tipped);
          s.b.triangle(under, d, a, tipped);
        }
    }

    for (const [p, plate, tall, lean] of HEADS) {
      const { height } = PLATES[plate];

      // Out a little the other way, then over like a fern's.
      const path = (
        [
          [0, -0.3],
          [-0.12, 0.3],
          [-0.1, 0.62],
          [0.12, 0.88],
          [0.5, 1],
          [0.85, 0.95],
          [1, 0.82],
        ] as const
      ).map(([out, up]) =>
        s.at([p[0] + lean[0] * out, p[1] + lean[1] * out], height, up * tall)
      );

      s.use(BRONZE);
      rod(s, path, (i) => [0.085, 0.07, 0.06, 0.055, 0.05, 0.05, 0.06][i], 6);
      const [x, y, z] = path.at(-1)!;
      s.use(0x8e8e8e);
      rod(
        s,
        [0.06, -0.03, -0.14, -0.24].map((d): Vec => [x, y + d, z]),
        (i) => [0.06, 0.13, 0.13, 0.04][i],
        7
      );
    }

    // Stepping stones down the water.
    for (const [p, h] of list<[Plan, number]>(
      [[-241.2, 384.9], 1.86],
      [[-240.5, 384.2], 1.9],
      [[-239.3, 384.2], 2.14],
      [[-238.3, 384], 2.14],
      [[-236.9, 383.9], 2.34],
      [[-235.9, 383.8], 2.34]
    )) {
      const turn = any() * 3;
      const size = 0.28 + any() * 0.06;

      const ring = (k: number, up: number) =>
        Array.from({ length: 6 }, (_, i) => {
          const angle = turn + (i / 6) * Math.PI * 2;

          return s.at(
            [
              p[0] + Math.cos(angle) * size * k,
              p[1] + Math.sin(angle) * size * k * 0.8,
            ],
            h,
            up
          );
        });

      s.use(0x7c7c7c);
      s.b.loft([ring(0.85, -0.25), ring(1, 0.02), ring(0.8, 0.1)]);
    }

    // The rail along the terrace above it.
    s.use(0x9a9a9a).railing(
      [
        [-231.6, 385.4],
        [-233.2, 381.7],
      ],
      TERRACE,
      { rails: [1.05], gap: 1.6 }
    );

    return s.build();
  },
};

const GLASS = { tone: 0.3, day: 0.35, night: 0.12, mesh: 0 };

/** The middle of the vault's two ends. */
const VAULT: [Plan, Plan] = [
  [-245.3, 413],
  [-266.6, 365.8],
];

const midlandVault: Monument = {
  id: "midlandVault",
  name: "Midland Park's glazed walk",
  site: Shore.site([-256, 389.4]),
  create() {
    const s = new Shore([-256, 389.4]);
    const panes = new Panes();
    const half = 1.42;
    const spring = 2.4;
    const rise = 0.78;
    const sides = 6;
    const bays = 16;
    const ribs = bays * 3;

    /** A place on the vault: how far along, and round from the street side. */
    const on = (t: number, turn: number, out = 0): Vec => {
      const [e, n] = between(...VAULT, t);
      const angle = turn * Math.PI;
      const across = Math.cos(angle) * (half + out);

      return s.at(
        [e + WEST[0] * across, n + WEST[1] * across],
        WALK,
        spring + Math.sin(angle) * (rise + out)
      );
    };

    for (let k = 0; k < sides; k++) {
      const [a, b] = [k / sides, (k + 1) / sides];
      const mid = ((a + b) / 2) * Math.PI;
      panes.sheet(
        [on(0, a), on(1, a), on(1, b), on(0, b)],
        [
          WEST[0] * Math.cos(mid),
          Math.sin(mid) * 1.4,
          -WEST[1] * Math.cos(mid),
        ],
        ribs,
        1,
        GLASS
      );
    }

    for (let i = 0; i <= ribs; i++) {
      const t = i / ribs;
      const hoop = i % 3 === 0;
      s.use(hoop ? 0x6e6e6e : 0x808080);

      if (!hoop) {
        rod(
          s,
          Array.from({ length: sides + 1 }, (_, k) => on(t, k / sides, 0.02)),
          0.03
        );
        continue;
      }

      // Posts both sides, which go on up and over in a hoop.
      const [e, n] = between(...VAULT, t);

      const at = (across: number, up: number) =>
        s.at([e + WEST[0] * across, n + WEST[1] * across], WALK, up);

      const own = half + 0.06;
      rod(
        s,
        [
          at(own, -0.9),
          ...Array.from({ length: 9 }, (_, k) => {
            const angle = (k / 8) * Math.PI;

            return at(
              Math.cos(angle) * own,
              spring + Math.sin(angle) * (own + 0.05)
            );
          }),
          at(-own, -0.9),
        ],
        0.055
      );
    }

    s.use(STEEL);

    for (const side of [-1, 1]) {
      const [a, b] = VAULT.map((p): Plan => [
        p[0] + WEST[0] * half * side,
        p[1] + WEST[1] * half * side,
      ]);

      s.use(0x707070).beam(
        s.at(a, WALK, spring - 0.05),
        s.at(b, WALK, spring - 0.05),
        0.09,
        0.16
      );
    }

    rod(s, [on(0, 0.5), on(1, 0.5)], 0.035);

    return { ...s.build(), glass: panes.build() };
  },
};

/** The sloping canopies either side of the tower, high up: [low, high] edges. */
const WINGS: [low: [Plan, Plan], high: [Plan, Plan], foot: number][] = [
  [
    [
      [-246, 357.6],
      [-240.3, 371.2],
    ],
    [
      [-244, 356.7],
      [-238.5, 370.3],
    ],
    2.1,
  ],
  [
    [
      [-230, 393.4],
      [-225.5, 403.2],
    ],
    [
      [-227.5, 392.3],
      [-223, 402.2],
    ],
    2.3,
  ],
];

const midlandWings: Monument = {
  id: "midlandWings",
  name: "Midland Park's side canopies",
  site: Shore.site([-235, 380]),
  create() {
    const s = new Shore([-235, 380]);
    const panes = new Panes();

    for (const [low, high, foot] of WINGS) {
      const long = Math.hypot(low[1][0] - low[0][0], low[1][1] - low[0][1]);
      const ribs = Math.round(long / 0.85);

      /** A quarter of a barrel, up from its low edge. */
      const on = (t: number, k: number) => {
        const angle = (k * Math.PI) / 2;

        return s.at(
          between(between(...low, t), between(...high, t), 1 - Math.cos(angle)),
          foot,
          3.9 + Math.sin(angle) * 1.1
        );
      };

      for (const k of [0, 1, 2])
        panes.sheet(
          [on(0, k / 3), on(1, k / 3), on(1, (k + 1) / 3), on(0, (k + 1) / 3)],
          [-0.5, 0.85, 0.1],
          ribs,
          1,
          GLASS
        );

      s.use(0x989898);

      for (let i = 0; i <= ribs; i++)
        rod(
          s,
          [0, 1 / 3, 2 / 3, 1].map((k) => on(i / ribs, k)),
          0.035
        );

      for (const k of [0, 1]) rod(s, [on(0, k), on(1, k)], 0.07);

      s.use(0x8a8a8a);
      const posts = Math.round(long / 4.5);

      for (let i = 0; i <= posts; i++) {
        const t = 0.04 + (0.92 * i) / posts;
        const p = between(...low, t);
        rod(s, [s.at(p, foot, -0.5), s.at(p, foot, 3.9)], 0.08, 6);
        const q = between(...high, t);
        rod(s, [s.at(q, foot, -0.5), s.at(q, foot, 5)], 0.08, 6);
      }
    }

    return { ...s.build(), glass: panes.build() };
  },
};

export const midlandPark: Monument[] = [
  midlandPlaza,
  midlandBeds,
  midlandFountain,
  midlandVault,
  midlandWings,
];
