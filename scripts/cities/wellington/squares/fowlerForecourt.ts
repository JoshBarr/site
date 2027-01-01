import type { Plan } from "../../../../src/components/scene/port/wharfPlan";
import { between, chance, level, Shore } from "../monuments/shore";
import type { Monument } from "../monuments/types";
import { bench, CAP, capped, laid, planting, SOIL } from "./civicParts";

// The lawn on the roof between the City to Sea Bridge and the Michael Fowler
// Centre, level with the pyramid's foot, with its white walls, its thin curling
// kerbs, the three benches on pads, and the strip of low planting over Jervois
// Quay.
//
// All of it is off the council's aerial photo of 2025, and the levels are off
// the lidar of that year. Guessed: the side to the quay, which is plain but for
// the way in for vehicles that OpenStreetMap has under its south end, and the
// benches' sort. The survey's own block of it is left out of the tiles by the
// terrace, in civicSquare.ts.
//
// The concert hall's forecourt and car park have no model: they're asphalt, and
// the ground has them.

const TOP = 7.7;

const LAWN: Plan[] = [
  [-109.9, -354],
  [-101.6, -353.6],
  [-91.5, -352.1],
  [-87.4, -381.8],
  [-101.3, -375.8],
  [-117.3, -368.6],
  [-114, -360.9],
  [-108.1, -356.9],
];

const CURLS: Plan[][] = [
  [
    [-108.2, -356.9],
    [-106.9, -358.6],
    [-105.8, -360.6],
    [-105.2, -363],
    [-105.8, -364.3],
    [-107, -364.8],
    [-107.4, -364.3],
    [-106.9, -363],
    [-106.9, -361.7],
    [-107.9, -360.8],
    [-109.5, -360.4],
    [-111, -361.2],
    [-112, -363.3],
    [-112.2, -366],
    [-111.3, -368.3],
    [-109.3, -370.2],
    [-106.5, -371.7],
    [-103, -372.1],
    [-100.5, -371.8],
    [-98.5, -371],
    [-97.9, -369.9],
    [-97.6, -369],
    [-96.5, -369.3],
    [-95.2, -370.6],
    [-94, -373],
    [-92.7, -375.5],
    [-91, -377.2],
    [-88.6, -377.7],
  ],
  [
    [-101.5, -354],
    [-101.3, -356.5],
    [-100.3, -358.8],
    [-99.1, -360],
    [-98.7, -359.6],
    [-99.3, -358],
    [-99.3, -356.5],
    [-98.5, -355.4],
    [-97.5, -354.9],
    [-95.5, -355],
    [-93.5, -356],
    [-92, -357.7],
    [-91.2, -360],
  ],
];

const BENCHES: [from: Plan, to: Plan][] = [
  [
    [-110.4, -361.8],
    [-111.7, -364.8],
  ],
  [
    [-97.3, -354.9],
    [-94.8, -355.9],
  ],
  [
    [-90.1, -370.4],
    [-89.5, -373.7],
  ],
];

export const fowlerForecourt: Monument[] = [
  (() => {
    const MIDDLE: Plan = [-101, -366];

    return {
      id: "fowlerLawn",
      name: "The lawn by the Michael Fowler Centre",
      site: Shore.site(MIDDLE),
      clear: 11,
      create() {
        const s = new Shore(MIDDLE);
        const any = chance(77);

        // Mown in stripes, and planted along the edge.
        for (const ring of [
          [LAWN[0], LAWN[1], LAWN[5], LAWN[6], LAWN[7]],
          [LAWN[1], LAWN[4], LAWN[5]],
          [LAWN[1], LAWN[2], LAWN[3], LAWN[4]],
        ])
          laid(s, ring, TOP, {
            way: [0.913, -0.408],
            long: 2.5,
            wide: 2.5,
            tone: () => 0x50 + Math.floor(any() * 5),
          });

        for (const path of CURLS)
          s.use(0x8c8c8c).bar(path, [-0.13, 0.13], [TOP, TOP], [0, 0.05]);

        for (const [from, to] of BENCHES) {
          const [x, y] = [to[0] - from[0], to[1] - from[1]];
          const long = Math.hypot(x, y);

          const pad = [
            [-0.3, -0.7],
            [long + 0.3, -0.7],
            [long + 0.3, 0.7],
            [-0.3, 0.7],
          ].map(([u, v]): Plan => [
            from[0] + (x * u - y * v) / long,
            from[1] + (y * u + x * v) / long,
          ]);

          s.deck(pad, TOP, { up: 0.05 }, 0x868686);
          bench(s, from, to, TOP + 0.04, { wide: 0.6 });
        }

        const EDGE: Plan[] = [
          [-91.4, -352.3],
          [-89.6, -352],
          [-85.9, -382.4],
          [-87.6, -381.7],
        ];

        s.deck(EDGE, TOP, { up: 0.12 }, SOIL);
        planting(s, EDGE, TOP + 0.08, { gap: 0.75, size: 0.85, seed: 15 });

        // White walls: two thin ones, and the thick one that climbs to the quay.
        capped(
          s,
          [
            [-114.1, -360.5],
            [-117.6, -368.8],
            [-101.6, -375.9],
          ],
          0.16,
          1.2,
          (i) => [8.35, 8.4, 8.6][i],
          { tone: 0xc6c6c6, cap: 0xd6d6d6 }
        );
        s.deck(
          [
            [-101.9, -376],
            [-101, -374.7],
            [-86.1, -381.3],
            [-85.5, -383.2],
          ],
          ([e]) =>
            level(
              [
                [-101.9, 8.6],
                [-85.5, 9.1],
              ],
              e
            ),
          { foot: 4.4, side: 0xc2c2c2 },
          0xd4d4d4
        );

        // The side to the quay, on piers where the vehicles go in.
        const SIDE: Plan[] = [
          [-89.3, -351.9],
          [-88, -364.8],
          [-86.3, -380],
        ];

        s.use(0xa6a6a6).bar(SIDE, [-0.15, 0.15], [4.6, TOP], [0, 0.55]);
        s.use(CAP).bar(SIDE, [-0.2, 0.2], [TOP, TOP], [0.53, 0.64]);

        const wall: Plan[] = [
          SIDE[0],
          SIDE[1],
          between(SIDE[1], SIDE[2], 0.72),
        ];

        s.use(0x8a8a8a).bar(wall, [0.2, 0.35], [0.9, 4.7]);
        s.use(0x9a9a9a);

        for (let i = 0; i <= 7; i++) {
          const t = (i / 7) * 2;
          const k = Math.min(Math.floor(t), 1);
          s.post(
            between(SIDE[k], SIDE[k + 1], t - k),
            0.9,
            4.35,
            0.5,
            [0.1, 1]
          );
        }

        s.use(0x7a7a7a).soffit(
          [
            [-93.5, -374],
            [-87.2, -373.5],
            [-86.2, -382],
            [-92, -379.6],
          ],
          5.2,
          0
        );

        // And the back of it, over the lane by the concert hall.
        s.use(0x8e8e8e).bar(
          [
            [-117.5, -368.7],
            [-101.5, -375.8],
            [-92, -380],
          ],
          [-0.1, 0.1],
          [-0.6, 4.6]
        );

        return s.build();
      },
    };
  })(),
];
