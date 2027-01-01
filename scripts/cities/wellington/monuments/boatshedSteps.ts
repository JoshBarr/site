import {
  BOATSHED_REACH,
  BOATSHED_STEPS,
  type Plan,
  QUAYS,
} from "../../../../src/components/scene/port/wharfPlan";
import {
  beside,
  between,
  chance,
  clip,
  DARK,
  PALE,
  Shore,
  spaced,
  STEEL,
  UNDER,
} from "./shore";
import type { Monument } from "./types";

// The Boatshed Steps on Whairepo Lagoon: seven tiers of timber in a long curve,
// with a flight of stairs at each end between two sloping beams, and broad
// concrete ones past the south flight. Then the island beside them, which is
// rocks and timber walls round a garden, and the inlet behind the boat shed.
//
// The curve, the island and the inlet are from the council's aerial photo of
// 2025, the levels from its lidar and the timber from the user's photo. The
// rocks are as many and as big as the photo has, but each is made up.

const MIDDLE: Plan = [12, -314];

const TIERS = 7;
const TOP = 2.12;
const RISE = 0.262;

/** How far along the steps the flights are, by how far north, m. */
const FLIGHTS: [number, number][] = [
  [-303.1, -305.6],
  [-351.6, -354],
];

/** The curve between two places, by how far north. */
function part(from: number, to: number): Plan[] {
  const fine = spaced(BOATSHED_STEPS, 1.6);
  const all = clip([...fine, [90, -360.6], [90, -302.3]], ([, n]) => from - n);

  return clip(all, ([, n]) => n - to)
    .filter(([e]) => e < 40)
    .toSorted(([, a], [, b]) => b - a)
    .filter(([, n], i, line) => !i || line[i - 1][1] - n > 0.05);
}

const [ISLAND, INLET] = QUAYS.lagoon.slice(3).map(({ path }) => path);

/** Upright boards held against the bank, on the island's harbour side. */
const PALISADES: [Plan, Plan][] = [
  [
    [5.4, -274.3],
    [11.6, -273.1],
  ],
  [
    [15, -274.4],
    [18.3, -274.6],
  ],
  [
    [22.7, -278.6],
    [23.5, -282],
  ],
  [
    [23.6, -284.7],
    [26.2, -288.3],
  ],
];

