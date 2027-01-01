import type { Plan } from "../../../../src/components/scene/port/wharfPlan";
import { SHORE_PATH } from "../waterfront/freyberg";
import {
  beside,
  between,
  chance,
  DARK,
  Shore,
  spaced,
  UNDER,
  WALL,
} from "./shore";
import { aboard } from "./tugboat";
import type { Monument } from "./types";

// What's between Freyberg Beach's car park and the open harbour: the rock
// breakwater, the rocks tipped along the shore, the wall by the pool's lawn,
// and the old tug's gangways and moorings. Where it all is comes off LINZ's
// aerial photo of 2025, and the heights off its lidar, which has the
// breakwater's crest at 0.95 m. The rocks are as big as the photos' and there
// are as many, but each is made up.

/** The breakwater's crest, west to east. */
const CREST: Plan[] = [
  [775.5, -500.5],
  [790, -495.5],
  [806, -490],
  [822, -485.5],
  [841, -481],
];

const CREST_HEIGHT = 0.95;
const HALF_WIDE = 4.7;

/** It goes straight down from there, or it shows through the water, m. */
const TOE = 1.4;

const breakwater: Monument = {
  id: "freybergBreakwater",
  name: "Freyberg Beach's breakwater",
  site: Shore.site(CREST[2]),
  create() {
    const s = new Shore(CREST[2]);
    const own = { wide: HALF_WIDE, top: CREST_HEIGHT, size: 1.35, toe: TOE };
    s.rocks(CREST, { ...own, seed: 41 });
    s.rocks(CREST.toReversed(), { ...own, seed: 42 });

    // Round either end, fanned out from the last of the crest.
    const any = chance(43);

    for (const [end, next] of [
      [CREST[0], CREST[1]],
      [CREST.at(-1)!, CREST.at(-2)!],
    ]) {
      const away = Math.atan2(end[1] - next[1], end[0] - next[0]);

      const fan = (far: number, h: number) =>
        Array.from({ length: 9 }, (_, i) => {
          const angle = away + (i / 8 - 0.5) * Math.PI;

          return s.at(
            [end[0] + Math.cos(angle) * far, end[1] + Math.sin(angle) * far],
            h
          );
        });

      s.use(0x474747).b.loft(
        [
          fan(0.3, CREST_HEIGHT - 0.25),
          fan(HALF_WIDE + 0.2, UNDER - 0.7),
          fan(HALF_WIDE + TOE, UNDER - 2.6),
        ],
        { caps: false, ring: false }
      );

      for (const [far, count] of [
        [0.5, 3],
        [1.7, 5],
        [2.9, 7],
        [4.1, 10],
        [5, 12],
      ])
        for (let i = 0; i < count; i++) {
          const angle =
            away + ((i + any() * 0.5) / (count - 0.5) - 0.5) * Math.PI;

          s.boulder(
            [end[0] + Math.cos(angle) * far, end[1] + Math.sin(angle) * far],
            CREST_HEIGHT - 0.1 - (far / HALF_WIDE) ** 1.2 * 1.9,
            1.35 * (0.8 + 0.6 * any()),
            any
          );
        }
    }

    return s.build();
  },
};

/** The top of the rocks, on the seaward side of the path. */
const EDGE = beside(SHORE_PATH, -1.45);

/** Two of them, or there'd be too many triangles in one. */
const rocks = (half: 0 | 1): Monument => {
  const path = half ? EDGE.slice(2) : EDGE.slice(0, 3);
  const middle = between(path[0], path.at(-1)!, 0.5);

  return {
    id: `freybergRocks${half ? "East" : "West"}`,
    name: `Freyberg Beach's rocks, ${half ? "east" : "west"}`,
    site: Shore.site(middle),
    clear: 5,
    create() {
      const s = new Shore(middle);
      s.rocks(path, {
        wide: 8,
        top: 1.5,
        size: 0.92,
        seed: half ? 52 : 51,
      });

      // The kerb of the path along the top of them.
      s.use(0x9a9a9a).bar(
        beside(path, 0.32),
        [-0.13, 0.13],
        [1, 1.5],
        [0, 0.13]
      );

      return s.build();
    },
  };
};

/** Along the end of the pool's lawn, dropping straight into the harbour. */
const WALL_LINE: Plan[] = [
  [821.9, -572.7],
  [809.3, -549.2],
];

const wall: Monument = {
  id: "freybergWall",
  name: "The sea wall by Freyberg Pool's lawn",
  site: Shore.site(WALL_LINE[1]),
  create() {
    const s = new Shore(WALL_LINE[1]);
    s.use(WALL).bar(WALL_LINE, [-0.95, 1.95], [UNDER - 2, 1.52]);
    // A kerb along its seaward edge, and what the tide's left under it.
    s.use(0xa2a2a2).bar(WALL_LINE, [-0.95, -0.6], [1.5, 1.52], [0, 0.16]);
    s.use(DARK).bar(WALL_LINE, [-1, -0.9], [UNDER - 2, 0.35]);

    return s.build();
  },
};

/** The wide gangway's two sides, from the tug to the shore. */
const WIDE: [Plan, Plan][] = [
  [
    [832.9, -515.2],
    [835.2, -514],
  ],
  [
    [834, -519.2],
    [837.3, -517.4],
  ],
  [
    [840.3, -531.2],
    [843.6, -529.6],
  ],
];

const WIDE_HEIGHT = [2, 2, 1.62];

const NARROW: Plan[] = [aboard(8.9, -5.1), [852.4, -524.2]];

