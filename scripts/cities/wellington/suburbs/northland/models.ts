import type { Vec } from "../../../../../src/components/scene/models/builder";
import type { Plan } from "../../../../../src/components/scene/port/wharfPlan";
import { Shore } from "../../monuments/shore";
import type { Monument } from "../../monuments/types";

// The services' section of Karori Cemetery: two rings of headstones in rows,
// and the marble archway at their north-west end, under the trees.
//
// Where the rows are is off the council's aerial photo of 2025. The archway's
// off a photo on Wikimedia Commons, with its size from the headstones in it, and
// only a corner of it shows from above, so its place is good to a metre. How
// many stones are in each row is their spacing in the aerial photo. The white
// steps between the rings are off the aerial photo alone. Nothing that's written
// on any of it is drawn.

const MARBLE = 0xc2c2c2;
const PANEL = 0xb2b2b2;
const SLATE = 0x565656;

/** Each row: where it starts, a place along it, where it ends, and the ground's
 * height at both ends and the quarters between. */
type Row = [from: Plan, by: Plan, to: Plan, ground: number[]];

const ROWS: Row[] = [
  [
    [-2367.2, 808.4],
    [-2372.4, 803.6],
    [-2372.8, 796.5],
    [149.47, 149.47, 149.47, 149.48, 149.55],
  ],
  [
    [-2368.5, 811.6],
    [-2375.3, 805.5],
    [-2376.0, 795.2],
    [149.45, 149.37, 149.35, 149.42, 149.43],
  ],
  [
    [-2369.8, 815.1],
    [-2379.0, 806.5],
    [-2379.4, 793.9],
    [149.33, 149.18, 149.15, 149.25, 149.36],
  ],
  [
    [-2371.0, 818.5],
    [-2382.0, 807.8],
    [-2382.8, 792.5],
    [149.28, 149.0, 148.95, 149.05, 149.2],
  ],
  [
    [-2370.8, 792.1],
    [-2366.5, 787.9],
    [-2359.2, 787.6],
    [149.65, 149.66, 149.73, 149.85, 149.91],
  ],
  [
    [-2374.2, 790.6],
    [-2367.4, 784.1],
    [-2357.9, 784.4],
    [149.5, 149.64, 149.75, 149.9, 150.01],
  ],
  [
    [-2377.6, 789.3],
    [-2369.3, 781.3],
    [-2356.6, 780.9],
    [149.42, 149.57, 149.79, 149.98, 150.13],
  ],
  [
    [-2380.9, 788.0],
    [-2370.7, 778.1],
    [-2355.3, 777.5],
    [149.4, 149.55, 149.79, 150.01, 150.19],
  ],
  [
    [-2377.2, 777.6],
    [-2366.1, 772.7],
    [-2354.1, 774.1],
    [149.6, 149.78, 149.95, 150.11, 150.2],
  ],
  [
    [-2374.8, 771.9],
    [-2369.3, 769.7],
    [-2363.3, 769.0],
    [149.71, 149.77, 149.81, 149.89, 149.92],
  ],
  [
    [-2355.8, 809.1],
    [-2352.1, 809.0],
    [-2349.4, 806.6],
    [150.79, 150.86, 150.98, 151.04, 151.1],
  ],
  [
    [-2356.8, 812.4],
    [-2351.1, 812.5],
    [-2345.9, 807.9],
    [150.72, 150.87, 151.02, 151.17, 151.22],
  ],
  [
    [-2358.4, 815.8],
    [-2349.9, 815.7],
    [-2342.7, 809.4],
    [150.65, 150.82, 151.04, 151.25, 151.44],
  ],
  [
    [-2359.6, 819.1],
    [-2348.8, 819.2],
    [-2339.7, 811.4],
    [150.53, 150.8, 151.06, 151.37, 151.5],
  ],
  [
    [-2359.0, 822.9],
    [-2347.0, 822.0],
    [-2336.8, 813.6],
    [150.54, 150.83, 151.15, 151.45, 151.63],
  ],
  [
    [-2347.4, 801.9],
    [-2347.6, 798.5],
    [-2350.5, 795.1],
    [151.21, 151.24, 151.24, 151.21, 151.13],
  ],
  [
    [-2344.1, 803.1],
    [-2344.2, 797.0],
    [-2349.3, 791.8],
    [151.33, 151.41, 151.42, 151.35, 151.24],
  ],
  [
    [-2340.8, 804.5],
    [-2341.2, 795.1],
    [-2348.0, 788.5],
    [151.54, 151.59, 151.61, 151.45, 151.25],
  ],
  [
    [-2337.2, 805.2],
    [-2338.0, 793.3],
    [-2346.7, 785.1],
    [151.72, 151.81, 151.79, 151.64, 151.35],
  ],
  [
    [-2333.5, 805.8],
    [-2334.9, 791.5],
    [-2345.3, 781.7],
    [151.91, 152.0, 151.98, 151.81, 151.46],
  ],
  [
    [-2329.7, 795.8],
    [-2334.5, 785.0],
    [-2344.1, 778.3],
    [152.13, 152.16, 152.05, 151.82, 151.52],
  ],
  [
    [-2327.5, 790.4],
    [-2329.4, 786.1],
    [-2333.0, 781.6],
    [152.31, 152.28, 152.24, 152.2, 152.18],
  ],
];

