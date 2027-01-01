import type { Plan } from "../../../../src/components/scene/port/wharfPlan";
import { chance, Shore } from "../monuments/shore";
import type { Monument } from "../monuments/types";
import {
  BRONZE,
  close,
  EARTH,
  ground,
  IRON,
  kerb,
  lamp,
  plans,
  scattered,
  shrub,
  streetWall,
  unit,
} from "./parliamentParts";

// The plaza round the Cenotaph, laid in 2015 (Wraight + Associates): bluestone
// with a ring of pale paving about the memorial, timber seats, and the wide
// stair up the bank to Parliament's forecourt in three flights, the lowest with
// big steps beside it to sit on. And what goes with the memorial itself, whose
// own model is monuments/cenotaph.ts: its brick path, forecourt, steps and beds.
//
// Traced off the council's aerial photo of 2025, with the lidar's levels and
// OpenStreetMap's benches and lamps. The shapes are off the designers' own
// photos (waal.co.nz, nzila.co.nz and archipro.co.nz). The ground's drawn on a
// grid that's too coarse for the stair, so its landings are up to 0.3 m higher
// than they are and it starts 1.5 m further south, or the bank would come up
// through it. Guessed: how many steps each flight has, and the ramp at the north
// end of the brick path, which is only seen from above. The jade set into the
// paving is too small to show.

const PRECAST = 0x707070;
const NOSING = 0xa2a2a2;
const SIDE = 0x8a8a8a;

/** The landings, from the top. */
const HIGH = 10.66;
const UPPER = 8.95;
const LOWER = 6.66;
const FOOT = 3.95;

function handrail(s: Shore, path: [e: number, n: number, h: number][]) {
  const at = ([e, n, h]: (typeof path)[number], up: number) =>
    s.at([e, n], h, up);

  s.use(BRONZE);

  for (let i = 1; i < path.length; i++) {
    const [p, q] = [path[i - 1], path[i]];

    for (const up of [0.5, 0.95]) s.beam(at(p, up), at(q, up), 0.055);
  }

  for (const p of path) s.beam(at(p, -0.1), at(p, 0.97), 0.055);
}

/** A concrete wall whose top slopes with what's beside it. */
function cheek(
  s: Shore,
  path: [e: number, n: number, top: number][],
  wide = 0.34
) {
  const line = path.map(([e, n]): Plan => [e, n]);
  s.use(SIDE).bar(
    line,
    [-wide / 2, wide / 2],
    [(i) => Math.min(ground(line[i]), path[i][2]) - 0.9, (i) => path[i][2]]
  );
}

