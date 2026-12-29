import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { finished, Spot } from "./forms";
import type { Monument } from "./types";

// The jump platform over the cut in Taranaki Street Wharf, by Wraight +
// Associates, of 2012: a stair in a steel cage that winds up the old piles,
// with places to jump from at two levels.
//
// The plan, every step's height, the cage and the piles are the architects'
// own drawings as Architecture Now printed them, with its photos. The plan is
// laid over the council's aerial photo of 2025. How the struts meet the piles
// is simpler than it is, and the wharf's timbers under it are left out.
//
// The site is the wharf's deck. x is east and z is south.

const STEEL = 0x424242;
const BOARDS = 0x8c8c8c;
const TREAD = 0x969696;
const EDGE = 0xb4b4b4;
const TIMBER = 0x767676;

/** A place on the plan as printed. */
type Mark = readonly [x: number, y: number];

/** And how high over the wharf it is, m. */
type Step = readonly [x: number, y: number, level: number];

/** How the plan as printed lies on the wharf. */
const TURN = (-142.8 * Math.PI) / 180;
const PER_METRE = 126;

const at = ([x, y]: Mark, level: number): Vec => {
  const [dx, dy] = [(x - 700) / PER_METRE, (y - 540) / PER_METRE];

  return [
    0.63 + Math.cos(TURN) * dx - Math.sin(TURN) * dy,
    level,
    -1.12 + Math.sin(TURN) * dx + Math.cos(TURN) * dy,
  ];
};

/** The flat parts, from the wharf up. */
const DECKS: readonly { level: number; outline: readonly Mark[] }[] = [
  {
    level: 0.18,
    outline: [
      [780, 470],
      [600, 445],
      [463, 455],
      [475, 585],
      [605, 592],
      [735, 660],
    ],
  },
  {
    level: 1.62,
    outline: [
      [222, 577],
      [150, 580],
      [148, 598],
      [68, 596],
      [75, 230],
      [95, 198],
      [130, 185],
      [183, 185],
      [198, 305],
      [173, 335],
      [165, 385],
      [175, 430],
      [212, 468],
    ],
  },
  {
    level: 3.06,
    outline: [
      [432, 170],
      [535, 160],
      [755, 260],
      [782, 300],
      [733, 548],
      [640, 535],
      [645, 500],
      [635, 470],
      [470, 285],
      [440, 258],
    ],
  },
  {
    level: 4.5,
    outline: [
      [572, 772],
      [555, 805],
      [500, 840],
      [470, 880],
      [455, 955],
      [548, 932],
      [555, 908],
      [640, 885],
      [670, 860],
      [685, 790],
    ],
  },
];

/** The three flights: both edges of each, from the bottom to the top. */
const FLIGHTS: readonly { from: number; edges: readonly [Mark, Mark][] }[] = [
  {
    from: 0.36,
    edges: [
      [
        [463, 455],
        [475, 585],
      ],
      [
        [212, 468],
        [222, 577],
      ],
    ],
  },
  {
    from: 1.8,
    edges: [
      [
        [183, 185],
        [198, 312],
      ],
      [
        [432, 170],
        [440, 256],
      ],
    ],
  },
  {
    from: 3.24,
    edges: [
      [
        [640, 535],
        [733, 548],
      ],
      [
        [572, 772],
        [685, 790],
      ],
    ],
  },
];

/** The cage's sides, along what they guard. */
const RAILS: readonly (readonly Step[])[] = [
  // Up the ramp and round the outside to the low board.
  [
    [1320, 527, 0.02],
    [780, 470, 0.18],
    [600, 445, 0.18],
    [463, 455, 0.22],
    [212, 468, 1.62],
    [175, 430, 1.62],
    [165, 385, 1.62],
    [173, 335, 1.62],
    [198, 312, 1.66],
    [440, 258, 3.06],
    [470, 285, 3.06],
    [635, 470, 3.06],
    [645, 500, 3.06],
    [640, 535, 3.1],
    [572, 772, 4.5],
    [555, 805, 4.5],
    [500, 840, 4.5],
    [470, 880, 4.5],
    [452, 966, 4.5],
  ],
  [
    [1015, 808, 0.08],
    [735, 660, 0.18],
    [605, 592, 0.18],
    [475, 585, 0.22],
    [222, 577, 1.62],
    [150, 580, 1.62],
    [150, 610, 1.62],
  ],
  [
    [60, 606, 1.62],
    [72, 230, 1.62],
    [92, 198, 1.62],
    [130, 183, 1.62],
    [183, 183, 1.66],
    [432, 168, 3.06],
    [535, 158, 3.06],
    [755, 258, 3.06],
    [784, 300, 3.06],
    [735, 548, 3.1],
    [687, 790, 4.5],
    [670, 862, 4.5],
    [640, 888, 4.5],
    [553, 912, 4.5],
    [548, 944, 4.5],
  ],
];

