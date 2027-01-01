import type { Plan } from "../../../../src/components/scene/port/wharfPlan";
import { between, chance, Shore } from "../monuments/shore";
import type { Monument } from "../monuments/types";
import {
  bench,
  bush,
  drawn,
  type Ground,
  kerb,
  laid,
  planting,
} from "./cubaParts";
import GROUND from "./cubaGround.json";

// The garden beside St Peter's church, sunk about 0.6 m below Ghuznee Street:
// two lawns with pale paving round them, and beds in terraces of blockwork up to
// the church, with clipped hedges and seats along their feet.
//
// Traced off the council's aerial photo of 2025, with its lidar for the levels.
// The walls, hedges, seats and paving are from "St Peters Courtyard" on
// Wikimedia Commons. Guessed: how the paving gets up to the church's yard, and
// what's planted further back than that photo shows.

const ground = drawn(GROUND.stPetersGarden);

const BLOCK = 0x8a8a8a;
const MIDDLE: Plan = [-495, -732];

/** The edges of the terraces, going south with the beds on the right. */
const NORTH: Plan[] = [
  [-500.6, -718.4],
  [-494.9, -719.9],
  [-492.9, -721.5],
  [-491.3, -724.3],
  [-494.3, -731],
  [-497.4, -729.7],
];

const SOUTH: Plan[] = [
  [-498.4, -733.1],
  [-495.1, -734.3],
  [-498.5, -742.5],
  [-491, -745.7],
];

/** Seats along the walls. */
const SEATS: [Plan, Plan][] = [
  [
    [-491.3, -725.6],
    [-492.3, -727.9],
  ],
  [
    [-496.9, -741.5],
    [-495.1, -742.25],
  ],
  [
    [-494.3, -742.6],
    [-492.5, -743.35],
  ],
  [
    [-496.9, -732.9],
    [-495.2, -732.2],
  ],
];

