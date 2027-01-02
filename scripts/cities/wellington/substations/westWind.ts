import { GRAVEL, type Spot } from "./kit";
import { across, closed, pit, trench } from "./parts";
import type { Platform } from "./types";

// Where the West Wind turbines join the grid, on the hill over Mākara. Positions
// and heights are off the 1 m lidar and the aerial photo of 2025; what each
// thing looks like is generic (./kit.ts). Its buildings are in the city's tiles.

const RING: Spot[] = [
  [-47, 19],
  [39.5, 16],
  [39, -4],
  [25.5, -4],
  [25, -24.5],
  [-8, -24],
  [-8, -26],
  [-49, -24],
];

export const westWind: Platform[] = [
  {
    id: "yard",
    at: [-8388, 1852],
    turn: 77,
    level: 308.9,
    ends: [
      [-36.7, 7.9, 10.4],
      [-37.3, -14.2, 10.4],
    ],
    build(y) {
      y.ground(RING, GRAVEL, 2);

      const columns: Spot[] = [
        [-37.5, 14],
        [-37.5, -4],
        [-37.5, -21],
      ];

      y.gantry(columns, 10.4, { beam: 0.8, foot: 1.5, wide: 0.8, peak: 1.8 });

      for (const middle of [5.4, -13])
        for (const i of [-1, 0, 1]) {
          const v = middle + i * 2.5;
          y.post([-42, v], 4.6);
          y.isolator([-39.6, v], 4.6, 2.4, "u");
          y.breaker([-35.2, v], 4.6, "u");
          y.meter([-31.4, v], 4.2);
          y.post([-28.6, v], 4.2);

          if (y.lod) continue;
          y.bar([-37.5, v], 9.8, [-38.6, v], 4.8, 0.05);
          y.bar([-28.6, v], 4.3, [-24.4, v], 6, 0.05);
        }

      for (const v of [6, -13]) {
        pit(y, [-27, -16.6], [v - 5.6, v + 5.6], 0.8);
        across(y, [-22, v], [9, 7], 6.4, { tall: 1.8, fins: 2 });
      }

      for (const v of [13.2, -5])
        y.box([-25.2, v], [3, 1.8], [0, 2.4], 0xb8b8b8);

      // What evens out the turbines' voltage.
      y.pad([
        [0, -15.4],
        [20, -8.4],
      ]);

      for (const u of [2.5, 7, 11.5]) y.rack([u, -12], [3, 2.4], 3.8);

      for (const v of [-10, -12.2, -14.4]) y.coil([17, v], 0.85, 3);
      y.round([27.6, 15], 1.3, [0, 2.6], 0x8a8a8a, 14);
      trench(y, [
        [-44, -4.4],
        [-4, -4.4],
      ]);
      y.fence(closed(RING));
    },
  },
];
