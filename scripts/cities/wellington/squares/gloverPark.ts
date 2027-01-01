import type { Plan } from "../../../../src/components/scene/port/wharfPlan";
import { Shore } from "../monuments/shore";
import type { Monument } from "../monuments/types";
import { bench, bin, drawn, kerb, planting, postLamp } from "./cubaParts";
import GROUND from "./cubaGround.json";

// Glover Park, between Ghuznee Street and Garrett Street, as it's been since
// its refresh in 2022: a path up through lawns in terraces, each with a pale
// concrete edge that steps back for a seat, to a round place with a wall about
// it. The concrete is painted.
//
// It's all traced off the council's aerial photo of 2025, and the levels are
// the drawn ground's. No photo from the ground was found that shows it. So
// what the seats are like is guessed, as are the walls' heights over the grass,
// the railing above the lane on the east side, and what's planted.

const ground = drawn(GROUND.gloverPark);

const EDGE = 0xa0a0a0;

/** Seats in the notches beside the path: along it, backs to the grass. */
const SEATS: [from: Plan, to: Plan][] = [
  [
    [-386.9, -819.2],
    [-387.7, -821.2],
  ],
  [
    [-390.4, -829.1],
    [-391.1, -830.3],
  ],
  [
    [-393.3, -834],
    [-394.1, -835.9],
  ],
  [
    [-380.9, -826.5],
    [-380.1, -824.6],
  ],
  [
    [-383, -830.8],
    [-382.1, -828.6],
  ],
  [
    [-385.1, -833.6],
    [-384.3, -831.8],
  ],
  [
    [-389.5, -853.2],
    [-388.6, -851.1],
  ],
];

const MIDDLE: Plan = [-390, -832];

const park: Monument = {
  id: "gloverPark",
  name: "Glover Park",
  site: Shore.site(MIDDLE),
  create() {
    const s = new Shore(MIDDLE);

    /** The concrete round the grass. */
    const edge = (path: Plan[], tall: number, wide = 0.36) => {
      s.use(EDGE);
      kerb(s, path, ground, { tall, wide: [-wide / 2, wide / 2], sunk: 0.4 });
    };

    edge(
      [
        [-397.3, -822.1],
        [-396.8, -818.8],
        [-392.2, -815.6],
        [-389.8, -814.8],
        [-386.5, -818.2],
        [-387.6, -819],
        [-388.5, -821.3],
        [-387, -821.8],
        [-387.5, -823.9],
      ],
      0.22
    );
    edge(
      [
        [-397.6, -822.3],
        [-387.6, -824.5],
        [-390, -828.8],
        [-391.6, -829.3],
        [-391.6, -830.7],
        [-390.6, -831],
        [-399.8, -827.2],
        [-397.6, -822.3],
      ],
      0.3
    );
    edge(
      [
        [-399.8, -827.3],
        [-390.6, -831.5],
        [-392.6, -833.8],
        [-394.4, -833.9],
        [-394.9, -836],
        [-393, -836.4],
        [-393.4, -837.2],
      ],
      0.3
    );

    // The wall about the round place, high enough to sit on.
    edge(
      [
        [-402.9, -834.9],
        [-395, -838.5],
        [-398.5, -838.7],
        [-400.5, -840.1],
        [-401.3, -842.2],
        [-400.8, -844.4],
        [-399.1, -846.6],
        [-397.2, -848.1],
        [-394.2, -850],
      ],
      0.42,
      0.45
    );
    edge(
      [
        [-402.9, -835],
        [-407.6, -845.1],
        [-411.7, -853.4],
        [-412.2, -854.8],
        [-408.8, -856],
        [-406.3, -857.1],
        [-402.2, -859.1],
        [-399.9, -860.3],
      ],
      0.35,
      0.45
    );
    edge(
      [
        [-379.2, -820.4],
        [-380.1, -822.7],
        [-366.4, -829.1],
      ],
      0.25
    );
    edge(
      [
        [-380.1, -823],
        [-379.7, -824.5],
        [-380.4, -826.9],
        [-381.8, -826.5],
        [-381.7, -828.4],
        [-382.5, -831],
        [-383.7, -830.8],
        [-384.1, -833.6],
        [-384.9, -834.2],
      ],
      0.25
    );
    edge(
      [
        [-379, -835.3],
        [-372.4, -838.4],
      ],
      0.25
    );
    edge(
      [
        [-378.6, -840.2],
        [-378.8, -842.2],
        [-380.9, -844.5],
        [-385, -845.9],
        [-387.4, -849.9],
        [-389.1, -853.9],
      ],
      0.12
    );

    // The lower lawn stands over the lane beside it.
    const lane: Plan[] = [
      [-371.2, -836.2],
      [-374, -841.4],
      [-375.6, -847.6],
      [-381.7, -862.3],
      [-383.8, -866.6],
    ];

    const top = [11.3, 11.95, 12.05, 12.15, 12.1];
    s.use(0x888888).bar(
      lane,
      [-0.15, 0.15],
      [(i) => [10.5, 10.5, 10.9, 11.1, 11.3][i], (i) => top[i]],
      [0, 0.14]
    );
    s.use(0x5a5a5a).railing(lane, (i) => top[i] + 0.1, {
      gap: 2.2,
      rails: [0.15, 0.55, 1],
      thick: 0.04,
    });

    for (const seat of SEATS)
      bench(s, seat, ground, { back: true, tone: 0x7e7e7e, wide: 0.5 });

    bin(s, [-385.6, -817.4], ground, [0.4, 0.9]);
    bin(s, [-394, -851.6], ground, [0.4, 0.9]);
    postLamp(s, [-396.7, -818.2], ground([-396.7, -818.2]), [1, -0.5]);
    postLamp(s, [-396.4, -837.4], ground([-396.4, -837.4]), [0.3, -1]);
    postLamp(s, [-387.9, -850], ground([-387.9, -850]), [-1, 0.3]);

    // What grows beside the path to Garrett Street, and under the pines.
    for (const ring of [
      [
        [-398.2, -850.6],
        [-395.2, -850.2],
        [-396, -853.4],
        [-398.4, -854.2],
      ],
      [
        [-400.8, -855.6],
        [-397.6, -855.2],
        [-397.4, -857.6],
        [-400, -860],
        [-402, -858.8],
      ],
    ] satisfies Plan[][])
      planting(s, ring, ground, { gap: 1, tall: 1.3, seed: 5, bushes: 0.9 });

    planting(
      s,
      [
        [-384.4, -834.8],
        [-379.4, -836.4],
        [-378.9, -842],
        [-381, -844],
        [-385, -845.4],
        [-387.4, -840],
      ],
      ground,
      { gap: 1.25, tall: 0.6, seed: 9, bushes: 0.25 }
    );

    return s.build();
  },
};

export const gloverPark: Monument[] = [park];
