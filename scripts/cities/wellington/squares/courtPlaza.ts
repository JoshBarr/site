import type { Plan } from "../../../../src/components/scene/port/wharfPlan";
import { beside, between, Shore, spaced } from "../monuments/shore";
import type { Monument } from "../monuments/types";
import {
  bench,
  bollard,
  type Ground,
  groundOf,
  hedge,
  laid,
  over,
  palings,
  shrubs,
  SOIL,
  list,
} from "./lambtonParts";

// Round the Supreme Court and the old High Court: the pools under the new
// building's bronze screen, the bollards in front of it, and the old one's two
// gardens and the strip along Whitmore Street, with their box hedges.
//
// They're off the council's aerial photo of 2025 and OpenStreetMap's outlines
// of the pools, hedges and fences. The architects call the pools shallow, and
// the building's own model (../civic/supremeCourt.ts) has the dark stone it
// stands on. No photo of their edges was to be had, so how high those are is a
// guess: the scene's ground climbs under them, and they're over that. What the
// fences and bollards look like is a guess too.

const ground = groundOf("courtPlaza");

const STONE = 0x4e4e4e;
const WATER = 0x2e2e2e;

/** The water along each side, from the corner nearest Lambton Quay. */
const POOLS: { outer: Plan[]; inner: Plan[]; level: number }[] = [
  {
    outer: [
      [-188.1, 659.8],
      [-165.6, 626.5],
    ],
    inner: [
      [-189.4, 659],
      [-167.1, 626],
    ],
    level: 2.58,
  },
  {
    outer: [
      [-190.8, 663.7],
      [-189.1, 661.3],
    ],
    inner: [
      [-192, 662.9],
      [-190.4, 660.5],
    ],
    level: 2.58,
  },
  {
    outer: [
      [-205, 602.1],
      [-226.5, 633.8],
    ],
    inner: [
      [-203.9, 602.9],
      [-225.3, 634.6],
    ],
    level: 2.35,
  },
  {
    outer: [
      [-227.8, 635.5],
      [-229.5, 638],
    ],
    inner: [
      [-226.6, 636.3],
      [-228.3, 638.8],
    ],
    level: 2.35,
  },
];

const BOLLARDS = spaced(
  [
    [-205.1, 655.1],
    [-216.6, 647.3],
  ],
  1.4
);

const courtPools: Monument = {
  id: "courtPools",
  name: "the Supreme Court's pools",
  site: Shore.site([-200, 634]),
  create() {
    const s = new Shore([-200, 634]);

    for (const { outer, inner, level } of POOLS) {
      const ring = [...outer, ...inner.toReversed()];
      s.deck(ring, level, {}, WATER);
      const [a, b] = outer;
      const [c, d] = inner;
      s.use(STONE);

      for (const line of [
        [a, b],
        [c, a],
        [b, d],
      ])
        s.bar(
          line,
          [-0.02, 0.28],
          [(i) => ground(line[i]) - 0.4, level],
          [0, 0.05]
        );
    }

    for (const p of BOLLARDS) bollard(s, p, ground(p));

    // The square pits of the trees on Ballance Street, and seats round one.
    for (const p of list<Plan>(
      [-225.6, 627.3],
      [-221.3, 620.6],
      [-216.8, 614.5],
      [-212.6, 608.3]
    )) {
      const [x, y] = [0.56, 0.83];

      const at = (u: number, v: number): Plan => [
        p[0] + x * u + y * v,
        p[1] - y * u + x * v,
      ];

      s.deck(
        [at(-0.7, -0.7), at(0.7, -0.7), at(0.7, 0.7), at(-0.7, 0.7)],
        (q) => ground(q) + 0.07,
        {},
        0x343434
      );
    }

    for (const line of list<[Plan, Plan]>(
      [
        [-212.5, 609.9],
        [-214, 608.6],
      ],
      [
        [-212.8, 606.4],
        [-211.1, 607.7],
      ]
    ))
      bench(s, line, ground(line[0]) + 0.05, { back: false, tone: 0x8a8a8a });

    return s.build();
  },
};