const garden: Monument = {
  id: "stPetersGarden",
  name: "St Peter's garden",
  site: Shore.site(MIDDLE),
  create() {
    const s = new Shore(MIDDLE);
    const any = chance(23);

    /** A wall with a flat cap, its top at one level. The bed's on its right. */
    const wall = (path: Plan[], top: number, foot?: number) => {
      const low = (i: number) => foot ?? Math.min(ground(path[i]), top) - 0.15;
      s.use(BLOCK).bar(path, [0, 0.19], [low, () => top]);
      s.use(0x9a9a9a).bar(
        path,
        [-0.015, 0.21],
        [() => top, () => top],
        [0, 0.05]
      );
    };

    /** A hedge clipped square, rough on its faces. */
    const hedge = (
      from: Plan,
      to: Plan,
      h: number,
      tall: number,
      wide = 0.6
    ) => {
      const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
      const [x, y] = [(to[0] - from[0]) / long, (to[1] - from[1]) / long];
      const half = wide / 2;
      s.use(0x404040).bar([from, to], [-half, half], [h, h], [0, tall - 0.06]);

      for (let i = 0; i < long * 95; i++) {
        const t = any() * long;
        // Around from one foot, over the top and down to the other.
        const round = any() * (2 * tall + wide);
        const side = round < tall ? -1 : round > tall + wide ? 1 : 0;
        const across = side ? side * half : round - tall - half;

        const up =
          side < 0 ? round : side ? 2 * tall + wide - round : tall - 0.06;

        const size = 0.06 + any() * 0.06;
        const turn = any() * 6.28;

        const at = (along: number, over: number, out: number) =>
          s.at(
            [
              from[0] + x * (t + along) + y * (across + side * out),
              from[1] + y * (t + along) - x * (across + side * out),
            ],
            h,
            up + over + (side ? 0 : out)
          );

        s.use([0x464646, 0x525252, 0x606060][Math.floor(any() * 3)]);
        s.b.triangle(
          at(0, side ? 0 : -1, -1),
          at(Math.cos(turn) * size, side ? Math.sin(turn) * size : 0, 0.015),
          at(-Math.sin(turn) * size, side ? Math.cos(turn) * size : 0, 0.05),
          at(-Math.cos(turn) * size, side ? -Math.sin(turn) * size : 0, 0.09)
        );
      }
    };

    /** Soil up to a level, or the ground where that's higher. */
    const soil = (ring: Plan[], h: number): Ground => {
      const level: Ground = (p) => Math.max(ground(p), h);
      s.use(0x3a3a3a);
      laid(s, ring, level, { up: 0.07 });

      return level;
    };

    // The north bed: a low wall, a hedge behind it, and a second wall behind
    // that with the tree and the flaxes.
    wall(NORTH, 13.3);
    soil([...NORTH, [-499.3, -726.4], [-500.8, -724]], 13.22);

    const back: Plan[] = [
      [-499.9, -719.6],
      [-495.3, -720.9],
      [-493.9, -722.2],
      [-492.6, -724.6],
      [-494.9, -729.6],
      [-497.2, -728.7],
    ];

    wall(back, 13.68, 13.1);
    const upper = soil([...back, [-499, -726.2], [-500.2, -724]], 13.62);
    planting(s, [...back, [-498.8, -726.4], [-499.8, -724]], upper, {
      gap: 0.95,
      tall: 0.75,
      up: 0.05,
      seed: 4,
      bushes: 0.25,
    });
    hedge([-492, -724.3], [-493.6, -727.9], 13.28, 0.55);
    hedge([-493.9, -728.6], [-494.6, -730.1], 13.28, 0.5);

    // The south bed, the same, as far as the street.
    wall(SOUTH.slice(0, 3), 13.28);
    wall(SOUTH.slice(2), 13.3);
    soil([...SOUTH.slice(0, 3), [-502.6, -741.3], [-500.9, -737]], 13.2);

    const second: Plan[] = [
      [-498.9, -734.3],
      [-497, -735.1],
      [-500, -742],
    ];

    wall(second, 13.66, 13.1);
    const flax = soil([...second, [-502.5, -741.1], [-500.9, -737.1]], 13.58);
    planting(s, [...second, [-502.3, -741], [-500.8, -737.3]], flax, {
      gap: 0.7,
      tall: 0.95,
      up: 0.05,
      seed: 6,
      bushes: 0.15,
    });
    hedge([-496, -734.9], [-497, -737.3], 13.26, 0.55);
    hedge([-497.3, -738.2], [-498.9, -742], 13.26, 0.55);

    soil([SOUTH[2], SOUTH[3], [-491.4, -746.3], [-499.2, -743.1]], 13.24);
    hedge([-497.7, -743.3], [-495.2, -744.35], 13.28, 0.55, 0.55);
    hedge([-494.8, -744.5], [-491.7, -745.8], 13.28, 0.55, 0.55);

    // On steel legs.
    for (const seat of SEATS)
      bench(s, seat, ground, { wide: 0.45, tone: 0x8a8a8a, feet: 0x8c8c8c });

    // The edge of the church's yard, and its bed by the street.
    kerb(
      s,
      [
        [-498.5, -733.2],
        [-500.8, -737],
        [-502.7, -741.4],
      ],
      ground,
      { tall: 0.3 }
    );

    const yard: Plan[] = [
      [-510.4, -737.6],
      [-505, -739.7],
      [-505.5, -741],
      [-510.4, -738.9],
    ];

    kerb(s, [...yard, yard[0]], ground, { tall: 0.25 });
    planting(s, yard, ground, {
      gap: 0.7,
      tall: 0.6,
      up: 0.1,
      seed: 9,
      bushes: 0.7,
    });

    // Shrubs in the corner by the church.
    for (let i = 0; i < 5; i++) {
      const p = between([-499.9, -716.2], [-502.3, -716.9], i / 4);
      bush(s, p, ground(p), { wide: 0.9, tall: 1.3 + any() * 0.5 }, any);
    }

    return s.build();
  },
};

export const stPetersGarden: Monument[] = [garden];
