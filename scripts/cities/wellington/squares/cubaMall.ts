import type { Vec } from "../../../../src/components/scene/models/builder";
import type { Plan } from "../../../../src/components/scene/port/wharfPlan";
import { MALL_BEARING } from "../bucket";
import { between, chance, Shore } from "../monuments/shore";
import type { Monument } from "../monuments/types";
import {
  bench,
  bikeStands,
  bin,
  bollard,
  cabbageTree,
  drawn,
  hatLamp,
  kerb,
  laid,
  stoneBed,
} from "./cubaParts";
import GROUND from "./cubaGround.json";

// Cuba Mall, from Dixon Street to Ghuznee Street: the stone beds, seats, lamps
// and bollards down it, and the play area by the Bucket Fountain, which is a
// layer of its own (src/components/scene/bucket). The brick is painted.
//
// Where they are is off the council's aerial photo of 2025, as far as the trees
// and verandahs let it be seen. What they're like is from Wikimedia Commons'
// photos of the street, and the play area from its makers' (playgrounds.co.nz):
// a tower with steps and a slide, and the old tuatara beside it. Its carvings
// and the pattern in its rubber are somebody's artwork, so they're left plain.
// Guessed: how far the beds run under the trees, the lamps' height, and which
// way some of the seats face.

const ground = drawn(GROUND.cubaMall);

/** Along the mall to Dixon Street, and across it to the east. */
const ALONG: Plan = [
  Math.sin((MALL_BEARING * Math.PI) / 180),
  Math.cos((MALL_BEARING * Math.PI) / 180),
];

/** A place so far along the mall from another, and across it. */
const from = ([e, n]: Plan, along: number, across: number): Plan => [
  e + ALONG[0] * along + ALONG[1] * across,
  n + ALONG[1] * along - ALONG[0] * across,
];

/** A rectangle square to the mall about its middle. */
const box = (p: Plan, long: number, wide: number): Plan[] => [
  from(p, long / 2, -wide / 2),
  from(p, long / 2, wide / 2),
  from(p, -long / 2, wide / 2),
  from(p, -long / 2, -wide / 2),
];

/** A seat along the mall, its back to the east, or to the west. */
function mallBench(s: Shore, p: Plan, back: "east" | "west", long = 1.9) {
  const ends: [Plan, Plan] = [from(p, -long / 2, 0), from(p, long / 2, 0)];
  bench(s, back === "east" ? ends : [ends[1], ends[0]], ground, {
    back: true,
    tone: 0x9c9c9c,
    feet: 0x4a4a4a,
  });
}

const NORTH: Plan = [-251, -686];

const north: Monument = {
  id: "cubaMallNorth",
  name: "Cuba Mall by Dixon Street",
  site: Shore.site(NORTH),
  create() {
    const s = new Shore(NORTH);

    stoneBed(
      s,
      [
        [-250, -670.1],
        [-247.6, -669.7],
        [-246, -671.4],
        [-246.9, -672.8],
        [-249.8, -671.5],
      ],
      ground,
      { seed: 2, plants: 0.55, bushes: 0.2 }
    );
    stoneBed(
      s,
      [
        [-252.3, -676.6],
        [-249.4, -675.5],
        [-247.2, -680],
        [-250.1, -681.4],
      ],
      ground,
      { seed: 4, plants: 0.7, bushes: 0.6 }
    );
    stoneBed(s, box([-254.6, -693.4], 3.6, 2.5), ground, {
      seed: 6,
      plants: 0.9,
      bushes: 0.8,
    });
    mallBench(s, [-251.5, -680.8], "east");
    mallBench(s, [-257.2, -693.4], "east");
    mallBench(s, [-256, -691.1], "east");
    bin(s, [-261, -699.9], ground, ALONG);
    hatLamp(s, [-251.6, -691.4], ground([-251.6, -691.4]));
    bikeStands(
      s,
      [
        [-259.9, -700.9],
        [-258.5, -701.6],
      ],
      ground,
      2
    );

    // A box for the street's wiring, by the big tree.
    s.use(0x8c8c8c).post(
      [-262.1, -714.1],
      ground([-262.1, -714.1]) - 0.1,
      1.3,
      0.9,
      ALONG
    );

    return s.build();
  },
};

