import type { Vec } from "../../../../src/components/scene/models/builder";
import type { Plan } from "../../../../src/components/scene/port/wharfPlan";
import {
  beside,
  between,
  chance,
  clip,
  Shore,
  spaced,
  STEEL,
  UNDER,
} from "./shore";
import type { Monument } from "./types";

// North Kumutoto's timber deck: flat boards that fold up out of it into backs
// to lean on, with rocks in the gaps, and two bridges over to the wharf.
//
// The plan's off the council's aerial photo of 2025 and the heights off its
// lidar, which has each fold. What's under the folds, the bridges' sides and
// the seats are from photos by Isthmus and L T McGuinness. Boards are drawn two
// at a time. How the deck's held up where no photo shows it is a guess.

const MIDDLE: Plan = [-6, 346];

/** The deck, all but its folds and the low end by the stream. */
const LEVEL = 2.01;

type Corner = readonly [e: number, n: number, h: number];

const BOARD = 0.3;
const TONES = [0x8a8a8a, 0x848484, 0x8e8e8e, 0x7e7e7e, 0x888888, 0x828282];
const EDGE = 0x747474;
const SEAT = 0x969696;
const SLAT = 0x4a4a4a;
const SHADE = 0x3e3e3e;

/** Which way boards run, a little west of north, and which way they're laid. */
const ALONG: Plan = [-0.0996, 0.995];

const over = (p: readonly number[]) => p[0] * ALONG[1] - p[1] * ALONG[0];

/** The height of a flat face at any place, by three of its corners. */
function slope([a, b, c]: readonly Corner[]) {
  const [u, v] = [b, c].map((q) => [q[0] - a[0], q[1] - a[1], q[2] - a[2]]);
  const turn = u[0] * v[1] - u[1] * v[0];
  const east = (u[2] * v[1] - u[1] * v[2]) / turn;
  const north = (u[0] * v[2] - u[2] * v[0]) / turn;

  return ([e, n]: Plan) => a[2] + (e - a[0]) * east + (n - a[1]) * north;
}

const plan = (corners: readonly Corner[]): Plan[] =>
  corners.map(([e, n]) => [e, n]);

/** Boards over a flat face, whatever way it leans. Its outline's convex. */
function boards(s: Shore, corners: readonly Corner[], any: () => number) {
  const h = slope(corners);
  const ring = plan(corners);
  const from = Math.floor(Math.min(...ring.map(over)) / BOARD);
  const to = Math.ceil(Math.max(...ring.map(over)) / BOARD);

  for (let i = from; i < to; i++) {
    const strip = clip(
      clip(ring, (p) => over(p) - i * BOARD),
      (p) => (i + 1) * BOARD - over(p)
    );

    if (strip.length < 3) continue;
    s.deck(strip, h, {}, TONES[Math.floor(any() * TONES.length)]);
  }
}

/** A heavy timber along an edge, its top at the corners' own heights. */
function timber(
  s: Shore,
  line: readonly Corner[],
  [wide, deep]: readonly [number, number],
  tone = EDGE
) {
  s.use(tone);

  for (const [i, q] of line.slice(1).entries()) {
    const p = line[i];
    s.beam(
      s.at([p[0], p[1]], p[2], 0.02 - deep / 2),
      s.at([q[0], q[1]], q[2], 0.02 - deep / 2),
      wide,
      deep
    );
  }
}

/** A fold: a face that leans up from the deck, seen from behind as well. */
function fold(
  s: Shore,
  low: Corner,
  high: Corner,
  end: Corner,
  any: () => number
) {
  boards(s, [low, high, end], any);
  s.use(SHADE).soffit(plan([low, high, end]), slope([low, high, end]), 0.16);
  timber(s, [low, high], [0.14, 0.34]);
  timber(s, [high, end], [0.1, 0.24]);

  // What holds its high end up.
  for (const t of [0.55, 0.78, 0.97]) {
    const p = between([low[0], low[1]], [high[0], high[1]], t);
    const top = low[2] + (high[2] - low[2]) * t;
    s.use(EDGE).post(p, 0.3, (top - 0.3) * 1.15 - 0.2, 0.2);
  }
}

/** A seat along a fold, or a bench on the deck. */
function seat(
  s: Shore,
  from: Plan,
  to: Plan,
  h: number,
  up: number,
  wide = 0.46
) {
  s.use(SEAT).beam(
    s.at(from, h, up - 0.09),
    s.at(to, h, up - 0.09),
    wide,
    0.18
  );
  s.use(SHADE);

  for (const t of [0.08, 0.5, 0.92])
    s.post(between(from, to, t), h - 0.1, up - 0.05, 0.22, [
      to[0] - from[0],
      to[1] - from[1],
    ]);
}

