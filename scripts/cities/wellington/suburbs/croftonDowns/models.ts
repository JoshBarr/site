import type { Plan } from "../../../../../src/components/scene/port/wharfPlan";
import { beside, Shore, spaced } from "../../monuments/shore";
import type { Monument } from "../../monuments/types";

// The roofed walkway down the middle of the car park at Crofton Downs' shops.
// Its line and width are traced off the council's aerial photo of 2025 and its
// height is the lidar surface. Its posts are under the roof in both, so they're
// guesses.

const ROOF = 0xb0b0b0;
const STEEL = 0x5a5a5a;
const GROUND = 86.6;
const TOP = 89.2;
const MIDDLE: Plan = [-1063.4, 3252.6];

const WALK: Plan[] = [
  [-1065.2, 3283.8],
  [-1061.5, 3221.5],
];

const canopy: Monument = {
  id: "croftonDownsShopsCanopy",
  name: "the roofed walkway at Crofton Downs' shops",
  site: Shore.site(MIDDLE),
  create() {
    const s = new Shore(MIDDLE);
    const top = () => TOP;

    s.use(ROOF);
    s.bar(WALK, [-1, 1], [top, top], [-0.14, 0]);
    s.use(STEEL);

    for (const side of [-0.8, 0.8]) {
      const edge = beside(WALK, side);
      s.bar(edge, [-0.05, 0.05], [top, top], [-0.3, -0.14]);

      for (const p of spaced(edge, 4.8))
        s.post(p, GROUND, TOP - GROUND - 0.14, 0.1);
    }

    return s.build();
  },
};

export const croftonDownsModels: Monument[] = [canopy];
