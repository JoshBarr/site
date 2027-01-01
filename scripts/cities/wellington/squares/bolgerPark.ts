import type { Vec } from "../../../../src/components/scene/models/builder";
import type { Plan } from "../../../../src/components/scene/port/wharfPlan";
import { chance, Shore } from "../monuments/shore";
import type { Monument } from "../monuments/types";
import {
  bollard,
  close,
  ground,
  gateLeaf,
  gatePier,
  IRON,
  kerb,
  pier,
  plans,
  round,
  scattered,
  shrub,
  streetWall,
} from "./parliamentParts";

// Bolger Park, the lawn west of the Beehive, with Brett Graham's Kaiwhakatere
// ("The Navigator") on it, and Museum Street beside it up to its gates and the
// beds along the Beehive's annexe.
//
// The sculpture's three parts are off two photos on Wikimedia Commons
// ("Kaiwhakatere sculptures, May 2026" and "Kaiwhakatere sculpture and the
// Beehive, May 2026"), to the sizes publicart.nz gives: a bird's head 3.52 m
// high and 5 m long, a canoe 2.55 m by 6.3 m, and a stone altar 4.75 m high.
// They're clad in rows of granite setts, which the bands stand for. Where they
// stand, the walls, gates, beds, bollards and steps are OpenStreetMap's and the
// council's aerial photo of 2025; the walls' heights are its lidar's. The gates
// are like the ones on Molesworth Street, and stand open in both.
//
// Guessed: how many steps there are by the trees, what's planted, and that the
// low walls are the same all along. The green container at the gates is the
// builders' and isn't here, and nor is the new building going up to the north.

const GRANITE = 0x8e8e8e;

/** A ring of an oval, `a` along `way` and `b` across it. */
const oval = (
  s: Shore,
  [e, n]: Plan,
  [x, y]: Plan,
  [a, b]: [number, number],
  h: number,
  up: number,
  sides = 14
) =>
  Array.from({ length: sides }, (_, i): Vec => {
    const turn = (i / sides) * Math.PI * 2;
    const [u, v] = [Math.cos(turn) * a, Math.sin(turn) * b];

    return s.at([e + x * u - y * v, n + y * u + x * v], h, up);
  });

/** One ring after another, each course a shade off the last. */
function courses(s: Shore, rings: Vec[][], seed: number) {
  const any = chance(seed);

  for (let i = 1; i < rings.length; i++) {
    s.use(GRANITE + Math.round(any() * 10 - 5) * 0x10101);
    s.b.loft([rings[i - 1], rings[i]], { caps: false });
  }

  for (const [ring, next] of [
    [rings[0], rings[1]],
    [rings.at(-1) ?? [], rings.at(-2) ?? []],
  ]) {
    const mid = (k: 0 | 1 | 2) =>
      next.reduce((sum, p) => sum + p[k], 0) / next.length;

    s.b.polygon([mid(0), mid(1), mid(2)], ring);
  }
}

/** In between the rows of a table, at each of `at`. */
function filled(table: readonly (readonly number[])[], step: number) {
  const rows: number[][] = [];
  const last = table[table.length - 1][0];

  for (let up = table[0][0]; up < last; up += step) {
    const k = table.findIndex(([v]) => v > up);
    const [a, b] = [table[k - 1], table[k]];
    const t = (up - a[0]) / (b[0] - a[0]);
    rows.push(a.map((v, i) => v + (b[i] - v) * t));
  }

  return [...rows, [...table[table.length - 1]]];
}

/** The head, by height: how far its middle is from the beak, half its length. */
const HEAD = [
  [-0.3, 2.77, 1.12, 0.72],
  [0.8, 2.78, 1, 0.64],
  [1.5, 2.8, 1.12, 0.68],
  [1.75, 2.6, 1.5, 0.72],
  [2, 2.45, 2.05, 0.76],
  [2.22, 2.4, 2.38, 0.78],
  [2.45, 2.52, 2.44, 0.78],
  [2.8, 2.77, 2.12, 0.74],
  [3.1, 2.9, 1.7, 0.66],
  [3.35, 3, 1.15, 0.5],
  [3.48, 3.05, 0.6, 0.28],
  [3.52, 3.05, 0.25, 0.12],
] as const;

