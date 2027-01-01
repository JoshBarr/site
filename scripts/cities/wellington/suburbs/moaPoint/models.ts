import type { Plan } from "../../../../../src/components/scene/port/wharfPlan";
import { PALE, Shore } from "../../monuments/shore";
import type { Monument } from "../../monuments/types";

// What's above Moa Point that's only there. Its plan is off the council's
// aerial photo of 2025, to a tenth of a metre. How high it is isn't known: its
// shadow falls less than a metre outside it, so it's low.

const FRAME = 0xa2a2a2;
const LEGS = 0x7a7a7a;
const PODS = 0xd2d2d2;

const MIDDLE: Plan = [3033.5, -5784.8];

/** The ground under it, where it's lowest, and its frame over that, m. */
const GROUND = 119.5;
const LEVEL = 2;

/** How many sides it has, and its aerials round the ring. */
const SIDES = 12;
const PODS_ROUND = 48;

/** Its rings of bars, and how far its first corner is round, in degrees. */
const OUTER = { radii: [13.1, 12.1, 11.1, 10, 9, 8], turn: 22 };
const INNER = { radii: [5.9, 4.9, 3.9, 2.9], turn: 7 };

const round = (radius: number, degrees: number): Plan => {
  const turn = (degrees * Math.PI) / 180;

  return [
    MIDDLE[0] + Math.cos(turn) * radius,
    MIDDLE[1] + Math.sin(turn) * radius,
  ];
};

const beacon: Monument = {
  id: "moaPointBeacon",
  name: "the aircraft beacon above Strathmore",
  site: Shore.site(MIDDLE),
  create() {
    const s = new Shore(MIDDLE);
    const at = (p: Plan, up = 0) => s.at(p, GROUND, LEVEL + up);

    for (const { radii, turn } of [OUTER, INNER]) {
      const far = radii[0];
      const near = radii === OUTER.radii ? radii[radii.length - 1] - 1 : 0.2;

      for (let i = 0; i < SIDES; i++) {
        const [a, b] = [
          turn + (i * 360) / SIDES,
          turn + ((i + 1) * 360) / SIDES,
        ];

        s.use(FRAME).beam(at(round(near, a)), at(round(far, a)), 0.09, 0.12);

        for (const radius of radii)
          s.beam(at(round(radius, a)), at(round(radius, b)), 0.07);

        for (const radius of [far - 0.1, near + 0.3])
          s.use(LEGS).post(round(radius, a), GROUND, LEVEL, 0.1);
      }
    }

    // The aerials, each in a white box set cornerwise to the map.
    const way: Plan = [Math.SQRT1_2, Math.SQRT1_2];

    for (let i = 0; i < PODS_ROUND; i++) {
      const p = round(6.8, (i * 360) / PODS_ROUND);
      s.use(LEGS).beam(at(p), at(p, 0.7), 0.07);
      s.use(PODS).beam(
        at([p[0] - way[0] * 0.24, p[1] - way[1] * 0.24], 0.9),
        at([p[0] + way[0] * 0.24, p[1] + way[1] * 0.24], 0.9),
        0.48,
        0.42
      );
    }

    s.use(FRAME);

    for (let i = 0; i < PODS_ROUND / 2; i++)
      s.beam(
        at(round(6.8, (i * 720) / PODS_ROUND)),
        at(round(6.8, ((i + 1) * 720) / PODS_ROUND)),
        0.09
      );

    s.use(PODS).beam(at(MIDDLE), at(MIDDLE, 1.3), 0.5);

    // What its cables come across on, from the hut.
    s.use(PALE).beam(at([3046.9, -5771.2], 0.12), at(MIDDLE, 0.12), 0.32, 0.1);

    return s.build();
  },
};

const WALLS: Plan = [2721, -6388];

/** Down from the bank to the sea, m. */
const wall = ([, n]: Plan) => Math.max(1.2, 2.3 + (n + 6375) * 0.035);
const DEEP = { foot: -1.5 };

const outfall: Monument = {
  id: "moaPointOldOutfall",
  name: "the old concrete walls on the rocks west of Tarakena Bay",
  site: Shore.site(WALLS),
  create() {
    const s = new Shore(WALLS);

    // The long one out to sea, a box at its head, and the slab beside it.
    s.deck(
      [
        [2724.8, -6374.6],
        [2726.4, -6374.8],
        [2724.8, -6383],
        [2723, -6389.8],
        [2720.6, -6399],
        [2719.2, -6405.6],
        [2717, -6405.4],
        [2719.4, -6395.8],
        [2721, -6389.8],
        [2723, -6382.2],
      ],
      wall,
      DEEP,
      0x8a8a8a
    );
    s.deck(
      [
        [2724.6, -6373.8],
        [2727, -6373.8],
        [2726.8, -6375.9],
        [2724.4, -6376.2],
      ],
      2.8,
      DEEP,
      0x969696
    );
    s.deck(
      [
        [2714.6, -6374],
        [2716.2, -6374.4],
        [2712.5, -6382.6],
        [2710.4, -6381.7],
      ],
      ([, n]) => 1.9 + (n + 6374) * 0.11,
      DEEP,
      0x787878
    );

    // The one that curves into it.
    s.deck(
      [
        [2714.9, -6377.6],
        [2715, -6381],
        [2716.6, -6385],
        [2719, -6388.2],
        [2721.3, -6389.8],
        [2720.2, -6391.8],
        [2717.4, -6388.6],
        [2715, -6386.2],
        [2713.6, -6383.8],
        [2713.2, -6381],
      ],
      1.5,
      DEEP,
      0x7e7e7e
    );

    return s.build();
  },
};

export const moaPointModels: Monument[] = [beacon, outfall];
