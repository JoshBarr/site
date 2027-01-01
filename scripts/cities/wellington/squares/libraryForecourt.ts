import type { Plan } from "../../../../src/components/scene/port/wharfPlan";
import { between, chance, Shore } from "../monuments/shore";
import type { Monument } from "../monuments/types";
import {
  flagpole,
  ground,
  IRON,
  plans,
  scattered,
  shrub,
  unit,
} from "./parliamentParts";

// The National Library's terrace over Molesworth Street and the square on its
// north side. The building, the corner of the terrace with the name on it and
// its steps are ../civic/nationalLibrary.ts's; this is the paving over the
// council's plain block, and what stands on it.
//
// Traced off the council's aerial photo of 2025, in the building's shadow on
// the west side, with the lidar's heights and OpenStreetMap's flagpoles, garden
// and steps. The ribs on the wall and the two reading panels are off a photo on
// Wikimedia Commons ("National Library and He Matapihi Molesworth Library").
//
// Guessed: that the ribs go all along the wall, how tall the flagpoles are, the
// sloping glass by the garden, which is only seen from above, what the long dark
// slabs at the street are (drawn as seats: they're knee high), and the three
// thin posts by them.

/** The terrace's top in the council's model, which this is laid over. */
const TOP = 17.54;
const PAVER = 0x585858;
const RIB = 0x4c4c4c;

const STREET = plans(
  [-101.3, 995.4],
  [-100.55, 1013.8],
  [-97.4, 1014.9],
  [-97, 1019.8]
);

/** Strips of dark stone in the terrace: east, and from where to where north. */
const STRIPS: [e: number, from: number, to: number][] = [
  [-98, 998.8, 1014.2],
  [-96.6, 1005.2, 1014.2],
  [-95.2, 1003.4, 1014.2],
  [-94, 1003.4, 1014.2],
  [-92.9, 998.4, 1012],
];

const terrace: Monument = {
  id: "libraryTerrace",
  name: "The National Library's terrace",
  site: Shore.site([-97, 1018]),
  create() {
    const s = new Shore([-97, 1018]);

    const lay = (ring: Plan[], tone: number, up = 0.05) =>
      s.deck(ring, TOP, { up }, tone);

    lay(
      [
        [-101, 995.5],
        [-100.3, 1013.6],
        [-97.2, 1014.7],
        [-96.3, 1020],
        [-95.8, 1046.9],
        [-89.2, 1046.6],
        [-89.5, 1029],
        [-91.9, 1029],
        [-92.2, 1020.6],
        [-91, 1020],
        [-92.1, 995.2],
      ],
      PAVER
    );

    // Dark strips in it by the doors, and paler ones on the north side.
    for (const [e, from, to] of STRIPS) {
      const lean = (n: number) => e + (n - 1006) * 0.045;
      lay(
        [
          [lean(from) - 0.28, from],
          [lean(to) - 0.28, to],
          [lean(to) + 0.28, to],
          [lean(from) + 0.28, from],
        ],
        0x444444,
        0.06
      );
    }

    for (const n of [1036.2, 1044.5])
      lay(
        [
          [-95.9, n],
          [-95.9, n + 0.5],
          [-89.3, n + 0.3],
          [-89.3, n - 0.2],
        ],
        0x666666,
        0.06
      );

    // The wall on the street, ribbed on its outside.
    const base = (i: number) => ground(STREET[i]) - 1.2;
    s.use(0x5a5a5a).bar(STREET, [-0.02, 0.26], [base, TOP], [0, 1]);
    s.use(0x747474).bar(STREET, [-0.14, 0.34], [TOP, TOP], [1, 1.1]);

    for (let i = 1; i < 3; i++) {
      const [p, q] = [STREET[i - 1], STREET[i]];
      const [x, y] = unit(p, q);
      const count = Math.floor(Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.48);

      for (let k = 0; k < count; k++) {
        const m = between(p, q, (k + 0.5) / count);

        const at = (along: number, out: number): Plan => [
          m[0] + x * along - y * out,
          m[1] + y * along + x * out,
        ];

        const low = ground(at(0, 0.2)) - 0.9;
        const inside = s.at(at(0, -1), TOP);
        s.use(RIB + (k % 3) * 0x040404);

        for (const side of [-0.14, 0.14])
          s.b.quad(
            inside,
            s.at(at(side, 0.02), low),
            s.at(at(0, 0.18), low),
            s.at(at(0, 0.18), TOP, 0.92),
            s.at(at(side, 0.02), TOP, 0.92)
          );
      }
    }

    // Two slanted panels to read, on ribbed plinths.
    for (const p of plans([-99.5, 1010.5], [-99.7, 1006.2])) {
      s.use(0x4a4a4a).post(p, TOP, 1, 0.8, [1, 0.05]);
      s.use(0x8a8a8a).beam(
        s.at([p[0] - 0.55, p[1]], TOP, 1.02),
        s.at([p[0] + 0.45, p[1]], TOP, 1.5),
        1.1,
        0.1
      );
    }

    // A floodlight on a post, turned on the front.
    const light: Plan = [-100.6, 999.7];
    s.use(0x8a8a8a).beam(s.at(light, TOP), s.at(light, TOP, 2.9), 0.1);
    s.use(0xa0a0a0).beam(
      s.at([-100.6, 999.2], TOP, 2.95),
      s.at([-100.6, 1000.2], TOP, 2.95),
      0.35,
      0.3
    );

    for (const p of plans([-95.3, 1013.3], [-95.4, 1009.3]))
      flagpole(s, p, 8, TOP + 0.04);

    return s.build();
  },
};

