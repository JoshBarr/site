import type { Vec } from "../../../../src/components/scene/models/builder";
import type { Plan } from "../../../../src/components/scene/port/wharfPlan";
import { between, chance, Shore, spaced } from "../monuments/shore";
import type { Monument } from "../monuments/types";
import { bollards, tussocks } from "./courtenayParts";
import { drawn } from "./cubaParts";
import { within } from "../street/within";
import ground from "./kumutotoGround.json";

// Whitmore Plaza, in the Harbour Board's old gates at the foot of Whitmore
// Street: the iron pillars and fences by the quay, a stand of old wharf piles,
// the boardwalk along the water, and the seats and bollards between. Its paving
// is plans/kumutoto.json.
//
// Where things are is off the council's aerial photo of 2025, and how high the
// tallest are off its lidar. The gates and the piles are drawn from
// L T McGuinness's photo of them. The gates' north side is in Site 10's shadow,
// so all but its first pillar is the south side's over again, and the piles'
// own heights and leans are guesses.

const MIDDLE: Plan = [0, 405];
const bare = drawn(ground);

/** Between the wharf and the plaza, where the wharf's own deck stops short. */
const APRON: Plan[] = [
  [-1.7, 385.4],
  [0.9, 383.4],
  [6.2, 384.5],
  [9.4, 395],
  [6.7, 396.9],
];

const EDGE = 1.99;

/** What there is to stand on. */
const floor = (p: Plan) =>
  within(p, APRON) ? Math.max(bare(p), EDGE) : bare(p);

const IRON = 0x3a3a3a;
const PLINTH = 0xa0a0a0;
const CONCRETE = 0xa8a8a8;
const PILE = 0x3e3e3e;
const TIMBER = 0x767676;

/** Along the pale strip across the plaza, and from there towards the sea. */
const turned = (along: number, across: number): Plan => [
  0.5 + along * 0.6034 + across * 0.7974,
  400 + along * 0.7974 - across * 0.6034,
];

/** The gates' line, and where the mirror of its south half is. */
const LINE = -17.05;
const HALF = 11.65;

const way = (from: Plan, to: Plan): Plan => {
  const long = Math.hypot(to[0] - from[0], to[1] - from[1]);

  return [(to[0] - from[0]) / long, (to[1] - from[1]) / long];
};

const ALONG = way(turned(0, 0), turned(1, 0));

/** Square in plan about a place, `wide` across, at each height. */
function turret(
  s: Shore,
  p: Plan,
  h: number,
  levels: [up: number, wide: number][]
) {
  const [x, y] = ALONG;

  s.b.loft(
    levels.map(([up, wide]) => {
      const r = wide / 2;
      // Its corners are cut off.
      const k = r * 0.62;

      return (
        [
          [r, k],
          [k, r],
          [-k, r],
          [-r, k],
          [-r, -k],
          [-k, -r],
          [k, -r],
          [r, -k],
        ] as const
      ).map(([a, c]): Vec =>
        s.at([p[0] + x * a - y * c, p[1] + y * a + x * c], h, up)
      );
    })
  );
}

/** An iron pillar with a lamp or a ball on it, on the concrete at `foot`. */
function pillar(
  s: Shore,
  p: Plan,
  h: number,
  foot: number,
  tall: number,
  lamp: boolean
) {
  s.use(IRON);
  turret(s, p, h, [
    [foot, 0.86],
    [foot + 1.16, 0.84],
    [foot + 1.24, 0.66],
    [foot + tall - 0.16, 0.6],
    [foot + tall - 0.1, 0.78],
    [foot + tall, 0.8],
    [foot + tall + 0.05, 0.5],
    [foot + tall + 0.42, 0.24],
  ]);

  if (!lamp) {
    const ball = foot + tall + 0.66;
    s.use(0x424242);
    turret(s, p, h, [
      [foot + tall + 0.4, 0.2],
      [ball - 0.22, 0.16],
      [ball - 0.14, 0.34],
      [ball, 0.42],
      [ball + 0.14, 0.34],
      [ball + 0.2, 0.14],
    ]);

    return;
  }

  const light = foot + tall + 0.72;
  turret(s, p, h, [
    [foot + tall + 0.4, 0.16],
    [light - 0.06, 0.14],
    [light, 0.3],
  ]);
  s.use(0xc8c8c8, 0xffffff);
  turret(s, p, h, [
    [light, 0.3],
    [light + 0.56, 0.56],
  ]);
  s.use(IRON);
  turret(s, p, h, [
    [light + 0.56, 0.66],
    [light + 0.62, 0.68],
    [light + 0.76, 0.3],
    [light + 0.96, 0.06],
  ]);

  // The bars round its glass.
  for (const k of [0, 1, 2, 3]) {
    const angle = (k * Math.PI) / 2 + Math.atan2(ALONG[1], ALONG[0]);

    const out = (r: number): Plan => [
      p[0] + Math.cos(angle) * r,
      p[1] + Math.sin(angle) * r,
    ];

    s.beam(s.at(out(0.16), h, light), s.at(out(0.3), h, light + 0.58), 0.035);
  }
}

