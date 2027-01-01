import type { Plan } from "../../../../../src/components/scene/port/wharfPlan";
import { Shore } from "../../monuments/shore";
import type { Monument } from "../../monuments/types";

// What's on the water of Zealandia's lower lake: the electric boat's landings
// at each end of it, and the boardwalk over its head. All of it's off the
// council's aerial photo of 2025. How high they are over the water, and their
// rails, are guesses. The valve tower and its bridge are in ../../civic.

const PLANKS = 0x747474;
const FLOAT = 0x9a9a9a;
const UNDER = 0x464646;
const RAIL = 0x6a6a6a;
const COVER = 0xc4c4c4;

/** The lake's height, m above the sea (public/lakes/lakes.json). */
const WATER = 140.98;
const TERRACE = 142.5;

/** How far a floating deck's top is over the water. The drawn bank runs out
 * under it half a metre over the lake, and would cover a lower one. */
const FREEBOARD = 0.72;

/** A walk's edges: `wide` m across, square to the way it goes. */
function sides([a, b]: [Plan, Plan], wide: number): [Plan[], Plan[]] {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const [x, y] = [(a[1] - b[1]) / long, (b[0] - a[0]) / long];

  const edge = (by: number) =>
    [a, b].map(([e, n]): Plan => [e + x * by, n + y * by]);

  return [edge(wide / 2), edge(-wide / 2)];
}

/** A floating deck and the way down to it from the shore. */
function landing(
  s: Shore,
  deck: Plan[],
  way: [from: Plan, to: Plan],
  shore: number
) {
  s.deck(deck, WATER, { foot: WATER - 0.4, side: UNDER, up: FREEBOARD }, FLOAT);

  const [left, right] = sides(way, 1.3);

  for (const edge of [left, right]) {
    s.use(RAIL).railing(edge, (i) => (i ? shore : WATER + FREEBOARD), {
      gap: 1.6,
      thick: 0.045,
    });
  }

  const [foot, top] = [WATER + FREEBOARD, shore];
  const ramp = [left[0], left[1], right[1], right[0]];

  s.use(PLANKS).b.loft(
    [-0.16, 0.02].map((up) =>
      ramp.map((p, i) => s.at(p, i === 1 || i === 2 ? top : foot, up))
    )
  );
}

const DOCK: Plan = [-2232, -547];

const dock: Monument = {
  id: "highburyBoatLanding",
  name: "the boat's landing by Zealandia's dam",
  site: Shore.site(DOCK),
  create() {
    const s = new Shore(DOCK);
    landing(
      s,
      [
        [-2234.6, -541.4],
        [-2232.2, -542.5],
        [-2235, -549.3],
        [-2237.4, -548.3],
      ],
      [
        [-2233.5, -545.8],
        [-2225.5, -549.2],
      ],
      TERRACE
    );

    return s.build();
  },
};

const HEAD: Plan = [-2425, -887];
const WALK_UP = 0.9;

/** The boardwalk's bends, from the landing's side to the far shore. */
const WALK: Plan[] = [
  [-2430.3, -898.6],
  [-2418.8, -894.8],
  [-2409, -871.4],
  [-2400.4, -871.4],
];

/** The bend that's wide enough to stop at. */
const END = WALK[2];

const head: Monument = {
  id: "highburyLakeBoardwalk",
  name: "the boardwalk and boat's landing at the head of Zealandia's lake",
  site: Shore.site(HEAD),
  create() {
    const s = new Shore(HEAD);
    landing(
      s,
      [
        [-2441.7, -886.1],
        [-2435.6, -890.6],
        [-2437, -892.6],
        [-2443.1, -888.1],
      ],
      [
        [-2439.9, -890.4],
        [-2444.2, -896.4],
      ],
      WATER + 1
    );

    WALK.slice(1).forEach((to, i) => {
      const from = WALK[i];
      const [left, right] = sides([from, to], 1.5);
      s.deck(
        [left[0], left[1], right[1], right[0]],
        WATER,
        { foot: WATER + 0.55, side: UNDER, up: WALK_UP },
        PLANKS
      );

      // None where it runs on to the wider end.
      const clear = (p: Plan, q: Plan): Plan => {
        const far = Math.hypot(q[0] - p[0], q[1] - p[1]);
        const back = Math.hypot(q[0] - END[0], q[1] - END[1]) < 2 ? 2 : 0;

        return [
          q[0] + ((p[0] - q[0]) * back) / far,
          q[1] + ((p[1] - q[1]) * back) / far,
        ];
      };

      for (const [a, b] of [left, right])
        s.use(RAIL).railing([clear(b, a), clear(a, b)], WATER + WALK_UP, {
          gap: 2.2,
          thick: 0.05,
        });

      // Piles down into the lake.
      const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
      s.use(UNDER);

      for (let along = 1.2; along < long; along += 3.5) {
        const t = along / long;

        for (const [a, b] of [left, right])
          s.post(
            [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t],
            WATER - 1.5,
            2.1,
            0.18
          );
      }
    });

    // The corner's filled in at its first bend.
    s.deck(
      Array.from({ length: 10 }, (_, i): Plan => {
        const angle = (i * Math.PI) / 5;

        return [
          WALK[1][0] + Math.cos(angle) * 0.78,
          WALK[1][1] + Math.sin(angle) * 0.78,
        ];
      }),
      WATER,
      { foot: WATER + 0.55, side: UNDER, up: WALK_UP + 0.01 },
      PLANKS
    );

    // The wider end of it to stand at.
    const [west, east, north, south] = [-2410.1, -2406.9, -869.4, -873];
    s.deck(
      [
        [west, north],
        [east, north],
        [east, south],
        [west, south],
      ],
      WATER,
      { foot: WATER + 0.55, side: UNDER, up: WALK_UP + 0.02 },
      PLANKS
    );

    s.use(RAIL).railing(
      [
        [east, north],
        [west, north],
        [west, south + 0.3],
      ],
      WATER + WALK_UP,
      { gap: 1.6, thick: 0.05 }
    );

    // The boat, under its cover, alongside.
    const [bow, stern]: [Plan, Plan] = [
      [-2435.2, -888.8],
      [-2440.9, -884.9],
    ];

    const long = Math.hypot(bow[0] - stern[0], bow[1] - stern[1]);
    const way = [(bow[0] - stern[0]) / long, (bow[1] - stern[1]) / long];

    const hull = (wide: number, grow: number) =>
      [
        [0, -0.7],
        [0.35, -1],
        [0.65, -0.9],
        [1, 0],
        [0.65, 0.9],
        [0.35, 1],
        [0, 0.7],
      ].map(([t, across]): Plan => {
        const along = (t - 0.5) * long * grow + long / 2;
        const off = across * wide;

        return [
          stern[0] + way[0] * along - way[1] * off,
          stern[1] + way[1] * along + way[0] * off,
        ];
      });

    for (const [tone, rings] of [
      [
        RAIL,
        [
          [0.75, 0.86, -0.2],
          [1.05, 1, 0.55],
        ],
      ],
      [
        COVER,
        [
          [1.05, 1, 0.55],
          [0.35, 0.7, 1.05],
        ],
      ],
    ] as const)
      s.use(tone).b.loft(
        rings.map(([wide, grow, up]) =>
          hull(wide, grow).map((p) => s.at(p, WATER, up))
        )
      );

    return s.build();
  },
};

/** What's modelled by hand in Highbury. */
export const highburyModels: Monument[] = [dock, head];