function stair() {
  const s = new Shore([-172, 770]);
  const flight = { foot: 2.6, nose: NOSING };

  s.deck(
    [
      [-183.5, 779.3],
      [-175.1, 779.1],
      [-175.1, 777.5],
      [-183.5, 777.6],
    ],
    HIGH,
    {},
    0x6a6a6a
  );
  s.steps(
    [
      [-183.4, 773.4],
      [-175.2, 773.2],
    ],
    [
      [-183.4, 777.6],
      [-175.1, 777.5],
    ],
    [UPPER, HIGH],
    11,
    { ...flight, foot: 7 },
    PRECAST
  );
  s.deck(
    [
      [-183.5, 773.4],
      [-175.2, 773.2],
      [-175.2, 772.9],
      [-169.9, 772.7],
      [-169.9, 771.9],
      [-179.3, 771.9],
      [-183.5, 772],
    ],
    UPPER,
    { foot: 6.5, side: SIDE },
    0x6e6e6e
  );
  s.steps(
    [
      [-179.3, 767.3],
      [-170, 767.3],
    ],
    [
      [-179.3, 771.9],
      [-169.9, 771.9],
    ],
    [LOWER, UPPER],
    14,
    { ...flight, foot: 5 },
    PRECAST
  );
  s.deck(
    [
      [-179.4, 767.3],
      [-170, 767.3],
      [-170, 767.6],
      [-161, 767.6],
      [-161, 766.1],
      [-174.3, 766.1],
      [-179.4, 766.1],
    ],
    LOWER,
    { foot: 3.6, side: SIDE },
    0x6e6e6e
  );
  s.steps(
    [
      [-174.3, 760.9],
      [-165.5, 760.9],
    ],
    [
      [-174.3, 766.1],
      [-165.5, 766.1],
    ],
    [FOOT, LOWER],
    16,
    flight,
    PRECAST
  );
  // To sit on.
  s.steps(
    [
      [-165.5, 760.9],
      [-161, 760.9],
    ],
    [
      [-165.5, 766.1],
      [-161, 766.1],
    ],
    [FOOT, LOWER],
    5,
    { foot: 2.6 },
    0x828282
  );

  cheek(s, [
    [-183.7, 779.4, 11.2],
    [-183.7, 777, 11.1],
    [-183.7, 775.6, 10],
    [-183.7, 771.9, 9.4],
  ]);
  cheek(s, [
    [-174.95, 778, 11],
    [-174.95, 772.9, 9.9],
  ]);
  cheek(s, [
    [-174.9, 772.95, 9.9],
    [-169.7, 772.85, 9.8],
    [-169.6, 771.8, 9.4],
  ]);
  cheek(s, [
    [-169.7, 772, 9.4],
    [-169.75, 767.7, 7.3],
  ]);
  cheek(s, [
    [-169.7, 767.8, 7.3],
    [-160.8, 767.8, 7.3],
  ]);
  cheek(s, [
    [-160.75, 767.9, 7.3],
    [-160.75, 766, 7.1],
    [-160.75, 760.8, 4.6],
  ]);
  cheek(s, [
    [-179.55, 771.8, 9.2],
    [-179.6, 767.4, 7],
    [-179.6, 765.9, 7],
  ]);
  cheek(s, [
    [-179.6, 765.95, 6.9],
    [-174.5, 765.95, 6.9],
    [-174.5, 760.9, 4.3],
  ]);
  // The planter under the lower landing, on the plaza's side.
  const any = chance(19);

  const bed: Plan[] = [
    [-180.6, 764.7],
    [-174.7, 763.5],
    [-174.7, 765.7],
    [-180.6, 766.4],
  ];

  s.deck(bed, 4.75, { foot: 3.6, side: SIDE }, EARTH);

  for (const p of scattered(bed, 0.9, any))
    shrub(s, p, 0.7, any, 0x464646, 4.75);

  handrail(s, [
    [-183.2, 777.8, HIGH],
    [-183.2, 773.3, UPPER],
    [-183.2, 772.1, UPPER],
  ]);
  handrail(s, [
    [-179.1, 772.1, UPPER],
    [-179.1, 769.6, 7.85],
    [-179.1, 767.2, LOWER],
    [-179.1, 766.3, LOWER],
    [-174.1, 766.3, LOWER],
    [-174.1, 763.5, 5.3],
    [-174.1, 760.7, FOOT],
  ]);
  handrail(s, [
    [-175.4, 777.7, HIGH],
    [-175.4, 773.1, UPPER],
  ]);
  handrail(s, [
    [-170.2, 772.1, UPPER],
    [-170.2, 767.2, LOWER],
  ]);

  for (const p of plans(
    [-176, 781.4],
    [-178, 781.3],
    [-180, 781.3],
    [-182, 781.3]
  )) {
    s.use(0x808080).post(p, ground(p) - 0.15, 1, 0.3);
    s.use(0x8c8c8c).post(p, ground(p) + 0.85 / 1.15, 0.06, 0.24);
  }

  for (const p of plans([-173.9, 776.8], [-175, 763.6]))
    lamp(s, p, [0, 1], { globes: 1, tall: 4.2 });

  return s.build();
}

const PATH = 4.05;
const APRON = 3.5;

/** Round the east end of the memorial's forecourt. */
const arc = (radius: number): Plan[] =>
  Array.from({ length: 13 }, (_, i) => {
    const angle = ((-55 + (118 * i) / 12) * Math.PI) / 180;

    return [
      -155.7 + Math.cos(angle) * radius,
      731.7 + Math.sin(angle) * radius,
    ];
  });

const BEDS: { ring: Plan[]; up: number; seed: number }[] = [
  {
    ring: [
      [-163.6, 740],
      [-155, 738.8],
      [-153.9, 737],
      [-155.2, 735.9],
      [-162.9, 735],
    ],
    up: 0.3,
    seed: 3,
  },
  {
    ring: [
      [-161.5, 727],
      [-153.4, 728.1],
      [-152.7, 727.2],
      [-160.6, 722.3],
      [-161.5, 723],
    ],
    up: 0.3,
    seed: 5,
  },
  {
    ring: [
      [-174.2, 733.9],
      [-173.9, 737.5],
      [-172.5, 739.8],
      [-170.5, 740.9],
      [-168.4, 740.6],
      [-168.2, 738.6],
      [-168.4, 734],
    ],
    up: 0.22,
    seed: 8,
  },
  {
    ring: [
      [-172.6, 726.5],
      [-172.2, 723.2],
      [-170.2, 720.4],
      [-167.6, 719.2],
      [-165.6, 719.5],
      [-165.6, 721.6],
      [-168, 721.8],
      [-167.8, 726.4],
    ],
    up: 0.22,
    seed: 13,
  },
];