/**
 * A fence of iron bars with a band of scrolls through the top, that swoops up
 * to the pillar at its start, and to the one at its end if there is one.
 */
function fence(
  s: Shore,
  from: Plan,
  to: Plan,
  h: number,
  foot: number,
  both: boolean
) {
  const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
  s.use(IRON);

  const top = (u: number) => {
    const near = Math.min(u, both ? long - u : Infinity);

    return foot + 1.72 + 0.95 * Math.exp(-near / 0.55);
  };

  const at = (u: number, up: number) =>
    s.at(between(from, to, u / long), h, up);

  const count = Math.round(long / 0.17);

  for (let i = 0; i <= count; i++) {
    const u = (i * long) / count;
    const spike = i % 2 ? 0.34 : 0.2;
    s.beam(at(u, foot + 0.12), at(u, top(u) + spike), 0.022, 0.022);
  }

  const steps = Math.max(5, Math.round(long / 0.6));

  for (const drop of [0, 0.34])
    for (let i = 0; i < steps; i++) {
      const [u, v] = [(i * long) / steps, ((i + 1) * long) / steps];
      s.beam(at(u, top(u) - drop), at(v, top(v) - drop), 0.04, 0.035);
    }

  for (const up of [0.14, 0.4])
    s.beam(at(0, foot + up), at(long, foot + up), 0.04);

  // The scrolls between the rails, as diamonds.
  const rings = Math.max(2, Math.round(long / 0.34));

  for (let i = 0; i < rings; i++) {
    const u = ((i + 0.5) * long) / rings;
    const mid = top(u) - 0.17;

    const corners = [
      at(u + 0.15, mid),
      at(u, mid + 0.15),
      at(u - 0.15, mid),
      at(u, mid - 0.15),
    ];

    for (const [k, p] of corners.entries())
      s.beam(p, corners[(k + 1) % 4], 0.03, 0.026);

    s.beam(at(u - 0.15, foot + 0.16), at(u + 0.15, foot + 0.38), 0.03, 0.026);
    s.beam(at(u - 0.15, foot + 0.38), at(u + 0.15, foot + 0.16), 0.03, 0.026);
  }
}

/** One side of the gates; `t` turns places on the south side to this one's. */
function gates(s: Shore, t: (along: number, across?: number) => Plan) {
  const wall = (from: number, to: number, across: number, wide: number) => {
    const line = [t(from, across), t(to, across)];
    const low = Math.min(...line.map(floor));
    s.use(PLINTH).bar(
      line,
      [-wide / 2, wide / 2],
      [low - 0.3, (i) => floor(line[i])],
      [0, 0.6]
    );
  };

  const heights = [3.55, -1.15, -2.05, -6.45, -10.8].map((u) => floor(t(u)));
  // The footpath pillars stand on the one wall.
  const level = Math.max(...heights);

  for (const [i, [u, tall, lamp]] of (
    [
      [3.55, 3.9, false],
      [-1.15, 3.9, false],
      [-2.05, 3.9, false],
      [-6.45, 3.75, true],
      [-10.8, 3.75, false],
    ] as const
  ).entries())
    pillar(s, t(u), Math.min(heights[i] + 0.08, level), 0.56, tall, lamp);

  // In from the corner pillar, square to the line of them, and along it.
  const inward: [Plan, Plan] = [t(3.55, LINE + 0.4), t(3.55, LINE + 5.4)];
  const h = floor(inward[0]);
  s.use(PLINTH).bar(
    [t(3.55, LINE - 0.55), inward[1]],
    [-0.45, 0.45],
    [h - 0.3, h],
    [0, 0.56]
  );
  fence(s, inward[0], inward[1], h, 0.56, false);
  wall(-11.3, -0.6, LINE, 0.95);
  fence(s, t(-2.4), t(-6.05), heights[2], 0.56, true);
  fence(s, t(-6.85), t(-10.4), heights[3], 0.56, true);

  // The leaf between the corner pillar and the next pair, which is open.
  fence(s, t(-0.75), t(2.3), heights[1], 0.1, false);

  // A low wall of squared timbers on from there towards the sea.
  const line = [t(3.3, LINE + 5.7), t(3.3, LINE + 12.9)];
  s.use(TIMBER).bar(
    line,
    [-0.3, 0.3],
    [floor(line[0]), floor(line[1])],
    [0.1, 0.48]
  );
  s.use(0x404040).bar(line, [-0.2, 0.2], [1.6, 1.95], [0, 0.12]);
}

