import { GRAVEL, PAD, type Spot, type Yard } from "./kit";
import { boxFrame, pit, slung, trench } from "./parts";
import type { Platform } from "./types";

// Wilton, at the top of the gully behind Otari: a 110 kV yard in one long box
// frame, with its transformers along the back. The newer 220 kV hall beside it
// is the council's. Positions and heights are off the 1 m lidar and the aerial
// photo of 2025; what each thing looks like is generic (./kit.ts).

const COLUMNS = [-41, -26, -10.5, 4.5, 20, 35, 50.5];

const RING: Spot[] = [
  [-76, 36],
  [-52, 36],
  [-46, 33],
  [56, 33],
  [56, 24],
  [75, 24],
  [75, -24],
  [70, -29.5],
  [-75, -30.5],
];

/** Three switches side by side, on a slab. */
function trio(y: Yard, u: number, v: number, each: (u: number) => void) {
  y.pad([
    [u - 3.6, v - 1.4],
    [u + 3.6, v + 1.4],
  ]);
  y.phases(u, 2.5, each);
}

export const wilton: Platform[] = [
  {
    id: "yard",
    at: [-1575, 3019],
    turn: 61,
    level: 216,
    ends: [
      [16.8, 11, 12],
      [-65.8, 18.3, 11],
      [-2, -11.9, 12],
      [43.5, -10.6, 12],
      [-38.1, 8.9, 16],
      [13, -11.5, 12],
      [61.9, -13.1, 9],
    ],
    build(y) {
      y.ground(RING, GRAVEL, 1.5);
      trench(
        y,
        [
          [-71, 3],
          [-20, 4],
          [50, 5.6],
        ],
        1.5
      );
      trench(y, [
        [-66, -5.4],
        [-32, -5],
      ]);
      trench(y, [
        [-53.5, -5.6],
        [-53.5, -26.4],
      ]);

      boxFrame(y, COLUMNS, [
        [13.5, 12],
        [7.5, 16],
        [-5.5, 16],
        [-11.5, 12],
      ]);
      y.lattice([-10.5, -16], 0, [-10.5, -16], 12, 1.1, 0.7, 1.5);
      y.lattice([-10.5, -11.5], 11.6, [-10.5, -16], 11.6, 0.75);
      slung(y, COLUMNS, [5, 2.6, 0.3, -2.1], 9.6);

      for (const u of [-3.5, 12.5, 43]) {
        trio(y, u, 11, (p) => y.isolator([p, 11], 4.6, 2.4));
        trio(y, u, -7.8, (p) => y.isolator([p, -7.8], 4.6, 2.4));
        trio(y, u, -13.6, (p) => {
          y.breaker([p, -12.9], 4.6);
          y.meter([p, -14.6], 4.2);
        });

        if (!y.lod)
          y.phases(u, 2.5, (p) => {
            y.bar([p, -9], 4.8, [p, -5.5], 9, 0.05);
            y.bar([p, 9.8], 4.8, [p, 7], 9, 0.05);
          });
      }

      trio(y, -33, 10, (p) => y.isolator([p, 10], 4.6, 2.4));
      trio(y, -33, 3, (p) => y.isolator([p, 3], 4.6, 2.4));

      // The switches from one length of busbar to the next.
      for (const u of [-22, -12, 24.5, 32])
        for (const v of [3, 1, -1]) y.isolator([u, v], 4.6, 2.6, "u");

      const west = [-0.7, -2.5, -4.4];
      y.buses(
        west,
        [
          [-72, -61.5],
          [-60.5, -51],
          [-50, -42],
        ],
        6.4,
        0.12
      );
      y.gantry(
        [
          [-72, 19],
          [-61, 19.5],
        ],
        11,
        { beam: 0.6, foot: 1, wide: 0.6 }
      );
      y.phases(-66, 2.4, (u) => {
        y.meter([u, 17], 4);
        y.breaker([u, 14.2], 4.6);
        y.isolator([u, 11], 4.6, 2.6);
        y.post([u, 5.4], 4.6);
      });

      for (const v of west) y.isolator([-73.4, v], 4.6, 2, "u");

      y.buses([5, 3, 1], [[53, 64.5]], 5, 0.12);
      y.phases(59.3, 2.3, (u) => {
        y.post([u, 8], 4.2);
        y.isolator([u, -3], 4.6, 2.4);
        y.breaker([u, -6], 4.6);
        y.meter([u, -9], 4.2);
      });
      y.gantry(
        [
          [55, -14],
          [64, -13],
        ],
        9,
        { beam: 0.6, foot: 1, wide: 0.6 }
      );

      // Transformers, each in a pit.
      for (const u of [-34, -3.3]) {
        pit(y, [u - 7, u + 6.8], [15.4, 28], 1);
        y.turned([u, 21.3], 90, () =>
          y.transformer([0, 0], [10, 7.4], 6.6, { fins: 2, tall: 2.2 })
        );
      }

      pit(y, [35, 50], [18, 29.5], 1.4);
      y.transformer([42, 24.6], [13, 7.4], 7.4, { fins: 2, tall: 2.4 });
      pit(y, [20.5, 34.3], [17, 29], 1, 0x484848);
      y.box([25.4, 27], [3, 3.6], [0.1, 4.4], 0xb8b8b8);
      y.radiators([28.6, 26], [2.4, 4], 5.4, 90);
      y.coil([24.2, 18.8], 0.9, 5, 2);
      y.coil([28.2, 18.8], 0.9, 5, 2);
      y.box([31.6, 21.8], [2.6, 3.4], [0.1, 4.2], 0xa8a8a8);

      y.shed([-18.5, 23.7], [8.8, 6.6], 3.8, { roof: 0x686868, ridge: 0.3 });

      for (const u of [-20.6, -16]) y.round([u, 17.3], 1.9, [0, 0.4], PAD, 16);

      // Rails for shifting the transformers, and the covers over some of them.
      y.pad(
        [
          [-45, -26],
          [-24, -14.6],
        ],
        0x7a7a7a
      );

      for (const u of [-40, -34.9, -30, -24.4])
        y.wall(
          [
            [u, -26],
            [u, -14.8],
          ],
          0.35,
          { thick: 0.3 }
        );

      for (const u of [-37.5, -32.6, -27.8])
        y.box([u, -18.2], [2.8, 2], [0, 0.8], 0x909090);
      y.box([15, -21], [4, 2.5], [0, 1.6], 0xd2d2d2);
      y.box([-8, -27.4], [2.9, 3.6], [0, 2.2], 0xc8c8c8);
      y.fence([
        [-75, -30.5],
        [70, -29.5],
        [75, -24],
        [75, 24],
      ]);
    },
  },
];
