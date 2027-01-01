import type { Vec } from "../../../../../src/components/scene/models/builder";
import type { Plan } from "../../../../../src/components/scene/port/wharfPlan";
import { between, Shore } from "../../monuments/shore";
import type { Monument } from "../../monuments/types";

// What's at Lyall Bay that's only there. Where it is, and how big across, is
// off the council's aerial photo of 2025. That it's a ship with a slide is the
// council's own word for it, and its decks, posts and laths are seen from a bus
// in an open street photo of that year. How high they are is judged from that
// and their shadows.

const BOARDS = 0x7e7e7e;
const POSTS = 0x6a6a6a;
const LATHS = 0x989898;
const DARK = 0x2e2e2e;
const CHUTE = 0xb0b0b0;

const SHIP: Plan = [1262.4, -4858.2];

/** How high the sand is that it's on, m. */
const SAND = 3.2;

/** Its hull from the bow, and round by the south. */
const HULL: Plan[] = [
  [1258.3, -4860.5],
  [1259.8, -4860.7],
  [1260.8, -4860.6],
  [1262.5, -4859.4],
  [1261.7, -4857.9],
  [1260.9, -4857.8],
  [1259.1, -4859.2],
];

/** The platform at its stern, from the corner that the slide's by. */
const STERN: Plan[] = [
  [1264.9, -4855.8],
  [1265.9, -4857.7],
  [1264.5, -4858.5],
  [1263.5, -4856.6],
];

const ship: Monument = {
  id: "lyallBayPlayShip",
  name: "the ship in the playground at Lyall Bay",
  site: Shore.site(SHIP),
  create() {
    const s = new Shore(SHIP);
    const at = (p: Plan, up: number) => s.at(p, SAND, up);

    const bars = (path: Vec[], radius: number, sides = 5) => {
      s.b.sides = sides;
      path.slice(1).forEach((to, i) => s.b.cylinder(path[i], to, radius));
    };

    // The hull: a deck with boards round it, and posts at its corners.
    s.deck(HULL, SAND, { foot: SAND, up: 1.15 }, BOARDS);
    s.use(POSTS).bar(
      [...HULL, HULL[0]],
      [-0.05, 0.05],
      [SAND, SAND],
      [1.1, 1.95]
    );

    for (const p of HULL.slice(1)) s.use(POSTS).post(p, SAND, 2.15, 0.14);

    // A mast, its yard, and the bowsprit.
    const mast: Plan = [1260.6, -4859.2];
    s.use(POSTS);
    bars([at(mast, 0), at(mast, 5.2)], 0.09, 7);
    bars([at([1259.7, -4860.7], 3.9), at([1261.5, -4857.7], 3.9)], 0.05);
    bars([at([1258.5, -4860.3], 1.9), at([1257.2, -4861.1], 2.5)], 0.07);
    s.use(DARK);

    for (const p of [HULL[0], HULL[2], HULL[5]])
      s.cable(at(mast, 4.9), at(p, 1.9), 0.018);

    // A bridge of planks back to the stern, with ropes for rails.
    const [fore, aft]: Plan[] = [
      [1262.2, -4858.6],
      [1264, -4857.6],
    ];

    s.use(BOARDS).beam(at(fore, 1.15), at(aft, 1.5), 0.95, 0.07);
    s.use(DARK);

    for (const [e, n] of [
      [0.24, 0.42],
      [-0.24, -0.42],
    ])
      for (const up of [0.4, 0.8])
        s.cable(
          at([fore[0] + e, fore[1] + n], 1.15 + up),
          at([aft[0] + e, aft[1] + n], 1.5 + up),
          0.02
        );

    // The stern: a higher deck on four tall posts, and laths for a roof.
    s.deck(STERN, SAND, { foot: SAND, up: 1.55 }, BOARDS);

    for (const p of STERN) s.use(POSTS).post(p, SAND, 3.45, 0.14);

    for (const [i, j] of [
      [1, 2],
      [2, 3],
    ])
      for (const up of [1.85, 2.2, 2.5])
        s.use(POSTS).beam(at(STERN[i], up), at(STERN[j], up), 0.05, 0.2);

    for (let i = 0; i <= 7; i++) {
      const t = -0.08 + (1.16 * i) / 7;
      s.use(LATHS).beam(
        at(between(STERN[0], STERN[1], t), 3.5),
        at(between(STERN[3], STERN[2], t), 3.5),
        0.17,
        0.05
      );
    }

    // The slide goes down to the north east.
    const top: Plan = [1265.1, -4856.4];
    const foot: Plan = [1267.8, -4854.9];
    const long = Math.hypot(foot[0] - top[0], foot[1] - top[1]);

    const [e, n] = [
      ((top[1] - foot[1]) / long) * 0.28,
      ((foot[0] - top[0]) / long) * 0.28,
    ];

    const bed = (
      [
        [0, 1.56],
        [0.12, 1.52],
        [0.84, 0.36],
        [1, 0.3],
      ] as const
    ).map(([t, up]) => {
      const [x, y] = between(top, foot, t);

      return [
        at([x - e, y - n], up + 0.2),
        at([x - e, y - n], up - 0.04),
        at([x + e, y + n], up - 0.04),
        at([x + e, y + n], up + 0.2),
        at([x + e * 0.8, y + n * 0.8], up),
        at([x - e * 0.8, y - n * 0.8], up),
      ];
    });

    s.use(CHUTE);

    // Round it side by side, as its section is a trough.
    for (let i = 1; i < bed.length; i++)
      for (let k = 0; k < 6; k++) {
        const j = (k + 1) % 6;

        const [a, b, c, d] = [
          bed[i - 1][k],
          bed[i - 1][j],
          bed[i][j],
          bed[i][k],
        ];

        const up = k > 2 ? -5 : 5;

        const inside: Vec =
          k === 1 || k > 2
            ? [a[0], a[1] + up, a[2]]
            : [bed[i][4][0], a[1], bed[i][4][2]];

        s.b.quad(inside, a, b, c, d);
      }

    // A net up the seaward side.
    s.use(DARK);

    for (let i = 0; i <= 4; i++) {
      const t = i / 4;
      s.cable(
        at(between([1262.9, -4860.2], [1261.2, -4861.4], t), 0.05),
        at(between(HULL[3], HULL[2], t), 1.2),
        0.02
      );
      s.cable(
        at(between([1262.9, -4860.2], HULL[3], t), 1.2 * t + 0.03),
        at(between([1261.2, -4861.4], HULL[2], t), 1.2 * t + 0.03),
        0.02
      );
    }

    return s.build();
  },
};

