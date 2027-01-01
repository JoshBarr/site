import type { Plan } from "../../../../src/components/scene/port/wharfPlan";
import { Shore } from "../monuments/shore";
import type { Monument } from "../monuments/types";
import {
  edge,
  groundOf,
  hedge,
  planting,
  spread,
  tussocks,
} from "./courtenayParts";

// The planting in the supermarket's car park by Waitangi Park, and in the one
// between Wakefield Street and the back of Courtenay Place, whose brick path is
// painted by `plans/wakefieldPath.json`.
//
// Their outlines are off the council's aerial photo of 2025 and the heights
// of the hedges and the shrubs off its lidar. What kinds they are is a guess,
// as are the kerbs' heights. The trees, the bays and the cars are the city's
// own, so neither car park is painted: it would hide the bays. They don't
// fall quite where the real ones do, so the kerbs that end the rows are here
// only where no parked car stands on them, and the zebra is left out.

const market = groundOf("supermarket");
const KERB = 0x8a8a8a;
const SOIL = 0x3c3c3c;

/** Evergreen shrubs, darker than a planted bed of mixed things. */
const GREEN = [0x343434, 0x3e3e3e, 0x484848];

/** A bed of shrubs with a kerb round it, and how tall they are, m. */
const BEDS: [ring: Plan[], tall: number][] = [
  [
    [
      [358, -712],
      [358.3, -710],
      [359.6, -707.5],
      [361.5, -708.2],
      [365, -709.9],
      [366.3, -710.8],
      [364.9, -714],
      [361.5, -713.7],
    ],
    0.8,
  ],
  [
    [
      [366.6, -711],
      [374.8, -714.4],
      [374.2, -715.6],
      [366, -712.4],
    ],
    0.6,
  ],
  [
    [
      [375, -714.5],
      [380, -716.2],
      [379.8, -718.6],
      [378.6, -721],
      [377.6, -720.6],
      [378, -717.4],
      [374.5, -715.8],
    ],
    0.9,
  ],
  [
    [
      [384.4, -718.2],
      [392, -721.2],
      [395.6, -723.2],
      [395.3, -726.6],
      [394.2, -727],
      [393.8, -723.8],
      [384.7, -720],
    ],
    0.7,
  ],
  [
    [
      [355.8, -716],
      [357, -717.2],
      [354.2, -723],
      [352.5, -726.5],
      [350.6, -725.6],
      [352.8, -720],
    ],
    0.6,
  ],
  [
    [
      [344.5, -742.7],
      [345.2, -744],
      [344, -748],
      [341.9, -752.5],
      [340.5, -757.5],
      [337.9, -762],
      [338.5, -766],
      [337.8, -769.6],
      [334.8, -769.2],
      [336.2, -763],
      [338.6, -757],
      [341, -750],
    ],
    0.6,
  ],
  [
    [
      [332, -771.8],
      [336, -771.6],
      [338.2, -773.4],
      [336.2, -777],
      [333.4, -775.2],
    ],
    0.7,
  ],
  [
    [
      [340.5, -773],
      [345, -769.2],
      [347.3, -770.8],
      [347.2, -772.4],
      [344.6, -775.6],
    ],
    1,
  ],
];

/** Clipped hedges round bare beds along Cambridge Terrace's end. */
const HEDGES: [path: Plan[], wide: number][] = [
  [
    [
      [339.2, -776.2],
      [345.4, -780.2],
      [344.2, -782],
      [337.6, -777.6],
      [338.8, -775.9],
    ],
    0.8,
  ],
  [
    [
      [350.6, -783.5],
      [352.9, -785],
      [351.6, -786.8],
    ],
    1,
  ],
  [
    [
      [353.8, -786.1],
      [358.3, -789.1],
      [357.2, -790.6],
      [352.9, -787.5],
      [353.6, -786.2],
    ],
    0.7,
  ],
  [
    [
      [359.8, -790.4],
      [363.6, -792.7],
    ],
    0.7,
  ],
  [
    [
      [358.5, -791.7],
      [361.8, -794],
    ],
    0.7,
  ],
];

const supermarket: Monument = {
  id: "waitangiCarPark",
  name: "the beds in the car park by Waitangi Park",
  site: Shore.site([360, -748]),
  create() {
    const s = new Shore([360, -748]);

    for (const [i, [ring, tall]] of BEDS.entries()) {
      spread(s, ring, market, 0.12, SOIL);
      edge(s, ring, market, { closed: true, tall: 0.15, tone: KERB, gap: 2 });
      planting(s, ring, market, {
        gap: 1.12,
        tall,
        tones: GREEN,
        lift: 0.1,
        share: 0.9,
        leaves: 9,
        seed: 311 + i,
      });
    }

    for (const [path, wide] of HEDGES)
      hedge(s, path, market, [wide, 0.7], 0x404040);

    // The low wall between the bays and the path along the hedges.
    edge(
      s,
      [
        [345.8, -774.8],
        [352, -779.2],
        [357, -783.2],
        [364, -788.8],
      ],
      market,
      { wide: 0.5, tall: 0.2, tone: KERB, gap: 2 }
    );

    for (const [from, to] of [
      [
        [366.8, -724.6],
        [375.6, -728.5],
      ],
      [
        [380.6, -732],
        [388.6, -735.2],
      ],
    ] satisfies [Plan, Plan][])
      edge(s, [from, to], market, { wide: 0.9, tall: 0.13, tone: KERB });

    return s.build();
  },
};

const wakefield = groundOf("bankWakefield");

const BANK: Plan[] = [
  [65.2, -665.4],
  [67, -666],
  [73, -669],
  [80, -674.2],
  [85.4, -679],
  [84.6, -680.2],
  [80.8, -677.2],
  [73.8, -673],
  [66, -669.6],
];

const CORNER: Plan[] = [
  [87.7, -681],
  [89.4, -681.2],
  [93, -685],
  [92.6, -686],
  [89.6, -684.4],
];

/** The narrow beds on the car park's side of the path. */
const STRIPS: Plan[][] = [
  [
    [111.6, -700.6],
    [112.7, -701.1],
    [108.9, -710.3],
    [107.9, -709.9],
  ],
  [
    [102.5, -718.6],
    [103.6, -719.1],
    [99.4, -729.9],
    [98.6, -729.5],
  ],
];

const beds: Monument = {
  id: "wakefieldCarPark",
  name: "the beds off Wakefield Street",
  site: Shore.site([92, -702]),
  create() {
    const s = new Shore([92, -702]);

    for (const [i, ring] of [BANK, CORNER].entries()) {
      spread(s, ring, wakefield, 0.1, SOIL);
      planting(s, ring, wakefield, {
        gap: 1.1,
        tall: 1.1,
        tones: GREEN,
        leaves: 11,
        seed: 331 + i,
      });
    }

    for (const [i, ring] of STRIPS.entries()) {
      spread(s, ring, wakefield, 0.12, SOIL);
      edge(s, ring, wakefield, { closed: true, tone: KERB, gap: 2 });
      tussocks(s, ring, wakefield, {
        gap: 0.8,
        tall: 0.7,
        lift: 0.1,
        seed: 341 + i,
      });
    }

    for (const path of [
      [
        [72, -667.7],
        [76, -670.9],
        [79, -672.3],
      ],
      [
        [88.5, -680],
        [93, -684.2],
      ],
    ] satisfies Plan[][])
      edge(s, path, wakefield, { wide: 0.3, tall: 0.45, tone: 0x9a9a9a });

    return s.build();
  },
};

export const waitangiCarPark: Monument[] = [supermarket, beds];