const garden: Monument = {
  id: "libraryGarden",
  name: "The National Library's garden",
  site: Shore.site([-97.5, 1036]),
  create() {
    const s = new Shore([-97.5, 1036]);
    const any = chance(511);

    // A bed between walls, with a tree the survey has and a boulder.
    const ring = plans(
      [-99.6, 1019.9],
      [-99.2, 1031.2],
      [-96.5, 1031.1],
      [-96.9, 1019.8]
    );

    const wall = [...ring, ring[0]];
    s.use(0x5a5a5a).bar(
      wall,
      [-0.13, 0.13],
      [(i) => ground(wall[i]), TOP],
      [-0.7, 0.72]
    );
    s.deck(ring, TOP, { up: 0.55 }, 0x464646);

    for (const p of scattered(
      plans([-99, 1020.6], [-98.7, 1028], [-97.1, 1028], [-97.4, 1020.6]),
      0.95,
      any
    ))
      shrub(s, p, 0.7 + 0.4 * any(), any, 0x4e4e4e, TOP + 0.4);
    s.use(0x7e7e7e);
    s.boulder([-98, 1029.6], TOP + 0.4, 1.9, any, TOP);

    // Glass leaning against the wall, over the floor below.
    const [low, high] = [ground([-98.9, 1017]) + 0.35, TOP + 0.9];

    const pane = plans(
      [-99.1, 1015],
      [-98.9, 1019.7],
      [-97.3, 1019.7],
      [-97.5, 1015]
    );

    const slope = ([e]: Plan) =>
      low + (high - low) * Math.min(Math.max((e + 99) / 1.6, 0), 1);

    s.deck(pane, slope, { foot: ([e, n]) => ground([e, n]) - 0.4 }, 0x565656);
    s.use(0x7a7a7a);

    for (let i = 0; i <= 4; i++) {
      const [p, q] = [
        between(pane[0], pane[1], i / 4),
        between(pane[3], pane[2], i / 4),
      ];

      s.beam(s.at(p, slope(p), 0.03), s.at(q, slope(q), 0.03), 0.06);
    }

    // Steps up from the street.
    const foot = ground([-99.5, 1033.4]);
    s.steps(
      [
        [-99.5, 1035.2],
        [-99.6, 1031.5],
      ],
      [
        [-97.2, 1035.1],
        [-97.3, 1031.4],
      ],
      [Math.min(foot, TOP - 0.5), TOP + 0.03],
      5,
      { foot: foot - 0.3 },
      0x686868
    );

    // Dark slabs to sit on.
    const seat = (p: Plan, [long, wide]: [number, number], way: Plan) => {
      const [x, y] = unit([0, 0], way);
      const h = Math.max(ground(p), TOP - 0.1);

      const path = plans(
        [p[0] - (x * long) / 2, p[1] - (y * long) / 2],
        [p[0] + (x * long) / 2, p[1] + (y * long) / 2]
      );

      s.use(0x424242).bar(path, [-wide / 2, wide / 2], [h, h], [0.3, 0.46]);
      s.use(0x585858).bar(
        path,
        [-wide / 2 + 0.12, wide / 2 - 0.12],
        [h, h],
        [-0.5, 0.3]
      );
    };

    seat([-98.4, 1037.8], [5, 0.9], [0.05, 1]);

    for (const n of [1044.9, 1047.1, 1049.3])
      seat([-97.5, n], [2.3, 0.95], [1, -0.05]);

    for (const n of [1050.6, 1053.3, 1056]) {
      const p: Plan = [-96, n];
      const h = ground(p);
      s.use(IRON).beam(s.at(p, h, -0.2), s.at(p, h, 2.8), 0.1);
      s.beam(s.at(p, h, 2.7), s.at([-97.5, n - 0.1], h, 2.75), 0.06);
      s.use(0x9a9a9a).beam(
        s.at([-97.3, n - 0.1], h, 2.72),
        s.at([-97.7, n - 0.1], h, 2.72),
        0.2,
        0.1
      );
    }

    return s.build();
  },
};

