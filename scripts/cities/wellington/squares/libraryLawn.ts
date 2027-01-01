import type { Plan } from "../../../../src/components/scene/port/wharfPlan";
import { Shore } from "../monuments/shore";
import type { Monument } from "../monuments/types";
import {
  apron,
  bench,
  bins,
  close,
  ground,
  hedge,
  IRON,
  kerb,
  palings,
  plans,
} from "./parliamentParts";

// The lawn on the west side of the Parliamentary Library, over the drive behind
// Parliament House: a wall down to the drive, benches looking back at the lawn,
// and oval steps up to a garden of clipped hedges.
//
// The hedges, seats and lamps are OpenStreetMap's, checked against the council's
// aerial photo of 2025, where the steps and the two white frames are from. How
// high the wall is over the drive (4 m), the lawns and the tall wall and hedge
// on the west are the lidar's.
//
// There's no photo of it from the ground, so what the walls are made of, the
// fence on the south one and what the white frames are for (drawn as frames
// over beds) are guessed, and so is how high the low hedges are.

const SITE: Plan = [-262, 938];

/** The lawn's level, real m. */
const LAWN = 16.84;

/** Along the top of the wall over the drive, from the west. */
const EDGE = plans([-282.2, 925.2], [-255.5, 923.75], [-228.9, 922.3]);

const walls: Monument = {
  id: "libraryLawnWalls",
  name: "The walls round the Parliamentary Library's lawn",
  site: Shore.site(SITE),
  create() {
    const s = new Shore(SITE);

    s.use(0x7e7e7e).bar(EDGE, [-0.2, 0.25], [11.6, LAWN], [0, 0.02]);
    s.use(0x8e8e8e).bar(EDGE, [-0.28, 0.36], [LAWN, LAWN], [0, 0.16]);
    palings(s, EDGE, { tall: 1, from: 0.14, gap: 0.36, bay: 3, h: () => LAWN });

    // The ground that's drawn falls away to the drive too soon, so the lawn's
    // edge is laid over it.
    const back = (out: number) => {
      const line = close(EDGE, 5);

      return line.map(([e, n]): Plan => [e, n + out]);
    };

    apron(s, back(0.15), back(1.2), () => LAWN, 0x4c4c4c);
    apron(s, back(1.2), back(5), () => LAWN, 0x626262, 0.05);

    // On the west a wall twice as tall as anyone, and a hedge as tall again.
    const west = plans([-281.1, 937.1], [-280.95, 943]);
    s.use(0x828282).bar(west, [-0.16, 0.16], [14.4, LAWN], [0, 2.9]);
    s.use(0x909090).bar(west, [-0.22, 0.22], [LAWN, LAWN], [2.9, 3]);

    const north = plans([-280.8, 944.9], [-280.4, 953], [-280.1, 958.4]);
    kerb(s, north, 0.3, 1.9, 0x828282);
    s.use(0x828282).bar(
      plans([-282.1, 925.3], [-281.4, 937.1]),
      [-0.2, 0.2],
      [12.6, LAWN],
      [0, 0.15]
    );
    hedge(s, plans([-281.1, 926.2], [-280.6, 936.8]), 1.5, 3.7, 11, 0x484848);

    return s.build();
  },
};

/** A globe on a slim post, a good deal lower than the lamps out in front. */
function lamp(s: Shore, p: Plan, h: number) {
  s.use(IRON).post(p, h - 0.15, 0.3, 0.26);
  s.beam(s.at(p, h, 0.1), s.at(p, h, 2.55), 0.09);
  s.globe(s.at(p, h, 2.75), 0.2);
}

/** Low clipped hedges, in the lines they're mapped in. */
const HEDGES: Plan[][] = [
  plans([-279.5, 927.4], [-278.9, 942.9]),
  plans([-247.9, 944.1], [-251.6, 944.4]),
  plans([-252, 943.6], [-257.9, 944.1], [-266.2, 944.8]),
  plans([-258.2, 945.3], [-264.1, 945.8], [-266.2, 945.9]),
  plans([-279, 944.3], [-271.2, 944.9]),
  plans([-280.4, 946.5], [-274.5, 946.2], [-271.1, 946.1]),
  plans(
    [-257.9, 950.2],
    [-260.7, 950.5],
    [-260.9, 947.6],
    [-263.9, 947.8],
    [-264, 946.1]
  ),
  plans([-274.5, 946.5], [-274.4, 948.6], [-277.4, 948.8], [-276.9, 955.8]),
  plans([-276.9, 955.8], [-274.5, 955.7], [-273.8, 956.6], [-273.7, 957.9]),
  plans(
    [-257.2, 951.6],
    [-260.5, 951.8],
    [-260.3, 954.7],
    [-262.6, 954.9],
    [-263.2, 955.9],
    [-263.2, 957]
  ),
  plans([-280, 958.6], [-273.7, 958.1], [-269.4, 957.8], [-269.3, 959.3]),
  plans([-266.6, 959.1], [-266.7, 957.6], [-263.2, 957.2], [-257, 956.8]),
];

