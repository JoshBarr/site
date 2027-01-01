import type { Plan } from "../../../../src/components/scene/port/wharfPlan";
import { between, chance, Shore } from "../monuments/shore";
import type { Monument } from "../monuments/types";
import { dome, edge, groundOf, hedge } from "./courtenayParts";

// The walled garden behind the buildings west of Taranaki Street, which nobody
// sees but from above: four beds of box hedges and topiary round a pool, a
// rill, and a tennis court behind a tall hedge.
//
// Its shapes are off the council's aerial photo of 2025, and the heights of
// the hedges and the topiary off the lidar; the paving and the court's lines
// are in plans/formalGarden. Guessed: how high the court's wall and the pools'
// rims stand. The glazed walks down two sides are the council's own blocks.

const ground = groundOf("formalGarden");

/** The beds' soil, over the mounds the ground has there, m. */
const SOIL = 5.64;
const soil = () => SOIL;
const PALE = 0xb4b4b4;
const BOX = 0x505050;

type Filling = "tall" | "one" | "three" | "four";

interface Bed {
  ring: Plan[];
  /** Its corner that's furthest north, and how far its two sides go. */
  corner: Plan;
  along: Plan;
  down: Plan;
  /** Which quarter is by the pool, and has its corner off. */
  open: [number, number];
  /** What's in each quarter: two along, then the two below. */
  quarters: [Filling, Filling, Filling, Filling];
}

const BEDS: Bed[] = [
  {
    ring: [
      [-73.7, -937.7],
      [-64.9, -941.5],
      [-67.5, -947.5],
      [-69, -947.8],
      [-70.15, -948.5],
      [-70.7, -949.1],
      [-77.5, -946.15],
    ],
    corner: [-73.7, -937.7],
    along: [8.8, -3.8],
    down: [-3.8, -8.45],
    open: [1, 1],
    quarters: ["three", "three", "tall", "one"],
  },
  {
    ring: [
      [-60.9, -943.35],
      [-52.15, -947.3],
      [-56, -955.8],
      [-62.8, -952.7],
      [-62.9, -951],
      [-63.6, -949.2],
    ],
    corner: [-60.9, -943.35],
    along: [8.75, -3.95],
    down: [-3.85, -8.5],
    open: [0, 1],
    quarters: ["tall", "tall", "one", "four"],
  },
  {
    ring: [
      [-78.3, -948.1],
      [-71.6, -951.15],
      [-71.6, -952.1],
      [-71.3, -953.5],
      [-70.7, -954.6],
      [-73.2, -960.3],
      [-82, -956.35],
    ],
    corner: [-78.3, -948.1],
    along: [8.8, -3.95],
    down: [-3.7, -8.25],
    open: [1, 0],
    quarters: ["tall", "one", "three", "tall"],
  },
  {
    ring: [
      [-63.7, -954.7],
      [-56.9, -957.8],
      [-60.5, -966],
      [-69.4, -962],
      [-66.85, -956.35],
      [-65.15, -955.85],
    ],
    corner: [-65.8, -953.8],
    along: [8.9, -4],
    down: [-3.6, -8.2],
    open: [0, 0],
    quarters: ["one", "tall", "three", "tall"],
  },
];

const BEDS_AT: Plan = [-66, -951.5];

const beds: Monument = {
  id: "formalGardenBeds",
  name: "the formal garden's beds",
  site: Shore.site(BEDS_AT),
  clear: 20,
  create() {
    const s = new Shore(BEDS_AT);
    const any = chance(881);

    for (const { ring, corner, along, down, open, quarters } of BEDS) {
      s.deck(ring, SOIL, {}, 0x3c3c3c);
      s.use(PALE).bar(
        [...ring, ring[0], ring[1]],
        [-0.15, 0.15],
        [() => 5, soil],
        [0, 0.1]
      );

      for (const [i, filling] of quarters.entries()) {
        const [x, y] = [i % 2, Math.floor(i / 2)];

        const at = (u: number, v: number): Plan => {
          const [a, b] = [0.27 + 0.46 * x + u, 0.27 + 0.46 * y + v];

          return [
            corner[0] + along[0] * a + down[0] * b,
            corner[1] + along[1] * a + down[1] * b,
          ];
        };

        const half = 0.19;
        const cut = open[0] === x && open[1] === y;

        const corners: [number, number][] = [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ];

        // The corner by the pool is cut off on the slant.
        const box = corners.flatMap(([u, v], k): Plan[] => {
          const inner = cut && u === (x ? 1 : -1) && v === (y ? 1 : -1);

          if (!inner) return [at(u * half, v * half)];

          const [before, after] = [
            corners[(k + 3) % 4],
            corners[(k + 1) % 4],
          ].map(([a, b]) =>
            between(at(u * half, v * half), at(a * half, b * half), 0.42)
          );

          return [before, after];
        });

        hedge(s, [...box, box[0], box[1]], soil, [0.42, 0.42], BOX);

        if (filling === "tall")
          dome(s, at(0, 0), SOIL, [1.4, 2.9], 0x464646, any, 0.16);

        if (filling === "one")
          dome(s, at(0, 0), SOIL, [0.95, 1.7], 0x707070, any);

        if (filling === "three") {
          dome(s, at(-0.04, 0.02), SOIL, [0.75, 1.15], 0x424242, any, 0.25);

          for (const [u, v] of [
            [0.09, -0.09],
            [0.09, 0.09],
            [-0.08, -0.11],
          ])
            dome(s, at(u, v), SOIL, [0.46, 0.9], 0x626262, any);
        }

        if (filling === "four")
          for (const [u, v] of corners)
            dome(s, at(u * 0.09, v * 0.09), SOIL, [0.5, 0.9], 0x5a5a5a, any);
      }
    }

    return s.build();
  },
};