/** Wharf piles that were pulled up and stood here: [e, n, how high, m]. */
const PILES: [number, number, number][] = [
  [-7, 404, 4.3],
  [-5.8, 403.7, 2.7],
  [-7.2, 402.2, 3.2],
  [-6, 401.9, 4.8],
  [-3.3, 402.1, 3.6],
  [-7.4, 401.3, 2.6],
  [-4.8, 399.7, 4.4],
  [-3.4, 400.1, 3.1],
  [-6.8, 399.2, 2.9],
  [-8.6, 398.2, 4.1],
  [-7.3, 398, 2.5],
  [-6, 397.6, 3.4],
  [-4.9, 398, 2.3],
];

function piles(s: Shore) {
  const any = chance(62);
  s.b.sides = 7;

  for (const [e, n, tall] of PILES) {
    const h = floor([e, n]);
    const [x, y] = [(any() - 0.5) * 0.09 * tall, (any() - 0.5) * 0.09 * tall];
    const top: Plan = [e + x, n + y];
    s.use(PILE).b.cylinder(s.at([e, n], h, -0.3), s.at(top, h, tall), 0.155);
    // An iron cap.
    s.use(0x2c2c2c).b.cylinder(
      s.at(top, h, tall - 0.08),
      s.at(top, h, tall + 0.03),
      0.2
    );
  }

  s.b.sides = 8;
}

/** Concrete blocks to sit on. */
const BLOCKS: Plan[] = [
  [-0.5, 398.2],
  [-2.2, 395.9],
  [-3.8, 393.9],
  [-5.3, 391.6],
  [-7, 389.1],
  [-8.6, 387.3],
  [-10.3, 384.9],
  [20.4, 426.9],
  [14.8, 419.3],
  [14.6, 407.3],
  [12.6, 404.7],
  [10.7, 402.2],
  [8.7, 399.5],
  [0.3, 387.5],
];

const POSTS: Plan[] = [
  [6.4, 396.2],
  [5.4, 394.8],
  [4.35, 393.3],
  [3.3, 391.9],
  [2.3, 390.5],
  [1.3, 389.1],
  [-1, 385.9],
  [-2, 384.3],
  [-3.4, 382.5],
  [-4.8, 380.7],
  [-6.8, 377.9],
  [-8.2, 375.8],
  [-9.5, 373.8],
  [-11.2, 371.9],
  [17.1, 410.1],
  [18.4, 412.3],
  [20.4, 415],
  [22, 417.6],
  [16.6, 421.6],
  [18.5, 423.7],
  [15.4, 420.2],
];

const BEDS: Plan[][] = [
  [
    [-18, 402.9],
    [-12.9, 409.4],
    [-10.1, 407.1],
    [-14.6, 401.1],
  ],
  [
    [1.2, 428.6],
    [7.4, 436.6],
    [10.5, 434.7],
    [4.4, 427],
  ],
];

/** Each side of the gates, with the lamp in the middle by itself. */
const pillars = [false, true].map((north): Monument => {
  const middle = turned(north ? HALF + 12.5 : HALF - 12.5, LINE);

  return {
    id: north ? "whitmoreGatesNorth" : "whitmoreGatesSouth",
    name: "The gates at Whitmore Street",
    site: Shore.site(middle),
    create() {
      const s = new Shore(middle);
      gates(s, (u, v = LINE) => turned(north ? HALF * 2 - u : u, v));

      return s.build();
    },
  };
});

const LAMP = turned(HALF, LINE);

const lamp: Monument = {
  id: "whitmoreGatesLamp",
  name: "The lamp between the gates at Whitmore Street",
  site: Shore.site(LAMP),
  create() {
    const s = new Shore(LAMP);
    const h = floor(LAMP);
    const ends = [turned(HALF, LINE - 0.6), turned(HALF, LINE + 5.1)];
    s.use(PLINTH).bar(ends, [-0.45, 0.45], [h - 0.3, h], [0, 0.7]);
    pillar(s, LAMP, h, 0.7, 4.3, true);

    fence(
      s,
      turned(HALF, LINE + 0.45),
      turned(HALF, LINE + 4.9),
      h,
      0.7,
      false
    );

    return s.build();
  },
};

