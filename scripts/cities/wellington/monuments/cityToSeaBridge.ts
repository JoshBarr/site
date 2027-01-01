import type { Vec } from "../../../../src/components/scene/models/builder";
import type { Plan } from "../../../../src/components/scene/port/wharfPlan";
import {
  beside,
  between,
  chance,
  level,
  PALE,
  Shore,
  spaced,
  STEEL,
  WALL,
} from "./shore";
import type { Monument } from "./types";

// The City to Sea Bridge, from Civic Square over Jervois Quay to the lagoon:
// brick, then asphalt with Paratene Matchitt's timber carvings standing on it,
// a walk along the sea side that comes down a ramp at the south, and the stair
// at the north between a concrete wall and leaning timber fins.
//
// The plan's off the council's aerial photo of 2025 and the levels are its
// lidar's. What it's made of, and what stands on it, is from the user's photos.
// The carvings are only their outlines and about how high they are, and the
// timbers along the north-west side are so many of about that size.

const MIDDLE: Plan = [-72, -334];

const SURVEY: Plan[] = [
  [-91.2, -335],
  [-79, -326],
  [-69, -312],
  [-69, -289],
  [-62, -289],
  [-60, -311],
  [-57, -342],
  [-55, -351],
  [-51, -371],
  [-51, -377],
  [-58, -377],
  [-64, -352],
  [-91.2, -352.8],
];

/** The deck, by how far east. It comes down to the stair at the north. */
const deck = ([e, n]: Plan) =>
  Math.min(
    level(
      [
        [-91, 7.9],
        [-86, 8.1],
        [-80, 8.35],
        [-75, 8.35],
        [-70, 7.95],
        [-65, 7.6],
      ],
      e
    ),
    7.5 + Math.max(-313 - n, 0) * 0.12
  );

/** The walk along the sea side, and its ramp, by how far south. */
const walk = ([, n]: Plan) =>
  level(
    [
      [312, 7.5],
      [318, 7.45],
      [324, 7],
      [330, 6.7],
      [334, 6.35],
      [340, 6],
      [349, 5.5],
      [360, 4.8],
      [371, 3.95],
    ],
    -n
  );

const DEEP = 1.1;

/** The north-west side. */
const PARAPET: Plan[] = [
  [-91.2, -336],
  [-85.9, -332.2],
  [-80.6, -328.4],
  [-78.2, -327.2],
  [-78.1, -324.9],
  [-75, -322],
  [-71.8, -318.5],
  [-67.2, -313.1],
];

const SOUTH: Plan[] = [
  [-62.7, -349],
  [-76.2, -349.6],
  [-89.1, -351.2],
];

/** Where the brick stops. */
const SEAM: Plan[] = [
  [-85.6, -332],
  [-83.2, -335.3],
  [-80, -337.8],
  [-77.2, -340.3],
  [-77.35, -344.7],
  [-78.4, -349.86],
];

/** The step down from the deck to the walk. */
const INNER: Plan[] = [
  [-64.9, -313],
  [-65, -320],
  [-64.7, -325],
  [-63.6, -334],
  [-63.4, -335.8],
];

/** The outside of the walk. */
const OUTER: Plan[] = [
  [-62.06, -315.9],
  [-62, -320.1],
  [-61.8, -324.7],
  [-61.3, -328.5],
  [-60.7, -331.8],
  [-59.85, -335.3],
  [-59.1, -337.9],
];

const WIDE_STEPS: [top: [Plan, Plan], foot: [Plan, Plan]] = [
  [
    [-65.1, -339.85],
    [-66.5, -336.6],
  ],
  [
    [-62.35, -339.1],
    [-63.4, -335.8],
  ],
];

/** The ramp's two walls. */
const RAMP_WEST: Plan[] = [
  [-64.3, -339.9],
  [-62.06, -352],
  [-60.7, -360],
  [-57.8, -372],
];

const RAMP_EAST: Plan[] = [
  [-60.1, -342],
  [-59.7, -352],
  [-57.6, -362],
  [-54, -371.5],
];

const STAIR = {
  foot: -289,
  top: -312,
  west: -67.7,
  east: -63.9,
  low: 1.32,
  high: 7.5,
};