const manu: Monument = {
  id: "kaiwhakatereManu",
  name: "Kaiwhakatere, the bird's head",
  site: Shore.site([-309.6, 814.3]),
  clear: 3,
  gone: [
    {
      outline: [
        [-3.4, -2.6],
        [1, -2.6],
        [3.4, 0.6],
        [3.4, 2.6],
        [-1, 2.6],
        [-3.4, -0.4],
      ],
      high: 19,
    },
  ],
  create() {
    const s = new Shore([-309.6, 814.3]);
    const way: Plan = [-0.85, 0.53];
    const beak: Plan = [-307.3, 812.9];
    const h = ground([-309.7, 814.4]);

    courses(
      s,
      filled(HEAD, 0.2).map(([up, out, half, deep]) =>
        oval(
          s,
          [beak[0] + way[0] * out, beak[1] + way[1] * out],
          way,
          [half, deep],
          h,
          up
        )
      ),
      411
    );

    return s.build();
  },
};

const waka: Monument = {
  id: "kaiwhakatereWaka",
  name: "Kaiwhakatere, the canoe",
  site: Shore.site([-297.8, 821]),
  clear: 3.5,
  gone: [
    {
      outline: [
        [-4, -1],
        [3, -3.6],
        [4, -1.4],
        [-3, 3],
        [-4, 1.8],
      ],
      high: 17,
    },
  ],
  create() {
    const s = new Shore([-297.8, 821]);
    const [x, y]: Plan = [0.87, 0.49];
    const h = ground([-297.8, 821]);

    // Round an arc from one horn to the other: its outside is the keel.
    const rings = Array.from({ length: 23 }, (_, i) => {
      const t = (i / 22) * 2 - 1;
      const turn = t * 1.5;
      const [sin, cos] = [Math.sin(turn), Math.cos(turn)];
      const keel = [3.14 * sin, 2.42 - 2.56 * cos];
      const rim = [2.66 * sin, 2.5 - 1.02 * cos];
      const beam = 0.14 + 0.47 * cos ** 0.8;

      return Array.from({ length: 10 }, (__, k): Vec => {
        const a = (k / 10) * Math.PI * 2;
        const [u, v] = [(1 - Math.cos(a)) / 2, Math.sin(a) * beam];
        const along = keel[0] + (rim[0] - keel[0]) * u;

        return s.at(
          [-297.8 + x * along - y * v, 821 + y * along + x * v],
          h,
          keel[1] + (rim[1] - keel[1]) * u
        );
      });
    });

    courses(s, rings, 412);

    return s.build();
  },
};

/** The altar, by height: its radius. */
const ALTAR = [
  [-0.3, 0.5],
  [0.6, 0.56],
  [1.8, 0.75],
  [2.8, 0.88],
  [3.5, 0.9],
  [4.05, 0.8],
  [4.45, 0.58],
  [4.68, 0.3],
  [4.75, 0.1],
] as const;

const altar: Monument = {
  id: "kaiwhakatereTuahu",
  name: "Kaiwhakatere, the altar",
  site: Shore.site([-301.6, 800]),
  clear: 2.5,
  gone: [
    {
      outline: [
        [-2, -2],
        [2, -2],
        [2, 2],
        [-2, 2],
      ],
      high: 19,
    },
  ],
  create() {
    const s = new Shore([-301.6, 800]);
    const h = ground([-301.6, 800]);

    courses(
      s,
      filled(ALTAR, 0.22).map(([up, r]) =>
        oval(s, [-301.6, 800], [1, 0], [r, r], h, up, 12)
      ),
      413
    );

    return s.build();
  },
};

const TREES = [
  plans(
    [-327, 835.8],
    [-327, 827.5],
    [-320, 825.4],
    [-300, 833],
    [-296, 834.6]
  ),
  plans(
    [-325, 821.2],
    [-325, 812.5],
    [-320.8, 810],
    [-318.4, 807.5],
    [-318, 822.6]
  ),
];