const box: Plan[] = [
  [-180.2, 565.2],
  [-175.2, 568.6],
  [-180.8, 575.6],
  [-185.2, 572.4],
  [-180.2, 565.2],
];

const highCourtGarden: Monument = {
  id: "highCourtGarden",
  name: "the old High Court's garden",
  site: Shore.site([-179, 570]),
  create() {
    const s = new Shore([-179, 570]);
    laid(s, box.slice(0, 4), over(ground, 0.06), SOIL);
    hedge(s, box, ground, 0.75, 0.75);

    // Roses, or something as small, in two rows.
    for (const t of [0.3, 0.7]) {
      const row: [Plan, Plan] = [
        between(box[0], box[1], t),
        between(box[3], box[2], t),
      ];

      shrubs(s, [between(...row, 0.12), between(...row, 0.9)], ground, {
        gap: 1.2,
        wide: 0.6,
        tall: 0.7,
        seed: 5 + t * 10,
      });
    }

    // The path's edge along the building.
    s.use(0x707070).bar(
      [
        [-181.4, 580.8],
        [-172.9, 568],
      ],
      [-0.1, 0.1],
      [2, 2.1],
      [0, 0.12]
    );
    palings(
      s,
      [
        [-163.9, 569.2],
        [-179, 559.1],
        [-189.8, 575.1],
      ],
      ground
    );

    return s.build();
  },
};

const gravel: Plan[] = [
  [-167.4, 624.4],
  [-171.6, 621.2],
  [-166.7, 613.6],
  [-163.1, 615.8],
  [-161.9, 616.4],
];

const whitmoreBeds: Monument = {
  id: "whitmoreBeds",
  name: "the old High Court's beds on Whitmore Street",
  site: Shore.site([-153, 606]),
  create() {
    const s = new Shore([-153, 606]);
    const top: Ground = over(ground, 0.06, 0.8);

    laid(s, gravel, top, 0x646464);
    shrubs(
      s,
      [
        [-170.4, 621],
        [-166.6, 615.2],
      ],
      ground,
      { gap: 1.5, seed: 21, wide: 1 }
    );
    shrubs(
      s,
      [
        [-168.6, 622.2],
        [-164.6, 616.2],
      ],
      ground,
      { gap: 1.5, seed: 22, wide: 1 }
    );

    for (const line of list<Plan[]>(
      [
        [-166.4, 624.2],
        [-161.7, 617.1],
      ],
      [
        [-164.9, 624.6],
        [-160.2, 617.5],
      ],
      [
        [-151.9, 601.6],
        [-145.4, 592.1],
        [-141.1, 585.9],
      ],
      [
        [-150.6, 602.8],
        [-144, 593.1],
        [-139.6, 586.7],
      ]
    ))
      hedge(s, line, ground, 0.8, 0.8);

    for (const [line, seed] of list<[Plan[], number]>(
      [
        [
          [-155.6, 602.3],
          [-153.3, 606.6],
        ],
        23,
      ],
      [
        [
          [-154.7, 598],
          [-152.8, 600.6],
        ],
        24,
      ],
      [
        [
          [-160.6, 614.9],
          [-158, 612.3],
        ],
        25,
      ]
    ))
      shrubs(s, line, ground, { gap: 1, seed, wide: 1 });

    for (const line of list<Plan[]>(
      [
        [-153.3, 602.2],
        [-150.3, 604.2],
        [-138.4, 586.7],
        [-141.3, 584.7],
      ],
      [
        [-161.3, 615.3],
        [-159, 616.9],
        [-165.4, 626.2],
      ]
    ))
      palings(s, beside(line, 0), ground);

    return s.build();
  },
};

export const courtPlaza: Monument[] = [
  courtPools,
  highCourtGarden,
  whitmoreBeds,
];
