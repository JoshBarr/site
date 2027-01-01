import type { Plan } from "../../../../../src/components/scene/port/wharfPlan";
import { beside, level, Shore, spaced } from "../../monuments/shore";
import type { Monument } from "../../monuments/types";

// The roofless powder magazine in Trelissick Park and the blast wall beside it,
// traced off the council's aerial photo of 2025. How high the walls are is the
// lidar surface.

const WALLS = 0x686868;
const TOPS = 0x7a7a7a;
const MAGAZINE: Plan = [128, 3072];

/** Each wall's middle line, the ground by it and how high its top is, m. */
const MAGAZINE_WALLS: { path: Plan[]; ground: number; top: number }[] = [
  {
    path: [
      [125, 3080.6],
      [120, 3069.7],
    ],
    ground: 14,
    top: 15.3,
  },
  {
    path: [
      [120, 3069.7],
      [127.6, 3067.3],
    ],
    ground: 13.7,
    top: 16.1,
  },
  {
    path: [
      [127.6, 3067.3],
      [132.5, 3081.2],
    ],
    ground: 13.8,
    top: 16.7,
  },
  {
    path: [
      [138.4, 3063.5],
      [135.1, 3064.5],
      [140.2, 3079.4],
    ],
    ground: 13.8,
    top: 16.6,
  },
];

const magazine: Monument = {
  id: "wadestownMagazine",
  name: "the old powder magazine in Trelissick Park",
  site: Shore.site(MAGAZINE),
  create() {
    const s = new Shore(MAGAZINE);

    for (const { path, ground, top } of MAGAZINE_WALLS) {
      const at = () => ground;
      s.use(WALLS);
      s.bar(path, [-0.3, 0.3], [at, at], [-0.6, top - ground - 0.08]);
      s.use(TOPS);
      s.bar(path, [-0.3, 0.3], [at, at], [top - ground - 0.08, top - ground]);
    }

    return s.build();
  },
};

// The footbridge over Kaiwharawhara Stream close by. Its line and its portal
// are off the photo, its near end's height is the lidar's, and the far end's
// under trees: that end's height and what it's hung from are guesses.

const BOARDS = 0x8a8a8a;
const STEEL = 0x5c5c5c;
const BRIDGE: Plan = [104, 3064];
const NEAR: Plan = [107.4, 3068.6];
const FAR: Plan = [99.9, 3058.2];

const HEIGHTS: [number, number][] = [
  [FAR[0], 15],
  [NEAR[0], 14.5],
];

const bridge: Monument = {
  id: "wadestownFootbridge",
  name: "the footbridge in Trelissick Park",
  site: Shore.site(BRIDGE),
  create() {
    const s = new Shore(BRIDGE);
    const path = [NEAR, FAR];
    const high = (i: number) => level(HEIGHTS, path[i][0]);

    s.use(BOARDS);
    s.bar(path, [-0.55, 0.55], [high, high], [-0.08, 0]);
    s.use(STEEL);

    for (const across of [-0.5, 0.38])
      s.bar(path, [across, across + 0.12], [high, high], [-0.45, -0.08]);

    for (const side of [-0.55, 0.55]) {
      const edge = beside(path, side);

      for (const p of spaced(edge, 1.5))
        s.post(p, level(HEIGHTS, p[0]), 1.1, 0.06);

      for (const up of [0.1, 0.55, 1.05])
        s.bar(edge, [-0.025, 0.025], [high, high], [up, up + 0.05]);
    }

    return s.build();
  },
};

export const wadestownModels: Monument[] = [magazine, bridge];
