import type { Plan } from "../../../../../src/components/scene/port/wharfPlan";
import { beside, between, Shore, TIMBER } from "../../monuments/shore";
import type { Monument } from "../../monuments/types";

// The footbridges on the park paths over Tawa's stream: two at Grasslees
// Reserve and two at Willowbank Reserve. The drawn paths stop at each bank.
//
// Where they are and how wide is off the council's aerial photo of 2025, and
// their ends are at the height of the banks. No open photo of any of them
// turned up, so their beams and rails are guesses. So is the far end of the one
// over the river at Willowbank, which trees hide.

const BEAM = 0x4c4c4c;
const DARK_RAIL = 0x565656;
const PALE_RAIL = 0xa8a8a8;

interface Bridge {
  id: string;
  name: string;
  /** From one bank to the other, and how high they are. */
  ends: [from: Plan, to: Plan];
  heights: [from: number, to: number];
  wide: number;
  rail: number;
}

const bridge = ({ id, name, ends, heights, wide, rail }: Bridge): Monument => {
  const middle = between(...ends, 0.5);

  return {
    id,
    name,
    site: Shore.site(middle),
    create() {
      const s = new Shore(middle);
      const half = wide / 2;
      const level = (i: number) => heights[i];

      s.use(TIMBER).bar(ends, [-half, half], [level, level], [-0.06, 0.05]);
      s.use(BEAM);

      for (const across of [-half + 0.25, half - 0.25])
        s.bar(
          ends,
          [across - 0.1, across + 0.1],
          [level, level],
          [-0.42, -0.06]
        );

      s.use(rail);

      for (const across of [-half + 0.06, half - 0.06])
        s.railing(beside(ends, across), level, {
          gap: 1.8,
          tall: 1.1,
          rails: [0.2, 0.5, 0.8, 1.1],
        });

      return s.build();
    },
  };
};

export const tawaModels: Monument[] = [
  bridge({
    id: "tawaGrassleesNorthBridge",
    name: "the footbridge by Grasslees Reserve's playground",
    ends: [
      [4357.6, 13439.2],
      [4382.2, 13445.2],
    ],
    heights: [19.36, 19.44],
    wide: 2,
    rail: DARK_RAIL,
  }),
  bridge({
    id: "tawaGrassleesSouthBridge",
    name: "the footbridge at Grasslees Reserve's south end",
    ends: [
      [4403.7, 13340.5],
      [4416.1, 13358.8],
    ],
    heights: [19.24, 20.5],
    wide: 1.7,
    rail: PALE_RAIL,
  }),
  bridge({
    id: "tawaWillowbankNorthBridge",
    name: "the footbridge beside the railway at Willowbank Reserve",
    ends: [
      [4281.5, 11206.2],
      [4292.3, 11184.8],
    ],
    heights: [37.94, 37.1],
    wide: 2,
    rail: DARK_RAIL,
  }),
  bridge({
    id: "tawaWillowbankRiverBridge",
    name: "the footbridge from Willowbank Reserve's playground",
    ends: [
      [4373.9, 11131.7],
      [4389.8, 11129.6],
    ],
    heights: [36.62, 36.34],
    wide: 1.8,
    rail: DARK_RAIL,
  }),
];
