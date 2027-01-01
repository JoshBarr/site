import type { Plan } from "../../../../src/components/scene/port/wharfPlan";
import { chance, Shore } from "../monuments/shore";
import type { Monument } from "../monuments/types";
import {
  bikeStands,
  bollards,
  boomLamp,
  box,
  cabbageTree,
  edge,
  groundOf,
  planting,
  raisedBed,
  rectangle,
  table,
  tuft,
  runs,
  spots,
} from "./courtenayParts";

// The east end of Courtenay Place: the plaza outside the Embassy, round the
// Tripod (../monuments/tripod.ts), and the seating where the parking was across
// the road from it.
//
// Where everything is, and the paving (plans/courtenayEast.json), is off the
// council's aerial photo of 2025. The bed's curved wall and its cabbage tree
// are from a street photo of April 2025 and two on Wikimedia Commons. Those
// show its wall about waist high. Guessed: how high the ledge inside it is,
// and the heights across the road, where the tables are as the aerial has
// them, plain, and the festoons over them are left out.

const PLAZA: Plan = [317, -942];
const ground = groundOf("embassy");

/** The bed along the kerb: its outside from the west, then its inside back. */
const BED: Plan[] = [
  [313.6, -935.5],
  [316, -934.9],
  [318.6, -934.75],
  [321, -935.1],
  [323.4, -935.9],
  [325.6, -937.1],
  [327.5, -938.7],
  [329, -940.7],
  [328, -942],
  [326.2, -940.6],
  [324, -939.1],
  [321.4, -937.7],
  [318.6, -936.6],
  [316, -935.9],
];

/** The ledge inside the bed, and the seats on it. */
const LEDGE: Plan[] = [
  [312.6, -936.45],
  [315, -936],
  [317.6, -936.7],
  [320.4, -937.7],
  [323, -938.9],
  [325.4, -940.5],
  [327.3, -942.1],
  [326.8, -943],
  [324.6, -941.3],
  [322.2, -939.7],
  [319.4, -938.4],
  [316.2, -937.4],
];

const SEATS: [from: Plan, to: Plan][] = [
  [
    [316.1, -936.75],
    [318, -937.35],
  ],
  [
    [320.9, -938.35],
    [322.7, -939.2],
  ],
  [
    [324, -940],
    [325.6, -941.2],
  ],
];

const plaza: Monument = {
  id: "embassyPlaza",
  name: "the plaza outside the Embassy Theatre",
  site: Shore.site(PLAZA),
  create() {
    const s = new Shore(PLAZA);
    const any = chance(5);

    raisedBed(s, BED, ground, {
      high: 0.85,
      wide: 0.28,
      tone: 0x7c7c7c,
      gap: 0.75,
      tall: 0.55,
      share: 0.7,
      tones: [0x505050, 0x626262, 0x6e6e6e],
      seed: 12,
    });

    for (const p of spots(
      [316.2, -935.5],
      [319.5, -935.9],
      [324.6, -937.8],
      [326.9, -939.6]
    )) {
      s.use(0x4e4e4e);
      tuft(s, s.at(p, ground(p), 0.72), [1.15, 0.45], 16, any);
    }

    cabbageTree(s, [321.8, -936.5], ground([321.8, -936.5]) + 0.6, 4.6, 8);

    s.deck(LEDGE, ground, { up: 0.42, foot: (p) => ground(p) - 0.2 }, 0x565656);

    for (const [from, to] of SEATS) {
      const way: Plan = [to[0] - from[0], to[1] - from[1]];
      const mid: Plan = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2];
      box(s, rectangle(mid, way, [2.1, 0.62]), ground, [0.3, 0.52], 0x989898);
    }

    bollards(
      s,
      [
        [310.9, -937.4],
        [308.4, -940.8],
        [306.8, -944.2],
        [306, -946],
      ],
      ground,
      { tall: 0.95, radius: 0.075, tone: 0x444444 }
    );

    for (const [a, c] of runs(
      [
        [310.9, -939.2],
        [310.1, -939.5],
      ],
      [
        [310.4, -940.3],
        [309.6, -940.6],
      ],
      [
        [309.9, -941.4],
        [309.1, -941.7],
      ],
      [
        [308.6, -944.5],
        [307.8, -944.8],
      ]
    ))
      bikeStands(s, a, c, 1, ground);

    box(
      s,
      rectangle([307.4, -942.5], [0.4, 0.92], [0.55, 0.55]),
      ground,
      [-0.1, 1.15],
      0x484848
    );
    boomLamp(s, [329.2, -939.1], [325.6, -940.5], ground);

    return s.build();
  },
};