const OVAL: Plan = [-268.6, 945.6];

const garden: Monument = {
  id: "libraryLawnGarden",
  name: "The garden on the Parliamentary Library's lawn",
  site: Shore.site(SITE),
  create() {
    const s = new Shore(SITE);

    for (const [i, line] of HEDGES.entries())
      hedge(s, line, 0.55, i ? 0.6 : 0.8, 20 + i, 0x444444);

    /** Half an oval, to the `side` of its middle: 1 is north. */
    const half = (wide: number, deep: number, side: number) =>
      Array.from({ length: 9 }, (_, i): Plan => {
        const angle = (i / 8) * Math.PI;

        return [
          OVAL[0] - Math.cos(angle) * wide * side,
          OVAL[1] + Math.sin(angle) * deep * side,
        ];
      });

    // Down to the lawn they're round, each on the last, and up to the garden
    // they're hollow, each behind the last.
    for (const [wide, deep, h] of [
      [2.6, 1.9, 17.04],
      [2.25, 1.55, 17.24],
      [1.9, 1.2, 17.44],
    ]) {
      s.deck(half(wide, deep, -1), h, { foot: 16.5, side: 0x626262 }, 0x7a7a7a);
    }

    for (const [wide, deep, h] of [
      [2.6, 1.9, 17.88],
      [2.25, 1.55, 17.72],
      [1.9, 1.2, 17.58],
    ]) {
      const [near, far] = [
        half(wide - 0.35, deep - 0.35, 1),
        half(wide, deep, 1),
      ];

      apron(s, near, far, () => h, 0x7a7a7a, 0);

      for (let i = 1; i < near.length; i++)
        s.use(0x626262).b.quad(
          s.at(far[i], h, -1),
          s.at(near[i - 1], h),
          s.at(near[i], h),
          s.at(near[i], h, -0.25),
          s.at(near[i - 1], h, -0.25)
        );
    }

    s.deck(half(1.55, 0.85, 1), 17.44, {}, 0x7a7a7a);

    for (const p of plans([-271.4, 945.5], [-265.8, 945.3]))
      lamp(s, p, ground(p));

    return s.build();
  },
};

const seats: Monument = {
  id: "libraryLawnSeats",
  name: "The seats on the Parliamentary Library's lawn",
  site: Shore.site([-254, 927]),
  create() {
    const s = new Shore([-254, 927]);

    for (const p of plans(
      [-276.2, 927.1],
      [-263.3, 926.4],
      [-246.4, 925.5],
      [-233.4, 924.8]
    ))
      bench(s, p, [0.05, 1], { long: 2.1, h: LAWN });
    bench(s, [-262.3, 943.1], [-0.05, -1]);

    for (const p of plans(
      [-278.2, 926],
      [-266.6, 925.4],
      [-255, 924.8],
      [-243.3, 924.1],
      [-231.7, 923.5]
    ))
      lamp(s, p, LAWN);

    bins(s, [-263, 954.3], [0, 1], 1);
    bins(s, [-274.1, 955.2], [0, 1], 1);

    // White frames over two beds.
    for (const [e, n] of plans([-257.5, 927.5], [-251.6, 927.1])) {
      const at = (a: number, b: number, up: number) =>
        s.at([e + a, n + b - a * 0.05], LAWN, up);

      const [half, deep] = [2.1, 0.85];

      s.use(0x484848);
      s.b.loft(
        [-0.2, 0.3].map((up) => [
          at(-half, -deep, up),
          at(half, -deep, up),
          at(half, deep, up),
          at(-half, deep, up),
        ])
      );
      s.use(0xb0b0b0);

      for (let i = 0; i <= 5; i++) {
        const a = -half + (i / 5) * half * 2;
        s.beam(at(a, -deep, 0.55), at(a, deep, 0.55), 0.05);

        if (i % 5) continue;

        for (const b of [-deep, deep])
          s.beam(at(a, b, -0.1), at(a, b, 0.55), 0.05);
      }

      for (const b of [-deep, 0, deep])
        s.beam(at(-half, b, 0.55), at(half, b, 0.55), 0.05);
    }

    return s.build();
  },
};

export const libraryLawn: Monument[] = [walls, garden, seats];