/** Outlines of what's carved, and how high each is, m. */
const CARVINGS: [ring: Plan[], tall: number][] = [
  [
    [
      [-67.8, -321.8],
      [-66.85, -324.2],
      [-68.7, -326.5],
      [-69.65, -324.1],
    ],
    0.42,
  ],
  [
    [
      [-68.8, -328.7],
      [-67.35, -331.1],
      [-69.06, -334],
      [-70.4, -331.1],
    ],
    0.42,
  ],
  [
    [
      [-72.8, -332.35],
      [-71.2, -333.5],
      [-72.7, -334.1],
    ],
    0.5,
  ],
  [
    [
      [-74.4, -341.6],
      [-72.3, -341.7],
      [-73.9, -343.1],
    ],
    0.5,
  ],
  [
    [
      [-71.5, -336.7],
      [-70.3, -336.6],
      [-69.9, -338.5],
      [-71, -338.8],
    ],
    0.45,
  ],
  [
    [
      [-72.7, -343.7],
      [-70.7, -343.7],
      [-72.5, -345.7],
    ],
    0.6,
  ],
  [
    [
      [-74, -347.1],
      [-69, -345],
      [-68.7, -346],
      [-72, -347],
    ],
    0.4,
  ],
  [
    [
      [-68.4, -344.2],
      [-67.2, -344],
      [-66.4, -343.6],
      [-66.5, -344.8],
      [-67.2, -344.5],
    ],
    0.4,
  ],
  [
    Array.from({ length: 10 }, (_, i): Plan => {
      const angle = (i / 10) * Math.PI * 2;

      return [-71 + 0.8 * Math.cos(angle), -340.4 + 0.8 * Math.sin(angle)];
    }),
    0.45,
  ],
];

type Symbol = "crescent" | "ring" | "star" | "heart" | "rings";

const POLES: [Plan, Symbol][] = [
  [[-78.5, -334.9], "star"],
  [[-78.5, -337.9], "crescent"],
  [[-75.35, -342.9], "ring"],
  [[-76.7, -346.6], "heart"],
  [[-72.8, -345.9], "rings"],
];

/** A symbol's line, about a middle, m across and up. */
const SYMBOLS: Record<Symbol, [x: number, y: number][]> = {
  ring: round(0.62, 12),
  rings: round(0.34, 8),
  star: Array.from({ length: 13 }, (_, i): [number, number] => {
    const angle = (i / 12) * Math.PI * 2 + Math.PI / 2;
    const r = i % 2 ? 0.34 : 0.68;

    return [r * Math.cos(angle), r * Math.sin(angle)];
  }),
  heart: [
    [0, -0.7],
    [0.58, 0.05],
    [0.52, 0.45],
    [0.22, 0.52],
    [0, 0.25],
    [-0.22, 0.52],
    [-0.52, 0.45],
    [-0.58, 0.05],
    [0, -0.7],
  ],
  crescent: Array.from({ length: 9 }, (_, i): [number, number] => {
    const angle = Math.PI * (0.92 + (i / 8) * 1.16);

    return [0.66 * Math.cos(angle), 0.35 + 0.66 * Math.sin(angle)];
  }),
};

function round(r: number, count: number) {
  return Array.from({ length: count + 1 }, (_, i): [number, number] => {
    const angle = (i / count) * Math.PI * 2;

    return [r * Math.cos(angle), r * Math.sin(angle)];
  });
}

/** Weathered timber, each piece its own. */
const weathered = (any: () => number) =>
  (0x74 + Math.floor(any() * 0x2c)) * 0x10101;

