import type { Plan } from "../../../../src/components/scene/port/wharfPlan";
import { beside, between, chance, Shore } from "../monuments/shore";
import type { Monument } from "../monuments/types";
import {
  bench,
  bin,
  drawn,
  type Ground,
  kerb,
  laid,
  planting,
  postLamp,
  tuft,
} from "./cubaParts";
import GROUND from "./cubaGround.json";

// Volunteers' Corner, where Victoria Street meets Dixon Street: a small park made
// round a big old elm in 2015, with the plaza beside it that runs on south along
// Victoria Street. Then the little timber terrace across the street.
//
// The paving, in three greys of terrazzo, and the seat by Dixon Street were
// traced off the council's aerial photo of 2025. The seat walls with timber let
// into them, the gravel, the two benches and the railing on the Victoria Street
// side are from Studio Pacific's photos. The elm hides most of it from above, so
// where those stand under it is placed by the photos and the lidar's levels, to
// a metre or so. The terrace across the street is from the aerial alone: how
// high its deck and benches are is guessed.

const ground = drawn(GROUND.volunteersCorner);

const CONCRETE = 0x6e6e6e;
const TIMBER = 0xa2a2a2;
const STEEL = 0x3e3e3e;
const MIDDLE: Plan = [-384, -630];

/** The gravel's level under the elm: it's flat, and the street falls away. */
const TERRACE = 9.02;

const level: Ground = (p) => Math.max(ground(p), TERRACE);

/** The gravel under the tree. */
const GRAVEL: Plan[] = [
  [-386.6, -618.9],
  [-379.5, -619.7],
  [-377.2, -621.6],
  [-382, -630],
  [-385.3, -634.3],
  [-388.5, -632.4],
  [-389.6, -628.2],
  [-388.3, -623.4],
];

/** The bed round its trunk. */
const TRUNK: Plan[] = [
  [-383.6, -622.6],
  [-378.4, -622.2],
  [-381.8, -629.2],
  [-384.6, -632.2],
  [-385.9, -628.6],
];

/** The two benches, with their backs to it. */
const BENCHES: [Plan, Plan][] = [
  [
    [-385.2, -626],
    [-384.5, -624],
  ],
  [
    [-386.1, -629.4],
    [-385.7, -627.3],
  ],
];

/** The seat by Dixon Street, with the grass behind it on its right. */
const LONG_SEAT: Plan[] = [
  [-386.9, -614.75],
  [-380, -615.3],
  [-376.2, -616.05],
  [-374.5, -617.9],
  [-374.2, -619.6],
];

/** The bed between the walls and the paving. */
const BED: Plan[] = [
  [-387.2, -616.2],
  [-387.5, -618.8],
  [-390.2, -623.4],
  [-390.9, -628],
  [-389.9, -632.4],
  [-391.1, -632.2],
  [-392, -627.4],
  [-389.5, -620.4],
  [-388, -616.4],
];

/** The edge over Victoria Street, which has the street on its left. */
const SIDE: Plan[] = [
  [-374.4, -619.9],
  [-376.9, -624.2],
  [-380.3, -629.6],
  [-384.3, -635],
];

const LAMPS: [at: Plan, way: Plan][] = [
  [
    [-391.9, -647.8],
    [0.8, -0.6],
  ],
  [
    [-386, -612.3],
    [-0.4, -0.9],
  ],
  [
    [-401.2, -659.4],
    [0.8, -0.6],
  ],
];

/** A seat wall: concrete, with slats across it for part of its length. */
function seatWall(
  s: Shore,
  path: Plan[],
  top: number,
  slats: [from: number, to: number][],
  wide = 0.55
) {
  const foot = (i: number) => Math.min(ground(path[i]), top) - 0.2;
  s.use(CONCRETE).bar(path, [0, wide], [foot, () => top]);
  s.use(TIMBER);
  let start = 0;

  for (let i = 1; i < path.length; i++) {
    const [p, q] = [path[i - 1], path[i]];
    const long = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const [x, y] = [(q[0] - p[0]) / long, (q[1] - p[1]) / long];

    const spot = (along: number, right: number): Plan => [
      p[0] + x * along + y * right,
      p[1] + y * along - x * right,
    ];

    for (const [from, to] of slats)
      for (
        let d = Math.max(from - start, 0.1);
        d < Math.min(to - start, long - 0.05);
        d += 0.16
      ) {
        s.beam(
          s.at(spot(d, -0.03), top, 0.035),
          s.at(spot(d, wide + 0.03), top, 0.035),
          0.12,
          0.07
        );
        // They turn down over the edge.
        s.beam(
          s.at(spot(d, -0.02), top, 0.03),
          s.at(spot(d, -0.02), top, -0.14),
          0.05,
          0.12
        );
      }

    start += long;
  }
}

