import type { Plan } from "../../../../../src/components/scene/port/wharfPlan";
import { Shore, UNDER } from "../../monuments/shore";
import type { Monument } from "../../monuments/types";

// The two arms of the old boat ramp that run down Island Bay's beach into the
// sea, by the steps opposite Shorland Park. Where they are is off the council's
// aerial photo of 2025, and how high they are off its lidar.

const CONCRETE = 0x8a8a8a;
const SIDE = 0x5c5c5c;
const WORN = 0x767676;

const RAMP: Plan = [-800, -6498];

/** The broad one to the west, which ends in a wider head. */
const WEST: Plan[] = [
  [-808.2, -6488.2],
  [-806.9, -6488.9],
  [-798.8, -6504.2],
  [-795.7, -6509.5],
  [-793.2, -6513.5],
  [-797.4, -6515.9],
  [-798.3, -6514.9],
  [-798.6, -6512.7],
  [-809.3, -6492.9],
];

/** The narrow one, in the lee of its wall. */
const EAST: Plan[] = [
  [-807.6, -6484.1],
  [-806, -6483],
  [-792.1, -6501.4],
  [-787.5, -6507],
  [-789.5, -6508.6],
  [-793.5, -6504.2],
  [-800.8, -6494],
];

const WALL: Plan[] = [
  [-809.2, -6478.6],
  [-800, -6490.9],
  [-791.9, -6501.4],
  [-788.2, -6505.9],
];

const ramp: Monument = {
  id: "islandBayBoatRamp",
  name: "the old boat ramp at Island Bay",
  site: Shore.site(RAMP),
  create() {
    const s = new Shore(RAMP);
    s.deck(WEST, 0.8, { foot: UNDER, side: SIDE }, CONCRETE);
    s.deck(EAST, 0.66, { foot: UNDER, side: SIDE }, WORN);
    s.use(CONCRETE).bar(WALL, [-0.2, 0.2], [UNDER, 1.2]);

    // A low kerb on the weather side of the broad one.
    s.bar(
      [
        [-809.2, -6493],
        [-798.6, -6512.6],
      ],
      [-0.15, 0.15],
      [0.5, 1]
    );

    return s.build();
  },
};

export const islandBayModels: Monument[] = [ramp];
