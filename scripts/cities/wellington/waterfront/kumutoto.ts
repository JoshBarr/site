import type { Plan } from "../../../../src/components/scene/port/wharfPlan";
import { BED } from "./meridian";

// North Kumutoto's plan, for everything that's drawn off it: the models
// (../monuments/kumutoto*.ts) and the ground cut away under them
// (../terrain.ts). Isthmus and Studio Pacific laid it out, in 2018. In metres
// east and north of the waterfront's origin, traced off LINZ's aerial photo of
// 2025, and heights off its lidar.

/** The timber terraces down to the stream: their north ends, then the south. */
export const TERRACES: [north: Plan, south: Plan][] = [
  [
    [-28.4, 323.5],
    [-30, 319.7],
  ],
  [
    [-24.7, 323.8],
    [-26.9, 318.4],
  ],
  [
    [-21.1, 324],
    [-23.4, 318.2],
  ],
  [
    [-17.8, 323.9],
    [-20.4, 317.2],
  ],
  [
    [-14.7, 323.2],
    [-17.9, 315.9],
  ],
];

/**
 * Where the models stand on nothing but a bed: the ground's two metre squares
 * are lowered only where they're wholly under one, or a ditch would show. Each
 * is convex.
 */
export const CUT: { ring: Plan[]; floor: number }[] = [
  // The folded deck, its rocks and the wall by the water.
  {
    ring: [
      [-10.3, 328],
      [-12.3, 344],
      [-12.3, 350.5],
      [-10.1, 356.3],
      [-1.9, 374.5],
      [0.5, 376.5],
      [4.5, 376.5],
      [6, 328],
      [3, 325.5],
      [-8.3, 325.5],
    ],
    floor: -2,
  },
  {
    ring: [
      [-26.5, 322.3],
      [-15.7, 322.3],
      [-17.5, 317.5],
      [-22.5, 317.7],
      [-26.5, 319.7],
    ],
    floor: 1,
  },
  // The steps at the Meridian building's north end, and the bridge there.
  { ring: BED, floor: -2 },
];