const plaza: Monument = {
  id: "whitmorePlaza",
  name: "Whitmore Plaza",
  site: Shore.site(MIDDLE),
  create() {
    const s = new Shore(MIDDLE);
    piles(s);

    for (const p of BLOCKS)
      s.use(CONCRETE).post(p, floor(p) - 0.1, 0.55, 0.72, ALONG);

    bollards(s, POSTS, floor, { tall: 1.05, radius: 0.085, tone: 0x464646 });

    for (const [i, ring] of BEDS.entries()) {
      const edge = [...ring, ring[0]];
      s.use(0x8a8a8a).bar(
        edge,
        [-0.1, 0.1],
        [(k) => floor(edge[k]) - 0.2, (k) => floor(edge[k])],
        [0, 0.3]
      );
      tussocks(s, ring, floor, {
        gap: 0.95,
        tall: 1.3,
        lift: 0.1,
        leaves: 8,
        seed: 70 + i,
      });
    }

    // Two pairs of bins.
    const bins: Plan[] = [
      [-10.1, 408],
      [-9.7, 407.6],
      [3.4, 426.8],
      [3.8, 426.4],
    ];

    for (const [e, n] of bins) {
      const g = floor([e, n]);
      s.use(0x6a6a6a).b.cylinder(
        s.at([e, n], g, -0.1),
        s.at([e, n], g, 0.95),
        0.24
      );
      s.use(0x2c2c2c).b.cylinder(
        s.at([e, n], g, 0.95),
        s.at([e, n], g, 0.99),
        0.12
      );
    }

    return s.build();
  },
};

/** The sea edge that boards run up to, and how far in they start, m. */
const WALKS: [Plan, Plan, number][] = [
  [[9.4, 395.2], [27.1, 419.2], 3.75],
  [[-5.1, 374.7], [0.8, 383.4], 3.4],
];

const walk: Monument = {
  id: "kumutotoBoardwalk",
  name: "Kumutoto's boardwalk",
  site: Shore.site([8, 392]),
  create() {
    const s = new Shore([8, 392]);
    const any = chance(5);

    for (const [i, [from, to, deep]] of WALKS.entries()) {
      // As high as the wharf's own edge is (wharfPlan.ts).
      const h = i ? EDGE : 2.11;
      const [x, y] = way(from, to);
      const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
      const count = Math.round(long / 0.3);

      const inland = (p: Plan, by: number): Plan => [
        p[0] - y * by,
        p[1] + x * by,
      ];

      for (let k = 0; k < count; k++) {
        const [p, q] = [
          between(from, to, k / count),
          between(from, to, (k + 0.95) / count),
        ];

        // It's cut off at a slant where the wharf starts.
        const reach = (at: number) =>
          i ? deep : Math.min(deep, 0.5 + (at / count) * long * 1.15);

        s.deck(
          [
            inland(p, 0.35),
            inland(q, 0.35),
            inland(q, reach(k + 0.95)),
            inland(p, reach(k)),
          ],
          h,
          { up: 0.045 },
          (0x74 + Math.floor(any() * 4) * 5) * 0x10101
        );
      }

      // What's under the boards, along their back.
      s.use(0x4a4a4a).bar(
        [inland(between(from, to, i ? 0 : 0.14), deep), inland(to, deep)],
        [-0.06, 0.06],
        [1.5, h],
        [0, 0.04]
      );
    }

    return s.build();
  },
};

const ROOT: Plan = [9, 372];