const park: Monument = {
  id: "bolgerPark",
  name: "Bolger Park",
  site: Shore.site([-312, 808]),
  create() {
    const s = new Shore([-312, 808]);

    // Steps up to the terrace by the offices, the width of the trees.
    const [foot, head] = [
      plans([-325.9, 811.8], [-325.9, 824]),
      plans([-329.6, 811.8], [-329.6, 824]),
    ];

    s.steps(
      [foot[0], foot[1]],
      [head[0], head[1]],
      [11.52, 13.06],
      9,
      { foot: 11.2 },
      0x787878
    );

    for (const n of [811.55, 824.25]) {
      const side = plans([-325.7, n], [-329.8, n]);
      const h = (i: number) => (i ? 13.06 : 11.52);
      s.use(0x828282).bar(side, [-0.2, 0.2], [h, h], [-0.5, 0.55]);
    }

    // Walls about the raised bed, with a seat of earth in front.
    const wall = plans(
      [-331.4, 800.2],
      [-318.9, 799.8],
      [-317.7, 798.5],
      [-317.9, 794.7],
      [-313.7, 794.2],
      [-313.8, 791.4],
      [-331.8, 795.4]
    );

    // Its soil falls away towards the corner of the street.
    const over = ([e]: Plan) =>
      11.86 - 0.075 * Math.min(Math.max(e + 322, 0), 8.2);

    s.deck(wall, (p) => over(p) - 0.14, {}, 0x464646);
    const ring = close([...wall, wall[0]], 3);
    s.use(0x868686).bar(
      ring,
      [-0.14, 0.14],
      [(i) => ground(ring[i]), (i) => over(ring[i])],
      [-0.3, 0.06]
    );

    const any = chance(414);

    for (const p of scattered(
      plans([-330.6, 799.2], [-319.4, 799], [-318.8, 795.6], [-330.6, 796]),
      1.5,
      any
    ))
      shrub(s, p, 1 + 0.8 * any(), any, 0x4a4a4a, over(p) - 0.2);

    const low = plans(
      [-329, 804.5],
      [-318.7, 803.6],
      [-318.7, 800.6],
      [-329, 800.9]
    );

    kerb(s, [...low, low[0]], 0.3, 0.42, 0x6a6a6a);

    // The white pillar at the corner of it, to a person's chest.
    const p: Plan = [-318.3, 801];
    s.use(0xa8a8a8).post(p, ground(p) - 0.2, 1.15, 0.85);
    s.use(0xb0b0b0).post(p, ground(p) + 0.95 / 1.15, 0.1, 1);

    for (const [i, ring] of TREES.entries())
      for (const q of scattered(ring, 2.3, any))
        shrub(s, q, 0.9 + 0.9 * any(), any, i ? 0x525252 : 0x444444);

    return s.build();
  },
};

/** Along the beds by the annexe: low walls, and lamps standing in them. */
const ANNEXE = plans(
  [-268.4, 798.8],
  [-278.2, 799.2],
  [-279.4, 799.5],
  [-280.1, 800.1],
  [-280.6, 801.2],
  [-280.8, 802.9],
  [-280.7, 827.5],
  [-280.4, 828.5],
  [-279.2, 829.1],
  [-276.6, 829.5],
  [-266.8, 829]
);

const CORNER = plans(
  [-278.1, 786.6],
  [-279.7, 787.6],
  [-280.7, 789.1],
  [-281.1, 790.5],
  [-281.1, 791.7],
  [-280.8, 792.5],
  [-280.1, 793.2],
  [-278.6, 793.5],
  [-268.5, 792.9]
);

const RAMP = plans(
  [-275.9, 834.7],
  [-279.1, 835.1],
  [-279.9, 835.3],
  [-280.5, 836],
  [-280.9, 838.2],
  [-280.8, 839.6],
  [-279.9, 840.7],
  [-278.2, 841.5],
  [-275.6, 841.6]
);