const GAP = 0.76;
const MIDDLE: Plan = [-2361, 803];

/** Points at even steps round the circle through three. */
function round(a: Plan, b: Plan, c: Plan, gap: number): Plan[] {
  const [p, q] = [
    [b[0] - a[0], b[1] - a[1]],
    [c[0] - a[0], c[1] - a[1]],
  ];

  const d = 2 * (p[0] * q[1] - p[1] * q[0]);
  const [pp, qq] = [p[0] ** 2 + p[1] ** 2, q[0] ** 2 + q[1] ** 2];
  const x = a[0] + (q[1] * pp - p[1] * qq) / d;
  const y = a[1] + (p[0] * qq - q[0] * pp) / d;
  const radius = Math.hypot(a[0] - x, a[1] - y);
  const [from, by, to] = [a, b, c].map((v) => Math.atan2(v[1] - y, v[0] - x));

  const turn = (u: number, v: number) =>
    Math.atan2(Math.sin(v - u), Math.cos(v - u));

  const all = turn(from, by) + turn(by, to);
  const count = Math.max(1, Math.round((Math.abs(all) * radius) / gap));

  return Array.from({ length: count + 1 }, (_, i) => {
    const angle = from + (all * i) / count;

    return [x + Math.cos(angle) * radius, y + Math.sin(angle) * radius];
  });
}

/** The middle of the archway, and the way through it, as a unit vector. */
const ARCH: Plan = [-2371.3, 826.6];
const THROUGH: Plan = [0.358, -0.934];
const ARCH_GROUND = 148.8;

/** A block of the archway: across it from its middle, up, and through it. */
type Block = [across: [number, number], up: [number, number], deep: number];

const STEPS: [from: Plan, to: Plan] = [
  [-2357.75, 803.2],
  [-2355.85, 798.25],
];

const STEPS_GROUND = 150.4;