const street = groundOf("parklet");
const ACROSS: Plan = [320, -911];

/** Along the kerb, and the way the bays lean. */
const KERB: Plan = [0.958, -0.287];
const LEAN: Plan = [0.72, 0.69];

/** The boxes along the front, with a table on each. */
const FRONT: Plan[] = [
  [311.5, -910.6],
  [315.1, -911.6],
  [318.3, -912.45],
];

const outdoors: Monument = {
  id: "embassyParklet",
  name: "the outdoor seating across Courtenay Place from the Embassy",
  site: Shore.site(ACROSS),
  create() {
    const s = new Shore(ACROSS);

    const deck: Plan[] = [
      [309.4, -910.4],
      [312.9, -906.9],
      [323.4, -909.4],
      [319.9, -913.7],
    ];

    const up = Math.max(...deck.map(street)) + 0.04;
    s.deck(deck, up, { up: 0.1, foot: up - 0.3, side: 0x5a5a5a }, 0x4c4c4c);

    // The planters at each end, brick paths beside them, and along the front.
    for (const [from, to] of runs(
      [
        [308.2, -910.6],
        [311.9, -906.7],
      ],
      [
        [320.6, -914],
        [324.6, -909.8],
      ]
    ))
      edge(s, [from, to], street, { wide: 0.9, tall: 0.16, tone: 0x6e6e6e });

    edge(
      s,
      [
        [308.9, -911.1],
        [320, -914.2],
      ],
      street,
      {
        wide: 0.55,
        tall: 0.75,
        tone: 0x4a4a4a,
      }
    );

    for (const p of FRONT)
      table(s, [p[0] + 0.1, p[1] + 0.15], KERB, () => up, {
        size: [2.5, 0.7],
        tall: 0.95,
        lift: 0.1,
      });

    for (const p of spots([312.7, -908.3], [321.5, -910.7]))
      table(s, p, LEAN, () => up, { size: [2.1, 1], benches: true, lift: 0.1 });

    // The bar at the corner's: a low box round high tables.
    edge(
      s,
      [
        [322.6, -914.2],
        [334.6, -917],
        [336.6, -913.4],
      ],
      street,
      { wide: 0.5, tall: 0.62, tone: 0x545454 }
    );

    for (const [i, p] of spots(
      [325.2, -912],
      [328.1, -912.5],
      [330.9, -913.3],
      [324.2, -913.4],
      [327, -914.1],
      [329.8, -914.9]
    ).entries())
      table(s, p, i < 3 ? LEAN : KERB, street, {
        size: [1.7, 0.7],
        tall: 1.05,
      });

    for (const p of spots(
      [323.2, -914],
      [326.5, -914.9],
      [330.5, -915.8],
      [334.4, -916.6]
    ))
      planting(s, rectangle(p, KERB, [1.3, 0.9]), street, {
        gap: 0.7,
        tall: 0.5,
        lift: 0.55,
        tones: [0x3a3a3a, 0x444444, 0x4e4e4e],
        leaves: 9,
        seed: 3,
      });

    // A round seat on legs about the tree at the corner.
    const tree: Plan = [338, -912];
    const h = street(tree);

    const ring = (r: number, y: number) =>
      Array.from({ length: 14 }, (_, i) => {
        const turn = (i / 14) * Math.PI * 2;

        return s.at(
          [tree[0] + Math.cos(turn) * r, tree[1] + Math.sin(turn) * r],
          h,
          y
        );
      });

    s.use(0x8e8e8e).b.loft(
      [ring(0.45, 0.72), ring(0.8, 0.72), ring(0.8, 0.77), ring(0.45, 0.77)],
      { caps: false }
    );
    s.use(0x666666);
    s.b.sides = 5;

    for (const i of [0, 3, 7, 10])
      s.b.cylinder(ring(0.7, -0.1)[i], ring(0.7, 0.72)[i], 0.03);

    return s.build();
  },
};

export const courtenayEast: Monument[] = [plaza, outdoors];