/** The old piles it stands on, and how high each still is. */
const PILES: readonly { place: Mark; top: number; holds: readonly Step[] }[] = [
  {
    place: [570, 692],
    top: 2.1,
    holds: [
      [572, 772, 4.4],
      [470, 880, 4.4],
      [680, 830, 4.4],
      [640, 535, 2.95],
    ],
  },
  {
    place: [558, 102],
    top: 1.4,
    holds: [
      [432, 170, 2.95],
      [755, 258, 2.95],
      [535, 285, 2.95],
      [250, 180, 1.9],
    ],
  },
  {
    place: [270, 383],
    top: 0.75,
    holds: [
      [172, 340, 1.5],
      [185, 450, 1.5],
      [330, 285, 2.35],
      [340, 460, 0.8],
    ],
  },
  {
    place: [860, 412],
    top: -0.5,
    holds: [
      [780, 470, 0.05],
      [1000, 490, 0],
      [780, 300, 2.95],
    ],
  },
];

/** A cage's side: a rail, a foot rail, and bars that zigzag between them. */
function rail(s: Spot, path: readonly Step[]) {
  const [low, high] = [-0.12, 1.08].map((over) =>
    path.map(([x, y, level]) => at([x, y], level + over))
  );

  s.wire(low, 0.035);
  s.wire(high, 0.035);

  const between = (line: Vec[], t: number): Vec => {
    let left = t;

    for (let i = 1; i < line.length; i++) {
      const [p, q] = [line[i - 1], line[i]];
      const long = Math.hypot(q[0] - p[0], q[2] - p[2]);

      if (left <= long || i === line.length - 1) {
        const k = Math.min(left / long, 1);

        return [
          p[0] + (q[0] - p[0]) * k,
          p[1] + (q[1] - p[1]) * k,
          p[2] + (q[2] - p[2]) * k,
        ];
      }

      left -= long;
    }

    return line[0];
  };

  const length = low
    .slice(1)
    .reduce(
      (sum, q, i) => sum + Math.hypot(q[0] - low[i][0], q[2] - low[i][2]),
      0
    );

  const bars = Math.round(length / 0.36);

  for (let i = 0; i < bars; i++) {
    const [t, next] = [i, i + 1].map((k) => (length * k) / bars);

    s.wire(
      i % 2
        ? [between(high, t), between(low, next)]
        : [between(low, t), between(high, next)],
      0.02
    );
  }

  s.wire([low[0], high[0]], 0.03);
  s.wire([low[low.length - 1], high[high.length - 1]], 0.03);
}

export const divingPlatform: Monument = {
  id: "divingPlatform",
  name: "Taranaki Street Wharf jump platform",
  site: [1749086, 5427536, 3.148],
  create() {
    const b = new ModelBuilder();
    const s = new Spot(b);

    const board = (outline: readonly Mark[], levels: readonly number[]) =>
      s.loft(
        [0, -0.09].map((down) =>
          outline.map((p, i) => at(p, levels[i % levels.length] + down))
        ),
        { hollow: true }
      );

    // The ramp, from the wharf to the first landing.
    s.use(BOARDS);
    board(
      [
        [1320, 527],
        [1245, 922],
        [735, 662],
        [780, 470],
      ],
      [0.06, 0.06, 0.18, 0.18]
    );

    for (const { level, outline } of DECKS) board(outline, [level]);

    // Yellow, where people jump from.
    s.use(EDGE);
    board(
      [
        [68, 598],
        [148, 598],
        [148, 545],
        [69, 540],
      ],
      [1.63]
    );
    board(
      [
        [455, 957],
        [548, 934],
        [540, 885],
        [466, 900],
      ],
      [4.51]
    );

    s.use(TREAD);

    for (const { from, edges } of FLIGHTS)
      for (let i = 0; i < 7; i++) {
        const [[a, c], [d, e]] = edges;

        const along = (p: Mark, q: Mark, k: number): Mark => [
          p[0] + (q[0] - p[0]) * k,
          p[1] + (q[1] - p[1]) * k,
        ];

        const [k, next] = [i / 7, (i + 0.9) / 7];

        board(
          [
            along(a, d, k),
            along(a, d, next),
            along(c, e, next),
            along(c, e, k),
          ],
          [from + i * 0.18]
        );
      }

    s.use(STEEL);

    for (const path of RAILS) rail(s, path);

    for (const { place, top, holds } of PILES) {
      const [x, , z] = at(place, 0);
      s.use(TIMBER).turned(
        [
          [-9, 0.24, 0.24, x, z],
          [top - 0.05, 0.23, 0.23, x, z],
          [top, 0.18, 0.18, x, z],
        ],
        9
      );
      s.use(STEEL);

      for (const [px, py, level] of holds)
        s.wire([[x, top - 0.45, z], at([px, py], level)], 0.05, 5);
    }

    return finished(b, undefined, 30);
  },
};
