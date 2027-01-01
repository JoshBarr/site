import type { Plan } from "../../../../../src/components/scene/port/wharfPlan";
import { Shore } from "../../monuments/shore";
import type { Monument } from "../../monuments/types";

// Three of the four concrete gun emplacements of the 1940s on the hill above
// Point Halswell, south of the Massey Memorial. The fourth, and the command
// post between them, are in the council's buildings already.
//
// Their outlines are traced off the council's aerial photo of 2025, and how
// high their roofs are is the lidar surface: about 1.6 m over the floor the gun
// stood on. Each is a broken ring of low rooms round that floor, with bigger
// ones built on outside it. Where the doorways are is from the notches in the
// roofs' inner edges; how tall they are is a guess.

const ROOF = 0x737373;
const WALLS = 0x666666;
const DOORWAY = 0x262626;

const MIDDLE: Plan = [3996, -340];

interface Emplacement {
  /** What its roof is over, in pieces that needn't meet. */
  roofs: Plan[][];
  top: number;
  /** The ground at its lowest round the outside. */
  foot: number;
  floor: number;
  /** The middle of each doorway, and out of it into the middle. */
  doors: [at: Plan, way: Plan][];
}

const EMPLACEMENTS: Emplacement[] = [
  {
    roofs: [
      [
        [3993.3, -315.5],
        [3993.8, -310.5],
        [3994.8, -309.8],
        [3998.1, -307.3],
        [4003.6, -307.8],
        [4006.8, -312.2],
        [4006.2, -317],
        [4001.7, -320.5],
        [3996.7, -319.9],
        [3995.8, -318.8],
        [3997, -317.7],
        [4000.4, -318.1],
        [4003.6, -316.4],
        [4004.2, -313],
        [4002.5, -310],
        [3999.2, -309.7],
        [3996.5, -311.4],
        [3995.6, -315.5],
        [3994, -316.4],
      ],
      [
        [3992.3, -306.4],
        [3995.1, -303.4],
        [3997.8, -307.4],
        [3994.8, -309.8],
      ],
      [
        [3988.9, -310.3],
        [3993.9, -310.4],
        [3993.3, -314.8],
        [3988.5, -314.1],
      ],
      [
        [4001.7, -320.5],
        [4005.3, -318.2],
        [4005.7, -319.3],
        [4002.8, -321.9],
      ],
    ],
    top: 93.8,
    foot: 88.8,
    floor: 92.2,
    doors: [
      [
        [3997, -311.1],
        [0.53, -0.85],
      ],
      [
        [4004, -312.6],
        [-0.87, -0.5],
      ],
      [
        [4003.2, -316.6],
        [-0.47, 0.88],
      ],
    ],
  },
  {
    roofs: [
      [
        [3997.1, -343.3],
        [3998.6, -342.3],
        [3997.8, -337.5],
        [4002, -336.9],
        [4002.6, -341.4],
        [4004.1, -342.5],
        [4005.5, -341.1],
        [4008.5, -343.1],
        [4007.5, -344.3],
        [4007.9, -350.4],
        [4003.7, -354.6],
        [4004, -359.2],
        [4000.5, -358.5],
        [3999.9, -355.2],
        [3995, -352.2],
        [3994.5, -346.6],
        [3995.1, -345.7],
        [3996.9, -346.6],
        [3997.2, -350.5],
        [3999.6, -352.6],
        [4003, -352.4],
        [4005.5, -349.7],
        [4005.3, -346.3],
        [4002.6, -343.9],
        [3999.1, -344.8],
      ],
    ],
    top: 94.05,
    foot: 88.6,
    floor: 92.4,
    doors: [
      [
        [4002.2, -344],
        [-0.25, -0.97],
      ],
      [
        [4005.3, -346.9],
        [-1, 0.06],
      ],
      [
        [4003.5, -351.9],
        [-0.73, 0.68],
      ],
      [
        [3997.2, -350],
        [1, 0.08],
      ],
    ],
  },
  {
    roofs: [
      [
        [3982.5, -359.5],
        [3983.4, -359.3],
        [3984, -359.9],
        [3986.9, -356.1],
        [3989.1, -358.5],
        [3988.9, -360],
        [3987.3, -361.9],
        [3987.6, -367.5],
        [3985.5, -371.2],
        [3984, -372.2],
        [3984.3, -377.2],
        [3980.5, -377.4],
        [3980.1, -372.5],
        [3975.9, -369.1],
        [3975.3, -363.8],
        [3979.5, -359.3],
        [3981.6, -359.5],
        [3980.6, -362.5],
        [3980, -361.9],
        [3977.7, -364.2],
        [3977.5, -367.9],
        [3980.1, -370.1],
        [3983.7, -370.1],
        [3986, -367.8],
        [3985.8, -364.5],
        [3982.7, -361.8],
      ],
    ],
    top: 94,
    foot: 90.2,
    floor: 92.5,
    doors: [
      [
        [3985.9, -365],
        [-1, 0.06],
      ],
      [
        [3985.6, -368.2],
        [-0.7, 0.71],
      ],
      [
        [3977.9, -364],
        [0.7, -0.7],
      ],
    ],
  },
];

const emplacements: Monument = {
  id: "maupuiaGunEmplacements",
  name: "Gun emplacements above Point Halswell",
  site: Shore.site(MIDDLE),
  create() {
    const s = new Shore(MIDDLE);

    for (const { roofs, top, foot, floor, doors } of EMPLACEMENTS) {
      for (const ring of roofs) s.deck(ring, top, { foot, side: WALLS }, ROOF);

      // The dark of each doorway, a little proud of its wall.
      s.use(DOORWAY);

      for (const [[e, n], [x, y]] of doors) {
        const [a, b] = [-0.45, 0.45].map((k): Plan => [e - y * k, n + x * k]);

        s.bar([a, b], [-0.06, 0.06], [floor, top - 0.22]);
      }
    }

    return s.build();
  },
};

export const maupuiaModels: Monument[] = [emplacements];