function memorial() {
  const s = new Shore([-162, 731]);

  // The brick path across its front, and down from each end of it.
  s.deck(
    [
      [-166, 739.4],
      [-163.5, 739.4],
      [-162.9, 733],
      [-162.5, 724.6],
      [-165.3, 724.6],
      [-165.9, 731],
    ],
    PATH,
    { foot: 2.6, side: 0x848484 },
    0x666666
  );
  s.steps(
    [
      [-165.3, 720.6],
      [-162.6, 720.6],
    ],
    [
      [-165.3, 724.6],
      [-162.6, 724.6],
    ],
    [2.4, PATH],
    11,
    { foot: 1.9, nose: 0x8c8c8c },
    0x808080
  );
  s.use(0x8a8a8a).bar(
    [
      [-165.5, 724.7],
      [-165.5, 720.5],
    ],
    [-0.2, 0.2],
    [1.9, (i) => (i ? 2.55 : 4.15)],
    [0, 0.25]
  );
  s.steps(
    [
      [-165.3, 741.3],
      [-163.7, 741.2],
    ],
    [
      [-165.3, 739.4],
      [-163.5, 739.4],
    ],
    [3.4, PATH],
    4,
    { foot: 2.9, nose: 0x8c8c8c },
    0x808080
  );

  // Its ramp, round the corner of the bed.
  const ramp: [Plan, Plan, number][] = [
    [[-170.4, 743], [-170.4, 741.6], 3.68],
    [[-165.6, 743], [-167.2, 741.6], 3.85],
    [[-165.6, 739.4], [-167.2, 739.4], PATH],
  ];

  s.use(0x5c5c5c);

  for (let i = 1; i < ramp.length; i++) {
    const [[a, b, h], [c, d, k]] = [ramp[i - 1], ramp[i]];
    s.deck([a, b, d, c], (p) => (p === a || p === b ? h : k), {
      foot: 2.9,
      side: 0x6e6e6e,
    });
  }

  for (const side of [0, 1] as const)
    handrail(
      s,
      ramp.map((row): [number, number, number] => [...row[side], row[2]])
    );

  // Down to its forecourt.
  s.steps(
    [
      [-161, 735],
      [-161, 727.9],
    ],
    [
      [-162.9, 735],
      [-162.7, 727.9],
    ],
    [APRON, PATH],
    3,
    { foot: 2.9 },
    0x848484
  );
  s.deck(
    [
      [-161.2, 735],
      [-154.9, 735.6],
      [-154.9, 728],
      [-161.2, 727.4],
    ],
    APRON,
    { foot: 2.3, side: 0x848484 },
    0x9c9c9c
  );

  for (const [radius, top, tone] of [
    [5.75, 2.62, 0x868686],
    [5.3, 2.78, 0x8a8a8a],
    [4.85, 2.94, 0x8e8e8e],
    [4.4, 3.1, 0x9a9a9a],
  ])
    s.deck(
      [...arc(radius), [-156, 731.7]],
      top,
      { foot: 1.9, side: 0x7e7e7e },
      tone
    );

  s.deck(
    [
      [-155, 735.4],
      [-154.4, 735.2],
      [-154.4, 728.2],
      [-155, 728.2],
    ],
    3.3,
    { foot: 3, side: 0x848484 },
    0x9a9a9a
  );

  for (const { ring, up, seed } of BEDS) {
    const any = chance(seed);
    const high = (p: Plan) => ground(p) + up / 1.15;
    kerb(s, [...ring, ring[0]], 0.22, up, 0x868686, 3);
    s.deck(ring, high, { up: -0.04 }, EARTH);

    for (const p of scattered(ring, 0.75, any))
      shrub(s, p, 0.75 + 0.35 * any(), any, 0x484848, high(p) - 0.05);
  }

  return s.build();
}

/** Timber seats on dark steel ends, some with half a back. */
const SEATS: [place: Plan, way: Plan, back: number][] = [
  [[-158.5, 751.8], [-0.97, 0.13], 1],
  [[-158.2, 748.9], [0.1, 1], 0],
  [[-151.4, 750.6], [-0.97, 0.16], 1],
  [[-147.7, 749.9], [0.08, 1], 0],
  [[-145.7, 749.6], [0.08, 1], 0],
  [[-143.3, 748.8], [0.08, 1], 0],
  [[-140, 748.9], [0.08, 1], 0],
  [[-137.6, 748.4], [0.97, -0.1], 1],
  [[-138.6, 745.7], [0.9, 0.35], 1],
  [[-134.9, 745.9], [0.97, -0.2], -1],
  [[-131.9, 743.2], [0.3, -0.95], -1],
  [[-170.5, 751.5], [0.05, 1], 1],
];

const LAMPS: Plan[] = [
  [-167.6, 753.7],
  [-155.8, 751.5],
  [-141.6, 749.4],
  [-127.9, 746.8],
];

