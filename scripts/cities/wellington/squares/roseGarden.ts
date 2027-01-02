import type { Vec } from "../../../../src/components/scene/models/builder";
import type { Plan } from "../../../../src/components/scene/port/wharfPlan";
import { beside, chance, Shore, spaced } from "../monuments/shore";
import type { Monument } from "../monuments/types";
import { bench, finer, hedge } from "./courtenayParts";
import { SQUARE_PLANS } from "./plans";
import GROUND from "./roseGround.json";

// The Lady Norwood Rose Garden, in front of Begonia House: a round lawn in
// quarters with a pool in the middle of it, and a pergola all the way round.
//
// Where everything is comes off the council's aerial photo of 2025, and how
// high the pergola is off its lidar. Its brick piers, timbers and lamps, the
// clipped hedges and the fountain's bowls are off a photo from over the gate
// that's some years older. The paving and the soil are in plans/roseGarden, as
// are the beds, which the gardens layer plants (scripts/gardens), and whatever
// has a stem: a small tree stands in for each climbing rose and standard.
// Guessed: how deep the pool is, how high each of the fountain's bowls is, and
// which piers have a rose up them.

const { west, north, step, rows } = GROUND.garden;

/** The drawn ground, before it's exaggerated, m. */
function ground([e, n]: Plan) {
  const x = Math.min(Math.max((e - west) / step, 0), rows[0].length - 1.001);
  const y = Math.min(Math.max((north - n) / step, 0), rows.length - 1.001);
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const [s, t] = [x - i, y - j];
  const row = (k: number) => rows[k][i] * (1 - s) + rows[k][i + 1] * s;

  return (row(j) * (1 - t) + row(j + 1) * t) / 100;
}

/** The fountain, which everything's round. */
const MIDDLE: Plan = [-816.07, 591.64];

const BRICK = 0x6e6e6e;
const TIMBER = 0x7e7e7e;
const LAMP = 0xd6d6d6;
const STONE = 0xa2a2a2;
const WATER = 0x242424;
const BOX = 0x4e4e4e;

/** The climbers, standards and small trees, which the trees layer draws. */
const TREES = SQUARE_PLANS.find(([id]) => id === "roseGarden")?.[1].trees ?? [];

/** A wider crown than this, m, is a tree's and not a rose's. */
const ROSE = 1.38;
const PETALS = [0xc4c4c4, 0x9a9a9a, 0xd8d8d8];

const polar = (radius: number, degrees: number): Plan => {
  const angle = (degrees * Math.PI) / 180;

  return [
    MIDDLE[0] + Math.cos(angle) * radius,
    MIDDLE[1] + Math.sin(angle) * radius,
  ];
};

const arc = (radius: number, from: number, to: number) => {
  const count = Math.ceil(Math.abs(to - from) / 4);

  return Array.from({ length: count + 1 }, (_, i) =>
    polar(radius, from + ((to - from) * i) / count)
  );
};

/** The pergola, in its two lengths either side of the gate from the car park. */
const PERGOLA: Plan[][] = [
  [[-859.9, 579.4], ...arc(36.1, 182, 57.2)],
  [
    ...arc(36.1, 48.4, -33),
    [-788.8, 568.2],
    [-794.1, 562.9],
    [-800.6, 559.3],
    [-807.4, 557.1],
    [-814.9, 546.4],
  ],
];

const BEAM = 2.75;
const APART = 3.5;

/** A ring of a lathed shape, `up` over the ground at `h`. */
const turned = (
  s: Shore,
  at: Plan,
  h: number,
  shape: readonly (readonly [radius: number, up: number])[],
  sides = 20
) => {
  s.b.loft(
    shape.map(([radius, up]) =>
      Array.from({ length: sides }, (_, i): Vec => {
        const angle = (i / sides) * Math.PI * 2;

        return s.at(
          [at[0] + Math.cos(angle) * radius, at[1] + Math.sin(angle) * radius],
          h,
          up
        );
      })
    )
  );
};

/** Each pier, which way the pergola goes there, and what's the next one. */
const PIERS = PERGOLA.map((line) => {
  const all = spaced(line, APART);

  return all.map((at, i) => {
    const [a, b] = [all[Math.max(i - 1, 0)], all[i + 1] ?? at];
    const way: Plan = [b[0] - a[0], b[1] - a[1]];

    return { at, way, next: all.at(i + 1) };
  });
});