const gangways: Monument = {
  id: "tugboatGangways",
  name: "The gangways to the tug",
  site: Shore.site(WIDE[1][1]),
  clear: 4,
  create() {
    const s = new Shore(WIDE[1][1]);
    const { b } = s;
    const [left, right] = [0, 1].map((k) => WIDE.map((own) => own[k]));

    for (let i = 1; i < WIDE.length; i++) {
      const ring = [left[i - 1], right[i - 1], right[i], left[i]];

      const own = [
        WIDE_HEIGHT[i - 1],
        WIDE_HEIGHT[i - 1],
        WIDE_HEIGHT[i],
        WIDE_HEIGHT[i],
      ];

      const at = (p: Plan) => own[ring.indexOf(p)];
      s.deck(ring, at, { foot: (p) => at(p) - 0.3, side: DARK }, 0x727272);
      s.use(0x343434).soffit(ring, at, 0.3);
    }

    // Boards on edge up the far side, balusters along the near one.
    s.use(0x808080).bar(
      beside(left, 0.08),
      [-0.04, 0.04],
      [(i) => WIDE_HEIGHT[i], (i) => WIDE_HEIGHT[i]],
      [0, 1.45]
    );
    s.use(0xbdbdbd).railing(beside(right, -0.06), (i) => WIDE_HEIGHT[i], {
      rails: [0.08, 1.05],
      gap: 0.16,
      thick: 0.03,
    });

    // What's left of its awning: white frames, higher over the near side, with
    // nothing on them.
    s.use(0xcacaca);

    const frames = [0.02, 0.21, 0.4, 0.6, 0.8, 0.98].map((t) => {
      const h = WIDE_HEIGHT[1] + (WIDE_HEIGHT[2] - WIDE_HEIGHT[1]) * t;
      const l = between(WIDE[1][0], WIDE[2][0], t);
      const r = between(WIDE[1][1], WIDE[2][1], t);

      return {
        low: s.at(l, h, 1.9),
        high: s.at(r, h, 2.75),
        // It runs on past both.
        ends: [
          s.at(between(l, r, -0.12), h, 1.8),
          s.at(between(l, r, 1.12), h, 2.85),
        ] as const,
        feet: [s.at(l, h), s.at(r, h)] as const,
      };
    });

    for (const [i, { low, high, ends, feet }] of frames.entries()) {
      s.beam(feet[0], low, 0.08).beam(feet[1], high, 0.09);
      s.beam(...ends, 0.06, 0.12);
      const last = frames[i - 1];

      if (last) s.beam(last.low, low, 0.05).beam(last.high, high, 0.05);
    }

    // The narrow one, with thin rails, and piles under them both.
    const narrow = (i: number) => (i ? 1.55 : 2.05);
    s.use(0x6a6a6a).bar(
      NARROW,
      [-0.65, 0.65],
      [(i) => narrow(i) - 0.22, narrow]
    );

    for (const side of [-0.6, 0.6])
      s.use(0x2e2e2e).railing(beside(NARROW, side), narrow, {
        rails: [0.35, 0.7, 1.05],
        gap: 1.6,
        thick: 0.04,
      });

    for (const p of [
      between(left[1], left[2], 0.12),
      between(right[1], right[2], 0.12),
      between(NARROW[0], NARROW[1], 0.42),
    ])
      s.use(0x505050).b.cylinder(s.at(p, UNDER - 1.8), s.at(p, 1.6), 0.18);

    // The black shed at its foot.
    const shed: Plan = [853.7, -522.3];
    s.use(0x222222).post(shed, 1.35, 1.95, 1.7, [0.88, 0.47]);
    s.use(0x363636).post(shed, 1.35, 2.02, 1.85, [0.88, 0.47]);

    // A raft between them and the boat.
    s.use(0x8a8a8a).post([849.4, -510.6], -0.3, 0.7, 2.7, [0.87, 0.49]);
    s.use(0x5a5a5a).post([849.4, -510.6], -0.3, 0.55, 2.84, [0.87, 0.49]);

    // Dolphins: piles for it to lie against, two of them leaning together.
    b.sides = 7;
    s.use(0x565656);

    for (const [p, q] of [
      [
        [826.1, -522.2],
        [826.6, -521.3],
      ],
      [
        [827.9, -521.6],
        [827, -521],
      ],
      [
        [843.6, -514.2],
        [843.5, -513.8],
      ],
    ] satisfies [Plan, Plan][])
      b.cylinder(s.at(p, UNDER - 1.8), s.at(q, 2.7), 0.2);
    b.sides = 8;

    // Its lines ashore and to the breakwater, slack in the middle.
    s.use(0xa0a0a0);

    for (const [from, up, to, down] of [
      [aboard(-19, -1.6), 1.6, [812.5, -541.2], 1.4],
      [aboard(-19.4, 0.9), 1.6, [804.6, -494], 0.9],
      [aboard(18.4, -1.5), 2.3, [866.6, -512.2], 1.3],
      [aboard(18.2, 1.7), 2.3, [840.6, -483.4], 0.9],
    ] satisfies [Plan, number, Plan, number][]) {
      const own = spaced([from, to], 6);

      const at = own.map((p, i) => {
        const t = i / (own.length - 1);

        return s.at(p, up + (down - up) * t - 1.1 * 4 * t * (1 - t) * 0.6);
      });

      for (let i = 1; i < at.length; i++) s.cable(at[i - 1], at[i], 0.035);
    }

    return s.build();
  },
};

export const freybergShore = [breakwater, rocks(0), rocks(1), wall, gangways];