const FOUNTAIN: Plan = [-269, -729];

/** The play tower: its middle, how high its floor is, and its eaves and ridge. */
const TOWER: Plan = [-270.4, -729.5];
const [FLOOR, EAVES, RIDGE] = [1.3, 2.85, 3.65];
const HALF = 0.62;

function tower(s: Shore) {
  const { b } = s;
  const h = ground(TOWER) + 0.05;

  /** To the north along the mall, east across it, and up. */
  const at = (along: number, across: number, up: number) =>
    s.at(from(TOWER, along, across), h, up);

  for (const along of [-HALF, HALF])
    for (const across of [-HALF, HALF]) {
      s.use(0x707070);
      s.beam(at(along, across, -0.2), at(along, across, EAVES + 0.1), 0.11);
    }

  s.use(0x6a6a6a);
  s.beam(at(-HALF, 0, FLOOR - 0.05), at(HALF, 0, FLOOR - 0.05), HALF * 2, 0.1);

  // Palings on three sides of it, with a dark window in each.
  const pale = (
    side: (t: number, up: number) => Vec,
    [low, high]: [number, number]
  ) => {
    for (let i = 0; i < 9; i++) {
      const t = -HALF + 0.1 + (i * (HALF * 2 - 0.2)) / 8;
      s.use(i % 3 ? 0x959595 : 0x8a8a8a);
      s.beam(side(t, low), side(t, high), 0.115, 0.025);
    }
  };

  pale((t, up) => at(t, HALF, up), [FLOOR - 0.15, EAVES]);
  pale((t, up) => at(HALF, t, up), [FLOOR - 0.15, EAVES]);
  pale((t, up) => at(t, -HALF, up), [2.35, EAVES]);
  s.use(0x4c4c4c);
  s.beam(at(-0.22, HALF + 0.02, 2), at(0.22, HALF + 0.02, 2), 0.04, 0.5);
  s.beam(at(HALF + 0.02, -0.22, 2), at(HALF + 0.02, 0.22, 2), 0.04, 0.5);

  // The roof, its ridge across the mall, and the boards on its gables.
  const roof = HALF + 0.3;

  for (const way of [-1, 1]) {
    s.use(0x565656);
    b.slab(
      [
        at(0, -roof, RIDGE),
        at(0, roof, RIDGE),
        at(way * roof, roof, EAVES - 0.12),
        at(way * roof, -roof, EAVES - 0.12),
      ],
      [0, -0.06, 0]
    );

    for (const across of [-roof - 0.02, roof + 0.02]) {
      s.use(0xb0b0b0).beam(
        at(way * (roof + 0.12), across, EAVES - 0.22),
        at(0, across, RIDGE + 0.02),
        0.05,
        0.17
      );
      s.use(0x585858).beam(
        at(way * (roof + 0.3), across, EAVES - 0.37),
        at(way * (roof + 0.12), across, EAVES - 0.22),
        0.06,
        0.17
      );
    }
  }

  s.use(0x484848).beam(
    at(0, -roof, RIDGE - 0.1),
    at(0, -roof, RIDGE + 0.5),
    0.13
  );
  s.beam(at(0, roof, RIDGE - 0.1), at(0, roof, RIDGE + 0.25), 0.1);

  // Steps up from the west, between rails.
  for (let i = 0; i < 5; i++) {
    const out = -HALF - 0.28 * (5 - i) + 0.1;
    s.use(0x4a4a4a).beam(
      at(-0.33, out, (FLOOR * (i + 1)) / 6),
      at(0.33, out, (FLOOR * (i + 1)) / 6),
      0.3,
      0.05
    );
  }

  s.use(0x565656);

  for (const along of [-0.38, 0.38]) {
    const [low, high] = [at(along, -HALF - 1.5, 0), at(along, -HALF, FLOOR)];
    s.beam(low, high, 0.05, 0.2);
    const rail = (v: Vec): Vec => [v[0], v[1] + 0.85, v[2]];
    s.beam(rail(low), rail(high), 0.05);

    for (const t of [0.02, 0.25, 0.5, 0.75, 0.98]) {
      const p: Vec = [
        low[0] + (high[0] - low[0]) * t,
        low[1] + (high[1] - low[1]) * t,
        low[2] + (high[2] - low[2]) * t,
      ];

      s.beam(p, rail(p), 0.035);
    }
  }

  // The slide, down to the south.
  const run = [
    [HALF, FLOOR + 0.02],
    [HALF + 0.3, FLOOR - 0.08],
    [HALF + 1.75, 0.3],
    [HALF + 2.5, 0.2],
  ];

  for (let i = 1; i < run.length; i++) {
    const [[a, up], [c, down]] = [run[i - 1], run[i]];
    s.use(0x8a8a8a);
    b.slab(
      [
        at(-a, -0.24, up),
        at(-a, 0.24, up),
        at(-c, 0.24, down),
        at(-c, -0.24, down),
      ],
      [0, -0.05, 0]
    );

    for (const side of [-0.27, 0.27])
      s.use(0x505050).beam(
        at(-a, side, up + 0.07),
        at(-c, side, down + 0.07),
        0.06,
        0.24
      );
  }

  s.use(0x505050).beam(at(-HALF - 2.4, 0, -0.1), at(-HALF - 2.4, 0, 0.15), 0.3);

  // The bar over the top of it.
  s.use(0x565656).beam(at(-HALF, -HALF, 2.15), at(-HALF, HALF, 2.15), 0.05);

  for (const across of [-0.3, 0.3])
    s.beam(at(-HALF, across, FLOOR), at(-HALF, across, 2.15), 0.04);
}

