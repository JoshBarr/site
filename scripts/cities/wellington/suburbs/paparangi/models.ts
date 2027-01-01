import type { Plan } from "../../../../../src/components/scene/port/wharfPlan";
import { beside, between, Shore, TIMBER } from "../../monuments/shore";
import type { Monument } from "../../monuments/types";

// The footbridges on Lawson's Track and the other paths over the stream in
// Seton Nossiter Park. The drawn paths stop at each bank.
//
// Where they are, how wide, and which have rails is off the council's aerial
// photo of 2025. Their ends are a little over the banks. How deep their beams
// are and how high their rails is guessed at: no open photo of them turned up.

const BEAM = 0x4c4c4c;
export const DARK_RAIL = 0x565656;
export const PALE_RAIL = 0x9a9a9a;

interface Footbridge {
  id: string;
  name: string;
  /** From one bank to the other, and how high it is at each corner. */
  path: Plan[];
  heights: number[];
  wide: number;
  /** The rails' grey, for one that has any. */
  rail?: number;
}

/** A timber footbridge on two beams. */
export const footbridge = ({
  id,
  name,
  path,
  heights,
  wide,
  rail,
}: Footbridge): Monument => {
  const middle = between(path[0], path.at(-1)!, 0.5);

  return {
    id,
    name,
    site: Shore.site(middle),
    create() {
      const s = new Shore(middle);
      const half = wide / 2;
      const level = (i: number) => heights[i];

      s.use(TIMBER).bar(path, [-half, half], [level, level], [0.02, 0.1]);
      s.use(BEAM);

      for (const across of [-half + 0.16, half - 0.16])
        s.bar(
          path,
          [across - 0.08, across + 0.08],
          [level, level],
          [-0.3, 0.02]
        );

      if (rail === undefined) return s.build();

      s.use(rail);

      for (const across of [-half + 0.05, half - 0.05])
        s.railing(beside(path, across), level, {
          gap: 1.6,
          tall: 1.05,
          rails: [0.35, 0.7, 1.05],
        });

      return s.build();
    },
  };
};

export const paparangiModels: Monument[] = [
  footbridge({
    id: "paparangiSetonWestBridge",
    name: "the footbridge at Seton Nossiter Park's west end",
    path: [
      [3510.3, 8085.5],
      [3509.5, 8090.4],
      [3510.2, 8091.9],
    ],
    heights: [85.65, 85.6, 85.3],
    wide: 1.3,
    rail: PALE_RAIL,
  }),
  footbridge({
    id: "paparangiSetonMeadowBridge",
    name: "the footbridge at the end of Seton Nossiter Park's meadow",
    path: [
      [3617.5, 8036.2],
      [3623.3, 8035],
    ],
    heights: [86.9, 87.1],
    wide: 1.3,
    rail: PALE_RAIL,
  }),
  footbridge({
    id: "paparangiSetonBendBridge",
    name: "the plank bridge by the stream's bend, Seton Nossiter Park",
    path: [
      [3648.4, 7994.4],
      [3651.5, 7988],
    ],
    heights: [88.7, 88.55],
    wide: 1,
  }),
  footbridge({
    id: "paparangiSetonPondBridge",
    name: "the plank bridge by the pool, Seton Nossiter Park",
    path: [
      [3761.5, 7997.8],
      [3764, 8003],
    ],
    heights: [91, 91.2],
    wide: 0.8,
  }),
  footbridge({
    id: "paparangiSetonPicnicBridge",
    name: "the plank bridge by the picnic green, Seton Nossiter Park",
    path: [
      [3820.2, 8034.1],
      [3823.5, 8037],
    ],
    heights: [92.4, 93.3],
    wide: 0.8,
  }),
  footbridge({
    id: "paparangiSetonEastBridge",
    name: "the plank bridge up the stream, Seton Nossiter Park",
    path: [
      [3862.6, 8046.8],
      [3869, 8048.3],
    ],
    heights: [93.3, 93.6],
    wide: 0.8,
  }),
  footbridge({
    id: "paparangiSetonBushBridge",
    name: "the footbridge in the bush, Seton Nossiter Park",
    path: [
      [4070.4, 7810.1],
      [4073.6, 7815.8],
    ],
    heights: [112.3, 111.8],
    wide: 1.3,
    rail: DARK_RAIL,
  }),
];
