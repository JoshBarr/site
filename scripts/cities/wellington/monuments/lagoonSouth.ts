import {
  type Plan,
  QUAYS,
  terraced,
} from "../../../../src/components/scene/port/wharfPlan";
import {
  beside,
  between,
  DARK,
  PALE,
  Shore,
  TIMBER,
  UNDER,
  WALL,
} from "./shore";
import type { Monument } from "./types";

// The south end of Whairepo Lagoon, in front of Te Raukura: terraces of gravel
// and of grass with concrete edges, two paved ramps straight up through them
// from the water, and a wide dark one along the side. Then steps up from that
// to the promenade, and the path by the rocks round to the City to Sea Bridge.
//
// The plan's from the council's aerial photo of 2025, and the levels from its
// lidar: where the terraces are close to a level, they've been made flat. Which
// of them are grass is from the photo, and one of the user's.

const MIDDLE: Plan = [-26, -372];

const RIM = QUAYS.lagoon[2].path;

/** The path's level, and the promenade's, m. */
const PATH = 0.86;
const PROMENADE = 1.88;

/** Where the path and the wide ramp come up against the steps. */
const FOOT: Plan[] = [
  [-52.4, -358],
  [-51.4, -364],
  [-50.4, -371],
  [-49.2, -378],
  [-46.5, -382.3],
  [-42, -384.3],
  [-38, -385.7],
  [-30, -388.8],
  [-18.5, -393.2],
  [-10, -396.8],
];

/** Before that there's a wall. */
const BACK: Plan[] = [[-57.1, -340.6], [-56.2, -344], [-54, -352], FOOT[0]];

/** [up the slope from here, to here, m, its level, whether it's grass]. */
const TERRACES: [from: number, to: number, height: number, grass: boolean][] = [
  [218.4, 221, 0.02, false],
  [221, 223.7, 0.3, false],
  [223.7, 225.9, 0.62, false],
  [225.9, 228.2, 0.92, false],
  [228.2, 231.4, 1.3, false],
  [231.4, 234.3, 1.7, true],
  [234.3, 237.4, 1.98, true],
];

/** The next one, which is only on the side by the wide ramp. */
const LAST: (typeof TERRACES)[number] = [237.4, 240.6, 2.16, true];

/** The timber ones along the promenade. */
const BENCHES: Plan[] = [
  [-34.5, -388.6],
  [-29, -390.9],
  [-25, -392.6],
  [-22, -393.9],
  [-18.7, -395.4],
];

/** Along the slope: the ramps' sides, and the wall by the Boatshed Steps. */
const SIDES = [-310.2, -307.9, -305.8, -303.3] as const;
const EAST_END = -281.3;

/** Along the slope, where the wide ramp's edge is, by how far up. */
const westEnd = (up: number) => -317.6 + (up - 222.3) * 0.273;

/** The wide ramp climbs once it's past the path. */
const wide = ([e]: Plan) =>
  PATH + 1.3 * Math.min(Math.max((e + 19.5) / 15, 0), 1);

const ramp = (up: number) =>
  0.12 + 2 * Math.min(Math.max((up - 220.4) / 20, 0), 1);

