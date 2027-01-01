import type { Vec } from "../../../../src/components/scene/models/builder";
import type { Plan } from "../../../../src/components/scene/port/wharfPlan";
import { Shore } from "../monuments/shore";
import type { Monument } from "../monuments/types";
import { ground, IRON, plans, round, unit } from "./parliamentParts";

// Two school yards behind Molesworth Street that are only seen from above: the
// netball courts at Wellington Girls' College, and the playground with a green
// floor at the school off Hill Street.
//
// The courts' lines and posts, the turf, the timber deck and where the climbing
// frames and the slide stand are off the council's aerial photo of 2025. How
// high the frames and the deck are is the lidar's.
//
// Guessed: how the frames are made, which can't be told from above.

/** Each netball post, and which way its ring is. */
const HOOPS: [at: Plan, way: Plan][] = [
  [
    [-223.8, 1137.7],
    [1, 0],
  ],
  [
    [-199.3, 1136.2],
    [-1, 0],
  ],
  [
    [-226.1, 1120.8],
    [1, 0],
  ],
  [
    [-196.1, 1118.7],
    [-1, 0],
  ],
  [
    [-229.4, 1102.2],
    [1, 0],
  ],
  [
    [-199, 1100.3],
    [-1, 0],
  ],
];

const courts: Monument = {
  id: "girlsCollegeCourts",
  name: "The netball posts at Wellington Girls' College",
  site: Shore.site([-212, 1118]),
  create() {
    const s = new Shore([-212, 1118]);

    for (const [p, [x, y]] of HOOPS) {
      const h = ground(p);
      s.use(0xa8a8a8).beam(s.at(p, h, -0.2), s.at(p, h, 3.05), 0.1);

      const hoop = Array.from({ length: 8 }, (_, i): Vec => {
        const angle = (i / 8) * Math.PI * 2;

        return s.at(
          [
            p[0] + x * 0.34 + Math.cos(angle) * 0.19,
            p[1] + y * 0.34 + Math.sin(angle) * 0.19,
          ],
          h,
          3.03
        );
      });

      for (const [i, a] of hoop.entries()) s.beam(a, hoop[(i + 1) % 8], 0.03);
      s.beam(
        s.at(p, h, 3.03),
        s.at([p[0] + x * 0.16, p[1] + y * 0.16], h, 3.03),
        0.04
      );
    }

    return s.build();
  },
};

/** The climbing frame's corners. */
const CORNERS = plans(
  [-265.5, 1055.7],
  [-260.5, 1055.6],
  [-260.7, 1050.6],
  [-265.7, 1050.8]
);

const DECK = plans(
  [-275.8, 1062.7],
  [-268.9, 1062.5],
  [-269, 1058.8],
  [-271.1, 1058.7],
  [-271.4, 1052.8],
  [-276.2, 1052.4]
);

const playground: Monument = {
  id: "hillStreetPlayground",
  name: "The climbing frames at the school off Hill Street",
  site: Shore.site([-265, 1057]),
  create() {
    const s = new Shore([-265, 1057]);
    const level = 30.85;

    s.deck(DECK, 34.02, { foot: 30.6, side: 0x4a4a4a }, 0x686868);

    const edge = plans(
      [-275.8, 1062.6],
      [-269, 1062.4],
      [-269.1, 1058.9],
      [-271.2, 1058.8],
      [-271.5, 1052.9]
    );

    s.use(0x585858).railing(edge, 34.02, {
      gap: 1.8,
      tall: 1.05,
      rails: [0.35, 0.7, 1.05],
      thick: 0.06,
    });

    // A bridge on posts, with a slide off its east end.
    const bridge = plans(
      [-265.7, 1061.3],
      [-259.5, 1061.1],
      [-259.5, 1060],
      [-265.7, 1060.2]
    );

    s.deck(bridge, 32.3, { foot: 32.15, side: 0x4e4e4e }, 0x6c6c6c);

    for (const e of [-265.6, -262.6, -259.6])
      for (const n of [1060.1, 1061.1])
        s.use(0x5a5a5a).beam(
          s.at([e, n], level, -0.1),
          s.at([e, n], 32.3, 1),
          0.11
        );

    for (const n of [1060.1, 1061.2])
      for (const up of [0.5, 0.95])
        s.beam(s.at([-265.6, n], 32.3, up), s.at([-260.5, n], 32.3, up), 0.05);

    s.use(0x8c8c8c);

    const chute = (n: number, up: number): Vec[] => [
      s.at([-260.45, n], level, up + 0.22),
      s.at([-260.35, n], level, up),
      s.at([-259.95, n], level, up),
      s.at([-259.85, n], level, up + 0.22),
    ];

    const falls: [number, number][] = [
      [1061.2, 1.62],
      [1063.4, 0.42],
      [1064.3, 0.28],
    ];

    for (let i = 1; i < falls.length; i++) {
      const [a, b] = [chute(...falls[i - 1]), chute(...falls[i])];

      const [over, under] = [
        s.at([-260.15, 1063], level, 4),
        s.at([-260.15, 1063], level, -4),
      ];

      for (let k = 1; k < 4; k++)
        for (const from of [over, under])
          s.b.quad(from, a[k - 1], a[k], b[k], b[k - 1]);
    }

    // The frame: a tower at each corner, bars between, and a wheel of net.
    for (const [i, p] of CORNERS.entries()) {
      const tall = i === 1 || i === 2 ? 2.15 : 1.5;
      s.use(0x3c3c3c).post(p, level + (tall - 0.55) / 1.15, 0.12, 1.05);

      for (const [x, y] of [
        [-0.45, -0.45],
        [0.45, -0.45],
        [0.45, 0.45],
        [-0.45, 0.45],
      ]) {
        const foot: Plan = [p[0] + x, p[1] + y];
        s.use(IRON).beam(s.at(foot, level, -0.1), s.at(foot, level, tall), 0.1);
      }

      const q = CORNERS[(i + 1) % 4];
      const [x, y] = unit(p, q);

      for (const side of [-0.4, 0.4])
        s.use(0x707070).beam(
          s.at([p[0] - y * side, p[1] + x * side], level, 1.45),
          s.at([q[0] - y * side, q[1] + x * side], level, 1.45),
          0.07
        );
    }

    const wheel: Plan = [-263, 1055.7];

    for (const radius of [0.7, 1.3]) {
      const ring = round(s, wheel, level, radius, 1.1, 8);

      for (const [i, a] of ring.entries())
        s.use(0x707070).beam(a, ring[(i + 1) % 8], 0.05);
    }

    for (const a of round(s, wheel, level, 1.3, 1.1, 8))
      s.beam(a, s.at(wheel, level, 1.1), 0.03);

    // Rungs from the bridge down to the near tower.
    for (const side of [-0.45, 0.45])
      s.beam(
        s.at([-265.4 + side, 1060.2], 32.3, 0.1),
        s.at([-265.5 + side, 1056.2], level, 1.5),
        0.07
      );

    for (let i = 1; i < 9; i++) {
      const t = i / 9;

      const at = (side: number) => {
        const [a, b] = [
          s.at([-265.4 + side, 1060.2], 32.3, 0.1),
          s.at([-265.5 + side, 1056.2], level, 1.5),
        ];

        return a.map((v, k) => v + (b[k] - v) * t);
      };

      const [l, r] = [at(-0.45), at(0.45)];
      s.beam([l[0], l[1], l[2]], [r[0], r[1], r[2]], 0.045);
    }

    return s.build();
  },
};

export const schoolYards: Monument[] = [courts, playground];
