import type { Plan } from "../../../../src/components/scene/port/wharfPlan";
import { Shore } from "../monuments/shore";
import type { Monument } from "../monuments/types";
import GROUND from "./cubaGround.json";
import { drawn, planter } from "./cubaParts";

// Garrett Street past Glover Park, paved from side to side since 2022, with
// planted beds along both edges. Where the beds are is off LINZ's aerial photo
// of 2025. How high they stand and what grows in them is a guess.

const MIDDLE: Plan = [-400, -867];

const ground = drawn(GROUND.garrettStreet);

/** Blocks to sit on, along the park's side of two of the beds. */
const SEATS: [from: Plan, to: Plan][] = [
  [
    [-405.9, -859.6],
    [-402.9, -860.8],
  ],
  [
    [-388, -867.8],
    [-386, -868.9],
  ],
];

const BEDS: Plan[][] = [
  [
    [-415.9, -856.3],
    [-412.8, -857.5],
    [-409.9, -858.3],
    [-410.1, -859.8],
    [-416.5, -857.1],
  ],
  [
    [-407, -859.9],
    [-402.6, -861.3],
    [-399.7, -862.7],
    [-400.4, -863.8],
    [-407.6, -861],
  ],
  [
    [-396.1, -864.6],
    [-392.8, -865.9],
    [-393.2, -867.4],
    [-396.5, -866.2],
  ],
  [
    [-388.8, -867.7],
    [-385.5, -869.4],
    [-385.3, -871],
    [-389.1, -869],
  ],
  [
    [-419.2, -862.2],
    [-412.8, -864.7],
    [-413.3, -865.9],
    [-420, -863.2],
  ],
  [
    [-409.7, -866],
    [-405.9, -867.5],
    [-406.7, -869.2],
    [-410.1, -867.7],
  ],
  [
    [-399.7, -871],
    [-395.4, -872.6],
    [-395.9, -873.8],
    [-400.1, -871.9],
  ],
  [
    [-391.8, -874.1],
    [-387.6, -875.8],
    [-388, -877.5],
    [-392.2, -875.6],
  ],
];

const street: Monument = {
  id: "garrettStreet",
  name: "Garrett Street",
  site: Shore.site(MIDDLE),
  create() {
    const s = new Shore(MIDDLE);

    for (const [i, ring] of BEDS.entries())
      planter(s, ring, ground, {
        tall: 0.16,
        wall: 0.14,
        tone: 0x8a8a8a,
        plants: 0.75,
        gap: 0.5,
        bushes: 0.25,
        seed: 7100 + i,
      });

    for (const [p, q] of SEATS) {
      const h = Math.max(ground(p), ground(q));
      s.use(0x9a9a9a).bar([p, q], [-0.22, 0.22], [h, h], [-0.3, 0.46]);
    }

    return s.build();
  },
};

export const garrettStreet: readonly Monument[] = [street];