const OUTFALL: Plan = [2066, -4916];

/** Its top over the sea, m, and how far under it goes. */
const LID = 1.9;
const SEA_BED = { foot: -2 };

const outfall: Monument = {
  id: "lyallBayOutfall",
  name: "the concrete outfall at the east end of Lyall Bay",
  site: Shore.site(OUTFALL),
  create() {
    const s = new Shore(OUTFALL);

    // The footing along its south side, the long box, and the chamber at its head.
    s.deck(
      [
        [2055.7, -4925.8],
        [2077.4, -4911.8],
        [2077.6, -4912.8],
        [2067.7, -4919.3],
        [2055.9, -4926.7],
      ],
      1,
      SEA_BED,
      0x6e6e6e
    );
    s.deck(
      [
        [2053, -4920.8],
        [2055.7, -4926],
        [2067.7, -4918.4],
        [2078.5, -4911.5],
        [2076, -4906.7],
      ],
      LID,
      SEA_BED,
      0x868686
    );
    s.deck(
      [
        [2076, -4906.6],
        [2078.5, -4911.7],
        [2080.8, -4910.1],
        [2079.3, -4905],
      ],
      LID,
      { ...SEA_BED, up: 0.9 },
      0x8c8c8c
    );

    // Three pipes out of its end.
    s.use(0x7a7a7a);

    for (const [e, n] of [
      [2052.5, -4921.8],
      [2053.4, -4923.5],
      [2054.2, -4925.2],
    ] satisfies Plan[])
      s.b.cylinder(
        s.at([e, n], LID, -1),
        s.at([e + 1.8, n + 1.05], LID, -1),
        0.7
      );

    // The holes in its lid.
    for (const [e, n] of [
      [2057.5, -4919],
      [2058.7, -4920.5],
      [2059.3, -4922.1],
    ] satisfies Plan[])
      s.deck(
        [
          [e - 0.2, n - 0.2],
          [e + 0.2, n - 0.2],
          [e + 0.2, n + 0.2],
          [e - 0.2, n + 0.2],
        ],
        LID,
        { up: 0.03 },
        0x2c2c2c
      );

    // What's left of a wall beside it: blocks in a line.
    for (const [e, n, long, wide, top] of [
      [2064.5, -4928.5, 2.1, 1.5, 0.6],
      [2068.4, -4927.8, 1.5, 1, 0.5],
      [2072.9, -4927.1, 1.8, 1.1, 0.7],
      [2075.2, -4927.4, 2.1, 1.4, 0.9],
      [2077.4, -4928, 1.8, 1.4, 1.1],
    ])
      s.deck(
        [
          [e - long / 2, n - wide / 2],
          [e + long / 2, n - wide / 2 - 0.1],
          [e + long / 2, n + wide / 2 - 0.1],
          [e - long / 2, n + wide / 2],
        ],
        top,
        SEA_BED,
        0x747474
      );

    return s.build();
  },
};

export const lyallBayModels: Monument[] = [ship, outfall];
