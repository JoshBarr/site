import { GRAVEL, type Spot } from "./kit";
import { across, type Bay, bays, boxFrame, pit, slung, trench } from "./parts";
import type { Platform } from "./types";

// Takapu Road, on the hill behind Grenada Village. Positions and heights are
// off the 1 m lidar and the aerial photo of 2025; what each thing looks like is
// generic (./kit.ts). Its sheds are in the city's own tiles.

const COLUMNS = [-39, -26, -13.5, 0, 12, 25, 38];

const RING: Spot[] = [
  [-44, -22],
  [52, -22],
  [50, 20],
  [42, 30],
  [-28, 30],
  [-42, 16],
];

export const takapu: Platform[] = [
  {
    id: "yard",
    at: [8026, 14083],
    turn: 93.5,
    level: 178.1,
    ends: [
      [32, -16, 13.4],
      [-1.9, -16.9, 13.4],
      [35.2, -2.9, 13.4],
      [16.9, 5.2, 9.6],
      [-24.6, -4.4, 13.4],
    ],
    build(y) {
      y.ground(RING, GRAVEL, 1.5);
      boxFrame(y, COLUMNS, [
        [-4, 13.4],
        [-17, 13.4],
      ]);
      const back = [-13.5, 0, 12, 25];

      for (const [i, u] of back.entries()) {
        y.lattice([u, 5], 0, [u, 5], 9.6, 1, 0.65, 1.5);
        y.lattice([u, 5], 9.2, [u, -4], 9.2, 0.65);

        if (i) y.lattice([back[i - 1], 5], 9.2, [u, 5], 9.2, 0.65);
      }

      slung(y, COLUMNS, [-6.2, -8.6, -11, -13.6], 10);
      y.buses(
        [-7.5, -10, -12.6],
        COLUMNS.slice(1).map((u, i): [number, number] => [
          COLUMNS[i] + 1.4,
          u - 1.4,
        ]),
        7,
        0.12
      );

      const bay: Omit<Bay, "at"> = {
        gap: 2.6,
        isolators: [-5, -15.4],
        breakers: [-18.6],
        meters: [-20.6],
      };

      bays(
        y,
        [-32, -20, -7, 6, 18.5, 31.5].map((at) => ({ at, ...bay })),
        4.6
      );
      y.phases(-20, 2.6, (u) => y.breaker([u, -1.4], 4.6));
      y.phases(31.5, 2.6, (u) => y.breaker([u, -1.4], 4.6));

      for (const u of [-8, 18]) {
        pit(y, [u - 6.2, u + 6.2], [7, 18.6], 0.9);
        across(y, [u, 12.6], [9, 6.6], 5.6, { tall: 2 });
      }

      for (const u of [-23, -18]) y.rack([u, 26], [3, 3.8], 4);
      trench(y, [
        [-36, 21],
        [44, 21],
      ]);
      trench(y, [
        [6, 21],
        [6, -18],
      ]);
      y.fence([...RING, RING[0]]);
    },
  },
];