const PLANTERS: { ring: Plan[]; up: number }[] = [
  {
    ring: [
      [-77, 1057.7],
      [-77, 1054.5],
      [-74.8, 1054.5],
      [-74.8, 1057.6],
    ],
    up: 0.95,
  },
  {
    ring: [
      [-74.8, 1057.6],
      [-74.8, 1052.5],
      [-71.8, 1052.4],
      [-71.8, 1057.4],
    ],
    up: 0.65,
  },
  {
    ring: [
      [-71.8, 1057.4],
      [-71.8, 1054.3],
      [-67.5, 1054.1],
      [-67.5, 1057.1],
    ],
    up: 1.05,
  },
  {
    ring: [
      [-64.3, 1056.9],
      [-64.3, 1055.4],
      [-58.2, 1055.1],
      [-58.2, 1056.5],
    ],
    up: 0.7,
  },
];

const square: Monument = {
  id: "librarySquare",
  name: "The National Library's north square",
  site: Shore.site([-72, 1050]),
  create() {
    const s = new Shore([-72, 1050]);

    // The library's side of it, where the council's block is.
    s.deck(
      [
        [-89.2, 1046.6],
        [-54, 1044.9],
        [-54, 1040],
        [-89.3, 1041.8],
      ],
      TOP,
      { up: 0.05 },
      PAVER
    );

    for (const [i, { ring, up }] of PLANTERS.entries()) {
      const h = ground(ring[1]);
      const wall = [...ring, ring[0]];
      s.use(0x5c5c5c).bar(wall, [-0.09, 0.09], [h, h], [-0.3, up]);
      s.deck(ring, h, { up: up - 0.1 }, 0x464646);
      const any = chance(521 + i);

      for (const p of scattered(ring, 1, any))
        shrub(s, p, 0.7 + 0.4 * any(), any, 0x4c4c4c, h + (up - 0.15) / 1.15);
    }

    return s.build();
  },
};

export const libraryForecourt: Monument[] = [terrace, garden, square];
