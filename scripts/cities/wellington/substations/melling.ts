import { GRAVEL, type Spot } from "./kit";
import { bays, closed, pit, trench } from "./parts";
import type { Platform } from "./types";

// Melling, by the river at the end of the railway. Positions and heights are off
// the 1 m lidar and the aerial photo of 2025; what each thing looks like is
// generic (./kit.ts).

const RING: Spot[] = [
  [-30, 33],
  [-22, 37],
  [30, 36],
  [40, 12],
  [39, -33],
  [-24, -35],
  [-30, -20],
];

export const melling: Platform[] = [
  {
    id: "yard",
    at: [11655, 9234],
    turn: 80,
    level: 8.15,
    ends: [
      [-15.2, 4.7, 13],
      [14, 1.4, 13],
    ],
    build(y) {
      y.ground(RING, GRAVEL, 1);
      const columns = [-12.5, 1, 14.5];

      for (const u of columns) {
        for (const [v, high] of [
          [13.6, 13],
          [4, 13],
          [-6.6, 13],
        ])
          y.lattice([u, v], 0, [u, v], high, 1.2, 0.7, 1.5);
        y.lattice([u, 13.6], 12.6, [u, -6.6], 12.6, 0.8);
      }

      for (const v of [9, -4])
        y.lattice([-12.5, v], 10.6, [14.5, v], 10.6, 0.75);

      bays(
        y,
        [-6, 7.6].map((at) => ({
          at,
          gap: 2.5,
          isolators: [7, 3.8],
          breakers: [-1, -4],
          posts: [-8],
        })),
        4.6
      );

      if (!y.lod)
        for (const at of [-6, 7.6])
          y.phases(at, 2.5, (u) => {
            y.bar([u, 9], 10.2, [u, 5.4], 4.8, 0.05);
            y.bar([u, -4], 10.2, [u, -7.9], 4.7, 0.05);
          });

      // The old ones are single phases, in a row at the back.
      for (const u of [-8.5, -4.5, -0.5, 4, 8.5, 13, 21.5]) {
        y.box([u, 15.8], [2.2, 2.6], [0.2, 2.8], 0x9a9a9a);
        y.drum([u - 0.7, 17], [u + 0.7, 17], 3.6, 0.36, 0xb0b0b0);
        y.insulator([u - 0.5, 15.2], 2.8, 4.4, 0.13);
        y.insulator([u + 0.5, 15.2], 2.8, 4.4, 0.13);
      }

      y.pad([
        [-11, 13.6],
        [23.6, 18.4],
      ]);

      for (const u of [-8, 5.2]) {
        pit(y, [u - 5.4, u + 5.4], [-19, -9.8], 0.9);
        y.transformer([u, -14.4], [8, 6], 5, { tall: 1.8 });
      }

      y.wall(
        [
          [-1.4, -19],
          [-1.4, -10],
        ],
        5,
        { thick: 0.5, tone: 0xa8a8a8 }
      );
      trench(y, [
        [-26, -22.5],
        [34, -22.5],
      ]);
      trench(y, [
        [18, -22],
        [18, 30],
      ]);
      y.fence(closed(RING));
    },
  },
];
