import type { Plan } from "../../../../src/components/scene/port/wharfPlan";
import { chance, Shore } from "../monuments/shore";
import type { Monument } from "../monuments/types";
import {
  bench,
  box,
  groundOf,
  raisedBed,
  rectangle,
  runs,
  tuft,
} from "./courtenayParts";

// Two places too small for a file each: the planted bed between the seats on
// the footpath by Taranaki Street's lights, and the planter and the seats
// among the trees at the corner of Waitangi Park.
//
// Both are off the council's aerial photo of 2025, and the planter's height
// off its lidar. The bed's wall is a guess of a seat's height, as what's
// planted is. The footpath's own benches and bins are the street layer's.

const footpath = groundOf("manners");

const BED: Plan[] = [
  [110.3, -858.8],
  [111.5, -859.2],
  [113.5, -860.2],
  [116, -861.3],
  [115.6, -861.8],
  [113.6, -861.8],
  [112.3, -861.3],
  [111, -860],
];

const raised: Monument = {
  id: "courtenayFootpathBed",
  name: "the planted bed on the footpath at Courtenay Place's west end",
  site: Shore.site([113, -860.5]),
  create() {
    const s = new Shore([113, -860.5]);
    const any = chance(113);

    raisedBed(s, BED, footpath, {
      wide: 0.18,
      high: 0.4,
      tone: 0x5a5a5a,
      gap: 0.6,
      tall: 0.35,
      tones: [0x3a3a3a, 0x444444, 0x4e4e4e],
      leaves: 9,
      seed: 114,
    });

    for (const p of [
      [111.8, -859.9],
      [113.4, -860.9],
      [114.6, -861.4],
    ] satisfies Plan[]) {
      s.use(0x5a5a5a);
      tuft(s, s.at(p, footpath(p), 0.35), [0.8, 0.45], 12, any);
    }

    return s.build();
  },
};

const plaza = groundOf("parkCorner");

/** Along the planter, and across it. */
const WAY: Plan = [0.88, -0.47];

const planter: Monument = {
  id: "waitangiParkPlanter",
  name: "the planter and the seats at the corner of Waitangi Park",
  site: Shore.site([343.5, -649]),
  create() {
    const s = new Shore([343.5, -649]);

    raisedBed(s, rectangle([342, -647], WAY, [2, 1.5]), plaza, {
      wide: 0.15,
      high: 0.7,
      tone: 0x6a6a6a,
      gap: 0.6,
      tall: 0.6,
      tones: [0x3c3c3c, 0x484848, 0x545454],
      leaves: 9,
      seed: 342,
    });

    // The block beside it, as high as the lidar has it.
    box(
      s,
      rectangle([343.6, -646.6], WAY, [0.9, 1.3]),
      plaza,
      [-0.1, 0.8],
      0x4c4c4c
    );

    for (const [from, to] of runs(
      [
        [345.5, -647.7],
        [345, -649.2],
      ],
      [
        [345, -649.9],
        [346.5, -650.8],
      ],
      [
        [343.4, -653.1],
        [345, -653.9],
      ]
    ))
      bench(s, from, to, plaza, { back: false, tone: 0x8a8a8a });

    return s.build();
  },
};

export const smallBeds: Monument[] = [raised, planter];