/** The tuatara, which children climb on: 2.7 m from its nose to its tail. */
function tuatara(s: Shore) {
  const { b } = s;

  // [along the mall, across it, half its width, its underside, its back].
  const spine = [
    [-0.15, 1.15, 0.03, 0.02, 0.08],
    [-0.3, 0.6, 0.11, 0.02, 0.24],
    [-0.62, 0.1, 0.19, 0.03, 0.42],
    [-0.95, -0.4, 0.31, 0.06, 0.62],
    [-1.15, -0.95, 0.35, 0.1, 0.72],
    [-1.28, -1.35, 0.28, 0.2, 0.78],
    [-1.36, -1.6, 0.27, 0.34, 0.95],
    [-1.42, -1.86, 0.26, 0.4, 0.92],
    [-1.47, -2.08, 0.14, 0.44, 0.7],
  ];

  const h = ground(from(TOWER, -1, -1)) + 0.05;

  const rings = spine.map(([along, across, half, low, high], i) => {
    const [next, last] = [
      spine[Math.min(i + 1, spine.length - 1)],
      spine[Math.max(i - 1, 0)],
    ];

    const way = [next[0] - last[0], next[1] - last[1]];
    const long = Math.hypot(...way);

    return Array.from({ length: 7 }, (_, k) => {
      const angle = (k / 7) * Math.PI * 2 + Math.PI / 2;
      const side = Math.cos(angle) * half;

      return s.at(
        from(
          TOWER,
          along - (way[1] / long) * side,
          across + (way[0] / long) * side
        ),
        h,
        (low + high) / 2 + (Math.sin(angle) * (high - low)) / 2
      );
    });
  });

  s.use(0x585858);
  b.loft(rings);

  // Its crest, and its legs.
  s.use(0x707070);

  for (let i = 1; i < 6; i++) {
    const [a, c] = [spine[i], spine[i + 1]];
    s.beam(
      s.at(from(TOWER, a[0], a[1]), h, a[4] + 0.02),
      s.at(from(TOWER, c[0], c[1]), h, c[4] + 0.02),
      0.05,
      0.08
    );
  }

  s.use(0x525252);

  // Each leg goes out from its body to a knee, and down to a foot in front.
  for (const [along, across, out] of [
    [-0.66, -0.2, 1],
    [-1.1, -0.05, -1],
    [-0.98, -1.25, 1],
    [-1.56, -1.05, -1],
  ]) {
    const place = (side: number, on: number, up: number) =>
      s.at(from(TOWER, along + out * side, across - on), h, up);

    s.beam(place(-0.12, 0, 0.42), place(0.16, 0.04, 0.34), 0.22, 0.26);
    s.beam(place(0.16, 0.02, 0.42), place(0.2, 0.06, 0), 0.19, 0.19);
    s.beam(place(0.2, -0.02, 0.04), place(0.22, 0.3, 0.03), 0.2, 0.09);
  }
}

