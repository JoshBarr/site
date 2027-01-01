import type { Plan } from "../../../../../src/components/scene/port/wharfPlan";
import { between, Shore, spaced } from "../../monuments/shore";
import type { Monument } from "../../monuments/types";

// The lookout on top of Mount Kaukau: a timber platform up a flight of steps,
// with a rail round it and a plinth in the middle that says what's in view. Its
// outline and its steps are off the council's aerial photo of 2025, and how
// high it and the plinth are is the lidar surface.
//
// Guessed: how thick its timbers are, and how many steps there are.

const BOARDS = 0x8a8a8a;
const TIMBER = 0x6c6c6c;
const PLINTH = 0x5a5a5a;

const LOOKOUT: Plan = [158.7, 5721.2];
const GROUND = 432.2;

/** How far up its boards are, m. */
const FLOOR = 1.4;
const RAIL = 1.05;
const STEPS = 7;

const [WEST, EAST, SOUTH, NORTH] = [156.7, 160.8, 5719.1, 5723.4];

/** The steps go up north beside it, and in at its corner. */
const OUT = 162;
const [BOTTOM, TOP] = [5719.9, 5722.2];

const lookout: Monument = {
  id: "kaukauLookout",
  name: "the lookout on Mount Kaukau",
  site: Shore.site(LOOKOUT),
  create() {
    const s = new Shore(LOOKOUT);

    const floor: Plan[] = [
      [WEST, SOUTH],
      [EAST, SOUTH],
      [EAST, TOP],
      [OUT, TOP],
      [OUT, NORTH],
      [WEST, NORTH],
    ];

    const fall = (n: number) =>
      FLOOR * Math.min(1, Math.max(0, (n - BOTTOM) / (TOP - BOTTOM)));

    s.use(BOARDS);
    s.b.loft(
      [FLOOR - 0.1, FLOOR].map((up) => floor.map((p) => s.at(p, GROUND, up)))
    );

    for (let i = 0; i < STEPS; i++) {
      const n = between([0, BOTTOM], [0, TOP], i / STEPS)[1];
      const up = (FLOOR / (STEPS + 1)) * (i + 1);
      const deep = (TOP - BOTTOM) / STEPS + 0.03;

      const tread: Plan[] = [
        [EAST + 0.06, n],
        [OUT - 0.06, n],
        [OUT - 0.06, n + deep],
        [EAST + 0.06, n + deep],
      ];

      s.b.loft(
        [up - 0.05, up].map((h) => tread.map((p) => s.at(p, GROUND, h)))
      );
    }

    // All round but where the steps come in, and then down both their sides.
    const rails: Plan[][] = [
      [
        [EAST, TOP],
        [EAST, SOUTH],
        [WEST, SOUTH],
        [WEST, NORTH],
        [OUT, NORTH],
        [OUT, TOP],
      ],
      [
        [EAST, TOP],
        [EAST, BOTTOM],
      ],
      [
        [OUT, TOP],
        [OUT, BOTTOM],
      ],
    ];

    s.use(TIMBER);

    rails.forEach((path, which) => {
      const floorAt = which ? ([, n]: Plan) => fall(n) : () => FLOOR;
      const ups = which ? [-0.12, RAIL] : [0.15, 0.45, 0.75, RAIL];

      for (const p of spaced(path, which ? 1.15 : 1.4))
        s.beam(s.at(p, GROUND, -0.3), s.at(p, GROUND, floorAt(p) + RAIL), 0.1);

      path.slice(1).forEach((to, i) => {
        const from = path[i];

        for (const up of ups)
          s.beam(
            s.at(from, GROUND, floorAt(from) + up),
            s.at(to, GROUND, floorAt(to) + up),
            up === RAIL ? 0.12 : 0.05,
            up === RAIL ? 0.05 : 0.1
          );
      });
    });

    const plinth = (half: number): Plan[] => [
      [LOOKOUT[0] - half, LOOKOUT[1] - half],
      [LOOKOUT[0] + half, LOOKOUT[1] - half],
      [LOOKOUT[0] + half, LOOKOUT[1] + half],
      [LOOKOUT[0] - half, LOOKOUT[1] + half],
    ];

    s.use(PLINTH);
    s.b.loft(
      [FLOOR, FLOOR + 0.8].map((up) =>
        plinth(0.3).map((p) => s.at(p, GROUND, up))
      )
    );
    s.use(BOARDS);
    s.b.loft(
      [FLOOR + 0.8, FLOOR + 0.9].map((up) =>
        plinth(0.42).map((p) => s.at(p, GROUND, up))
      )
    );

    return s.build();
  },
};

export const broadmeadowsModels: Monument[] = [lookout];
