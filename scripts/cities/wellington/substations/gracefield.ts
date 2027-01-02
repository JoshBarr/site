import { GRAVEL, type Spot } from "./kit";
import { across, bays, closed, pit, trench } from "./parts";
import type { Platform } from "./types";

// Gracefield, under the Wainuiomata hill. Positions and heights are off the 1 m
// lidar and the aerial photo of 2025; what each thing looks like is generic
// (./kit.ts). Its switch house is in the city's own tiles.

const RING: Spot[] = [
  [-52, 18],
  [20, 18],
  [21, -18],
  [-53, -21],
];

export const gracefield: Platform[] = [
  {
    id: "yard",
    at: [11636, 4802],
    turn: 72,
    level: 3.1,
    ends: [
      [5.1, -14.1, 12.6],
      [-13.9, -12.4, 12.6],
    ],
    build(y) {
      y.ground(RING, GRAVEL, 1);
      const columns = [-16, -3, 10];

      for (const u of columns) {
        y.lattice([u, 0.5], 0, [u, 0.5], 12.6, 1.2, 0.7, 1.5);
        y.lattice([u, -12.5], 0, [u, -12.5], 12.6, 1.2, 0.7, 1.5);
        y.lattice([u, 0.5], 8.6, [u, -12.5], 8.6, 0.7);
      }

      for (const v of [0.5, -12.5])
        for (const [a, b] of [
          [-16, -3],
          [-3, 10],
        ])
          y.lattice([a, v], 12.2, [b, v], 12.2, 0.8);

      bays(
        y,
        [-9.5, 3.5].map((at) => ({
          at,
          gap: 2.6,
          posts: [-13.4],
          isolators: [-10, -1.6],
          breakers: [-6.4],
          meters: [-4.2],
        })),
        4.6
      );

      if (!y.lod)
        for (const at of [-9.5, 3.5])
          y.phases(at, 2.6, (u) => {
            y.bar([u, -12.5], 11.8, [u, -11.2], 4.8, 0.05);
            y.bar([u, 0.5], 11.8, [u, -0.4], 4.8, 0.05);
          });

      pit(y, [-14.4, -3.6], [2.4, 11.4], 0.8);
      across(y, [-9, 6.9], [8, 6.4], 5.6, { tall: 2 });
      pit(y, [-2.4, 10], [2.4, 9], 0.8);
      y.transformer([3.8, 5.7], [10, 5.4], 5.2, { tall: 1.8 });
      y.box([-16.4, 5], [2, 2.6], [0, 2], 0x9a9a9a);
      y.box([12, 3.5], [1.8, 2.4], [0, 2], 0xb0b0b0);
      y.shed([-28, -6.5], [5.8, 15.6], 5.2, { roof: 0xcfcfcf, ridge: 0.4 });

      for (const u of [-28, -25]) y.rack([u, 6], [1.8, 2.2], 2.4);

      // The streets' own, to the west.
      for (const [u, v] of [
        [-46, 12.5],
        [-47, -9],
      ] satisfies Spot[]) {
        pit(y, [u - 3.4, u + 3.4], [v - 3.4, v + 3.4], 0.5);
        y.transformer([u, v], [4.6, 3.6], 3.4, { tall: 1 });
      }

      y.box([-48, -17.5], [4, 2.5], [0, 2.4], 0xd2d2d2);
      y.fence([
        [-37, 18],
        [-37, -20.3],
      ]);
      trench(y, [
        [-34, 14],
        [14, 14],
      ]);
      y.fence(closed(RING));
    },
  },
];