const services: Monument = {
  id: "northlandServicesSection",
  name: "the services' section of Karori Cemetery",
  site: Shore.site(MIDDLE),
  create() {
    const s = new Shore(MIDDLE);
    s.use(SLATE);

    for (const [from, by, to, ground] of ROWS) {
      const stones = round(from, by, to, GAP);

      stones.forEach(([e, n], i) => {
        const [a, b] = [stones[Math.max(i - 1, 0)], stones[i + 1] ?? [e, n]];
        const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const way = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
        const along = (i / (stones.length - 1)) * (ground.length - 1);
        const k = Math.min(Math.floor(along), ground.length - 2);
        const level = ground[k] + (ground[k + 1] - ground[k]) * (along - k);

        s.b.loft(
          [-0.15, 0.81].map((up) =>
            [
              [-0.19, -0.05],
              [0.19, -0.05],
              [0.19, 0.05],
              [-0.19, 0.05],
            ].map(([u, v]) =>
              s.at(
                [e + way[0] * u - way[1] * v, n + way[1] * u + way[0] * v],
                level,
                up
              )
            )
          )
        );
      });
    }

    const spot = (across: number, deep: number): Plan => [
      ARCH[0] - THROUGH[1] * across + THROUGH[0] * deep,
      ARCH[1] + THROUGH[0] * across + THROUGH[1] * deep,
    ];

    const at = (across: number, deep: number, up: number) =>
      s.at(spot(across, deep), ARCH_GROUND, up);

    const block = ([[left, right], [low, high], deep]: Block) =>
      s.b.loft(
        [low, high].map((up) => [
          at(left, -deep, up),
          at(right, -deep, up),
          at(right, deep, up),
          at(left, deep, up),
        ])
      );

    const [HALF, INNER, SPRINGS, TOP, DEEP] = [1.6, 0.62, 2.25, 3.85, 0.5];
    s.use(MARBLE);

    for (const side of [-1, 1]) {
      const pier = (near: number, far: number): [number, number] =>
        side > 0 ? [near, far] : [-far, -near];

      block([pier(INNER, HALF), [0.4, SPRINGS], DEEP]);
      block([pier(INNER - 0.08, HALF + 0.08), [-0.4, 0.4], DEEP + 0.08]);

      // The scroll at its foot: a roll on a block, and a bracket over it.
      block([pier(HALF, HALF + 0.52), [-0.4, 0.38], 0.3]);
      block([pier(HALF, HALF + 0.2), [0.9, 1.35], 0.24]);
      s.b.loft(
        [-0.28, 0.28].map((deep) =>
          Array.from({ length: 10 }, (_, i): Vec => {
            const angle = (i * Math.PI) / 5;

            return at(
              side * (HALF + 0.26 + Math.cos(angle) * 0.26),
              deep,
              0.64 + Math.sin(angle) * 0.26
            );
          })
        )
      );

      // The names are cut in these: they're left blank.
      s.use(PANEL);
      block([pier(INNER + 0.14, HALF - 0.14), [0.45, 2.1], DEEP + 0.03]);
      s.use(MARBLE);
    }

    const ring = Array.from({ length: 11 }, (_, i) => {
      const angle = Math.PI - (i * Math.PI) / 10;

      return [
        Math.cos(angle) * INNER,
        SPRINGS + Math.sin(angle) * INNER,
      ] as const;
    });

    // Over the opening in strips, each as wide as its bit of the arch.
    ring.slice(1).forEach(([right, high], i) => {
      const [left, low] = ring[i];
      s.b.loft(
        [-DEEP, DEEP].map((deep) => [
          at(left, deep, low),
          at(right, deep, high),
          at(right, deep, TOP),
          at(left, deep, TOP),
        ])
      );
    });

    for (const [near, far] of [
      [-HALF, -INNER],
      [INNER, HALF],
    ])
      block([[near, far], [SPRINGS, TOP], DEEP]);
    block([[-0.16, 0.16], [SPRINGS + INNER - 0.04, 3.5], DEEP + 0.09]);
    block([[-0.22, 0.22], [3.5, 3.57], DEEP + 0.14]);
    block([[-1.52, 1.52], [TOP, TOP + 0.12], DEEP - 0.06]);
    block([[-1.38, 1.38], [TOP + 0.12, TOP + 0.24], DEEP - 0.16]);

    // The white steps between the two rings.
    const [from, to] = STEPS;
    const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const out = [(from[1] - to[1]) / long, (to[0] - from[0]) / long];

    for (const k of [0, 1, 2]) {
      const shift = ([e, n]: Plan, by: number): Plan => [
        e - out[0] * by,
        n - out[1] * by,
      ];

      s.deck(
        [
          shift(from, -0.78 + k * 0.5),
          shift(to, -0.78 + k * 0.5),
          shift(to, 0.78),
          shift(from, 0.78),
        ],
        STEPS_GROUND,
        { foot: STEPS_GROUND - 0.4, up: 0.16 * (k + 1) },
        MARBLE
      );
    }

    return s.build();
  },
};

/** What's modelled by hand in Northland's parks. */
export const northlandModels: Monument[] = [services];
