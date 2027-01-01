import type { Plan } from "../../../../src/components/scene/port/wharfPlan";
import { Shore } from "../monuments/shore";
import type { Monument } from "../monuments/types";
import { groundOf, METAL } from "./civicParts";
import { edge } from "./courtenayParts";

// The car park beside the Michael Fowler Centre, on Wakefield Street. The Royal
// New Zealand Ballet's temporary building stood on it from 2018 and is still in
// the council's survey: it's taken out here. It's gone from the council's aerial
// photo of 2025, and the site's a car park again (the owner of this site, who
// lives with it, 2027).
//
// Its bays, crossing and hatching are painted by `plans/fowlerCarPark.json`.
// The crossing, the hatching past it, the mobility bays and the long row to the
// east of the middle line are off the photo of 2025. A builders' yard of cabins
// covered the rest in it, so the other rows are as they were in the photo of
// 2017: what of their paint shows between the cabins is in the same places.
//
// Guessed: the kerbs' heights, and where the pay machine is.

const SITE: Plan = [-88, -485];
const ground = groundOf("fowlerCarPark");

/** The ballet's building, as the council's survey has it. */
const BALLET: Plan[] = [
  [-82.8, -463.5],
  [-68, -499.1],
  [-87.5, -507.2],
  [-102.2, -471.6],
];

/** Round the garden on the corner, and along the trees by Jervois Quay. */
const KERBS: Plan[][] = [
  [
    [-110.9, -490.2],
    [-108.8, -488.9],
    [-105.8, -487.8],
    [-102.8, -488.5],
    [-100, -489.5],
    [-98, -491.6],
    [-96.6, -495.6],
    [-95, -499.8],
    [-92.6, -504.6],
    [-89.2, -506.8],
    [-87, -509.6],
    [-85.6, -511.6],
    [-78.9, -517.4],
    [-75.9, -520.2],
    [-65.9, -520.2],
    [-66, -513],
    [-66.4, -505],
    [-67, -498],
    [-69.4, -489.6],
    [-67.2, -488.6],
    [-67.6, -484.6],
    [-73.6, -484],
    [-74, -478],
    [-70.2, -477.2],
    [-70.9, -470.3],
    [-78.3, -469.8],
    [-78.5, -462.6],
    [-84.5, -460.8],
    [-84.5, -448.6],
  ],
];

const MACHINE: Plan = [-104.4, -488.9];

const carPark: Monument = {
  id: "fowlerCarPark",
  name: "The Michael Fowler Centre's car park",
  site: Shore.site(SITE),
  gone: [
    {
      outline: BALLET.map(([e, n]): Plan => [e - SITE[0], SITE[1] - n]),
      high: 12,
    },
  ],
  create() {
    const s = new Shore(SITE);

    for (const path of KERBS) edge(s, path, ground, { tall: 0.22 });

    const [e, n] = MACHINE;
    const h = ground(MACHINE);

    const across = (half: number): Plan[] => [
      [e - half, n],
      [e + half, n],
    ];

    s.use(METAL).bar(across(0.2), [-0.16, 0.16], [h, h], [0, 1.55]);
    s.use(0xb0b0b0).bar(across(0.14), [-0.18, 0.18], [h, h], [0.95, 1.4]);

    return s.build();
  },
};

export const fowlerCarPark: Monument[] = [carPark];