/** The road's edge by the Cenotaph, with a rail to stop people crossing. */
const BOWEN: Plan[] = [
  [-186.6, 759.9],
  [-184.1, 757.1],
  [-181.8, 752.9],
  [-179.9, 748.4],
  [-178.5, 744],
];

function seats() {
  const s = new Shore([-152, 750]);
  const any = chance(23);

  for (const [p, direction, back] of SEATS) {
    const h = ground(p);
    const [x, y] = unit([0, 0], direction);

    const at = (along: number, across: number, up: number) =>
      s.at(
        [p[0] + x * along - y * across, p[1] + y * along + x * across],
        h,
        up
      );

    s.use(0x484848);

    for (const end of [-1.18, 1.18])
      s.beam(at(end, 0, -0.1), at(end, 0, 0.42), 0.66, 0.1);
    s.beam(at(-1.2, 0, 0.37), at(1.2, 0, 0.37), 0.6, 0.08);
    s.use(0x828282);

    for (let i = 0; i < 6; i++) {
      const across = -0.31 + i * 0.124;
      s.beam(at(-1.32, across, 0.45), at(1.32, across, 0.45), 0.105, 0.05);
    }

    if (!back) continue;

    for (const up of [0.6, 0.72, 0.84])
      s.beam(at(-1.2, back * 0.35, up), at(0.2, back * 0.35, up), 0.04, 0.1);
    s.use(0x484848);

    for (const along of [-1.1, 0.1])
      s.beam(at(along, back * 0.33, 0.4), at(along, back * 0.38, 0.92), 0.05);
  }

  for (const p of LAMPS) {
    const h = ground(p);
    const way: Plan = [0.98, -0.12];
    s.use(0x585858).post(p, h - 0.1, 1, 0.42, way);
    s.b.sides = 6;
    s.b.cylinder(s.at(p, h, 0.8), s.at(p, h, 9), 0.075);
    s.b.sides = 8;

    for (const side of [-0.55, 0.55]) {
      const q: Plan = [p[0] + way[0] * side, p[1] + way[1] * side];
      s.use(0x585858).beam(s.at(p, h, 8.3), s.at(q, h, 8.3), 0.05);
      s.beam(
        s.at([q[0] - 0.2, q[1]], h, 8.32),
        s.at([q[0] + 0.2, q[1]], h, 8.32),
        0.26,
        0.08
      );
      s.use(0x808080, 0xffffff).beam(
        s.at([q[0] - 0.17, q[1]], h, 8.26),
        s.at([q[0] + 0.17, q[1]], h, 8.26),
        0.22,
        0.03
      );
    }
  }

  // The trees' beds: a low edge of concrete.
  for (const ring of [
    [
      [-178.4, 757.2],
      [-171.3, 756.2],
      [-171.1, 746.8],
      [-177, 747.6],
      [-178.4, 757.2],
    ],
    [
      [-137.9, 744.8],
      [-134.2, 744.9],
      [-132.6, 742.6],
      [-133.6, 740.4],
      [-137, 740.6],
      [-138.6, 742.8],
      [-137.9, 744.8],
    ],
  ] satisfies Plan[][]) {
    kerb(s, ring, 0.16, 0.18, 0x868686);

    for (const p of scattered(ring, 1.5, any))
      shrub(s, p, 0.45 + 0.4 * any(), any, 0x484848);
  }

  kerb(
    s,
    [
      [-190, 763.1],
      [-186, 761],
      [-180, 758.7],
    ],
    0.3,
    0.45,
    0x9a9a9a
  );

  const line = close(BOWEN, 2);
  s.railing(line, (i) => ground(line[i]), {
    tall: 1.05,
    rails: [0.2, 0.6, 1.05],
    gap: 2,
  });

  streetWall(s, [
    [-160.4, 760.7],
    [-151.2, 758.8],
    [-136.2, 755.8],
    [-133.5, 755.6],
    [-130.9, 756.8],
    [-129.4, 759.2],
  ]);
  s.use(IRON);

  for (const p of plans([-141.3, 750.6], [-155.2, 753], [-128.6, 748.2])) {
    const h = ground(p);
    s.b.cylinder(s.at(p, h, -0.1), s.at(p, h, 0.95), 0.26);
  }

  return s.build();
}

export const cenotaphPlaza: Monument[] = [
  {
    id: "cenotaphStair",
    name: "The stair up to Parliament",
    site: Shore.site([-172, 770]),
    clear: 13,
    create: stair,
  },
  {
    id: "cenotaphForecourt",
    name: "The Cenotaph's forecourt",
    site: Shore.site([-162, 731]),
    clear: 15,
    create: memorial,
  },
  {
    id: "cenotaphSeats",
    name: "The Cenotaph's plaza",
    site: Shore.site([-152, 750]),
    create: seats,
  },
];