/** The clipped hedges as tall as a person: along the court, and to the east. */
const HEDGES: [from: Plan, to: Plan, wide: number, tall: number][] = [
  [[-73, -935], [-68.5, -937.1], 1.5, 1.75],
  [[-66.9, -938], [-57.7, -941.9], 1.5, 1.8],
  [[-56.2, -942.6], [-52.1, -944.5], 1.5, 1.8],
  [[-46.2, -941], [-53.9, -956.6], 1.4, 1.9],
  [[-54.9, -958.9], [-59.1, -969.4], 1.5, 1.9],
  [[-83.8, -960.7], [-75.5, -964.5], 0.9, 1],
  [[-71.2, -966.3], [-62.6, -970], 0.9, 1],
];

/** The court's wall, in the lengths between its gates. */
const WALLS: [from: Plan, to: Plan][] = [
  [
    [-72.1, -933.7],
    [-67.9, -935.9],
  ],
  [
    [-66.5, -936.7],
    [-57.1, -940.8],
  ],
  [
    [-55.7, -941.5],
    [-50.8, -943.6],
  ],
];

/** The two stepped beds at the south end. */
const STEPPED: Plan[][] = [
  [
    [-83, -958.4],
    [-81.4, -959.1],
    [-81.6, -959.7],
    [-79.6, -960.65],
    [-79.4, -960.1],
    [-77.85, -960.8],
    [-78.1, -961.3],
    [-76.1, -962.2],
    [-75.85, -961.6],
    [-74.2, -962.5],
    [-74.8, -963.85],
    [-83.6, -959.9],
  ],
  [
    [-70.35, -964.15],
    [-68.6, -964.9],
    [-68.9, -965.4],
    [-66.9, -966.3],
    [-66.7, -965.8],
    [-65.3, -966.4],
    [-65.5, -966.9],
    [-63.5, -967.9],
    [-63.2, -967.3],
    [-61.6, -968.1],
    [-62.3, -969.5],
    [-70.9, -965.6],
  ],
];

const POOLS: [middle: Plan, radius: number][] = [
  [[-67.25, -951.9], 1.05],
  [[-72.25, -963.1], 0.65],
];

const RILL: [Plan, Plan] = [
  [-67.7, -952.9],
  [-71.9, -962.3],
];

const NET: [Plan, Plan] = [
  [-62.6, -936.5],
  [-57.2, -924.9],
];

const WALLS_AT: Plan = [-66, -946];

const walls: Monument = {
  id: "formalGardenWalls",
  name: "the formal garden's hedges, pools and court",
  site: Shore.site(WALLS_AT),
  create() {
    const s = new Shore(WALLS_AT);

    for (const [from, to, wide, tall] of HEDGES)
      hedge(s, [from, to], ground, [wide, tall], 0x4c4c4c);

    for (const [from, to] of WALLS)
      edge(s, [from, to], ground, { wide: 0.3, tall: 0.6, tone: PALE });

    for (const ring of STEPPED) {
      s.deck(ring, ground, { up: 0.16 }, 0x484848);
      edge(s, ring, ground, {
        wide: 0.25,
        tall: 0.3,
        tone: PALE,
        closed: true,
      });
    }

    for (const [[e, n], radius] of POOLS) {
      const ring = (r: number) =>
        Array.from({ length: 14 }, (_, i): Plan => {
          const angle = (i / 14) * Math.PI * 2;

          return [e + Math.cos(angle) * r, n + Math.sin(angle) * r];
        });

      const h = ground([e, n]);
      s.deck(ring(radius), h, { up: 0.2 }, 0x2c2c2c);
      edge(s, ring(radius), () => h, {
        wide: 0.2,
        tall: 0.32,
        tone: 0x8e8e8e,
        closed: true,
      });
    }

    s.use(0x2c2c2c).bar(
      RILL,
      [-0.25, 0.25],
      [(i) => ground(RILL[i]), (i) => ground(RILL[i])],
      [-0.1, 0.1]
    );

    for (const side of [-0.38, 0.38])
      s.use(0xa0a0a0).bar(
        RILL,
        [side - 0.13, side + 0.13],
        [(i) => ground(RILL[i]), (i) => ground(RILL[i])],
        [-0.1, 0.2]
      );

    // The court's net on its two posts.
    const level = Math.max(...NET.map(ground));
    s.use(0x5a5a5a).bar(
      NET,
      [-0.015, 0.015],
      [() => level, () => level],
      [0.1, 0.86]
    );
    s.use(0xb0b0b0).bar(
      NET,
      [-0.025, 0.025],
      [() => level, () => level],
      [0.86, 0.92]
    );

    for (const p of NET) {
      s.use(0x3a3a3a);
      s.b.cylinder(s.at(p, level, -0.2), s.at(p, level, 1.05), 0.05);
    }

    return s.build();
  },
};

export const formalGarden: Monument[] = [beds, walls];