/** Mooring posts, the timbers along its edge, and a sign with nothing on it. */
const wharf: Monument = {
  id: "kumutotoWharf",
  name: "Kumutoto Wharf",
  site: Shore.site(ROOT),
  create() {
    const s = new Shore(ROOT);

    // A hair lower than the wharf, so the two don't flicker where they're both
    // there, and up a little to the plaza, or its paving shows through.
    const inland = [APRON[0], APRON[4]];

    s.deck(
      APRON,
      (p) => (inland.includes(p) ? EDGE + 0.03 : EDGE - 0.012),
      { foot: 1.2 },
      0x868686
    );

    const moorings: Plan[] = [
      [21.2, 411.8],
      [15.8, 404.7],
      [9, 393.2],
      [9.3, 388.8],
      [10.7, 376.8],
      [12.3, 362],
      [13.9, 347],
      [15.2, 335],
      [7.3, 334],
    ];

    for (const [e, n] of moorings) {
      const top = n > 400 ? 2.11 : EDGE;
      s.use(0xb0b0b0).post([e, n], top, 0.62, 0.4, ALONG);
      s.use(0xb8b8b8).post([e, n], top + 0.5, 0.26, 0.5, ALONG);
      s.use(0x3a3a3a).post([e, n], top, 0.12, 0.56, ALONG);
    }

    // The heavy timbers along its edge over the rocks.
    const edges: Plan[][] = [
      [
        [1.25, 383],
        [2.05, 375.2],
        [3.55, 360.3],
      ],
      [
        [3.95, 356.9],
        [5.15, 345.3],
      ],
      [
        [5.5, 341.9],
        [6.45, 333.2],
      ],
    ];

    for (const line of edges)
      for (const [k, q] of spaced(line, 4.5).slice(1).entries()) {
        const p = spaced(line, 4.5)[k];
        s.use(k % 2 ? 0x7c7c7c : 0x868686).bar(
          [between(p, q, 0.02), between(p, q, 0.98)],
          [-0.16, 0.16],
          [EDGE, EDGE],
          [0, 0.3]
        );
      }

    s.use(0x2e2e2e).bar(
      [
        [3.2, 378.6],
        [4.1, 378.9],
      ],
      [-0.12, 0.12],
      [EDGE, EDGE],
      [0, 2.1]
    );

    return s.build();
  },
};

/** The lane's flax beds, each with a young tree in it. */
const FLAX: [Plan, number][] = [
  [[-12.6, 366], 1.25],
  [[-16.5, 359.2], 1.15],
  [[-19.5, 351], 1.3],
  [[-23.3, 343], 1.35],
  [[-27.5, 332.6], 1.9],
];

const lane: Monument = {
  id: "ladyElizabethLane",
  name: "Lady Elizabeth Lane",
  site: Shore.site([-24, 345]),
  create() {
    const s = new Shore([-24, 345]);

    for (const [i, [[e, n], r]] of FLAX.entries()) {
      // Long along the lane, and pointed.
      const ring: Plan[] = [
        [e - 0.9 * r, n - 1.5 * r],
        [e + 0.5 * r, n - 0.9 * r],
        [e + 1.1 * r, n + 1.3 * r],
        [e - 0.2 * r, n + 0.6 * r],
      ];

      s.deck(ring, floor, { up: 0.07, foot: 1.5 }, 0x464646);
      tussocks(s, ring, floor, {
        gap: 0.62,
        tall: 1,
        lift: 0.05,
        leaves: 11,
        tones: [0x4a4a4a, 0x565656, 0x626262],
        seed: 50 + i,
      });
    }

    // Hoops for bikes, and two bins.
    s.use(0xa4a4a4);

    const pairs: Plan[] = [
      [-11.9, 369],
      [-10.9, 367.6],
      [-14.7, 361.4],
      [-15.4, 360.4],
    ];

    for (const p of pairs) {
      const h = floor(p);
      const q: Plan = [p[0] + 0.62, p[1] - 0.34];

      for (const [a, b] of [
        [s.at(p, h, -0.1), s.at(p, h, 0.85)],
        [s.at(p, h, 0.85), s.at(q, h, 0.85)],
        [s.at(q, h, 0.85), s.at(q, h, -0.1)],
      ])
        s.beam(a, b, 0.05);
    }

    for (const [e, n] of [
      [-16.7, 356.9],
      [-16.1, 356.6],
    ]) {
      const g = floor([e, n]);
      s.use(0x707070).b.cylinder(
        s.at([e, n], g, -0.1),
        s.at([e, n], g, 0.95),
        0.25
      );
      s.use(0x2c2c2c).b.cylinder(
        s.at([e, n], g, 0.95),
        s.at([e, n], g, 0.99),
        0.13
      );
    }

    bollards(
      s,
      [
        [-33, 325],
        [-34, 323],
        [-35, 321],
        [-36.3, 335.2],
        [-37.3, 333],
        [-38.3, 331],
        [-39.2, 328.9],
        [-40.1, 326.7],
      ],
      floor,
      { tall: 1.05, radius: 0.085, tone: 0x464646 }
    );

    const blocks: Plan[] = [
      [-34, 337.2],
      [-33.3, 339.7],
      [-40.9, 324.1],
      [-42.3, 321.2],
    ];

    for (const [e, n] of blocks)
      s.use(CONCRETE).post(
        [e, n],
        floor([e, n]) - 0.1,
        0.52,
        0.85,
        [0.41, 0.91]
      );

    return s.build();
  },
};

export const whitmorePlaza: readonly Monument[] = [
  ...pillars,
  lamp,
  plaza,
  walk,
  wharf,
  lane,
];