const corner: Monument = {
  id: "volunteersCorner",
  name: "Volunteers' Corner",
  site: Shore.site(MIDDLE),
  create() {
    const s = new Shore(MIDDLE);
    const any = chance(13);

    s.use(0x767676);
    laid(s, GRAVEL, level, { up: 0.11, foot: -0.6 });
    s.use(0x404040);
    laid(s, TRUNK, level, { up: 0.14 });
    planting(s, TRUNK, level, {
      gap: 0.75,
      tall: 0.35,
      up: 0.14,
      seed: 17,
      bushes: 0.5,
    });

    for (const seat of BENCHES)
      bench(s, seat, () => TERRACE, {
        back: true,
        tone: 0x6c6c6c,
        feet: CONCRETE,
        up: 0.11,
        wide: 0.55,
      });

    // The two walls overlap at the way in.
    seatWall(
      s,
      [
        [-386, -635.2],
        [-389.5, -632.6],
        [-390.6, -627.9],
        [-389.9, -623.2],
      ],
      TERRACE + 0.38,
      [
        [3.6, 6.4],
        [8.6, 11.2],
      ]
    );
    seatWall(
      s,
      [
        [-389, -624],
        [-387.9, -621],
        [-387.2, -618.4],
      ],
      TERRACE + 0.38,
      [[0.6, 3.4]]
    );
    seatWall(
      s,
      LONG_SEAT,
      8.86,
      [
        [0.7, 3.5],
        [4.6, 6.8],
      ],
      0.5
    );

    planting(s, BED, ground, { gap: 0.72, tall: 0.5, seed: 21, bushes: 0.3 });
    planting(
      s,
      [
        [-376.6, -617],
        [-375, -618.6],
        [-375.4, -620.4],
        [-378.2, -620],
        [-378.4, -617.4],
      ],
      ground,
      { gap: 0.72, tall: 0.55, up: 0.06, seed: 22, bushes: 0.4 }
    );

    // The way along the Victoria Street side: a deck on a steel edge, railed.
    for (let i = 1; i < SIDE.length; i++) {
      const [p, q] = [SIDE[i - 1], SIDE[i]];
      const [a, c] = beside([p, q], 1.5);
      s.use(0x707070).deck(
        [p, q, c, a],
        (r) => Math.max(TERRACE, ground(r) + 0.08),
        { up: 0.1 }
      );

      // Tussock on the bank down to the street.
      const count = Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.6);

      for (let k = 0; k < count; k++)
        for (const off of [-0.5, -1]) {
          const [u, v] = beside([p, q], off - any() * 0.25);
          const spot = between(u, v, (k + any() * 0.7) / count);
          tuft(s, spot, ground(spot), { tall: 0.35 + any() * 0.25 }, any);
        }
    }

    s.use(STEEL).bar(
      SIDE,
      [-0.08, 0.02],
      [() => TERRACE - 0.1, () => TERRACE],
      [-0.2, 0.14]
    );
    s.use(STEEL).railing(SIDE, TERRACE + 0.08, {
      gap: 1.5,
      rails: [0.25, 0.48, 0.71, 1],
      tall: 1,
      thick: 0.045,
    });

    for (const [p, way] of LAMPS) postLamp(s, p, ground(p), way, 6.5);
    bin(s, [-390.6, -646.7], ground, [0.8, -0.6]);

    return s.build();
  },
};

const ACROSS: Plan = [-368.5, -650];

const DECK: Plan[] = [
  [-368.3, -646.1],
  [-365.6, -643.6],
  [-362.6, -647.1],
  [-365.9, -654.4],
  [-371.5, -651.4],
  [-369.6, -648.4],
];

const LONG_BENCHES: [Plan, Plan][] = [
  [
    [-367.4, -647.5],
    [-364.9, -648.9],
  ],
  [
    [-368.5, -649.5],
    [-365.9, -650.9],
  ],
];

const SHRUBS: Plan[] = [
  [-371.9, -652.1],
  [-369.6, -653.2],
  [-370.9, -656.3],
  [-374.1, -657.9],
  [-375.8, -656.6],
];

const terrace: Monument = {
  id: "volunteersTerrace",
  name: "Terrace on Victoria Street",
  site: Shore.site(ACROSS),
  create() {
    const s = new Shore(ACROSS);
    const h = Math.max(...DECK.map(ground));
    s.use(0x8e8e8e);
    s.deck(DECK, h, { foot: h - 0.5, up: 0.14, side: 0x6a6a6a });

    // The boards' joints.
    s.use(0x6e6e6e);

    for (const t of [0.12, 0.24, 0.36, 0.48, 0.6, 0.72, 0.84]) {
      const a = between([-365.9, -644.4], [-371, -651.3], t);
      const c = between([-363, -647.2], [-366.1, -653.8], t);
      s.beam(s.at(a, h, 0.143), s.at(c, h, 0.143), 0.03, 0.012);
    }

    for (const seat of LONG_BENCHES) {
      s.use(0xa0a0a0).bar(seat, [-0.26, 0.26], [h, h], [0.14, 0.58]);
      s.use(0x8a8a8a).bar(seat, [-0.28, 0.28], [h, h], [0.5, 0.6]);
    }

    s.use(CONCRETE);
    kerb(s, [...SHRUBS, SHRUBS[0]], ground, { tall: 0.35 });
    planting(s, SHRUBS, ground, {
      gap: 0.75,
      tall: 0.95,
      up: 0.1,
      seed: 4,
      bushes: 0.6,
    });
    bench(
      s,
      [
        [-370.5, -656.4],
        [-369.2, -653.6],
      ],
      ground,
      { tone: 0xa0a0a0 }
    );
    planting(
      s,
      [
        [-365.4, -643.3],
        [-362.9, -641],
        [-358.6, -636.7],
        [-359.9, -641],
        [-361.9, -645.4],
      ],
      ground,
      { gap: 0.9, tall: 1.2, seed: 7, bushes: 0.75 }
    );

    return s.build();
  },
};

export const volunteersCorner: Monument[] = [corner, terrace];