const pergola: Monument = {
  id: "roseGardenPergola",
  name: "the Lady Norwood Rose Garden's pergola",
  site: Shore.site(MIDDLE),
  create() {
    const s = new Shore(MIDDLE);

    for (const [k, line] of PERGOLA.entries()) {
      for (const [i, { at, way, next }] of PIERS[k].entries()) {
        const h = ground(at);
        s.use(BRICK).post(at, h - 0.3, BEAM + 0.2, 0.46, way);

        // A lamp over every other gap: a white dish on a stalk.
        if (i % 2 === 0 || !next) continue;

        const mid: Plan = [(at[0] + next[0]) / 2, (at[1] + next[1]) / 2];

        turned(
          s.use(LAMP),
          mid,
          ground(mid),
          [
            [0.05, BEAM],
            [0.07, BEAM + 0.24],
            [0.36, BEAM + 0.37],
            [0.12, BEAM + 0.46],
          ],
          9
        );
      }

      // Two timbers on the piers, and short ones over them.
      const fine = finer(line, 2);
      const h = fine.map(ground);

      for (const side of [-0.3, 0.3])
        s.use(TIMBER).bar(
          fine,
          [side - 0.04, side + 0.04],
          [(i) => h[i], (i) => h[i]],
          [BEAM - 0.12, BEAM + 0.1]
        );
      const over = spaced(line, 0.95);
      const [left, right] = [beside(over, -0.52), beside(over, 0.52)];

      for (const i of over.keys()) {
        const level = ground(over[i]);
        s.beam(
          s.at(left[i], level, BEAM + 0.14),
          s.at(right[i], level, BEAM + 0.14),
          0.07,
          0.1
        );
      }
    }

    return s.build();
  },
};

/**
 * The flowers on the climbing roses, up about half of the piers, and on the
 * standards in the outer beds.
 */
const blooms: Monument = {
  id: "roseGardenBlooms",
  name: "the Lady Norwood Rose Garden's climbing roses",
  site: Shore.site(MIDDLE),
  create() {
    const s = new Shore(MIDDLE);
    const any = chance(4127);

    for (const [east, north, level, tall, radius] of TREES) {
      if (radius > ROSE) continue;

      // Its leaves are over the top two thirds of it.
      const reach = [radius, tall / 3];
      const heart = s.at([east, north], level, tall - reach[1]);

      for (let i = 0; i < 12 + radius * 16; i++) {
        const angle = any() * Math.PI * 2;
        const up = any() * 1.7 - 0.75;
        const wide = Math.sqrt(1 - up * up) * 0.92;
        const [x, z] = [Math.cos(angle) * wide, Math.sin(angle) * wide];
        const long = Math.hypot(x, z);

        const p = [
          heart[0] + x * reach[0],
          heart[1] + up * reach[1] * 0.92,
          heart[2] + z * reach[0],
        ];

        const size = 0.05 + any() * 0.035;

        // It faces out from the middle, leaning back as it's further up.
        const petal = (corner: number): Vec => {
          const a = (corner * Math.PI * 2) / 5 + angle;
          const [c, d] = [Math.cos(a) * size, Math.sin(a) * size];

          return [
            p[0] - (z / long) * c - (x / long) * up * d,
            p[1] + wide * d,
            p[2] + (x / long) * c - (z / long) * up * d,
          ];
        };

        s.use(PETALS[Math.floor(any() * PETALS.length)]).b.polygon(
          heart,
          [0, 1, 2, 3, 4].map(petal)
        );
      }
    }

    return s.build();
  },
};

const fountain: Monument = {
  id: "roseGardenFountain",
  name: "the Lady Norwood Rose Garden's fountain",
  site: Shore.site(MIDDLE),
  create() {
    const s = new Shore(MIDDLE);
    const h = ground(MIDDLE);

    // The paving's up to 0.15 m higher round the pool than in the middle of it.
    turned(
      s.use(STONE),
      MIDDLE,
      h,
      [
        [4.9, -0.3],
        [4.9, 0.34],
        [4.82, 0.4],
        [4.52, 0.4],
        [4.48, 0.36],
        [4.48, -0.3],
      ],
      48
    );
    s.deck(arc(4.5, 0, 360).slice(0, -1).toReversed(), h, { up: 0.29 }, WATER);

    turned(s.use(0x868686), MIDDLE, h, [
      [0.85, 0.1],
      [0.85, 0.42],
      [0.5, 0.52],
      [0.3, 0.68],
      [0.24, 0.95],
      [0.34, 1.1],
      [0.9, 1.26],
      [1.28, 1.5],
      [1.34, 1.52],
      [1.26, 1.5],
      [0.3, 1.38],
      [0.18, 1.6],
      [0.16, 1.9],
      [0.24, 2],
      [0.62, 2.16],
      [0.76, 2.28],
      [0.7, 2.28],
      [0.18, 2.2],
      [0.12, 2.5],
      [0.2, 2.6],
      [0.02, 2.82],
    ]);

    for (const [radius, up] of [
      [1.2, 1.48],
      [0.66, 2.265],
    ])
      turned(s.use(WATER), MIDDLE, h, [
        [radius, up - 0.02],
        [radius - 0.05, up],
      ]);

    return s.build();
  },
};

