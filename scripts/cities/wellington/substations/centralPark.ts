import { PAD, type Spot } from "./kit";
import { closed, pit, trench } from "./parts";
import type { Platform } from "./types";

// Central Park, in the elbow of Brooklyn Road: what most of the city runs off.
// Positions and heights are off the 1 m lidar and the aerial photo of 2025; what
// each thing looks like is generic (./kit.ts). The switch house behind it's the
// council's.

const RING: Spot[] = [
  [-28, 15.6],
  [24, 25.6],
  [24, -14.4],
  [-1.8, -14.4],
  [-1.8, -20],
  [-7, -18],
  [-15.4, -16],
  [-27.4, -4],
];

const WALL = 0x9a9a9a;

export const centralPark: Platform[] = [
  {
    id: "yard",
    at: [-850, -1645],
    turn: 99,
    level: 60.1,
    ends: [
      [24, -14.9, 11],
      [16.8, 7, 15.4],
      [-6, 7, 15.4],
    ],
    build(y) {
      y.ground(RING, 0x646464, 6.5, WALL);

      // It's up on walls over the streets, with a fence along the top of them.
      const edge: Spot[] = [
        [-1.8, -20],
        [-7, -18],
        [-15.4, -16],
        [-27.4, -4],
        [-28, 15.6],
        [24, 25.6],
        [24, -14.4],
      ];

      y.wall(edge, 1, { thick: 0.3, tone: WALL });
      y.raised(1, () => y.fence(edge, 2.2));

      // One long gantry, and a leg out of the middle of it.
      const high = 15.4;

      y.gantry(
        [
          [-9.5, 7.4],
          [6, 7.4],
          [22, 7.4],
        ],
        high,
        { beam: 1.2, foot: 1.7, wide: 1.2 }
      );
      y.lattice([6, 7.4], high - 0.6, [6, -1], high - 0.6, 1.2);
      y.lattice([6, -1], 0, [6, -1], high, 1.7, 1.2, 1.6);

      for (const u of [-9.5, 6, 22])
        y.lattice([u, 11.4], 0, [u, 7.4], high - 1.4, 1, 1, 1.6);

      y.phases(-1.6, 3, (u) => {
        y.insulator([u, 6.6], high - 3.4, high - 1.2, 0.16);
        y.post([u, 3.2], 4.6);

        if (!y.lod) y.bar([u, 6.6], high - 3.4, [u, 3.2], 4.7, 0.06);
      });
      y.phases(14.2, 2.3, (u) => {
        y.insulator([u, 6.6], high - 3.4, high - 1.2, 0.16);
        y.post([u, 3.2], 4.6);

        if (!y.lod) y.bar([u, 6.6], high - 3.4, [u, 3.2], 4.7, 0.06);
      });

      // Two sets of three, each phase a transformer of its own.
      for (const [from, to] of [
        [-10, 4],
        [8.4, 22.4],
      ])
        pit(y, [from, to], [12.2, 19.6], 0.7, 0x565656);

      for (const u of [-7.5, -3, 1.9, 10.7, 15.5, 20]) {
        y.turned([u, 16], 90, () =>
          y.transformer([0, 0], [6.4, 3.6], 5.2, { tall: 2, tone: 0x9c9c9c })
        );

        if (!y.lod) y.bar([u, 15.4], 6.4, [u, 8], high - 2, 0.05);
      }

      // The newest, in cells.
      y.wall(
        closed([
          [-9.8, 0],
          [2, 0],
          [2, -11],
          [-9.8, -11],
        ]),
        1.2,
        { thick: 0.3 }
      );
      y.wall(
        [
          [-9.8, 0],
          [0.6, 0],
        ],
        6.6,
        { thick: 0.35, tone: 0xa6a6a6 }
      );
      y.wall(
        [
          [-9.8, 0],
          [-9.8, -11],
        ],
        6.6,
        { thick: 0.35, tone: 0xa6a6a6 }
      );
      y.turned([-3, -5.4], 90, () =>
        y.transformer([0, 0], [10, 5.4], 6, { fins: 0, tall: 1.4 })
      );
      y.radiators([-4.6, -6.6], [1.9, 7.6], 5.2);

      for (const v of [8.6, 0]) {
        y.wall(
          [
            [-18, v + 3.6],
            [-24.4, v + 3.6],
            [-24.4, v - 3.8],
            [-18, v - 3.8],
          ],
          3.6,
          { thick: 0.3 }
        );
        y.transformer([-20.8, v], [5.4, 4.6], 3.6, { tall: 0.9 });
      }

      for (const v of [12.4, -0.4])
        y.box([-26.2, v], [2.8, 7.4], [0, 3.4], 0x5c5c5c);

      const buses = [-3.4, -5.5, -7.6];
      y.buses(
        buses,
        [
          [9, 16],
          [17, 23.6],
        ],
        4,
        0.1
      );
      y.box([3.8, -5], [2.2, 3], [0, 2.6], 0xb4b4b4);
      y.box([-12.4, -5.8], [2.4, 6.6], [0, 2.6], 0x8c8c8c);

      for (const u of [14, 17]) y.box([u, -10.6], [2, 1.2], [0, 2], 0xd0d0d0);
      y.box([22, -10], [1.6, 2], [0, 2.1], 0xc0c0c0);
      y.pad(
        [
          [5, -2],
          [7.6, -2],
          [8.4, -6],
          [6.4, -14],
          [3.8, -14],
          [5.4, -7],
        ],
        PAD
      );
      trench(y, [
        [-14.6, -13.8],
        [-4, -14.2],
      ]);
      trench(y, [
        [10.4, 9.4],
        [10.4, -2],
      ]);
    },
  },
];