const fountain: Monument = {
  id: "cubaMallPlay",
  name: "Cuba Mall's play area",
  site: Shore.site(FOUNTAIN),
  create() {
    const s = new Shore(FOUNTAIN);

    // Stone beds at each end of the fountain's pool.
    stoneBed(
      s,
      [
        [-267.6, -714.1],
        [-264.4, -715.3],
        [-265.3, -717.6],
        [-268.6, -716.3],
      ],
      ground,
      { seed: 12, plants: 0.5, bushes: 0.5, tall: 0.5 }
    );
    stoneBed(
      s,
      [
        [-273, -724.9],
        [-270.2, -723.9],
        [-269.3, -726.3],
        [-268.4, -726],
        [-268, -727],
        [-271.4, -727.2],
        [-273.6, -727.4],
      ],
      ground,
      { seed: 14, plants: 0.7, bushes: 0.1, tall: 0.5 }
    );

    const any = chance(41);

    for (const [e, n, size] of [
      [-268.9, -715.6, 0.7],
      [-270.4, -723.3, 0.9],
      [-269.6, -724, 0.6],
      [-266.2, -714.3, 0.6],
    ])
      s.boulder([e, n], ground([e, n]) + 0.1, size, any);

    // The rubber it stands on, flush with a brick edge.
    const surface: Plan[] = [
      [-274.3, -729],
      [-272.9, -727.8],
      [-271.5, -727.3],
      [-267.9, -727.6],
      [-267.1, -729],
      [-267.8, -732],
      [-269.1, -734.7],
      [-271, -735.3],
      [-272.9, -734.8],
      [-274.4, -732.5],
    ];

    s.use(0x8e8e8e);
    laid(s, surface, ground, { up: 0.085, foot: -0.1 });
    tower(s);
    tuatara(s);
    mallBench(s, [-267.3, -735.2], "east");
    mallBench(s, [-278.3, -738.4], "west");
    bin(s, [-277.7, -742], ground, ALONG);
    bikeStands(
      s,
      [
        [-278.9, -740.2],
        [-280.2, -743.2],
      ],
      ground,
      3
    );

    // A ring of seats and stones about the tree.
    stoneBed(s, box([-281.4, -744.2], 2.2, 1.9), ground, {
      seed: 16,
      plants: 0.6,
      tall: 0.4,
    });
    hatLamp(s, [-285.2, -748.8], ground([-285.2, -748.8]));

    return s.build();
  },
};

const MIDDLE: Plan = [-294, -777];

