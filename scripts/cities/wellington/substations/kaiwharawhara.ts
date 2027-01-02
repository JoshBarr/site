import { GRAVEL, type Spot } from "./kit";
import { closed, pit, poles, trench } from "./parts";
import type { Platform } from "./types";

// Kaiwharawhara, over the road from the Hutt line. Positions and heights are off
// the 1 m lidar and the aerial photo of 2025; what each thing looks like is
// generic (./kit.ts). Its building's the council's.

const RING: Spot[] = [
  [-16.6, 12],
  [29.6, 9.6],
  [29.6, -12],
  [20, -10.9],
  [-16.6, -9.6],
];

const WHITE = 0xd4d4d4;

export const kaiwharawhara: Platform[] = [
  {
    id: "yard",
    at: [1004, 2937],
    turn: 49.6,
    level: 5.25,
    build(y) {
      y.ground(RING, GRAVEL, 2.4);

      const bays: [at: number, switched: boolean][] = [
        [-6.5, true],
        [4, false],
        [14.4, true],
      ];

      for (const [at, switched] of bays) {
        y.phases(at, 2.3, (u) => {
          y.isolator([u, 3.6], 4.4, 2.4);

          if (!switched) return;
          y.isolator([u, 6.4], 4.4, 1.8);
          y.breaker([u, -1.6], 4);
          y.meter([u, 0.6], 3.8);
        });
        y.bar([at - 3.2, 3.6], 3, [at + 3.2, 3.6], 3, 0.16);

        // The cables come up out of the ground to a row of ends.
        if (!switched)
          y.phases(at, 1.1, (u) => {
            y.post([u, -0.6], 3.4);
            y.post([u, -2], 3.4);
          });
      }

      y.transformer([-7, -7], [7.6, 4.6], 3.4, { tall: 1.2, tone: 0x8a8a8a });
      y.transformer([3.4, -7], [7.6, 4.6], 3.4, { tall: 1.2 });
      y.transformer([13.6, -7.2], [7.6, 4.6], 3.4, { tall: 1.2 });
      pit(y, [-11, 18], [-9.5, -4.2], 0.5);

      for (const [u, high] of [
        [-2, 7],
        [8, 7],
        [17.3, 5],
      ])
        y.box([u, -6.9], [1.1, 5.4], [0, high], WHITE);

      // Ducts for the cables out of the transformers.
      y.wall(
        [
          [-12.6, -7],
          [-12.6, -3],
          [-2, -3],
        ],
        1.1,
        { thick: 0.8, tone: 0xb0b0b0 }
      );
      y.box([4.8, -3.7], [8.2, 1], [0, 1], 0xb0b0b0);

      poles(
        y,
        [
          [-10, 8.6],
          [-3.4, 8.4],
          [8.9, 8],
          [17.6, 7.6],
        ],
        8.4
      );

      const boxes: [Spot, Spot, number, number][] = [
        [[-14.2, -5.2], [2, 1.6], 2, 0xb6b6b6],
        [[-14.7, -8.2], [3.2, 1.6], 2, 0xa8a8a8],
        [[-14.4, 4.4], [2.2, 2.2], 2.2, 0x545454],
        [[22.2, 6.6], [2.6, 2], 2.4, WHITE],
        [[22.6, -3.6], [1.6, 1.4], 2, WHITE],
        [[22.5, -7], [2, 1.8], 2, WHITE],
        [[21.9, -9.6], [3, 1.5], 2.2, 0xa8a8a8],
        [[27, -3.8], [2.6, 2.2], 2, WHITE],
      ];

      for (const [at, size, high, tone] of boxes)
        y.box(at, size, [0, high], tone);
      trench(y, [
        [-16, 0.4],
        [20, -0.4],
      ]);
      y.fence(closed(RING), 2.5);
    },
  },
];
