import { GRAVEL, type Spot } from "./kit";
import { closed, pit, trench } from "./parts";
import type { Platform } from "./types";

// Pāuatahanui, at the head of the inlet. Positions and heights are off the 1 m
// lidar and the aerial photo of 2025; what each thing looks like is generic
// (./kit.ts). Its switch house is in the city's own tiles.

const RING: Spot[] = [
  [-37, 24],
  [28, 24],
  [28, -24],
  [-37, -24],
];

export const pauatahanui: Platform[] = [
  {
    id: "yard",
    at: [12094, 19291],
    turn: 105,
    level: 2.45,
    ends: [
      [6.6, -14.2, 13.2],
      [-18.2, -15, 13.2],
    ],
    build(y) {
      y.ground(
        [
          [-37, 24],
          [19, 24],
          [19, 3],
          [28, 3],
          [28, -24],
          [-37, -24],
        ],
        GRAVEL,
        1
      );
      const columns = [-19.5, -7, 6.5];

      for (const [i, u] of columns.entries()) {
        for (const [v, high] of [
          [1, 9.8],
          [-8.5, 13.2],
          [-20.5, 13.2],
        ]) {
          y.lattice([u, v], 0, [u, v], high, 1.1, 0.7, 1.5);

          if (i)
            y.lattice(
              [columns[i - 1], v],
              high - 0.4,
              [u, v],
              high - 0.4,
              0.75
            );
        }

        y.lattice([u, 1], 9.4, [u, -20.5], 9.4, 0.7);
      }

      for (const at of [-13.2, -0.4])
        y.phases(at, 2.1, (u) => {
          y.isolator([u, -6.4], 4.4, 2);
          y.breaker([u, -10.4], 4.4);
          y.meter([u, -12.8], 4);
          y.isolator([u, -16.4], 4.4, 2.2);

          if (y.lod) return;
          y.bar([u, -8.5], 12.6, [u, -7.4], 4.6, 0.05);
          y.bar([u, -20.5], 12.6, [u, -17.4], 4.6, 0.05);
        });

      pit(y, [-24.6, -6.6], [-4.6, -0.4], 0.5);

      for (const u of [-22, -17.5, -13, -9]) {
        y.box([u, -2.6], [2, 2.4], [0.2, 2.6], 0x9a9a9a);
        y.drum([u - 0.7, -1.3], [u + 0.7, -1.3], 3.3, 0.34, 0xb0b0b0);

        for (const i of [-0.5, 0.5]) y.insulator([u + i, -2.9], 2.6, 4.1, 0.13);
      }

      pit(y, [-5.8, 4.4], [-4.8, 1], 0.5);
      y.transformer([-0.8, -2], [8.6, 4.8], 4.8, { tall: 1.6 });

      // The lower voltage, in a frame of its own.
      const low = [-15, -10, -5, 1, 5];

      for (const [i, u] of low.entries()) {
        for (const v of [11, 19]) {
          y.lattice([u, v], 0, [u, v], 9, 0.6, 0.5, 1.5);

          if (i) y.lattice([low[i - 1], v], 8.7, [u, v], 8.7, 0.5);
        }

        y.lattice([u, 11], 8.7, [u, 19], 8.7, 0.5);

        if (!i) continue;
        y.phases((u + low[i - 1]) / 2, 1.1, (p) => {
          y.isolator([p, 13], 4, 1.6);

          if (!y.lod) y.bar([p, 11], 8.4, [p, 12.4], 4.2, 0.05);
          y.post([p, 17.4], 4);
        });
      }

      y.transformer([-5, 15.2], [4.6, 3], 3.8, { tall: 1.2 });
      y.gantry(
        [
          [1, 22],
          [6, 23],
        ],
        8,
        { beam: 0.5, foot: 0.7, wide: 0.5 }
      );
      y.box([24.5, -1.8], [7, 3.6], [0, 3], 0xb6b6b6);
      pit(y, [-36, -32.4], [10, 14], 0.4);
      trench(y, [
        [-32, 6],
        [18, 6],
      ]);
      y.fence(closed(RING));
    },
  },
];