const middle: Monument = {
  id: "cubaMallMiddle",
  name: "Cuba Mall by Left Bank",
  site: Shore.site(MIDDLE),
  create() {
    const s = new Shore(MIDDLE);
    const any = chance(6);

    stoneBed(s, box([-288.4, -767], 4.4, 2), ground, { seed: 21, plants: 0.8 });
    stoneBed(s, box([-291.8, -776.8], 6.4, 2.1), ground, {
      seed: 23,
      plants: 0.9,
      bushes: 0.3,
    });
    stoneBed(s, box([-295.5, -785.4], 2.4, 2.4), ground, {
      seed: 25,
      plants: 0.6,
    });

    for (const [e, n, tall, heads] of [
      [-289.9, -773.9, 4.6, 2],
      [-290.7, -774.9, 3.6, 1],
    ])
      cabbageTree(s, [e, n], ground([e, n]), tall, any, { heads, up: 0.3 });

    mallBench(s, [-290.3, -766.6], "east");
    mallBench(s, [-297.6, -785.2], "east");
    mallBench(s, [-294.1, -777], "east");
    hatLamp(s, [-290.6, -769.9], ground([-290.6, -769.9]));
    bin(s, [-299.7, -774.8], ground, ALONG);

    return s.build();
  },
};

const SOUTH: Plan = [-311, -812];

const south: Monument = {
  id: "cubaMallSouth",
  name: "Cuba Mall by Ghuznee Street",
  site: Shore.site(SOUTH),
  create() {
    const s = new Shore(SOUTH);

    // The long bed beside the verandah, its stone wall on two sides.
    stoneBed(s, box([-305.5, -796.6], 9.6, 2.8), ground, {
      seed: 31,
      plants: 0.9,
      gap: 0.95,
      bushes: 0.45,
    });
    stoneBed(s, box([-307.4, -807], 1.9, 1.9), ground, {
      seed: 33,
      plants: 0.8,
      bushes: 0.9,
      gap: 0.6,
    });
    bikeStands(
      s,
      [
        [-307.9, -801.4],
        [-309.2, -804.3],
      ],
      ground,
      4
    );
    bin(s, [-308.3, -808.6], ground, ALONG, { tall: 1.1, tone: 0x606060 });

    // Two long dark benches that face each other.
    for (const [a, c] of [
      [
        [-314, -816.2],
        [-312.3, -812.3],
      ],
      [
        [-312.3, -819.7],
        [-309.4, -814.1],
      ],
    ] satisfies [Plan, Plan][]) {
      const h = Math.max(ground(a), ground(c));
      s.use(0x525252).bar([a, c], [-0.26, 0.26], [h, h], [0.34, 0.46]);
      s.use(0x3a3a3a).bar([a, c], [-0.16, 0.16], [h, h], [-0.25, 0.34]);
    }

    // The bed round the last tree, with seats about it.
    stoneBed(s, box([-314.3, -821.3], 3.4, 2.6), ground, {
      seed: 35,
      plants: 0.6,
      gap: 0.8,
    });
    mallBench(s, [-311.9, -822], "west");
    mallBench(s, [-316.8, -820.6], "east");

    // Rocks and flax by the crossing.
    stoneBed(
      s,
      [
        [-319, -825.7],
        [-317.2, -826.3],
        [-317.3, -828],
        [-318.9, -828.9],
        [-319.9, -827.6],
      ],
      ground,
      { seed: 37, plants: 0.8, tall: 0.35, bushes: 0.2 }
    );

    // A drinking fountain.
    const drink: Plan = [-315.9, -824.1];
    s.use(0x6a6a6a).post(drink, ground(drink) - 0.1, 0.98, 0.24, ALONG);
    s.use(0x9a9a9a).post(drink, ground(drink) + 0.72, 0.08, 0.36, ALONG);
    hatLamp(s, [-316.9, -830.1], ground([-316.9, -830.1]));
    s.use(0x8c8c8c);
    kerb(
      s,
      [
        [-321.2, -829.2],
        [-314.4, -831.9],
        [-311.4, -830.4],
      ],
      ground,
      { tall: 0.07 }
    );

    for (let i = 0; i < 4; i++)
      bollard(s, between([-320.6, -828.4], [-315, -830.7], i / 3), ground, {
        tone: 0x5c5c5c,
        thick: 0.085,
        tall: 1,
      });

    return s.build();
  },
};

export const cubaMall: Monument[] = [north, fountain, middle, south];