const street: Monument = {
  id: "museumStreetGates",
  name: "Museum Street's gates",
  site: Shore.site([-286, 809]),
  gone: [
    {
      outline: [
        [2, 11],
        [9.5, 11],
        [9.5, 14.5],
        [2, 14.5],
      ],
      high: 16,
    },
  ],
  create() {
    const s = new Shore([-286, 809]);

    streetWall(
      s,
      plans(
        [-304.2, 789.3],
        [-301.2, 788.6],
        [-298.9, 788.1],
        [-297, 788.2],
        [-295.5, 788.8],
        [-294.2, 789.8],
        [-293.4, 791.2],
        [-293.2, 792.5],
        [-293.1, 802.8]
      ),
      0.95,
      99
    );
    const way: Plan = [1, 0];
    gatePier(s, [-290, 803.1], way);
    gatePier(s, [-283, 802.9], way);

    for (const p of plans([-293.1, 803.3], [-280.8, 803]))
      pier(s, p, way, { wide: 0.6, tall: 1.5, globe: true, tone: 0x8a8a8a });
    gateLeaf(s, [-289.6, 803.6], [-289.5, 806.9], 1.9, 0.7);
    gateLeaf(s, [-283.5, 803.5], [-284.4, 806.7], 1.9, 0.7);
    gateLeaf(s, [-292.7, 803.5], [-292.7, 805.1], 1.6, 0.7);
    gateLeaf(s, [-281.2, 803.3], [-281.2, 804.8], 1.6, 0.7);

    // Iron posts round two sides of the lawn's corner and over the street.
    for (let i = 0; i <= 12; i++)
      bollard(s, [-293.5, 804.7 + i * 1.21], { tall: 0.85, tone: 0x464646 });

    for (let i = 0; i <= 8; i++)
      bollard(s, [-292.3 + i * 1.12, 819.4], { tall: 0.95, tone: 0x787878 });

    for (const [i, path] of [ANNEXE, CORNER, RAMP].entries())
      streetWall(s, path, i === 1 ? 0.95 : 0.62, 99);

    for (const p of plans([-280.75, 809.6], [-280.75, 819.3]))
      pier(s, p, way, { wide: 0.5, tall: 1.05, globe: true, tone: 0x8a8a8a });

    // Lamps on their own in the two small beds.
    for (const p of plans([-280.4, 789.8], [-278.9, 838.8])) {
      const h = ground(p);
      s.use(IRON);
      s.b.loft([round(s, p, h, 0.09, -0.1, 6), round(s, p, h, 0.06, 2.3, 6)]);
      s.globe(s.at(p, h, 2.5), 0.24);
    }

    // The plaque's post by the wall.
    const q: Plan = [-281.2, 820.2];
    s.use(0x505050).post(q, ground(q) - 0.1, 1.25, 0.12);
    s.use(0x6c6c6c).post(q, ground(q) + 0.9 / 1.15, 0.45, 0.5);

    const any = chance(421);

    for (const [ring, gap, tone] of [
      [
        plans([-276.4, 827.8], [-276, 801], [-268.6, 800.4], [-267.6, 827.8]),
        2.2,
        0x464646,
      ],
      [
        plans(
          [-280, 792.2],
          [-279.8, 789.4],
          [-277.6, 787.8],
          [-269.6, 787.4],
          [-269.4, 792]
        ),
        1.7,
        0x505050,
      ],
      [
        plans([-279.9, 840], [-280, 836.4], [-276.6, 835.5], [-276.4, 840.8]),
        1.4,
        0x484848,
      ],
    ] as const)
      for (const p of scattered(ring, gap, any))
        shrub(s, p, 0.9 + 0.8 * any(), any, tone);

    return s.build();
  },
};

/** The lawn's edge on the path's side, flush with the grass. */
const edge: Monument = {
  id: "bolgerParkEdge",
  name: "Bolger Park's edging",
  site: Shore.site([-305, 808]),
  create() {
    const s = new Shore([-305, 808]);

    const line = plans(
      [-293.3, 831.7],
      [-314.7, 824.8],
      [-315.9, 823.6],
      [-316.1, 821.4],
      [-316.9, 806.3],
      [-316.7, 804.3],
      [-316, 802.5],
      [-311.8, 797.3],
      [-307.2, 791.7],
      [-305.4, 790]
    );

    kerb(s, close(line, 1.5), 0.16, 0.13, 0x727272, 1.5);

    return s.build();
  },
};

export const bolgerPark: Monument[] = [manu, waka, altar, park, street, edge];