/** Down the middle of each clipped hedge outside the pergola. */
const HEDGES: Plan[][] = [
  // Round the two beds by the north gate, and behind them.
  [
    [-825.7, 639.7],
    [-833.6, 629.1],
    [-832.8, 628.3],
    [-829, 630.1],
    [-823.9, 631.2],
    [-824.9, 639.7],
    [-825.7, 639.7],
  ],
  [
    [-843.2, 616.7],
    [-834.8, 628.2],
    [-833.2, 626.6],
    [-831, 627.8],
    [-827.3, 629],
    [-823.5, 629.7],
    [-823, 627.6],
  ],
  [
    [-821.2, 639.7],
    [-820.2, 631.8],
    [-818, 632.1],
    [-815.3, 632.2],
    [-810.9, 631.7],
    [-810.4, 632.4],
    [-820.6, 639.7],
    [-821.2, 639.7],
  ],
  [
    [-819.8, 628.4],
    [-820, 630.3],
    [-817, 630.6],
    [-813.3, 630.4],
    [-810.2, 630.3],
    [-809.2, 631.3],
    [-800.8, 625.2],
  ],
  // And by the one to the east.
  [
    [-788.1, 615.9],
    [-780.6, 610.5],
    [-781.1, 608.5],
    [-779.9, 604.5],
    [-778.5, 599.4],
    [-779.8, 598.8],
  ],
  [
    [-779.1, 608.6],
    [-776.9, 599.5],
    [-768.9, 600.5],
    [-768.7, 601.1],
    [-778.8, 608.7],
    [-779.1, 608.6],
  ],
  [
    [-777.7, 595.6],
    [-777.2, 592],
    [-777.5, 586.5],
    [-775.7, 585.6],
    [-784.4, 572.7],
  ],
  [
    [-775.8, 595.8],
    [-768.3, 596.7],
    [-775.2, 586.3],
    [-776.2, 586.9],
    [-775.7, 591.2],
    [-775.8, 595.8],
  ],
];

/**
 * The tall clipped hedges inside the pergola, by which way round from the
 * fountain each starts and ends. There's a gap behind every pier.
 */
const INNER = (
  [
    [177, 151],
    [135, 100],
    [88, 61],
    [48, 10],
    [-1, -26],
  ] as const
).flatMap(([from, to]) =>
  PIERS.flat().flatMap(({ at, next }) => {
    if (!next) return [];

    const [a, b] = [at, next].map(
      ([e, n]) =>
        Math.round(
          (Math.atan2(n - MIDDLE[1], e - MIDDLE[0]) * 1800) / Math.PI
        ) / 10
    );

    const [start, end] = [Math.min(a - 0.4, from), Math.max(b + 0.4, to)];

    return start - end > 1.5 ? [arc(34.25, start, end)] : [];
  })
);

/** Each seat along a path, by how far out it is, and which side it's on. */
const SEATS: [path: number, out: number, side: 1 | -1][] = [
  [142.9, 11.2, -1],
  [142.9, 17.2, 1],
  [142.9, 25.6, -1],
  [142.9, 29.8, 1],
  [52.9, 11.3, -1],
  [52.9, 18.2, 1],
  [52.9, 25.2, -1],
  [52.9, 30.7, 1],
  [-35, 10.4, 1],
  [-35, 16.6, -1],
  [-35, 25.6, 1],
  [-35, 29.2, -1],
  [-126.5, 10.9, 1],
  [-126.5, 13.9, -1],
  [-126.5, 22.3, 1],
  [-126.5, 25.4, -1],
];

const hedges: Monument = {
  id: "roseGardenHedges",
  name: "the Lady Norwood Rose Garden's hedges and seats",
  site: Shore.site(MIDDLE),
  create() {
    const s = new Shore(MIDDLE);

    for (const line of HEDGES) hedge(s, line, ground, [0.6, 0.7], BOX);

    for (const line of INNER) hedge(s, line, ground, [1.5, 1.25], BOX);

    for (const [path, out, side] of SEATS) {
      const angle = (path * Math.PI) / 180;
      const [x, y] = [Math.cos(angle), Math.sin(angle)];

      // Its back's on the left as it goes, and so to the lawn.
      const at = (along: number): Plan => [
        MIDDLE[0] + x * (out + along * side) - y * 1.3 * side,
        MIDDLE[1] + y * (out + along * side) + x * 1.3 * side,
      ];

      bench(s, at(-1.1), at(1.1), ground, { tone: 0x505050 });
    }

    return s.build();
  },
};

export const roseGarden: Monument[] = [pergola, blooms, fountain, hedges];