/** A bridge's side: dark slats that lean out, under a timber rail. */
function slatted(s: Shore, from: Plan, to: Plan, h: number, out: number) {
  const long = Math.hypot(to[0] - from[0], to[1] - from[1]);

  const [x, y] = [
    (-(to[1] - from[1]) / long) * out,
    ((to[0] - from[0]) / long) * out,
  ];

  const lean = (p: Plan, by: number): Plan => [p[0] + x * by, p[1] + y * by];
  const count = Math.round(long / 0.13);
  s.use(SLAT);

  for (let i = 0; i <= count; i++) {
    const p = between(from, to, i / count);
    s.beam(s.at(p, h, -0.12), s.at(lean(p, 0.34), h, 1), 0.03, 0.09);
  }

  for (const up of [0.06, 0.52, 0.94]) {
    const by = 0.34 * up + 0.05;
    s.beam(s.at(lean(from, by), h, up), s.at(lean(to, by), h, up), 0.03, 0.05);
  }

  s.use(EDGE).beam(
    s.at(lean(from, 0.34), h, 1.03),
    s.at(lean(to, 0.34), h, 1.03),
    0.2,
    0.07
  );
}

const at = (h: number, ...places: Plan[]): Corner[] =>
  places.map(([e, n]) => [e, n, h]);

// Corners more than one part of the deck meets at.
const TOE: Corner = [-15, 351.1, 2.42];
const TIP: Corner = [-6, 346.9, LEVEL];
const NORTH: Corner = [-10, 363.2, LEVEL];
const GAP: Corner = [-12.5, 340.2, LEVEL];

