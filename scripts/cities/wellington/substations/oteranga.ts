import type { Platform } from "./types";

// Ōteranga Bay, where the cables go under the strait. The wires end on a gantry
// that stands over the station's roof, from the ground on either side: how high
// is off the 1 m lidar, and how it's made is guessed from its shadow.

export const oteranga: Platform[] = [
  {
    id: "gantry",
    at: [-12517, -632],
    turn: -9,
    level: 7,
    ends: [
      [8.9, -2.8, 25.2],
      [-7.7, -2.6, 25.2],
    ],
    build(y) {
      const high = 25.6;

      for (const u of [-16, 15]) {
        y.pad([
          [u - 2, -6.6],
          [u + 2, 1.4],
        ]);

        for (const v of [-6, 0.8])
          y.lattice([u, v], 0, [u * 0.93, -2.6], high, 1.6, 1, 1.8);
      }

      for (const v of [-3.5, -1.7])
        y.lattice([-14.9, v], high - 0.8, [14, v], high - 0.8, 1.5);

      for (const u of [-7.7, 8.9]) {
        for (const i of [-1.4, 1.4])
          y.insulator([u + i, -2.6], high - 6.4, high - 1.6, 0.24);

        // Down through the roof to the cables.
        y.bar([u - 1.4, -2.6], high - 6.3, [u + 1.4, -2.6], high - 6.3, 0.14);
        y.bar([u, -2.6], high - 6.3, [u, -2.6], 11.4, 0.1);
        y.round([u, -2.6], 0.7, [11, 13.4], 0xb4b4b4, 10);
      }
    },
  },
];