export const lagoonSouth: Monument = {
  id: "lagoonSouth",
  name: "Whairepo Lagoon's terraces",
  site: Shore.site(MIDDLE),
  create() {
    const s = new Shore(MIDDLE);

    const cell = (
      [from, to]: [number, number],
      [left, right]: [(up: number) => number, (up: number) => number],
      height: number,
      tone: number,
      up = 0
    ) =>
      s.deck(
        [
          terraced(from, left(from)),
          terraced(from, right(from)),
          terraced(to, right(to)),
          terraced(to, left(to)),
        ],
        height,
        { foot: up ? undefined : UNDER, side: PALE, up },
        tone
      );

    const fixed = (at: number) => () => at;

    const parts: [typeof westEnd, typeof westEnd][] = [
      [fixed(SIDES[3]), fixed(EAST_END)],
      [fixed(SIDES[1]), fixed(SIDES[2])],
      [westEnd, fixed(SIDES[0])],
    ];

    for (const [part, [left, right]] of parts.entries())
      for (const [from, to, height, grass] of part
        ? [...TERRACES, LAST]
        : TERRACES) {
        // A pale kerb along the front, and what's behind it.
        cell([from, from + 0.34], [left, right], height, PALE);
        const ground = grass ? 0x565656 : height > 1 ? 0x8a8a8a : 0x6e6e6e;
        cell([from + 0.34, to], [left, right], height, ground);

        if (!part) continue;

        // The two parts by the ramps have one at each end as well.
        for (const [at, way] of [
          [left, 1],
          [right, -1],
        ] as const)
          cell(
            [from, to],
            way > 0 ? [at, (up) => at(up) + 0.28] : [(up) => at(up) - 0.28, at],
            height,
            PALE,
            0.02
          );
      }

    // The ramps, in ribbed paving between pale kerbs.
    for (const [left, right] of [
      [SIDES[0], SIDES[1]],
      [SIDES[2], SIDES[3]],
    ]) {
      const [from, to] = [218.6, 240.6];
      const count = 44;

      for (let k = 0; k < count; k++) {
        const [a, c] = [
          from + ((to - from) * k) / count,
          from + ((to - from) * (k + 1)) / count,
        ];

        s.use(k % 2 ? 0x868686 : 0x787878);
        s.b.slab(
          [
            terraced(a, left),
            terraced(a, right),
            terraced(c, right),
            terraced(c, left),
          ].map((p, i) => s.at(p, ramp(i < 2 ? a : c), 0.03)),
          [0, -0.5, 0]
        );
      }

      for (const side of [left, right])
        s.use(PALE).bar(
          [terraced(from, side), terraced(220.4, side), terraced(to, side)],
          [-0.14, 0.14],
          [UNDER, (i) => ramp([from, 220.4, to][i])],
          [0, 0.09]
        );
    }

    // The path by the water and the wide ramp, which are one.
    const upper = beside(FOOT, 0.6);

    const path: Plan[] = [
      ...RIM,
      terraced(233, westEnd(233)),
      terraced(243.4, westEnd(243.4)),
      ...FOOT.toReversed(),
      ...BACK.toReversed().slice(1),
    ];

    s.sloped(
      path,
      (p) => wide(p) + 0.02,
      ([e]) => e,
      [-19.5, -12, -4.5]
    );
    s.use(0x7c7c7c).bar(RIM, [-0.05, 0.3], [UNDER, PATH], [0, 0.1]);
    s.use(PALE).bar(
      [
        RIM.at(-1)!,
        terraced(233, westEnd(233)),
        terraced(243.4, westEnd(243.4)),
      ],
      [-0.3, 0],
      [UNDER, (i) => [PATH, 1.52, 2.14][i]],
      [0, 0.05]
    );

    // Two steps up, with dark edges.
    s.use(0x757575);
    s.sweep(
      FOOT,
      [
        [0, PATH],
        [0, (PATH + PROMENADE) / 2],
        [0.6, (PATH + PROMENADE) / 2],
        [0.6, PROMENADE],
      ],
      { open: true }
    );
    s.use(0x8c8c8c).sweep(
      FOOT,
      [
        [0.6, PROMENADE],
        [3.2, PROMENADE + 0.02],
        [3.3, PROMENADE - 0.5],
      ],
      { open: true }
    );

    for (const [line, h] of [
      [FOOT, (PATH + PROMENADE) / 2],
      [upper, PROMENADE],
    ] as const)
      s.use(0x4c4c4c).bar([...line], [-0.015, 0.16], [h, h], [-0.12, 0.008]);

    // Handrails across the steps.
    for (const i of [2, 5, 7]) {
      const p = FOOT[i];
      const q = beside(FOOT, 1.6)[i];
      s.use(0xa8a8a8);
      s.beam(s.at(p, PATH), s.at(p, PATH, 0.95), 0.05);
      s.beam(s.at(q, PROMENADE), s.at(q, PROMENADE, 0.95), 0.05);
      s.beam(s.at(p, PATH, 0.95), s.at(q, PROMENADE, 0.95), 0.05);
    }

    // The wall behind the path, up to the walk from the bridge.
    s.use(WALL).bar(
      BACK,
      [0, 0.35],
      [PATH - 0.3, (i) => [1.62, 1.95, 2.28, PROMENADE][i]],
      [0, 0.14]
    );
    s.use(0x858585).sweep(
      BACK,
      [
        [0.35, (i) => [1.62, 1.95, 2.28, PROMENADE][i]],
        [3, (i) => [1.62, 2.05, 2.24, 1.7][i]],
        [3.1, 1],
      ],
      { open: true }
    );

    // The rocks below the path.
    s.rocks(RIM.slice(0, 6), { wide: 2.4, top: 0.72, size: 0.95, seed: 31 });

    // The benches, and the lamps.
    for (const [e, n] of BENCHES) {
      const [p, q]: Plan[] = [
        [e - 1.1, n + 0.47],
        [e + 1.1, n - 0.47],
      ];

      const h = PROMENADE + 0.04;
      s.use(TIMBER).beam(s.at(p, h, 0.38), s.at(q, h, 0.38), 0.52, 0.14);
      s.use(DARK);

      for (const t of [0.12, 0.88])
        s.post(between(p, q, t), h, 0.31, 0.3, [0.92, -0.39]);
    }

    s.twinLamp([-23.4, -392.9], PROMENADE, [0.92, -0.39]);
    s.twinLamp([-46.8, -385.8], PROMENADE, [0.6, -0.8]);

    // The wall by the Boatshed Steps, where the boats are kept, and its fence.
    const boats: Plan[] = [
      [2.4, -356.2],
      [0.4, -358.9],
      [12.2, -369.6],
    ];

    s.use(PALE).bar(boats, [-0.02, 0.3], [UNDER, 2.2], [0, 0.12]);
    const fence = beside(boats, 0.14).slice(1);
    s.use(0x8e8e8e).railing(fence, 2.3, { gap: 1.9, rails: [0.12, 1.1] });
    const [from, to] = fence;
    const long = Math.hypot(to[0] - from[0], to[1] - from[1]);

    for (let d = 0.16; d < long; d += 0.16) {
      const p = between(from, to, d / long);
      s.beam(s.at(p, 2.3, 0.12), s.at(p, 2.3, 1.1), 0.03);
    }

    return s.build();
  },
};