const deck: Monument = {
  id: "kumutotoDeck",
  name: "North Kumutoto's deck",
  site: Shore.site(MIDDLE),
  clear: 12,
  create() {
    const s = new Shore(MIDDLE);
    const any = chance(40);

    // The raised wedge, which slopes down to the rest on its north east side.
    boards(s, [TOE, [-8.9, 348.2, 2.42], [-13, 357.2, 2.42]], any);
    boards(
      s,
      [[-8.9, 348.2, 2.42], TIP, [-11.6, 359.8, LEVEL], [-13, 357.2, 2.42]],
      any
    );
    s.use(EDGE);

    const folds: Corner[][] = [
      [TOE, TIP],
      [TOE, [-13, 357.2, 2.42]],
      [
        [-13, 357.2, 2.42],
        [-11.6, 359.8, LEVEL],
      ],
    ];

    for (const [p, q] of folds) {
      const line = plan([p, q]);
      s.bar(line, [-0.09, 0.09], [1.5, (i) => (i ? q[2] : p[2])], [0, 0.03]);
    }

    // The flat deck round it.
    for (const ring of [
      at(LEVEL, [-14.1, 340.2], [-12.5, 340.2], [-6, 346.9], [-15, 351.1]),
      at(LEVEL, [-12.5, 340.2], [-1.3, 341.7], [-2.2, 344.2], [-6, 346.9]),
      at(LEVEL, [-6, 346.9], [-2.2, 344.2], [-2.7, 352.5]),
      at(LEVEL, [-6, 346.9], [-2.7, 352.5], [-10, 363.2], [-11.6, 359.8]),
      at(LEVEL, [-10, 363.2], [-3.5, 360.4], [-4.1, 362.6], [-5, 375]),
      at(LEVEL, [-14.1, 340.2], [-13.4, 335.5], [-3.6, 334.5], [-12.4, 340]),
      at(LEVEL, [-12.4, 340], [-3.6, 334.5], [-0.9, 336]),
    ])
      boards(s, ring, any);

    boards(
      s,
      [
        [-0.9, 336, LEVEL],
        [-3.6, 334.5, LEVEL],
        [-0.4, 332.3, 2.1],
      ],
      any
    );

    // The low deck by the stream, which climbs to meet the rest in the east.
    boards(
      s,
      [
        [-13, 332.7, 1.52],
        [-10.6, 329.4, 1.52],
        [-0.4, 332.3, 2.1],
      ],
      any
    );
    boards(
      s,
      [
        [-13, 332.7, 1.52],
        [-0.4, 332.3, 2.1],
        [-3.6, 334.5, LEVEL],
      ],
      any
    );
    boards(
      s,
      [
        [-10.6, 329.4, 1.52],
        [-0.2, 329, 1.34],
        [-0.4, 332.3, 2.1],
      ],
      any
    );
    boards(
      s,
      at(1.52, [-13, 332.7], [-12.9, 326], [-10.5, 326], [-10.6, 329.4]),
      any
    );
    boards(
      s,
      [
        [-10.6, 329.4, 1.52],
        [-10.5, 326, 1.5],
        [2.6, 326.9, 1.3],
        [2.8, 328.7, 1.32],
      ],
      any
    );
    timber(
      s,
      [
        [-10.6, 329.4, 1.56],
        [-0.4, 332.3, 2.15],
      ],
      [0.2, 0.3],
      SEAT
    );

    // Its folds. The one by the pavilion leans down to the low deck.
    fold(s, NORTH, [-2.8, 355.8, 2.98], [-2.7, 352.5, LEVEL], any);
    fold(s, GAP, [-1.4, 340.1, 3.12], [-1.3, 341.7, LEVEL], any);
    fold(s, [-12.4, 340, LEVEL], [-0.9, 337.3, 3.12], [-0.9, 336, LEVEL], any);
    boards(
      s,
      [
        [-13.1, 334.3, 2.34],
        [-3.6, 334.4, 2.04],
        [-13, 332.7, 1.53],
      ],
      any
    );
    timber(
      s,
      [
        [-13.1, 334.3, 2.36],
        [-3.6, 334.4, 2.06],
      ],
      [0.2, 0.4],
      SEAT
    );
    s.use(EDGE).deck(
      [
        [-13.1, 334.2],
        [-13, 332.7],
        [-13.1, 332.7],
        [-13.2, 334.2],
      ],
      slope([
        [-13.1, 334.3, 2.34],
        [-3.6, 334.4, 2.04],
        [-13, 332.7, 1.53],
      ]),
      { foot: 1.3 }
    );

    for (const [from, to, h, up] of [
      [[-7.5, 359], [-3.3, 352.7], LEVEL, 0.45],
      [[-9.1, 340.95], [-3.2, 341.4], LEVEL, 0.45],
      [[-7, 338.05], [-1.1, 336], LEVEL, 0.45],
      // Loose ones, along the rocks.
      [[-5.35, 372], [-5.25, 370], LEVEL, 0.48],
      [[-5.15, 369], [-5, 367], LEVEL, 0.48],
      [[-4.9, 366], [-4.75, 364], LEVEL, 0.48],
      [[-3.05, 351.5], [-2.9, 349.5], LEVEL, 0.48],
      [[-2.85, 348.9], [-2.75, 346.9], LEVEL, 0.48],
      [[-2.65, 346.3], [-2.55, 344.5], LEVEL, 0.48],
    ] as const)
      seat(s, [...from], [...to], h, up);

    // Timber round the edges, and down past the rocks.
    const rim: Corner[][] = [
      [...at(LEVEL, [-5, 375], [-4.1, 362.6])],
      [...at(LEVEL, [-2.7, 352.5], [-2.2, 344.2])],
      [
        [-0.9, 336, LEVEL],
        [-0.4, 332.3, 2.1],
        [-0.2, 329, 1.34],
      ],
      [...at(1.3, [2.8, 328.7], [2.6, 326.9])],
      [...at(1.31, [-0.2, 328.9], [2.8, 328.7])],
      [...at(LEVEL, [-13.4, 335.5], [-3.6, 334.5])],
      [NORTH, [-3.5, 360.4, LEVEL]],
    ];

    for (const line of rim) {
      timber(s, line, [0.2, 0.34]);
      s.use(SHADE).bar(
        plan(line),
        [-0.03, 0.03],
        [UNDER, (i) => line[i][2] - 0.2]
      );
    }

    // The edge by the paving is flush with it, in steel.
    s.use(STEEL).bar(
      [
        [-13, 332.7],
        [-13.4, 335.5],
        [-14.1, 340.2],
        [-15, 351.1],
      ],
      [-0.05, 0.05],
      [1.2, LEVEL],
      [0, 0.03]
    );
    s.bar(
      [
        [-11.6, 359.8],
        [-10, 363.2],
        [-5, 375],
      ],
      [-0.05, 0.05],
      [1.2, LEVEL],
      [0, 0.03]
    );

    bridges(s, any);
    edge(s);

    return s.build();
  },
};

function bridges(s: Shore, any: () => number) {
  for (const [a, b, c, d] of [
    at(LEVEL, [-4.1, 362.6], [-3.5, 360.4], [3.75, 357.35], [3.4, 359.9]),
    at(LEVEL, [-2.3, 343.9], [-1.4, 341.6], [5.3, 342.4], [5.05, 344.8]),
  ]) {
    boards(s, [a, b, c, d], any);
    s.use(SHADE).soffit(plan([a, b, c, d]), LEVEL, 0.35);
    const [p, q, r, t] = plan([a, b, c, d]);
    s.use(SLAT).bar([p, t], [-0.04, 0.04], [LEVEL, LEVEL], [-0.35, 0.05]);
    s.bar([q, r], [-0.04, 0.04], [LEVEL, LEVEL], [-0.35, 0.05]);
    slatted(s, p, t, LEVEL, 1);
    slatted(s, q, r, LEVEL, -1);
  }
}