export const cityToSeaBridge: Monument = {
  id: "cityToSeaBridge",
  name: "City to Sea Bridge",
  site: Shore.site(MIDDLE),
  gone: [
    {
      outline: SURVEY.map(([e, n]) => [e - MIDDLE[0], MIDDLE[1] - n]),
      high: 22,
      dark: true,
    },
  ],
  create() {
    const s = new Shore(MIDDLE);
    const { b } = s;
    const any = chance(11);

    // The deck: brick from the square, then asphalt.
    const brick: Plan[] = [
      ...PARAPET.slice(0, 1),
      ...SEAM,
      SOUTH[2],
      [-90.6, -351.3],
      [-92, -340.4],
      [-90.4, -339.4],
      [-90.6, -336.5],
    ];

    const asphalt: Plan[] = [
      ...PARAPET.slice(2),
      ...INNER,
      WIDE_STEPS[0][1],
      WIDE_STEPS[0][0],
      RAMP_WEST[0],
      SOUTH[0],
      SOUTH[1],
      ...SEAM.toReversed(),
    ];

    for (const [ring, tone] of [
      [brick, 0x8a8a8a],
      [asphalt, 0x505050],
    ] as const) {
      s.use(tone).sloped(ring, deck, ([e]) => e, [-86, -80, -75, -70]);
      s.use(0x707070).soffit(ring, deck, DEEP);
    }

    // The bricks are laid in bands.
    s.use(0x7a7a7a);

    for (let k = 1; k < 8; k++) {
      const [p, q]: Plan[] = [
        [-89.6 + k * 1.35, -335.4 - k * 0.55],
        [-90.6 + k * 1.5, -350.6],
      ];

      s.beam(s.at(p, deck(p), 0.004), s.at(q, deck(q), 0.004), 0.16, 0.012);
    }

    // The walk along the sea side, and the ramp down from it.
    const landing: Plan[] = [
      [-68.1, -312],
      [-61.8, -311.3],
      OUTER[0],
      [-64.95, -315.9],
      INNER[0],
      PARAPET.at(-1)!,
    ];

    s.deck(landing, 7.5, {}, 0x6c6c6c);
    s.use(0x707070).soffit(landing, 7.5, 0.9);

    const strip: Plan[] = [
      ...OUTER,
      [-58.4, -341.9],
      ...RAMP_EAST,
      ...RAMP_WEST.toReversed(),
      WIDE_STEPS[1][0],
      ...INNER.slice(1).toReversed(),
      [-64.95, -315.9],
    ];

    s.use(0x666666).sloped(
      strip,
      walk,
      ([, n]) => -n,
      [318, 324, 330, 334, 340, 349, 360]
    );
    s.use(0x707070).soffit(strip, walk, 0.9);
    s.steps(
      WIDE_STEPS[1],
      WIDE_STEPS[0],
      [6.05, 7.62],
      8,
      { foot: 5.6, nose: 0x8a8a8a },
      0x787878
    );

    // Down the last of it.
    s.steps(
      [
        [-56.4, -378.4],
        [-52.4, -378],
      ],
      [RAMP_WEST[3], RAMP_EAST[3]],
      [1.75, 3.95],
      13,
      { foot: 1 },
      0x7c7c7c
    );

    // What the deck stands on: columns in the median and by the water.
    const over = (p: Plan, top: (p: Plan) => number, deep: number) =>
      s.at(p, top(p), -deep);

    const median: Plan[] = [
      [-79.3, -329.8],
      [-77.8, -337],
      [-76.5, -344.5],
    ];

    const shore: Plan[] = [
      [-62.9, -317.2],
      [-62.6, -324.7],
      [-61.9, -331.7],
    ];

    for (const p of median) {
      s.use(WALL);
      b.sides = 10;
      b.cylinder(s.at(p, 0.6), over(p, deck, DEEP), 0.42);
      b.sides = 8;
    }

    for (const p of shore)
      s.use(PALE).beam(s.at(p, 0.6), over(p, walk, 0.8), 0.55, 0.9);
    s.use(0x7e7e7e);

    for (const [p, q] of [median, shore].flatMap((row) => [
      [row[0], row[1]],
      [row[1], row[2]],
    ])) {
      const top = p[0] < -70 ? deck : walk;
      const deep = p[0] < -70 ? DEEP : 0.9;
      s.beam(over(p, top, deep + 0.3), over(q, top, deep + 0.3), 0.7, 0.6);
    }

    median.forEach((p, i) => {
      const q = shore[i];
      s.beam(
        over(p, deck, DEEP + 0.35),
        s.at(q, Math.min(deck(q), walk(q)), -1.3),
        0.8,
        0.7
      );
    });

    // Solid concrete either side of the way through by the water, each pour
    // its own grey.
    const pours = (
      path: Plan[],
      sides: [number, number],
      top: (p: Plan) => number,
      up: number,
      low = 0.9
    ) => {
      const line = spaced(path, 3.4);

      for (let i = 1; i < line.length; i++) {
        const tone = 0x84 + Math.floor(any() * 0x18);
        const pair = [line[i - 1], line[i]];
        s.use(tone * 0x10101).bar(
          pair,
          sides,
          [low, (k) => top(pair[k])],
          [0, up]
        );
        // The joint after it.
        s.use(0x565656).bar(
          [between(pair[0], pair[1], 0.99), pair[1]],
          [sides[0] - 0.012, sides[1] + 0.012],
          [low, (k) => top(pair[k])],
          [0, up - 0.05]
        );
      }
    };

    pours(
      [[-59.3, -337.6], [-59.2, -344], RAMP_EAST[1]],
      [-0.2, 0.25],
      walk,
      -0.1
    );
    pours([[-64.4, -338.4], RAMP_WEST[1]], [-0.2, 0.2], deck, -0.6);
    pours(RAMP_WEST, [-0.2, 0.16], walk, 1.02);
    pours(RAMP_EAST, [-0.16, 0.2], walk, 1.02);

    // A lower wall in front of the ramp, planted behind.
    const front: Plan[] = [
      [-58.9, -352.2],
      [-57, -352],
      [-55.5, -363],
      [-52.3, -371.5],
    ];

    const own = [2.3, 2.6, 3.2, 2.7];
    s.deck([...front, ...RAMP_EAST.slice(1).toReversed()], 2.2, {}, 0x4e4e4e);
    s.use(PALE).bar(front, [-0.14, 0.14], [0.9, (i) => own[i]]);
    s.deck(
      [
        [-59.2, -342],
        [-58, -342],
        [-57.7, -349.5],
        [-59.2, -349.5],
      ],
      2.1,
      { foot: 1, side: PALE },
      0x5a5a5a
    );

    // The stair at the north, solid under it.
    const { foot, top, west, east, low, high } = STAIR;
    s.steps(
      [
        [west, foot],
        [east, foot],
      ],
      [
        [west, top],
        [east, top],
      ],
      [low, high],
      36,
      { foot: 0.7 },
      0x868686
    );

    const flight: Plan[] = [
      [west, foot + 1.6],
      [west, foot],
      [west, top],
      PARAPET.at(-1)!,
    ];

    s.use(PALE).bar(
      flight,
      [-0.02, 0.32],
      [0.7, (i) => [low, low, high, high][i]],
      [0, 1.15]
    );
    s.use(0xa8a8a8).bar(
      flight.slice(1, 3),
      [-0.14, -0.09],
      [(i) => [low, high][i], (i) => [low, high][i]],
      [0.92, 0.97]
    );
    pours(
      [
        [east + 0.25, -300],
        [east + 0.25, top],
        [-61.9, top],
        [-61.9, -315.4],
      ],
      [-0.2, 0.2],
      ([, n]) =>
        Math.min(low + ((foot - n) * (high - low)) / (foot - top), high),
      -0.75
    );

    // Fins of timber lean out along the stair and the walk, and rails between.
    const fins = (path: Plan[], floor: (p: Plan) => number, gap: number) => {
      const line = spaced(path, gap);
      const out = beside(line, -0.28);

      line.forEach((p, i) => {
        const next = line[Math.min(i + 1, line.length - 1)];
        const back = line[Math.max(i - 1, 0)];
        const long = Math.hypot(next[0] - back[0], next[1] - back[1]);
        const lean = 0.34 + 0.12 * any();

        const way = (p: Plan, by: number): Plan => [
          p[0] + ((next[0] - back[0]) / long) * by,
          p[1] + ((next[1] - back[1]) / long) * by,
        ];

        const h = floor(p);
        s.use((0xa6 + Math.floor(any() * 0x1c)) * 0x10101).beam(
          s.at(way(p, lean), h, -0.95),
          s.at(way(out[i], -lean), h, 1.45 + 0.3 * any()),
          0.13,
          0.3
        );
      });

      const at = (up: number) => line.map((p) => s.at(p, floor(p), up));
      s.use(0xb2b2b2);

      for (const up of [0.12, 0.42, 0.72, 1.02]) {
        const rail = at(up);

        for (let i = 1; i < rail.length; i++)
          s.beam(rail[i - 1], rail[i], 0.05, 0.11);
      }

      s.use(0x868686);
      const edge = at(-0.2);

      for (let i = 1; i < edge.length; i++)
        s.beam(edge[i - 1], edge[i], 0.12, 0.42);
    };

    fins(OUTER.toReversed(), walk, 1.05);
    fins(
      [
        [east, top],
        [east, foot + 0.4],
      ],
      ([, n]) => low + ((foot - n) * (high - low)) / (foot - top),
      1.05
    );
    // The big one at the foot of the stair.
    s.use(0x9c9c9c).beam(
      s.at([east, foot + 0.9], low, -0.3),
      s.at([east + 0.35, foot + 0.1], low, 3.1),
      0.24,
      0.42
    );

    // The two lookouts are boarded in.
    const lookouts: [Plan[], (p: Plan) => number][] = [
      [
        [
          [-64.2, -311.3],
          [-61.8, -311.3],
          [-61.8, -315.7],
        ],
        () => 7.5,
      ],
      [
        [
          [-59.1, -337.9],
          [-58.3, -341.9],
          [-60, -342.1],
        ],
        walk,
      ],
    ];

    for (const [path, floor] of lookouts) {
      const hs = (i: number) => floor(path[i]);
      s.use(PALE).bar(path, [-0.06, 0.2], [hs, hs], [-0.95, 0.02]);

      for (let k = 0; k < 5; k++)
        s.use(weathered(any)).bar(
          path,
          [-0.1 + (k % 2) * 0.02, 0.02],
          [hs, hs],
          [0.04 + k * 0.23, 0.25 + k * 0.23]
        );
      s.use(0x6a6a6a).bar(path, [-0.16, 0.1], [hs, hs], [1.19, 1.27]);
    }

    // The deck's edge over the walk.
    const inner = (i: number) => deck(INNER[i]);
    s.use(WALL).bar(
      INNER,
      [0, 0.35],
      [(i) => walk(INNER[i]) - 0.2, inner],
      [0, 0.42]
    );

    // The north-west side: concrete, with a heap of old wharf timbers along it.
    const edge = (i: number) => deck(PARAPET[i]);
    s.use(PALE).bar(PARAPET, [-0.3, 0], [edge, edge], [-DEEP - 0.1, 0.62]);
    const along = spaced(PARAPET.slice(1), 2.15);

    for (let i = 1; i < along.length; i++) {
      const [p, q] = [along[i - 1], along[i]];
      const h = deck(p);
      const long = Math.hypot(q[0] - p[0], q[1] - p[1]);
      const [x, y] = [(q[0] - p[0]) / long, (q[1] - p[1]) / long];

      const at = (d: number, across: number, up: number): Vec =>
        s.at([p[0] + x * d + y * across, p[1] + y * d - x * across], h, up);

      const tilt = (any() - 0.5) * 0.35;
      const lean = 0.25 + 0.3 * any();
      // A leaning panel of three or four planks, the seat inside it.
      const planks = 3 + Math.floor(any() * 2);

      for (let k = 0; k < planks; k++) {
        const up = 0.55 + k * 0.33;
        const across = -0.1 - lean * (k / planks);
        s.use(weathered(any)).beam(
          at(0.06 + 0.2 * any(), across, up - tilt / 2),
          at(long - 0.06 - 0.2 * any(), across, up + tilt / 2),
          0.18,
          0.31
        );
      }

      s.use(weathered(any)).beam(
        at(0.1, 0.42, 0.4),
        at(long - 0.1, 0.42, 0.4),
        0.6,
        0.16
      );
      s.use(0x666666).beam(at(0.3, 0.4, 0), at(0.3, 0.4, 0.36), 0.35, 0.4);

      if (i % 3 === 1) {
        // A post out of the heap, cut at an angle.
        s.use(0xa2a2a2).beam(
          at(long * 0.5, -0.25, -0.2),
          at(long * 0.5 + 0.5 * (any() - 0.5), -0.5, 1.9 + 0.5 * any()),
          0.3,
          0.42
        );
      }
    }

    // The fan of timbers over it, about where the two halves meet.
    const fan: Plan = [-78, -326];

    for (let k = -4; k <= 4; k++) {
      const angle = k * 0.3;
      const reach = 1.9 - 0.06 * k * k;

      const tip: Plan = [
        fan[0] + 0.75 * Math.sin(angle) * reach,
        fan[1] + 0.66 * Math.sin(angle) * reach,
      ];

      s.use(k % 2 ? 0x707070 : 0x8c8c8c).beam(
        s.at(fan, deck(fan), 1.2),
        s.at(tip, deck(fan), 1.2 + Math.cos(angle) * reach * 0.72),
        0.09,
        0.24
      );
    }

    // The south side: a plain wall, then seats between tall white hoops.
    const south = (i: number) => deck(SOUTH[i]);
    s.use(0xb0b0b0).bar(SOUTH, [-0.35, 0], [south, south], [-DEEP - 0.1, 0.35]);
    s.use(0xb0b0b0).bar(
      SOUTH.slice(1),
      [-0.4, 0.02],
      [(i) => south(i + 1), (i) => south(i + 1)],
      [0, 1.15]
    );

    const row: Plan[] = Array.from({ length: 5 }, (_, i) =>
      between([-74.3, -349.1], [-64.4, -348.7], i / 4)
    );

    for (const [i, p] of row.entries()) {
      const h = deck(p);

      const at = (across: number, up: number) =>
        s.at([p[0], p[1] + across], h, up);

      const tall = 1.75 + 0.12 * i;

      // Up from the back, over and down in front, thick at the foot.
      const hoop: [number, number][] = [
        [-0.35, -0.2],
        [-0.42, tall * 0.55],
        [-0.3, tall * 0.88],
        [0, tall],
        [0.3, tall * 0.9],
        [0.5, tall * 0.55],
        [0.95, 0.35],
        [1.25, 0],
      ];

      s.use(0xb8b8b8);

      for (let k = 1; k < hoop.length; k++)
        s.beam(at(...hoop[k - 1]), at(...hoop[k]), 0.26, 0.34);

      if (!i) continue;
      const q = row[i - 1];

      for (const [across, up, deep] of [
        [0.45, 0.42, 0.62],
        [-0.1, 0.75, 0.16],
        [-0.22, 1.08, 0.16],
      ])
        s.use(weathered(any)).beam(
          s.at([q[0] + 0.1, q[1] + across], h, up),
          s.at([p[0] - 0.1, p[1] + across], h, up),
          deep,
          deep > 0.3 ? 0.14 : 0.26
        );
    }

    // The carvings: pale timber, and what's cut into the two diamonds.
    for (const [i, [ring, tall]] of CARVINGS.entries()) {
      const middle = ring.reduce<Plan>(
        ([x, y], [e, n]) => [x + e / ring.length, y + n / ring.length],
        [0, 0]
      );

      const h = deck(middle);
      s.deck(ring, h, { foot: h - 0.05, side: 0x909090, up: tall }, 0xa8a8a8);

      if (i > 1) continue;

      const small = ring.map((p) => between(middle, p, 0.72));
      s.deck(small, h, { foot: h, side: 0x747474, up: tall + 0.01 }, 0x6c6c6c);

      // Four carved points, up from the middle.
      ring.forEach((p, k) => {
        const next = ring[(k + 1) % 4];
        const apex = s.at(middle, h, tall + 0.35);
        const [m, r] = [between(middle, p, 0.66), between(middle, next, 0.2)];
        const l = between(middle, ring[(k + 3) % 4], 0.2);
        s.use(0xb4b4b4);
        b.triangle(
          s.at(middle, h),
          s.at(l, h, tall + 0.01),
          s.at(m, h, tall + 0.01),
          apex
        );
        b.triangle(
          s.at(middle, h),
          s.at(m, h, tall + 0.01),
          s.at(r, h, tall + 0.01),
          apex
        );
      });
    }

    // A star set in the deck by the fan.
    const star: Plan[] = Array.from({ length: 8 }, (_, i) => {
      const angle = (i / 8) * Math.PI * 2 + 0.3;
      const r = i % 2 ? 0.3 : 0.85;

      return [-77 + r * Math.cos(angle), -326.8 + r * Math.sin(angle)];
    });

    s.deck(star, deck, { up: 0.015 }, 0xb4b4b4);

    // Poles, each with a sign of the sky or the heart on top.
    for (const [i, [p, symbol]] of POLES.entries()) {
      const h = deck(p);
      const tall = 7.4 + 0.25 * i;
      s.use(STEEL);
      b.cylinder(s.at(p, h, -0.1), s.at(p, h, tall), 0.075);
      const turn = 0.5 + 0.2 * i;

      const draw = (line: [number, number][], up: number) => {
        const points = line.map(([x, y]) =>
          s.at(
            [p[0] + x * Math.cos(turn), p[1] + x * Math.sin(turn)],
            h,
            up + y
          )
        );

        for (let k = 1; k < points.length; k++)
          s.beam(points[k - 1], points[k], 0.09);
      };

      draw(SYMBOLS[symbol], tall + 0.66);

      // Smaller ones down the pole.
      if (i % 2) draw(round(0.26, 8), tall - 1.1);
      else
        draw(
          SYMBOLS.star.map(([x, y]) => [x * 0.5, y * 0.5]),
          tall - 1
        );
    }

    return s.build();
  },
};