export const boatshedSteps: Monument = {
  id: "boatshedSteps",
  name: "The Boatshed Steps",
  site: Shore.site(MIDDLE),
  create() {
    const s = new Shore(MIDDLE);
    const any = chance(7);
    const [north, south] = FLIGHTS;

    /** One profile of all the tiers, from the top out to the water. */
    const tiers = (path: Plan[], timber: boolean, count = TIERS) => {
      const deep = BOATSHED_REACH / count;
      const rise = (RISE * TIERS) / count;

      for (let k = 0; k < count; k++) {
        const h = TOP - rise * (k + 1);
        const [near, far] = [k * deep, (k + 1) * deep];
        const tone = timber ? 0x70 + Math.floor(any() * 0x12) : 0xa0;
        s.use(tone * 0x10101).sweep(
          path,
          [
            [near, h],
            [far, h],
          ],
          { open: true }
        );
        // Each is two planks deep, a dark gap between them.
        s.use(timber ? 0x505050 : 0x8a8a8a).sweep(
          path,
          [
            [near, h + rise],
            [near, h],
          ],
          { open: true }
        );

        if (timber)
          s.use(DARK).sweep(
            path,
            [
              [near + deep * 0.5, h + 0.004],
              [near + deep * 0.5 + 0.03, h + 0.004],
            ],
            { open: true }
          );
      }

      s.use(0x4a4a4a).sweep(
        path,
        [
          [BOATSHED_REACH, TOP - RISE * TIERS],
          [BOATSHED_REACH, UNDER],
        ],
        { open: true }
      );
    };

    tiers(part(north[1], south[0]), true);
    // Past the flights: more of the same to the rocks, then the broad ones.
    tiers(part(-302.3, north[0]), true);
    tiers(part(south[1], -360.6), false, 5);

    for (const [from, to] of FLIGHTS) {
      const flight = part(from, to);
      tiers(flight, false, 12);

      for (const end of [flight[0], flight.at(-1)!]) {
        const i = flight.indexOf(end);

        const [p, q] = [
          beside(flight, -0.1)[i],
          beside(flight, BOATSHED_REACH + 0.5)[i],
        ];

        s.use(0x686868).beam(s.at(p, TOP, 0.05), s.at(q, 0.1, 0.05), 0.3, 0.42);
      }
    }

    // The boards behind the top, over where the ground's cut away.
    const behind = part(-302.3, -360.6);
    s.use(0x787878).sweep(
      behind,
      [
        [-2.9, TOP + 0.03],
        [0.02, TOP + 0.03],
        [0.02, TOP - 0.3],
      ],
      { open: true }
    );
    s.use(DARK);

    for (const across of [-2.4, -1.9, -1.4, -0.9, -0.4])
      s.sweep(
        behind,
        [
          [across, TOP + 0.036],
          [across + 0.035, TOP + 0.036],
        ],
        { open: true }
      );

    // The island.
    const shore = ISLAND.slice(0, 14);
    const inner = beside(shore, 3.7);

    const boarded = ([e, n]: Plan) =>
      PALISADES.some(([p, q]) =>
        [0, 0.25, 0.5, 0.75, 1].some((t) => {
          const [x, y] = between(p, q, t);

          return Math.hypot(e - x, n - y) < 1.1;
        })
      ) ||
      // The gangway to the landing stage.
      (e > 19 && e < 24 && n < -282 && n > -285);

    s.rocks(inner, {
      wide: 4.4,
      top: 1.45,
      size: 1.4,
      seed: 21,
      clear: boarded,
    });
    s.use(0x787878).sweep(
      inner,
      [
        [-0.3, 1.32],
        [1.6, 1.55],
        [1.8, 0.8],
      ],
      { open: true }
    );
    // And past it to the head of the inlet.
    s.rocks(beside(ISLAND.slice(13), 2.6), {
      wide: 3.2,
      top: 1.75,
      size: 1.2,
      seed: 22,
    });

    for (const [p, q] of PALISADES) {
      const long = Math.hypot(q[0] - p[0], q[1] - p[1]);
      const way: Plan = [(q[0] - p[0]) / long, (q[1] - p[1]) / long];

      for (let d = 0.12; d < long; d += 0.26) {
        const at: Plan = [p[0] + way[0] * d, p[1] + way[1] * d];
        const tone = 0x7a + Math.floor(any() * 0x24);
        s.use(tone * 0x10101);
        const wide = 0.115;

        const side = (k: number): Plan => [
          at[0] + way[0] * k,
          at[1] + way[1] * k,
        ];

        s.beam(
          s.at(side(-0), -0.3 - 0.3 * any()),
          s.at(side(0), 1.85, 0.1 * any()),
          wide * 2,
          0.07
        );
      }

      s.use(0x565656);

      for (const h of [0.5, 1.4]) s.beam(s.at(p, h), s.at(q, h), 0.14);
    }

    // Old anchors from the wharves lie about on it.
    for (const [e, n, turn, h] of [
      [13.5, -280.4, 0.2, 1.55],
      [22.4, -289, 1.3, 1.9],
    ]) {
      const way: Plan = [Math.cos(turn), Math.sin(turn)];

      const at = (along: number, across: number, up: number) =>
        s.at(
          [
            e + way[0] * along - way[1] * across,
            n + way[1] * along + way[0] * across,
          ],
          h,
          up
        );

      s.use(0x5c5c5c);
      s.beam(at(-1.1, 0, 0.25), at(1.2, 0, 0.75), 0.2, 0.26);
      s.beam(at(-1.05, -0.75, 0.2), at(-1.05, 0.75, 0.2), 0.42, 0.3);

      for (const side of [-0.6, 0.6])
        s.beam(at(-1, side, 0.25), at(0.35, side * 1.15, 1), 0.16, 0.4);
    }

    // The walls round the inlet, and the rail along them.
    s.use(0x828282).bar(INLET, [-0.05, 0.4], [UNDER, 2.88]);
    s.use(PALE).bar(INLET, [-0.12, 0.45], [2.76, 2.88], [0, 0.08]);
    s.use(0x8a8a8a).sweep(
      INLET,
      [
        [0.45, 2.88],
        [2.7, 2.88],
        [2.8, 2.4],
      ],
      { open: true }
    );
    s.use(STEEL).railing(beside(INLET, 0.2), 2.92, { gap: 2.2 });

    return s.build();
  },
};