/** The low end of it all: a wall to sit on by the water, and the steps. */
function edge(s: Shore) {
  s.deck(
    [
      [-10.55, 325],
      [0.6, 326.1],
      [0.5, 327],
      [-10.6, 326.1],
    ],
    2.1,
    { foot: 1.72, side: 0x828282 },
    0x9c9c9c
  );
  s.deck(
    [
      [-10.4, 325.35],
      [0.4, 326.4],
      [0.4, 326.9],
      [-10.4, 326],
    ],
    1.75,
    { foot: UNDER },
    0x4e4e4e
  );
  s.steps(
    [
      [-12.95, 326],
      [-13, 332.7],
    ],
    [
      [-14.2, 326],
      [-14.25, 332.7],
    ],
    [1.52, 2.06],
    3,
    { foot: 1 },
    0x9a9a9a
  );

  const rail: Vec[] = [
    s.at([-14.3, 331.6], 2.03, 0),
    s.at([-14.3, 331.6], 2.03, 0.92),
    s.at([-12.8, 331.6], 1.52, 0.92),
    s.at([-12.8, 331.6], 1.52, 0),
  ];

  s.use(0x8c8c8c);
  rail.slice(1).forEach((q, i) => s.beam(rail[i], q, 0.05));
}

/** The deck's edge over the rocks, north to south. */
const BANK: Plan[] = [
  [-5.1, 376.2],
  [-4.3, 368],
  [-3.9, 362],
  [-2.9, 355.8],
  [-2.5, 350],
  [-2, 343],
  [-1, 338],
  [-0.4, 332],
  [0.2, 327.6],
];

const rocks: Monument = {
  id: "kumutotoRocks",
  name: "the rocks by North Kumutoto's deck",
  site: Shore.site([-3, 350]),
  create() {
    const s = new Shore([-3, 350]);
    s.rocks(BANK, { wide: 4.6, top: 1.55, size: 0.95, toe: 3, seed: 27 });
    const any = chance(91);

    // Smaller ones in the deck's gaps, each on a bed of its own.
    const drops: [Plan[], number][] = [
      [
        [
          [-9.9, 363],
          [-3.6, 360.3],
          [-2.6, 356],
          [-2.9, 355.4],
        ],
        1.5,
      ],
      [
        [
          [-12.2, 340.05],
          [-1.2, 340.2],
          [-0.8, 337.2],
        ],
        1.55,
      ],
      [
        [
          [-13.1, 335.4],
          [-3.9, 334.5],
          [-13.1, 334.3],
        ],
        1.72,
      ],
    ];

    for (const [ring, h] of drops) {
      const fall = (p: Plan) => h - 0.045 * Math.max(p[0] + 12, 0);
      s.deck(ring, (p) => fall(p) - 0.12, { foot: UNDER }, 0x565656);
      const [from, to] = [ring[0], between(ring[1], ring[2], 0.5)];

      for (const p of spaced([from, to], 0.46)) {
        const t = Math.hypot(p[0] - from[0], p[1] - from[1]);
        const whole = Math.hypot(to[0] - from[0], to[1] - from[1]);

        const across = Math.hypot(
          ring[1][0] - ring[2][0],
          ring[1][1] - ring[2][1]
        );

        const wide = Math.max((t / whole) * across - 0.4, 0.05);
        const count = Math.max(1, Math.round(wide / 0.46));

        for (let i = 0; i < count; i++) {
          const k = (i + 0.5) / count;

          const [a, b] = [
            between(from, ring[1], t / whole),
            between(from, ring[2], t / whole),
          ];

          const q = between(a, b, k);

          const own: Plan = [
            q[0] + (any() - 0.5) * 0.2,
            q[1] + (any() - 0.5) * 0.2,
          ];

          s.boulder(own, fall(own) - 0.03, 0.42 + 0.2 * any(), any);
        }
      }
    }

    // The big squared timbers that lie along their top.
    s.use(EDGE);

    for (const line of [beside(BANK.slice(0, 3), -0.1)])
      s.bar(line, [-0.3, 0.1], [1.1, 1.62]);

    return s.build();
  },
};

export const kumutotoDeck: readonly Monument[] = [deck, rocks];
